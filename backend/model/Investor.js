import mongoose from "mongoose";

// One document per investment: the same person investing in another store, or
// again in the same store, gets another document with the same investorCode and name.
// Withdrawals and distribution payments are not stored here: they come from
// Record Expense → Indirect Expense ("Investors withdrawal" / "Investors
// Distribution"), see controllers/InvestorLedgerController.js.
//   Share Capital:      balance = investment - withdrawals
//   Share Distribution: distribution value = total of the monthly values
//                       (monthlyDistributions) for the months in the date range;
//                       investor profit = distribution value x capitalPercent / 100;
//                       balance = investor profit - payments
const investorSchema = new mongoose.Schema(
  {
    // Readable ID shown under the name, e.g. INV000001 (shared by the person's stores)
    investorCode: { type: String, required: true, trim: true },
    name: { type: String, required: true, trim: true },
    phone: { type: String, default: "", trim: true },
    storeName: { type: String, required: true, trim: true },
    locCode: { type: String, default: "", trim: true },
    investmentDate: { type: Date, required: true },
    investment: { type: Number, required: true, min: 0 },
    capitalPercent: { type: Number, required: true, min: 0, max: 100 },
    // Amount the store distributes, entered per month on the Share Distribution
    // Value tab: one entry per month ("YYYY-MM"), no entry = not set
    monthlyDistributions: {
      type: [
        {
          _id: false,
          month: { type: String, required: true, match: /^\d{4}-(0[1-9]|1[0-2])$/ },
          value: { type: Number, required: true, min: 0 },
        },
      ],
      default: [],
    },
    // Old single value from before monthly entries; no longer used
    distributionValue: { type: Number, default: null, min: 0 },
    remarks: { type: String, default: "", trim: true },
    createdBy: { type: String, default: "" },
  },
  { timestamps: true }
);

// Not unique: an investor can invest in the same store more than once
investorSchema.index({ investorCode: 1, locCode: 1, investmentDate: 1 });
investorSchema.index({ investmentDate: -1 });
investorSchema.index({ locCode: 1 });

const Investor = mongoose.model("Investor", investorSchema);

// Older unique indexes ("investorCode_1", then "investorCode_1_locCode_1") block
// adding the same investor again. syncIndexes drops them and builds the ones
// above; it is a no-op once they match.
const syncInvestorIndexes = () =>
  Investor.syncIndexes().catch((err) => console.warn("Investor index sync failed:", err.message));
if (mongoose.connection.readyState === 1) syncInvestorIndexes();
else mongoose.connection.once("open", syncInvestorIndexes);

export default Investor;
