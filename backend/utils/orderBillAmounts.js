import { splitRupeeDiscount } from "../../shared/rupeeDiscount.mjs";

/*
 * Amounts of a bill made from a purchase order (or from a receive against it).
 * Same rules as the Purchase Order and Bill pages: a discount before tax comes off
 * the lines first and tax is charged on what is left; a discount after tax comes
 * off the sub total + tax.
 *
 * A bill can cover part of an order: ₹ discounts and TDS/TCS are taken in
 * proportion to the part billed, so several receives do not each take all of it.
 */

const TRANSACTION_LEVEL = "At Transaction Level";
const LINE_LEVEL = "At Line Item Level";

const num = (v) => parseFloat(v) || 0;
const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
const sum = (values) => round2(values.reduce((acc, v) => acc + v, 0));

// What is left of ₹1 of this order item after its own (line item) discount
const lineKeepRatio = (order, poItem) => {
  const base = num(poItem?.quantity) * num(poItem?.rate);
  if (base <= 0) return 1;
  const discounted = num(poItem.discountedAmount);
  // 0 is either fully discounted or never filled in (old orders without a discount)
  if (discounted <= 0) return num(order.discountAmount) > 0 ? 0 : 1;
  return Math.min(1, discounted / base);
};

/**
 * `items`: bill items with quantity, rate and tax percentages; `poItems[i]` is the
 * order item for items[i] (or undefined when it was not found).
 * Returns the items with their amounts filled in, and the bill's totals.
 */
export const priceOrderBill = (order, items, poItems) => {
  const discountType = order.discountType || TRANSACTION_LEVEL;
  const afterTax = Boolean(order.applyDiscountAfterTax);
  const isPercent = (order.discount?.type || "%") === "%";
  const hasOrderDiscount = discountType !== LINE_LEVEL;
  const orderDiscount = hasOrderDiscount ? Math.max(0, num(order.discount?.value)) : 0;
  const usesLineDiscounts = discountType !== TRANSACTION_LEVEL && !afterTax;
  const keep = (poItem) => (usesLineDiscounts && poItem ? lineKeepRatio(order, poItem) : 1);

  const bases = items.map((item) => round2(num(item.quantity) * num(item.rate)));
  const afterLine = bases.map((base, i) => round2(base * keep(poItems[i])));

  // Part of the order this bill covers
  const orderAmount = sum((order.items || []).map((i) => round2(num(i.quantity) * num(i.rate) * keep(i))));
  const share = orderAmount > 0 ? Math.min(1, sum(afterLine) / orderAmount) : 1;

  let discounted = afterLine;
  if (!afterTax && orderDiscount > 0) {
    if (isPercent) {
      discounted = afterLine.map((a) => Math.max(0, round2(a - (a * orderDiscount) / 100)));
    } else {
      const shares = splitRupeeDiscount(afterLine, orderDiscount * share);
      discounted = afterLine.map((a, i) => round2(a - shares[i]));
    }
  }

  const pricedItems = items.map((item, i) => {
    const tax = (percent) => round2((discounted[i] * num(percent)) / 100);
    const igstAmount = item.isInterState ? tax(item.igstPercent) : 0;
    const useSplitTax = !(item.isInterState && num(item.igstPercent) > 0);
    const cgstAmount = useSplitTax ? tax(item.cgstPercent) : 0;
    const sgstAmount = useSplitTax ? tax(item.sgstPercent) : 0;
    const lineTaxTotal = round2(cgstAmount + sgstAmount + igstAmount);
    return {
      ...item,
      amount: bases[i],
      baseAmount: bases[i],
      discountedAmount: discounted[i],
      cgstAmount,
      sgstAmount,
      igstAmount,
      lineTaxTotal,
      lineTotal: round2(discounted[i] + lineTaxTotal),
    };
  });

  const subTotal = sum(discounted);
  const totalTax = sum(pricedItems.map((i) => i.lineTaxTotal));

  let discountAmount;
  if (!afterTax) {
    discountAmount = round2(sum(bases) - subTotal);
  } else if (!hasOrderDiscount) {
    // Line discounts taken after tax: the order keeps only their total
    discountAmount = round2(num(order.discountAmount) * share);
  } else {
    discountAmount = round2(isPercent ? ((subTotal + totalTax) * orderDiscount) / 100 : orderDiscount * share);
  }
  discountAmount = Math.min(discountAmount, afterTax ? round2(subTotal + totalTax) : sum(bases));

  const tdsTcsAmount = round2(num(order.tdsTcsAmount) * share);
  const adjustment = num(order.adjustment);

  // The Bill page only knows one discount for the whole bill. Keep a plain % as it
  // is; anything else (₹, or line discounts) is stored as the ₹ taken off.
  const discount =
    discountType === TRANSACTION_LEVEL && isPercent
      ? { value: String(order.discount?.value ?? "0"), type: "%" }
      : { value: String(discountAmount), type: "₹" };

  return {
    items: pricedItems,
    totals: {
      discount,
      subTotal,
      totalTax,
      totalTaxAmount: totalTax,
      discountAmount,
      tdsTcsAmount,
      adjustment,
      finalTotal: round2(subTotal + totalTax - (afterTax ? discountAmount : 0) - tdsTcsAmount + adjustment),
    },
  };
};
