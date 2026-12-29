// GSTIN shown on customer invoices (printed invoice and WhatsApp bill text)
export const COMPANY_GSTIN = "32AANCB8936G1ZG";

// Chavakkad (706) and Perumbavoor (703) are franchises: the company GSTIN is not shown for them
const HIDDEN_LOC_CODES = new Set(["703", "706"]);
const HIDDEN_NAMES = ["chavakkad", "perumbavoor", "perumbavur"];

export const hidesCompanyGstin = ({ locCodes = [], names = [] }) =>
  locCodes.some((code) => HIDDEN_LOC_CODES.has(String(code ?? "").trim())) ||
  names.some((name) => {
    const n = String(name ?? "").toLowerCase();
    return HIDDEN_NAMES.some((hidden) => n.includes(hidden));
  });
