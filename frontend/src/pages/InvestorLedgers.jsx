import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Plus, ChevronDown, ChevronRight } from "lucide-react";
import baseUrl from "../api/api.js";
import { investmentText, repeatInvestmentIds } from "../utils/investments.js";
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

// `showInvestment`: also show which investment this is (date and amount)
const InvestorCell = ({ row, showInvestment = false }) => (
  <>
    <div className="font-medium text-gray-900">{row.name}</div>
    <div className="text-xs text-[#9B48D7]">ID:{row.investorCode}</div>
    {showInvestment && <div className="text-xs text-gray-500">{investmentText(row)}</div>}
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

const isValueSet = (v) => v !== null && v !== undefined;

// "YYYY-MM" for the month a Date falls in (local time)
const formatMonthStr = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;

// "2026-01" -> "January 2026"
const formatMonthDisplay = (month) => {
  const [y, m] = String(month || "").split("-").map(Number);
  if (!y || !m) return "-";
  return new Date(y, m - 1, 1).toLocaleString("en-US", { month: "long", year: "numeric" });
};

// Distribution Date of the latest payment in the range (the one Payment Date shows)
const lastDistributionMonth = (row) => row.payments?.[row.payments.length - 1]?.distributionMonth || "";

// The investor's value for one month, or null when not set
const monthValueOf = (inv, month) => {
  const entry = (inv.monthlyDistributions || []).find((d) => d.month === month);
  return entry ? Number(entry.value) || 0 : null;
};

// Read-only Distribution Value (set on the Share Distribution Value tab)
const DistributionValueText = ({ value }) =>
  isValueSet(value) ? (
    <span className="font-medium text-gray-800">{formatCurrency(value)}</span>
  ) : (
    <span className="text-xs italic text-gray-400">Not set</span>
  );


const entryInput =
  "w-full h-11 px-4 rounded-xl border border-gray-200 bg-white text-sm text-gray-900 focus:outline-none focus:border-[#9B48D7] focus:ring-4 focus:ring-purple-500/10 shadow-xs";

// Share Distribution Value tab: entry form only (the values are shown on the
// Share Distribution tab). One value per investment per month; saving
// a month that already has a value replaces it, and an empty amount clears it.
const DistributionValueEntry = ({ investors, investorsLoaded, onSaved }) => {
  const [month, setMonth] = useState(() => formatMonthStr(new Date()));
  const [investorId, setInvestorId] = useState("");
  const [amount, setAmount] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null); // { type: "success" | "error", text }

  // Investors in more than one store: their options name the store too
  const multiStore = useMemo(() => {
    const count = new Map();
    investors.forEach((i) => count.set(i.investorCode, (count.get(i.investorCode) || 0) + 1));
    return new Set([...count].filter(([, n]) => n > 1).map(([code]) => code));
  }, [investors]);
  const repeatInvestments = useMemo(() => repeatInvestmentIds(investors), [investors]);

  const selected = investors.find((i) => i._id === investorId);
  const alreadySaved = selected && isValueSet(monthValueOf(selected, month));

  const save = async (e) => {
    e.preventDefault();
    if (!month) return setMessage({ type: "error", text: "Pick a month." });
    if (!selected) return setMessage({ type: "error", text: "Pick an investor." });
    const text = amount.trim();
    const value = text === "" ? null : Number(text);
    if (value === null && !alreadySaved) return setMessage({ type: "error", text: "Enter the distribution value." });
    if (value !== null && (!Number.isFinite(value) || value < 0)) {
      return setMessage({ type: "error", text: "Enter an amount of 0 or more." });
    }
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch(`${baseUrl.baseUrl}api/investors/${selected._id}/distribution-value`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ month, distributionValue: value }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) throw new Error(json.message || `Could not save (${res.status})`);
      onSaved(selected._id, json.data?.monthlyDistributions || []);
      setAmount("");
      setMessage({
        type: "success",
        text: `${value === null ? "Cleared" : "Saved"} the distribution value for ${selected.name} (${selected.storeName}), ${formatMonthDisplay(month)}.`,
      });
    } catch (err) {
      setMessage({ type: "error", text: err.message || "Could not save" });
    } finally {
      setSaving(false);
    }
  };

  const label = "block text-xs font-medium text-gray-600 mb-1.5";

  return (
    <form onSubmit={save} className="max-w-xl bg-white rounded-2xl border border-gray-200 shadow-xs p-6 sm:p-8 space-y-5">
      <div>
        <label htmlFor="dv-month" className={label}>Month</label>
        <input
          id="dv-month"
          type="month"
          value={month}
          onChange={(e) => { setMonth(e.target.value); setMessage(null); }}
          className={entryInput}
          required
        />
      </div>
      <div>
        <label htmlFor="dv-investor" className={label}>Investor Name</label>
        <div className="relative">
          <select
            id="dv-investor"
            value={investorId}
            onChange={(e) => { setInvestorId(e.target.value); setMessage(null); }}
            className={`${entryInput} pr-10 appearance-none cursor-pointer`}
            required
          >
            <option value="">{investorsLoaded ? "Select investor" : "Loading investors..."}</option>
            {investors.map((i) => (
              <option key={i._id} value={i._id}>
                {i.name} ({i.investorCode}){multiStore.has(i.investorCode) ? ` · ${i.storeName}` : ""}{repeatInvestments.has(i._id) ? ` · ${investmentText(i)}` : ""}
              </option>
            ))}
          </select>
          <ChevronDown size={16} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none" />
        </div>
      </div>
      <div>
        <label htmlFor="dv-amount" className={label}>Distribution Value (₹)</label>
        <input
          id="dv-amount"
          type="number"
          min="0"
          step="0.01"
          inputMode="decimal"
          value={amount}
          onChange={(e) => { setAmount(e.target.value); setMessage(null); }}
          placeholder="Amount"
          className={entryInput}
        />
        {alreadySaved && (
          <p className="mt-1.5 text-xs text-amber-700">
            A value is already saved for this investor for {formatMonthDisplay(month)}. Saving replaces it; leave the amount empty to clear it.
          </p>
        )}
      </div>

      {message && (
        <div
          role={message.type === "error" ? "alert" : "status"}
          className={`p-3 rounded-xl text-sm font-medium border ${
            message.type === "error" ? "bg-red-50 text-red-800 border-red-200" : "bg-green-50 text-green-800 border-green-200"
          }`}
        >
          {message.text}
        </div>
      )}

      <button
        type="submit"
        disabled={saving}
        className="w-full h-11 rounded-xl bg-[#9B48D7] hover:bg-[#8B38C7] text-white text-sm! font-semibold shadow-xs transition-all cursor-pointer disabled:opacity-50"
      >
        {saving ? "Saving..." : "Save"}
      </button>
      <p className="text-xs text-gray-500">The values are shown on the Share Distribution tab.</p>
    </form>
  );
};

