import mongoose from "mongoose";
import Investor from "../model/Investor.js";
import Counter from "../model/Counter.js";
import Transaction from "../model/Transaction.js";
import { INDIRECT_EXPENSE_MATCH, exactNameRegex, nameKey, sumPaid } from "../utils/ledgerPeriod.js";

const COUNTER_ID = "investor";

const CODE_PATTERN = /^INV(\d+)$/i;
const formatCode = (n) => `INV${String(n).padStart(6, "0")}`;

const nextInvestorCode = async () => {
  const counter = await Counter.findOneAndUpdate(
    { _id: COUNTER_ID },
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  );
  return formatCode(counter.seq);
};

// Keep the counter ahead of a typed-in INV number so Auto never repeats it
const bumpCounterTo = async (code) => {
  const m = CODE_PATTERN.exec(code);
  if (!m) return;
  await Counter.updateOne({ _id: COUNTER_ID }, { $max: { seq: Number(m[1]) } }, { upsert: true });
};

// "YYYY-MM-DD" (or an ISO string) -> Date at UTC midnight, or null if invalid
const toDate = (value) => {
  if (!value) return null;
  const d = new Date(String(value).split("T")[0]);
  return isNaN(d.getTime()) ? null : d;
};

const round2 = (n) => Math.round(n * 100) / 100;

const sum = (items) => round2(items.reduce((acc, i) => acc + (Number(i.amount) || 0), 0));

const notFound = (res) =>
  res.status(404).json({ success: false, message: "Investor not found" });

const badId = (id) => !mongoose.Types.ObjectId.isValid(id);

export const createInvestor = async (req, res) => {
  try {
    const {
      investorCode = "",
      name,
      phone = "",
      storeName,
      locCode = "",
      investmentDate,
      investment,
      capitalPercent,
      remarks = "",
      createdBy = "",
    } = req.body;

    const date = toDate(investmentDate);
    const amount = Number(investment);
    const percent = Number(capitalPercent);

    if (!String(name || "").trim() || !storeName || !date) {
      return res.status(400).json({
        success: false,
        message: "Investor name, location and investment date are required.",
      });
    }
    if (!(amount > 0)) {
      return res.status(400).json({ success: false, message: "Investment amount must be more than 0." });
    }
    if (capitalPercent === undefined || capitalPercent === "" || isNaN(percent) || percent < 0 || percent > 100) {
      return res.status(400).json({ success: false, message: "Capital % must be between 0 and 100." });
    }

    // An existing Investor ID adds that investor's investment in another store
    // (same ID and name); a new one starts a new investor.
    let code = String(investorCode || "").trim().toUpperCase();
    let investorName = String(name).trim();
    let investorPhone = String(phone || "").trim();
    if (code) {
      const existing = await Investor.find({ investorCode: code }, { name: 1, phone: 1, storeName: 1, locCode: 1 }).lean();
      if (existing.length) {
        const sameStore = existing.find((e) =>
          locCode ? String(e.locCode) === String(locCode) : e.storeName === storeName
        );
        if (sameStore) {
          return res.status(409).json({
            success: false,
            message: `Investor ${code} already has an investment in ${sameStore.storeName}.`,
          });
        }
        if (nameKey(existing[0].name) !== nameKey(investorName)) {
          return res.status(409).json({
            success: false,
            message: `Investor ID ${code} belongs to ${existing[0].name}. Use that name, or click Auto for a new investor.`,
          });
        }
        investorName = existing[0].name;
        investorPhone = investorPhone || existing.find((e) => e.phone)?.phone || "";
      } else {
        await bumpCounterTo(code);
      }
    } else {
      code = await nextInvestorCode();
    }

    const investor = await Investor.create({
      investorCode: code,
      name: investorName,
      phone: investorPhone,
      storeName,
      locCode: String(locCode || ""),
      investmentDate: date,
      investment: amount,
      capitalPercent: percent,
      remarks,
      createdBy,
    });

    res.status(201).json({ success: true, message: "Investor added successfully", data: investor });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({ success: false, message: "This investor already has an investment in that store." });
    }
    console.error("Error creating investor:", error);
    res.status(500).json({ success: false, message: "Server error creating investor", error: error.message });
  }
};

