// Shares a flat ₹ discount over bill lines in proportion to their amounts.
// Works in paise so the shares add up to the discount exactly, and never takes
// off more than the lines are worth. Returns one ₹ amount per line.
export const splitRupeeDiscount = (amounts, discount) => {
  const paise = amounts.map((a) => Math.max(0, Math.round((parseFloat(a) || 0) * 100)));
  const total = paise.reduce((s, p) => s + p, 0);
  const off = Math.min(total, Math.max(0, Math.round((parseFloat(discount) || 0) * 100)));
  let amountSoFar = 0;
  let sharedSoFar = 0;
  return paise.map((p) => {
    amountSoFar += p;
    const upTo = total > 0 ? Math.round((off * amountSoFar) / total) : 0;
    const share = upTo - sharedSoFar;
    sharedSoFar = upTo;
    return share / 100;
  });
};
