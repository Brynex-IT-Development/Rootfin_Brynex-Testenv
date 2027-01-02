import { bankKey, otherBankOf } from "./storeBanks.js";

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

// Every change to Bank + UPI in the report's rows (from loadRows; money going out is
// already negative): [{ locCode, bankAccount, amount, transfer }]. `transfer`: Cash to Bank / Bank to Cash
export const bankChanges = (sections) => {
  const bankUpi = (row) => (Number(row.bank) || 0) + (Number(row.upi) || 0);
  // Security refunds paid via Razorpay (rbl) also reduce the store's opening bank balance
  const securityRefundBank = (row) => bankUpi(row) - Math.abs(Number(row.rbl) || 0);
  // Cash deposited in / taken out of the bank is saved on the cash side only,
  // so the bank side is worked out from it
  const moved = (row) => Math.abs(Number(row.cash) || 0) || Math.abs(bankUpi(row));
  const change = (amountOf, transfer = false) => (row) => ({
    locCode: String(row.locCode || ""),
    bankAccount: row.bankAccount || "",
    amount: amountOf(row),
    transfer,
  });
  return [
    ...[sections.income, sections.returnable, sections.expense].flat().map(change(bankUpi)),
    ...(sections.holded || []).map(change(securityRefundBank)),
    ...sections.cashToBank.map(change(moved, true)),
    ...sections.bankToCash.map(change((row) => -moved(row), true)),
  ];
};

// Adds up the changes that went to / came from a bank other than the store's own:
// { locCode: [{ name, amount, transfer }] }. `transfer` is the part of the amount that is
// Cash to Bank / Bank to Cash; 0 for a store with no bank set, as its own bank isn't known.
export const otherBankTotals = (changes, storeBanks) => {
  const byStore = {};
  changes.forEach((c) => {
    const name = otherBankOf(c, storeBanks);
    if (!name || !c.amount) return;
    const list = (byStore[c.locCode] ||= []);
    const found = list.find((b) => bankKey(b.name) === bankKey(name));
    const transfer = c.transfer && storeBanks[c.locCode] ? c.amount : 0;
    if (found) {
      found.amount += c.amount;
      found.transfer += transfer;
    } else list.push({ name, amount: c.amount, transfer });
  });
  return byStore;
};

// The stores out of `locCodes` that have a manual balance (0 counts as one). The others
// keep the old opening: the bank and UPI of the day before.
export const manualBankStores = (manualBank, locCodes) =>
  locCodes.filter((lc) => Number.isFinite(manualBank?.balances?.[lc]));

// Stores that share one bank account each have that account's full balance as their manual
// balance, so the same amount is on all of them. When several stores are added up it must count
// once: it stays on the first of them (lowest store code) and is taken off the others, which
// keep only their own entries since the start date and get `sharedWith` (that first store).
// Use it on the stores being added up; a store on its own keeps the full balance.
export const countSharedBalanceOnce = (openings) => {
  const holders = new Map(); // manual amount -> store it stays on
  [...openings]
    .sort((a, b) => Number(a.locCode) - Number(b.locCode))
    .forEach((o) => {
      if (o.manualAmount && !holders.has(o.manualAmount)) holders.set(o.manualAmount, o.locCode);
    });
  return openings.map((o) => {
    const holder = holders.get(o.manualAmount);
    return !o.manualAmount || holder === o.locCode
      ? o
      : { ...o, bank: o.bank - o.manualAmount, sharedWith: holder };
  });
};

// Opening Bank + UPI for `fromDate` once there is a manual balance. Returns `rows` with:
// - stores with a manual balance: that balance plus all bank / UPI movement from its start
//   date up to `openingDay` (the day before fromDate), marked `manualBank`
// - other stores: as they are, but what they put in / took out of the bank of a store with a
//   manual balance is carried forward from the start date too, so that bank's amount is right
// `bank` is a store's whole amount; `otherBanks` is the part of it that is in other banks.
// loadRows(from, to, locCodes, mongoOnly): the report's rows, see incomeExpenseRows.js
export const carryBankOpening = async ({
  rows,
  manualBank,
  fromDate,
  openingDay,
  storeBanks,
  loadRows,
  loadPreStartSecurityRefundRbl,
}) => {
  const manual = new Set(manualBankStores(manualBank, rows.map((r) => r.locCode)));
  const trackedBanks = new Set(
    Object.keys(manualBank?.balances || {}).map((lc) => bankKey(storeBanks?.[lc])).filter(Boolean)
  );
  const others = rows.map((r) => r.locCode).filter((lc) => !manual.has(lc));
  const started = !!manualBank && fromDate > manualBank.startDate;
  const load = async (stores, mongoOnly) => (started && stores.length > 0
    ? bankChanges(await loadRows(manualBank.startDate, openingDay, stores, mongoOnly))
    : []);
  const [preStartSecRbl, manualChanges, otherChanges] = await Promise.all([
    manual.size > 0 && loadPreStartSecurityRefundRbl
      ? loadPreStartSecurityRefundRbl([...manual])
      : [],
    load([...manual], false),
    load(trackedBanks.size > 0 ? others : [], true),
  ]);
  const allManualChanges = [...preStartSecRbl, ...manualChanges];
  const movement = {};
  allManualChanges.forEach((c) => { movement[c.locCode] = (movement[c.locCode] || 0) + c.amount; });
  const elsewhere = otherBankTotals([...allManualChanges, ...otherChanges], storeBanks);
  const sum = (list) => list.reduce((total, b) => total + b.amount, 0);

  return rows.map((row) => {
    const carried = elsewhere[row.locCode] || [];
    if (manual.has(row.locCode)) {
      return {
        ...row,
        bank: manualBank.balances[row.locCode] + (movement[row.locCode] || 0),
        upi: 0,
        otherBanks: carried,
        manualBank: true,
        manualAmount: manualBank.balances[row.locCode],
        bankStartDate: manualBank.startDate,
      };
    }
    // The day's own entries on a tracked bank are replaced by everything since the start date
    const isTracked = (b) => trackedBanks.has(bankKey(b.name));
    const dayOther = row.otherBanks || [];
    const otherBanks = [...dayOther.filter((b) => !isTracked(b)), ...carried.filter(isTracked)];
    return { ...row, bank: row.bank - sum(dayOther) + sum(otherBanks), otherBanks };
  });
};
