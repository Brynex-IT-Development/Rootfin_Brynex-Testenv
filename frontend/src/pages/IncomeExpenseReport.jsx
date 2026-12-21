import React, { useState, useCallback, useEffect, useMemo, useRef } from "react";
import { Helmet } from "react-helmet";
import { RefreshCw, ChevronDown, ChevronRight, Filter, TrendingUp, TrendingDown, ArrowUpDown, ShieldCheck, ShieldAlert, Landmark, FileSpreadsheet, FileText } from "lucide-react";
import { CSVLink } from "react-csv";
import Headers from "../components/Header.jsx";
import baseUrl from "../api/api";
import useSidebar from "../hooks/useSidebar";

const TWS_BASE = "https://rentalapi.rootments.live/api/GetBooking";

const fmt = (n) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2 }).format(n || 0);

// TWS gives one cash/razorpay/bank/UPI split for the whole RentOut payment, which covers both
// the security deposit and the balance payable. Share each part across the modes in the same
// ratio the customer paid, so each part keeps its own total and the modes are not counted twice.
const PAYMENT_MODES = ["cash", "rbl", "bank", "upi"];
const round2 = (n) => Math.round(n * 100) / 100;
const splitAmountByModes = (amount, paid) => {
  const paidTotal = PAYMENT_MODES.reduce((s, m) => s + (paid[m] || 0), 0);
  if (!amount || paidTotal <= 0) return { cash: amount || 0, rbl: 0, bank: 0, upi: 0 };
  const split = {};
  PAYMENT_MODES.forEach(m => { split[m] = round2(amount * (paid[m] || 0) / paidTotal); });
  // Put the rounding leftover on the largest mode so the parts add up to amount exactly
  const largest = PAYMENT_MODES.reduce((a, b) => (Math.abs(split[b]) > Math.abs(split[a]) ? b : a));
  split[largest] = round2(split[largest] + amount - PAYMENT_MODES.reduce((s, m) => s + split[m], 0));
  return split;
};

const today = () => new Date().toISOString().slice(0, 10);
const firstOfMonth = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
};

// Dropdown-style filter buttons (Categories, Store / Department). index.css
// forces every non-submit <button> to display:inline-block, inherit its
// font-size and have a transparent border; the "!" utilities win over that,
// so the arrow stays on the same line and the box matches the date inputs.
const filterButtonClass =
  "w-full h-[38px] bg-white border! border-gray-300! rounded-lg px-3 text-xs! leading-none font-medium text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600! transition-all shadow-sm cursor-pointer text-left flex! items-center justify-between gap-2";

// Day whose saved closing is the opening balance for `fromDate` ("YYYY-MM-DD"):
// the day before, but never before 2025-01-01 (same rule as Financial Summary).
const openingDateFor = (fromDate) => {
  const [y, m, d] = String(fromDate).split("-").map(Number);
  if (!y || !m || !d) return fromDate;
  if (fromDate < "2025-01-01") return "2025-01-01";
  return new Date(Date.UTC(y, m - 1, d - 1)).toISOString().slice(0, 10);
};

const STORE_LIST = [
  { locName: "Dappr Squad", locCode: "555" },
  { locName: "G-Edappal", locCode: "707" },
  { locName: "G-Edappally", locCode: "702" },
  { locName: "G-Kalpetta", locCode: "717" },
  { locName: "G-Kannur", locCode: "716" },
  { locName: "G-Kottakkal", locCode: "711" },
  { locName: "G-Kottayam", locCode: "701" },
  { locName: "G-Manjeri", locCode: "710" },
  { locName: "G-Mg Road", locCode: "718" },
  { locName: "G-Palakkad", locCode: "705" },
  { locName: "G-Perinthalmanna", locCode: "709" },
  { locName: "G-Perumbavoor", locCode: "703" },
  { locName: "G-Thrissur", locCode: "704" },
  { locName: "G-Vadakara", locCode: "708" },
  { locName: "G-Chavakkad", locCode: "706" },
  { locName: "G-Calicut", locCode: "712" },
  { locName: "HEAD OFFICE01", locCode: "759" },
  { locName: "Office", locCode: "102" },
  { locName: "Production", locCode: "101" },
  { locName: "SG-Trivandrum", locCode: "700" },
  { locName: "Warehouse", locCode: "858" },
  { locName: "WAREHOUSE", locCode: "103" },
  { locName: "Z-Edappal", locCode: "100" },
  { locName: "Z-Edapally", locCode: "144" },
  { locName: "Z-Kottakkal", locCode: "122" },
  { locName: "Z-Perinthalmanna", locCode: "133" },
];

const EXPENSE_CATEGORIES = new Set([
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
  "rent expenses - warehouse", "generator expenses", "meeting expenses", "vehicle insurance",
  "printer service", "domain purchase", "filing fees", "selling expenses", "discount allowed",
  "equipment rent", "mca charges", "gst late fees and interest", "rental supplies expense",
  "training & development expenses", "interior designing", "audit fee", "lease registration charges",
  "payment gateway charges", "house rent allowance", "utility connection / government fees",
  "tds late fee", "trademark expense", "cost of goods sold", "labor", "materials", "subcontractor",
  "job costing", "transportation expenses", "freight expenses", "dry cleaning expenses",
  "uniform stitching", "alteration expense", "raw materials / dress accessories", "raw materials and consumables",
  "raw materials", "raw material", "raw materials & consumables", "raw materials/dress accessories",
  "freight charges", "product expenses", "labour charges - warehouse", "uniform expense", "food expense",
  "refund"
]);

// Maps raw DB category values → human-readable display labels
const CATEGORY_LABEL_MAP = {
  "dry cleaning":                       "Dry Cleaning Expense",
  "dry cleaning expense":               "Dry Cleaning Expense",
  "dry cleaning expenses":              "Dry Cleaning Expense",
  "altration":                          "Alteration Expense",
  "alteration":                         "Alteration Expense",
  "alteration expense":                 "Alteration Expense",
  "alteration expenses":                "Alteration Expense",
  "material":                           "Material/Dress Accessories",
  "materials":                          "Material/Dress Accessories",
  "material/dress accessories":         "Material/Dress Accessories",
  "material / dress accessories":       "Material/Dress Accessories",
  "raw materials / dress accessories":  "Material/Dress Accessories",
  "raw materials/dress accessories":    "Material/Dress Accessories",
  "courier charges":                    "Courier Charges",
  "maintenance expenses":               "Repairs and Maintenance",
  "repairs and maintenance":            "Repairs and Maintenance",
  "repairs & maintenance":              "Repairs and Maintenance",
  "travel exp":                         "Travel Expense",
  "travel expense":                     "Travel Expense",
  "directors travelling expense":       "Directors Travelling Expense",
  "employee travel expenses":           "Travel Expense",
  "cluster travelling expense":         "Travel Expense",
  "fuel exp":                           "Travel Expense",
  "fuel expenses":                      "Travel Expense",
  "petty expenses":                     "Office Expenses",
  "office expense":                     "Office Expenses",
  "office expenses":                    "Office Expenses",
  "office expenses [parent]":           "Office Expenses",
  "office supplies":                    "Office Supplies",
  "telephone internet":                 "Telephone & Internet Expense",
  "internet expense":                   "Telephone & Internet Expense",
  "internet expenses":                  "Telephone & Internet Expense",
  "telephone expense":                  "Telephone & Internet Expense",
  "telephone & internet expense":       "Telephone & Internet Expense",
  "it and internet expenses":           "IT related expenses",
  "it related expenses":                "IT related expenses",
  "it expenses":                        "IT related expenses",
  "utility bill":                       "Electricity Charges",
  "electricity charges":                "Electricity Charges",
  "utility charges":                    "Utility Charges",
  "utility connection / government fees":"Utility Connection / Government Fees",
  "waste management":                   "Waste Management",
  "water charges":                      "Water Charges",
  "salary":                             "Salary",
  "salary/salary advance":              "Salary Advance",
  "salary advance":                     "Salary Advance",
  "salary and wages":                   "Salary",
  "salaries and employee wages":        "Employee Wages",
  "employee wages":                     "Employee Wages",
  "overtime payment":                   "Overtime Payment",
  "printing stationary":                "Printing & Stationary",
  "printing & stationary":              "Printing & Stationary",
  "printing and stationery":            "Printing and Stationery",
  "printer consumables":                "Printer Consumables",
  "printer service":                    "Printer Service",
  "staff welfare":                      "Staff Welfare",
  "staff welfare expenses":             "Staff Welfare Expenses",
  "staff reimbursement":                "Staff Accommodation",
  "staff accommodation":                "Staff Accommodation",
  "staff food and accomodation":        "Staff Food And Accomodation",
  "rent":                               "Building Rent",
  "store rent":                         "Building Rent",
  "building rent":                      "Building Rent",
  "rent expense":                       "Rent Expense",
  "rent expenses - warehouse":          "Rent Expenses - Warehouse",
  "equipment rent":                     "Equipment Rent",
  "asset purchase":                     "Asset Purchase",
  "compensation":                       "Compensation",
  "incentive":                          "Incentive",
  "spot incentive":                     "Incentive",
  "other expenses":                     "Refund",
  "refund":                             "Refund",
  "bulk amount transfer":               "Cash to Bank",
  "cash to bank":                       "Cash to Bank",
  "write off":                          "Write Off",
  "promotion_services":                 "Promotion / Services",
  "shoe sales return":                  "Shoe Sales Return",
  "shirt sales return":                 "Shirt Sales Return",
  "returnable income":                  "Returnable Income",
  "security refund":                    "Security Refund",
  "holded security refund":             "Security Refund",
  "bank to cash":                       "Bank to Cash",
  "cash to branch":                     "Bank to Cash",
  "petty cash received":                "Petty Cash Received",
  "bank fees and charges":              "Bank Fees and Charges",
  "bank charges":                       "Bank Charges",
  "finance charges":                    "Finance Charges",
  "automobile expense":                 "Automobile Expense",
  "janitorial expense":                 "Janitorial Expense",
  "postage":                            "Postage",
  "bad debt":                           "Bad Debt",
  "meals and entertainment":            "Meals and Entertainment",
  "depreciation expense":               "Depreciation Expense",
  "depreciation and amortisation":      "Depreciation And Amortisation",
  "consultant expense":                 "Consultant Expense",
  "consultation charges":               "Consultation Charges",
  "accounting charges":                 "Accounting Charges",
  "lodging":                            "Lodging",
  "transportation expense":             "Transportation Expense",
  "transportation expenses":            "Transportation Expenses",
  "freight charges":                    "Freight Charges",
  "freight expenses":                   "Freight Expenses",
  "epf contribution-employer":          "EPF Contribution-Employer",
  "esi contribution-employer":          "ESI Contribution-Employer",
  "interest and fine":                  "Interest and Fine",
  "interest & late fee":                "Interest & Late fee",
  "interest on tds":                    "TDS",
  "tds late fee":                       "TDS",
  "fines and penalties":                "Fines and Penalties",
  "fine's and penalty-electricity":     "Fine's and penalty-Electricity",
  "rates & taxes":                      "Rates & Taxes",
  "legal charges":                      "Legal Charges",
  "charity":                            "Charity",
  "cleaning expenses":                  "Cleaning Expenses",
  "labour charges office":              "Labour charge",
  "labour charge office":               "Labour charge",
  "labour charges":                     "Labour charge",
  "labour charge":                      "Labour charge",
  "labour charges - warehouse":         "Labour Charges - Warehouse",
  "gst late fees and interest":         "GST fees",
  "gst late fees":                      "GST fees",
  "gst late fee":                       "GST fees",
  "gst fees":                           "GST fees",
  "tds":                                "TDS",
  "uniform stitching":                  "Stitching expense",
  "stitching expense":                  "Stitching expense",
  "stitching expenses":                 "Stitching expense",
  "raw materials and consumables":      "Raw Materials And Consumables",
  "raw materials & consumables":        "Raw Materials And Consumables",
  "raw materials":                      "Raw Materials And Consumables",
  "raw material":                       "Raw Materials And Consumables",
  "product expenses":                   "Product expenses",
  "uniform expense":                    "Uniform Expense",
  "food expense":                       "Food expense"
};

const getCategoryLabel = (cat) =>
  CATEGORY_LABEL_MAP[(cat || "").toLowerCase().trim()] || cat;

const getTxId = (t) => String(t?._id?.$oid || t?._id || t?.id || "");



