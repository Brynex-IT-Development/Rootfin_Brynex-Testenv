import React, { useEffect, useMemo, useState } from "react";
import { Helmet } from "react-helmet";
import { RefreshCw, ChevronDown, ChevronRight, Gauge, Wallet, TrendingDown, TriangleAlert } from "lucide-react";
import Headers from "../components/Header.jsx";
import baseUrl from "../api/api";
import useSidebar from "../hooks/useSidebar";
import ledgerStores from "../data/ledgerStores.js";
import StoreGroupFilter from "../components/StoreGroupFilter.jsx";
import { GROUP_FILTERS, isGroupFilter, resolveStoreFilter } from "../data/storeGroups.js";
import { STORE_EXPENSE_CATEGORIES } from "../data/expenseCategories.js";

const API = baseUrl?.baseUrl?.replace(/\/$/, "") || "http://localhost:7000";

// Cash to Bank is a transfer, not spending, so it is left out
const LIMIT_CATEGORIES = STORE_EXPENSE_CATEGORIES.filter((c) => c.value !== "bulk amount transfer");
const DEPT_LOC_CODES = ["759", "102", "101", "858", "103"];
// From this share of the limit on, a category shows as "Near limit"
const NEAR_LIMIT_PCT = 80;
const OTHER_SUB = "Other / not specified";
const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const FIRST_YEAR = 2024;

const fmt = (n) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2 }).format(n || 0);
// Negative balances read "-₹500.00" rather than "₹-500.00"
const fmtSigned = (n) => (n < 0 ? `-${fmt(Math.abs(n))}` : fmt(n));

const storeName = (lc) => ledgerStores.find((s) => s.locCode === String(lc))?.locName || `Store ${lc}`;
const sameText = (a, b) => String(a ?? "").trim().toLowerCase() === String(b ?? "").trim().toLowerCase();
const sum = (rows, key) => rows.reduce((t, r) => t + (r[key] || 0), 0);
const usedPct = (limit, expense) => (limit > 0 ? (expense / limit) * 100 : null);
const fmtPct = (pct) => (pct == null ? "—" : `${pct.toFixed(pct >= 100 ? 0 : 1)}%`);

const capStatus = (limit, expense) => {
  if (expense > limit) return "over";
  const pct = usedPct(limit, expense);
  return pct != null && pct >= NEAR_LIMIT_PCT ? "near" : "within";
};

const STATUS = {
  over: { label: "Over limit", pill: "bg-red-50 text-red-700 border-red-200", bar: "bg-red-500", color: "#b91c1c" },
  near: { label: "Near limit", pill: "bg-amber-50 text-amber-700 border-amber-200", bar: "bg-amber-500", color: "#b45309" },
  within: { label: "Within limit", pill: "bg-green-50 text-green-700 border-green-200", bar: "bg-green-500", color: "#15803d" },
};

// Highest share of the limit used first, so the problems sit at the top
const byUsage = (a, b) => (usedPct(b.limit, b.expense) ?? 0) - (usedPct(a.limit, a.expense) ?? 0);

// Puts each limit and expense under its store and category:
// { [locCode]: { [category]: { wholeLimit, subLimits: {sub: n}, expense, subExpense: {sub: n} } } }
const groupByStore = (limits, expenses) => {
  const defs = new Map(LIMIT_CATEGORIES.map((c) => [c.value, c]));
  const byStore = {};
  const slot = (lc, cat) => {
    byStore[lc] ??= {};
    byStore[lc][cat] ??= { wholeLimit: null, subLimits: {}, expense: 0, subExpense: {} };
    return byStore[lc][cat];
  };
  // A sub-category spelled the way the category list spells it
  const subName = (def, sub) => def.subs?.find((s) => sameText(s, sub)) || null;

  limits.forEach((l) => {
    const def = defs.get(l.category);
    if (!def) return;
    const s = slot(l.locCode, l.category);
    // "All" (or no sub-category) is a limit on the whole category
    if (!l.subCategory || sameText(l.subCategory, "all")) s.wholeLimit = l.limit;
    else s.subLimits[subName(def, l.subCategory) || l.subCategory] = l.limit;
  });

  expenses.forEach((e) => {
    const def = defs.get(e.category);
    if (!def) return;
    const s = slot(e.locCode, e.category);
    s.expense += e.amount;
    if (def.subs?.length) {
      const name = subName(def, e.subCategory) || OTHER_SUB;
      s.subExpense[name] = (s.subExpense[name] || 0) + e.amount;
    }
  });
  return byStore;
};

