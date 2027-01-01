const lower = (v) => String(v || "").toLowerCase().trim();

// "toBank" (Cash to Bank), "toCash" (Bank to Cash) or null for everything else
const transferDirection = (tx) => {
  const names = [lower(tx.category), lower(tx.subCategory)];
  if (names.some((n) => n.includes("bank to cash") || n.includes("cash to branch"))) return "toCash";
  if (names.some((n) => n === "bulk amount transfer" || n === "cash to bank")) return "toBank";
  return null;
};

// Cash to Bank or Bank to Cash
export const isCashBankTransfer = (tx) => transferDirection(tx) !== null;

// Cash to Bank / Bank to Cash are saved on the cash side only (e.g. cash: -1000, bank: 0).
// For display, adds the matching bank side (+1000). The money only moves, so the row's net
// amount is 0. `bankSideAdded` marks the bank figure as worked out here: it must not be saved back.
export const withBankSide = (row) => {
  const direction = transferDirection(row);
  if (!direction) return row;
  const cash = Number(row.cash) || 0;
  const hasOtherSide = Number(row.rbl) || Number(row.bank) || Number(row.upi);
  if (hasOtherSide || (direction === "toBank" ? cash >= 0 : cash <= 0)) return row;
  return { ...row, bank: -cash, amount: 0, totalTransaction: 0, bankSideAdded: true };
};

// The row as it is saved, for editing
export const withoutBankSide = (row) => {
  if (!row.bankSideAdded) return row;
  const { bankSideAdded, ...rest } = row;
  return { ...rest, bank: 0, amount: row.cash, totalTransaction: row.cash };
};