// Lightweight list (one item per investor per store) for the Investor pickers
export const getInvestors = async (_req, res) => {
  try {
    const investors = await Investor.find({}, { name: 1, investorCode: 1, storeName: 1, locCode: 1, capitalPercent: 1, monthlyDistributions: 1 })
      .sort({ name: 1, storeName: 1 })
      .lean();
    res.status(200).json({ success: true, data: investors });
  } catch (error) {
    console.error("Error fetching investors:", error);
    res.status(500).json({ success: false, message: "Server error fetching investors", error: error.message });
  }
};

// Preview of the next automatic Investor ID (the counter is not used up)
export const getNextInvestorCode = async (_req, res) => {
  try {
    const counter = await Counter.findById(COUNTER_ID).lean();
    let n = (counter?.seq || 0) + 1;
    // Skip any ID someone typed in by hand
    while (await Investor.exists({ investorCode: formatCode(n) })) n += 1;
    res.status(200).json({ success: true, data: formatCode(n) });
  } catch (error) {
    console.error("Error getting next investor ID:", error);
    res.status(500).json({ success: false, message: "Server error getting investor ID", error: error.message });
  }
};

/* ── Ledgers: withdrawals and payments come from Record Expense ────────── */

// Record Expense → Indirect Expense categories (custom categories, so any
// letter case and singular/plural match)
const WITHDRAWAL_CATEGORY = /^\s*investors?\s+withdrawals?\s*$/i;
const DISTRIBUTION_CATEGORY = /^\s*investors?\s+distributions?\s*$/i;

const readRange = ({ DateFrom, DateTo }) => {
  const from = toDate(DateFrom);
  const to = toDate(DateTo);
  if (to) to.setUTCHours(23, 59, 59, 999);
  return { from, to };
};

const inRange = (d, from, to) => (!from || new Date(d) >= from) && (!to || new Date(d) <= to);

const storeNameKey = (locCode, name) => `${String(locCode || "")}|${nameKey(name)}`;

/**
 * Expenses in `category` (Indirect) dated up to `to`, grouped by investor id.
 *  - Expenses tagged with the investor's id (picked on the expense page).
 *  - Older ones saved without an id: matched by investor name (sub category) in
 *    the investor's store. Only untagged ones, so none is counted twice.
 * Entries are oldest first: { _id, date, amount (positive), remarks, invoiceNo }.
 */
const getInvestorExpenses = async (investors, category, to) => {
  const byInvestor = new Map(investors.map((inv) => [String(inv._id), []]));
  if (!investors.length) return byInvestor;

  // store + name → investor (the first one, if two share both)
  const withStore = investors.filter((inv) => inv.locCode);
  const idByStoreName = new Map();
  withStore.forEach((inv) => {
    const key = storeNameKey(inv.locCode, inv.name);
    if (!idByStoreName.has(key)) idByStoreName.set(key, String(inv._id));
  });

  const owner = [{ investorId: { $in: investors.map((inv) => inv._id) } }];
  if (withStore.length) {
    owner.push({
      investorId: null,
      locCode: { $in: [...new Set(withStore.map((inv) => String(inv.locCode)))] },
      subCategory: { $in: [...new Set(withStore.map((inv) => nameKey(inv.name)))].map(exactNameRegex) },
    });
  }

  const query = {
    type: /^expense$/i,
    category,
    $and: [INDIRECT_EXPENSE_MATCH, { $or: owner }],
  };
  if (to) query.date = { $lte: to };

  const txns = await Transaction.find(query, {
    date: 1, cash: 1, rbl: 1, bank: 1, upi: 1, remark: 1, invoiceNo: 1, investorId: 1, subCategory: 1, locCode: 1,
  })
    .sort({ date: 1, _id: 1 })
    .lean();

  for (const t of txns) {
    const id = t.investorId ? String(t.investorId) : idByStoreName.get(storeNameKey(t.locCode, t.subCategory));
    const list = id ? byInvestor.get(id) : null;
    if (!list) continue;
    list.push({
      _id: t._id,
      date: t.date,
      amount: sumPaid([t]).total, // expenses are stored negative
      remarks: String(t.remark || "").replace(/^\s*\[(in)?direct\]\s*/i, ""),
      invoiceNo: t.invoiceNo || "",
    });
  }
  return byInvestor;
};

