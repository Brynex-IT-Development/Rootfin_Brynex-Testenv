// Sales by Group report body (units sold per item group × size),
// rendered inside the Sales Report page.
// `data` is the /api/reports/sales/by-group response: { sizes, rows }.

const SalesByGroupView = ({ data }) => {
  const sizes = data?.sizes || [];
  const rows = data?.rows || [];

  if (rows.length === 0) {
    return (
      <div className="py-16 text-center text-gray-400 text-sm border border-gray-200">
        No sales data found for the selected period.
      </div>
    );
  }

  const grandTotals = {};
  sizes.forEach(s => { grandTotals[s] = rows.reduce((sum, r) => sum + (r.sizes[s] || 0), 0); });
  const grandTotal = rows.reduce((sum, r) => sum + (r.total || 0), 0);

  return (
    <>
      <div className="flex gap-4 mb-4 flex-wrap">
        <div className="bg-white border border-slate-200 shadow-sm px-5 py-3 flex flex-col">
          <span className="text-xs text-slate-500 uppercase tracking-wide">Groups</span>
          <span className="text-2xl font-bold text-slate-800 mt-0.5">{rows.length}</span>
        </div>
        <div className="bg-white border border-slate-200 shadow-sm px-5 py-3 flex flex-col">
          <span className="text-xs text-slate-500 uppercase tracking-wide">Sizes</span>
          <span className="text-2xl font-bold text-slate-800 mt-0.5">{sizes.length}</span>
        </div>
        <div className="bg-white border border-slate-200 shadow-sm px-5 py-3 flex flex-col">
          <span className="text-xs text-slate-500 uppercase tracking-wide">Total Units Sold</span>
          <span className="text-2xl font-bold text-purple-600 mt-0.5">{grandTotal}</span>
        </div>
      </div>

      <div className="bg-white border border-gray-200 shadow-sm overflow-x-auto">
        <table className="border-collapse w-full text-left" style={{ minWidth: `${180 + sizes.length * 56 + 60}px` }}>
          <thead>
            <tr className="bg-[#1c1c1c] text-white">
              <th className="py-3.5 px-4 text-[11px] font-bold uppercase tracking-wider whitespace-nowrap" style={{ minWidth: 200 }}>
                Group Name
              </th>
              {sizes.map(s => (
                <th key={s} className="py-3.5 px-3 text-[11px] font-bold uppercase tracking-wider text-center whitespace-nowrap" style={{ minWidth: 52 }}>
                  {s}
                </th>
              ))}
              <th className="py-3.5 px-4 text-[11px] font-bold uppercase tracking-wider text-center whitespace-nowrap bg-[#0f0f0f]" style={{ minWidth: 60 }}>
                Total
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 text-sm">
            {rows.map((row, i) => (
              <tr key={i} className="hover:bg-gray-50/70 transition-colors text-gray-800">
                <td className="px-4 py-3 text-left font-medium whitespace-nowrap">{row.groupName}</td>
                {sizes.map(s => (
                  <td key={s} className="px-3 py-3 text-center">
                    {row.sizes[s] ? (
                      <span className="font-medium text-gray-900">{row.sizes[s]}</span>
                    ) : (
                      <span className="text-gray-300">—</span>
                    )}
                  </td>
                ))}
                <td className="px-4 py-3 text-center font-bold text-gray-900 bg-gray-50/50">{row.total}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="bg-[#e5e7eb] border-t border-gray-300 font-bold text-gray-900">
              <td className="px-4 py-3.5 text-left text-xs uppercase tracking-wider">Total</td>
              {sizes.map(s => (
                <td key={s} className="px-3 py-3.5 text-center text-sm">
                  {grandTotals[s] || <span className="text-gray-400">—</span>}
                </td>
              ))}
              <td className="px-4 py-3.5 text-center text-sm bg-[#d1d5db]">{grandTotal}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </>
  );
};

export default SalesByGroupView;
