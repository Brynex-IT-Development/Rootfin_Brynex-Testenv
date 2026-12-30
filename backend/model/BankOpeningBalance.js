import mongoose from "mongoose";

// Bank + UPI balances entered by hand for a fresh start. From `startDate` on, the
// Income & Expense report opens with these amounts and carries them forward.
// Set with scripts/set-bank-opening-balance.js
const BankOpeningBalanceSchema = new mongoose.Schema(
  {
    // YYYY-MM-DD: the balance is the one at the start of this day
    startDate: { type: String, required: true, unique: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    // { locCode: Bank + UPI amount }; a store that isn't listed keeps the old opening (previous day's bank + UPI)
    balances: { type: Map, of: Number, default: {} },
  },
  { timestamps: true }
);

const BankOpeningBalance = mongoose.model("BankOpeningBalance", BankOpeningBalanceSchema);
export default BankOpeningBalance;
