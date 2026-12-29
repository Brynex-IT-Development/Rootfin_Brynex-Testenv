// An investor can invest in the same store more than once; each investment is its
// own entry. These help tell such entries apart in pickers and tables.

// Ids of the investments whose investor has another one in the same store
export const repeatInvestmentIds = (investors) => {
  const groups = new Map();
  investors.forEach((i) => {
    const key = `${i.investorCode}|${i.locCode || i.storeName}`;
    groups.set(key, [...(groups.get(key) || []), i._id]);
  });
  return new Set([...groups.values()].filter((ids) => ids.length > 1).flat());
};

// e.g. "05/01/2026 · ₹1,00,000"
export const investmentText = (i) => {
  const [y, m, d] = String(i.investmentDate || "").split("T")[0].split("-");
  const date = d ? `${d}/${m}/${y}` : "";
  const amount = i.investment != null ? `₹${Number(i.investment).toLocaleString("en-IN")}` : "";
  return [date, amount].filter(Boolean).join(" · ");
};
