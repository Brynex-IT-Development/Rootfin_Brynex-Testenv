// Location names that the "strip the G. / Z. / SG. prefix, add Branch" rule gets
// wrong ("Warehouse" became "arehouse Branch"), with the name used in the items'
// warehouse stock. Returns "" when the rule can be used.
const EXACT_NAMES = {
  "warehouse": "Warehouse",
  "sg-trivandrum": "Grooms Trivandrum",
  "g-manjeri": "Manjery Branch",
};

export const exactWarehouseName = (locName) =>
  EXACT_NAMES[String(locName || "").toLowerCase().trim()] || "";
