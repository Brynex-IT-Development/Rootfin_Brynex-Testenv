import mongoose from "mongoose";
import RentLedger from "../model/RentLedger.js";
import Tenant from "../model/Tenant.js";
import Transaction from "../model/Transaction.js";
import { ledgerDateMatch, sumPaid } from "../utils/ledgerPeriod.js";

// "Building Rent" in Record Expense is saved with category "Rent"
// (older entries too, some as "store rent"), so match those, any letter case.
const BUILDING_RENT_CATEGORY = /^(building\s+|store\s+)?rent$/i;

/**
 * Building Rent payments recorded as expenses whose Ledger Date is between two
 * dates (the payment date for entries saved without one). A missing date
 * leaves that side open.
 *  - Payments tagged with a tenant: all of them, or only `tenantIds` if given.
 *  - Untagged ones (made before tenants existed): only for `untaggedLocCodes`,
 *    the locations that have rent entries without a tenant.
 */
const getBuildingRentPayments = ({ tenantIds, untaggedLocCodes }, fromDate, toDate) => {
  const tenantMatch = [{ tenantId: tenantIds ? { $in: tenantIds } : { $ne: null } }];
  if (untaggedLocCodes.length > 0) {
    tenantMatch.push({ tenantId: null, locCode: { $in: untaggedLocCodes } }); // null matches missing too
  }
  const period = ledgerDateMatch(fromDate, toDate);

  return Transaction.find(
    {
      type: /^expense$/i,
      category: BUILDING_RENT_CATEGORY,
      $and: [{ $or: tenantMatch }, ...(period ? [period] : [])],
    },
    { cash: 1, rbl: 1, bank: 1, upi: 1, date: 1, periodDate: 1, locCode: 1, tenantId: 1, tenantName: 1, createdAt: 1 }
  ).lean();
};

/** UTC day of a row, to sort by date without the time */
const rowDay = (row) => new Date(row.date || row.fromDate).toISOString().slice(0, 10);

export const createRentLedger = async (req, res) => {
  try {
    const {
      fromDate,
      toDate,
      date,
      tenantId,
      tenantName = "",
      dueDate,
      storeName,
      locCode,
      debit = 0,
      credit = 0,
      remarks = "",
      createdBy = "",
    } = req.body;

    if (!fromDate || !toDate || !storeName) {
      return res.status(400).json({
        success: false,
        message: "fromDate, toDate, and storeName are required fields.",
      });
    }

    // Payment Due Date is optional here (entries made before it existed have none)
    const dueDateValue = dueDate ? new Date(String(dueDate).split("T")[0]) : null;
    if (dueDateValue && isNaN(dueDateValue.getTime())) {
      return res.status(400).json({
        success: false,
        message: "Payment Due Date is not a valid date.",
      });
    }

    const debitNum = Number(debit) || 0;
    const creditNum = Number(credit) || 0;
    const balanceNum = debitNum - creditNum;

    // Use date if provided, otherwise default to fromDate
    const entryDate = date ? new Date(date) : new Date(fromDate);

    const newLedger = await RentLedger.create({
      fromDate: new Date(fromDate),
      toDate: new Date(toDate),
      date: entryDate,
      tenantId: mongoose.Types.ObjectId.isValid(tenantId) ? tenantId : null,
      tenantName: String(tenantName || "").trim(),
      dueDate: dueDateValue,
      storeName,
      locCode: locCode ? String(locCode) : "",
      debit: debitNum,
      credit: creditNum,
      balance: balanceNum,
      remarks,
      createdBy,
    });

    res.status(201).json({
      success: true,
      message: "Rent Ledger created successfully",
      data: newLedger,
    });
  } catch (error) {
    console.error("Error creating Rent Ledger:", error);
    res.status(500).json({
      success: false,
      message: "Server error creating Rent Ledger",
      error: error.message,
    });
  }
};

