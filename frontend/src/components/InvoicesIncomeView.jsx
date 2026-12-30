const money = (value) =>
  `₹${(Number(value) || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
// Dates are stored as UTC midnight of the chosen day
const day = (value) => (value ? new Date(value).toLocaleDateString("en-IN", { timeZone: "UTC" }) : "-");

const Table = ({ title, columns, rows, emptyText }) => (
  <div style={{ marginBottom: "32px" }}>
    <h3 style={{ margin: "0 0 12px 0", fontSize: "18px", fontWeight: "600", color: "#2c3e50" }}>
      {title} ({rows.length})
    </h3>
    <div style={{ overflowX: "auto", border: "1px solid #e9ecef", borderRadius: "12px" }}>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "14px" }}>
        <thead>
          <tr style={{ backgroundColor: "#f8f9fa" }}>
            {columns.map((c) => (
              <th key={c.label} style={{ padding: "14px 16px", textAlign: c.right ? "right" : "left", fontWeight: "600", color: "#495057", whiteSpace: "nowrap" }}>
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length} style={{ padding: "32px", textAlign: "center", color: "#6c757d" }}>{emptyText}</td>
            </tr>
          ) : (
            rows.map((row) => (
              <tr key={row.id} style={{ borderTop: "1px solid #e9ecef" }}>
                {columns.map((c) => (
                  <td key={c.label} style={{ padding: "12px 16px", textAlign: c.right ? "right" : "left", color: "#495057", verticalAlign: "top" }}>
                    {c.render(row)}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  </div>
);

const InvoicesIncomeView = ({ data, storeName }) => {
  const { summary = {}, invoices = [], incomeEntries = [] } = data || {};

  const cards = [
    ["Invoices", summary.invoiceCount || 0],
    ["Invoice Total", money(summary.invoiceTotal)],
    ["Income Entries", summary.incomeCount || 0],
    ["Income Entries Total", money(summary.incomeTotal)],
  ];

  const invoiceColumns = [
    { label: "Date", render: (r) => day(r.date) },
    { label: "Invoice No", render: (r) => <strong>{r.invoiceNumber}</strong> },
    { label: "Customer", render: (r) => r.customer },
    { label: "Store", render: (r) => r.branch || storeName(r.locCode) },
    { label: "Category", render: (r) => r.category || "-" },
    { label: "Items", render: (r) => r.items.map((item, i) => <div key={i}>{item}</div>) },
    { label: "Qty", right: true, render: (r) => r.quantity },
    { label: "Payment", render: (r) => r.paymentMethod || "-" },
    { label: "Discount", right: true, render: (r) => money(r.discount) },
    { label: "Total", right: true, render: (r) => <strong>{money(r.total)}</strong> },
  ];

  const incomeColumns = [
    { label: "Date", render: (r) => day(r.date) },
    { label: "Entry No", render: (r) => <strong>{r.invoiceNumber}</strong> },
    { label: "Store", render: (r) => storeName(r.locCode) },
    { label: "Category", render: (r) => <span style={{ textTransform: "capitalize" }}>{r.category}</span> },
    { label: "Remarks", render: (r) => r.remark || "-" },
    { label: "Cash", right: true, render: (r) => money(r.cash) },
    { label: "Bank", right: true, render: (r) => money(r.bank) },
    { label: "UPI", right: true, render: (r) => money(r.upi) },
    { label: "Amount", right: true, render: (r) => <strong>{money(r.amount)}</strong> },
  ];

  return (
    <>
      <h2 style={{ margin: "0 0 24px 0", fontSize: "24px", fontWeight: "600", color: "#2c3e50" }}>Invoices & Income</h2>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "20px", marginBottom: "32px" }}>
        {cards.map(([label, value]) => (
          <div key={label} style={{ padding: "24px", borderRadius: "12px", border: "1px solid #e5e7eb" }}>
            <div style={{ fontSize: "12px", color: "#6b7280", fontWeight: "600", marginBottom: "8px", textTransform: "uppercase" }}>{label}</div>
            <div style={{ fontSize: "24px", fontWeight: "700", color: "#111827" }}>{value}</div>
          </div>
        ))}
      </div>
      <Table title="Sales Invoices" columns={invoiceColumns} rows={invoices} emptyText="No invoices found for this period" />
      <Table title="Income Entries" columns={incomeColumns} rows={incomeEntries} emptyText="No income entries found for this period" />
    </>
  );
};

export default InvoicesIncomeView;
