import ExpenseTarget from "../model/ExpenseTarget.js";
import Transaction from "../model/Transaction.js";

// Expense limits are set on the Expenses page's categories ("dry cleaning",
// "maintenance expenses", ...). Direct / Indirect expenses use their own names for
// the same things ("Dry Cleaning Expense", "Repairs and Maintenance", ...), so
// every name below counts against the limit category it points to.
// Categories not listed here have no limit to compare against and are left out.
const LIMIT_CATEGORY_ALIASES = {
  "dry cleaning": ["dry cleaning expense", "dry cleaning expenses"],
  "altration": ["alteration", "alteration expense", "alteration expenses"],
  "material": [
    "materials", "raw materials and consumables", "raw materials & consumables",
    "raw materials", "raw material",
  ],
  "material/dress accessories": [
    "material / dress accessories", "raw materials / dress accessories", "raw materials/dress accessories",
  ],
  "courier charges": ["courier or freight charge", "freight charges", "freight expenses"],
  "stitching expense": ["stitching expenses", "uniform stitching"],
  "maintenance expenses": ["repairs and maintenance", "repairs & maintenance"],
  "travel exp": ["travel expense", "employee travel expenses", "cluster travelling expense"],
  "generator expense": ["generator expenses", "fuel exp", "fuel expenses"],
  "petty expenses": ["office expense", "office expenses", "office expenses [parent]"],
  "telephone internet": [
    "internet expense", "internet expenses", "telephone expense",
    "telephone & internet expense", "telephone and internet expense",
  ],
  "utility bill": ["electricity charges"],
  "waste management": [],
  "water charges": [],
  "salary": ["salary/salary advance", "salary advance", "salary and wages", "salary /salary advances/ wages"],
  "printing stationary": ["printing & stationary", "printing and stationery"],
  "staff welfare": ["staff welfare expenses"],
  "staff reimbursement": ["staff accommodation"],
  "rent": ["building rent", "store rent"],
  "asset purchase": [],
  "spot incentive": ["incentive"],
  "compensation": [],
  "marketing & promotion": [],
  "other expenses": ["refund"],
};

const CATEGORY_TO_LIMIT_KEY = new Map();
for (const [key, aliases] of Object.entries(LIMIT_CATEGORY_ALIASES)) {
  CATEGORY_TO_LIMIT_KEY.set(key, key);
  aliases.forEach((alias) => CATEGORY_TO_LIMIT_KEY.set(alias, key));
}

const toNumber = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

// What an expense cost: its payment parts added up (as the dashboard does),
// or its amount when the parts are all zero.
const expenseAmount = (t) => {
  const parts =
    Math.abs(toNumber(t.cash)) +
    Math.abs(toNumber(t.rbl || t.rblRazorPay)) +
    Math.abs(toNumber(t.bank)) +
    Math.abs(toNumber(t.upi));
  return parts || Math.abs(toNumber(t.amount));
};

// "YYYY-MM" -> first and last moment of that month (UTC, like the other reports)
const monthRange = (month) => {
  const [y, m] = month.split("-").map(Number);
  return {
    from: new Date(Date.UTC(y, m - 1, 1, 0, 0, 0, 0)),
    to: new Date(Date.UTC(y, m, 0, 23, 59, 59, 999)),
  };
};

/**
 * GET /api/reports/expense-cap?month=YYYY-MM&locCodes=702,144
 * Expense limits and what was spent against them, per store and category, for one month.
 * locCodes is optional: leave it out for every store.
 */
export const getExpenseCapReport = async (req, res) => {
  try {
    const now = new Date();
    const month = String(req.query.month || "").trim() ||
      `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
      return res.status(400).json({ success: false, message: "month must look like YYYY-MM" });
    }

    const locCodes = String(req.query.locCodes || "")
      .split(",")
      .map((c) => c.trim())
      .filter(Boolean);

    const { from, to } = monthRange(month);

    const txQuery = {
      date: { $gte: from, $lte: to },
      $or: [
        { type: { $regex: /^expense$/i } },
        { expenseType: { $in: ["direct", "indirect"] } },
      ],
    };
    if (locCodes.length) {
      // Some older transactions saved locCode as a number
      const numeric = locCodes.map(Number).filter((n) => !Number.isNaN(n));
      txQuery.locCode = { $in: [...locCodes, ...numeric] };
    }

    const [targets, transactions] = await Promise.all([
      ExpenseTarget.find(locCodes.length ? { storeCode: { $in: locCodes } } : {}).lean(),
      Transaction.find(txQuery, {
        locCode: 1, category: 1, subCategory: 1, amount: 1,
        cash: 1, rbl: 1, rblRazorPay: 1, bank: 1, upi: 1,
      }).lean(),
    ]);

    const limits = targets.map((t) => {
      const rawCat = String(t.category || "").toLowerCase().trim();
      const mappedCat = CATEGORY_TO_LIMIT_KEY.get(rawCat) || rawCat;
      const rawSub = String(t.subCategory || "").trim();
      const normalizedSub =
        rawCat === "fuel exp" && /^generator expense$/i.test(rawSub) ? "" : rawSub;
      return {
        locCode: String(t.storeCode),
        category: mappedCat,
        subCategory: normalizedSub,
        limit: toNumber(t.targetAmount),
      };
    });

    // Add up spending per store + limit category + sub-category
    const totals = new Map();
    for (const t of transactions) {
      const category = CATEGORY_TO_LIMIT_KEY.get(String(t.category || "").toLowerCase().trim());
      if (!category) continue;
      const locCode = String(t.locCode);
      const subCategory = String(t.subCategory || "").trim();
      const key = `${locCode}|${category}|${subCategory.toLowerCase()}`;
      const row = totals.get(key) || { locCode, category, subCategory, amount: 0, count: 0 };
      row.amount += expenseAmount(t);
      row.count += 1;
      totals.set(key, row);
    }

    return res.status(200).json({
      success: true,
      month,
      fromDate: from.toISOString().slice(0, 10),
      toDate: to.toISOString().slice(0, 10),
      limits,
      expenses: [...totals.values()],
    });
  } catch (error) {
    console.error("getExpenseCapReport error:", error);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
};