export const getRentLedgers = async (req, res) => {
  try {
    const { DateFrom, DateTo, locCode, storeName } = req.query;

    const query = {};

    if (DateFrom && DateTo) {
      const from = new Date(DateFrom);
      from.setUTCHours(0, 0, 0, 0);

      const to = new Date(DateTo);
      to.setUTCHours(23, 59, 59, 999);

      // Match entries whose entry date or fromDate falls within the range
      query.$or = [
        { date: { $gte: from, $lte: to } },
        { fromDate: { $gte: from, $lte: to } },
        { toDate: { $gte: from, $lte: to } }
      ];
    } else if (DateFrom) {
      const from = new Date(DateFrom);
      from.setUTCHours(0, 0, 0, 0);
      query.date = { $gte: from };
    } else if (DateTo) {
      const to = new Date(DateTo);
      to.setUTCHours(23, 59, 59, 999);
      query.date = { $lte: to };
    }

    if (locCode && locCode !== "all") {
      query.locCode = String(locCode);
    }

    if (storeName && storeName !== "all") {
      query.storeName = new RegExp(`^${storeName}$`, "i");
    }

    const rawLedgers = await RentLedger.find(query).sort({ date: 1, createdAt: 1 }).lean();

    // Rent entries are the debits. Every Building Rent payment (Record Expense)
    // is a row of its own, the credits, on its Ledger Date.
    const filteredByStore = (locCode && locCode !== "all") || (storeName && storeName !== "all");
    const tenantIds = [...new Set(rawLedgers.filter((e) => e.tenantId).map((e) => String(e.tenantId)))];
    const untaggedLocCodes = [...new Set(rawLedgers.filter((e) => !e.tenantId && e.locCode).map((e) => String(e.locCode)))];
    const payments = await getBuildingRentPayments(
      { tenantIds: filteredByStore ? tenantIds : null, untaggedLocCodes },
      DateFrom,
      DateTo
    );
    const tenants = new Map(
      (await Tenant.find({ _id: { $in: payments.map((p) => p.tenantId).filter(Boolean) } }).lean())
        .map((t) => [String(t._id), t])
    );

    const debitRows = rawLedgers.map((item) => {
      const debit = Number(item.debit) || 0;
      return { ...item, entryType: "rent", debit, credit: 0, balance: debit };
    });

    const creditRows = payments.map((p) => {
      const tenantId = p.tenantId ? String(p.tenantId) : "";
      const tenant = tenants.get(tenantId);
      // Location: the tenant's rent entry at the branch that paid, else the tenant's
      // own location, else any rent entry of the tenant
      const own = rawLedgers.filter((e) => (e.tenantId ? String(e.tenantId) : "") === tenantId);
      const place = own.find((e) => String(e.locCode) === String(p.locCode)) || tenant || own[0];
      const credit = sumPaid([p]).total;
      return {
        _id: p._id,
        entryType: "payment",
        date: p.periodDate || p.date,
        createdAt: p.createdAt,
        tenantId: p.tenantId || null,
        tenantName: tenant?.name || p.tenantName || "",
        storeName: place?.storeName || "",
        locCode: place?.locCode || String(p.locCode || ""),
        dueDate: null,
        debit: 0,
        credit,
        balance: -credit,
      };
    });

    // Oldest first; on the same day rent comes before the payments
    const ledgers = [...debitRows, ...creditRows].sort(
      (a, b) =>
        rowDay(a).localeCompare(rowDay(b)) ||
        (a.entryType === b.entryType ? 0 : a.entryType === "rent" ? -1 : 1) ||
        new Date(a.createdAt || 0) - new Date(b.createdAt || 0)
    );

    const totals = ledgers.reduce(
      (acc, item) => {
        const d = Number(item.debit) || 0;
        const c = Number(item.credit) || 0;
        acc.totalDebit += d;
        acc.totalCredit += c;
        acc.totalBalance += (d - c);
        return acc;
      },
      { totalDebit: 0, totalCredit: 0, totalBalance: 0 }
    );

    res.status(200).json({
      success: true,
      data: ledgers,
      totals,
      count: ledgers.length,
    });
  } catch (error) {
    console.error("Error fetching Rent Ledgers:", error);
    res.status(500).json({
      success: false,
      message: "Server error fetching Rent Ledgers",
      error: error.message,
    });
  }
};

export const deleteRentLedger = async (req, res) => {
  try {
    const { id } = req.params;
    const deleted = await RentLedger.findByIdAndDelete(id);

    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: "Rent Ledger record not found",
      });
    }

    res.status(200).json({
      success: true,
      message: "Rent Ledger record deleted successfully",
    });
  } catch (error) {
    console.error("Error deleting Rent Ledger:", error);
    res.status(500).json({
      success: false,
      message: "Server error deleting Rent Ledger",
      error: error.message,
    });
  }
};