export default function IncomeExpenseReport() {
  const isSidebarOpen = useSidebar();
  const user = JSON.parse(localStorage.getItem("rootfinuser")) || {};
  const isAdmin = (user.power || "").toLowerCase() === "admin" || (user.role || "").toLowerCase() === "admin";
  const isSuperAdmin = (user.role || "").toLowerCase() === "superadmin";
  const isClusterManager = (user.role || "").toLowerCase() === "cluster_manager";
  const isFinancialHead = (user.role || "").toLowerCase() === "financial_head";
  const clusterAllowedLocCodes = user.allowedLocCodes || [];
  const canSelectStore = isAdmin || isSuperAdmin || isClusterManager || isFinancialHead;
  const userCanSeeAdminExpenses = isAdmin || isSuperAdmin || isClusterManager || isFinancialHead;

  const [fromDate, setFromDate] = useState(firstOfMonth());
  const [toDate, setToDate] = useState(today());
  const [filterCategories, setFilterCategories] = useState([]);
  const [showCategoryDropdown, setShowCategoryDropdown] = useState(false);
  // Store / Department filter: the picked locCodes; empty = all of them
  const [selectedStores, setSelectedStores] = useState([]);
  const [showStoreDropdown, setShowStoreDropdown] = useState(false);

  const [incomeRows, setIncomeRows] = useState([]);
  const [returnableIncomeRows, setReturnableIncomeRows] = useState([]);
  const [expenseRows, setExpenseRows] = useState([]);
  const [holdedSecurityRefundRows, setHoldedSecurityRefundRows] = useState([]);
  const [cashToBankRows, setCashToBankRows] = useState([]);
  const [bankToCashRows, setBankToCashRows] = useState([]);
  // Opening balance per fetched store for the day before From Date:
  // { locCode, cash, rbl, bank, upi, found }, all read the way Day Book does
  const [openingBalances, setOpeningBalances] = useState([]);
  const [openingDate, setOpeningDate] = useState("");
  // Bank & store type given to each store when created / edited: { [locCode]: ... }
  const [storeBanks, setStoreBanks] = useState({});
  const [storeTypes, setStoreTypes] = useState({});
  const [dynamicStores, setDynamicStores] = useState([]);

  useEffect(() => {
    const API = baseUrl?.baseUrl?.replace(/\/$/, "") || "http://localhost:7000";
    const staticCodes = new Set(STORE_LIST.map((s) => s.locCode));
    fetch(`${API}/user/getAllUsers`)
      .then((r) => (r.ok ? r.json() : {}))
      .then((data) => {
        // Several users can share a store's locCode: take the first one that has bank / storeType set
        const bankMap = {};
        const typeMap = {};
        const extraStoresMap = new Map();
        (data?.users || []).forEach((u) => {
          const lc = String(u?.locCode ?? "").trim();
          if (!lc) return;
          const bank = String(u?.bankName ?? "").trim();
          if (bank && !bankMap[lc]) bankMap[lc] = bank;

          const sType = String(u?.storeType ?? "").trim().toLowerCase();
          if ((sType === "direct" || sType === "franchise") && !typeMap[lc]) {
            typeMap[lc] = sType;
          }

          // Include newly added stores not in static STORE_LIST
          const role = String(u?.role ?? "").trim().toLowerCase();
          const isNonStoreRole = ["cluster_manager", "superadmin", "financial_head"].includes(role);
          const name = String(u?.storeName || u?.username || "").trim();
          if (!staticCodes.has(lc) && !extraStoresMap.has(lc) && name && (sType || !isNonStoreRole)) {
            extraStoresMap.set(lc, { locName: name, locCode: lc });
          }
        });
        setStoreBanks(bankMap);
        setStoreTypes(typeMap);
        setDynamicStores(Array.from(extraStoresMap.values()));
      })
      .catch((err) => console.warn("Could not load store metadata:", err));
  }, []);

  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [expanded, setExpanded] = useState({});
  const [exportingPdf, setExportingPdf] = useState(false);
  const [exportingExcel, setExportingExcel] = useState(false);

  const tableContainerRef = useRef(null);

  // Close dropdown when clicking outside
  React.useEffect(() => {
    const handleClickOutside = (event) => {
      const categoryDropdown = document.getElementById('category-dropdown-container');
      if (categoryDropdown && !categoryDropdown.contains(event.target)) {
        setShowCategoryDropdown(false);
      }
      const storeDropdown = document.getElementById('store-dropdown-container');
      if (storeDropdown && !storeDropdown.contains(event.target)) {
        setShowStoreDropdown(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const DEPT_LOC_CODES = ["759", "102", "101", "858", "103"];
  const DEFAULT_FRANCHISE_LOC_CODES = ["706", "703"]; // G-Chavakkad (706), G-Perumbavoor (703)
  const allStoresList = useMemo(
    () => [...STORE_LIST, ...dynamicStores],
    [dynamicStores]
  );
  const ALL_LOC_CODES = isClusterManager
    ? clusterAllowedLocCodes
    : allStoresList.map(s => s.locCode);

  const isFranchiseLoc = (code) => {
    const explicit = storeTypes[code];
    if (explicit === "franchise") return true;
    if (explicit === "direct") return false;
    return DEFAULT_FRANCHISE_LOC_CODES.includes(code);
  };

  // Choices in the Store / Department filter
  const storeOptions = isClusterManager
    ? allStoresList.filter((s) => clusterAllowedLocCodes.includes(s.locCode) && !DEPT_LOC_CODES.includes(s.locCode))
    : allStoresList.filter((s) => !DEPT_LOC_CODES.includes(s.locCode));
  const franchiseOptions = storeOptions
    .filter((s) => isFranchiseLoc(s.locCode))
    .sort((a, b) => {
      const ia = DEFAULT_FRANCHISE_LOC_CODES.indexOf(a.locCode);
      const ib = DEFAULT_FRANCHISE_LOC_CODES.indexOf(b.locCode);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.locName.localeCompare(b.locName);
    });
  const deptOptions = (isAdmin || isSuperAdmin || isFinancialHead)
    ? allStoresList.filter((s) => DEPT_LOC_CODES.includes(s.locCode))
    : [];
  const storeOptionCodes = storeOptions.map((s) => s.locCode);
  const franchiseOptionCodes = franchiseOptions.map((s) => s.locCode);
  const deptOptionCodes = deptOptions.map((s) => s.locCode);
  const allChoiceLabel = isClusterManager ? "All My Stores" : "All (Stores & Departments)";

  const sameCodes = (a, b) => a.length === b.length && a.every((c) => b.includes(c));
  const hasAllCodes = (codes) => codes.length > 0 && codes.every((c) => selectedStores.includes(c));

  const toggleStoreCode = (code) =>
    setSelectedStores((prev) => (prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]));

  // Ticks or unticks a whole group (Stores / Franchise / Departments)
  const toggleStoreGroup = (codes) =>
    setSelectedStores((prev) =>
      codes.every((c) => prev.includes(c))
        ? prev.filter((c) => !codes.includes(c))
        : [...prev, ...codes.filter((c) => !prev.includes(c))]
    );

  const storeName = (code) => allStoresList.find((s) => s.locCode === code)?.locName || code;

  // Short text for the dropdown button
  const getStoreSelectionLabel = () => {
    if (selectedStores.length === 0) return allChoiceLabel;
    if (storeOptionCodes.length && sameCodes(selectedStores, storeOptionCodes)) return isClusterManager ? "All My Stores" : "All Stores";
    if (franchiseOptionCodes.length && sameCodes(selectedStores, franchiseOptionCodes)) return "All Franchise";
    if (deptOptionCodes.length && sameCodes(selectedStores, deptOptionCodes)) return "All Departments";
    if (selectedStores.length === 1) return storeName(selectedStores[0]);
    return `${selectedStores.length} selected`;
  };

  // Full text for the printed report header
  const getStoreFilterText = () => {
    const label = getStoreSelectionLabel();
    return selectedStores.length > 1 && label.endsWith("selected")
      ? selectedStores.map(storeName).join(", ")
      : label;
  };

  const fetchData = useCallback(async () => {
    setLoading(true);
    setHasSearched(true);
    setIncomeRows([]);
    setReturnableIncomeRows([]);
    setExpenseRows([]);
    setHoldedSecurityRefundRows([]);
    setCashToBankRows([]);
    setBankToCashRows([]);
    setOpeningBalances([]);
    setExpanded({});
    try {
      const API = baseUrl?.baseUrl?.replace(/\/$/, "") || "http://localhost:7000";

      const safeFetch = async (url) => {
        try {
          const res = await fetch(url);
          if (!res.ok) { console.warn(`TWS fetch failed (${res.status}): ${url}`); return {}; }
          return await res.json();
        } catch (e) { console.warn("TWS fetch error:", url, e.message); return {}; }
      };

      // Store users: their own store. Others: the ticked stores, or all of them.
      const locCodesToFetch = !canSelectStore
        ? (user.locCode ? [String(user.locCode)] : [])
        : selectedStores.length > 0
          ? selectedStores
          : ALL_LOC_CODES;
      // "All" for admins / financial head: one LocCode=all query covers every
      // store and department. Cluster managers always query their own stores.
      const queryAllMongo = canSelectStore && selectedStores.length === 0 && !isClusterManager;
      // Store code given to rows that come back without one
      const locCode = locCodesToFetch.length === 1 ? locCodesToFetch[0] : "";

      const fetchJson = (url) =>
        fetch(url).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));

      // Card / UPI that came in at one store on one day: that day's Bank and
      // UPI totals in Day Book (Datewisedaybook), worked out the same way.
      // Every booking, rent-out, return and cancel (with edits made in Day Book
      // applied) plus the store's own entries (not admin ones), returns and
      // refunds counted as money going out.
      const dayBookBankUpi = async (lc, day) => {
        const isStore = !DEPT_LOC_CODES.includes(lc);
        const tws = (list) => isStore
          ? safeFetch(`${TWS_BASE}/${list}?LocCode=${lc}&DateFrom=${day}&DateTo=${day}`)
          : Promise.resolve({});
        const [booking, rentout, returned, deleted, mongo, edited] = await Promise.all([
          tws("GetBookingList"),
          tws("GetRentoutList"),
          tws("GetReturnList"),
          tws("GetDeleteList"),
          fetchJson(`${API}/user/Getpayment?LocCode=${lc}&DateFrom=${day}&DateTo=${day}`),
          fetchJson(`${API}/api/tws/getEditedTransactions?fromDate=${day}&toDate=${day}&locCode=${lc}`),
        ]);
        const list = (json) => json?.dataSet?.data || [];
        // A return or cancel paid back through Razorpay has no bank / UPI part
        const refund = (item, bankField, upiField) => {
          const viaRbl = Number(item.rblRazorPay || 0) !== 0;
          return {
            bank: viaRbl ? 0 : -Math.abs(Number(item[bankField] || 0)),
            upi: viaRbl ? 0 : -Math.abs(Number(item[upiField] || 0)),
          };
        };
        const twsRows = [
          ...list(booking).map((i) => ({ invoiceNo: i.invoiceNo, type: "booking", bank: Number(i.bookingBankAmount || 0), upi: Number(i.bookingUPIAmount || 0) })),
          ...list(rentout).map((i) => ({ invoiceNo: i.invoiceNo, type: "rentout", bank: Number(i.rentoutBankAmount || 0), upi: Number(i.rentoutUPIAmount || 0) })),
          ...list(returned).map((i) => ({ invoiceNo: i.invoiceNo, type: "return", ...refund(i, "returnBankAmount", "returnUPIAmount") })),
          ...list(deleted).map((i) => ({ invoiceNo: i.invoiceNo, type: "cancel", ...refund(i, "deleteBankAmount", "deleteUPIAmount") })),
        ];
        // Edited amounts replace the TWS ones (matched on invoice + type)
        const edits = new Map();
        (edited?.data || []).forEach((row) => {
          const key = `${String(row.invoiceNo || row.invoice).trim()}-${(row.type || row.Category || "").toLowerCase()}`;
          edits.set(key, { _id: row._id, bank: Number(row.bank || 0), upi: Number(row.upi || 0) });
        });
        const finalTws = twsRows.map((t) => edits.get(`${String(t.invoiceNo).trim()}-${t.type}`) || t);
        const mongoTxns = Array.isArray(mongo) ? mongo : (mongo?.data || []);
        const mongoRows = mongoTxns.filter((tx) => !tx.isAdminLevel).map((tx) => {
          const inv = (tx.invoiceNo || "").toUpperCase();
          const isReturn = (tx.type || "").toLowerCase() === "return"
            || (tx.subCategory || "").toLowerCase().includes("return")
            || (tx.category || "").toLowerCase().includes("return")
            || inv.startsWith("RTN-") || inv.startsWith("RET-");
          const bank = Number(tx.bank || 0);
          const upi = Number(tx.upi || 0);
          return { _id: tx._id, bank: isReturn ? -Math.abs(bank) : bank, upi: isReturn ? -Math.abs(upi) : upi };
        });
        // Same entry twice (same _id) counts once, as in Day Book
        const rows = Array.from(
          new Map([...finalTws, ...mongoRows].map((r, i) => [r._id ? String(r._id) : `row-${i}`, r])).values()
        );
        const add = (v) => (isNaN(+v) ? 0 : +v);
        return rows.reduce((s, r) => ({ bank: s.bank + add(r.bank), upi: s.upi + add(r.upi) }), { bank: 0, upi: 0 });
      };

      // Opening balance per store for the day before From Date, as Day Book
      // reads it: Cash / Razorpay = that day's saved closing (cash, falling back
      // to Closecash, plus RBL; none saved = 0); Card / UPI = the bank and UPI
      // that came in that day (above). Runs alongside the other requests.
      const openingDay = openingDateFor(fromDate);
      const openingPromise = Promise.all(
        locCodesToFetch.map(async (lc) => {
          const [saved, { bank, upi }] = await Promise.all([
            fetchJson(`${API}/user/getsaveCashBank?locCode=${lc}&date=${openingDay}`),
            dayBookBankUpi(lc, openingDay).catch((err) => {
              console.warn(`Opening Card / UPI: could not load ${lc} for ${openingDay}:`, err);
              return { bank: 0, upi: 0 };
            }),
          ]);
          return {
            locCode: lc,
            cash: Number(saved?.data?.cash ?? saved?.data?.Closecash ?? 0) || 0,
            rbl: Number(saved?.data?.rbl ?? 0) || 0,
            bank,
            upi,
            found: !!saved?.data,
          };
        })
      );

      // Fetches and sorts the transactions of `from`..`to` for the stores above
      // into the report's sections (also used for the day before From Date).
      const loadRows = async (from, to) => {
        // TWS rental endpoints only exist for retail stores, so exclude department codes
        const twsLocCodes = locCodesToFetch.filter(lc => !DEPT_LOC_CODES.includes(lc));

        const twsResults = await Promise.all(
          twsLocCodes.map(lc => Promise.all([
            safeFetch(`${TWS_BASE}/GetBookingList?LocCode=${lc}&DateFrom=${from}&DateTo=${to}`),
            safeFetch(`${TWS_BASE}/GetRentoutList?LocCode=${lc}&DateFrom=${from}&DateTo=${to}`),
            safeFetch(`${TWS_BASE}/GetReturnList?LocCode=${lc}&DateFrom=${from}&DateTo=${to}`),
            safeFetch(`${TWS_BASE}/GetDeleteList?LocCode=${lc}&DateFrom=${from}&DateTo=${to}`),
          ]))
        );

        const withLoc = (rows, lc) => (rows || []).map((item) => ({ ...item, locCode: item.locCode || lc }));
        const bookingData = { dataSet: { data: twsResults.flatMap((r, i) => withLoc(r[0]?.dataSet?.data, twsLocCodes[i])) } };
        const rentoutData = { dataSet: { data: twsResults.flatMap((r, i) => withLoc(r[1]?.dataSet?.data, twsLocCodes[i])) } };
        const returnData = { dataSet: { data: twsResults.flatMap((r, i) => withLoc(r[2]?.dataSet?.data, twsLocCodes[i])) } };
        const cancelData = { dataSet: { data: twsResults.flatMap((r, i) => withLoc(r[3]?.dataSet?.data, twsLocCodes[i])) } };

        let mongoJson = { data: [] };
        if (queryAllMongo) {
          // Query LocCode=all directly for 100% complete Mongo transactions across all stores & departments
          const mongoRes = await fetch(`${API}/user/Getpayment?LocCode=all&DateFrom=${from}&DateTo=${to}`);
          mongoJson = mongoRes.ok ? await mongoRes.json() : {};
        } else if (locCodesToFetch.length > 1) {
          // Several stores: one query each (a transaction has one locCode, so no overlap)
          const mongoResults = await Promise.all(
            locCodesToFetch.map(lc =>
              fetch(`${API}/user/Getpayment?LocCode=${lc}&DateFrom=${from}&DateTo=${to}`)
                .then(r => r.ok ? r.json() : {})
                .catch(() => ({}))
            )
          );
          const merged = mongoResults.flatMap(r => Array.isArray(r) ? r : (r?.data || []));
          mongoJson = { data: merged };
        } else if (locCodesToFetch.length === 1) {
          const mongoRes = await fetch(`${API}/user/Getpayment?LocCode=${locCode}&DateFrom=${from}&DateTo=${to}`);
          mongoJson = mongoRes.ok ? await mongoRes.json() : {};
        }

        // Booking -> Income
        const bookingList = (bookingData?.dataSet?.data || []).map(item => ({
          date: (item.bookingDate || "").split("T")[0],
          invoiceNo: item.invoiceNo,
          customerName: item.customerName || "",
          category: "Booking",
          subCategory: "Advance",
          cash: Number(item.bookingCashAmount || 0),
          rbl: Number(item.rblRazorPay || 0),
          bank: Number(item.bookingBankAmount || 0),
          upi: Number(item.bookingUPIAmount || 0),
          locCode: item.locCode || locCode,
        }));

        // RentOut -> Split into Income (Balance Payable) and Returnable Income (Security)
        const rentoutIncomeList = [];
        const returnableList = [];

        (rentoutData?.dataSet?.data || []).forEach(item => {
          const security = Number(item.securityAmount || 0);
          const advance = Number(item.advanceAmount || 0);
          const balancePayable = Number(item.invoiceAmount || 0) - advance;
          const paid = {
            cash: Number(item.rentoutCashAmount || 0),
            rbl: Number(item.rblRazorPay || 0),
            bank: Number(item.rentoutBankAmount || 0),
            upi: Number(item.rentoutUPIAmount || 0),
          };
          const base = {
            date: (item.rentOutDate || "").split("T")[0],
            invoiceNo: item.invoiceNo,
            customerName: item.customerName || "",
            locCode: item.locCode || locCode,
          };

          // Returnable Income (Security received on RentOut)
          if (security > 0 || item.securityAmount) {
            returnableList.push({
              ...base,
              category: "Returnable Income",
              subCategory: "Returnable Income",
              amount: security,
              ...splitAmountByModes(security, paid),
            });
          }

          // Actual non-returnable Income (Balance Payable)
          rentoutIncomeList.push({
            ...base,
            category: "RentOut",
            subCategory: "Balance Payable",
            amount: balancePayable,
            ...splitAmountByModes(balancePayable, paid),
          });
        });

        // Return -> Security Refund
        const returnList = (returnData?.dataSet?.data || []).map(item => {
          const rbl = -Math.abs(Number(item.rblRazorPay || 0));
          return {
            date: (item.returnedDate || item.returnDate || "").split("T")[0],
            invoiceNo: item.invoiceNo,
            customerName: item.customerName || "",
            category: "Security Refund",
            subCategory: "Security Refund",
            cash: -Math.abs(Number(item.returnCashAmount || 0)),
            rbl,
            bank: rbl !== 0 ? 0 : -Math.abs(Number(item.returnBankAmount || 0)),
            upi: rbl !== 0 ? 0 : -Math.abs(Number(item.returnUPIAmount || 0)),
            locCode: item.locCode || locCode,
          };
        });

        // Cancel -> Expense
        const cancelList = (cancelData?.dataSet?.data || []).map(item => {
          const rbl = -Math.abs(Number(item.rblRazorPay || 0));
          return {
            date: (item.cancelDate || "").split("T")[0],
            invoiceNo: item.invoiceNo,
            customerName: item.customerName || "",
            category: "Cancel",
            subCategory: "Cancellation Refund",
            cash: -Math.abs(Number(item.deleteCashAmount || 0)),
            rbl,
            bank: rbl !== 0 ? 0 : -Math.abs(Number(item.deleteBankAmount || 0)),
            upi: rbl !== 0 ? 0 : -Math.abs(Number(item.deleteUPIAmount || 0)),
            locCode: item.locCode || locCode,
          };
        });

        // MongoDB income / expense / cash to bank / bank to cash
        const mongoTxns = Array.isArray(mongoJson) ? mongoJson : (mongoJson.data || []);
        const mongoIncome = [];
        const mongoExpense = [];
        const mongoCashToBank = [];
        const mongoBankToCash = [];
        const mongoHoldedSecurity = [];

        mongoTxns.forEach(t => {
          const tp = (t.type || "").toLowerCase();
          const sub = (t.subCategory || "").toLowerCase().trim();
          const cat = (t.category || "").toLowerCase().trim();
          const inv = (t.invoiceNo || "").toUpperCase();
          const isShoeOrShirtSale = sub === "shoe sales" || sub === "shirt sales" || sub === "mixed sales"
            || cat === "shoe sales" || cat === "shirt sales" || cat === "mixed sales";
          const isSalesReturn = sub === "shoe sales return" || sub === "shirt sales return" || sub === "mixed sales return"
            || cat === "shoe sales return" || cat === "shirt sales return" || cat === "mixed sales return";
          const isReturnInvoice = inv.startsWith("RTN-") || inv.startsWith("RET-");

          const rmk = (t.remark || t.remarks || "").toUpperCase();
          const expType = (t.expenseType || "").toLowerCase().trim();
          const isDirectOrIndirect = expType === "direct" || expType === "indirect" ||
            rmk.includes("[DIRECT") || rmk.includes("[INDIRECT") ||
            tp === "direct" || tp === "indirect" || tp === "direct expense" || tp === "indirect expense";

          const isBankToCash = cat === "bank to cash" || sub === "bank to cash" || cat.includes("bank to cash") || sub.includes("bank to cash") || cat.includes("cash to branch") || sub.includes("cash to branch");
          const isCashToBank = !isBankToCash && (cat === "bulk amount transfer" || cat === "cash to bank" || sub === "bulk amount transfer" || sub === "cash to bank" || tp === "money transfer");

          const isExpenseCategory = tp === "expense" || isDirectOrIndirect || EXPENSE_CATEGORIES.has(cat);
          const isActualExpense = isExpenseCategory || isReturnInvoice;

          // Skip non-expense and non-shoe/shirt sales that have INV- or RTN- prefix
          if (!isActualExpense && !isShoeOrShirtSale && !isSalesReturn && !isReturnInvoice && (inv.startsWith("INV-") || inv.startsWith("RTN-") || inv.startsWith("RET-"))) return;

          if (isExpenseCategory && t.isAdminLevel && !userCanSeeAdminExpenses) {
            return; // Skip admin level expenses for non-admins
          }

          const normalizedCategory = (isShoeOrShirtSale && isActualExpense)
            ? "Sales Return"
            : isShoeOrShirtSale
              ? "Sales"
              : isSalesReturn
                ? "Sales Return"
                : isReturnInvoice
                  ? "Return Invoice"
                  : isBankToCash
                    ? "Bank to Cash"
                    : isCashToBank
                      ? "Cash to Bank"
                      : (t.category || "Uncategorized");

          let normalizedSubCategory = (isShoeOrShirtSale && isActualExpense)
            ? ((sub === "shoe sales" || cat === "shoe sales") ? "Shoe Sales Return"
              : (sub === "shirt sales" || cat === "shirt sales") ? "Shirt Sales Return"
                : "Mixed Sales Return")
            : isShoeOrShirtSale
              ? (t.subCategory || t.category || "Sales")
              : isSalesReturn
                ? (t.subCategory || t.category || "Sales Return")
                : isReturnInvoice
                  ? (t.subCategory || "Sales Return")
                  : isBankToCash
                    ? "Bank to Cash"
                    : isCashToBank
                      ? "Cash to Bank"
                      : (t.subCategory || t.category || "");

          const originalSubCategory = normalizedSubCategory;

          if (isExpenseCategory && userCanSeeAdminExpenses && !isReturnInvoice) {
            normalizedSubCategory = t.isAdminLevel ? "Admin Entry" : "Store Entry";
          }

          const row = {
            date: (t.date || "").split("T")[0],
            invoiceNo: t.invoiceNo || t.locCode || "",
            customerName: t.customerName || "",
            category: normalizedCategory,
            subCategory: normalizedSubCategory,
            originalSubCategory: originalSubCategory,
            remark: t.remark || t.remarks || "",
            cash: Number(t.cash || 0),
            rbl: Number(t.rbl || t.rblRazorPay || 0),
            bank: Number(t.bank || 0),
            upi: Number(t.upi || 0),
            locCode: t.locCode || locCode,
            _id: t._id,
          };

          if (isBankToCash) {
            mongoBankToCash.push(row);
          } else if (isCashToBank) {
            mongoCashToBank.push(row);
          } else if (cat.includes("security refund") || sub.includes("security refund") || (tp === "return" && !isSalesReturn && !isReturnInvoice)) {
            row.category = "Security Refund";
            row.subCategory = "Security Refund";
            mongoHoldedSecurity.push(row);
          } else if (isReturnInvoice || tp === "return" || isSalesReturn) {
            mongoExpense.push(row);
          } else if (tp === "income") {
            mongoIncome.push(row);
          } else if (isExpenseCategory) {
            mongoExpense.push(row);
          }
        });

        return {
          income: [...bookingList, ...rentoutIncomeList, ...mongoIncome],
          returnable: returnableList,
          expense: [...cancelList, ...mongoExpense],
          holded: [...returnList, ...mongoHoldedSecurity],
          cashToBank: mongoCashToBank,
          bankToCash: mongoBankToCash,
        };
      };

      const main = await loadRows(fromDate, toDate);

      setIncomeRows(main.income);
      setReturnableIncomeRows(main.returnable);
      setExpenseRows(main.expense);
      setHoldedSecurityRefundRows(main.holded);
      setCashToBankRows(main.cashToBank);
      setBankToCashRows(main.bankToCash);
      setOpeningBalances(await openingPromise);
      setOpeningDate(openingDay);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate, selectedStores, allStoresList]);

  // Group: category -> subCategory -> { transactions, totals }
  const buildGrouped = (rows) => {
    const map = {};
    rows.forEach(t => {
      const rawCat = t.category || "Uncategorized";
      const cat = getCategoryLabel(rawCat);
      const sub = t.subCategory || cat;
      // Filter: if categories are selected, only include if cat is in the selected array
      if (filterCategories.length > 0 && !filterCategories.includes(cat) && !filterCategories.includes(rawCat)) return;
      if (!map[cat]) map[cat] = { subCategories: {}, cash: 0, rbl: 0, bank: 0, upi: 0 };
      if (!map[cat].subCategories[sub]) map[cat].subCategories[sub] = { transactions: [], cash: 0, rbl: 0, bank: 0, upi: 0 };

      const subG = map[cat].subCategories[sub];
      subG.transactions.push(t);

      subG.cash += t.cash || 0;
      subG.rbl += t.rbl || 0;
      subG.bank += t.bank || 0;
      subG.upi += t.upi || 0;
      map[cat].cash += t.cash || 0;
      map[cat].rbl += t.rbl || 0;
      map[cat].bank += t.bank || 0;
      map[cat].upi += t.upi || 0;
    });
    return map;
  };

  const incomeGrouped = useMemo(() => buildGrouped(incomeRows), [incomeRows, filterCategories]);
  const returnableIncomeGrouped = useMemo(() => buildGrouped(returnableIncomeRows), [returnableIncomeRows, filterCategories]);
  const expenseGrouped = useMemo(() => buildGrouped(expenseRows), [expenseRows, filterCategories]);
  const holdedSecRefundGrouped = useMemo(() => buildGrouped(holdedSecurityRefundRows), [holdedSecurityRefundRows, filterCategories]);
  const cashToBankGrouped = useMemo(() => buildGrouped(cashToBankRows), [cashToBankRows, filterCategories]);
  const bankToCashGrouped = useMemo(() => buildGrouped(bankToCashRows), [bankToCashRows, filterCategories]);

  const sumGroup = (grouped) =>
    Object.values(grouped).reduce(
      (s, g) => ({ cash: s.cash + g.cash, rbl: s.rbl + g.rbl, bank: s.bank + g.bank, upi: s.upi + g.upi }),
      { cash: 0, rbl: 0, bank: 0, upi: 0 }
    );

  const incTotals = sumGroup(incomeGrouped);
  const retTotals = sumGroup(returnableIncomeGrouped);
  const expTotals = sumGroup(expenseGrouped);
  const holdedSecTotals = sumGroup(holdedSecRefundGrouped);
  const cashToBankTotals = sumGroup(cashToBankGrouped);
  const bankToCashTotals = sumGroup(bankToCashGrouped);

  const incTotal = incTotals.cash + incTotals.rbl + incTotals.bank + incTotals.upi;
  const retTotal = retTotals.cash + retTotals.rbl + retTotals.bank + retTotals.upi;
  const expTotal = expTotals.cash + expTotals.rbl + expTotals.bank + expTotals.upi;
  const holdedSecTotal = holdedSecTotals.cash + holdedSecTotals.rbl + holdedSecTotals.bank + holdedSecTotals.upi;
  const cashToBankTotal = cashToBankTotals.cash + cashToBankTotals.rbl + cashToBankTotals.bank + cashToBankTotals.upi;
  const bankToCashTotal = bankToCashTotals.cash + bankToCashTotals.rbl + bankToCashTotals.bank + bankToCashTotals.upi;

  // Opening balance of the fetched stores (one store: its own; several / all: the sum)
  const openingTotals = openingBalances.reduce(
    (s, o) => ({ cash: s.cash + o.cash, rbl: s.rbl + o.rbl, bank: s.bank + o.bank, upi: s.upi + o.upi }),
    { cash: 0, rbl: 0, bank: 0, upi: 0 }
  );
  const openingTotal = openingTotals.cash + openingTotals.rbl + openingTotals.bank + openingTotals.upi;

  const totalIncomeCardTotals = {
    cash: incTotals.cash + openingTotals.cash,
    rbl: incTotals.rbl + openingTotals.rbl,
    bank: incTotals.bank + openingTotals.bank,
    upi: incTotals.upi + openingTotals.upi
  };
  const totalIncomeCardTotal = incTotal + openingTotal;

  const retAndBankCashTotals = {
    cash: retTotals.cash + bankToCashTotals.cash,
    rbl: retTotals.rbl + bankToCashTotals.rbl,
    bank: retTotals.bank + bankToCashTotals.bank,
    upi: retTotals.upi + bankToCashTotals.upi
  };
  const retAndBankCashTotal = retTotal + bankToCashTotal;

  const grandTotalIncomeTotals = {
    cash: incTotals.cash + openingTotals.cash + retTotals.cash + bankToCashTotals.cash,
    rbl: incTotals.rbl + openingTotals.rbl + retTotals.rbl + bankToCashTotals.rbl,
    bank: incTotals.bank + openingTotals.bank + retTotals.bank + bankToCashTotals.bank,
    upi: incTotals.upi + openingTotals.upi + retTotals.upi + bankToCashTotals.upi
  };
  const grandTotalIncome = incTotal + openingTotal + retTotal + bankToCashTotal;

  const holdedAndCashBankTotals = {
    cash: holdedSecTotals.cash + cashToBankTotals.cash,
    rbl: holdedSecTotals.rbl + cashToBankTotals.rbl,
    bank: holdedSecTotals.bank + cashToBankTotals.bank,
    upi: holdedSecTotals.upi + cashToBankTotals.upi
  };
  const holdedAndCashBankTotal = holdedSecTotal + cashToBankTotal;

  const grandTotalExpenseTotals = {
    cash: expTotals.cash + holdedSecTotals.cash + cashToBankTotals.cash,
    rbl: expTotals.rbl + holdedSecTotals.rbl + cashToBankTotals.rbl,
    bank: expTotals.bank + holdedSecTotals.bank + cashToBankTotals.bank,
    upi: expTotals.upi + holdedSecTotals.upi + cashToBankTotals.upi
  };
  const grandTotalExpense = expTotal + holdedSecTotal + cashToBankTotal;

  // 1. Top Card: Net Difference between Total Income (with Opening Balance) and Expense TOTAL (expTotals)
  const topNetCash = totalIncomeCardTotals.cash + expTotals.cash;
  const topNetRbl = totalIncomeCardTotals.rbl + expTotals.rbl;
  const topNetBank = totalIncomeCardTotals.bank + expTotals.bank;
  const topNetUpi = totalIncomeCardTotals.upi + expTotals.upi;
  const topNetTotal = totalIncomeCardTotal + expTotal;

  // 2. Table Footer: Net Difference Total between TOTAL INCOME (grandTotalIncome) and TOTAL EXPENSES (grandTotalExpense)
  const tableNetCash = grandTotalIncomeTotals.cash + grandTotalExpenseTotals.cash;
  const tableNetRbl = grandTotalIncomeTotals.rbl + grandTotalExpenseTotals.rbl;
  const tableNetBank = grandTotalIncomeTotals.bank + grandTotalExpenseTotals.bank;
  const tableNetUpi = grandTotalIncomeTotals.upi + grandTotalExpenseTotals.upi;
  const tableNetTotal = grandTotalIncome + grandTotalExpense;

  const allCategories = useMemo(() => {
    const fromRows = [...new Set([
      ...incomeRows,
      ...returnableIncomeRows,
      ...expenseRows,
      ...holdedSecurityRefundRows,
      ...cashToBankRows,
      ...bankToCashRows
    ].map(t => getCategoryLabel(t.category || "Uncategorized")))];

    // If no data fetched yet, use predefined categories
    if (fromRows.length === 0) {
      return [
        "Booking",
        "RentOut",
        "Returnable Income",
        "Security Refund",
        "Cancel",
        "Sales",
        "Sales Return",
        "Bank to Cash",
        "Cash to Bank",
        "Return Invoice",
        "Dry Cleaning"
      ];
    }

    return fromRows;
  }, [incomeRows, returnableIncomeRows, expenseRows, holdedSecurityRefundRows, cashToBankRows, bankToCashRows]);

  const toggleExpand = (key) => setExpanded(p => ({ ...p, [key]: !p[key] }));

  const getBranchName = (lc) => {
    const store = allStoresList.find(s => s.locCode === String(lc) || s.locName.toLowerCase() === String(lc).toLowerCase());
    return store ? store.locName : (lc || "-");
  };

  const showBranch = canSelectStore;
  const colCount = showBranch ? 11 : 10;

  // "Bank + UPI" column: the Card (bank) and UPI amounts added together
  const bankUpi = (o) => (Number(o?.bank) || 0) + (Number(o?.upi) || 0);

  // Opening "Cash" lines: each store's cash, largest first
  const openingCashByStore = [...openingBalances].sort((a, b) => b.cash - a.cash);

  // Opening "Bank" lines: the stores' Bank + UPI grouped by the bank given to each
  // store (names matched ignoring case / spaces); stores with no bank set go last
  const NO_BANK_LABEL = "No bank set";
  const openingByBank = Object.values(
    openingBalances.reduce((acc, o) => {
      const name = (storeBanks[o.locCode] || "").trim().replace(/\s+/g, " ");
      const key = name.toLowerCase();
      if (!acc[key]) acc[key] = { key, name: name || NO_BANK_LABEL, stores: [], amount: 0 };
      acc[key].stores.push(o);
      acc[key].amount += bankUpi(o);
      return acc;
    }, {})
  )
    .map((g) => ({ ...g, stores: g.stores.sort((a, b) => bankUpi(b) - bankUpi(a)) }))
    .sort((a, b) => (a.key === "") - (b.key === "") || b.amount - a.amount);
  const openingDateLabel = openingDate
    ? new Date(`${openingDate}T00:00:00`).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
    : "";

  // CSV Export Data
  const csvData = useMemo(() => {
    const rows = [];
    rows.push(["Section", "Date", "Category", "Customer / Invoice", "Remarks", "Branch", "Cash", "Razorpay", "Bank", "UPI", "Total"]);

    // 1. Income
    Object.keys(incomeGrouped).forEach(cat => {
      const g = incomeGrouped[cat];
      Object.keys(g.subCategories).forEach(sub => {
        const sg = g.subCategories[sub];
        sg.transactions.forEach(t => {
          const tTotal = (t.cash || 0) + (t.rbl || 0) + (t.bank || 0) + (t.upi || 0);
          rows.push([
            "INCOME",
            t.date || "",
            getCategoryLabel(cat),
            t.customerName || t.invoiceNo || "",
            t.remark || "",
            getBranchName(t.locCode),
            t.cash || 0,
            t.rbl || 0,
            t.bank || 0,
            t.upi || 0,
            tTotal
          ]);
        });
      });
    });

    // 2. Returnable Income
    Object.keys(returnableIncomeGrouped).forEach(cat => {
      const g = returnableIncomeGrouped[cat];
      Object.keys(g.subCategories).forEach(sub => {
        const sg = g.subCategories[sub];
        sg.transactions.forEach(t => {
          rows.push([
            "RETURNABLE INCOME",
            t.date || "",
            "Returnable Income",
            t.customerName || t.invoiceNo || "",
            t.remark || "",
            getBranchName(t.locCode),
            t.cash || 0,
            t.rbl || 0,
            t.bank || 0,
            t.upi || 0,
            (t.cash || 0) + (t.rbl || 0) + (t.bank || 0) + (t.upi || 0)
          ]);
        });
      });
    });

    // 3. Expenses
    Object.keys(expenseGrouped).forEach(cat => {
      const g = expenseGrouped[cat];
      Object.keys(g.subCategories).forEach(sub => {
        const sg = g.subCategories[sub];
        sg.transactions.forEach(t => {
          const tTotal = (t.cash || 0) + (t.rbl || 0) + (t.bank || 0) + (t.upi || 0);
          rows.push([
            "EXPENSES",
            t.date || "",
            getCategoryLabel(cat),
            t.customerName || t.invoiceNo || "",
            t.remark || "",
            getBranchName(t.locCode),
            t.cash || 0,
            t.rbl || 0,
            t.bank || 0,
            t.upi || 0,
            tTotal
          ]);
        });
      });
    });

    // 4. Security Refund
    Object.keys(holdedSecRefundGrouped).forEach(cat => {
      const g = holdedSecRefundGrouped[cat];
      Object.keys(g.subCategories).forEach(sub => {
        const sg = g.subCategories[sub];
        sg.transactions.forEach(t => {
          const tTotal = (t.cash || 0) + (t.rbl || 0) + (t.bank || 0) + (t.upi || 0);
          rows.push([
            "SECURITY REFUND",
            t.date || "",
            getCategoryLabel(cat),
            t.customerName || t.invoiceNo || "",
            t.remark || "",
            getBranchName(t.locCode),
            t.cash || 0,
            t.rbl || 0,
            t.bank || 0,
            t.upi || 0,
            tTotal
          ]);
        });
      });
    });

    // 5. Cash to Bank
    Object.keys(cashToBankGrouped).forEach(cat => {
      const g = cashToBankGrouped[cat];
      Object.keys(g.subCategories).forEach(sub => {
        const sg = g.subCategories[sub];
        sg.transactions.forEach(t => {
          const tTotal = (t.cash || 0) + (t.rbl || 0) + (t.bank || 0) + (t.upi || 0);
          rows.push([
            "CASH TO BANK",
            t.date || "",
            "Cash to Bank",
            t.customerName || t.invoiceNo || "",
            t.remark || "",
            getBranchName(t.locCode),
            t.cash || 0,
            t.rbl || 0,
            t.bank || 0,
            t.upi || 0,
            tTotal
          ]);
        });
      });
    });

    // 6. Bank to Cash
    Object.keys(bankToCashGrouped).forEach(cat => {
      const g = bankToCashGrouped[cat];
      Object.keys(g.subCategories).forEach(sub => {
        const sg = g.subCategories[sub];
        sg.transactions.forEach(t => {
          const tTotal = (t.cash || 0) + (t.rbl || 0) + (t.bank || 0) + (t.upi || 0);
          rows.push([
            "BANK TO CASH",
            t.date || "",
            "Bank to Cash",
            t.customerName || t.invoiceNo || "",
            t.remark || "",
            getBranchName(t.locCode),
            t.cash || 0,
            t.rbl || 0,
            t.bank || 0,
            t.upi || 0,
            tTotal
          ]);
        });
      });
    });

    return rows;
  }, [incomeGrouped, returnableIncomeGrouped, expenseGrouped, holdedSecRefundGrouped, cashToBankGrouped, bankToCashGrouped]);

  // Builds an HTML table string representing ONLY currently expanded / visible rows on screen + summary cards
  const getVisibleTableHtml = (isForExcel = false) => {
    const tableEl = tableContainerRef.current?.querySelector("table");
    if (!tableEl) return "";

    const clone = tableEl.cloneNode(true);

    // Remove collapse chevron icons/SVGs and empty action column
    clone.querySelectorAll("svg, .pointer-events-none").forEach(el => el.remove());

    const tableHtml = clone.outerHTML;

    // Build the Summary Cards layout
    const summaryCardsHtml = `
      <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 20px;">
        <div style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px;">
          <div style="font-size: 11px; font-weight: 700; color: #475569; text-transform: uppercase;">Total Income</div>
          <div style="font-size: 18px; font-weight: 800; color: #0f172a; margin: 4px 0 8px 0;">${fmt(totalIncomeCardTotal)}</div>
          <div style="font-size: 10px; color: #64748b; border-top: 1px solid #f1f5f9; padding-top: 6px;">
            <div>Cash: <strong>${fmt(totalIncomeCardTotals.cash)}</strong></div>
            <div>Razorpay: <strong>${fmt(totalIncomeCardTotals.rbl)}</strong></div>
            <div>Card: <strong>${fmt(totalIncomeCardTotals.bank)}</strong></div>
            <div>UPI: <strong>${fmt(totalIncomeCardTotals.upi)}</strong></div>
            <div>Bank + UPI: <strong>${fmt(bankUpi(totalIncomeCardTotals))}</strong></div>
          </div>
        </div>

        <div style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px;">
          <div style="font-size: 11px; font-weight: 700; color: #475569; text-transform: uppercase;">Returnable Income</div>
          <div style="font-size: 18px; font-weight: 800; color: #0f172a; margin: 4px 0 8px 0;">${fmt(retTotal)}</div>
          <div style="font-size: 10px; color: #64748b; border-top: 1px solid #f1f5f9; padding-top: 6px;">
            <div>Cash: <strong>${fmt(retTotals.cash)}</strong></div>
            <div>Razorpay: <strong>${fmt(retTotals.rbl)}</strong></div>
            <div>Card: <strong>${fmt(retTotals.bank)}</strong></div>
            <div>UPI: <strong>${fmt(retTotals.upi)}</strong></div>
            <div>Bank + UPI: <strong>${fmt(bankUpi(retTotals))}</strong></div>
          </div>
        </div>

        <div style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px;">
          <div style="font-size: 11px; font-weight: 700; color: #475569; text-transform: uppercase;">Total Expenses</div>
          <div style="font-size: 18px; font-weight: 800; color: #0f172a; margin: 4px 0 8px 0;">${fmt(Math.abs(expTotal))}</div>
          <div style="font-size: 10px; color: #64748b; border-top: 1px solid #f1f5f9; padding-top: 6px;">
            <div>Cash: <strong>${fmt(Math.abs(expTotals.cash))}</strong></div>
            <div>Razorpay: <strong>${fmt(Math.abs(expTotals.rbl))}</strong></div>
            <div>Card: <strong>${fmt(Math.abs(expTotals.bank))}</strong></div>
            <div>UPI: <strong>${fmt(Math.abs(expTotals.upi))}</strong></div>
            <div>Bank + UPI: <strong>${fmt(Math.abs(bankUpi(expTotals)))}</strong></div>
          </div>
        </div>

        <div style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px;">
          <div style="font-size: 11px; font-weight: 700; color: #475569; text-transform: uppercase;">Net Difference</div>
          <div style="font-size: 18px; font-weight: 800; color: ${topNetTotal >= 0 ? '#16a34a' : '#dc2626'}; margin: 4px 0 8px 0;">
            ${topNetTotal >= 0 ? fmt(topNetTotal) : `-${fmt(Math.abs(topNetTotal))}`}
          </div>
          <div style="font-size: 10px; color: #64748b; border-top: 1px solid #f1f5f9; padding-top: 6px;">
            <div>Cash: <strong>${fmt(topNetCash)}</strong></div>
            <div>Razorpay: <strong>${fmt(topNetRbl)}</strong></div>
            <div>Card: <strong>${fmt(topNetBank)}</strong></div>
            <div>UPI: <strong>${fmt(topNetUpi)}</strong></div>
            <div>Bank + UPI: <strong>${fmt(topNetBank + topNetUpi)}</strong></div>
          </div>
        </div>
      </div>
    `;

    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>Income &amp; Expenses Report</title>
        <style>
          @page { size: landscape; margin: 8mm; }
          body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; margin: 15px; font-size: 11px; color: #1e293b; background: #ffffff; }
          .header { margin-bottom: 16px; border-bottom: 2px solid #e2e8f0; padding-bottom: 10px; }
          .header h1 { font-size: 20px; font-weight: 800; margin: 0 0 4px 0; text-transform: uppercase; color: #0f172a; }
          .header p { margin: 0; font-size: 11px; color: #64748b; }
          table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 11px; }
          th { background: #f8fafc; color: #334155; font-weight: 700; text-align: left; padding: 6px 8px; border: 1px solid #cbd5e1; font-size: 10px; }
          td { padding: 5px 8px; border: 1px solid #e2e8f0; vertical-align: middle; }
          tr.bg-[#e8fce8] td { background-color: #e8fce8 !important; font-weight: 700; }
          tr.bg-[#ffeae8] td { background-color: #ffeae8 !important; font-weight: 700; }
          tr.bg-gray-50/70 td { background-color: #f1f5f9 !important; font-weight: 600; }
          tr.bg-[#1c1c1c] td { background-color: #1e293b !important; color: #ffffff !important; font-weight: 700; }
          tr.bg-blue-50/90 td { background-color: #eff6ff !important; font-weight: 800; }
          .text-right { text-align: right; }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>Income &amp; Expenses Report</h1>
          <p>Period: ${fromDate} to ${toDate} | Filter Store: ${getStoreFilterText()} | Categories: ${filterCategories.length === 0 ? "All" : filterCategories.join(", ")}</p>
        </div>
        ${summaryCardsHtml}
        ${tableHtml}
      </body>
      </html>
    `;
  };

  // Export current screen view as PDF / Print directly without opening a new tab
  const handleExportPdf = () => {
    if (!tableContainerRef.current) return;
    setExportingPdf(true);
    try {
      const fullHtml = getVisibleTableHtml(false);

      // Create a hidden iframe on the current page
      let iframe = document.getElementById("print-report-iframe");
      if (iframe) {
        document.body.removeChild(iframe);
      }
      iframe = document.createElement("iframe");
      iframe.id = "print-report-iframe";
      iframe.style.position = "fixed";
      iframe.style.right = "0";
      iframe.style.bottom = "0";
      iframe.style.width = "0";
      iframe.style.height = "0";
      iframe.style.border = "0";
      document.body.appendChild(iframe);

      const frameDoc = iframe.contentWindow?.document || iframe.contentDocument;
      if (!frameDoc) {
        setExportingPdf(false);
        return;
      }

      frameDoc.open();
      frameDoc.write(fullHtml);
      frameDoc.close();

      setTimeout(() => {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
        setExportingPdf(false);
        // Clean up iframe after print dialog completes
        setTimeout(() => {
          if (iframe.parentNode) {
            iframe.parentNode.removeChild(iframe);
          }
        }, 2000);
      }, 400);
    } catch (err) {
      console.error("PDF export error:", err);
      setExportingPdf(false);
    }
  };

  // Export current screen view as Excel (matches exact visible rows)
  const handleExportExcel = () => {
    setExportingExcel(true);
    try {
      const htmlContent = getVisibleTableHtml(true);
      const blob = new Blob([htmlContent], { type: "application/vnd.ms-excel;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Income_Expense_Report_${fromDate}_to_${toDate}.xls`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Excel export error:", err);
    } finally {
      setExportingExcel(false);
    }
  };

  // Helper to render transaction rows under a branch or subcategory
  const renderTxRow = (t, i, keyPrefix, cat) => {
    const dateStr = t.date
      ? new Date(t.date).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
      : "-";
    const isIncentiveCat = (cat || "").toLowerCase() === "incentive";
    const tCash = t.cash || 0;
    const tTotal = tCash + (t.rbl || 0) + (t.bank || 0) + (t.upi || 0);

    return (
      <tr key={`${keyPrefix}-tx-${i}`} className="bg-white hover:bg-slate-50/60 border-b border-slate-50 text-xs">
        <td className="px-4 py-2.5 text-gray-500 pl-12 whitespace-nowrap italic">{dateStr}</td>
        <td className="px-4 py-2.5 text-gray-600 font-medium italic">{t.originalSubCategory || t.subCategory || getCategoryLabel(cat)}</td>
        <td className="px-4 py-2.5 text-gray-700 italic">
          {isIncentiveCat ? (t.remark || t.customerName || "-") : (t.customerName || "-")}
        </td>
        <td className="px-4 py-2.5 text-gray-500 italic max-w-[180px] truncate" title={t.remark || ""}>
          {t.remark || "-"}
        </td>
        {showBranch && (
          <td className="px-4 py-2.5 text-gray-600 font-medium italic">
            {getBranchName(t.locCode)}
          </td>
        )}
        <td className="px-4 py-2.5 text-right text-gray-600 font-mono italic">
          {t.rbl ? fmt(Math.abs(t.rbl)) : "-"}
        </td>
        <td className="px-4 py-2.5 text-right text-gray-600 font-mono italic">
          {tCash !== 0 ? fmt(Math.abs(tCash)) : "-"}
        </td>
        <td className="px-4 py-2.5 text-right text-gray-600 font-mono italic">
          {t.bank ? fmt(Math.abs(t.bank)) : "-"}
        </td>
        <td className="px-4 py-2.5 text-right text-gray-600 font-mono italic">
          {t.upi ? fmt(Math.abs(t.upi)) : "-"}
        </td>
        <td className="px-4 py-2.5 text-right text-gray-600 font-mono italic">
          {bankUpi(t) ? fmt(Math.abs(bankUpi(t))) : "-"}
        </td>
        <td className="px-4 py-2.5 text-right text-gray-800 font-mono font-bold italic">
          {fmt(Math.abs(tTotal))}
        </td>
      </tr>
    );
  };

  // Groups an array of transactions by branch (locCode) with sub-totals
  const groupTxByBranch = (transactions) => {
    const branchMap = {};

    transactions.forEach(t => {
      const bKey = t.locCode ? String(t.locCode) : "unknown";
      if (!branchMap[bKey]) {
        branchMap[bKey] = {
          locCode: t.locCode,
          branchName: getBranchName(t.locCode),
          transactions: [],
          cash: 0,
          rbl: 0,
          bank: 0,
          upi: 0,
        };
      }
      const b = branchMap[bKey];
      b.transactions.push(t);

      b.cash += t.cash || 0;
      b.rbl += t.rbl || 0;
      b.bank += t.bank || 0;
      b.upi += t.upi || 0;
    });

    return Object.values(branchMap)
      .map(b => ({
        ...b,
        total: b.cash + b.rbl + b.bank + b.upi,
      }))
      .sort((a, b) => a.branchName.localeCompare(b.branchName));
  };

  // Renders: category header row → branch group row → directly transaction rows
  const renderCategoryRows = (grouped, typeLabel, isIncome, isReturnable = false, isExcluded = false) =>
    Object.keys(grouped).map(cat => {
      const g = grouped[cat];
      const catTotal = g.cash + g.rbl + g.bank + g.upi;
      const catKey = `${typeLabel}-${cat}`;
      const isCatExp = !!expanded[catKey];
      const signStr = (v) => v !== 0 ? fmt(Math.abs(v)) : "-";

      const isIncomeGroup = typeLabel === "INCOME" || typeLabel === "RETURNABLE" || typeLabel === "BANK_CASH";
      const isExpenseGroup = typeLabel === "EXPENSE" || typeLabel === "HOLDED_SEC" || typeLabel === "CASH_BANK";

      const headerBg = isIncomeGroup ? "bg-[#e8fce8] hover:bg-[#dcf5dc] text-gray-900 border-[#dcf5dc]"
        : isExpenseGroup ? "bg-[#ffeae8] hover:bg-[#ffdad8] text-gray-900 border-[#ffdad8]"
          : "bg-white hover:bg-gray-50 text-gray-900 border-gray-200";

      const textColor = "text-gray-900";
      const totalTextColor = "text-gray-900";

      // Collect all transactions directly under this category
      const transactions = Object.values(g.subCategories).flatMap(sg => sg.transactions);
      const branchGroups = groupTxByBranch(transactions);

      return (
        <tbody key={catKey} className="border-b border-gray-100">
          {/* Category Header Row */}
          <tr
            className={`cursor-pointer transition-colors border-t ${headerBg}`}
            onClick={() => toggleExpand(catKey)}
          >
            <td className="px-4 py-3 text-center w-12">
              {isCatExp ? <ChevronDown size={16} className={`inline-block ${textColor}`} /> : <ChevronRight size={16} className={`inline-block ${textColor}`} />}
            </td>
            <td className="px-4 py-3 text-sm font-semibold" colSpan={showBranch ? 4 : 3}>
              <span className={`inline-flex items-center gap-1.5 font-bold ${textColor}`}>
                {getCategoryLabel(cat)}
              </span>
            </td>
            <td className={`px-4 py-3 text-right text-xs font-semibold ${textColor}`}>{g.rbl !== 0 ? signStr(g.rbl) : "-"}</td>
            <td className={`px-4 py-3 text-right text-xs font-semibold ${textColor}`}>{g.cash !== 0 ? signStr(g.cash) : "-"}</td>
            <td className={`px-4 py-3 text-right text-xs font-semibold ${textColor}`}>{g.bank !== 0 ? signStr(g.bank) : "-"}</td>
            <td className={`px-4 py-3 text-right text-xs font-semibold ${textColor}`}>{g.upi !== 0 ? signStr(g.upi) : "-"}</td>
            <td className={`px-4 py-3 text-right text-xs font-semibold ${textColor}`}>{bankUpi(g) !== 0 ? signStr(bankUpi(g)) : "-"}</td>
            <td className={`px-4 py-3 text-right text-sm font-bold ${totalTextColor}`}>
              {fmt(Math.abs(catTotal))}
            </td>
            <td className="px-4 py-3"></td>
          </tr>

          {/* Grouped by Branch or Subcategories */}
          {isCatExp && (
            <>
              {(cat === "Sales" || cat === "Sales Return" || (typeLabel === "EXPENSE" && userCanSeeAdminExpenses)) ? (
                Object.keys(g.subCategories).map(sub => {
                  const sg = g.subCategories[sub];
                  const subKey = `${catKey}-${sub}`;
                  const isSubExp = !!expanded[subKey];
                  const subTotal = sg.cash + sg.rbl + sg.bank + sg.upi;
                  const subBranchGroups = showBranch ? groupTxByBranch(sg.transactions) : [];

                  return (
                    <React.Fragment key={subKey}>
                      <tr
                        className="cursor-pointer transition-colors bg-gray-50/50 hover:bg-gray-100 border-t border-gray-100"
                        onClick={() => toggleExpand(subKey)}
                      >
                        <td className="px-4 py-2.5 text-center w-12 pl-8">
                          {isSubExp ? <ChevronDown size={14} className="inline-block text-gray-500" /> : <ChevronRight size={14} className="inline-block text-gray-500" />}
                        </td>
                        <td className="px-4 py-2.5 text-xs font-semibold text-gray-700" colSpan={showBranch ? 4 : 3}>
                          {getCategoryLabel(sub)}
                        </td>
                        <td className="px-4 py-2.5 text-right text-xs font-medium text-gray-600">{sg.rbl !== 0 ? signStr(sg.rbl) : "-"}</td>
                        <td className="px-4 py-2.5 text-right text-xs font-medium text-gray-600">{sg.cash !== 0 ? signStr(sg.cash) : "-"}</td>
                        <td className="px-4 py-2.5 text-right text-xs font-medium text-gray-600">{sg.bank !== 0 ? signStr(sg.bank) : "-"}</td>
                        <td className="px-4 py-2.5 text-right text-xs font-medium text-gray-600">{sg.upi !== 0 ? signStr(sg.upi) : "-"}</td>
                        <td className="px-4 py-2.5 text-right text-xs font-medium text-gray-600">{bankUpi(sg) !== 0 ? signStr(bankUpi(sg)) : "-"}</td>
                        <td className="px-4 py-2.5 text-right text-xs font-bold text-gray-700">{fmt(Math.abs(subTotal))}</td>
                        <td className="px-4 py-2.5"></td>
                      </tr>

                      {isSubExp && (
                        showBranch && subBranchGroups.length > 1 ? (
                          subBranchGroups.map(bg => {
                            const branchKey = `${subKey}-b-${bg.locCode || bg.branchName}`;
                            const isBranchExp = !!expanded[branchKey];

                            return (
                              <React.Fragment key={branchKey}>
                                <tr
                                  className="cursor-pointer transition-colors bg-slate-50/70 hover:bg-slate-100/80 border-t border-slate-100"
                                  onClick={() => toggleExpand(branchKey)}
                                >
                                  <td className="px-4 py-2 text-center w-12 pl-12">
                                    {isBranchExp ? <ChevronDown size={13} className="inline-block text-indigo-500" /> : <ChevronRight size={13} className="inline-block text-indigo-500" />}
                                  </td>
                                  <td className="px-4 py-2 text-xs font-semibold text-indigo-950" colSpan={showBranch ? 4 : 3}>
                                    <span className="inline-flex items-center gap-1.5 font-bold text-indigo-900">
                                      {bg.branchName}
                                      <span className="text-[10px] font-normal text-indigo-500">({bg.transactions.length})</span>
                                    </span>
                                  </td>
                                  <td className="px-4 py-2 text-right text-xs font-medium text-slate-700">{bg.rbl !== 0 ? signStr(bg.rbl) : "-"}</td>
                                  <td className="px-4 py-2 text-right text-xs font-medium text-slate-700">{bg.cash !== 0 ? signStr(bg.cash) : "-"}</td>
                                  <td className="px-4 py-2 text-right text-xs font-medium text-slate-700">{bg.bank !== 0 ? signStr(bg.bank) : "-"}</td>
                                  <td className="px-4 py-2 text-right text-xs font-medium text-slate-700">{bg.upi !== 0 ? signStr(bg.upi) : "-"}</td>
                                  <td className="px-4 py-2 text-right text-xs font-medium text-slate-700">{bankUpi(bg) !== 0 ? signStr(bankUpi(bg)) : "-"}</td>
                                  <td className="px-4 py-2 text-right text-xs font-bold text-indigo-950">{fmt(Math.abs(bg.total))}</td>
                                  <td className="px-4 py-2"></td>
                                </tr>

                                {isBranchExp && bg.transactions.map((t, i) => renderTxRow(t, i, branchKey, cat))}
                              </React.Fragment>
                            );
                          })
                        ) : (
                          sg.transactions.map((t, i) => renderTxRow(t, i, subKey, cat))
                        )
                      )}
                    </React.Fragment>
                  );
                })
              ) : (
                /* Group by Branch for Booking, RentOut, etc. when showBranch is enabled */
                showBranch && branchGroups.length > 1 ? (
                  branchGroups.map(bg => {
                    const branchKey = `${catKey}-b-${bg.locCode || bg.branchName}`;
                    const isBranchExp = !!expanded[branchKey];

                    return (
                      <React.Fragment key={branchKey}>
                        {/* Branch Sub-header Row with Branch Totals */}
                        <tr
                          className="cursor-pointer transition-colors bg-gray-50/70 hover:bg-gray-100 border-t border-gray-100"
                          onClick={() => toggleExpand(branchKey)}
                        >
                          <td className="px-4 py-2.5 text-center w-12 pl-8">
                            {isBranchExp ? <ChevronDown size={14} className="inline-block text-gray-600" /> : <ChevronRight size={14} className="inline-block text-gray-600" />}
                          </td>
                          <td className="px-4 py-2.5 text-xs font-semibold text-gray-800" colSpan={showBranch ? 4 : 3}>
                            <span className="inline-flex items-center gap-1.5 font-bold text-gray-900">
                              {bg.branchName}
                              <span className="text-[10px] font-normal text-gray-500">({bg.transactions.length} entries)</span>
                            </span>
                          </td>
                          <td className="px-4 py-2.5 text-right text-xs font-medium text-gray-700">{bg.rbl !== 0 ? signStr(bg.rbl) : "-"}</td>
                          <td className="px-4 py-2.5 text-right text-xs font-medium text-gray-700">{bg.cash !== 0 ? signStr(bg.cash) : "-"}</td>
                          <td className="px-4 py-2.5 text-right text-xs font-medium text-gray-700">{bg.bank !== 0 ? signStr(bg.bank) : "-"}</td>
                          <td className="px-4 py-2.5 text-right text-xs font-medium text-gray-700">{bg.upi !== 0 ? signStr(bg.upi) : "-"}</td>
                          <td className="px-4 py-2.5 text-right text-xs font-medium text-gray-700">{bankUpi(bg) !== 0 ? signStr(bankUpi(bg)) : "-"}</td>
                          <td className="px-4 py-2.5 text-right text-xs font-bold text-gray-900">{fmt(Math.abs(bg.total))}</td>
                          <td className="px-4 py-2.5"></td>
                        </tr>

                        {/* Individual Transactions for this Branch */}
                        {isBranchExp && bg.transactions.map((t, i) => renderTxRow(t, i, branchKey, cat))}
                      </React.Fragment>
                    );
                  })
                ) : (
                  transactions.map((t, i) => renderTxRow(t, i, catKey, cat))
                )
              )}
            </>
          )}
        </tbody>
      );
    });

  const hasData = !loading && (
    Object.keys(incomeGrouped).length > 0 ||
    Object.keys(returnableIncomeGrouped).length > 0 ||
    Object.keys(expenseGrouped).length > 0 ||
    Object.keys(holdedSecRefundGrouped).length > 0 ||
    Object.keys(cashToBankGrouped).length > 0 ||
    Object.keys(bankToCashGrouped).length > 0
  );

  return (
    <>
      <Helmet>
        <title>Income &amp; Expenses Report | RootFin</title>
      </Helmet>
      <Headers />

      <div className={`transition-all duration-300 p-3 sm:p-6 bg-[#fbfcfd] min-h-screen ${isSidebarOpen ? 'lg:ml-64 ml-0' : 'ml-0'}`}>
        {/* Page Title & Header */}
        <div style={{ marginBottom: "24px" }}>
          <h1 style={{
            fontSize: "24px",
            fontWeight: "700",
            color: "#1e293b",
            textTransform: "uppercase",
            letterSpacing: "0.5px",
            margin: "0 0 4px 0"
          }}>
            Income &amp; Expenses Report
          </h1>
          <p style={{ fontSize: "14px", color: "#64748b", margin: 0 }}>
            Detailed overview of Income &amp; Expense Report
          </p>
        </div>

        {/* Filters Card */}
        <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm p-4 mb-6">
          <div className="flex flex-wrap items-end gap-3">
            {/* From Date */}
            <div className="flex-1 min-w-[140px]">
              <label className="block text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                From Date
              </label>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="w-full h-[38px] bg-white border border-gray-300 rounded-lg px-3 text-xs font-medium text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 transition-all shadow-sm"
              />
            </div>

            {/* To Date */}
            <div className="flex-1 min-w-[140px]">
              <label className="block text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                To Date
              </label>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="w-full h-[38px] bg-white border border-gray-300 rounded-lg px-3 text-xs font-medium text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 transition-all shadow-sm"
              />
            </div>

            {/* Category Multi-Select */}
            <div className="flex-1 min-w-[200px] relative" id="category-dropdown-container">
              <label className="block text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                Categories
              </label>
              <button
                type="button"
                onClick={() => setShowCategoryDropdown(!showCategoryDropdown)}
                className={filterButtonClass}
              >
                <span className="truncate">
                  {filterCategories.length === 0 ? "All Categories" : `${filterCategories.length} selected`}
                </span>
                <ChevronDown size={14} className={`shrink-0 text-gray-500 transition-transform ${showCategoryDropdown ? "rotate-180" : ""}`} />
              </button>

              {/* Dropdown Menu */}
              {showCategoryDropdown && (
                <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-300 rounded-lg shadow-lg z-50 max-h-[300px] overflow-y-auto">
                  {allCategories.map((c) => (
                    <label key={c} className="flex items-center gap-2 px-3 py-2 hover:bg-gray-50 cursor-pointer border-b border-gray-100 last:border-0">
                      <input
                        type="checkbox"
                        checked={filterCategories.includes(c)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setFilterCategories([...filterCategories, c]);
                          } else {
                            setFilterCategories(filterCategories.filter(cat => cat !== c));
                          }
                        }}
                        className="w-4 h-4 rounded border-gray-300 text-blue-600 cursor-pointer"
                      />
                      <span className="text-xs text-gray-700">{getCategoryLabel(c)}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>

            {/* Store & Department Multi-Select (none ticked = all) */}
            {canSelectStore && (
              <div className="flex-1 min-w-[200px] relative" id="store-dropdown-container">
                <label className="block text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                  Store / Department
                </label>
                <button
                  type="button"
                  onClick={() => setShowStoreDropdown(!showStoreDropdown)}
                  title={selectedStores.length > 1 ? selectedStores.map(storeName).join(", ") : undefined}
                  className={filterButtonClass}
                >
                  <span className="truncate">{getStoreSelectionLabel()}</span>
                  <ChevronDown size={14} className={`shrink-0 text-gray-500 transition-transform ${showStoreDropdown ? "rotate-180" : ""}`} />
                </button>

                {showStoreDropdown && (
                  <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-300 rounded-lg shadow-lg z-50 max-h-[340px] overflow-y-auto min-w-[220px]">
                    {/* All */}
                    <label className="flex items-center gap-2 px-3 py-2 hover:bg-gray-50 cursor-pointer border-b border-gray-200">
                      <input
                        type="checkbox"
                        checked={selectedStores.length === 0}
                        onChange={() => setSelectedStores([])}
                        className="w-4 h-4 rounded border-gray-300 text-blue-600 cursor-pointer"
                      />
                      <span className="text-xs font-semibold text-gray-800">{allChoiceLabel}</span>
                    </label>

                    {/* Stores */}
                    {storeOptions.length > 0 && (
                      <>
                        <label className="flex items-center gap-2 px-3 py-2 bg-gray-50 hover:bg-gray-100 cursor-pointer border-b border-gray-100">
                          <input
                            type="checkbox"
                            checked={hasAllCodes(storeOptionCodes)}
                            onChange={() => toggleStoreGroup(storeOptionCodes)}
                            className="w-4 h-4 rounded border-gray-300 text-blue-600 cursor-pointer"
                          />
                          <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                            {isClusterManager ? "My Stores" : "All Stores"}
                          </span>
                        </label>
                        {storeOptions.map((s) => (
                          <label key={s.locCode} className="flex items-center gap-2 pl-6 pr-3 py-2 hover:bg-gray-50 cursor-pointer border-b border-gray-100">
                            <input
                              type="checkbox"
                              checked={selectedStores.includes(s.locCode)}
                              onChange={() => toggleStoreCode(s.locCode)}
                              className="w-4 h-4 rounded border-gray-300 text-blue-600 cursor-pointer"
                            />
                            <span className="text-xs text-gray-700">{s.locName}</span>
                          </label>
                        ))}
                      </>
                    )}

                    {/* Franchise */}
                    {franchiseOptions.length > 0 && (
                      <>
                        <label className="flex items-center gap-2 px-3 py-2 bg-gray-50 hover:bg-gray-100 cursor-pointer border-b border-gray-100">
                          <input
                            type="checkbox"
                            checked={hasAllCodes(franchiseOptionCodes)}
                            onChange={() => toggleStoreGroup(franchiseOptionCodes)}
                            className="w-4 h-4 rounded border-gray-300 text-blue-600 cursor-pointer"
                          />
                          <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">All Franchise</span>
                        </label>
                        {franchiseOptions.map((s) => (
                          <label key={`franchise-${s.locCode}`} className="flex items-center gap-2 pl-6 pr-3 py-2 hover:bg-gray-50 cursor-pointer border-b border-gray-100">
                            <input
                              type="checkbox"
                              checked={selectedStores.includes(s.locCode)}
                              onChange={() => toggleStoreCode(s.locCode)}
                              className="w-4 h-4 rounded border-gray-300 text-blue-600 cursor-pointer"
                            />
                            <span className="text-xs text-gray-700">{s.locName}</span>
                          </label>
                        ))}
                      </>
                    )}

                    {/* Departments */}
                    {deptOptions.length > 0 && (
                      <>
                        <label className="flex items-center gap-2 px-3 py-2 bg-gray-50 hover:bg-gray-100 cursor-pointer border-b border-gray-100">
                          <input
                            type="checkbox"
                            checked={hasAllCodes(deptOptionCodes)}
                            onChange={() => toggleStoreGroup(deptOptionCodes)}
                            className="w-4 h-4 rounded border-gray-300 text-blue-600 cursor-pointer"
                          />
                          <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">All Departments</span>
                        </label>
                        {deptOptions.map((s) => (
                          <label key={s.locCode} className="flex items-center gap-2 pl-6 pr-3 py-2 hover:bg-gray-50 cursor-pointer border-b border-gray-100 last:border-0">
                            <input
                              type="checkbox"
                              checked={selectedStores.includes(s.locCode)}
                              onChange={() => toggleStoreCode(s.locCode)}
                              className="w-4 h-4 rounded border-gray-300 text-blue-600 cursor-pointer"
                            />
                            <span className="text-xs text-gray-700">{s.locName}</span>
                          </label>
                        ))}
                      </>
                    )}
                  </div>
                )}
              </div>
            )}


            {/* Action Buttons */}
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  setFromDate(firstOfMonth());
                  setToDate(today());
                  setFilterCategories([]);
                  setSelectedStores([]);
                  setIncomeRows([]);
                  setReturnableIncomeRows([]);
                  setExpenseRows([]);
                  setHoldedSecurityRefundRows([]);
                  setCashToBankRows([]);
                  setBankToCashRows([]);
                  setOpeningBalances([]);
                  setExpanded({});
                  setHasSearched(false);
                }}
                className="w-[38px] h-[38px] bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition-all cursor-pointer flex items-center justify-center shrink-0 border-none"
                style={{ padding: 0 }}
                title="Reset Filters"
              >
                <div className="flex items-center justify-center w-full h-full">
                  <RefreshCw size={15} />
                </div>
              </button>

              <button
                onClick={fetchData}
                disabled={loading}
                className="h-[38px] px-6 bg-[#a855f7] hover:bg-[#9333ea] text-white text-xs font-semibold rounded-lg shadow-sm transition-all active:scale-95 disabled:opacity-60 cursor-pointer inline-flex items-center justify-center whitespace-nowrap"
              >
                {loading ? <RefreshCw size={14} className="animate-spin mr-1.5" /> : null}
                <span>Fetch Data</span>
              </button>

              {hasData && (
                <>
                  <button
                    type="button"
                    onClick={handleExportExcel}
                    disabled={exportingExcel}
                    className="h-[38px] px-5 bg-[#a855f7] hover:bg-[#9333ea] text-white text-xs font-semibold rounded-lg shadow-sm transition-all active:scale-95 disabled:opacity-60 cursor-pointer inline-flex items-center justify-center whitespace-nowrap"
                    title="Download Excel representing current expanded screen view"
                  >
                    <span>{exportingExcel ? "Exporting..." : "Excel"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleExportPdf}
                    disabled={exportingPdf}
                    className="h-[38px] px-5 bg-[#a855f7] hover:bg-[#9333ea] text-white text-xs font-semibold rounded-lg shadow-sm transition-all active:scale-95 disabled:opacity-60 cursor-pointer inline-flex items-center justify-center whitespace-nowrap"
                    title="Download PDF representing current expanded screen view"
                  >
                    <span>{exportingPdf ? "Generating..." : "PDF"}</span>
                  </button>
                </>
              )}


            </div>
          </div>
        </div>

        {/* Summary Metric Cards */}
        {hasData && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            {/* Total Income */}
            <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex justify-between items-start mb-2">
                  <p className="text-[15px] font-bold text-gray-800">Total Income</p>
                  <div className="w-10 h-10 rounded-lg bg-[#dcfce7] text-green-600 flex items-center justify-center shrink-0">
                    <TrendingUp size={20} />
                  </div>
                </div>
                <h3 className="text-[32px] leading-none font-bold text-gray-900 mb-5">{fmt(totalIncomeCardTotal)}</h3>
              </div>
              <div className="border-t border-gray-100 pt-3">
                <div className="space-y-2">
                  <div className="flex justify-between text-[13px] text-gray-500">
                    <span>Cash :</span>
                    <strong className="text-gray-800">{fmt(totalIncomeCardTotals.cash)}</strong>
                  </div>
                  <div className="flex justify-between text-[13px] text-gray-500">
                    <span>Razorpay :</span>
                    <strong className="text-gray-800">{fmt(totalIncomeCardTotals.rbl)}</strong>
                  </div>
                  <div className="flex justify-between text-[13px] text-gray-500">
                    <span>Card :</span>
                    <strong className="text-gray-800">{fmt(totalIncomeCardTotals.bank)}</strong>
                  </div>
                  <div className="flex justify-between text-[13px] text-gray-500">
                    <span>UPI :</span>
                    <strong className="text-gray-800">{fmt(totalIncomeCardTotals.upi)}</strong>
                  </div>
                  <div className="flex justify-between text-[13px] text-gray-500">
                    <span>Bank + UPI :</span>
                    <strong className="text-gray-800">{fmt(bankUpi(totalIncomeCardTotals))}</strong>
                  </div>
                </div>
              </div>
            </div>

            {/* Returnable Income */}
            <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex justify-between items-start mb-2">
                  <p className="text-[15px] font-bold text-gray-800">Returnable Income</p>
                  <div className="w-10 h-10 rounded-lg bg-amber-100 text-amber-600 flex items-center justify-center shrink-0">
                    <ShieldCheck size={20} />
                  </div>
                </div>
                <h3 className="text-[32px] leading-none font-bold text-gray-900 mb-5">{fmt(retTotal)}</h3>
              </div>
              <div className="border-t border-gray-100 pt-3">
                <div className="space-y-2">
                  <div className="flex justify-between text-[13px] text-gray-500">
                    <span>Cash :</span>
                    <strong className="text-gray-800">{fmt(retTotals.cash)}</strong>
                  </div>
                  <div className="flex justify-between text-[13px] text-gray-500">
                    <span>Razorpay :</span>
                    <strong className="text-gray-800">{fmt(retTotals.rbl)}</strong>
                  </div>
                  <div className="flex justify-between text-[13px] text-gray-500">
                    <span>Card :</span>
                    <strong className="text-gray-800">{fmt(retTotals.bank)}</strong>
                  </div>
                  <div className="flex justify-between text-[13px] text-gray-500">
                    <span>UPI :</span>
                    <strong className="text-gray-800">{fmt(retTotals.upi)}</strong>
                  </div>
                  <div className="flex justify-between text-[13px] text-gray-500">
                    <span>Bank + UPI :</span>
                    <strong className="text-gray-800">{fmt(bankUpi(retTotals))}</strong>
                  </div>
                </div>
              </div>
            </div>

            {/* Total Expenses */}
            <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex justify-between items-start mb-2">
                  <p className="text-[15px] font-bold text-gray-800">Total Expenses</p>
                  <div className="w-10 h-10 rounded-lg bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                    <TrendingDown size={20} />
                  </div>
                </div>
                <h3 className="text-[32px] leading-none font-bold text-gray-900 mb-5">{fmt(Math.abs(expTotal))}</h3>
              </div>
              <div className="border-t border-gray-100 pt-3">
                <div className="space-y-2">
                  <div className="flex justify-between text-[13px] text-gray-500">
                    <span>Cash :</span>
                    <strong className="text-gray-800">{fmt(Math.abs(expTotals.cash))}</strong>
                  </div>
                  <div className="flex justify-between text-[13px] text-gray-500">
                    <span>Razorpay :</span>
                    <strong className="text-gray-800">{fmt(Math.abs(expTotals.rbl))}</strong>
                  </div>
                  <div className="flex justify-between text-[13px] text-gray-500">
                    <span>Card :</span>
                    <strong className="text-gray-800">{fmt(Math.abs(expTotals.bank))}</strong>
                  </div>
                  <div className="flex justify-between text-[13px] text-gray-500">
                    <span>UPI :</span>
                    <strong className="text-gray-800">{fmt(Math.abs(expTotals.upi))}</strong>
                  </div>
                  <div className="flex justify-between text-[13px] text-gray-500">
                    <span>Bank + UPI :</span>
                    <strong className="text-gray-800">{fmt(Math.abs(bankUpi(expTotals)))}</strong>
                  </div>
                </div>
              </div>
            </div>

            {/* Net Difference */}
            <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex justify-between items-start mb-2">
                  <p className="text-[15px] font-bold text-gray-800">Net Difference</p>
                  <div className="w-10 h-10 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center shrink-0">
                    <ArrowUpDown size={20} />
                  </div>
                </div>
                <h3 className={`text-[32px] leading-none font-bold mb-5 ${topNetTotal >= 0 ? "text-emerald-600" : "text-rose-600"}`}>
                  {topNetTotal >= 0 ? fmt(topNetTotal) : `-${fmt(Math.abs(topNetTotal))}`}
                </h3>
              </div>
              <div className="border-t border-gray-100 pt-3">
                <div className="space-y-2">
                  <div className="flex justify-between text-[13px] text-gray-500">
                    <span>Cash :</span>
                    <strong className="text-gray-800">{fmt(topNetCash)}</strong>
                  </div>
                  <div className="flex justify-between text-[13px] text-gray-500">
                    <span>Razorpay :</span>
                    <strong className="text-gray-800">{fmt(topNetRbl)}</strong>
                  </div>
                  <div className="flex justify-between text-[13px] text-gray-500">
                    <span>Card :</span>
                    <strong className="text-gray-800">{fmt(topNetBank)}</strong>
                  </div>
                  <div className="flex justify-between text-[13px] text-gray-500">
                    <span>UPI :</span>
                    <strong className="text-gray-800">{fmt(topNetUpi)}</strong>
                  </div>
                  <div className="flex justify-between text-[13px] text-gray-500">
                    <span>Bank + UPI :</span>
                    <strong className="text-gray-800">{fmt(topNetBank + topNetUpi)}</strong>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Report Table Card */}
        <div ref={tableContainerRef} className="bg-white rounded-2xl border border-gray-200/80 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead className="">
                <tr className="bg-[#222]">
                  <th colSpan={colCount} className="h-2 p-0"></th>
                </tr>
                <tr className="bg-white border-b border-gray-100">
                  <th className="px-4 py-3 text-left text-[10px] font-bold uppercase tracking-wider text-gray-700 pl-8">DATE</th>
                  <th className="px-4 py-3 text-left text-[10px] font-bold uppercase tracking-wider text-gray-700">CATEGORY/ SUBCATEGORY</th>
                  <th className="px-4 py-3 text-left text-[10px] font-bold uppercase tracking-wider text-gray-700">CUSTOMER</th>
                  <th className="px-4 py-3 text-left text-[10px] font-bold uppercase tracking-wider text-gray-700">REMARKS</th>
                  {showBranch && <th className="px-4 py-3 text-left text-[10px] font-bold uppercase tracking-wider text-gray-700">BRANCH</th>}
                  <th className="px-4 py-3 text-right text-[10px] font-bold uppercase tracking-wider text-gray-700">RAZORPAY</th>
                  <th className="px-4 py-3 text-right text-[10px] font-bold uppercase tracking-wider text-gray-700">CASH</th>
                  <th className="px-4 py-3 text-right text-[10px] font-bold uppercase tracking-wider text-gray-700">CARD</th>
                  <th className="px-4 py-3 text-right text-[10px] font-bold uppercase tracking-wider text-gray-700">UPI</th>
                  <th className="px-4 py-3 text-right text-[10px] font-bold uppercase tracking-wider text-gray-700 whitespace-nowrap">BANK + UPI</th>
                  <th className="px-4 py-3 text-right text-[10px] font-bold uppercase tracking-wider text-gray-700">TOTAL</th>
                </tr>
              </thead>

              {loading && (
                <tbody>
                  <tr>
                    <td colSpan={colCount} className="px-4 py-16 text-center text-gray-500">
                      <div className="flex flex-col items-center justify-center gap-3">
                        <RefreshCw size={28} className="animate-spin text-blue-600" />
                        <p className="font-medium text-gray-600">Loading Income &amp; Expense data...</p>
                      </div>
                    </td>
                  </tr>
                </tbody>
              )}

              {!loading && !hasData && !hasSearched && (
                <tbody>
                  <tr>
                    <td colSpan={colCount} className="px-4 py-16 text-center text-gray-400">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <Filter size={32} className="text-gray-300" />
                        <p className="text-base font-medium text-gray-600">Apply a filter to load data.</p>
                        <p className="text-xs text-gray-400">Select dates and category, then click "Fetch Data".</p>
                      </div>
                    </td>
                  </tr>
                </tbody>
              )}

              {!loading && !hasData && hasSearched && (
                <tbody>
                  <tr>
                    <td colSpan={colCount} className="px-4 py-16 text-center text-gray-400">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <p className="text-base font-medium text-gray-600">No records match the selected filters.</p>
                        <p className="text-xs text-gray-400">Try choosing a wider date range or different category.</p>
                      </div>
                    </td>
                  </tr>
                </tbody>
              )}

              {hasData && (
                <>
                  {/* 1. INCOME SECTION */}
                  <tbody>
                    <tr className="bg-white border-b-0 border-y border-transparent">
                      <td colSpan={colCount} className="px-4 py-3 text-sm font-black text-green-700 uppercase tracking-wider relative">
                        <div className="absolute left-0 top-1 bottom-1 w-1 bg-green-500 rounded-r-md"></div>
                        <div className="flex justify-between items-center pl-2">
                          <span className="inline-flex items-center gap-2">
                            <TrendingUp size={18} className="text-green-600" />
                            INCOME
                          </span>
                          <span className="px-2 py-0.5 rounded-full border border-green-200 text-[10px] text-green-700 bg-white">
                            {Object.keys(incomeGrouped).length} Categories
                          </span>
                        </div>
                      </td>
                    </tr>
                  </tbody>

                  {/* Opening Balance for the day before From Date (shown, not added to the totals below):
                      Cash / Razorpay = that day's saved closing (as Day Book / Financial Summary);
                      Bank + UPI = the bank and UPI that came in that day added together (Day Book's Bank + UPI totals);
                      the separate Card / UPI columns are left blank here: only the combined Bank + UPI is shown.
                      Expanded: a "Cash" line (opens to each store's cash) and a "Bank" line (opens to the
                      banks given to the stores; a bank with more than one store opens to those stores). */}
                  {(() => {
                    const canExpand = openingBalances.length > 0;
                    const isOpen = canExpand && !!expanded["OPENING"];
                    const cashOpen = isOpen && !!expanded["OPENING_CASH"];
                    const bankOpen = isOpen && !!expanded["OPENING_BANK"];
                    const show = (v) => (v !== 0 ? (v < 0 ? `-${fmt(Math.abs(v))}` : fmt(v)) : "-");
                    const chevron = (open) => (open
                      ? <ChevronDown size={14} className="inline-block shrink-0 text-gray-700" />
                      : <ChevronRight size={14} className="inline-block shrink-0 text-gray-700" />);

                    // One line under Opening Balance: amounts go in Razorpay / Cash / Bank + UPI
                    // (Card and UPI stay blank); `onClick` makes it open and close
                    const line = ({ key, depth, label, note, rbl = 0, cash = 0, bu = 0, onClick, open, strong, title }) => (
                      <tr
                        key={key}
                        className={`border-t border-gray-100 ${strong ? "bg-[#f5f8ff]" : "bg-gray-50/70"} ${onClick ? "cursor-pointer hover:bg-[#e3edff]" : ""}`}
                        onClick={onClick}
                        title={title}
                      >
                        <td className="px-4 py-2.5 w-12"></td>
                        <td className="px-4 py-2.5 text-xs text-gray-800" colSpan={showBranch ? 4 : 3}>
                          <span className="inline-flex items-center gap-1.5" style={{ paddingLeft: depth * 18 }}>
                            {onClick ? chevron(open) : <span className="inline-block w-3.5 shrink-0" />}
                            <span className={strong ? "font-bold" : "font-semibold"}>{label}</span>
                            {note && <span className="text-[10px] font-normal text-gray-500">{note}</span>}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-right text-xs font-medium text-gray-700">{show(rbl)}</td>
                        <td className="px-4 py-2.5 text-right text-xs font-medium text-gray-700">{show(cash)}</td>
                        <td className="px-4 py-2.5 text-right text-xs font-medium text-gray-700">-</td>
                        <td className="px-4 py-2.5 text-right text-xs font-medium text-gray-700">-</td>
                        <td className="px-4 py-2.5 text-right text-xs font-medium text-gray-700">{show(bu)}</td>
                        <td className="px-4 py-2.5 text-right text-xs font-bold text-gray-900">{show(rbl + cash + bu)}</td>
                        <td className="px-4 py-2.5"></td>
                      </tr>
                    );

                    const rows = [];
                    if (isOpen) {
                      // Cash -> each store's cash
                      rows.push(line({
                        key: "opening-cash",
                        depth: 0,
                        label: "Cash",
                        note: `(${openingCashByStore.length} ${openingCashByStore.length === 1 ? "store" : "stores"})`,
                        cash: openingTotals.cash,
                        onClick: () => toggleExpand("OPENING_CASH"),
                        open: cashOpen,
                        strong: true,
                        title: `${cashOpen ? "Click to hide" : "Click to see"} each store's opening cash`,
                      }));
                      if (cashOpen) {
                        openingCashByStore.forEach((o) => rows.push(line({
                          key: `opening-cash-${o.locCode}`,
                          depth: 1,
                          label: getBranchName(o.locCode),
                          note: o.found ? "" : "(no closing saved)",
                          cash: o.cash,
                        })));
                      }

                      // Bank -> each bank (as given to the stores) -> its stores, when it has more than one
                      rows.push(line({
                        key: "opening-bank",
                        depth: 0,
                        label: "Bank",
                        note: `(${openingByBank.length} ${openingByBank.length === 1 ? "bank" : "banks"})`,
                        bu: bankUpi(openingTotals),
                        onClick: () => toggleExpand("OPENING_BANK"),
                        open: bankOpen,
                        strong: true,
                        title: `${bankOpen ? "Click to hide" : "Click to see"} the Bank + UPI by bank (the bank set on each store)`,
                      }));
                      if (bankOpen) {
                        openingByBank.forEach((g) => {
                          const many = g.stores.length > 1;
                          const gKey = `OPENING_BANK_${g.key || "-"}`;
                          const gOpen = many && !!expanded[gKey];
                          rows.push(line({
                            key: `opening-bank-${g.key || "-"}`,
                            depth: 1,
                            label: g.name,
                            note: many ? `(${g.stores.length} stores)` : `(${getBranchName(g.stores[0].locCode)})`,
                            bu: g.amount,
                            onClick: many ? () => toggleExpand(gKey) : undefined,
                            open: gOpen,
                            title: many ? `${gOpen ? "Click to hide" : "Click to see"} the stores on ${g.name}` : undefined,
                          }));
                          if (gOpen) {
                            g.stores.forEach((o) => rows.push(line({
                              key: `opening-bank-${g.key || "-"}-${o.locCode}`,
                              depth: 2,
                              label: getBranchName(o.locCode),
                              bu: bankUpi(o),
                            })));
                          }
                        });
                      }
                    }

                    return (
                      <tbody className="border-b border-gray-100">
                        <tr
                          className={`bg-[#eef4ff] text-gray-900 border-t border-[#dbe7ff] ${canExpand ? "cursor-pointer hover:bg-[#e3edff]" : ""}`}
                          onClick={canExpand ? () => toggleExpand("OPENING") : undefined}
                          title={`${isOpen ? "Click to hide" : "Click to see"} the opening Cash and Bank. Cash / Razorpay: the saved closing of ${openingDateLabel || "the day before From Date"} (as Day Book / Financial Summary). Bank + UPI: the bank and UPI that came in that day, added together (Day Book's Bank + UPI totals). Included in Total Income and Net Difference.`}
                        >
                          <td className="px-4 py-3 text-center w-12">
                            {canExpand && (isOpen
                              ? <ChevronDown size={16} className="inline-block text-gray-900" />
                              : <ChevronRight size={16} className="inline-block text-gray-900" />)}
                          </td>
                          <td className="px-4 py-3 text-sm" colSpan={showBranch ? 4 : 3}>
                            <span className="inline-flex items-center gap-2 font-bold">
                              <Landmark size={14} className="text-blue-600" />
                              Opening Balance
                              {openingDateLabel && (
                                <span className="text-[11px] font-normal text-gray-500">(closing of {openingDateLabel})</span>
                              )}
                              {openingBalances.length > 1 && (
                                <span className="text-[10px] font-normal text-gray-500">({openingBalances.length} stores)</span>
                              )}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right text-xs font-semibold">{show(openingTotals.rbl)}</td>
                          <td className="px-4 py-3 text-right text-xs font-semibold">{show(openingTotals.cash)}</td>
                          <td className="px-4 py-3 text-right text-xs font-semibold">-</td>
                          <td className="px-4 py-3 text-right text-xs font-semibold">-</td>
                          <td className="px-4 py-3 text-right text-xs font-semibold">{show(bankUpi(openingTotals))}</td>
                          <td className="px-4 py-3 text-right text-sm font-bold">
                            {openingTotal < 0 ? `-${fmt(Math.abs(openingTotal))}` : fmt(openingTotal)}
                          </td>
                          <td className="px-4 py-3"></td>
                        </tr>
                        {rows}
                      </tbody>
                    );
                  })()}

                  {renderCategoryRows(incomeGrouped, "INCOME", true)}

                  <tbody>
                    <tr className="bg-[#1c1c1c] border-t border-[#1c1c1c]">
                      <td colSpan={showBranch ? 5 : 4} className="px-4 py-3 text-right text-sm font-bold text-white">
                        TOTAL
                      </td>
                      <td className="px-4 py-3 text-right text-xs font-bold text-white font-mono">{incTotals.rbl !== 0 ? fmt(Math.abs(incTotals.rbl)) : "-"}</td>
                      <td className="px-4 py-3 text-right text-xs font-bold text-white font-mono">{incTotals.cash !== 0 ? fmt(Math.abs(incTotals.cash)) : "-"}</td>
                      <td className="px-4 py-3 text-right text-xs font-bold text-white font-mono">{incTotals.bank !== 0 ? fmt(Math.abs(incTotals.bank)) : "-"}</td>
                      <td className="px-4 py-3 text-right text-xs font-bold text-white font-mono">{incTotals.upi !== 0 ? fmt(Math.abs(incTotals.upi)) : "-"}</td>
                      <td className="px-4 py-3 text-right text-xs font-bold text-white font-mono">{bankUpi(incTotals) !== 0 ? fmt(Math.abs(bankUpi(incTotals))) : "-"}</td>
                      <td className="px-4 py-3 text-right text-sm font-bold text-white font-mono">{fmt(Math.abs(incTotal))}</td>
                      <td className="px-4 py-3"></td>
                    </tr>
                  </tbody>

                  {/* 2. RETURNABLE INCOME (Single tab/row) */}
                  {renderCategoryRows(returnableIncomeGrouped, "RETURNABLE", false, true)}

                  {/* 3. BANK TO CASH (Single tab/row) */}
                  {renderCategoryRows(bankToCashGrouped, "BANK_CASH", true, false, true)}

                  <tbody>
                    <tr className="bg-[#1c1c1c] border-t border-[#1c1c1c]">
                      <td colSpan={showBranch ? 5 : 4} className="px-4 py-3 text-right text-sm font-bold text-white">
                        TOTAL
                      </td>
                      <td className="px-4 py-3 text-right text-xs font-bold text-white font-mono">{retAndBankCashTotals.rbl !== 0 ? fmt(Math.abs(retAndBankCashTotals.rbl)) : "-"}</td>
                      <td className="px-4 py-3 text-right text-xs font-bold text-white font-mono">{retAndBankCashTotals.cash !== 0 ? fmt(Math.abs(retAndBankCashTotals.cash)) : "-"}</td>
                      <td className="px-4 py-3 text-right text-xs font-bold text-white font-mono">{retAndBankCashTotals.bank !== 0 ? fmt(Math.abs(retAndBankCashTotals.bank)) : "-"}</td>
                      <td className="px-4 py-3 text-right text-xs font-bold text-white font-mono">{retAndBankCashTotals.upi !== 0 ? fmt(Math.abs(retAndBankCashTotals.upi)) : "-"}</td>
                      <td className="px-4 py-3 text-right text-xs font-bold text-white font-mono">{bankUpi(retAndBankCashTotals) !== 0 ? fmt(Math.abs(bankUpi(retAndBankCashTotals))) : "-"}</td>
                      <td className="px-4 py-3 text-right text-sm font-bold text-white font-mono">{fmt(Math.abs(retAndBankCashTotal))}</td>
                      <td className="px-4 py-3"></td>
                    </tr>
                    <tr className="bg-[#1c1c1c] border-t border-[#333]">
                      <td colSpan={showBranch ? 5 : 4} className="px-4 py-3 text-right text-sm font-bold text-white">
                        TOTAL INCOME
                      </td>
                      <td className="px-4 py-3 text-right text-xs font-bold text-white font-mono">{grandTotalIncomeTotals.rbl !== 0 ? fmt(Math.abs(grandTotalIncomeTotals.rbl)) : "-"}</td>
                      <td className="px-4 py-3 text-right text-xs font-bold text-white font-mono">{grandTotalIncomeTotals.cash !== 0 ? fmt(Math.abs(grandTotalIncomeTotals.cash)) : "-"}</td>
                      <td className="px-4 py-3 text-right text-xs font-bold text-white font-mono">{grandTotalIncomeTotals.bank !== 0 ? fmt(Math.abs(grandTotalIncomeTotals.bank)) : "-"}</td>
                      <td className="px-4 py-3 text-right text-xs font-bold text-white font-mono">{grandTotalIncomeTotals.upi !== 0 ? fmt(Math.abs(grandTotalIncomeTotals.upi)) : "-"}</td>
                      <td className="px-4 py-3 text-right text-xs font-bold text-white font-mono">{bankUpi(grandTotalIncomeTotals) !== 0 ? fmt(Math.abs(bankUpi(grandTotalIncomeTotals))) : "-"}</td>
                      <td className="px-4 py-3 text-right text-sm font-bold text-white font-mono">{fmt(Math.abs(grandTotalIncome))}</td>
                      <td className="px-4 py-3"></td>
                    </tr>
                  </tbody>

                  {/* 4. EXPENSES SECTION */}
                  <tbody>
                    <tr className="bg-white border-b-0 border-y border-transparent mt-4">
                      <td colSpan={colCount} className="px-4 py-3 text-sm font-black text-rose-600 uppercase tracking-wider relative">
                        <div className="absolute left-0 top-1 bottom-1 w-1 bg-rose-500 rounded-r-md"></div>
                        <div className="flex justify-between items-center pl-2">
                          <span className="inline-flex items-center gap-2">
                            <TrendingDown size={18} className="text-rose-600" />
                            EXPENSE
                          </span>
                          <span className="px-2 py-0.5 rounded-full border border-rose-200 text-[10px] text-rose-600 bg-white">
                            {Object.keys(expenseGrouped).length} Categories
                          </span>
                        </div>
                      </td>
                    </tr>
                  </tbody>

                  {renderCategoryRows(expenseGrouped, "EXPENSE", false)}

                  <tbody>
                    <tr className="bg-[#1c1c1c] border-t border-[#1c1c1c]">
                      <td colSpan={showBranch ? 5 : 4} className="px-4 py-3 text-right text-sm font-bold text-white">
                        TOTAL
                      </td>
                      <td className="px-4 py-3 text-right text-xs font-bold text-white font-mono">{expTotals.rbl !== 0 ? fmt(Math.abs(expTotals.rbl)) : "-"}</td>
                      <td className="px-4 py-3 text-right text-xs font-bold text-white font-mono">{expTotals.cash !== 0 ? fmt(Math.abs(expTotals.cash)) : "-"}</td>
                      <td className="px-4 py-3 text-right text-xs font-bold text-white font-mono">{expTotals.bank !== 0 ? fmt(Math.abs(expTotals.bank)) : "-"}</td>
                      <td className="px-4 py-3 text-right text-xs font-bold text-white font-mono">{expTotals.upi !== 0 ? fmt(Math.abs(expTotals.upi)) : "-"}</td>
                      <td className="px-4 py-3 text-right text-xs font-bold text-white font-mono">{bankUpi(expTotals) !== 0 ? fmt(Math.abs(bankUpi(expTotals))) : "-"}</td>
                      <td className="px-4 py-3 text-right text-sm font-bold text-white font-mono">{expTotal !== 0 ? fmt(Math.abs(expTotal)) : "-"}</td>
                      <td className="px-4 py-3"></td>
                    </tr>
                  </tbody>

                  {/* 5. SECURITY REFUND (Single tab/row) */}
                  {renderCategoryRows(holdedSecRefundGrouped, "HOLDED_SEC", false, false, true)}

                  {/* 6. CASH TO BANK (Single tab/row) */}
                  {renderCategoryRows(cashToBankGrouped, "CASH_BANK", false, false, true)}

                  <tbody>
                    <tr className="bg-[#1c1c1c] border-t border-[#1c1c1c]">
                      <td colSpan={showBranch ? 5 : 4} className="px-4 py-3 text-right text-sm font-bold text-white">
                        TOTAL
                      </td>
                      <td className="px-4 py-3 text-right text-xs font-bold text-white font-mono">{holdedAndCashBankTotals.rbl !== 0 ? fmt(Math.abs(holdedAndCashBankTotals.rbl)) : "-"}</td>
                      <td className="px-4 py-3 text-right text-xs font-bold text-white font-mono">{holdedAndCashBankTotals.cash !== 0 ? fmt(Math.abs(holdedAndCashBankTotals.cash)) : "-"}</td>
                      <td className="px-4 py-3 text-right text-xs font-bold text-white font-mono">{holdedAndCashBankTotals.bank !== 0 ? fmt(Math.abs(holdedAndCashBankTotals.bank)) : "-"}</td>
                      <td className="px-4 py-3 text-right text-xs font-bold text-white font-mono">{holdedAndCashBankTotals.upi !== 0 ? fmt(Math.abs(holdedAndCashBankTotals.upi)) : "-"}</td>
                      <td className="px-4 py-3 text-right text-xs font-bold text-white font-mono">{bankUpi(holdedAndCashBankTotals) !== 0 ? fmt(Math.abs(bankUpi(holdedAndCashBankTotals))) : "-"}</td>
                      <td className="px-4 py-3 text-right text-sm font-bold text-white font-mono">{fmt(Math.abs(holdedAndCashBankTotal))}</td>
                      <td className="px-4 py-3"></td>
                    </tr>
                    <tr className="bg-[#1c1c1c] border-t border-[#333]">
                      <td colSpan={showBranch ? 5 : 4} className="px-4 py-3 text-right text-sm font-bold text-white">
                        TOTAL EXPENSES
                      </td>
                      <td className="px-4 py-3 text-right text-xs font-bold text-white font-mono">{grandTotalExpenseTotals.rbl !== 0 ? fmt(Math.abs(grandTotalExpenseTotals.rbl)) : "-"}</td>
                      <td className="px-4 py-3 text-right text-xs font-bold text-white font-mono">{grandTotalExpenseTotals.cash !== 0 ? fmt(Math.abs(grandTotalExpenseTotals.cash)) : "-"}</td>
                      <td className="px-4 py-3 text-right text-xs font-bold text-white font-mono">{grandTotalExpenseTotals.bank !== 0 ? fmt(Math.abs(grandTotalExpenseTotals.bank)) : "-"}</td>
                      <td className="px-4 py-3 text-right text-xs font-bold text-white font-mono">{grandTotalExpenseTotals.upi !== 0 ? fmt(Math.abs(grandTotalExpenseTotals.upi)) : "-"}</td>
                      <td className="px-4 py-3 text-right text-xs font-bold text-white font-mono">{bankUpi(grandTotalExpenseTotals) !== 0 ? fmt(Math.abs(bankUpi(grandTotalExpenseTotals))) : "-"}</td>
                      <td className="px-4 py-3 text-right text-sm font-bold text-white font-mono">{fmt(Math.abs(grandTotalExpense))}</td>
                      <td className="px-4 py-3"></td>
                    </tr>
                  </tbody>

                  {/* 7. NET DIFFERENCE SECTION (Total Income - Total Expenses) */}
                  <tbody>
                    <tr className="bg-blue-50/90 border-t-4 border-blue-300">
                      <td colSpan={showBranch ? 5 : 4} className="px-4 py-3.5 text-right text-sm font-black text-blue-950 uppercase tracking-wider">
                        Net Difference Total:
                      </td>
                      <td className="px-4 py-3.5 text-right text-xs font-bold text-gray-900 font-mono">{tableNetRbl !== 0 ? fmt(tableNetRbl) : "-"}</td>
                      <td className="px-4 py-3.5 text-right text-xs font-bold text-gray-900 font-mono">{tableNetCash !== 0 ? fmt(tableNetCash) : "-"}</td>
                      <td className="px-4 py-3.5 text-right text-xs font-bold text-gray-900 font-mono">{tableNetBank !== 0 ? fmt(tableNetBank) : "-"}</td>
                      <td className="px-4 py-3.5 text-right text-xs font-bold text-gray-900 font-mono">{tableNetUpi !== 0 ? fmt(tableNetUpi) : "-"}</td>
                      <td className="px-4 py-3.5 text-right text-xs font-bold text-gray-900 font-mono">{tableNetBank + tableNetUpi !== 0 ? fmt(tableNetBank + tableNetUpi) : "-"}</td>
                      <td className={`px-4 py-3.5 text-right text-base font-black font-mono ${tableNetTotal >= 0 ? "text-emerald-700" : "text-rose-700"}`}>
                        {tableNetTotal >= 0 ? fmt(tableNetTotal) : `-${fmt(Math.abs(tableNetTotal))}`}
                      </td>
                      <td className="px-4 py-3.5"></td>
                    </tr>
                  </tbody>
                </>
              )}
            </table>
          </div>
        </div>
      </div>
    </>
  );
}
