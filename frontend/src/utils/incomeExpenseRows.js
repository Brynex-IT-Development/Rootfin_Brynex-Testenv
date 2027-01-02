// Loads and sorts the transactions of the Income & Expense report. Also used to carry
// the manual bank balance forward (openingBalance.js), so the report and the dashboard agree.
import { isExpenseCategory as isExpenseCategoryTransaction } from "../../../shared/financialCategories.mjs";
import { DEPT_CODES } from "../data/storeGroups.js";

const TWS_BASE = "https://rentalapi.rootments.live/api/GetBooking";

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

// Edits made in Day Book are saved in our database; TWS keeps the original amounts.
// Puts the edited amounts on the TWS rows (matched on store + invoice + type), as Day Book does.
// `prefix` is the start of the TWS amount fields, e.g. "booking" -> bookingCashAmount.
const editKey = (locCode, invoiceNo, type) =>
  `${locCode}-${String(invoiceNo || "").trim()}-${String(type || "").toLowerCase()}`;
const applyDayBookEdits = (items, type, prefix, edits) =>
  items.map((item) => {
    const edit = edits.get(editKey(item.queriedLocCode, item.invoiceNo, type));
    if (!edit) return item;
    const cash = Number(edit.cash || 0);
    const rbl = Number(edit.rbl || 0);
    const bank = Number(edit.bank || 0);
    const upi = Number(edit.upi || 0);
    const row = {
      ...item,
      isEdited: true,
      rblRazorPay: rbl,
      [`${prefix}CashAmount`]: cash,
      [`${prefix}BankAmount`]: bank,
      [`${prefix}UPIAmount`]: upi,
    };
    if (type === "rentout") {
      const security = Number(edit.securityAmount || 0);
      const balance = Number(edit.Balance || 0);
      const paid = cash + rbl + bank + upi;
      const twsTotal = Number(item.securityAmount || 0) + Number(item.invoiceAmount || 0) - Number(item.advanceAmount || 0);
      // Some edits were saved without the security amount. When the edited parts do not
      // add up to what was paid but the TWS parts do, keep the TWS parts.
      const useTwsParts = Math.abs(security + balance - paid) > 0.01 && Math.abs(twsTotal - paid) <= 0.01;
      if (!useTwsParts) {
        row.securityAmount = security;
        row.editedBalance = balance;
      }
    }
    return row;
  });

