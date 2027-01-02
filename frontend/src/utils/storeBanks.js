import { useEffect, useState } from "react";
import baseUrl from "../api/api.js";

const cleanName = (name) => String(name || "").trim().replace(/\s+/g, " ");
// Bank names are matched ignoring case and extra spaces
export const bankKey = (name) => cleanName(name).toLowerCase();

// A store's bank is saved on its logins. These stores have no login, so their bank is set here;
// a bank saved on a login is used instead once there is one.
export const BANKS_WITHOUT_LOGIN = {
  "555": "Federal DS **8575", // Dappr Squad
};

// The bank given to each store (Add New Store / Edit User): { locCode: bank name }.
// Several users can share a store: the first one with a bank counts.
export const fetchStoreBanks = async (apiUrl, signal) => {
  try {
    const res = await fetch(`${apiUrl.replace(/\/$/, "")}/user/getAllUsers`, { signal });
    if (!res.ok) throw new Error(`status ${res.status}`);
    const banks = {};
    ((await res.json())?.users || []).forEach((u) => {
      const locCode = String(u?.locCode ?? "").trim();
      const bank = cleanName(u?.bankName);
      if (locCode && bank && !banks[locCode]) banks[locCode] = bank;
    });
    return { ...BANKS_WITHOUT_LOGIN, ...banks };
  } catch (err) {
    if (err.name !== "AbortError") console.warn("Could not load the stores' banks:", err.message);
    return null;
  }
};

// null until loaded (or if it can't be loaded)
export const useStoreBanks = () => {
  const [storeBanks, setStoreBanks] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    fetchStoreBanks(baseUrl.baseUrl, controller.signal).then((banks) => {
      if (!controller.signal.aborted) setStoreBanks(banks);
    });
    return () => controller.abort();
  }, []);
  return storeBanks;
};

// The bank an entry went to / was paid from when it isn't the store's own bank, else ""
export const otherBankOf = (entry, storeBanks) => {
  const used = cleanName(entry?.bankAccount);
  if (!used || !storeBanks) return "";
  return bankKey(used) === bankKey(storeBanks[String(entry.locCode ?? "").trim()]) ? "" : used;
};

// A report on one store counts only the money in that store's own bank. These two take out
// Cash to Bank / Bank to Cash amounts that went to (or came from) another bank.

// A Cash to Bank / Bank to Cash row: the cash still counts; the bank amount moves to
// `otherBankAmount`, which is only shown. Unchanged when the store has no bank set.
export const leaveOutOtherBank = (row, storeBanks) => {
  const amount = (Number(row.bank) || 0) + (Number(row.upi) || 0);
  if (!amount || !storeBanks?.[String(row.locCode ?? "").trim()] || !otherBankOf(row, storeBanks)) return row;
  return { ...row, bank: 0, upi: 0, otherBankAmount: amount };
};

// The same for a store's opening balance (from fetchOpeningBalances)
export const leaveOutOtherBankOpening = (opening) => {
  const otherBanks = opening.otherBanks || [];
  const transfers = otherBanks.reduce((sum, b) => sum + (b.transfer || 0), 0);
  return {
    ...opening,
    bank: opening.bank - transfers,
    otherBanks: otherBanks
      .map((b) => ({ ...b, amount: b.amount - (b.transfer || 0), transfer: 0 }))
      .filter((b) => Math.abs(b.amount) > 0.005),
  };
};

// Line for the entries a store made on a bank that isn't its own. They are kept apart, so each
// bank shows only the money of the stores it belongs to.
const OTHER_BANK_ENTRIES = "Entries on other stores' banks";

// "1 store", "4 stores"; `group` is from groupOpeningByBank
export const bankStoresText = (group) => {
  const count = new Set(group.stores.map((s) => s.locCode)).size;
  return `${count} ${count === 1 ? "store" : "stores"}`;
};

// Opening Bank + UPI grouped by the stores' own bank, largest first, then "No bank set". What a
// store has in its `otherBanks` is on the "Entries on other stores' banks" line at the end.
// -> [{ key, name, amount, stores: [{ locCode, amount, displayAmount, otherBank, sharedWith }] }]
// `amount` is the store's contribution to the bank total (shared balance counted once);
// `displayAmount` is the store's full balance (including its shared balance, so non-holder stores aren't blank).
// `otherBank`: name of the other bank, "" for a store's own money
export const groupOpeningByBank = (openingBalances, storeBanks) => {
  const groups = {};
  const add = (key, name, store) => {
    if (!groups[key]) groups[key] = { key, name, amount: 0, stores: [] };
    groups[key].amount += store.amount;
    groups[key].stores.push(store);
  };
  openingBalances.forEach(({ locCode, bank, upi, otherBanks = [], sharedWith, manualAmount }) => {
    const elsewhere = otherBanks.reduce((sum, b) => sum + b.amount, 0);
    const own = storeBanks?.[locCode];
    const ownAmount = (Number(bank) || 0) + (Number(upi) || 0) - elsewhere;
    add(bankKey(own), cleanName(own) || "No bank set", {
      locCode,
      amount: ownAmount,
      displayAmount: sharedWith ? ownAmount + (Number(manualAmount) || 0) : ownAmount,
      otherBank: "",
      sharedWith,
    });
    otherBanks.forEach((b) => add(OTHER_BANK_ENTRIES, OTHER_BANK_ENTRIES, {
      locCode,
      amount: b.amount,
      displayAmount: b.amount,
      otherBank: b.name,
    }));
  });
  const last = (g) => (g.key === OTHER_BANK_ENTRIES ? 2 : g.key === "" ? 1 : 0);
  return Object.values(groups)
    .map((g) => ({ ...g, stores: g.stores.sort((a, b) => (b.displayAmount ?? b.amount) - (a.displayAmount ?? a.amount)) }))
    .sort((a, b) => last(a) - last(b) || b.amount - a.amount);
};