/**
 * Investments matching the Store / Investor filters (one per investor per
 * store), each with its expenses in `category` and a running balance from
 * `startOf(investor)`. The Investor filter is the Investor ID, so it covers
 * every store that investor has invested in.
 *  - `entries` / `total`: only the entries dated between the From and To dates.
 *  - `balance` (and each entry's running balance): counts every entry up to the
 *    To Date.
 * A row is listed when it has an entry in the range, or a balance that is not
 * 0. So a newly added investor shows straight away, a row cleared before the
 * From date is hidden, and a range that includes the clearing entry (or ends
 * before it) still lists it. Investments dated after the To date are left out.
 * Nothing is deleted.
 */
const buildLedgerRows = async (params, category, startOf) => {
  const { locCode, investorCode } = params;
  const query = {};
  if (locCode && locCode !== "all") query.locCode = String(locCode);
  if (investorCode && investorCode !== "all") query.investorCode = String(investorCode).trim().toUpperCase();

  const { from, to } = readRange(params);
  // Not invested yet by the To date: not part of this range
  if (to) query.investmentDate = { $lte: to };
  const investors = await Investor.find(query).sort({ investmentDate: 1, createdAt: 1 }).lean();
  const expenses = await getInvestorExpenses(investors, category, to);

  return investors
    .map((inv) => {
      const start = startOf(inv, to);
      const counted = expenses.get(String(inv._id));
      let running = start;
      const withBalance = counted.map((e) => {
        running = round2(running - e.amount);
        return { ...e, balance: running };
      });
      const entries = withBalance.filter((e) => inRange(e.date, from, to));
      return { inv, start, entries, total: sum(entries), balance: round2(start - sum(counted)) };
    })
    .filter(({ entries, balance }) => entries.length > 0 || balance !== 0);
};

const lastDate = (entries) => (entries.length ? entries[entries.length - 1].date : null);

/**
 * Share Capital ledger: one row per investor per store that has a withdrawal
 * ("Investors withdrawal" expense) dated in the From/To range, or a balance
 * left (a new investor shows straight away). Withdraw Amount =
 * withdrawals in the range; Balance = Investment - all withdrawals up to To Date.
 */
export const getShareCapitalLedger = async (req, res) => {
  try {
    const rows = await buildLedgerRows(req.query, WITHDRAWAL_CATEGORY, (inv) => Number(inv.investment) || 0);

    const data = rows.map(({ inv, entries, total, balance }) => ({
      ...inv,
      withdrawals: entries,
      totalWithdrawn: total,
      lastWithdrawDate: lastDate(entries),
      balance,
    }));

    const totals = data.reduce(
      (acc, r) => {
        acc.totalInvestment += Number(r.investment) || 0;
        acc.totalWithdrawn += r.totalWithdrawn;
        acc.totalBalance += r.balance;
        return acc;
      },
      { totalInvestment: 0, totalWithdrawn: 0, totalBalance: 0 }
    );

    res.status(200).json({ success: true, data, totals, count: data.length });
  } catch (error) {
    console.error("Error fetching share capital ledger:", error);
    res.status(500).json({ success: false, message: "Server error fetching investor ledger", error: error.message });
  }
};

const MONTH_PATTERN = /^(\d{4})-(0[1-9]|1[0-2])$/;

// "YYYY-MM" month overlaps the From/To range (either end may be open)
const monthInRange = (month, from, to) => {
  const m = MONTH_PATTERN.exec(month || "");
  if (!m) return false;
  const start = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, 1));
  const end = new Date(Date.UTC(Number(m[1]), Number(m[2]), 0, 23, 59, 59, 999));
  return (!to || start <= to) && (!from || end >= from);
};

// Total of the monthly values for the months in the range (either end may be
// open); null when none is set for those months (shown as "Not set"; counts as 0)
const distributionValueOf = (inv, from, to) => {
  const months = (inv.monthlyDistributions || []).filter((d) => monthInRange(d.month, from, to));
  return months.length ? round2(months.reduce((acc, d) => acc + (Number(d.value) || 0), 0)) : null;
};