const COLS = 9;
const DISTRIBUTION_COLS = 10; // Share Distribution also has Distribution Date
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

  const [tab, setTab] = useState("capital"); // "capital" | "distribution" | "value"
  const [dateFrom, setDateFrom] = useState(formatDateStr(firstDay));
  const [dateTo, setDateTo] = useState(formatDateStr(today));
  const [locCode, setLocCode] = useState("all");
  const [investorCode, setInvestorCode] = useState("all"); // Investor ID
  // The store was filled in by picking an investor, not chosen by the user
  const [storeAutoPicked, setStoreAutoPicked] = useState(false);

  const [investors, setInvestors] = useState([]); // one item per investment
  const [investorsLoaded, setInvestorsLoaded] = useState(false);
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
      } finally {
        setInvestorsLoaded(true);
      }
    };
    load();
  }, []);

  // Investor filter: one option per Investor ID, with the stores invested in
  const investorOptions = useMemo(() => {
    const map = new Map();
    investors.forEach((i) => {
      const entry = map.get(i.investorCode) || { code: i.investorCode, name: i.name, stores: [], locCodes: [] };
      if (!entry.stores.includes(i.storeName)) entry.stores.push(i.storeName);
      const loc = String(i.locCode || "");
      if (!entry.locCodes.includes(loc)) entry.locCodes.push(loc);
      map.set(i.investorCode, entry);
    });
    return [...map.values()];
  }, [investors]);
  // Only the investors of the selected store
  const storeInvestorOptions =
    locCode === "all" ? investorOptions : investorOptions.filter((i) => i.locCodes.includes(String(locCode)));

  // A selected investor who isn't in the new store is cleared
  const handleStoreChange = (code) => {
    setLocCode(code);
    setStoreAutoPicked(false);
    const investor = investorOptions.find((i) => i.code === investorCode);
    if (code !== "all" && investor && !investor.locCodes.includes(String(code))) setInvestorCode("all");
  };

  // Picking an investor selects their store. An investor in several stores keeps
  // the store as it is (All Stores shows every one). Going back to All Investors
  // undoes a store that was filled in this way.
  const handleInvestorChange = (code) => {
    setInvestorCode(code);
    if (code === "all") {
      if (storeAutoPicked) setLocCode("all");
      setStoreAutoPicked(false);
      return;
    }
    const codes = investorOptions.find((i) => i.code === code)?.locCodes || [];
    if (locCode === "all" && codes.length === 1 && locations.some((l) => String(l.locCode) === codes[0])) {
      setLocCode(codes[0]);
      setStoreAutoPicked(true);
    }
  };
  const repeatInvestments = useMemo(() => repeatInvestmentIds(investors), [investors]);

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
    if (next === "value") {
      // No ledger fetch here; drop any one still running
      latestFetch.current += 1;
      setLoading(false);
      setError(null);
      return;
    }
    if (hasFetched) fetchLedger(next);
  };

  const applyDistributionValue = (id, monthlyDistributions) =>
    setInvestors((prev) => prev.map((i) => (i._id === id ? { ...i, monthlyDistributions } : i)));

  const toggleRow = (id) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

  // CSV of the open tab: one "Investor" row per investment (as in the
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
          { label: "Distribution Date", value: (r) => (r.distributionMonth ? formatMonthDisplay(r.distributionMonth) : "") },
          ...who,
          { label: "Distribution Value (₹)", value: (r) => r.distributionValue },
          { label: "Capital (%)", value: (r) => r.capitalPercent },
          { label: "Investor Profit (₹)", value: (r) => r.investorProfit },
          { label: "Payment (₹)", value: (r) => r.payment },
          { label: "Balance (₹)", value: (r) => r.balance },
          { label: "Remarks", value: (r) => r.remarks || "" },
          { label: "Investment Date", value: (r) => csvDate(r.investmentDate) },
        ];

    const csvRows = rows.flatMap((row) => {
      const base = { investorCode: row.investorCode, name: row.name, storeName: row.storeName, investmentDate: row.investmentDate };
      return isCapital
        ? [
            {
              ...base,
              type: "Investor",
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
              distributionMonth: lastDistributionMonth(row),
              distributionValue: isValueSet(row.distributionValue) ? csvAmount(row.distributionValue) : "",
              capitalPercent: Number(row.capitalPercent) || 0,
              investorProfit: csvAmount(row.investorProfit),
              payment: csvAmount(row.totalPaid),
              balance: csvAmount(row.balance),
            },
            ...(row.payments || []).map((p) => ({
              ...base,
              type: "Payment",
              paymentDate: p.date,
              distributionMonth: p.distributionMonth,
              payment: csvAmount(p.amount),
              balance: csvAmount(p.balance),
              remarks: p.remarks,
            })),
          ];
    });

    const totalsRow = isCapital
      ? ["TOTAL", "", "", "", "", csvAmount(totals.totalInvestment), "", "", csvAmount(totals.totalWithdrawn), csvAmount(totals.totalBalance), ""]
      : ["TOTAL", "", "", "", "", "", csvAmount(totals.totalDistribution), "", csvAmount(totals.totalProfit), csvAmount(totals.totalPaid), csvAmount(totals.totalBalance), "", ""];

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
      <tr><td colSpan={tab === "capital" ? COLS : DISTRIBUTION_COLS} className="py-14 text-center text-gray-400">{loadingText}</td></tr>
    ) : (
      <tr>
        <td colSpan={tab === "capital" ? COLS : DISTRIBUTION_COLS} className="py-14 text-center text-gray-400">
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
              { id: "value", label: "Share Distribution Value" },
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
            {tab !== "value" && (
              <DownloadCsvButton onClick={handleDownloadCsv} disabled={loading || rows.length === 0} height="h-11" />
            )}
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

        {tab === "value" ? (
          <DistributionValueEntry investors={investors} investorsLoaded={investorsLoaded} onSaved={applyDistributionValue} />
        ) : (
        <>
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
            <select value={locCode} onChange={(e) => handleStoreChange(e.target.value)} className={`${filterClass} min-w-[200px] pr-10 appearance-none cursor-pointer`}>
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
            <select value={investorCode} onChange={(e) => handleInvestorChange(e.target.value)} className={`${filterClass} min-w-[200px] pr-10 appearance-none cursor-pointer`}>
              <option value="all">All Investors</option>
              {storeInvestorOptions.map((i) => (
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
                    ? statusRow("Loading investor ledger...", "No investors found for the selected filters. Investors fully cleared before the From date are hidden.")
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
                    <th className={th} title="The month the payment is for (picked in Record Expense). With several payments, the latest one; open the row to see each.">Distribution Date</th>
                    <th className={`${th} text-left!`}>Investor Details</th>
                    <th className={th}>Store/ Location</th>
                    <th className={th} title="Total of the monthly values (Share Distribution Value tab) for every month up to the To date">Distribution Value</th>
                    <th className={th}>Capital (%)</th>
                    <th className={th} title="Distribution Value × Capital %">Investor Profit</th>
                    <th className={th}>Payment</th>
                    <th className={th} title="Investor Profit − all payments up to the To date">Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-[13px] text-gray-700">
                  {loading || rows.length === 0
                    ? statusRow("Loading share distributions...", "No share distributions found for the selected filters. Investors fully cleared before the From date are hidden.")
                    : rows.map((row) => {
                        const isOpen = expanded.has(row._id);
                        return (
                          <Fragment key={row._id}>
                            <tr className={`transition-colors ${isOpen ? "bg-[#FAF7FD]" : "hover:bg-gray-50/80"}`}>
                              <td className="py-3.5 px-3 border-r border-gray-100">
                                <ExpandButton open={isOpen} onClick={() => toggleRow(row._id)} label="payments" />
                              </td>
                              <td className={`${td} whitespace-nowrap text-gray-800`}>{formatDateDisplay(row.lastPaymentDate)}</td>
                              <td className={`${td} whitespace-nowrap text-gray-800`}>{formatMonthDisplay(lastDistributionMonth(row))}</td>
                              <td className={`${td} text-left!`}><InvestorCell row={row} showInvestment={repeatInvestments.has(row._id)} /></td>
                              <td className={`${td} font-medium text-gray-900`}>{row.storeName}</td>
                              <td className={`${td} whitespace-nowrap`}>
                                <DistributionValueText value={row.distributionValue} />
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
                                    <td colSpan={DISTRIBUTION_COLS} className="py-3 px-4 text-center text-xs text-gray-400">
                                      No payments between the selected dates.
                                    </td>
                                  </tr>
                                )}
                                {(row.payments || []).map((p) => (
                                  <tr key={p._id} className={subRow}>
                                    <td className="border-r border-gray-100"></td>
                                    <td className={`${sub} whitespace-nowrap text-gray-700`}>{formatDateDisplay(p.date)}</td>
                                    <td className={`${sub} whitespace-nowrap text-gray-700`}>{formatMonthDisplay(p.distributionMonth)}</td>
                                    <td colSpan={5} className={`${sub} text-xs text-gray-400`}>{p.remarks}</td>
                                    <td className={`${sub} text-gray-700`}>{formatCurrency(p.amount)}</td>
                                    <td className={`${sub} text-gray-700`}>{formatCurrency(p.balance)}</td>
                                  </tr>
                                ))}
                                <tr className={subRow}>
                                  <td colSpan={DISTRIBUTION_COLS} className="py-2.5 px-4">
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
                      <td className={`${td} text-left! pl-6 uppercase tracking-wider`} colSpan={5}>Total</td>
                      <td className={td}>{formatCurrency(totals.totalDistribution)}</td>
                      <td className={td}></td>
                      <td className={td}>{formatCurrency(totals.totalProfit)}</td>
                      <td className={td}>{formatCurrency(totals.totalPaid)}</td>
                      <td className={td}>{formatCurrency(totals.totalBalance)}</td>
                    </tr>
                  </tfoot>
                )}
              </table>
            )}
          </div>
        </div>
        </>
        )}
      </div>
    </div>
  );
};

export default InvestorLedgers;
