import mongoose from "mongoose";
import VendorLedger from "../model/VendorLedger.js";
import Vendor from "../model/Vendor.js";
import Transaction from "../model/Transaction.js";
import Bill from "../model/Bill.js";
import VendorCredit from "../model/VendorCredit.js";
import {
  ledgerDateMatch,
  INDIRECT_EXPENSE_MATCH,
  exactNameRegex as exactName,
  sumPaid,
} from "../utils/ledgerPeriod.js";

// The "Vendor" and "Vendors" categories in Record Expense → Indirect Expense
const VENDOR_CATEGORY = /^\s*vendors?\s*$/i;

// POST /api/vendor-ledgers  → add a new vendor ledger entry: an amount owed to
// the vendor. Sent and stored as `debit`; the ledger shows it in Debit, like
// bills (see getVendorLedgers).
export const createVendorLedger = async (req, res) => {
  try {
    const {
      date,
      vendorId = "",
      vendorName,
      storeName = "",
      locCode = "",
      reference = "",
      debit = 0,
      dueDate,
      remarks = "",
      createdBy = "",
    } = req.body;

    if (!date || !vendorName) {
      return res.status(400).json({
        success: false,
        message: "date and vendorName are required fields.",
      });
    }

    const debitNum = Number(debit) || 0;
    if (debitNum <= 0) {
      return res.status(400).json({
        success: false,
        message: "Amount must be greater than 0.",
      });
    }

    const dueDateValue = dueDate ? new Date(String(dueDate).split("T")[0]) : null;
    if (dueDateValue && isNaN(dueDateValue.getTime())) {
      return res.status(400).json({
        success: false,
        message: "Payment Due Date is not a valid date.",
      });
    }

    const newLedger = await VendorLedger.create({
      date: new Date(date),
      vendorId: mongoose.isValidObjectId(vendorId) ? String(vendorId) : "",
      vendorName: String(vendorName).trim(),
      storeName,
      locCode: String(locCode),
      reference,
      debit: debitNum,
      dueDate: dueDateValue,
      credit: 0,
      balance: debitNum,
      remarks,
      createdBy,
    });

    res.status(201).json({
      success: true,
      message: "Vendor Ledger created successfully",
      data: newLedger,
    });
  } catch (error) {
    console.error("Error creating Vendor Ledger:", error);
    res.status(500).json({
      success: false,
      message: "Server error creating Vendor Ledger",
      error: error.message,
    });
  }
};

/* ── Vendor ledger ─────────────────────────────────────────────────────────
 *  Debit  = what you owe the vendor:  bills (Purchase → Bills) and entries typed
 *           in with New Vendor Ledger (stored in the entry's `debit` field).
 *  Credit = what reduces it:          purchase returns (Purchase → Purchase
 *           Return; each one its own row, on its credit date) and vendor
 *           payments (Record Expense → Indirect Expense,
 *           category "Vendor" / "Vendors", on their Ledger Date). A payment
 *           made against a bill listed here goes on that bill's row.
 *  Balance = Debit - Credit of each row on its own; the total row gives
 *           total Debit - total Credit.
 * Drafts and cancelled bills / returns are left out.
 */
const INACTIVE_STATUS = /^\s*(draft|cancelled|canceled)\s*$/i;

const dayRange = (DateFrom, DateTo) => {
  if (!DateFrom && !DateTo) return null;
  const range = {};
  if (DateFrom) {
    const from = new Date(DateFrom);
    from.setUTCHours(0, 0, 0, 0);
    range.$gte = from;
  }
  if (DateTo) {
    const to = new Date(DateTo);
    to.setUTCHours(23, 59, 59, 999);
    range.$lte = to;
  }
  return range;
};

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

const RETURN_FIELDS = {
  vendorName: 1, creditNoteNumber: 1, creditDate: 1, finalTotal: 1, warehouse: 1, branch: 1, locCode: 1,
  billId: 1, billNumber: 1, createdAt: 1,
};