// A store's limit for a category and the spending that counts against it:
// - an "All" limit covers everything spent in the category;
// - with only sub-category limits, the limit is those added up and only the
//   spending in those sub-categories counts; the rest has no limit.
// limit is null when the category has no limit at all.
const storeCategoryCap = (s) => {
  if (s.wholeLimit != null) {
    return { limit: s.wholeLimit, cappedExpense: s.expense, uncappedExpense: 0, onlySubLimits: false };
  }
  const limitedSubs = Object.keys(s.subLimits);
  if (!limitedSubs.length) {
    return { limit: null, cappedExpense: 0, uncappedExpense: s.expense, onlySubLimits: false };
  }
  const cappedExpense = limitedSubs.reduce((t, name) => t + (s.subExpense[name] || 0), 0);
  return {
    limit: limitedSubs.reduce((t, name) => t + s.subLimits[name], 0),
    cappedExpense,
    uncappedExpense: s.expense - cappedExpense,
    onlySubLimits: true,
  };
};

// Sub-category rows for one store's category. `which` picks the ones
// with a limit ("limited"), without one ("unlimited"), or "all".
const subRowsFor = (def, s, which = "all") => {
  if (!s || !def.subs?.length) return [];
  const names = [...new Set([...def.subs, ...Object.keys(s.subLimits), ...Object.keys(s.subExpense)])];
  return names
    .filter((name) => which === "all" || (which === "limited") === (s.subLimits[name] != null))
    .map((name) => {
      const limit = s.subLimits[name] ?? null;
      const expense = s.subExpense[name] || 0;
      return {
        name,
        limit,
        expense,
        balance: limit == null ? null : limit - expense,
        status: limit == null ? null : capStatus(limit, expense),
      };
    })
    .filter((r) => r.limit != null || r.expense > 0)
    .sort((a, b) => (a.name === OTHER_SUB) - (b.name === OTHER_SUB));
};

// Splits spending into categories with a limit and categories without one.
// With several stores in view a category can be in both: limited in some
// stores, not in others. Each store only counts against its own limit.
const buildReport = (byStore, locCodes, single) => {
  const capped = [];
  const uncapped = [];
  LIMIT_CATEGORIES.forEach((def) => {
    const cappedStores = [];
    const uncappedStores = [];
    locCodes.forEach((lc) => {
      const s = byStore[lc]?.[def.value];
      if (!s) return;
      const { limit, cappedExpense, uncappedExpense } = storeCategoryCap(s);
      const base = { locCode: lc, name: storeName(lc) };
      if (limit != null) {
        cappedStores.push({
          ...base,
          limit,
          expense: cappedExpense,
          balance: limit - cappedExpense,
          status: capStatus(limit, cappedExpense),
        });
      }
      if (uncappedExpense > 0) uncappedStores.push({ ...base, expense: uncappedExpense });
    });

    // One store in view: show its sub-categories under the category
    const one = single ? byStore[locCodes[0]]?.[def.value] : null;
    const cap = one ? storeCategoryCap(one) : null;

    if (cappedStores.length) {
      const limit = sum(cappedStores, "limit");
      const expense = sum(cappedStores, "expense");
      capped.push({
        key: def.value,
        label: def.label,
        limit,
        expense,
        balance: limit - expense,
        status: capStatus(limit, expense),
        storesOver: cappedStores.filter((r) => r.status === "over").length,
        stores: cappedStores.sort(byUsage),
        subRows: one ? subRowsFor(def, one, cap.onlySubLimits ? "limited" : "all") : [],
      });
    }
    if (uncappedStores.length) {
      uncapped.push({
        key: def.value,
        label: def.label,
        expense: sum(uncappedStores, "expense"),
        stores: uncappedStores.sort((a, b) => b.expense - a.expense),
        subRows: one ? subRowsFor(def, one, cap.onlySubLimits ? "unlimited" : "all") : [],
      });
    }
  });
  capped.sort(byUsage);
  uncapped.sort((a, b) => b.expense - a.expense);
  return { capped, uncapped };
};

const selectClass =
  "w-full h-[38px] appearance-none bg-white border border-gray-300 rounded-lg pl-3 pr-8 text-xs font-medium text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 transition-all shadow-sm cursor-pointer";
const purpleButtonClass =
  "h-[38px] px-5 bg-[#a855f7] hover:bg-[#9333ea] text-white text-xs font-semibold rounded-lg shadow-sm transition-all active:scale-95 disabled:opacity-60 cursor-pointer inline-flex items-center justify-center whitespace-nowrap";

