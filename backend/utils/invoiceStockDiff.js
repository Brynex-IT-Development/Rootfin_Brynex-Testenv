// Works out which stock movements an invoice edit needs, by comparing how much
// stock the old and new versions of the invoice take out of each item.

// Categories whose invoices put stock back instead of taking it out
// (mirrors createSalesInvoice).
const STOCK_RESTORING_CATEGORIES = ["return", "refund", "cancel"];

// Same warehouse resolution createSalesInvoice uses for stock updates.
export const getInvoiceStockWarehouse = (invoice) =>
  invoice?.warehouse || invoice?.branch || "Warehouse";

const getLineItemStockKey = (lineItem) => {
  const itemData = lineItem?.itemData || {};
  const groupId = itemData.itemGroupId || lineItem?.itemGroupId;
  if (groupId) {
    const ident = itemData.sku || lineItem.itemSku || itemData._id ||
      itemData.itemName || itemData.name || lineItem.item;
    const normalized = String(ident || "").toLowerCase().trim();
    return normalized ? `group:${groupId}:${normalized}` : null;
  }
  return itemData._id ? `item:${String(itemData._id)}` : null;
};

/**
 * Compare two versions of an invoice and return the line items whose stock
 * must be deducted or restored, grouped by warehouse, with `quantity` set to
 * the difference. Unchanged items are left out.
 *
 * @returns {{ toDeduct: Object<string, Array>, toRestore: Object<string, Array> }}
 */
export const computeInvoiceStockChanges = (oldInvoice, newInvoice) => {
  const usage = new Map();

  const collect = (invoice, field) => {
    if (!invoice) return;
    const category = (invoice.category || "").toLowerCase().trim();
    const sign = STOCK_RESTORING_CATEGORIES.includes(category) ? -1 : 1;
    const warehouse = getInvoiceStockWarehouse(invoice);

    for (const lineItem of invoice.lineItems || []) {
      const quantity = parseFloat(lineItem?.quantity) || 0;
      const itemKey = getLineItemStockKey(lineItem);
      if (!itemKey || quantity <= 0) continue;

      const key = `${warehouse}|${itemKey}`;
      if (!usage.has(key)) {
        usage.set(key, { warehouse, lineItem, oldQty: 0, newQty: 0 });
      }
      const entry = usage.get(key);
      entry[field] += sign * quantity;
      // Prefer the newest copy of the line item (fresher itemData).
      if (field === "newQty") entry.lineItem = lineItem;
    }
  };

  collect(oldInvoice, "oldQty");
  collect(newInvoice, "newQty");

  const toDeduct = {};
  const toRestore = {};
  for (const { warehouse, lineItem, oldQty, newQty } of usage.values()) {
    const delta = newQty - oldQty;
    if (Math.abs(delta) < 1e-9) continue;
    const bucket = delta > 0 ? toDeduct : toRestore;
    (bucket[warehouse] ||= []).push({ ...lineItem, quantity: Math.abs(delta) });
  }

  return { toDeduct, toRestore };
};
