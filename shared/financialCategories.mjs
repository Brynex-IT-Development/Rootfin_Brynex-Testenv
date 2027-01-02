export const EXPENSE_CATEGORIES = new Set([
  "petty expenses", "staff reimbursement", "maintenance expenses", "telephone internet",
  "utility bill", "salary", "rent", "courier charges", "asset purchase", "promotion_services",
  "spot incentive", "other expenses", "shoe sales return",
  "shirt sales return", "dry cleaning", "altration", "material", "travel exp", "fuel exp",
  "waste management", "water charges", "printing stationary", "staff welfare",
  "staff accommodation", "incentive", "write off",
  "office supplies", "bank fees and charges", "travel expense", "directors travelling expense",
  "employee travel expenses", "cluster travelling expense", "telephone expense", "automobile expense",
  "it and internet expenses", "rent expense", "janitorial expense", "postage", "bad debt",
  "salaries and employee wages", "meals and entertainment", "depreciation expense", "consultant expense",
  "repairs and maintenance", "repairs & maintenance", "other expenses", "lodging", "transportation expense",
  "depreciation and amortisation", "epf contribution-employer", "esi contribution-employer",
  "interest and fine", "fines and penalties", "rates & taxes", "interest on tds",
  "fine's and penalty-electricity", "interest & late fee", "telephone & internet expense",
  "office expenses [parent]", "printing and stationery", "printing & stationary", "internet expenses",
  "internet expense", "office expenses", "office expense", "printer consumables", "fuel expenses",
  "legal charges", "charity", "cleaning expenses", "labour charges office", "parking charge",
  "subscription charges", "marketing & promotion", "advertising and marketing", "salary and wages",
  "salary/salary advance", "salary advance", "employee wages", "overtime payment", "consultation charges", "accounting charges",
  "bank charges", "finance charges", "paytm deductions", "car loan interest", "emi", "utility charges",
  "electricity charges", "staff welfare expenses", "staff food and accomodation", "gift expenses",
  "rent expenses - warehouse", "generator expense", "generator expenses", "meeting expenses", "vehicle insurance",
  "printer service", "domain purchase", "filing fees", "selling expenses", "discount allowed",
  "equipment rent", "mca charges", "gst late fees and interest", "rental supplies expense",
  "training & development expenses", "interior designing", "audit fee", "lease registration charges",
  "payment gateway charges", "house rent allowance", "utility connection / government fees",
  "tds late fee", "trademark expense", "cost of goods sold", "labor", "materials", "subcontractor",
  "job costing", "transportation expenses", "freight expenses", "dry cleaning expenses",
  "uniform stitching", "stitching expense", "stitching expenses", "alteration expense", "material/dress accessories", "material / dress accessories", "raw materials / dress accessories", "raw materials and consumables",
  "raw materials", "raw material", "raw materials & consumables", "raw materials/dress accessories",
  "freight charges", "product expenses", "labour charges - warehouse", "uniform expense", "food expense",
  "refund"
]);

export const isExpenseCategory = (transaction) => {
  const type = (transaction?.type || "").toLowerCase();
  const category = (transaction?.category || "").toLowerCase().trim();
  const expenseType = (transaction?.expenseType || "").toLowerCase().trim();
  const remarks = (transaction?.remark || transaction?.remarks || "").toUpperCase();
  const isDirectOrIndirect =
    expenseType === "direct" ||
    expenseType === "indirect" ||
    remarks.includes("[DIRECT") ||
    remarks.includes("[INDIRECT") ||
    type === "direct" ||
    type === "indirect" ||
    type === "direct expense" ||
    type === "indirect expense";

  return type === "expense" || isDirectOrIndirect || EXPENSE_CATEGORIES.has(category);
};
