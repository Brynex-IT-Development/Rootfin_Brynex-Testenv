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
  nameKey,
  sumPaid,
} from "../utils/ledgerPeriod.js";

// The "Vendor" and "Vendors" categories in Record Expense → Indirect Expense
const VENDOR_CATEGORY = /^\s*vendors?\s*$/i;

// POST /api/vendor-ledgers  → add a new vendor ledger entry: an amount owed to
// the vendor. Sent and stored as `debit` (the field predates the standard
// layout); the ledger shows it as Credit (see getVendorLedgers).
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

/* ── Vendor ledger (standard layout, from your books) ─────────────────────
 *  Credit = what you owe the vendor:  bills (Purchase → Bills) and entries typed
 *           in with New Vendor Ledger (stored in the entry's `debit` field,
 *           which predates this layout).
 *  Debit  = what reduces it:          purchase returns (Purchase → Purchase
 *           Return; one made against a listed bill goes on that bill's row)
 *           and vendor payments (Record Expense → Indirect Expense,
 *           category "Vendor" / "Vendors", on their Ledger Date).
 *  Balance = Credit - Debit, running per vendor in date order.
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
      Transaction.find(paymentQuery, {
        date: 1, periodDate: 1, cash: 1, rbl: 1, bank: 1, upi: 1, remark: 1, invoiceNo: 1,
        vendorId: 1, vendorName: 1, subCategory: 1, locCode: 1, createdAt: 1,
      }).lean(),
    ]);

    // Returns made against a bill listed here go on that bill's row, in Debit:
    // the ones in the date range plus any others for that bill dated up to the
    // To date. Other returns in the range keep their own row.
    const billIds = bills.map((b) => String(b._id));
    const seen = new Set(returns.map((r) => String(r._id)));
    const extraReturns = billIds.length
      ? (
          await VendorCredit.find(
            {
              billId: { $in: billIds },
              status: { $not: INACTIVE_STATUS },
              ...(range?.$lte ? { creditDate: { $lte: range.$lte } } : {}),
            },
            RETURN_FIELDS
          ).lean()
        ).filter((r) => !seen.has(String(r._id)))
      : [];
    const returnsByBill = new Map();
    const looseReturns = [];
    [...returns, ...extraReturns].forEach((r) => {
      const key = r.billId ? String(r.billId) : "";
      if (key && billIds.includes(key)) {
        if (!returnsByBill.has(key)) returnsByBill.set(key, []);
        returnsByBill.get(key).push(r);
      } else if (seen.has(String(r._id))) {
        looseReturns.push(r); // not tied to a bill shown here: its own row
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
        debit: 0,
        credit: round2(e.debit),
        remarks: e.remarks || "",
        createdAt: e.createdAt,
      })),
      ...bills.map((b) => {
        const billReturns = returnsByBill.get(String(b._id)) || [];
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
          // Purchase returns made against this bill
          debit: round2(billReturns.reduce((acc, r) => acc + (Number(r.finalTotal) || 0), 0)),
          credit: round2(b.finalTotal),
          returns: billReturns.map((r) => ({
            _id: String(r._id),
            creditNoteNumber: r.creditNoteNumber || "",
            date: r.creditDate,
            amount: round2(r.finalTotal),
          })),
          remarks: billReturns.length
            ? `Returned: ${billReturns.map((r) => r.creditNoteNumber).filter(Boolean).join(", ")}`
            : "",
          createdAt: b.createdAt,
        };
      }),
      ...looseReturns.map((r) => ({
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
        debit: round2(r.finalTotal),
        credit: 0,
        remarks: r.billNumber ? `Returned against bill ${r.billNumber}` : "",
        createdAt: r.createdAt,
      })),
      ...payments.map((t) => ({
        _id: `payment-${t._id}`,
        sourceId: String(t._id),
        type: "payment",
        date: t.periodDate || t.date,
        vendorName: (t.vendorId && nameById.get(String(t.vendorId))) || t.vendorName || t.subCategory || "",
        storeName: "",
        locCode: t.locCode || "",
        reference: t.invoiceNo || "",
        dueDate: null,
        debit: sumPaid([t]).total,
        credit: 0,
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

    rows.sort(
      (a, b) =>
        new Date(a.date) - new Date(b.date) ||
        TYPE_ORDER[a.type] - TYPE_ORDER[b.type] ||
        new Date(a.createdAt || 0) - new Date(b.createdAt || 0)
    );

    // Running balance per vendor
    const running = new Map();
    const ledgers = rows.map((r) => {
      const key = nameKey(r.vendorName);
      const balance = round2((running.get(key) || 0) + r.credit - r.debit);
      running.set(key, balance);
      return { ...r, balance };
    });

    const totals = ledgers.reduce(
      (acc, r) => {
        acc.totalDebit = round2(acc.totalDebit + r.debit);
        acc.totalCredit = round2(acc.totalCredit + r.credit);
        acc.totalBalance = round2(acc.totalCredit - acc.totalDebit);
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