// The transactions of `from`..`to` for `locCodes`, sorted into the report's sections:
// { income, returnable, expense, holded, cashToBank, bankToCash }.
// queryAllMongo: one LocCode=all query for our own entries instead of one per store.
// includeAdminExpenses: false leaves out expenses entered by admins.
// mongoOnly: leaves out the rental (TWS) transactions.
export const loadReportRows = async ({ apiUrl, from, to, locCodes, queryAllMongo, includeAdminExpenses, mongoOnly = false, signal }) => {
  const safeFetch = async (url) => {
    try {
      const res = await fetch(url, { signal });
      if (!res.ok) { console.warn(`TWS fetch failed (${res.status}): ${url}`); return {}; }
      return await res.json();
    } catch (e) { console.warn("TWS fetch error:", url, e.message); return {}; }
  };
  // Store code given to rows that come back without one
  const locCode = locCodes.length === 1 ? locCodes[0] : "";

  // TWS rental endpoints only exist for retail stores, so exclude department codes
  const twsLocCodes = mongoOnly ? [] : locCodes.filter(lc => !DEPT_CODES.has(String(lc)));

  const twsResults = await Promise.all(
    twsLocCodes.map(lc => Promise.all([
      safeFetch(`${TWS_BASE}/GetBookingList?LocCode=${lc}&DateFrom=${from}&DateTo=${to}`),
      safeFetch(`${TWS_BASE}/GetRentoutList?LocCode=${lc}&DateFrom=${from}&DateTo=${to}`),
      safeFetch(`${TWS_BASE}/GetReturnList?LocCode=${lc}&DateFrom=${from}&DateTo=${to}`),
      safeFetch(`${TWS_BASE}/GetDeleteList?LocCode=${lc}&DateFrom=${from}&DateTo=${to}`),
      safeFetch(`${apiUrl}/api/tws/getEditedTransactions?fromDate=${from}&toDate=${to}&locCode=${lc}`),
    ]))
  );

  const edits = new Map();
  twsResults.forEach((r, i) => (r[4]?.data || []).forEach((row) => {
    edits.set(editKey(twsLocCodes[i], row.invoiceNo, row.type), row);
  }));

  const withLoc = (rows, lc) => (rows || []).map((item) => ({ ...item, locCode: item.locCode || lc, queriedLocCode: lc }));
  const twsRows = (index, type, prefix) => twsResults.flatMap((r, i) =>
    applyDayBookEdits(withLoc(r[index]?.dataSet?.data, twsLocCodes[i]), type, prefix, edits));
  const bookingData = { dataSet: { data: twsRows(0, "booking", "booking") } };
  const rentoutData = { dataSet: { data: twsRows(1, "rentout", "rentout") } };
  const returnData = { dataSet: { data: twsRows(2, "return", "return") } };
  const cancelData = { dataSet: { data: twsRows(3, "cancel", "delete") } };

  let mongoJson = { data: [] };
  if (queryAllMongo) {
    // Query LocCode=all directly for 100% complete Mongo transactions across all stores & departments
    const mongoRes = await fetch(`${apiUrl}/user/Getpayment?LocCode=all&DateFrom=${from}&DateTo=${to}`, { signal });
    mongoJson = mongoRes.ok ? await mongoRes.json() : {};
  } else if (locCodes.length > 1) {
    // Several stores: one query each (a transaction has one locCode, so no overlap)
    const mongoResults = await Promise.all(
      locCodes.map(lc =>
        fetch(`${apiUrl}/user/Getpayment?LocCode=${lc}&DateFrom=${from}&DateTo=${to}`, { signal })
          .then(r => r.ok ? r.json() : {})
          .catch(() => ({}))
      )
    );
    const merged = mongoResults.flatMap(r => Array.isArray(r) ? r : (r?.data || []));
    mongoJson = { data: merged };
  } else if (locCodes.length === 1) {
    const mongoRes = await fetch(`${apiUrl}/user/Getpayment?LocCode=${locCode}&DateFrom=${from}&DateTo=${to}`, { signal });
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
    const balancePayable = item.editedBalance ?? (Number(item.invoiceAmount || 0) - advance);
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
      bank: rbl !== 0 && !item.isEdited ? 0 : -Math.abs(Number(item.returnBankAmount || 0)),
      upi: rbl !== 0 && !item.isEdited ? 0 : -Math.abs(Number(item.returnUPIAmount || 0)),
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
      bank: rbl !== 0 && !item.isEdited ? 0 : -Math.abs(Number(item.deleteBankAmount || 0)),
      upi: rbl !== 0 && !item.isEdited ? 0 : -Math.abs(Number(item.deleteUPIAmount || 0)),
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

    const isBankToCash = cat === "bank to cash" || sub === "bank to cash" || cat.includes("bank to cash") || sub.includes("bank to cash") || cat.includes("cash to branch") || sub.includes("cash to branch");
    const isCashToBank = !isBankToCash && (cat === "bulk amount transfer" || cat === "cash to bank" || sub === "bulk amount transfer" || sub === "cash to bank" || tp === "money transfer");

    // Stores previously recorded generator costs as Fuel Exp > Generator Expense
    // and now record them directly as Generator Expense.
    const isGeneratorExpense =
      cat === "generator expense" ||
      cat === "generator expenses" ||
      (cat === "fuel exp" && sub.startsWith("generator expense"));

    const isExpenseCategory = isExpenseCategoryTransaction(t);
    const isActualExpense = isExpenseCategory || isReturnInvoice;

    // Skip non-expense and non-shoe/shirt sales that have INV- or RTN- prefix
    if (!isActualExpense && !isShoeOrShirtSale && !isSalesReturn && !isReturnInvoice && (inv.startsWith("INV-") || inv.startsWith("RTN-") || inv.startsWith("RET-"))) return;

    if (isExpenseCategory && t.isAdminLevel && !includeAdminExpenses) {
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
                : isGeneratorExpense
                  ? "Generator Expenses"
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

    if (isExpenseCategory && includeAdminExpenses && !isReturnInvoice) {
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
      bankAccount: t.bankAccount || "",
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
