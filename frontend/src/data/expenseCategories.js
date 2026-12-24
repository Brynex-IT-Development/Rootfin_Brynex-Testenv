// Store expense categories: the Expenses page records expenses under these,
// "Set Expense Limit" sets limits on them, and the Expense Cap Report compares the two.
// `value` is what gets saved (keep it unchanged so old entries still match);
// `label` is what people see.
export const STORE_EXPENSE_CATEGORIES = [
  { value: "dry cleaning",          label: "Dry Cleaning" },
  { value: "altration",             label: "Altration" },
  { value: "material",              label: "Material" },
  { value: "courier charges",       label: "Courier Charges" },
  { value: "maintenance expenses",  label: "Repairs & Maintenance",        subs: ["Ac service", "Interior Maintenance", "Glass Cleaning", "Electrical work"] },
  { value: "travel exp",            label: "Travel Exp",                   subs: ["Fuel", "Bus", "Train", "Other"] },
  { value: "fuel exp",              label: "Fuel Exp",                     subs: ["Generator Expense"] },
  { value: "petty expenses",        label: "Office Expense" },
  { value: "telephone internet",    label: "Internet Expense",             subs: ["Telephone/wifi"] },
  { value: "utility bill",          label: "Electricity Charges" },
  { value: "waste management",      label: "Waste Management" },
  { value: "water charges",         label: "Water Charges" },
  { value: "salary",                label: "Salary/Salary Advance" },
  { value: "printing stationary",   label: "Printing & Stationary",        subs: ["Printout", "Books/pen/Checklist/Register/Bill Book/Voucher", "Stationary Items"] },
  { value: "staff welfare",         label: "Staff Welfare",                subs: ["Cake purchase", "Food allowance on Special Occassion", "Other Refreshment"] },
  { value: "staff reimbursement",   label: "Staff Accommodation",          subs: ["Staff room rent", "Electricity"] },
  { value: "rent",                  label: "Building Rent" },
  { value: "asset purchase",        label: "Asset Purchase",               subs: ["Steamer", "Chairs", "Electronic Items", "Any other Furniture items"] },
  { value: "spot incentive",        label: "Incentive",                    subs: ["Spot incentive", "Weekly incentive"] },
  { value: "compensation",          label: "Compensation" },
  { value: "other expenses",        label: "Refund",                       subs: ["Security Refund", "Cancellation Refund", "Compensation"] },
  { value: "bulk amount transfer",  label: "Cash to Bank" },
];
