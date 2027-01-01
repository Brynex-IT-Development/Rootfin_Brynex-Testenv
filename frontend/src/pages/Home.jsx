import React, { useState, useEffect, useRef } from 'react';
import Header from '../components/Header';
import ChristmasTheme from '../components/ChristmasTheme';
import StoreGroupFilter from '../components/StoreGroupFilter';
import { ALL_WITH_DEPARTMENTS_LABEL, DEPT_CODES, GROUP_FILTERS, resolveStoreFilter } from '../data/storeGroups.js';
import { CalendarIcon, RefreshCw, HandCoins, Banknote, Receipt, Link2, FileText } from 'lucide-react';
import { BarChart, Bar, Cell, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import baseUrl from '../api/api.js';
import { isExpenseCategory as isExpenseCategoryTransaction } from '../../../shared/financialCategories.mjs';
import { fetchOpeningBalances, openingDateFor } from '../utils/openingBalance.js';
import { groupOpeningByBank, bankStoresText, BANKS_WITHOUT_LOGIN } from '../utils/storeBanks.js';
import { countSharedBalanceOnce } from '../utils/bankOpening.js';

const STORE_LIST = [
  { locName: "Dappr Squad", locCode: "555" },
  { locName: "Suitor Guy Edappal", locCode: "707" },
  { locName: "Suitor Guy Edappally", locCode: "702" },
  { locName: "Suitor Guy Kalpetta", locCode: "717" },
  { locName: "Suitor Guy Kannur", locCode: "716" },
  { locName: "Suitor Guy Kottakkal", locCode: "711" },
  { locName: "Suitor Guy Kottayam", locCode: "701" },
  { locName: "Suitor Guy Manjeri", locCode: "710" },
  { locName: "Suitor Guy MG Road", locCode: "718" },
  { locName: "Suitor Guy Palakkad", locCode: "705" },
  { locName: "Suitor Guy Perinthalmanna", locCode: "709" },
  { locName: "Suitor Guy Perumbavoor", locCode: "703" },
  { locName: "Suitor Guy Thrissur", locCode: "704" },
  { locName: "Suitor Guy Vatakara", locCode: "708" },
  { locName: "Suitor Guy Chavakkad", locCode: "706" },
  { locName: "Suitor Guy Kozhikode", locCode: "712" },
  { locName: "HEAD OFFICE01", locCode: "759" },
  { locName: "Office", locCode: "102" },
  { locName: "Production", locCode: "101" },
  { locName: "Suitor Guy Trivandrum", locCode: "700" },
  { locName: "Warehouse", locCode: "858" },
  { locName: "WAREHOUSE", locCode: "103" },
  { locName: "Zorucci Edappal", locCode: "100" },
  { locName: "Zorucci Edappally", locCode: "144" },
  { locName: "Zorucci Kottakkal", locCode: "122" },
  { locName: "Zorucci Perinthalmanna", locCode: "133" },
];


// TWS gives one cash/razorpay/bank/UPI split for the whole RentOut payment,
// which covers both the security deposit and the balance payable. Share each
// part across the modes in the ratio the customer paid (as the Income & Expense
// report does), so each part keeps its own total and no mode is counted twice.
const PAYMENT_MODES = ["cash", "rbl", "bank", "upi"];
const round2 = (n) => Math.round(n * 100) / 100;
const splitAmountByModes = (amount, paid) => {
  const paidTotal = PAYMENT_MODES.reduce((s, m) => s + (paid[m] || 0), 0);
  if (!amount || paidTotal <= 0) return { cash: amount || 0, rbl: 0, bank: 0, upi: 0 };
  const split = {};
  PAYMENT_MODES.forEach(m => { split[m] = round2(amount * (paid[m] || 0) / paidTotal); });
  // Put the rounding leftover on the largest mode so the parts add up to amount exactly
  const largest = PAYMENT_MODES.reduce((a, b) => (Math.abs(split[b]) > Math.abs(split[a]) ? b : a));
  split[largest] = round2(split[largest] + amount - PAYMENT_MODES.reduce((s, m) => s + split[m], 0));
  return split;
};
const addModes = (totals, parts) => { PAYMENT_MODES.forEach(m => { totals[m] += parts[m]; }); };

// ── SKELETON PLACEHOLDERS (Facebook / Progressive style) ──────────────────────
const CardSkeleton = () => (
  <div className="bg-white p-5 px-6 rounded-2xl border border-gray-100 shadow-sm flex flex-col animate-pulse">
    <div className="flex justify-between items-center mb-2">
      <div className="h-4 bg-gray-200 rounded w-28"></div>
      <div className="w-[34px] h-[34px] rounded-[10px] bg-gray-100"></div>
    </div>
    <div className="h-8 bg-gray-200 rounded w-44 mt-1 mb-5"></div>
    <div className="w-full border-t border-gray-100"></div>
    <div className="pt-4 space-y-3">
      <div className="flex justify-between items-center">
        <div className="h-3 bg-gray-100 rounded w-16"></div>
        <div className="h-3 bg-gray-200 rounded w-20"></div>
      </div>
      <div className="flex justify-between items-center">
        <div className="h-3 bg-gray-100 rounded w-20"></div>
        <div className="h-3 bg-gray-200 rounded w-20"></div>
      </div>
      <div className="flex justify-between items-center">
        <div className="h-3 bg-gray-100 rounded w-12"></div>
        <div className="h-3 bg-gray-200 rounded w-20"></div>
      </div>
    </div>
  </div>
);

const ChartSkeleton = () => (
  <div className="h-full w-full flex items-end justify-between px-4 pb-8 pt-12 gap-2 sm:gap-3 animate-pulse">
    {[40, 65, 30, 85, 45, 90, 25, 70, 55, 35, 80, 60, 45, 95, 30, 75, 50, 65, 40, 80].map((h, i) => (
      <div key={i} className="flex-1 flex flex-col items-center gap-2">
        <div className="w-full bg-gray-100 rounded-t-md" style={{ height: `${h}%` }}></div>
        <div className="h-2 w-4 sm:w-6 bg-gray-200 rounded"></div>
      </div>
    ))}
  </div>
);

const DaybookStatusSkeleton = () => (
  <div className="space-y-3 animate-pulse">
    {[1, 2, 3, 4].map(i => (
      <div key={i} className="flex justify-between items-center py-2.5 px-3 rounded-xl bg-gray-50">
        <div className="flex items-center gap-3">
          <div className="w-5 h-5 rounded bg-gray-200"></div>
          <div className="h-4 bg-gray-200 rounded w-28"></div>
        </div>
        <div className="h-5 bg-gray-200 rounded w-16"></div>
      </div>
    ))}
  </div>
);

const QuickOverviewSkeleton = () => (
  <div className="flex flex-col justify-between h-full space-y-4 animate-pulse">
    {[1, 2, 3].map(i => (
      <div key={i} className="flex justify-between items-center pb-4 border-b border-gray-100 last:border-0">
        <div className="space-y-2">
          <div className="h-7 bg-gray-200 rounded w-12"></div>
          <div className="h-3 bg-gray-100 rounded w-24"></div>
        </div>
        <div className="h-6 bg-gray-200 rounded w-20"></div>
      </div>
    ))}
  </div>
);

const Dashboard = ({ isSidebarOpen }) => {
  const currentUser = JSON.parse(localStorage.getItem("rootfinuser") || "{}");
  const isAdmin = (currentUser?.power || "").toLowerCase() === "admin";
  const isClusterManager = (currentUser?.role || "").toLowerCase() === "cluster_manager";
  const clusterAllowedLocCodes = currentUser?.allowedLocCodes || [];
  const canSelectStore = isAdmin || isClusterManager || !currentUser?.locCode;
  // Same rule as the Income & Expense report, so the bank opening balance matches it
  const canSeeAdminExpenses = isAdmin
    || ["admin", "superadmin", "cluster_manager", "financial_head"].includes((currentUser?.role || "").toLowerCase());
  // Users placed at head office, office, production or a warehouse keep seeing
  // all stores rather than just their department
  const userLocIsDept = DEPT_CODES.has(String(currentUser?.locCode || ""));

  const [dateFrom, setDateFrom] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return d.toISOString().split('T')[0];
  });

  const [dateTo, setDateTo] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return d.toISOString().split('T')[0];
  });

  // "all" (stores + departments) | "stores" | "direct" | "franchise" | "departments" | "multiple" | a single locCode
  const [selectedStore, setSelectedStore] = useState("all");
  const [multiStores, setMultiStores] = useState([]);
  const [storeTotals, setStoreTotals] = useState({});

  const [overviewLoading, setOverviewLoading] = useState(true);
  const [financialLoading, setFinancialLoading] = useState(true);
  const [chartFilter, setChartFilter] = useState("Income");
  const [daybookFilter, setDaybookFilter] = useState("All");

  const [incTotals, setIncTotals] = useState({ cash: 0, bank: 0, rbl: 0, upi: 0 });
  const [retTotals, setRetTotals] = useState({ cash: 0, bank: 0, rbl: 0, upi: 0 });
  const [expTotals, setExpTotals] = useState({ cash: 0, bank: 0, rbl: 0, upi: 0 });
  const [netTotals, setNetTotals] = useState({ cash: 0, bank: 0, rbl: 0, upi: 0 });
  const [openingBalances, setOpeningBalances] = useState([]);
  const [storeBanks, setStoreBanks] = useState({});

  const [chartData, setChartData] = useState([]);
  const [pendingStores, setPendingStores] = useState([]);
  const [closedStores, setClosedStores] = useState([]);
  const [lateClosedStores, setLateClosedStores] = useState([]);
  const [mismatchStores, setMismatchStores] = useState([]);

  const abortControllerRef = useRef(null);

  const fmt = (val) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(val || 0);

  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-gray-900 text-white p-3 rounded-lg shadow-xl text-xs min-w-[150px]">
          <p className="font-bold mb-2 pb-2 border-b border-gray-700">{label}</p>
          {payload.map((entry, index) => (
            <div key={index} className="flex justify-between items-center py-1">
              <div className="flex items-center">
                <span className="w-2 h-2 rounded-full mr-2" style={{ backgroundColor: entry.color }} />
                <span className="text-gray-300 capitalize">{entry.name}</span>
              </div>
              <span className="font-bold">{fmt(entry.value)}</span>
            </div>
          ))}
        </div>
      );
    }
    return null;
  };

  useEffect(() => {
    if (!canSelectStore && currentUser?.locCode && !userLocIsDept) {
      setSelectedStore(currentUser.locCode);
    }
  }, []);

  useEffect(() => {
    fetchAllDashboardStreams();
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, [dateFrom, dateTo]);

  const fetchAllDashboardStreams = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    abortControllerRef.current = new AbortController();
    const signal = abortControllerRef.current.signal;

    setOverviewLoading(true);
    setFinancialLoading(true);

    const API_URL = baseUrl?.baseUrl?.replace(/\/$/, "") || "";
    const TWS_BASE = "https://rentalapi.rootments.live/api/GetBooking";
    const STORE_LOC_CODES = STORE_LIST.map(s => s.locCode).filter(lc => !DEPT_CODES.has(lc));
    // Stores plus head office, office, production and the warehouses, where
    // admins also record income and expenses
    const ALL_LOC_CODES = STORE_LIST.map(s => s.locCode);

    const safeFetch = async (url) => {
      try {
        const res = await fetch(url, { signal });
        if (!res.ok) return null;
        return await res.json();
      } catch (e) { return null; }
    };

    // ── ⚡ STREAM 1: Fast Overview (Daybook Status, Reorders, POs, Closures) ~80ms ────────
    (async () => {
      try {
        const [clsRes, usersRes] = await Promise.all([
          safeFetch(`${API_URL}/user/AdminColseView?date=${dateTo}&role=admin`),
          safeFetch(`${API_URL}/user/getAllUsers`),
        ]);

        if (signal.aborted) return;

        const banksByStore = {};
        (usersRes?.users || []).forEach((user) => {
          const locCode = String(user?.locCode ?? "").trim();
          const bankName = String(user?.bankName ?? "").trim();
          if (locCode && bankName && !banksByStore[locCode]) banksByStore[locCode] = bankName;
        });
        setStoreBanks({ ...BANKS_WITHOUT_LOGIN, ...banksByStore });

        let closedArr = [];
        let lateArr = [];
        // Same rule as the Close Report: system closing cash vs physical cash
        const mismatchDiffs = {};
        (clsRes?.data || []).forEach(c => {
          const diff = Number(c.cash || 0) - Number(c.Closecash || 0);
          if (diff !== 0) mismatchDiffs[c.locCode] = diff;
          const created = new Date(c.createdAt || c.date);
          const createdDateStr = `${created.getFullYear()}-${String(created.getMonth() + 1).padStart(2, '0')}-${String(created.getDate()).padStart(2, '0')}`;
          if (createdDateStr > dateTo) {
            lateArr.push(c.locCode);
          } else {
            closedArr.push(c.locCode);
          }
        });

        setClosedStores(STORE_LOC_CODES.filter(lc => closedArr.includes(lc)).map(lc => STORE_LIST.find(s => s.locCode === lc)).filter(Boolean));
        setLateClosedStores(STORE_LOC_CODES.filter(lc => lateArr.includes(lc)).map(lc => STORE_LIST.find(s => s.locCode === lc)).filter(Boolean));
        setMismatchStores(STORE_LOC_CODES.filter(lc => lc in mismatchDiffs).map(lc => {
          const store = STORE_LIST.find(s => s.locCode === lc);
          return store ? { ...store, diff: mismatchDiffs[lc] } : null;
        }).filter(Boolean));
        setPendingStores(STORE_LOC_CODES.filter(lc => !closedArr.includes(lc) && !lateArr.includes(lc)).map(lc => STORE_LIST.find(s => s.locCode === lc)).filter(Boolean));
      } catch (e) {
        // Silently handle
      } finally {
        if (!signal.aborted) setOverviewLoading(false);
      }
    })();

    // ── ⚡ STREAM 2: Financial Live Summary (Backend aggregated endpoint or parallel fallback) ────
    (async () => {
      try {
        const openingBalancesPromise = fetchOpeningBalances({
          apiUrl: API_URL,
          twsBaseUrl: TWS_BASE,
          locCodes: ALL_LOC_CODES,
          departmentCodes: DEPT_CODES,
          fromDate: dateFrom,
          includeAdminExpenses: canSeeAdminExpenses,
          signal,
        });

        // 1. Try single fast backend summary endpoint
        const summaryRes = await safeFetch(`${API_URL}/api/dashboard/summary?dateFrom=${dateFrom}&dateTo=${dateTo}`);
        if (summaryRes && summaryRes.incTotals && summaryRes.chartData) {
          const openingBalanceRows = await openingBalancesPromise;
          if (signal.aborted) return;
          setOpeningBalances(openingBalanceRows);
          setIncTotals(summaryRes.incTotals || { cash: 0, bank: 0, rbl: 0, upi: 0 });
          setRetTotals(summaryRes.retTotals || { cash: 0, bank: 0, rbl: 0, upi: 0 });
          setExpTotals(summaryRes.expTotals || { cash: 0, bank: 0, rbl: 0, upi: 0 });
          setNetTotals(summaryRes.netTotals || { cash: 0, bank: 0, rbl: 0, upi: 0 });
          setStoreTotals(summaryRes.storeTotals || {});
          setChartData(summaryRes.chartData || []);
          setFinancialLoading(false);
          return;
        }

        // 2. Fallback: Client-side parallel fetch
        const [targetsRes, mongoRes, ...twsFlatResults] = await Promise.all([
          safeFetch(`${API_URL}/api/expense-targets/all`),
          safeFetch(`${API_URL}/user/Getpayment?DateFrom=${dateFrom}&DateTo=${dateTo}`),
          ...STORE_LOC_CODES.flatMap(lc => [
            safeFetch(`${TWS_BASE}/GetBookingList?LocCode=${lc}&DateFrom=${dateFrom}&DateTo=${dateTo}`),
            safeFetch(`${TWS_BASE}/GetRentoutList?LocCode=${lc}&DateFrom=${dateFrom}&DateTo=${dateTo}`),
            safeFetch(`${TWS_BASE}/GetDeleteList?LocCode=${lc}&DateFrom=${dateFrom}&DateTo=${dateTo}`),
          ])
        ]);

        const openingBalanceRows = await openingBalancesPromise;
        if (signal.aborted) return;
        setOpeningBalances(openingBalanceRows);

        const expenseTargets = targetsRes?.targets || [];
        const twsByStore = {};
        STORE_LOC_CODES.forEach((lc, idx) => {
          const baseIdx = idx * 3;
          twsByStore[lc] = {
            booking: twsFlatResults[baseIdx]?.dataSet?.data || [],
            rentout: twsFlatResults[baseIdx + 1]?.dataSet?.data || [],
            delete: twsFlatResults[baseIdx + 2]?.dataSet?.data || [],
          };
        });

        const mongoTxns = Array.isArray(mongoRes) ? mongoRes : (mongoRes?.data || []);

        let iCash = 0, iRbl = 0, iBank = 0, iUpi = 0;
        let retCash = 0, retRbl = 0, retBank = 0, retUpi = 0;
        let eCash = 0, eRbl = 0, eBank = 0, eUpi = 0;

        const storeTotalsFallback = {};
        ALL_LOC_CODES.forEach(lc => {
          storeTotalsFallback[lc] = {
            incTotals: { cash: 0, rbl: 0, bank: 0, upi: 0 },
            retTotals: { cash: 0, rbl: 0, bank: 0, upi: 0 },
            expTotals: { cash: 0, rbl: 0, bank: 0, upi: 0 },
            netTotals: { cash: 0, rbl: 0, bank: 0, upi: 0 },
          };
        });

        STORE_LOC_CODES.forEach(lc => {
          const sData = twsByStore[lc];
          sData.booking.forEach(item => {
            const c = Number(item.bookingCashAmount || 0);
            const r = Number(item.rblRazorPay || 0);
            const b = Number(item.bookingBankAmount || 0);
            const u = Number(item.bookingUPIAmount || 0);

            iCash += c; iRbl += r; iBank += b; iUpi += u;
            if (storeTotalsFallback[lc]) {
              storeTotalsFallback[lc].incTotals.cash += c;
              storeTotalsFallback[lc].incTotals.rbl += r;
              storeTotalsFallback[lc].incTotals.bank += b;
              storeTotalsFallback[lc].incTotals.upi += u;
            }
          });
          sData.rentout.forEach(item => {
            const security = Number(item.securityAmount || 0);
            const advance = Number(item.advanceAmount || 0);
            const balancePayable = Number(item.invoiceAmount || 0) - advance;
            const paid = {
              cash: Number(item.rentoutCashAmount || 0),
              rbl: Number(item.rblRazorPay || 0),
              bank: Number(item.rentoutBankAmount || 0),
              upi: Number(item.rentoutUPIAmount || 0),
            };
            if (security > 0 || item.securityAmount) {
              const ret = splitAmountByModes(security, paid);
              retCash += ret.cash; retRbl += ret.rbl; retBank += ret.bank; retUpi += ret.upi;
              if (storeTotalsFallback[lc]) addModes(storeTotalsFallback[lc].retTotals, ret);
            }
            const inc = splitAmountByModes(balancePayable, paid);
            iCash += inc.cash; iRbl += inc.rbl; iBank += inc.bank; iUpi += inc.upi;
            if (storeTotalsFallback[lc]) addModes(storeTotalsFallback[lc].incTotals, inc);
          });
          sData.delete.forEach(item => {
            const rbl = -Math.abs(Number(item.rblRazorPay || 0));
            const c = -Math.abs(Number(item.deleteCashAmount || 0));
            const b = rbl !== 0 ? 0 : -Math.abs(Number(item.deleteBankAmount || 0));
            const u = rbl !== 0 ? 0 : -Math.abs(Number(item.deleteUPIAmount || 0));

            eCash += c; eRbl += rbl; eBank += b; eUpi += u;
            if (storeTotalsFallback[lc]) {
              storeTotalsFallback[lc].expTotals.cash += Math.abs(c);
              storeTotalsFallback[lc].expTotals.rbl += Math.abs(rbl);
              storeTotalsFallback[lc].expTotals.bank += Math.abs(b);
              storeTotalsFallback[lc].expTotals.upi += Math.abs(u);
            }
          });
        });

        // Store entries and admin entries, at stores and departments alike
        mongoTxns.forEach(t => {
          const tp = (t.type || "").toLowerCase();
          const sub = (t.subCategory || "").toLowerCase().trim();
          const cat = (t.category || "").toLowerCase().trim();
          const inv = (t.invoiceNo || "").toUpperCase();

          const isShoeOrShirtSale = sub === "shoe sales" || sub === "shirt sales" || sub === "mixed sales"
            || cat === "shoe sales" || cat === "shirt sales" || cat === "mixed sales";
          const isSalesReturn = sub === "shoe sales return" || sub === "shirt sales return" || sub === "mixed sales return"
            || cat === "shoe sales return" || cat === "shirt sales return" || cat === "mixed sales return";
          const isReturnInvoice = inv.startsWith("RTN-") || inv.startsWith("RET-");

          const isExpenseCategory = isExpenseCategoryTransaction(t);
          const isActualExpense = isExpenseCategory || isReturnInvoice;
          if (!isActualExpense && !isShoeOrShirtSale && !isSalesReturn && !isReturnInvoice && (inv.startsWith("INV-") || inv.startsWith("RTN-") || inv.startsWith("RET-"))) return;

          const isBankToCash = cat === "bank to cash" || sub === "bank to cash" || cat.includes("bank to cash") || sub.includes("bank to cash") || cat.includes("cash to branch") || sub.includes("cash to branch");
          const isCashToBank = !isBankToCash && (cat === "bulk amount transfer" || cat === "cash to bank" || sub === "bulk amount transfer" || sub === "cash to bank" || tp === "money transfer");

          const isExpenseTransaction = isExpenseCategory || isSalesReturn || isReturnInvoice;
          const cash = Number(t.cash || 0), rbl = Number(t.rbl || t.rblRazorPay || 0), bank = Number(t.bank || 0), upi = Number(t.upi || 0);

          if (isBankToCash) {}
          else if (isCashToBank) {}
          else if (isExpenseTransaction) {
            eCash += cash; eRbl += rbl; eBank += bank; eUpi += upi;
            if (storeTotalsFallback[t.locCode]) {
              storeTotalsFallback[t.locCode].expTotals.cash += Math.abs(cash);
              storeTotalsFallback[t.locCode].expTotals.rbl += Math.abs(rbl);
              storeTotalsFallback[t.locCode].expTotals.bank += Math.abs(bank);
              storeTotalsFallback[t.locCode].expTotals.upi += Math.abs(upi);
            }
          } else if (tp === "income" || isShoeOrShirtSale) {
            iCash += cash; iRbl += rbl; iBank += bank; iUpi += upi;
            if (storeTotalsFallback[t.locCode]) {
              storeTotalsFallback[t.locCode].incTotals.cash += cash;
              storeTotalsFallback[t.locCode].incTotals.rbl += rbl;
              storeTotalsFallback[t.locCode].incTotals.bank += bank;
              storeTotalsFallback[t.locCode].incTotals.upi += upi;
            }
          }
        });

        ALL_LOC_CODES.forEach(lc => {
          const st = storeTotalsFallback[lc];
          st.netTotals = {
            cash: st.incTotals.cash - st.expTotals.cash,
            rbl: st.incTotals.rbl - st.expTotals.rbl,
            bank: st.incTotals.bank - st.expTotals.bank,
            upi: st.incTotals.upi - st.expTotals.upi,
          };
        });

        setIncTotals({ cash: iCash, rbl: iRbl, bank: iBank, upi: iUpi });
        setRetTotals({ cash: retCash, rbl: retRbl, bank: retBank, upi: retUpi });
        setExpTotals({ cash: Math.abs(eCash), rbl: Math.abs(eRbl), bank: Math.abs(eBank), upi: Math.abs(eUpi) });
        setNetTotals({ cash: iCash - Math.abs(eCash), rbl: iRbl - Math.abs(eRbl), bank: iBank - Math.abs(eBank), upi: iUpi - Math.abs(eUpi) });
        setStoreTotals(storeTotalsFallback);

        const getShortName = (name) => {
          const map = {
            "Suitor Guy Edappal": "G-EDP", "Suitor Guy Edappally": "G-EDY", "Suitor Guy Kalpetta": "G-KPT",
            "Suitor Guy Kannur": "G-KNR", "Suitor Guy Kottakkal": "G-KTL", "Suitor Guy Kottayam": "G-KTM",
            "Suitor Guy Manjeri": "G-MNJ", "Suitor Guy MG Road": "G-MGR", "Suitor Guy Palakkad": "G-PKD",
            "Suitor Guy Perinthalmanna": "G-PMN", "Suitor Guy Perumbavoor": "G-PBV", "Suitor Guy Thrissur": "G-TCR",
            "Suitor Guy Vatakara": "G-VDK", "Suitor Guy Chavakkad": "G-CVD", "Suitor Guy Kozhikode": "G-CLT",
            "Dappr Squad": "DAPR",
            "Suitor Guy Trivandrum": "SG-TVM", "Zorucci Edappal": "Z-EDP", "Zorucci Edappally": "Z-EDY",
            "Zorucci Kottakkal": "Z-KTL", "Zorucci Perinthalmanna": "Z-PMN",
            "HEAD OFFICE01": "HO", "Office": "OFFICE", "Production": "PROD",
            "Warehouse": "WH-858", "WAREHOUSE": "WH-103"
          };
          return map[name] || name;
        };

        const perStoreData = ALL_LOC_CODES.map(lc => {
          const store = STORE_LIST.find(s => s.locCode === lc);
          const storeName = store?.locName || lc;
          const shortName = getShortName(storeName);

          const sData = twsByStore[lc] || { booking: [], rentout: [], delete: [] };
          const sMgTxns = mongoTxns.filter(t => t.locCode === lc);

          let sInc = 0, sExp = 0;
          sData.booking.forEach(i => { sInc += Number(i.bookingCashAmount || 0) + Number(i.rblRazorPay || 0) + Number(i.bookingBankAmount || 0) + Number(i.bookingUPIAmount || 0); });
          sData.rentout.forEach(i => {
            const advance = Number(i.advanceAmount || 0);
            sInc += Number(i.invoiceAmount || 0) - advance;
          });
          sData.delete.forEach(i => {
            const rbl = Math.abs(Number(i.rblRazorPay || 0));
            const bank = rbl !== 0 ? 0 : Math.abs(Number(i.deleteBankAmount || 0));
            const upi = rbl !== 0 ? 0 : Math.abs(Number(i.deleteUPIAmount || 0));
            sExp += Math.abs(Number(i.deleteCashAmount || 0)) + rbl + bank + upi;
          });
          sMgTxns.forEach(t => {
            const tp = (t.type || "").toLowerCase(),
              sub = (t.subCategory || "").toLowerCase().trim(),
              cat = (t.category || "").toLowerCase().trim();
            const inv = (t.invoiceNo || "").toUpperCase();

            const isShoeOrShirtSale = sub === "shoe sales" || sub === "shirt sales" || sub === "mixed sales"
              || cat === "shoe sales" || cat === "shirt sales" || cat === "mixed sales";
            const isSalesReturn = sub === "shoe sales return" || sub === "shirt sales return" || sub === "mixed sales return"
              || cat === "shoe sales return" || cat === "shirt sales return" || cat === "mixed sales return";
            const isReturnInvoice = inv.startsWith("RTN-") || inv.startsWith("RET-");
            const isExpenseCategory = isExpenseCategoryTransaction(t);
            const isActualExpense = isExpenseCategory || isReturnInvoice;

            // Skip duplicate TWS rental invoices (already counted from TWS booking/rentout API)
            if (!isActualExpense && !isShoeOrShirtSale && !isSalesReturn && !isReturnInvoice && (inv.startsWith("INV-") || inv.startsWith("RTN-") || inv.startsWith("RET-"))) return;

            // Skip internal transfers
            const isBankToCash = cat === "bank to cash" || sub === "bank to cash" || cat.includes("bank to cash") || sub.includes("bank to cash") || cat.includes("cash to branch") || sub.includes("cash to branch");
            const isCashToBank = !isBankToCash && (cat === "bulk amount transfer" || cat === "cash to bank" || sub === "bulk amount transfer" || sub === "cash to bank" || tp === "money transfer");

            if (isBankToCash || isCashToBank) return;

            const isExpenseTransaction = isExpenseCategory || isSalesReturn || isReturnInvoice;

            const cash = Math.abs(Number(t.cash || 0));
            const rbl = Math.abs(Number(t.rbl || t.rblRazorPay || 0));
            const bank = Math.abs(Number(t.bank || 0));
            const upi = Math.abs(Number(t.upi || 0));
            const amt = cash + rbl + bank + upi;

            if (isExpenseTransaction) sExp += amt;
            else if (tp === "income" || isShoeOrShirtSale) sInc += amt;
          });

          let sExpLimit = 0;
          expenseTargets.filter(et => et.storeCode === lc).forEach(et => {
            sExpLimit += Number(et.targetAmount || 0);
          });

          return { locCode: lc, name: shortName, fullName: storeName, income: Math.abs(sInc), expense: Math.abs(sExp), expenseLimit: sExpLimit };
        })
          // A department gets a bar only when something was recorded against it
          .filter(d => !DEPT_CODES.has(d.locCode) || d.income || d.expense || d.expenseLimit);

        setChartData(perStoreData);
      } catch (e) {
        // Silently handle
      } finally {
        if (!signal.aborted) setFinancialLoading(false);
      }
    })();
  };

  const sum = (t) => (t?.cash || 0) + (t?.rbl || 0) + (t?.bank || 0) + (t?.upi || 0);

  const retailStores = STORE_LIST.filter(s => !DEPT_CODES.has(s.locCode)).filter(s => {
    if (isClusterManager && clusterAllowedLocCodes.length > 0) {
      return clusterAllowedLocCodes.includes(s.locCode);
    }
    if (!canSelectStore && currentUser?.locCode) {
      return s.locCode === currentUser.locCode;
    }
    return true;
  });

  // Departments in the Store filter, for those who can pick any store
  const deptLocations = canSelectStore && !isClusterManager
    ? STORE_LIST.filter(s => DEPT_CODES.has(s.locCode))
    : [];

  const filterLocations = [...retailStores, ...deptLocations];
  const canPickGroups = canSelectStore || userLocIsDept;

  // The locCodes the Store filter covers; null = All Stores (the overall totals)
  const selectedCodes = resolveStoreFilter(selectedStore, filterLocations, multiStores);
  const selectedSet = selectedCodes ? new Set(selectedCodes.map(String)) : null;
  const inSelection = (locCode) => !selectedSet || selectedSet.has(String(locCode));
  const isStoreFiltered = !!selectedSet;

  const ZERO = { cash: 0, rbl: 0, bank: 0, upi: 0 };
  const addTotals = (a, b) => ({
    cash: a.cash + (b?.cash || 0),
    rbl: a.rbl + (b?.rbl || 0),
    bank: a.bank + (b?.bank || 0),
    upi: a.upi + (b?.upi || 0),
  });
  const sumStoreTotals = (key) =>
    (selectedCodes || []).reduce((acc, lc) => addTotals(acc, storeTotals[lc]?.[key]), ZERO);

  const activeIncTotals = isStoreFiltered ? sumStoreTotals("incTotals") : incTotals;
  const activeRetTotals = isStoreFiltered ? sumStoreTotals("retTotals") : retTotals;
  const activeExpTotals = isStoreFiltered ? sumStoreTotals("expTotals") : expTotals;
  const activeNetTotals = isStoreFiltered ? sumStoreTotals("netTotals") : netTotals;
  // A bank balance shared by several of the selected stores is added once
  const activeOpenings = countSharedBalanceOnce(openingBalances.filter((balance) => inSelection(balance.locCode)));
  const activeOpeningTotals = activeOpenings
    .reduce(
      (totals, balance) => ({
        cash: totals.cash + balance.cash,
        rbl: totals.rbl + balance.rbl,
        bank: totals.bank + balance.bank,
        upi: totals.upi + balance.upi,
      }),
      { cash: 0, rbl: 0, bank: 0, upi: 0 }
    );

  const openingBalanceTotal = sum(activeOpeningTotals);
  const incTotal = sum(activeIncTotals) + openingBalanceTotal;
  const retTotal = sum(activeRetTotals);
  const expTotal = sum(activeExpTotals);
  const netTotal = incTotal - Math.abs(expTotal);
  const netTotalsWithOpening = {
    cash: activeNetTotals.cash + activeOpeningTotals.cash,
    rbl: activeNetTotals.rbl + activeOpeningTotals.rbl,
    bank: activeNetTotals.bank + activeOpeningTotals.bank,
    upi: activeNetTotals.upi + activeOpeningTotals.upi,
  };

  const bankOverview = groupOpeningByBank(activeOpenings, storeBanks);
  const bankOverviewTotal = bankOverview.reduce((total, bank) => total + bank.amount, 0);
  const openingDay = openingDateFor(dateFrom);
  const openingDayLabel = new Date(`${openingDay}T00:00:00`).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  const selectedStoreObj = STORE_LIST.find(s => s.locCode === selectedStore);
  const selectedStoreName = GROUP_FILTERS[selectedStore]
    ? (selectedStore === "multiple" ? `${multiStores.length} ${multiStores.length === 1 ? "store" : "stores"}` : GROUP_FILTERS[selectedStore])
    : (selectedStoreObj ? selectedStoreObj.locName : "All Stores");
  // One store picked: the chart shows a single narrow bar group and can't drill down further
  const isSingleStore = !!selectedCodes && selectedCodes.length === 1;

  // The income bar includes the opening balance, as the Income card does
  const openingByStore = new Map(openingBalances.map((balance) => [String(balance.locCode), sum(balance)]));
  const displayedChartData = chartData
    .filter(d => inSelection(d.locCode))
    .map(d => ({
      ...d,
      fullName: STORE_LIST.find(s => s.locCode === String(d.locCode))?.locName || d.fullName,
      income: d.income + (openingByStore.get(String(d.locCode)) || 0),
    }));

  let displayedDaybooks = [];
  if (daybookFilter === "All") displayedDaybooks = [
      ...pendingStores.map(s => ({ ...s, st: 'not' })), 
      ...closedStores.map(s => ({ ...s, st: 'closed' })),
      ...lateClosedStores.map(s => ({ ...s, st: 'late' }))
  ];
  if (daybookFilter === "Closed") displayedDaybooks = closedStores.map(s => ({ ...s, st: 'closed' }));
  if (daybookFilter === "Not Closed") displayedDaybooks = pendingStores.map(s => ({ ...s, st: 'not' }));
  if (daybookFilter === "Late Closed") displayedDaybooks = lateClosedStores.map(s => ({ ...s, st: 'late' }));
  if (daybookFilter === "Mismatch") displayedDaybooks = mismatchStores.map(s => ({ ...s, st: 'mismatch' }));

  displayedDaybooks = displayedDaybooks.filter(s => inSelection(s.locCode));

  const isAnyLoading = overviewLoading || financialLoading;

  return (
    <>
      <Header />
      <div className={`transition-all duration-300 p-3 sm:p-6 bg-[#fbfcfd] min-h-screen pb-20 ${isSidebarOpen ? 'lg:ml-64 ml-0' : 'ml-0'}`}>

        <ChristmasTheme />

        {/* Header Bar (Always rendered instantly 0ms) */}
        <div className="flex flex-col xl:flex-row justify-between items-start xl:items-end mb-6 gap-4">
          <div>
            <h1 className="text-[26px] font-semibold text-gray-900 tracking-tight leading-tight">Dashboard</h1>
            <p className="text-[14px] text-gray-400 mt-1">Overview of your stores and financial metrics</p>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            {/* Store Filter */}
            <StoreGroupFilter
              id="dashboard-store-filter"
              value={selectedStore}
              onChange={setSelectedStore}
              locations={filterLocations}
              multiStores={multiStores}
              onMultiChange={setMultiStores}
              showGroups={canPickGroups}
              allLabel={isClusterManager ? "All Stores" : ALL_WITH_DEPARTMENTS_LABEL}
              showStoresOnly={deptLocations.length > 0}
              disabled={!canSelectStore && retailStores.length <= 1}
            />
            {/* From Date */}
            <div className="flex flex-col">
              <p className="text-[12px] text-gray-400 mb-2">From Date</p>
              <div className="flex items-center bg-white border border-gray-200 rounded-lg px-3 h-[42px]" style={{ minWidth: '155px' }}>
                <input
                  id="from-date-picker"
                  type="date"
                  value={dateFrom}
                  onChange={e => setDateFrom(e.target.value)}
                  className="w-full text-[14px] font-medium text-gray-800 bg-transparent outline-none cursor-text"
                />
              </div>
            </div>
            {/* To Date */}
            <div className="flex flex-col">
              <p className="text-[12px] text-gray-400 mb-2">To Date</p>
              <div className="flex items-center bg-white border border-gray-200 rounded-lg px-3 h-[42px]" style={{ minWidth: '155px' }}>
                <input
                  id="to-date-picker"
                  type="date"
                  value={dateTo}
                  onChange={e => setDateTo(e.target.value)}
                  className="w-full text-[14px] font-medium text-gray-800 bg-transparent outline-none cursor-text"
                />
              </div>
            </div>
            <div>
              <button
                id="dashboard-refresh-btn"
                onClick={() => fetchAllDashboardStreams()}
                style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  width: '42px', height: '42px', padding: 0, margin: 0,
                  backgroundColor: '#a855f7', border: 'none', borderRadius: '10px',
                  cursor: 'pointer', flexShrink: 0
                }}
                title="Refresh Live Data"
              >
                <RefreshCw size={18} color="white" className={isAnyLoading ? "animate-spin" : ""} />
              </button>
            </div>
          </div>
        </div>

        {/* Main Dashboard Layout (Always rendered immediately with progressive skeleton stream) */}
        <div className="flex flex-col-reverse lg:flex-row gap-5 items-stretch">

          {/* Left Column (Chart + Bottom Row) */}
          <div className="flex-1 flex flex-col space-y-5 min-w-0">

            {/* Chart */}
            <div className="bg-white p-4 sm:p-6 rounded-2xl border border-gray-100 shadow-sm flex flex-col relative" style={{ height: '420px' }}>
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 sm:gap-0 mb-6 z-10">
                <div className="flex items-center gap-2">
                  <h3 className="text-[16px] font-bold text-gray-900 tracking-tight">Store Financial Ranking</h3>
                  {isStoreFiltered && (
                    <span className="text-[12px] font-semibold bg-purple-50 text-purple-700 border border-purple-200 px-2.5 py-0.5 rounded-full flex items-center gap-1.5">
                      <span>{selectedStoreName}</span>
                      <button 
                        onClick={() => setSelectedStore("all")}
                        className="text-purple-400 hover:text-purple-700 ml-1 font-bold text-xs"
                        title={`Reset to ${isClusterManager ? "All Stores" : ALL_WITH_DEPARTMENTS_LABEL}`}
                      >
                        ×
                      </button>
                    </span>
                  )}
                </div>
                <div className="flex p-1 bg-[#f9fafb] rounded-full border border-gray-100 text-[12px] font-medium">
                  <button onClick={() => setChartFilter("Income")} className={`flex items-center px-4 py-1.5 rounded-full transition-all ${chartFilter === "Income" ? "bg-white shadow-sm font-bold text-gray-800" : "text-gray-500 hover:text-gray-700"}`}>
                    <span className="w-2.5 h-2.5 rounded-full bg-[#dfbbfd] mr-1.5"></span> Income
                  </button>
                  <button onClick={() => setChartFilter("Expense")} className={`flex items-center px-4 py-1.5 rounded-full transition-all ${chartFilter === "Expense" ? "bg-white shadow-sm font-bold text-gray-800" : "text-gray-500 hover:text-gray-700"}`}>
                    <span className="w-2.5 h-2.5 rounded-full bg-[#6a1e9c] mr-1.5"></span> Expense
                  </button>
                </div>
              </div>

              {financialLoading ? (
                <ChartSkeleton />
              ) : (
                <>
                  <div className="absolute left-4 right-4 sm:left-6 sm:right-6 top-[85px] bottom-[65px] flex flex-col justify-between pointer-events-none">
                    {[...Array(5)].map((_, i) => (
                      <div key={i} className="w-full border-t border-dashed border-gray-200 h-0"></div>
                    ))}
                  </div>

                  <div className="flex-1 w-full overflow-x-auto relative pb-3 custom-horizontal-scrollbar z-10">
                    <div className={`${isSingleStore ? "w-full max-w-sm sm:max-w-md mx-auto" : displayedChartData.length <= 8 ? "w-full" : "min-w-[1000px]"} h-full`}>
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart 
                          data={displayedChartData.map(d => {
                            if (chartFilter === "Income") return { locCode: d.locCode, name: d.name, fullName: d.fullName, income: d.income };
                            if (chartFilter === "Expense") return { locCode: d.locCode, name: d.name, fullName: d.fullName, expense: d.expense, expenseLimit: d.expenseLimit };
                            return d;
                          })} 
                          margin={{ top: 10, right: 0, left: -20, bottom: 0 }} 
                          barGap={4}
                        >
                          <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#6b7280', fontWeight: 500 }} dy={10} interval={0} />
                          <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#6b7280', fontWeight: 500 }} tickFormatter={(v) => v >= 1000 ? `${v / 1000}K` : v} />
                          <Tooltip content={<CustomTooltip />} cursor={{ fill: '#f3f4f6', opacity: 0.4 }} />
                          {chartFilter === "Income" && (
                            <Bar 
                              dataKey="income" 
                              fill="#dfbbfd" 
                              radius={[4, 4, 0, 0]} 
                              maxBarSize={isSingleStore ? 64 : 40}
                              cursor={isSingleStore ? "default" : "pointer"}
                              onClick={(entry) => {
                                if (!isSingleStore && entry?.locCode) {
                                  setSelectedStore(entry.locCode);
                                }
                              }}
                            />
                          )}
                          {chartFilter === "Expense" && (
                            <Bar 
                              dataKey="expense" 
                              fill="#6a1e9c" 
                              radius={[4, 4, 0, 0]} 
                              maxBarSize={isSingleStore ? 64 : 40}
                              cursor={isSingleStore ? "default" : "pointer"}
                              onClick={(entry) => {
                                if (!isSingleStore && entry?.locCode) {
                                  setSelectedStore(entry.locCode);
                                }
                              }}
                            >
                              {displayedChartData.map((entry, index) => (
                                <Cell 
                                  key={`cell-${index}`} 
                                  fill={entry.expenseLimit > 0 && entry.expense > entry.expenseLimit ? "#ef4444" : "#6a1e9c"} 
                                />
                              ))}
                            </Bar>
                          )}
                          {chartFilter === "Expense" && (
                            <Bar dataKey="expenseLimit" name="Expense Limit" fill="#fb923c" radius={[4, 4, 0, 0]} maxBarSize={isSingleStore ? 64 : 40} />
                          )}
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Bottom Row inside left col */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 flex-1">

              {/* Daybook Status */}
              <div className="bg-white p-4 sm:p-6 rounded-2xl border border-gray-100 shadow-sm flex flex-col h-[360px]">
                <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-3 xl:gap-0 mb-6">
                  <h3 className="text-[16px] font-bold text-gray-900 tracking-tight">Daybook Status</h3>
                  <div className="flex space-x-1 bg-[#f9fafb] p-1 rounded-full border border-gray-100 text-[12px] font-medium">
                    <button onClick={() => setDaybookFilter("All")} className={`px-4 py-1.5 rounded-full transition-all ${daybookFilter === "All" ? "bg-white shadow-sm font-bold text-gray-800" : "text-gray-400 hover:text-gray-600"}`}>All</button>
                    <button onClick={() => setDaybookFilter("Closed")} className={`px-4 py-1.5 rounded-full transition-all ${daybookFilter === "Closed" ? "bg-white shadow-sm font-bold text-gray-800" : "text-gray-400 hover:text-gray-600"}`}>Closed</button>
                    <button onClick={() => setDaybookFilter("Not Closed")} className={`px-4 py-1.5 rounded-full transition-all ${daybookFilter === "Not Closed" ? "bg-white shadow-sm font-bold text-gray-800" : "text-gray-400 hover:text-gray-600"}`}>Not</button>
                    <button onClick={() => setDaybookFilter("Late Closed")} className={`px-4 py-1.5 rounded-full transition-all ${daybookFilter === "Late Closed" ? "bg-white shadow-sm font-bold text-gray-800" : "text-gray-400 hover:text-gray-600"}`}>Late</button>
                    <button onClick={() => setDaybookFilter("Mismatch")} className={`px-4 py-1.5 rounded-full transition-all ${daybookFilter === "Mismatch" ? "bg-white shadow-sm font-bold text-gray-800" : "text-gray-400 hover:text-gray-600"}`}>Mismatch</button>
                  </div>
                </div>
                <div className="flex-1 overflow-y-auto pr-3 space-y-3 custom-vertical-scrollbar">
                  {overviewLoading ? (
                    <DaybookStatusSkeleton />
                  ) : (
                    <>
                      {displayedDaybooks.map((s, i) => {
                        const isClosed = s.st === 'closed';
                        const isLate = s.st === 'late';
                        const isMismatch = s.st === 'mismatch';
                        const bgClass = isMismatch ? 'bg-[#faf5ff]' : isClosed ? 'bg-[#f0fdf4]' : (isLate ? 'bg-[#fffbeb]' : 'bg-[#fff1f2]');
                        const iconColor = isMismatch ? 'text-[#9333ea]' : isClosed ? 'text-[#16a34a]' : (isLate ? 'text-[#d97706]' : 'text-[#ef4444]');
                        const textLabel = isMismatch ? `Mismatch ${fmt(s.diff)}` : isClosed ? 'Closed' : (isLate ? 'Late Closed' : 'Not Closed');
                        
                        return (
                          <div key={`${s.locCode}-${i}`} className={`flex justify-between items-center py-2 px-3 rounded-xl ${bgClass}`}>
                            <div className="flex items-center gap-3">
                              <div className={iconColor}>
                                <FileText size={18} strokeWidth={2.5} />
                              </div>
                              <span className="text-[14px] font-medium text-gray-800">{s.locName}</span>
                            </div>
                            <span className={`text-[11px] font-bold px-3 py-1.5 rounded-md ${iconColor}`}>
                              {textLabel}
                            </span>
                          </div>
                        );
                      })}
                      {displayedDaybooks.length === 0 && <p className="text-center text-gray-400 text-sm mt-10">No stores found.</p>}
                    </>
                  )}
                </div>
              </div>

              {/* Quick Overview */}
              <div className="bg-white p-4 sm:p-6 rounded-2xl border border-gray-100 shadow-sm flex flex-col h-[360px]">
                <div className="mb-4">
                  <h3 className="text-[16px] font-bold text-gray-900 tracking-tight">Bank-wise Opening Balance</h3>
                  <p className="mt-1 text-[12px] text-gray-500">Bank + UPI as of {openingDayLabel}</p>
                </div>
                <div className="flex-1 overflow-y-auto pr-2 custom-vertical-scrollbar">
                  {overviewLoading || financialLoading ? (
                    <QuickOverviewSkeleton />
                  ) : (
                    bankOverview.length ? (
                      <div className="space-y-2.5">
                        {bankOverview.map((bank) => (
                          <div key={bank.key || "no-bank"} className="flex items-center justify-between gap-3 rounded-xl bg-gray-50 px-3 py-2.5">
                            <div className="min-w-0">
                              <p className="truncate text-[13px] font-semibold text-gray-800">{bank.name}</p>
                              <p className="text-[11px] text-gray-500">{bankStoresText(bank)}</p>
                            </div>
                            <strong className="shrink-0 text-[13px] font-bold text-gray-900">{fmt(bank.amount)}</strong>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="mt-10 text-center text-sm text-gray-400">No bank balances found.</p>
                    )
                  )}
                </div>
                {!overviewLoading && !financialLoading && bankOverview.length > 0 && (
                  <div className="mt-3 flex justify-between border-t border-gray-100 pt-3 text-[12px] font-semibold text-gray-700">
                    <span>Total Bank + UPI</span>
                    <span>{fmt(bankOverviewTotal)}</span>
                  </div>
                )}
              </div>

            </div>
          </div>

          {/* Right Column (Summary Cards with Progressive Skeletons) */}
          <div className="w-full lg:w-[320px] xl:w-[340px] shrink-0 grid grid-cols-1 sm:grid-cols-2 lg:flex lg:flex-col gap-4">

            {/* Total Income */}
            {financialLoading ? (
              <CardSkeleton />
            ) : (
              <div className="bg-white p-5 px-6 rounded-2xl border border-gray-200 shadow-sm flex flex-col">
                <div className="flex justify-between items-center mb-1">
                  <p className="text-[15px] font-bold text-[#1f2937]">Total Income</p>
                  <div className="w-[34px] h-[34px] rounded-[10px] bg-[#d1fae5] text-[#10b981] flex items-center justify-center shrink-0">
                    <HandCoins size={18} strokeWidth={2.5} />
                  </div>
                </div>
                <h3 className="text-[28px] font-extrabold text-[#111827] tracking-tight mt-1 mb-5">{fmt(incTotal)}</h3>
                <div className="w-full border-t border-gray-100"></div>
                <div className="pt-4 space-y-2.5">
                  <div className="flex justify-between items-center">
                    <span className="text-[13px] font-medium text-gray-500">Cash :</span>
                    <strong className="text-[#1f2937] text-[13px] font-bold">{fmt(activeIncTotals.cash)}</strong>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-[13px] font-medium text-gray-500">Card/Bank :</span>
                    <strong className="text-[#1f2937] text-[13px] font-bold">{fmt(activeIncTotals.bank + activeIncTotals.rbl)}</strong>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-[13px] font-medium text-gray-500">UPI :</span>
                    <strong className="text-[#1f2937] text-[13px] font-bold">{fmt(activeIncTotals.upi)}</strong>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-[13px] font-medium text-gray-500">Opening Balance :</span>
                    <strong className="text-[#1f2937] text-[13px] font-bold">{fmt(openingBalanceTotal)}</strong>
                  </div>
                </div>
              </div>
            )}

            {/* Returnable Income */}
            {financialLoading ? (
              <CardSkeleton />
            ) : (
              <div className="bg-white p-5 px-6 rounded-2xl border border-gray-200 shadow-sm flex flex-col">
                <div className="flex justify-between items-center mb-1">
                  <p className="text-[15px] font-bold text-[#1f2937]">Returnable Income</p>
                  <div className="w-[34px] h-[34px] rounded-[10px] bg-[#ffedd5] text-[#f97316] flex items-center justify-center shrink-0">
                    <HandCoins size={18} strokeWidth={2.5} />
                  </div>
                </div>
                <h3 className="text-[28px] font-extrabold text-[#111827] tracking-tight mt-1 mb-5">{fmt(retTotal)}</h3>
                <div className="w-full border-t border-gray-100"></div>
                <div className="pt-4 space-y-2.5">
                  <div className="flex justify-between items-center">
                    <span className="text-[13px] font-medium text-gray-500">Cash :</span>
                    <strong className="text-[#1f2937] text-[13px] font-bold">{fmt(activeRetTotals.cash)}</strong>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-[13px] font-medium text-gray-500">Card/Bank :</span>
                    <strong className="text-[#1f2937] text-[13px] font-bold">{fmt(activeRetTotals.bank + activeRetTotals.rbl)}</strong>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-[13px] font-medium text-gray-500">UPI :</span>
                    <strong className="text-[#1f2937] text-[13px] font-bold">{fmt(activeRetTotals.upi)}</strong>
                  </div>
                </div>
              </div>
            )}

            {/* Total Expenses */}
            {financialLoading ? (
              <CardSkeleton />
            ) : (
              <div className="bg-white p-5 px-6 rounded-2xl border border-gray-200 shadow-sm flex flex-col">
                <div className="flex justify-between items-center mb-1">
                  <p className="text-[15px] font-bold text-[#1f2937]">Total Expenses</p>
                  <div className="w-[34px] h-[34px] rounded-[10px] bg-[#ffe4e6] text-[#e11d48] flex items-center justify-center shrink-0">
                    <HandCoins size={18} strokeWidth={2.5} />
                  </div>
                </div>
                <h3 className="text-[28px] font-extrabold text-[#111827] tracking-tight mt-1 mb-5">{fmt(Math.abs(expTotal))}</h3>
                <div className="w-full border-t border-gray-100"></div>
                <div className="pt-4 space-y-2.5">
                  <div className="flex justify-between items-center">
                    <span className="text-[13px] font-medium text-gray-500">Cash :</span>
                    <strong className="text-[#1f2937] text-[13px] font-bold">{fmt(Math.abs(activeExpTotals.cash))}</strong>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-[13px] font-medium text-gray-500">Card/Bank :</span>
                    <strong className="text-[#1f2937] text-[13px] font-bold">{fmt(Math.abs(activeExpTotals.bank + activeExpTotals.rbl))}</strong>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-[13px] font-medium text-gray-500">UPI :</span>
                    <strong className="text-[#1f2937] text-[13px] font-bold">{fmt(Math.abs(activeExpTotals.upi))}</strong>
                  </div>
                </div>
              </div>
            )}

            {/* Net Difference */}
            {financialLoading ? (
              <CardSkeleton />
            ) : (
              <div className="bg-white p-5 px-6 rounded-2xl border border-gray-200 shadow-sm flex flex-col">
                <div className="flex justify-between items-center mb-1">
                  <p className="text-[15px] font-bold text-[#1f2937]">Net Difference</p>
                  <div className="w-[34px] h-[34px] rounded-[10px] bg-[#e0e7ff] text-[#6366f1] flex items-center justify-center shrink-0">
                    <HandCoins size={18} strokeWidth={2.5} />
                  </div>
                </div>
                <h3 className="text-[28px] font-extrabold text-[#111827] tracking-tight mt-1 mb-5">{fmt(netTotal)}</h3>
                <div className="w-full border-t border-gray-100"></div>
                <div className="pt-4 space-y-2.5">
                  <div className="flex justify-between items-center">
                    <span className="text-[13px] font-medium text-gray-500">Cash :</span>
                    <strong className="text-[#1f2937] text-[13px] font-bold">{fmt(netTotalsWithOpening.cash)}</strong>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-[13px] font-medium text-gray-500">Card/Bank :</span>
                    <strong className="text-[#1f2937] text-[13px] font-bold">{fmt(netTotalsWithOpening.bank + netTotalsWithOpening.rbl)}</strong>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-[13px] font-medium text-gray-500">UPI :</span>
                    <strong className="text-[#1f2937] text-[13px] font-bold">{fmt(netTotalsWithOpening.upi)}</strong>
                  </div>
                </div>
              </div>
            )}

          </div>
        </div>
      </div>
    </>
  );
};

export default Dashboard;
