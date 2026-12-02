import mongoose from "mongoose";
import RentLedger from "../model/RentLedger.js";
import Transaction from "../model/Transaction.js";
import { ledgerDateMatch, splitPaymentsByEntry } from "../utils/ledgerPeriod.js";

// "Building Rent" in Record Expense is saved with category "Rent"
// (older entries too, some as "store rent"), so match those, any letter case.
const BUILDING_RENT_CATEGORY = /^(building\s+|store\s+)?rent$/i;

/**
 * Building Rent payments recorded as expenses whose Ledger Date is between two
 * dates (the payment date for entries saved without one). A missing date
 * leaves that side open.
 *  - With a tenantId: payments tagged with that tenant.
 *  - Without one (rent ledger entries made before tenants existed): untagged
 *    payments for that location, so tagged ones are never counted twice.
 * Returns the payments (amounts stored negative) with their dates.
 */
const getBuildingRentPayments = async ({ tenantId, locCode }, fromDate, toDate) => {
  const query = {
    type: /^expense$/i,
    category: BUILDING_RENT_CATEGORY,
    ...ledgerDateMatch(fromDate, toDate),
  };

  if (tenantId) {
    query.tenantId = tenantId;
  } else {
    if (!locCode) return [];
    query.locCode = String(locCode);
    query.tenantId = null; // matches missing or null
  }

  return Transaction.find(query, { cash: 1, rbl: 1, bank: 1, upi: 1, date: 1, periodDate: 1 }).lean();
};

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

    // Credit = only the Building Rent paid (Record Expense) for this tenant in
    // the selected period. When a tenant has more than one rent entry in the
    // period, each payment goes on the entry it belongs to by date (the latest
    // entry on or before its Ledger Date), so e.g. a 1 Dec payment shows on the
    // 1 Dec entry and a 2 Dec payment on the 2 Dec entry, never counted twice.
    const owners = new Map(); // tenant (or location, for untagged entries) → entries
    for (const item of rawLedgers) {
      const tenantId = item.tenantId ? String(item.tenantId) : "";
      const owner = tenantId ? `tenant:${tenantId}` : `loc:${item.locCode}`;
      if (!owners.has(owner)) owners.set(owner, { tenantId, locCode: item.locCode, entries: [] });
      owners.get(owner).entries.push(item);
    }

    const paidByEntry = new Map();
    await Promise.all(
      [...owners.values()].map(async ({ tenantId, locCode, entries }) => {
        const payments = await getBuildingRentPayments({ tenantId, locCode }, DateFrom, DateTo);
        const split = splitPaymentsByEntry(entries, payments, (e) => e.date || e.fromDate);
        split.forEach((paid, id) => paidByEntry.set(id, paid));
      })
    );

    const ledgers = rawLedgers.map((item) => {
      const rentPaid = paidByEntry.get(String(item._id)) || { total: 0, count: 0 };
      const credit = rentPaid.total;
      const debit = Number(item.debit) || 0;
      return {
        ...item,
        credit,
        rentPaymentCount: rentPaid.count,
        balance: debit - credit,
      };
    });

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

