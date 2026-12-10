import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Plus, ChevronDown, ChevronRight, Pencil, Check, X } from "lucide-react";
import baseUrl from "../api/api.js";
import { useSidebar } from "../hooks/useSidebar.js";
import useLedgerLocations from "../hooks/useLedgerLocations.js";
import DownloadCsvButton from "../components/DownloadCsvButton.jsx";
import { downloadCsv, csvDate, csvAmount, filenamePart } from "../utils/csvExport.js";

// Note: index.css forces every non-submit <button> to display:inline-block and
// inherit font-size; the "!" utilities (flex!, text-sm!) below win over that.

const filterClass =
  "h-11 px-4 rounded-xl border border-gray-200 bg-white text-sm font-medium text-gray-700 focus:outline-none focus:border-[#9B48D7] focus:ring-4 focus:ring-purple-500/10 shadow-xs";

// Use local date parts (toISOString shifts dates back a day in IST)
const formatDateStr = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const formatDateDisplay = (dateStr) => {
  if (!dateStr) return "-";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  return `${String(d.getDate()).padStart(2, "0")} ${d.toLocaleString("en-US", { month: "short" })}, ${d.getFullYear()}`;
};

const formatCurrency = (val) => {
  if (val === null || val === undefined || isNaN(val)) return "0";
  return Number(val).toLocaleString("en-IN");
};

// GETs /api/<path>, falling back to /user/<path> if the API route is missing.
const fetchWithFallback = async (path) => {
  let res = await fetch(`${baseUrl.baseUrl}api/${path}`);
  if (res.status === 404) {
    res = await fetch(`${baseUrl.baseUrl}user/${path}`);
  }
  return res;
};