const PAYMENT_FIELDS = {
  date: 1, periodDate: 1, cash: 1, rbl: 1, bank: 1, upi: 1, remark: 1, invoiceNo: 1,
  vendorId: 1, vendorName: 1, subCategory: 1, locCode: 1, createdAt: 1, billId: 1, billNumber: 1,
};

// Order of rows on the same day: what is owed first, then what reduces it
const TYPE_ORDER = { entry: 0, bill: 1, return: 2, payment: 3 };

// GET /api/vendor-ledgers?DateFrom=&DateTo=&vendorName=&locCode=  → rows + totals
export const getVendorLedgers = async (req, res) => {
  try {
    const { DateFrom, DateTo, vendorName, locCode } = req.query;
    const range = dayRange(DateFrom, DateTo);
    const byVendor = vendorName && vendorName !== "all" ? exactName(vendorName) : null;
    const byLoc = locCode && locCode !== "all" ? String(locCode) : null;

    const common = (dateField) => ({
      ...(range ? { [dateField]: range } : {}),
      ...(byVendor ? { vendorName: byVendor } : {}),
      ...(byLoc ? { locCode: byLoc } : {}),
    });

    const paymentQuery = {
      type: /^expense$/i,
      category: VENDOR_CATEGORY,
      $and: [INDIRECT_EXPENSE_MATCH, ...(range ? [ledgerDateMatch(DateFrom, DateTo)] : [])],
      ...(byLoc ? { locCode: byLoc } : {}),
    };

    const [entries, bills, returns, payments] = await Promise.all([
      VendorLedger.find(common("date")).lean(),
      Bill.find(
        { ...common("billDate"), status: { $not: INACTIVE_STATUS } },
        { vendorName: 1, billNumber: 1, billDate: 1, dueDate: 1, finalTotal: 1, warehouse: 1, branch: 1, locCode: 1, status: 1, createdAt: 1 }
      ).lean(),
      VendorCredit.find(
        { ...common("creditDate"), status: { $not: INACTIVE_STATUS } },
        RETURN_FIELDS
      ).lean(),
      Transaction.find(paymentQuery, PAYMENT_FIELDS).lean(),
    ]);

    // Payments made against a bill listed here go on that bill's row, in
    // Credit: the ones in the date range plus any others for that bill with a
    // Ledger Date up to the To date. Other payments keep their own row.
    const billIds = new Set(bills.map((b) => String(b._id)));
    const seenPayments = new Set(payments.map((t) => String(t._id)));
    const extraPayments = billIds.size
      ? (
          await Transaction.find(
            {
              type: /^expense$/i,
              category: VENDOR_CATEGORY,
              billId: { $in: [...billIds] },
              ...(range?.$lte ? ledgerDateMatch(null, DateTo) : {}),
            },
            PAYMENT_FIELDS
          ).lean()
        ).filter((t) => !seenPayments.has(String(t._id)))
      : [];
    const paymentsByBill = new Map();
    const loosePayments = [];
    [...payments, ...extraPayments].forEach((t) => {
      const key = t.billId ? String(t.billId) : "";
      if (key && billIds.has(key)) {
        if (!paymentsByBill.has(key)) paymentsByBill.set(key, []);
        paymentsByBill.get(key).push(t);
      } else if (seenPayments.has(String(t._id))) {
        loosePayments.push(t);
      }
    });

    // Payments name their vendor by id (newer) or by name (older ones)
    const vendorIds = [...new Set(payments.filter((t) => t.vendorId).map((t) => String(t.vendorId)))];
    const nameById = new Map(
      vendorIds.length
        ? (await Vendor.find({ _id: { $in: vendorIds } }, { displayName: 1 }).lean()).map((v) => [String(v._id), v.displayName])
        : []
    );

    const rows = [
      ...entries.map((e) => ({
        _id: String(e._id),
        type: "entry",
        date: e.date,
        vendorName: e.vendorName,
        storeName: e.storeName || "",
        locCode: e.locCode || "",
        reference: e.reference || "",
        dueDate: e.dueDate || null,
        debit: round2(e.debit),
        credit: 0,
        remarks: e.remarks || "",
        createdAt: e.createdAt,
      })),
      ...bills.map((b) => {
        const billPayments = paymentsByBill.get(String(b._id)) || [];
        return {
          _id: `bill-${b._id}`,
          sourceId: String(b._id),
          type: "bill",
          date: b.billDate,
          vendorName: b.vendorName,
          storeName: b.warehouse || b.branch || "",
          locCode: b.locCode || "",
          reference: b.billNumber || "",
          dueDate: b.dueDate || null,
          debit: round2(b.finalTotal),
          // Payments made against this bill
          credit: round2(billPayments.reduce((acc, t) => acc + sumPaid([t]).total, 0)),
          payments: billPayments.map((t) => ({
            _id: String(t._id),
            reference: t.invoiceNo || "",
            date: t.periodDate || t.date,
            amount: sumPaid([t]).total,
          })),
          remarks: billPayments.length
            ? `Paid: ${billPayments.map((t) => t.invoiceNo).filter(Boolean).join(", ")}`
            : "",
          createdAt: b.createdAt,
        };
      }),
      // Every purchase return is its own row, in Credit
      ...returns.map((r) => ({
        _id: `return-${r._id}`,
        sourceId: String(r._id),
        type: "return",
        date: r.creditDate,
        vendorName: r.vendorName,
        storeName: r.warehouse || r.branch || "",
        locCode: r.locCode || "",
        reference: r.creditNoteNumber || "",
        billNumber: r.billNumber || "",
        dueDate: null,
        debit: 0,
        credit: round2(r.finalTotal),
        remarks: r.billNumber ? `Returned against bill ${r.billNumber}` : "",
        createdAt: r.createdAt,
      })),
      ...loosePayments.map((t) => ({
        _id: `payment-${t._id}`,
        sourceId: String(t._id),
        type: "payment",
        date: t.periodDate || t.date,
        vendorName: (t.vendorId && nameById.get(String(t.vendorId))) || t.vendorName || t.subCategory || "",
        storeName: "",
        locCode: t.locCode || "",
        reference: t.invoiceNo || "",
        billNumber: t.billNumber || "",
        dueDate: null,
        debit: 0,
        credit: sumPaid([t]).total,
        remarks: String(t.remark || "").replace(/^\s*\[(in)?direct\]\s*/i, ""),
        createdAt: t.createdAt,
      })),
    ]
      .map((r) => ({ ...r, vendorName: String(r.vendorName || "").trim(), storeName: String(r.storeName || "").trim() }))
      .filter((r) => !byVendor || byVendor.test(r.vendorName));

    // Payments have no store name: use the one other rows give that location
    const storeByLoc = new Map();
    rows.forEach((r) => r.locCode && r.storeName && !storeByLoc.has(r.locCode) && storeByLoc.set(r.locCode, r.storeName));
    rows.forEach((r) => {
      if (!r.storeName && r.locCode) r.storeName = storeByLoc.get(r.locCode) || "";
    });

    // Sort by calendar day (as shown in India), not the exact time stored, so
    // that on the same day bills come before the returns made against them
    const dayKey = (d) =>
      d ? new Date(d).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }) : "";
    rows.sort(
      (a, b) =>
        dayKey(a.date).localeCompare(dayKey(b.date)) ||
        TYPE_ORDER[a.type] - TYPE_ORDER[b.type] ||
        new Date(a.createdAt || 0) - new Date(b.createdAt || 0)
    );

    // Each row's own balance (Debit - Credit of that row, not a running total)
    const ledgers = rows.map((r) => ({ ...r, balance: round2(r.debit - r.credit) }));

    const totals = ledgers.reduce(
      (acc, r) => {
        acc.totalDebit = round2(acc.totalDebit + r.debit);
        acc.totalCredit = round2(acc.totalCredit + r.credit);
        acc.totalBalance = round2(acc.totalDebit - acc.totalCredit);
        return acc;
      },
      { totalDebit: 0, totalCredit: 0, totalBalance: 0 }
    );

    res.status(200).json({ success: true, data: ledgers, totals, count: ledgers.length });
  } catch (error) {
    console.error("Error fetching Vendor Ledgers:", error);
    res.status(500).json({
      success: false,
      message: "Server error fetching Vendor Ledgers",
      error: error.message,
    });
  }
};