const UsedBar = ({ limit, expense, status }) => {
  const pct = usedPct(limit, expense);
  if (pct == null) return <span className="text-gray-400">—</span>;
  return (
    <div className="flex items-center gap-2 justify-end">
      <div className="w-20 h-1.5 rounded-full bg-gray-100 overflow-hidden">
        <div className={`h-full rounded-full ${STATUS[status].bar}`} style={{ width: `${Math.min(pct, 100)}%` }} />
      </div>
      <span className="w-12 text-right tabular-nums">{fmtPct(pct)}</span>
    </div>
  );
};

const StatusPill = ({ status }) =>
  status ? (
    <span className={`inline-block px-2 py-0.5 rounded-full border text-[11px] font-semibold whitespace-nowrap ${STATUS[status].pill}`}>
      {STATUS[status].label}
    </span>
  ) : (
    <span className="text-[11px] text-gray-400">No limit</span>
  );

const Balance = ({ value }) =>
  value == null ? (
    <span className="text-gray-400">—</span>
  ) : (
    <span className={value < 0 ? "text-red-600 font-semibold" : "text-gray-800"}>{fmtSigned(value)}</span>
  );

export default function ExpenseCapReport() {
  const isSidebarOpen = useSidebar();
  const user = JSON.parse(localStorage.getItem("rootfinuser")) || {};
  const isClusterManager = (user.role || "").toLowerCase() === "cluster_manager";
  const clusterLocCodes = (user.allowedLocCodes || []).map(String);

  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [monthIndex, setMonthIndex] = useState(now.getMonth());
  // Store filter: "all" | "direct" | "franchise" | "departments" | "multiple" | a locCode
  const [storeFilter, setStoreFilter] = useState("all");
  const [multiStores, setMultiStores] = useState([]);
  const [reloadKey, setReloadKey] = useState(0);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [expanded, setExpanded] = useState({});
  const [exporting, setExporting] = useState("");

  const month = `${year}-${String(monthIndex + 1).padStart(2, "0")}`;
  const periodLabel = `${MONTH_NAMES[monthIndex]} ${year}`;
  const years = Array.from({ length: now.getFullYear() - FIRST_YEAR + 1 }, (_, i) => now.getFullYear() - i);

  const byName = (a, b) => a.locName.localeCompare(b.locName);
  const storeOptions = (isClusterManager
    ? ledgerStores.filter((s) => clusterLocCodes.includes(s.locCode))
    : ledgerStores.filter((s) => !DEPT_LOC_CODES.includes(s.locCode))
  ).sort(byName);
  const deptOptions = isClusterManager ? [] : ledgerStores.filter((s) => DEPT_LOC_CODES.includes(s.locCode)).sort(byName);
  const allLabel = isClusterManager ? "All My Stores" : "All (Stores & Departments)";

  // The stores the filter covers (null = all in view); one store = the single-store view
  const pickedCodes = resolveStoreFilter(storeFilter, [...storeOptions, ...deptOptions], multiStores);
  const store = pickedCodes && pickedCodes.length === 1 ? pickedCodes[0] : "";

  // Stores to ask the server for; "" = all of them
  const locCodesParam = pickedCodes ? pickedCodes.join(",") : (isClusterManager ? clusterLocCodes.join(",") : "");
  // Cluster manager with no stores, or Multiple Stores with none ticked: nothing to show
  const noStoresAssigned = (isClusterManager && clusterLocCodes.length === 0) || (pickedCodes && pickedCodes.length === 0);

  useEffect(() => {
    if (noStoresAssigned) {
      setData({ limits: [], expenses: [] });
      return undefined;
    }
    const controller = new AbortController();
    setLoading(true);
    setError("");
    setExpanded({});
    const params = new URLSearchParams({ month });
    if (locCodesParam) params.set("locCodes", locCodesParam);

    fetch(`${API}/api/reports/expense-cap?${params}`, { signal: controller.signal })
      .then(async (res) => {
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.success) throw new Error(json.message || "Could not load the report.");
        setData(json);
      })
      .catch((err) => {
        if (err.name === "AbortError") return;
        setData(null);
        setError(err.message || "Could not load the report.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [month, locCodesParam, noStoresAssigned, reloadKey]);

  const single = Boolean(store);

  const report = useMemo(() => {
    if (!data) return { capped: [], uncapped: [] };
    const locCodes = store
      ? [store]
      : [...new Set([...data.limits.map((l) => l.locCode), ...data.expenses.map((e) => e.locCode)])];
    return buildReport(groupByStore(data.limits, data.expenses), locCodes, single);
  }, [data, store, single]);

  const totals = useMemo(() => {
    const storeLimits = report.capped.flatMap((c) => c.stores);
    const limit = sum(report.capped, "limit");
    const expense = sum(report.capped, "expense");
    return {
      limit,
      expense,
      balance: limit - expense,
      uncappedExpense: sum(report.uncapped, "expense"),
      limitsSet: storeLimits.length,
      limitsOver: storeLimits.filter((r) => r.status === "over").length,
    };
  }, [report]);

  const hasRows = report.capped.length > 0 || report.uncapped.length > 0;
  const toggle = (key) => setExpanded((prev) => ({ ...prev, [key]: !prev[key] }));
  const selectedStoreLabel = store
    ? storeName(store)
    : storeFilter === "all" ? allLabel
      : storeFilter === "multiple" ? (pickedCodes || []).map(storeName).join(", ") || "No stores"
        : isGroupFilter(storeFilter) ? GROUP_FILTERS[storeFilter] : allLabel;

  // ---------- Export (Excel / PDF): every row, expanded ----------
  const buildExportHtml = () => {
    const esc = (v) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const money = (n) => (n == null ? "—" : esc(fmtSigned(n)));
    const statusCell = (status) =>
      status ? `<span style="color:${STATUS[status].color};font-weight:700">${STATUS[status].label}</span>` : "No limit";
    const row = (cells, style = "") =>
      `<tr${style ? ` style="${style}"` : ""}>${cells.map((c, i) => `<td${i ? ' class="num"' : ""}>${c}</td>`).join("")}</tr>`;

    const cappedRows = report.capped
      .map((c) => {
        const note = !single && c.storesOver ? ` (${c.storesOver} store${c.storesOver > 1 ? "s" : ""} over)` : "";
        const children = single
          ? c.subRows.map((s) =>
              row([`&nbsp;&nbsp;&nbsp;&nbsp;${esc(s.name)}`, money(s.limit), money(s.expense), money(s.balance),
                s.limit == null ? "—" : fmtPct(usedPct(s.limit, s.expense)), statusCell(s.status)])
            )
          : c.stores.map((s) =>
              row([`&nbsp;&nbsp;&nbsp;&nbsp;${esc(s.name)}`, money(s.limit), money(s.expense), money(s.balance),
                fmtPct(usedPct(s.limit, s.expense)), statusCell(s.status)])
            );
        return [
          row([`<b>${esc(c.label)}</b>`, money(c.limit), money(c.expense), money(c.balance),
            fmtPct(usedPct(c.limit, c.expense)), statusCell(c.status) + esc(note)], "background:#f8fafc;font-weight:600"),
          ...children,
        ].join("");
      })
      .join("");

    const uncappedRows = report.uncapped
      .map((c) => {
        const children = single
          ? c.subRows.map((s) => row([`&nbsp;&nbsp;&nbsp;&nbsp;${esc(s.name)}`, money(s.expense)]))
          : c.stores.map((s) => row([`&nbsp;&nbsp;&nbsp;&nbsp;${esc(s.name)}`, money(s.expense)]));
        return [row([`<b>${esc(c.label)}</b>`, money(c.expense)], "background:#f8fafc;font-weight:600"), ...children].join("");
      })
      .join("");

    return `<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>Expense Cap Report</title>
<style>
  @page { size: portrait; margin: 10mm; }
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; font-size: 11px; color: #1e293b; margin: 15px; }
  h1 { font-size: 18px; margin: 0 0 4px; text-transform: uppercase; }
  h2 { font-size: 13px; margin: 18px 0 6px; }
  p { margin: 0 0 10px; color: #64748b; }
  table { width: 100%; border-collapse: collapse; }
  th { background: #f1f5f9; text-align: left; padding: 6px 8px; border: 1px solid #cbd5e1; font-size: 10px; }
  td { padding: 5px 8px; border: 1px solid #e2e8f0; }
  td.num, th.num { text-align: right; }
  tfoot td { background: #1e293b; color: #fff; font-weight: 700; }
</style></head>
<body>
  <h1>Expense Cap Report</h1>
  <p>Month: ${esc(periodLabel)} | Store: ${esc(selectedStoreLabel)} | Limits set: ${totals.limitsSet} | Over limit: ${totals.limitsOver}</p>
  <h2>Categories with a limit</h2>
  <table>
    <thead><tr><th>Category</th><th class="num">Expense Limit</th><th class="num">Expense</th><th class="num">Balance</th><th class="num">Used</th><th class="num">Status</th></tr></thead>
    <tbody>${cappedRows || '<tr><td colspan="6">No limits set for this selection.</td></tr>'}</tbody>
    <tfoot>${row(["Total", money(totals.limit), money(totals.expense), money(totals.balance), fmtPct(usedPct(totals.limit, totals.expense)), ""])}</tfoot>
  </table>
  ${report.uncapped.length ? `
  <h2>Spending in categories without a limit</h2>
  <table>
    <thead><tr><th>Category</th><th class="num">Expense</th></tr></thead>
    <tbody>${uncappedRows}</tbody>
    <tfoot>${row(["Total", money(totals.uncappedExpense)])}</tfoot>
  </table>` : ""}
</body></html>`;
  };

  const handleExportExcel = () => {
    setExporting("excel");
    try {
      const blob = new Blob([buildExportHtml()], { type: "application/vnd.ms-excel;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Expense_Cap_Report_${month}${store ? `_${store}` : storeFilter !== "all" ? `_${storeFilter}` : ""}.xls`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Excel export error:", err);
    } finally {
      setExporting("");
    }
  };

  // Prints from a hidden frame so the browser's "Save as PDF" can be used
  const handleExportPdf = () => {
    setExporting("pdf");
    try {
      document.getElementById("expense-cap-print-frame")?.remove();
      const iframe = document.createElement("iframe");
      iframe.id = "expense-cap-print-frame";
      Object.assign(iframe.style, { position: "fixed", right: "0", bottom: "0", width: "0", height: "0", border: "0" });
      document.body.appendChild(iframe);
      const doc = iframe.contentWindow?.document;
      if (!doc) {
        setExporting("");
        return;
      }
      doc.open();
      doc.write(buildExportHtml());
      doc.close();
      setTimeout(() => {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
        setExporting("");
        setTimeout(() => iframe.remove(), 2000);
      }, 400);
    } catch (err) {
      console.error("PDF export error:", err);
      setExporting("");
    }
  };

  // ---------- Table rows ----------
  const thClass = "px-4 py-3 text-[11px] font-bold text-gray-500 uppercase tracking-wider";

  const renderCappedCategory = (c) => {
    const canExpand = !single && c.stores.length > 0;
    const isOpen = canExpand && expanded[c.key];
    return (
      <React.Fragment key={c.key}>
        <tr
          className={`border-b border-gray-100 text-xs ${canExpand ? "cursor-pointer hover:bg-slate-50" : ""}`}
          onClick={canExpand ? () => toggle(c.key) : undefined}
        >
          <td className="px-4 py-3">
            <div className="flex items-center gap-2">
              {canExpand ? (
                isOpen ? <ChevronDown size={14} className="text-gray-400 shrink-0" /> : <ChevronRight size={14} className="text-gray-400 shrink-0" />
              ) : null}
              <div>
                <div className="font-semibold text-gray-900">{c.label}</div>
                {!single && (
                  <div className="text-[11px] text-gray-400">
                    {c.stores.length} store{c.stores.length > 1 ? "s" : ""} with a limit
                  </div>
                )}
              </div>
            </div>
          </td>
          <td className="px-4 py-3 text-right tabular-nums text-gray-800">{fmt(c.limit)}</td>
          <td className="px-4 py-3 text-right tabular-nums font-semibold text-gray-900">{fmt(c.expense)}</td>
          <td className="px-4 py-3 text-right tabular-nums"><Balance value={c.balance} /></td>
          <td className="px-4 py-3 text-gray-600"><UsedBar limit={c.limit} expense={c.expense} status={c.status} /></td>
          <td className="px-4 py-3 text-right">
            <StatusPill status={c.status} />
            {!single && c.storesOver > 0 && c.status !== "over" && (
              <div className="text-[11px] text-red-600 font-semibold mt-1">
                {c.storesOver} store{c.storesOver > 1 ? "s" : ""} over
              </div>
            )}
            {!single && c.storesOver > 0 && c.status === "over" && (
              <div className="text-[11px] text-red-600 mt-1">
                {c.storesOver} of {c.stores.length} store{c.stores.length > 1 ? "s" : ""}
              </div>
            )}
          </td>
        </tr>

        {isOpen &&
          c.stores.map((s) => (
            <tr key={`${c.key}-${s.locCode}`} className="bg-slate-50/60 border-b border-slate-100 text-xs">
              <td className="px-4 py-2.5 pl-12 text-gray-700">{s.name}</td>
              <td className="px-4 py-2.5 text-right tabular-nums text-gray-700">{fmt(s.limit)}</td>
              <td className="px-4 py-2.5 text-right tabular-nums text-gray-800">{fmt(s.expense)}</td>
              <td className="px-4 py-2.5 text-right tabular-nums"><Balance value={s.balance} /></td>
              <td className="px-4 py-2.5 text-gray-600"><UsedBar limit={s.limit} expense={s.expense} status={s.status} /></td>
              <td className="px-4 py-2.5 text-right"><StatusPill status={s.status} /></td>
            </tr>
          ))}

        {single &&
          c.subRows.map((s) => (
            <tr key={`${c.key}-sub-${s.name}`} className="bg-slate-50/60 border-b border-slate-100 text-xs">
              <td className="px-4 py-2.5 pl-10 text-gray-600 italic">{s.name}</td>
              <td className="px-4 py-2.5 text-right tabular-nums text-gray-600">
                {s.limit == null ? <span className="text-gray-400">—</span> : fmt(s.limit)}
              </td>
              <td className="px-4 py-2.5 text-right tabular-nums text-gray-700">{fmt(s.expense)}</td>
              <td className="px-4 py-2.5 text-right tabular-nums"><Balance value={s.balance} /></td>
              <td className="px-4 py-2.5 text-gray-600">
                {s.limit == null ? <div className="text-right text-gray-400">—</div> : <UsedBar limit={s.limit} expense={s.expense} status={s.status} />}
              </td>
              <td className="px-4 py-2.5 text-right"><StatusPill status={s.status} /></td>
            </tr>
          ))}
      </React.Fragment>
    );
  };

  const renderUncappedCategory = (c) => {
    const key = `none-${c.key}`;
    const canExpand = !single && c.stores.length > 0;
    const isOpen = canExpand && expanded[key];
    return (
      <React.Fragment key={key}>
        <tr
          className={`border-b border-gray-100 text-xs ${canExpand ? "cursor-pointer hover:bg-slate-50" : ""}`}
          onClick={canExpand ? () => toggle(key) : undefined}
        >
          <td className="px-4 py-3">
            <div className="flex items-center gap-2">
              {canExpand ? (
                isOpen ? <ChevronDown size={14} className="text-gray-400 shrink-0" /> : <ChevronRight size={14} className="text-gray-400 shrink-0" />
              ) : null}
              <div>
                <div className="font-semibold text-gray-900">{c.label}</div>
                {!single && (
                  <div className="text-[11px] text-gray-400">
                    {c.stores.length} store{c.stores.length > 1 ? "s" : ""}
                  </div>
                )}
              </div>
            </div>
          </td>
          <td className="px-4 py-3 text-right tabular-nums font-semibold text-gray-900">{fmt(c.expense)}</td>
        </tr>
        {isOpen &&
          c.stores.map((s) => (
            <tr key={`${key}-${s.locCode}`} className="bg-slate-50/60 border-b border-slate-100 text-xs">
              <td className="px-4 py-2.5 pl-12 text-gray-700">{s.name}</td>
              <td className="px-4 py-2.5 text-right tabular-nums text-gray-800">{fmt(s.expense)}</td>
            </tr>
          ))}
        {single &&
          c.subRows.map((s) => (
            <tr key={`${key}-sub-${s.name}`} className="bg-slate-50/60 border-b border-slate-100 text-xs">
              <td className="px-4 py-2.5 pl-10 text-gray-600 italic">{s.name}</td>
              <td className="px-4 py-2.5 text-right tabular-nums text-gray-700">{fmt(s.expense)}</td>
            </tr>
          ))}
      </React.Fragment>
    );
  };

  const balanceIsNegative = totals.balance < 0;

  return (
    <>
      <Helmet>
        <title>Expense Cap Report | RootFin</title>
      </Helmet>
      <Headers />

      <div className={`transition-all duration-300 p-3 sm:p-6 bg-[#fbfcfd] min-h-screen ${isSidebarOpen ? "lg:ml-64 ml-0" : "ml-0"}`}>
        {/* Title */}
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-slate-800 uppercase tracking-wide m-0 mb-1">Expense Cap Report</h1>
          <p className="text-sm text-slate-500 m-0">Monthly expense limit against actual expense, by category</p>
        </div>

        {/* Filters */}
        <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm p-4 mb-6">
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-[140px]">
              <label className="block text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-1">Month</label>
              <div className="relative">
                <select value={monthIndex} onChange={(e) => setMonthIndex(Number(e.target.value))} className={selectClass}>
                  {MONTH_NAMES.map((name, i) => (
                    <option key={name} value={i}>{name}</option>
                  ))}
                </select>
                <ChevronDown size={14} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-500" />
              </div>
            </div>

            <div className="min-w-[110px]">
              <label className="block text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-1">Year</label>
              <div className="relative">
                <select value={year} onChange={(e) => setYear(Number(e.target.value))} className={selectClass}>
                  {years.map((y) => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>
                <ChevronDown size={14} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-500" />
              </div>
            </div>

            <div className="flex-1 min-w-[220px] max-w-[360px]">
              <label className="block text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-1">Store / Department</label>
              <div>
                <div className="flex flex-wrap gap-2 [&>div]:flex-1">
                  <StoreGroupFilter
                    value={storeFilter}
                    onChange={setStoreFilter}
                    locations={[...storeOptions, ...deptOptions]}
                    multiStores={multiStores}
                    onMultiChange={setMultiStores}
                    allLabel={allLabel}
                    label={null}
                    boxClassName="relative"
                    selectClassName={selectClass}
                    chevronClassName="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-500"
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={() => setReloadKey((k) => k + 1)}
                disabled={loading}
                className={purpleButtonClass}
                title="Load the latest figures"
              >
                <RefreshCw size={14} className={`mr-1.5 ${loading ? "animate-spin" : ""}`} />
                <span>Refresh</span>
              </button>
              {hasRows && !loading && (
                <>
                  <button type="button" onClick={handleExportExcel} disabled={!!exporting} className={purpleButtonClass}>
                    {exporting === "excel" ? "Exporting..." : "Excel"}
                  </button>
                  <button type="button" onClick={handleExportPdf} disabled={!!exporting} className={purpleButtonClass}>
                    {exporting === "pdf" ? "Generating..." : "PDF"}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        {error && (
          <div className="mb-6 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">{error}</div>
        )}

        {loading ? (
          <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm p-12 text-center text-sm text-gray-500">
            <RefreshCw size={18} className="animate-spin inline-block mr-2 align-[-3px]" />
            Loading {periodLabel}…
          </div>
        ) : !error && !hasRows ? (
          <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm p-12 text-center">
            <p className="text-sm font-semibold text-gray-700 mb-1">
              {noStoresAssigned ? "No stores are assigned to you." : `No expense limits or expenses for ${periodLabel}.`}
            </p>
            {!noStoresAssigned && (
              <p className="text-xs text-gray-500">Limits are set from Expenses → Set Expense Limit.</p>
            )}
          </div>
        ) : hasRows ? (
          <>
            {/* Summary */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
              <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm">
                <div className="flex justify-between items-start mb-2">
                  <p className="text-[15px] font-bold text-gray-800">Expense Limit</p>
                  <div className="w-10 h-10 rounded-lg bg-purple-100 text-purple-600 flex items-center justify-center shrink-0">
                    <Gauge size={20} />
                  </div>
                </div>
                <h3 className="text-[28px] leading-none font-bold text-gray-900 mb-3">{fmt(totals.limit)}</h3>
                <p className="text-[13px] text-gray-500 border-t border-gray-100 pt-3">
                  {report.capped.length} categor{report.capped.length === 1 ? "y" : "ies"} with a limit
                </p>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm">
                <div className="flex justify-between items-start mb-2">
                  <p className="text-[15px] font-bold text-gray-800">Expense</p>
                  <div className="w-10 h-10 rounded-lg bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                    <TrendingDown size={20} />
                  </div>
                </div>
                <h3 className="text-[28px] leading-none font-bold text-gray-900 mb-3">{fmt(totals.expense)}</h3>
                <p className="text-[13px] text-gray-500 border-t border-gray-100 pt-3">
                  {fmtPct(usedPct(totals.limit, totals.expense))} of the limit used
                </p>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm">
                <div className="flex justify-between items-start mb-2">
                  <p className="text-[15px] font-bold text-gray-800">Balance</p>
                  <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${balanceIsNegative ? "bg-red-100 text-red-600" : "bg-green-100 text-green-600"}`}>
                    <Wallet size={20} />
                  </div>
                </div>
                <h3 className={`text-[28px] leading-none font-bold mb-3 ${balanceIsNegative ? "text-red-600" : "text-gray-900"}`}>
                  {fmtSigned(totals.balance)}
                </h3>
                <p className="text-[13px] text-gray-500 border-t border-gray-100 pt-3">
                  {balanceIsNegative ? "Spent beyond the limit" : "Left to spend this month"}
                </p>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm">
                <div className="flex justify-between items-start mb-2">
                  <p className="text-[15px] font-bold text-gray-800">Over Limit</p>
                  <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${totals.limitsOver ? "bg-red-100 text-red-600" : "bg-gray-100 text-gray-500"}`}>
                    <TriangleAlert size={20} />
                  </div>
                </div>
                <h3 className={`text-[28px] leading-none font-bold mb-3 ${totals.limitsOver ? "text-red-600" : "text-gray-900"}`}>
                  {totals.limitsOver}
                </h3>
                <p className="text-[13px] text-gray-500 border-t border-gray-100 pt-3">
                  of {totals.limitsSet} {single ? "categor" + (totals.limitsSet === 1 ? "y" : "ies") : "store limit" + (totals.limitsSet === 1 ? "" : "s")} exceeded
                </p>
              </div>
            </div>

            {/* Categories with a limit */}
            <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm overflow-hidden mb-6">
              <div className="px-4 py-3 border-b border-gray-100 flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-sm font-bold text-gray-800 m-0">Categories with a limit</h2>
                <span className="text-xs text-gray-500">
                  {periodLabel} · {selectedStoreLabel}
                  {!single && " · click a category to see each store"}
                </span>
              </div>
              {report.capped.length === 0 ? (
                <p className="px-4 py-8 text-center text-sm text-gray-500">
                  No limits set for this selection. Limits are set from Expenses → Set Expense Limit.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[760px] border-collapse">
                    <thead className="bg-gray-50 border-b border-gray-200">
                      <tr>
                        <th className={`${thClass} text-left`}>Category</th>
                        <th className={`${thClass} text-right`}>Expense Limit</th>
                        <th className={`${thClass} text-right`}>Expense</th>
                        <th className={`${thClass} text-right`}>Balance</th>
                        <th className={`${thClass} text-right`}>Used</th>
                        <th className={`${thClass} text-right`}>Status</th>
                      </tr>
                    </thead>
                    <tbody>{report.capped.map(renderCappedCategory)}</tbody>
                    <tfoot>
                      <tr className="bg-[#1e293b] text-white text-xs font-bold">
                        <td className="px-4 py-3">Total</td>
                        <td className="px-4 py-3 text-right tabular-nums">{fmt(totals.limit)}</td>
                        <td className="px-4 py-3 text-right tabular-nums">{fmt(totals.expense)}</td>
                        <td className={`px-4 py-3 text-right tabular-nums ${balanceIsNegative ? "text-red-300" : ""}`}>{fmtSigned(totals.balance)}</td>
                        <td className="px-4 py-3 text-right tabular-nums">{fmtPct(usedPct(totals.limit, totals.expense))}</td>
                        <td className="px-4 py-3" />
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </div>

            {/* Spending with no limit to compare against */}
            {report.uncapped.length > 0 && (
              <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm overflow-hidden mb-6">
                <div className="px-4 py-3 border-b border-gray-100 flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="text-sm font-bold text-gray-800 m-0">Spending in categories without a limit</h2>
                  <span className="text-xs text-gray-500">Not counted in the totals above</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[420px] border-collapse">
                    <thead className="bg-gray-50 border-b border-gray-200">
                      <tr>
                        <th className={`${thClass} text-left`}>Category</th>
                        <th className={`${thClass} text-right`}>Expense</th>
                      </tr>
                    </thead>
                    <tbody>{report.uncapped.map(renderUncappedCategory)}</tbody>
                    <tfoot>
                      <tr className="bg-[#1e293b] text-white text-xs font-bold">
                        <td className="px-4 py-3">Total</td>
                        <td className="px-4 py-3 text-right tabular-nums">{fmt(totals.uncappedExpense)}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            )}

            <p className="text-[11px] text-gray-400 leading-relaxed">
              {`Limits repeat every month. Expense counts store expenses and Direct / Indirect expenses booked to the
              same store under a matching category (for example, "Repairs and Maintenance" counts toward Repairs &
              Maintenance). An "All" limit covers the whole category; when a category only has sub-category limits,
              only spending in those sub-categories counts against them. Near limit = ${NEAR_LIMIT_PCT}% or more used.`.replace(/\s+/g, " ")}
            </p>
          </>
        ) : null}
      </div>
    </>
  );
}
