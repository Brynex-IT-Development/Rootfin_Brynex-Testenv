// Sales by Invoice report body, rendered inside the Sales Report page.
// `data` is the /api/reports/sales/by-invoice response, with `summary`
// recomputed by the caller so returned invoices are excluded from totals.

const fmt = (n) => new Intl.NumberFormat('en-IN').format(n || 0);

const paymentBadgeStyle = (method) => {
  const m = (method || "").toLowerCase();
  if (m.includes("upi")) return "bg-purple-100 text-purple-700";
  if (m.includes("card") || m.includes("bank")) return "bg-blue-100 text-blue-700";
  if (m.includes("cash")) return "bg-green-100 text-green-700";
  return "bg-gray-100 text-gray-600";
};

const HEADERS = ["Date", "Invoice No.", "Customer Name", "SKU", "Category", "Items", "Amount", "Discount", "Net Amount", "Payment", "Branch"];

const SalesByInvoiceView = ({ data }) => {
  const summary = data?.summary || {};
  const invoices = data?.invoices || [];

  return (
    <>
      <div className="flex items-center gap-10 mb-5 flex-wrap">
        <div>
          <div className="text-[11px] font-semibold tracking-widest text-gray-400 uppercase mb-1">Total Invoices</div>
          <div className="text-2xl font-bold text-gray-900">{fmt(summary.totalInvoices)}</div>
        </div>
        <div>
          <div className="text-[11px] font-semibold tracking-widest text-gray-400 uppercase mb-1">Total Sales</div>
          <div className="text-2xl font-bold text-gray-900">{fmt(summary.totalSales)}</div>
        </div>
        <div>
          <div className="text-[11px] font-semibold tracking-widest text-gray-400 uppercase mb-1">Total Items</div>
          <div className="text-2xl font-bold text-gray-900">{fmt(summary.totalItems)}</div>
        </div>
        <div>
          <div className="text-[11px] font-semibold tracking-widest text-gray-400 uppercase mb-1">Avg Invoice Value</div>
          <div className="text-2xl font-bold text-gray-900">{fmt(summary.avgInvoiceValue)}</div>
        </div>
        {summary.returnedCount > 0 && (
          <div>
            <div className="text-[11px] font-semibold tracking-widest text-red-400 uppercase mb-1">Returns (Excluded)</div>
            <div className="text-2xl font-bold text-red-500">{fmt(summary.returnedCount)}</div>
          </div>
        )}
      </div>

      <div className="border border-gray-200 overflow-x-auto">
        <table className="w-full text-sm min-w-max">
          <thead>
            <tr className="bg-[#1a1f2e]">
              {HEADERS.map(h => (
                <th key={h} className="px-4 py-3 text-left text-[11px] font-semibold tracking-widest text-white uppercase whitespace-nowrap">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {invoices.length > 0 ? invoices.map((inv, idx) => {
              const isReturned = inv.itemCount === 0;
              return (
                <tr key={idx} className={`border-b border-gray-100 hover:bg-gray-50 transition-colors ${isReturned ? 'bg-red-50' : 'bg-white'}`}>
                  <td className="px-4 py-3 text-gray-700 whitespace-nowrap">{inv.date}</td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span className={`font-medium ${isReturned ? 'text-red-500' : 'text-gray-700'}`}>{inv.invoiceNumber}</span>
                    {isReturned && <span className="ml-2 px-1.5 py-0.5 bg-red-500 text-white text-[9px] font-bold rounded">RETURNED</span>}
                  </td>
                  <td className="px-4 py-3 text-gray-700 whitespace-nowrap">{inv.customer}</td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span className="text-purple-500 font-mono text-xs">{inv.skus || "N/A"}</span>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span className="px-2.5 py-0.5 bg-purple-100 text-purple-700 text-xs font-medium rounded-full">{inv.category}</span>
                  </td>
                  <td className="px-4 py-3 text-gray-700 whitespace-nowrap font-medium">{inv.itemCount}</td>
                  <td className="px-4 py-3 text-gray-700 whitespace-nowrap">₹{fmt(inv.totalAmount)}</td>
                  <td className="px-4 py-3 text-gray-700 whitespace-nowrap">₹{fmt(inv.discount)}</td>
                  <td className="px-4 py-3 font-semibold text-green-600 whitespace-nowrap">₹{fmt(inv.netAmount)}</td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span className={`px-2.5 py-0.5 text-xs font-medium rounded-full ${paymentBadgeStyle(inv.paymentMethod)}`}>
                      {inv.paymentMethod}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-700 whitespace-nowrap">{inv.branch}</td>
                </tr>
              );
            }) : (
              <tr>
                <td colSpan={HEADERS.length} className="px-4 py-14 text-center text-gray-400 text-sm">No invoices found for the selected criteria</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
};

export default SalesByInvoiceView;
