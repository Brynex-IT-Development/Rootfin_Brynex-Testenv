// Bank accounts and transfer types used when an expense is paid by Bank:
// the Direct/Indirect Expenses form and Cash to Bank on the Expenses page.
import { ArrowLeftRight, Zap, Landmark, FileCheck } from "lucide-react";
import baseUrl from "../api/api";

// Bank names written in capitals (HDFC, not Hdfc)
const ACRONYM_BANKS = new Set(["hdfc", "idfc", "icici", "sbi", "idbi", "rbl", "pnb", "uco", "bob", "hsbc", "dbs", "csb", "dcb"]);

// What the dropdown shows for a bank account: the bank's name and the account's
// last digits, without the account's tag (SG, ED, DS, Statutory...):
// "Hdfc SG **0420" -> "HDFC **0420". An account with no number keeps its name.
// The full name is still what's saved with the expense.
export const bankAccountLabel = (name) => {
  const text = String(name || "").trim();
  const [first = "", ...rest] = text.split(/\s+/);
  const bank = ACRONYM_BANKS.has(first.toLowerCase()) ? first.toUpperCase() : first;
  const digits = text.match(/\*+\s*\d+/)?.[0].replace(/\s+/g, "");
  return digits ? `${bank} ${digits}` : [bank, ...rest].join(" ");
};
export const toBankOption = (name) => ({ value: name, label: bankAccountLabel(name) });

// Shown until the list from the server arrives, or if it can't be fetched
export const BANK_ACCOUNTS = [
  "Hdfc SG **0420",
  "Hdfc ZR **9637",
  "Hdfc Statutory **9726",
  "Federal ED **8633",
  "Federal MG **9433",
  "Federal DS **8575",
  "Federal Rootments",
  "IDFC First Bank",
].map(toBankOption);

// The active bank accounts from the server as dropdown options,
// or null if they can't be fetched (keep showing BANK_ACCOUNTS then).
export const fetchBankAccountOptions = async () => {
  try {
    const res = await fetch(`${baseUrl.baseUrl}api/bank-accounts`);
    if (!res.ok) return null;
    const list = (await res.json()).data || [];
    return list.length > 0 ? list.map((b) => toBankOption(b.name)) : null;
  } catch (err) {
    console.warn("Could not fetch bank accounts, using fallback defaults:", err);
    return null;
  }
};

// NEFT / IMPS / RTGS / CHEQUE: how a Bank payment was sent. Offered once a bank account
// is picked; the expense is still saved as a Bank payment (amount in the bank
// column, so every report counts it as bank) with the type in `transferMode`.
export const BANK_TRANSFER_MODES = [
  { id: "NEFT", Icon: ArrowLeftRight },
  { id: "IMPS", Icon: Zap },
  { id: "RTGS", Icon: Landmark },
  { id: "CHEQUE", Icon: FileCheck },
];