const ExpandButton = ({ open, onClick, label }) => (
  <button
    type="button"
    onClick={onClick}
    aria-label={open ? `Hide ${label}` : `Show ${label}`}
    aria-expanded={open}
    className="flex! items-center justify-center w-6 h-6 rounded-md text-gray-500 hover:bg-gray-100 cursor-pointer"
  >
    {open ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
  </button>
);

const InvestorCell = ({ row }) => (
  <>
    <div className="font-medium text-gray-900">{row.name}</div>
    <div className="text-xs text-[#9B48D7]">ID:{row.investorCode}</div>
  </>
);

// Withdrawals / payments are recorded in Record Expense → Indirect Expense
const FromExpenseNote = ({ category }) => (
  <p className="text-right text-xs text-gray-500">
    Added from{" "}
    <Link to="/indirect-expenses" className="font-semibold text-[#9B48D7] hover:underline">
      Record Expense → Indirect Expense
    </Link>{" "}
    → {category}, on the expense date.
  </p>
);

const round2 = (n) => Math.round(n * 100) / 100;

// Share Distribution row with a new Distribution Value: Investor Profit =
// value x Capital %, and the balances count down from it (as the server does).
const withDistributionValue = (row, value) => {
  const profit = round2(((Number(value) || 0) * (Number(row.capitalPercent) || 0)) / 100);
  let running = profit;
  const payments = (row.payments || []).map((p) => {
    running = round2(running - (Number(p.amount) || 0));
    return { ...p, balance: running };
  });
  return {
    ...row,
    distributionValue: value,
    investorProfit: profit,
    payments,
    balance: round2(profit - (Number(row.totalPaid) || 0)),
  };
};

const distributionTotals = (rows) => {
  const t = rows.reduce(
    (acc, r) => {
      acc.totalDistribution += Number(r.distributionValue) || 0;
      acc.totalProfit += Number(r.investorProfit) || 0;
      acc.totalPaid += Number(r.totalPaid) || 0;
      acc.totalBalance += Number(r.balance) || 0;
      return acc;
    },
    { totalDistribution: 0, totalProfit: 0, totalPaid: 0, totalBalance: 0 }
  );
  return Object.fromEntries(Object.entries(t).map(([k, v]) => [k, round2(v)]));
};

const iconButton =
  "flex! items-center justify-center w-8 h-8 rounded-lg cursor-pointer transition-colors disabled:opacity-50 disabled:cursor-not-allowed";

// Distribution Value cell: the amount, and a pencil that turns the cell into
// an input. Enter or ✓ saves, Esc or ✕ cancels. Empty clears it to "Not set".
const DistributionValueCell = ({ row, onSaved }) => {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const isSet = row.distributionValue !== null && row.distributionValue !== undefined;

  const startEdit = () => {
    setDraft(isSet ? String(row.distributionValue) : "");
    setSaveError(null);
    setEditing(true);
  };

  const cancel = () => {
    setEditing(false);
    setSaveError(null);
  };

  const save = async () => {
    const text = draft.trim();
    const value = text === "" ? null : Number(text);
    if (value !== null && (!Number.isFinite(value) || value < 0)) {
      setSaveError("Enter an amount of 0 or more");
      return;
    }
    setSaving(true);
    setSaveError(null);
    try {
      const res = await fetch(`${baseUrl.baseUrl}api/investors/${row._id}/distribution-value`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ distributionValue: value }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) throw new Error(json.message || `Could not save (${res.status})`);
      onSaved(row._id, json.data?.distributionValue ?? null);
      setEditing(false);
    } catch (err) {
      setSaveError(err.message || "Could not save");
    } finally {
      setSaving(false);
    }
  };

  if (editing) {
    return (
      <div className="flex flex-col items-center gap-1">
        <div className="flex items-center justify-center gap-1.5">
          <input
            type="number"
            min="0"
            step="0.01"
            inputMode="decimal"
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") save();
              if (e.key === "Escape") cancel();
            }}
            disabled={saving}
            placeholder="Amount"
            aria-label={`Distribution value for ${row.name}, ${row.storeName}`}
            className="w-32 h-9 px-3 rounded-lg border border-[#9B48D7] bg-white text-sm text-right text-gray-900 focus:outline-none focus:ring-4 focus:ring-purple-500/10"
          />
          <button
            type="button"
            onClick={save}
            disabled={saving}
            title="Save"
            aria-label="Save distribution value"
            className={`${iconButton} bg-[#9B48D7] hover:bg-[#8B38C7] text-white`}
          >
            <Check size={16} />
          </button>
          <button
            type="button"
            onClick={cancel}
            disabled={saving}
            title="Cancel"
            aria-label="Cancel"
            className={`${iconButton} border border-gray-200 text-gray-600 hover:bg-gray-100`}
          >
            <X size={16} />
          </button>
        </div>
        {saveError && <div className="text-[11px] text-red-600">{saveError}</div>}
      </div>
    );
  }

  return (
    <div className="flex items-center justify-center gap-2">
      {isSet ? (
        <span className="font-medium text-gray-800">{formatCurrency(row.distributionValue)}</span>
      ) : (
        <span className="text-xs italic text-gray-400">Not set</span>
      )}
      <button
        type="button"
        onClick={startEdit}
        title={isSet ? "Edit distribution value" : "Add distribution value"}
        aria-label={isSet ? "Edit distribution value" : "Add distribution value"}
        className={`${iconButton} text-[#9B48D7] hover:bg-purple-50`}
      >
        <Pencil size={14} />
      </button>
    </div>
  );
};

const COLS = 9;
const th ="py-3.5 px-3 text-center border-r border-white/10 last:border-r-0";
const td = "py-3.5 px-3 text-center border-r border-gray-100 last:border-r-0";
const sub = "py-3 px-3 text-center border-r border-gray-100 last:border-r-0";
const subRow = "bg-white text-[13px]";

