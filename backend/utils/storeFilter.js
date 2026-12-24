// ?locCodes=701,702,...: a group of stores picked in a report's Store filter
// (Direct / Franchise / Departments / Multiple Stores). Narrows a SalesInvoice
// query to those stores on top of whatever store rules the query already has
// (e.g. a cluster manager's allowed stores), so it never widens access.
export const parseLocCodes = (req) =>
  String(req.query.locCodes || "")
    .split(",")
    .map((code) => code.trim())
    .filter(Boolean);

export const applyLocCodesFilter = (query, req) => {
  const list = parseLocCodes(req);
  if (list.length === 0) return query;
  query.$and = [
    ...(query.$and || []),
    { $or: [{ locCode: { $in: list } }, { warehouse: { $in: list } }, { branch: { $in: list } }] },
  ];
  return query;
};
