/**
 * Migrate legacy "fuel exp" expense records to top-level "generator expense"
 * in MongoDB (`transactions` and `expensetargets`).
 *
 * Safe by default: runs in DRY-RUN mode unless `--apply` is passed.
 * Idempotent: safe to re-run without duplicating or corrupting data.
 *
 * Usage (run from repo root or `backend/`):
 *   # 1. Dry-run on test/dev DB (uses MONGODB_URI_DEV / MONGODB_URI from backend/.env):
 *   node backend/scripts/migrate-fuel-exp-to-generator-expense.js
 *
 *   # 2. Apply on test/dev DB:
 *   node backend/scripts/migrate-fuel-exp-to-generator-expense.js --apply
 *
 *   # 3. Run against production (preview first, then apply):
 *   node backend/scripts/migrate-fuel-exp-to-generator-expense.js --prod
 *   node backend/scripts/migrate-fuel-exp-to-generator-expense.js --prod --apply
 *   # Or pass an explicit URI directly:
 *   MONGODB_URI="mongodb+srv://..." node backend/scripts/migrate-fuel-exp-to-generator-expense.js
 *   MONGODB_URI="mongodb+srv://..." node backend/scripts/migrate-fuel-exp-to-generator-expense.js --apply
 *
 *   # Optional: load a specific env file:
 *   node backend/scripts/migrate-fuel-exp-to-generator-expense.js --env backend/.env.production --prod --apply
 */

import dns from "dns";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import mongoose from "mongoose";
import Transaction from "../model/Transaction.js";
import ExpenseTarget from "../model/ExpenseTarget.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backendDir = path.resolve(__dirname, "..");

// Parse CLI flags
const args = process.argv.slice(2);
const apply = args.includes("--apply");
const useProd = args.includes("--prod") || process.env.NODE_ENV === "production";
const help = args.includes("--help") || args.includes("-h");

const getFlagValue = (flag) => {
  const idx = args.indexOf(flag);
  return idx !== -1 && args[idx + 1] ? args[idx + 1] : null;
};

if (help) {
  console.log(`
Migrate "fuel exp" -> "generator expense" in MongoDB (transactions & expensetargets)

Flags:
  --apply          Execute updates (without this flag, runs in DRY-RUN mode only)
  --prod           Use MONGODB_URI_PROD (or MONGODB_URI) instead of MONGODB_URI_DEV
  --env <path>     Load a specific .env file (default: backend/.env)
  --uri <mongoUri> Explicitly pass MongoDB connection URI (or set MONGODB_URI env var)
  -h, --help       Show this help
`);
  process.exit(0);
}

// Fallback DNS for mongodb+srv:// lookups (matches backend/db/database.js)
try {
  dns.setServers(["8.8.8.8", "1.1.1.1"]);
} catch {
  // Ignore if restricted in current environment
}

// Capture explicit URI passed via shell env before loading .env
const explicitEnvUri = process.env.MONGODB_URI;
const explicitFlagUri = getFlagValue("--uri");

// Load env file unless --uri or explicit MONGODB_URI already provided
const customEnvPath = getFlagValue("--env");
if (customEnvPath) {
  const resolved = path.resolve(process.cwd(), customEnvPath);
  if (!fs.existsSync(resolved)) {
    console.error(`Error: env file not found: ${resolved}`);
    process.exit(1);
  }
  dotenv.config({ path: resolved, override: true });
} else if (!explicitFlagUri && !explicitEnvUri) {
  const defaultEnv = path.join(backendDir, ".env");
  if (fs.existsSync(defaultEnv)) {
    dotenv.config({ path: defaultEnv });
  }
}

const mongoUri =
  explicitFlagUri ||
  explicitEnvUri ||
  (useProd
    ? process.env.MONGODB_URI_PROD || process.env.MONGODB_URI
    : process.env.MONGODB_URI_DEV || process.env.MONGODB_URI);

if (!mongoUri) {
  console.error("Error: No MongoDB URI found. Set MONGODB_URI, pass --uri, or provide --env <path>.");
  process.exit(1);
}

