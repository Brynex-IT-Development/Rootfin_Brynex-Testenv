// The manual Bank + UPI opening balance for a report starting on `fromDate`:
// { startDate, balances: { locCode: amount } }, or null when none applies yet.
// Entered with backend/scripts/set-bank-opening-balance.js
export const fetchManualBankOpening = async (apiUrl, fromDate, signal) => {
  try {
    const res = await fetch(`${apiUrl}/api/bank-opening-balance?date=${fromDate}`, { signal });
    if (!res.ok) throw new Error(`status ${res.status}`);
    return (await res.json())?.data || null;
  } catch (err) {
    console.warn("Could not load the manual bank opening balance:", err.message);
    return null;
  }
};

// How much each store's Bank + UPI changed over the report's rows (from loadRows;
// money going out is already negative): { locCode: amount }
export const bankMovementByStore = (sections) => {
  const byStore = {};
  const add = (row, amount) => {
    const key = String(row.locCode || "");
    byStore[key] = (byStore[key] || 0) + amount;
  };
  const bankUpi = (row) => (Number(row.bank) || 0) + (Number(row.upi) || 0);
  [sections.income, sections.returnable, sections.expense, sections.holded].forEach((rows) =>
    rows.forEach((row) => add(row, bankUpi(row)))
  );
  // Cash deposited in / taken out of the bank is saved on the cash side only,
  // so the bank side is worked out from it
  const moved = (row) => Math.abs(Number(row.cash) || 0) || Math.abs(bankUpi(row));
  sections.cashToBank.forEach((row) => add(row, moved(row)));
  sections.bankToCash.forEach((row) => add(row, -moved(row)));
  return byStore;
};

// The stores out of `locCodes` that have a manual balance (0 counts as one). The others
// keep the old opening: the bank and UPI of the day before.
export const manualBankStores = (manualBank, locCodes) =>
  locCodes.filter((lc) => Number.isFinite(manualBank?.balances?.[lc]));

// Opening Bank + UPI for `fromDate` of the stores with a manual balance: that balance plus
// all bank / UPI movement from its start date up to `openingDay` (the day before fromDate).
// loadRows(from, to, locCodes): the report's rows, see incomeExpenseRows.js
export const loadBankOpening = async ({ manualBank, fromDate, openingDay, locCodes, loadRows }) => {
  const stores = manualBankStores(manualBank, locCodes);
  const movement = stores.length > 0 && fromDate > manualBank.startDate
    ? bankMovementByStore(await loadRows(manualBank.startDate, openingDay, stores))
    : {};
  return Object.fromEntries(stores.map((lc) => [lc, manualBank.balances[lc] + (movement[lc] || 0)]));
};

// Puts those amounts on the opening balance rows, marked `manualBank`; other rows stay as they are
export const applyBankOpening = (rows, bankOpening) =>
  rows.map((row) => (row.locCode in bankOpening
    ? { ...row, bank: bankOpening[row.locCode], upi: 0, manualBank: true }
    : row));