// GET /api/vendor-ledgers/open-bills?vendorId=&vendorName=
// A vendor's bills that still have something to pay, for the optional Bill
// picker in Record Expense → Indirect Expense → Vendor.
//   Due = bill total - purchase returns against it - payments made against it.
// Bills with nothing left to pay are left out.
export const getVendorOpenBills = async (req, res) => {
  try {
    const { vendorId = "", vendorName = "" } = req.query;
    const or = [];
    if (vendorId) or.push({ vendorId: String(vendorId) });
    if (String(vendorName).trim()) or.push({ vendorName: exactName(String(vendorName).trim()) });
    if (!or.length) {
      return res.status(400).json({ success: false, message: "vendorId or vendorName is required." });
    }

    const bills = await Bill.find(
      { $or: or, status: { $not: INACTIVE_STATUS } },
      { billNumber: 1, billDate: 1, dueDate: 1, finalTotal: 1, warehouse: 1, branch: 1, locCode: 1 }
    )
      .sort({ billDate: 1, createdAt: 1 })
      .lean();
    if (!bills.length) return res.status(200).json({ success: true, data: [] });

    const ids = bills.map((b) => b._id);
    const [returns, payments] = await Promise.all([
      VendorCredit.find(
        { billId: { $in: ids.map(String) }, status: { $not: INACTIVE_STATUS } },
        { billId: 1, finalTotal: 1 }
      ).lean(),
      Transaction.find(
        { type: /^expense$/i, category: VENDOR_CATEGORY, billId: { $in: ids } },
        { billId: 1, cash: 1, rbl: 1, bank: 1, upi: 1 }
      ).lean(),
    ]);

    const add = (map, key, n) => map.set(key, (map.get(key) || 0) + n);
    const returned = new Map();
    returns.forEach((r) => add(returned, String(r.billId), Number(r.finalTotal) || 0));
    const paid = new Map();
    payments.forEach((t) => add(paid, String(t.billId), sumPaid([t]).total));

    const data = bills
      .map((b) => {
        const key = String(b._id);
        const total = round2(b.finalTotal);
        const ret = round2(returned.get(key));
        const pay = round2(paid.get(key));
        return {
          _id: key,
          billNumber: b.billNumber || "",
          billDate: b.billDate,
          dueDate: b.dueDate || null,
          storeName: b.warehouse || b.branch || "",
          locCode: b.locCode || "",
          total,
          returned: ret,
          paid: pay,
          due: round2(total - ret - pay),
        };
      })
      .filter((b) => b.due > 0.009);

    res.status(200).json({ success: true, data });
  } catch (error) {
    console.error("Error fetching vendor open bills:", error);
    res.status(500).json({
      success: false,
      message: "Server error fetching vendor bills",
      error: error.message,
    });
  }
};

// DELETE /api/vendor-ledgers/:id
export const deleteVendorLedger = async (req, res) => {
  try {
    const deleted = await VendorLedger.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: "Vendor Ledger record not found" });
    }
    res.status(200).json({ success: true, message: "Vendor Ledger record deleted successfully" });
  } catch (error) {
    console.error("Error deleting Vendor Ledger:", error);
    res.status(500).json({
      success: false,
      message: "Server error deleting Vendor Ledger",
      error: error.message,
    });
  }
};