const sanitizeUri = (uri) => {
  try {
    const u = new URL(uri);
    const dbName = u.pathname?.replace(/^\//, "") || "(default)";
    return `${u.protocol}//${u.host}/${dbName}`;
  } catch {
    return "(custom URI)";
  }
};

const FUEL_EXP_REGEX = /^\s*fuel\s+exp\s*$/i;
const GEN_SUB_REGEX = /^\s*generator\s+expense\s*$/i;

const targetPriority = (doc) => {
  const sub = String(doc.subCategory || "").trim();
  if (GEN_SUB_REGEX.test(sub)) return 0;
  if (sub === "" || /^all$/i.test(sub)) return 1;
  return 2;
};

async function run() {
  console.log("============================================================");
  console.log(`Mode   : ${apply ? "APPLY (writes enabled)" : "DRY-RUN (read-only preview)"}`);
  console.log(`Target : ${sanitizeUri(mongoUri)}`);
  console.log("============================================================");

  await mongoose.connect(mongoUri);
  console.log(`Connected to database: ${mongoose.connection.name}\n`);

  // ── 1. Inspect Transactions ────────────────────────────────────────────────
  const fuelTxns = await Transaction.find(
    { category: { $regex: FUEL_EXP_REGEX } },
    { _id: 1, date: 1, locCode: 1, category: 1, subCategory: 1, amount: 1 }
  ).lean();

  const txWithGenSub = fuelTxns.filter((t) => GEN_SUB_REGEX.test(String(t.subCategory || "")));
  const txWithEmptySub = fuelTxns.filter((t) => String(t.subCategory || "").trim() === "");
  const txWithOtherSub = fuelTxns.filter(
    (t) =>
      String(t.subCategory || "").trim() !== "" &&
      !GEN_SUB_REGEX.test(String(t.subCategory || ""))
  );

  console.log(`[transactions] Found ${fuelTxns.length} document(s) with category "fuel exp":`);
  console.log(`  - With subCategory "Generator Expense" (will set category="generator expense", subCategory=""): ${txWithGenSub.length}`);
  console.log(`  - With empty subCategory (will set category="generator expense"):                              ${txWithEmptySub.length}`);
  console.log(`  - With other subCategory (will set category="generator expense", keep subCategory):            ${txWithOtherSub.length}`);
  if (txWithOtherSub.length > 0) {
    const distinctSubs = [...new Set(txWithOtherSub.map((t) => t.subCategory))];
    console.log(`    Other subCategories found: ${JSON.stringify(distinctSubs)}`);
  }

  // ── 2. Inspect ExpenseTargets ──────────────────────────────────────────────
  const fuelTargets = await ExpenseTarget.find({
    category: { $regex: FUEL_EXP_REGEX },
  }).lean();

  const existingGenTargets = await ExpenseTarget.find({
    category: "generator expense",
    subCategory: "",
  }).lean();
  const existingGenByStore = new Map(existingGenTargets.map((t) => [String(t.storeCode), t]));

  const fuelTargetsByStore = new Map();
  for (const t of fuelTargets) {
    const code = String(t.storeCode);
    if (!fuelTargetsByStore.has(code)) fuelTargetsByStore.set(code, []);
    fuelTargetsByStore.get(code).push(t);
  }

  const targetPlan = {
    migrate: [], // { doc, duplicatesToDelete: [] }
    deleteOnly: [], // already has a "generator expense" target for that store
  };

  for (const [storeCode, docs] of fuelTargetsByStore.entries()) {
    docs.sort((a, b) => {
      const pDiff = targetPriority(a) - targetPriority(b);
      if (pDiff !== 0) return pDiff;
      return new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0);
    });

    if (existingGenByStore.has(storeCode)) {
      targetPlan.deleteOnly.push({
        storeCode,
        existing: existingGenByStore.get(storeCode),
        redundantDocs: docs,
      });
    } else {
      const [primary, ...duplicates] = docs;
      targetPlan.migrate.push({
        storeCode,
        primary,
        duplicates,
      });
    }
  }

  console.log(`\n[expensetargets] Found ${fuelTargets.length} document(s) with category "fuel exp" across ${fuelTargetsByStore.size} store(s):`);
  console.log(`  - Stores to migrate primary target to ("generator expense", subCategory=""): ${targetPlan.migrate.length}`);
  for (const item of targetPlan.migrate) {
    console.log(
      `    * storeCode=${item.storeCode}: "${item.primary.category}" / "${item.primary.subCategory || ""}" (limit=${item.primary.targetAmount})` +
        (item.duplicates.length ? ` + delete ${item.duplicates.length} duplicate(s)` : "")
    );
  }
  console.log(`  - Stores already having ("generator expense", "") (will remove redundant old "fuel exp"): ${targetPlan.deleteOnly.length}`);
  for (const item of targetPlan.deleteOnly) {
    console.log(
      `    * storeCode=${item.storeCode}: keeping existing limit=${item.existing.targetAmount}, deleting ${item.redundantDocs.length} old doc(s)`
    );
  }

  if (!apply) {
    console.log("\nDRY-RUN complete — no changes were written.");
    console.log("Re-run with `--apply` to execute these updates.");
    await mongoose.disconnect();
    return;
  }

  // ── 3. Apply Updates ───────────────────────────────────────────────────────
  console.log("\nApplying updates...");

  let txGenUpdated = 0;
  if (txWithGenSub.length > 0) {
    const res = await Transaction.updateMany(
      { _id: { $in: txWithGenSub.map((t) => t._id) } },
      { $set: { category: "generator expense", subCategory: "" } }
    );
    txGenUpdated = res.modifiedCount;
  }

  let txOtherUpdated = 0;
  const remainingTxIds = [...txWithEmptySub, ...txWithOtherSub].map((t) => t._id);
  if (remainingTxIds.length > 0) {
    const res = await Transaction.updateMany(
      { _id: { $in: remainingTxIds } },
      { $set: { category: "generator expense" } }
    );
    txOtherUpdated = res.modifiedCount;
  }

  let targetsMigrated = 0;
  let targetsDeleted = 0;

  for (const item of targetPlan.migrate) {
    if (item.duplicates.length > 0) {
      const delRes = await ExpenseTarget.deleteMany({
        _id: { $in: item.duplicates.map((d) => d._id) },
      });
      targetsDeleted += delRes.deletedCount;
    }
    const updRes = await ExpenseTarget.updateOne(
      { _id: item.primary._id },
      { $set: { category: "generator expense", subCategory: "" } }
    );
    targetsMigrated += updRes.modifiedCount;
  }

  for (const item of targetPlan.deleteOnly) {
    const delRes = await ExpenseTarget.deleteMany({
      _id: { $in: item.redundantDocs.map((d) => d._id) },
    });
    targetsDeleted += delRes.deletedCount;
  }

  // Verify remaining counts
  const remainingFuelTx = await Transaction.countDocuments({
    category: { $regex: FUEL_EXP_REGEX },
  });
  const remainingFuelTargets = await ExpenseTarget.countDocuments({
    category: { $regex: FUEL_EXP_REGEX },
  });

  console.log("\n============================================================");
  console.log("Migration complete:");
  console.log(`  transactions updated (cleared Generator Expense sub): ${txGenUpdated}`);
  console.log(`  transactions updated (category only):                 ${txOtherUpdated}`);
  console.log(`  expensetargets migrated:                              ${targetsMigrated}`);
  console.log(`  expensetargets redundant/duplicates removed:          ${targetsDeleted}`);
  console.log(`  remaining "fuel exp" transactions:                    ${remainingFuelTx}`);
  console.log(`  remaining "fuel exp" expensetargets:                  ${remainingFuelTargets}`);
  console.log("============================================================");

  await mongoose.disconnect();
}

run().catch(async (err) => {
  console.error("Migration failed:", err);
  try {
    await mongoose.disconnect();
  } catch {
    // ignore
  }
  process.exit(1);
});