const InvestorLedgers = () => {
  const navigate = useNavigate();
  const isSidebarOpen = useSidebar();
  const locations = useLedgerLocations();

  const today = new Date();
  const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);

  const [tab, setTab] = useState("capital"); // "capital" | "distribution"
  const [dateFrom, setDateFrom] = useState(formatDateStr(firstDay));
  const [dateTo, setDateTo] = useState(formatDateStr(today));
  const [locCode, setLocCode] = useState("all");
  const [investorCode, setInvestorCode] = useState("all"); // Investor ID: all their stores

  const [investors, setInvestors] = useState([]); // one item per investor per store
  const [rows, setRows] = useState([]);
  const [totals, setTotals] = useState({});
  const [expanded, setExpanded] = useState(() => new Set());
  const [loading, setLoading] = useState(false);
  // Nothing is loaded until the user clicks Fetch Data
  const [hasFetched, setHasFetched] = useState(false);
  const [error, setError] = useState(null);
  // Filters the rows on screen were fetched with (names the CSV file, even if
  // the filters were changed afterwards without fetching again)
  const [fetchedWith, setFetchedWith] = useState(null);
  // Id of the latest ledger fetch. Switching tabs while a fetch is still running
  // starts another one; only the latest may fill the table, or a slower Share
  // Distribution response could land in the Share Capital table (or vice versa).
  const latestFetch = useRef(0);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetchWithFallback("investors");
        if (!res.ok) return;
        const json = await res.json();
        setInvestors(Array.isArray(json?.data) ? json.data : []);
      } catch (err) {
        console.warn("Could not load investors:", err);
      }
    };
    load();
  }, []);

  // Investor filter: one option per Investor ID, with the stores invested in
  const investorOptions = useMemo(() => {
    const map = new Map();
    investors.forEach((i) => {
      const entry = map.get(i.investorCode) || { code: i.investorCode, name: i.name, stores: [] };
      entry.stores.push(i.storeName);
      map.set(i.investorCode, entry);
    });
    return [...map.values()];
  }, [investors]);

  const fetchLedger = async (which = tab) => {
    const fetchId = ++latestFetch.current;
    const isLatest = () => fetchId === latestFetch.current;
    setLoading(true);
    setHasFetched(true);
    setError(null);
    try {
      const params = new URLSearchParams({ DateFrom: dateFrom, DateTo: dateTo, locCode, investorCode });
      const path = which === "capital" ? "share-capital" : "share-distribution";
      const res = await fetchWithFallback(`investor-ledgers/${path}?${params}`);
      if (!res.ok) throw new Error(`Failed to fetch investor ledger: ${res.statusText}`);
      const json = await res.json();
      if (!isLatest()) return;
      setRows(json.data || []);
      setTotals(json.totals || {});
      setFetchedWith({ dateFrom, dateTo, locCode, investorCode });
    } catch (err) {
      if (!isLatest()) return;
      console.error("Error fetching investor ledger:", err);
      setError(err.message || "Failed to load investor ledger");
      setRows([]);
      setTotals({});
    } finally {
      if (isLatest()) setLoading(false);
    }
  };

  const switchTab = (next) => {
    if (next === tab) return;
    setTab(next);
    setRows([]);
    setTotals({});
    setExpanded(new Set());
    if (hasFetched) fetchLedger(next);
  };

  // A Distribution Value was saved: recompute that row in place. Only Share
  // Distribution rows have `payments`, so a save that finishes after switching
  // to Share Capital (same investor ids) changes nothing there.
  const applyDistributionValue = (id, value) =>
    setRows((prev) => prev.map((r) => (r._id === id && Array.isArray(r.payments) ? withDistributionValue(r, value) : r)));

  // Share Distribution totals follow the rows, so they update right after an edit
  const shownTotals = useMemo(
    () => (tab === "distribution" ? distributionTotals(rows) : totals),
    [tab, rows, totals]
  );

  const toggleRow = (id) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

  // CSV of the open tab: one "Investor" row per investor per store (as in the
  // table), each followed by its withdrawals / payments, then the totals row.
  // The Type column tells them apart, so filter on it before summing in a sheet.
  const handleDownloadCsv = () => {
    const isCapital = tab === "capital";
    const who = [
      { label: "Investor ID", value: (r) => r.investorCode || "" },
      { label: "Investor Name", value: (r) => r.name || "" },
      { label: "Store/Location", value: (r) => r.storeName || "" },
    ];
    const columns = isCapital
      ? [
          { label: "Type", value: (r) => r.type },
          { label: "Investment Date", value: (r) => csvDate(r.investmentDate) },
          ...who,
          { label: "Investment (₹)", value: (r) => r.investment },
          { label: "Capital (%)", value: (r) => r.capitalPercent },
          { label: "Withdraw Date", value: (r) => csvDate(r.withdrawDate) },
          { label: "Withdraw Amount (₹)", value: (r) => r.withdrawAmount },
          { label: "Balance (₹)", value: (r) => r.balance },
          { label: "Remarks", value: (r) => r.remarks || "" },
        ]
      : [
          { label: "Type", value: (r) => r.type },
          { label: "Payment Date", value: (r) => csvDate(r.paymentDate) },
          ...who,
          { label: "Distribution Value (₹)", value: (r) => r.distributionValue },
          { label: "Capital (%)", value: (r) => r.capitalPercent },
          { label: "Investor Profit (₹)", value: (r) => r.investorProfit },
          { label: "Payment (₹)", value: (r) => r.payment },
          { label: "Balance (₹)", value: (r) => r.balance },
          { label: "Remarks", value: (r) => r.remarks || "" },
        ];

    const csvRows = rows.flatMap((row) => {
      const base = { investorCode: row.investorCode, name: row.name, storeName: row.storeName };
      return isCapital
        ? [
            {
              ...base,
              type: "Investor",
              investmentDate: row.investmentDate,
              investment: csvAmount(row.investment),
              capitalPercent: Number(row.capitalPercent) || 0,
              withdrawDate: row.lastWithdrawDate,
              withdrawAmount: csvAmount(row.totalWithdrawn),
              balance: csvAmount(row.balance),
            },
            ...(row.withdrawals || []).map((w) => ({
              ...base,
              type: "Withdrawal",
              withdrawDate: w.date,
              withdrawAmount: csvAmount(w.amount),
              balance: csvAmount(w.balance),
              remarks: w.remarks,
            })),
          ]
        : [
            {
              ...base,
              type: "Investor",
              paymentDate: row.lastPaymentDate,
              distributionValue: row.distributionValue === null || row.distributionValue === undefined ? "" : csvAmount(row.distributionValue),
              capitalPercent: Number(row.capitalPercent) || 0,
              investorProfit: csvAmount(row.investorProfit),
              payment: csvAmount(row.totalPaid),
              balance: csvAmount(row.balance),
            },
            ...(row.payments || []).map((p) => ({
              ...base,
              type: "Payment",
              paymentDate: p.date,
              payment: csvAmount(p.amount),
              balance: csvAmount(p.balance),
              remarks: p.remarks,
            })),
          ];
    });

    const totalsRow = isCapital
      ? ["TOTAL", "", "", "", "", csvAmount(totals.totalInvestment), "", "", csvAmount(totals.totalWithdrawn), csvAmount(totals.totalBalance), ""]
      : ["TOTAL", "", "", "", "", csvAmount(shownTotals.totalDistribution), "", csvAmount(shownTotals.totalProfit), csvAmount(shownTotals.totalPaid), csvAmount(shownTotals.totalBalance), ""];

    const f = fetchedWith || { dateFrom, dateTo, locCode, investorCode };
    const locName = locations.find((l) => String(l.locCode) === String(f.locCode))?.locName || f.locCode;
    downloadCsv(
      `investor_${isCapital ? "share_capital" : "share_distribution"}_${f.dateFrom}_to_${f.dateTo}${filenamePart(locName)}${filenamePart(f.investorCode)}.csv`,
      columns,
      csvRows,
      [totalsRow]
    );
  };

  const statusRow = (loadingText, emptyText) =>
    loading ? (
      <tr><td colSpan={COLS} className="py-14 text-center text-gray-400">{loadingText}</td></tr>
    ) : (
      <tr>
        <td colSpan={COLS} className="py-14 text-center text-gray-400">
          {hasFetched ? emptyText : "Select a date range and click Fetch Data to view records."}
        </td>
      </tr>
    );

  return (
    <div className={`min-h-screen bg-[#FAFAFB] transition-all duration-300 ${isSidebarOpen ? "md:ml-64 ml-0" : "ml-0"}`}>
      <div className="w-full px-6 sm:px-10 py-8">
        {/* Breadcrumb */}
        <div className="flex items-center gap-4 mb-8">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="w-10 h-10 rounded-xl bg-[#2A2B2F] hover:bg-black text-white flex items-center justify-center shadow-xs transition-colors cursor-pointer"
            title="Go back"
          >
            <ArrowLeft size={18} />
          </button>
          <nav className="flex items-center gap-2 text-sm">
            <span className="text-gray-500 font-medium">Ledgers</span>
            <span className="text-gray-400">/</span>
            <span className="text-gray-900 font-semibold">Investor Ledger</span>
          </nav>
        </div>

        {/* Tabs + actions */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6 min-h-11">
          <div className="inline-flex p-1 rounded-full bg-[#F1F1F3]">
            {[
              { id: "capital", label: "Share Capital" },
              { id: "distribution", label: "Share Distribution" },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => switchTab(t.id)}
                className={`px-4 py-2 rounded-full text-xs! font-medium cursor-pointer ${
                  tab === t.id ? "bg-[#18181B] text-white shadow-xs" : "text-gray-800 hover:bg-white/70"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3">
            <DownloadCsvButton onClick={handleDownloadCsv} disabled={loading || rows.length === 0} height="h-11" />
            {tab === "capital" && (
              <button
                type="button"
                onClick={() => navigate("/ledgers/investor/new")}
                className="flex! items-center gap-2 bg-[#9B48D7] hover:bg-[#8B38C7] text-white px-5 rounded-xl text-sm! font-semibold shadow-xs transition-all cursor-pointer h-11"
              >
                <Plus size={16} />
                <span>New Investor</span>
              </button>
            )}
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-end gap-3 sm:gap-4 mb-8">
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1.5">From Date</label>
            <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className={filterClass} />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1.5">To Date</label>
            <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className={filterClass} />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1.5">Store/Location</label>
            <div className="relative">
            <select value={locCode} onChange={(e) => setLocCode(e.target.value)} className={`${filterClass} min-w-[200px] pr-10 appearance-none cursor-pointer`}>
              <option value="all">All Stores</option>
              {locations.map((l) => (
                <option key={l.locCode} value={l.locCode}>{l.locName}</option>
              ))}
            </select>
            <ChevronDown size={16} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1.5">Investor</label>
            <div className="relative">
            <select value={investorCode} onChange={(e) => setInvestorCode(e.target.value)} className={`${filterClass} min-w-[200px] pr-10 appearance-none cursor-pointer`}>
              <option value="all">All Investors</option>
              {investorOptions.map((i) => (
                <option key={i.code} value={i.code} title={i.stores.join(", ")}>
                  {i.name} ({i.code}){i.stores.length > 1 ? ` · ${i.stores.length} stores` : ""}
                </option>
              ))}
            </select>
            <ChevronDown size={16} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none" />
            </div>
          </div>
          <button
            type="button"
            onClick={() => fetchLedger()}
            disabled={loading}
            className="px-6 rounded-xl bg-[#18181B] hover:bg-black text-white text-sm! font-semibold shadow-xs transition-all cursor-pointer disabled:opacity-50 h-11"
          >
            {loading ? "Fetching..." : "Fetch Data"}
          </button>
        </div>

        {error && (
          <div className="mb-6 p-4 rounded-xl bg-red-50 text-red-800 border border-red-200 text-sm font-medium">{error}</div>
        )}

        <div className="bg-white rounded-2xl border border-gray-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            {tab === "capital" ? (
              <table className="w-full border-collapse">
                <thead>
                  <tr className="bg-[#1F1F1F] text-white text-[11px] font-semibold tracking-wide uppercase">
                    <th className="py-3.5 px-3 w-10 border-r border-white/10"></th>
                    <th className={th}>Investment Date</th>
                    <th className={`${th} text-left!`}>Investor Details</th>
                    <th className={th}>Store/ Location</th>
                    <th className={th}>Investment (₹)</th>
                    <th className={th}>Capital (%)</th>
                    <th className={th}>Withdraw Date</th>
                    <th className={th}>Withdraw Amount</th>
                    <th className={th}>Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-[13px] text-gray-700">
                  {loading || rows.length === 0
                    ? statusRow("Loading investor ledger...", "No withdrawals between the selected From and To dates.")
                    : rows.map((row) => {
                        const isOpen = expanded.has(row._id);
                        return (
                          <Fragment key={row._id}>
                            <tr className={`transition-colors ${isOpen ? "bg-[#FAF7FD]" : "hover:bg-gray-50/80"}`}>
                              <td className="py-3.5 px-3 border-r border-gray-100">
                                <ExpandButton open={isOpen} onClick={() => toggleRow(row._id)} label="withdrawals" />
                              </td>
                              <td className={`${td} whitespace-nowrap text-gray-800`}>{formatDateDisplay(row.investmentDate)}</td>
                              <td className={`${td} text-left!`}><InvestorCell row={row} /></td>
                              <td className={`${td} font-medium text-gray-900`}>{row.storeName}</td>
                              <td className={`${td} font-medium text-gray-800`}>{formatCurrency(row.investment)}</td>
                              <td className={`${td} text-gray-800`}>{row.capitalPercent || 0}%</td>
                              <td className={`${td} whitespace-nowrap text-gray-800`}>{formatDateDisplay(row.lastWithdrawDate)}</td>
                              <td className={`${td} font-medium text-gray-800`}>{formatCurrency(row.totalWithdrawn)}</td>
                              <td className={`${td} font-semibold text-gray-900`}>{formatCurrency(row.balance)}</td>
                            </tr>
                            {isOpen && (
                              <>
                                {(row.withdrawals || []).length === 0 && (
                                  <tr className={subRow}>
                                    <td colSpan={COLS} className="py-3 px-4 text-center text-xs text-gray-400">
                                      No withdrawals between the selected dates.
                                    </td>
                                  </tr>
                                )}
                                {(row.withdrawals || []).map((w) => (
                                  <tr key={w._id} className={subRow}>
                                    <td colSpan={6} className={`${sub} text-right! text-xs text-gray-400`}>{w.remarks}</td>
                                    <td className={`${sub} whitespace-nowrap text-gray-700`}>{formatDateDisplay(w.date)}</td>
                                    <td className={`${sub} text-gray-700`}>{formatCurrency(w.amount)}</td>
                                    <td className={`${sub} text-gray-700`}>{formatCurrency(w.balance)}</td>
                                  </tr>
                                ))}
                                <tr className={subRow}>
                                  <td colSpan={COLS} className="py-2.5 px-4">
                                    <FromExpenseNote category="Investors withdrawal" />
                                  </td>
                                </tr>
                              </>
                            )}
                          </Fragment>
                        );
                      })}
                </tbody>
                {rows.length > 0 && !loading && (
                  <tfoot>
                    <tr className="bg-[#F3F4F6] text-gray-900 text-[13px] font-bold border-t border-gray-200">
                      <td className={`${td} text-left! pl-6 uppercase tracking-wider`} colSpan={4}>Total</td>
                      <td className={td}>{formatCurrency(totals.totalInvestment)}</td>
                      <td className={td} colSpan={2}></td>
                      <td className={td}>{formatCurrency(totals.totalWithdrawn)}</td>
                      <td className={td}>{formatCurrency(totals.totalBalance)}</td>
                    </tr>
                  </tfoot>
                )}
              </table>
            ) : (
              <table className="w-full border-collapse">
                <thead>
                  <tr className="bg-[#1F1F1F] text-white text-[11px] font-semibold tracking-wide uppercase">
                    <th className="py-3.5 px-3 w-10 border-r border-white/10"></th>
                    <th className={th}>Payment Date</th>
                    <th className={`${th} text-left!`}>Investor Details</th>
                    <th className={th}>Store/ Location</th>
                    <th className={th} title="Amount distributed for this investor in this store. Use the pencil to set it.">Distribution Value</th>
                    <th className={th}>Capital (%)</th>
                    <th className={th} title="Distribution Value × Capital %">Investor Profit</th>
                    <th className={th}>Payment</th>
                    <th className={th} title="Investor Profit − Payment">Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-[13px] text-gray-700">
                  {loading || rows.length === 0
                    ? statusRow("Loading share distributions...", "No share distributions found for the selected filters.")
                    : rows.map((row) => {
                        const isOpen = expanded.has(row._id);
                        return (
                          <Fragment key={row._id}>
                            <tr className={`transition-colors ${isOpen ? "bg-[#FAF7FD]" : "hover:bg-gray-50/80"}`}>
                              <td className="py-3.5 px-3 border-r border-gray-100">
                                <ExpandButton open={isOpen} onClick={() => toggleRow(row._id)} label="payments" />
                              </td>
                              <td className={`${td} whitespace-nowrap text-gray-800`}>{formatDateDisplay(row.lastPaymentDate)}</td>
                              <td className={`${td} text-left!`}><InvestorCell row={row} /></td>
                              <td className={`${td} font-medium text-gray-900`}>{row.storeName}</td>
                              <td className={`${td} whitespace-nowrap`}>
                                <DistributionValueCell row={row} onSaved={applyDistributionValue} />
                              </td>
                              <td className={`${td} text-gray-800`}>{row.capitalPercent || 0}%</td>
                              <td className={`${td} font-medium text-gray-800`}>{formatCurrency(row.investorProfit)}</td>
                              <td className={`${td} font-medium text-gray-800`}>{formatCurrency(row.totalPaid)}</td>
                              <td className={`${td} font-semibold text-gray-900`}>{formatCurrency(row.balance)}</td>
                            </tr>
                            {isOpen && (
                              <>
                                {(row.payments || []).length === 0 && (
                                  <tr className={subRow}>
                                    <td colSpan={COLS} className="py-3 px-4 text-center text-xs text-gray-400">
                                      No payments between the selected dates.
                                    </td>
                                  </tr>
                                )}
                                {(row.payments || []).map((p) => (
                                  <tr key={p._id} className={subRow}>
                                    <td className="border-r border-gray-100"></td>
                                    <td className={`${sub} whitespace-nowrap text-gray-700`}>{formatDateDisplay(p.date)}</td>
                                    <td colSpan={5} className={`${sub} text-xs text-gray-400`}>{p.remarks}</td>
                                    <td className={`${sub} text-gray-700`}>{formatCurrency(p.amount)}</td>
                                    <td className={`${sub} text-gray-700`}>{formatCurrency(p.balance)}</td>
                                  </tr>
                                ))}
                                <tr className={subRow}>
                                  <td colSpan={COLS} className="py-2.5 px-4">
                                    <FromExpenseNote category="Investors Distribution" />
                                  </td>
                                </tr>
                              </>
                            )}
                          </Fragment>
                        );
                      })}
                </tbody>
                {rows.length > 0 && !loading && (
                  <tfoot>
                    <tr className="bg-[#F3F4F6] text-gray-900 text-[13px] font-bold border-t border-gray-200">
                      <td className={`${td} text-left! pl-6 uppercase tracking-wider`} colSpan={4}>Total</td>
                      <td className={td}>{formatCurrency(shownTotals.totalDistribution)}</td>
                      <td className={td}></td>
                      <td className={td}>{formatCurrency(shownTotals.totalProfit)}</td>
                      <td className={td}>{formatCurrency(shownTotals.totalPaid)}</td>
                      <td className={td}>{formatCurrency(shownTotals.totalBalance)}</td>
                    </tr>
                  </tfoot>
                )}
              </table>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default InvestorLedgers;
