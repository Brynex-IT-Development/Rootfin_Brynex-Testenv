import mongoose from "mongoose";
import Bill from "../model/Bill.js";
import Vendor from "../model/Vendor.js";

// Bills in these statuses are not owed to the vendor
const NOT_OWED = ["draft", "cancelled", "void"];

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

// Adds `amount` (may be negative) to the vendor's payables. False if there is no such vendor.
const addToPayables = async (vendorId, amount) => {
  if (!mongoose.isValidObjectId(vendorId)) return false; // old PostgreSQL vendor id
  const result = await Vendor.updateOne({ _id: vendorId }, { $inc: { payables: round2(amount) } });
  return result.matchedCount > 0;
};

/**
 * Brings the vendor's payables in line with one bill. The bill remembers what has
 * been counted for it (countedInPayables), so only the change is applied, calling
 * this again does nothing, and a bill that was never counted is never taken off.
 * Pass { deleted: true } after deleting the bill. Never throws: the bill itself is
 * already saved by then.
 */
export const syncBillVendorBalance = async (bill, { deleted = false } = {}) => {
  try {
    const counted = {
      vendorId: bill.countedInPayables?.vendorId || "",
      amount: Number(bill.countedInPayables?.amount) || 0,
    };
    const owed = !deleted && !NOT_OWED.includes(String(bill.status || "draft").toLowerCase());
    const next = { vendorId: String(bill.vendorId || ""), amount: owed ? round2(Number(bill.finalTotal) || 0) : 0 };

    if (counted.vendorId === next.vendorId || !counted.amount) {
      const change = round2(next.amount - counted.amount);
      if (!change) return;
      if (!(await addToPayables(next.vendorId, change))) {
        console.warn(`Payables not updated for bill ${bill.billNumber}: vendor "${next.vendorId}" not found`);
        return;
      }
    } else {
      // The bill moved to another vendor
      await addToPayables(counted.vendorId, -counted.amount);
      if (next.amount && !(await addToPayables(next.vendorId, next.amount))) {
        console.warn(`Payables not updated for bill ${bill.billNumber}: vendor "${next.vendorId}" not found`);
        next.amount = 0;
      }
    }
    if (!deleted) await Bill.updateOne({ _id: bill._id }, { $set: { countedInPayables: next } }, { timestamps: false });
  } catch (error) {
    console.error(`Error updating vendor payables for bill ${bill?.billNumber}:`, error);
  }
};
