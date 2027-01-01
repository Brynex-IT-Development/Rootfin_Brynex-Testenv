// Sets the opening Bank + UPI balance used by the Income & Expense report.
//
// 1. Fill in the amounts below: each store's full Bank + UPI balance at the START
//    of START_DATE (the closing balance of the day before).
// 2. From the backend folder, check it (nothing is saved):
//      node scripts/set-bank-opening-balance.js
// 3. Save it:
//      node scripts/set-bank-opening-balance.js --save
//
// To remove a saved balance, set every amount to null and save with the same START_DATE.
// Made a mistake? Correct the amount and save again: the same START_DATE is replaced.
// To start fresh again later, use a new START_DATE; the old one is kept for older reports.
// Uses the development database; for production put NODE_ENV=production in front.

const START_DATE = "2027-01-01";

// null = no manual balance: the store keeps the old bank amount (the previous day's
//        bank and UPI, not carried forward).
// 0    = the store starts at zero and is carried forward from there.
// If several stores share one bank account, put the account's full balance on each of them,
// exactly the same amount. One store shows the full balance; when several or all stores are
// added up, the same amount counts only once.
const BALANCES = {
  "144": 386266, // Z-Edapally
  "100": 386266, // Z-Edappal
  "133": 386266, // Z-Perinthalmanna
  "122": 386266, // Z-Kottakkal
  "700": 829637.25, // SG-Trivandrum
  "701": 829637.25, // G-Kottayam
  "702": 441262.86, // G-Edappally
  "703": null, // G-Perumbavoor
  "704": 829637.25, // G-Thrissur
  "705": 829637.25, // G-Palakkad
  "706": null, // G-Chavakkad
  "707": 829637.25, // G-Edappal
  "708": 829637.25, // G-Vadakara
  "709": 829637.25, // G-Perinthalmanna
  "710": 829637.25, // G-Manjeri
  "711": 829637.25, // G-Kottakkal
  "712": 829637.25, // G-Calicut
  "716": 829637.25, // G-Kannur
  "717": 829637.25, // G-Kalpetta
  "718": 113821.32, // G-Mg Road
  "555": 11035.36, // Dappr Squad
  "759": null, // HEAD OFFICE01
  "102": null, // Office
  "101": null, // Production
  "858": null, // Warehouse
  "103": null, // WAREHOUSE
};

// ── nothing to change below ─────────────────────────────────
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import mongoose from "mongoose";

process.chdir(path.join(path.dirname(fileURLToPath(import.meta.url)), "..")); // .env files are in backend/
const env = process.env.NODE_ENV || "development";
dotenv.config({ path: `.env.${env}` });
dotenv.config(); // fills in only what the file above didn't set

const fail = (message) => {
  console.error(`❌ ${message}`);
  process.exit(1);
};

const day = new Date(`${START_DATE}T00:00:00Z`);
if (!/^\d{4}-\d{2}-\d{2}$/.test(START_DATE) || isNaN(day) || day.toISOString().slice(0, 10) !== START_DATE) {
  fail(`START_DATE "${START_DATE}" is not a valid YYYY-MM-DD date.`);
}
for (const [locCode, amount] of Object.entries(BALANCES)) {
  if (amount !== null && !Number.isFinite(amount)) {
    fail(`Store ${locCode}: ${JSON.stringify(amount)} is not a number. Write it without quotes or commas, e.g. 125000.50`);
  }
}

const filled = Object.entries(BALANCES).filter(([, amount]) => amount !== null);
const rupees = (n) => `₹${n.toLocaleString("en-IN")}`;
console.log(`Opening Bank + UPI at the start of ${START_DATE}:`);
filled.forEach(([locCode, amount]) => console.log(`  ${locCode}: ${rupees(amount)}`));
const different = [...new Set(filled.map(([, amount]) => amount))]; // a shared balance counts once
console.log(`  Total (the same amount counted once): ${rupees(different.reduce((sum, amount) => sum + amount, 0))}`);
console.log(`  ${Object.keys(BALANCES).length - filled.length} store(s) not filled in: they keep the old bank amount`);

if (!process.argv.includes("--save")) {
  console.log(filled.length > 0
    ? "\nNothing saved. Run again with --save to save it."
    : `\nNothing changed. Run again with --save to remove the saved balance of ${START_DATE}, if there is one.`);
  process.exit(0);
}

const { default: connectMongoDB } = await import("../db/database.js");
const { default: BankOpeningBalance } = await import("../model/BankOpeningBalance.js");
try {
  await connectMongoDB();
  const where = `the ${env} database "${mongoose.connection.name}"`;
  if (filled.length === 0) {
    // Nothing filled in: go back to the old bank amounts
    const { deletedCount } = await BankOpeningBalance.deleteOne({ startDate: START_DATE });
    console.log(deletedCount
      ? `✅ Removed the manual balance of ${START_DATE} from ${where}.`
      : `No manual balance of ${START_DATE} in ${where}, nothing to remove.`);
  } else {
    await BankOpeningBalance.findOneAndUpdate(
      { startDate: START_DATE },
      { $set: { balances: Object.fromEntries(filled) } },
      { upsert: true, runValidators: true }
    );
    console.log(`✅ Saved in ${where}.`);
  }
} catch (error) {
  console.error("❌ Could not save:", error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