// Profit owed for every month up to the To date
const investorProfit = (inv, to) =>
  round2(((distributionValueOf(inv, null, to) || 0) * (Number(inv.capitalPercent) || 0)) / 100);

/**
 * Share Distribution ledger: one row per investor per store with a payment
 * ("Investors Distribution" expense) in the From/To range, or a balance left.
 * Distribution Value = total of the monthly values (see setDistributionValue)
 * for every month up to the To date; Investor Profit = Distribution Value x
 * Capital %; Payment = payments in the range; Balance = Investor Profit - all
 * payments up to the To date (as Share Capital does with withdrawals).
 */
export const getShareDistributionLedger = async (req, res) => {
  try {
    const rows = await buildLedgerRows(req.query, DISTRIBUTION_CATEGORY, investorProfit);
    const { to } = readRange(req.query);

    const data = rows.map(({ inv, start, entries, total, balance }) => ({
      _id: inv._id,
      investorCode: inv.investorCode,
      name: inv.name,
      storeName: inv.storeName,
      locCode: inv.locCode,
      investmentDate: inv.investmentDate,
      investment: Number(inv.investment) || 0,
      distributionValue: distributionValueOf(inv, null, to),
      capitalPercent: Number(inv.capitalPercent) || 0,
      investorProfit: start,
      payments: entries,
      totalPaid: total,
      lastPaymentDate: lastDate(entries),
      balance,
    }));

    const totals = data.reduce(
      (acc, r) => {
        acc.totalDistribution += r.distributionValue || 0;
        acc.totalProfit += r.investorProfit;
        acc.totalPaid += r.totalPaid;
        acc.totalBalance += r.balance;
        return acc;
      },
      { totalDistribution: 0, totalProfit: 0, totalPaid: 0, totalBalance: 0 }
    );

    res.status(200).json({ success: true, data, totals, count: data.length });
  } catch (error) {
    console.error("Error fetching share distribution ledger:", error);
    res.status(500).json({ success: false, message: "Server error fetching share distributions", error: error.message });
  }
};

/**
 * Sets the Distribution Value of one investor in one store for one month.
 * Body: { month: "YYYY-MM", distributionValue } — a number >= 0, or null / ""
 * to clear that month back to "Not set".
 */
export const setDistributionValue = async (req, res) => {
  try {
    const { id } = req.params;
    if (badId(id)) return notFound(res);

    const month = String(req.body?.month || "").trim();
    if (!MONTH_PATTERN.test(month)) {
      return res.status(400).json({ success: false, message: "Pick a month." });
    }

    const raw = req.body?.distributionValue;
    let value = null;
    if (raw !== null && raw !== undefined && String(raw).trim() !== "") {
      value = Number(raw);
      if (!Number.isFinite(value) || value < 0) {
        return res.status(400).json({ success: false, message: "Distribution value must be 0 or more." });
      }
      value = round2(value);
    }

    // Replace that month's entry (or remove it when cleared)
    let investor = await Investor.findByIdAndUpdate(
      id,
      { $pull: { monthlyDistributions: { month } } },
      { new: true }
    ).lean();
    if (!investor) return notFound(res);
    if (value !== null) {
      investor = await Investor.findByIdAndUpdate(
        id,
        { $push: { monthlyDistributions: { month, value } } },
        { new: true, runValidators: true }
      ).lean();
      if (!investor) return notFound(res);
    }

    res.status(200).json({
      success: true,
      message: "Distribution value saved",
      data: { _id: investor._id, month, distributionValue: value, monthlyDistributions: investor.monthlyDistributions },
    });
  } catch (error) {
    console.error("Error saving distribution value:", error);
    res.status(500).json({ success: false, message: "Server error saving distribution value", error: error.message });
  }
};

export const deleteInvestor = async (req, res) => {
  try {
    const { id } = req.params;
    if (badId(id)) return notFound(res);
    const deleted = await Investor.findByIdAndDelete(id);
    if (!deleted) return notFound(res);
    res.status(200).json({ success: true, message: "Investor deleted" });
  } catch (error) {
    console.error("Error deleting investor:", error);
    res.status(500).json({ success: false, message: "Server error deleting investor", error: error.message });
  }
};
