import { fetchManualBankOpening, manualBankStores, carryBankOpening, otherBankTotals } from "./bankOpening.js";
import { withBankSide, isCashBankTransfer } from "./cashToBank.js";
import { fetchStoreBanks } from "./storeBanks.js";
import { loadReportRows } from "./incomeExpenseRows.js";

export const openingDateFor = (fromDate) => {
  const [year, month, day] = String(fromDate).split("-").map(Number);
  if (!year || !month || !day) return fromDate;
  if (fromDate < "2025-01-01") return "2025-01-01";
  return new Date(Date.UTC(year, month - 1, day - 1)).toISOString().slice(0, 10);
};

// Opening balance of every store (locCodes = all of them) for the day before fromDate.
// For a store with a manual bank balance, Bank + UPI is that balance carried forward, exactly
// as in the Income & Expense report; for any other store it is the day's own bank and UPI.
// `otherBanks` is the part of a store's amount that is in a bank other than its own.
export const fetchOpeningBalances = async ({
  apiUrl,
  twsBaseUrl,
  locCodes,
  departmentCodes,
  fromDate,
  includeAdminExpenses,
  signal,
}) => {
  const openingDay = openingDateFor(fromDate);
  const [manualBank, storeBanks] = await Promise.all([
    fetchManualBankOpening(apiUrl, fromDate, signal),
    fetchStoreBanks(apiUrl, signal),
  ]);
  const manualStores = new Set(manualBankStores(manualBank, locCodes));
  const departmentCodeSet = new Set(departmentCodes);
  const fetchJson = async (url) => {
    try {
      const response = await fetch(url, signal ? { signal } : undefined);
      return response.ok ? await response.json() : {};
    } catch {
      return {};
    }
  };
  const safeFetch = async (url) => {
    try {
      const response = await fetch(url, signal ? { signal } : undefined);
      if (!response.ok) {
        console.warn(`TWS fetch failed (${response.status}): ${url}`);
        return {};
      }
      return await response.json();
    } catch (error) {
      if (error.name !== "AbortError") console.warn("TWS fetch error:", url, error.message);
      return {};
    }
  };

  const dayBookBankUpi = async (locCode) => {
    const isStore = !departmentCodeSet.has(locCode);
    const tws = (list) => isStore
      ? safeFetch(`${twsBaseUrl}/${list}?LocCode=${locCode}&DateFrom=${openingDay}&DateTo=${openingDay}`)
      : Promise.resolve({});
    const [booking, rentout, returned, deleted, mongo, edited] = await Promise.all([
      tws("GetBookingList"),
      tws("GetRentoutList"),
      tws("GetReturnList"),
      tws("GetDeleteList"),
      fetchJson(`${apiUrl}/user/Getpayment?LocCode=${locCode}&DateFrom=${openingDay}&DateTo=${openingDay}`),
      fetchJson(`${apiUrl}/api/tws/getEditedTransactions?fromDate=${openingDay}&toDate=${openingDay}&locCode=${locCode}`),
    ]);
    const list = (json) => json?.dataSet?.data || [];
    const refund = (item, bankField, upiField) => {
      const viaRbl = Number(item.rblRazorPay || 0) !== 0;
      return {
        bank: viaRbl ? 0 : -Math.abs(Number(item[bankField] || 0)),
        upi: viaRbl ? 0 : -Math.abs(Number(item[upiField] || 0)),
      };
    };
    // Security refunds paid via Razorpay (rbl) also reduce the opening bank balance
    const securityRefund = (item) => {
      const rbl = Math.abs(Number(item.rblRazorPay || 0));
      return {
        bank: rbl > 0 ? -rbl : -Math.abs(Number(item.returnBankAmount || 0)),
        upi: rbl > 0 ? 0 : -Math.abs(Number(item.returnUPIAmount || 0)),
      };
    };
    const twsRows = [
      ...list(booking).map((item) => ({
        invoiceNo: item.invoiceNo,
        type: "booking",
        bank: Number(item.bookingBankAmount || 0),
        upi: Number(item.bookingUPIAmount || 0),
      })),
      ...list(rentout).map((item) => ({
        invoiceNo: item.invoiceNo,
        type: "rentout",
        bank: Number(item.rentoutBankAmount || 0),
        upi: Number(item.rentoutUPIAmount || 0),
      })),
      ...list(returned).map((item) => ({
        invoiceNo: item.invoiceNo,
        type: "return",
        ...securityRefund(item),
      })),
      ...list(deleted).map((item) => ({
        invoiceNo: item.invoiceNo,
        type: "cancel",
        ...refund(item, "deleteBankAmount", "deleteUPIAmount"),
      })),
    ];
    const edits = new Map();
    (edited?.data || []).forEach((row) => {
      const type = (row.type || row.Category || "").toLowerCase();
      const key = `${String(row.invoiceNo || row.invoice).trim()}-${type}`;
      const rblDeduction = type === "return" ? Math.abs(Number(row.rbl || 0)) : 0;
      edits.set(key, {
        _id: row._id,
        bank: Number(row.bank || 0) - rblDeduction,
        upi: Number(row.upi || 0),
      });
    });
    const finalTws = twsRows.map((row) => edits.get(`${String(row.invoiceNo).trim()}-${row.type}`) || row);
    const mongoTxns = Array.isArray(mongo) ? mongo : (mongo?.data || []);
    const mongoRows = mongoTxns.filter((transaction) => !transaction.isAdminLevel).map(withBankSide).map((transaction) => {
      const invoiceNo = (transaction.invoiceNo || "").toUpperCase();
      const cat = (transaction.category || "").toLowerCase().trim();
      const sub = (transaction.subCategory || "").toLowerCase().trim();
      const tp = (transaction.type || "").toLowerCase();
      const isSalesReturn = sub === "shoe sales return" || sub === "shirt sales return" || sub === "mixed sales return"
        || cat === "shoe sales return" || cat === "shirt sales return" || cat === "mixed sales return";
      const isReturnInvoice = invoiceNo.startsWith("RTN-") || invoiceNo.startsWith("RET-");
      const isSecurityRefund = cat.includes("security refund") || sub.includes("security refund")
        || (tp === "return" && !isSalesReturn && !isReturnInvoice);
      const isReturn = tp === "return"
        || sub.includes("return")
        || cat.includes("return")
        || isReturnInvoice;
      const bank = Number(transaction.bank || 0);
      const upi = Number(transaction.upi || 0);
      const secRbl = isSecurityRefund ? Math.abs(Number(transaction.rbl || transaction.rblRazorPay || 0)) : 0;
      return {
        _id: transaction._id,
        bankAccount: transaction.bankAccount,
        transfer: isCashBankTransfer(transaction),
        bank: (isReturn ? -Math.abs(bank) : bank) - secRbl,
        upi: isReturn ? -Math.abs(upi) : upi,
      };
    });
    const rows = Array.from(
      new Map([...finalTws, ...mongoRows].map((row, index) => [row._id ? String(row._id) : `row-${index}`, row])).values()
    );
    const add = (value) => (isNaN(+value) ? 0 : +value);
    const changes = rows.map((row) => ({ locCode, bankAccount: row.bankAccount, amount: add(row.bank) + add(row.upi), transfer: !!row.transfer }));
    return rows.reduce(
      (totals, row) => ({ ...totals, bank: totals.bank + add(row.bank), upi: totals.upi + add(row.upi) }),
      { bank: 0, upi: 0, otherBanks: otherBankTotals(changes, storeBanks)[locCode] || [] }
    );
  };

  const openingPromise = Promise.all(
    locCodes.map(async (locCode) => {
      const [saved, bankUpi] = await Promise.all([
        fetchJson(`${apiUrl}/user/getsaveCashBank?locCode=${locCode}&date=${openingDay}`),
        manualStores.has(locCode) ? { bank: 0, upi: 0 } : dayBookBankUpi(locCode).catch((error) => {
          if (error.name !== "AbortError") {
            console.warn(`Opening Card / UPI: could not load ${locCode} for ${openingDay}:`, error);
          }
          return { bank: 0, upi: 0 };
        }),
      ]);
      return {
        locCode,
        cash: Number(saved?.data?.cash ?? saved?.data?.Closecash ?? 0) || 0,
        rbl: Number(saved?.data?.rbl ?? 0) || 0,
        bank: bankUpi.bank,
        upi: bankUpi.upi,
        otherBanks: bankUpi.otherBanks || [],
        found: !!saved?.data,
      };
    })
  );
  if (!manualBank) return openingPromise;

  const loadRows = async (from, to, stores, mongoOnly) => {
    const queryAllMongo = mongoOnly && stores.length > 1;
    const sections = await loadReportRows({ apiUrl, from, to, locCodes: stores, queryAllMongo, includeAdminExpenses, mongoOnly, signal });
    if (!queryAllMongo) return sections;
    const wanted = new Set(stores);
    return Object.fromEntries(
      Object.entries(sections).map(([name, list]) => [name, list.filter((row) => wanted.has(String(row.locCode)))])
    );
  };

  // Security refund under Razorpay from the day before `manualBank.startDate`
  // (e.g. 31 Dec when startDate is 01 Jan) is reduced from the manual bank opening balance.
  const loadPreStartSecurityRefundRbl = async (stores) => {
    const preStartDay = openingDateFor(manualBank.startDate);
    if (!preStartDay || preStartDay >= manualBank.startDate || stores.length === 0) return [];
    const storeSet = new Set(stores.map(String));
    const twsStores = stores.filter((lc) => !departmentCodeSet.has(lc));

    const [twsResults, mongoRes] = await Promise.all([
      Promise.all(
        twsStores.map((lc) =>
          Promise.all([
            safeFetch(`${twsBaseUrl}/GetReturnList?LocCode=${lc}&DateFrom=${preStartDay}&DateTo=${preStartDay}`),
            fetchJson(`${apiUrl}/api/tws/getEditedTransactions?fromDate=${preStartDay}&toDate=${preStartDay}&locCode=${lc}`),
          ])
        )
      ),
      stores.length > 1
        ? fetchJson(`${apiUrl}/user/Getpayment?LocCode=all&DateFrom=${preStartDay}&DateTo=${preStartDay}`)
        : fetchJson(`${apiUrl}/user/Getpayment?LocCode=${stores[0]}&DateFrom=${preStartDay}&DateTo=${preStartDay}`),
    ]);

    const changes = [];
    twsResults.forEach(([retJson, editJson], idx) => {
      const lc = String(twsStores[idx]);
      const edits = new Map();
      (editJson?.data || []).forEach((row) => {
        const type = (row.type || row.Category || "").toLowerCase();
        if (type === "return") {
          edits.set(String(row.invoiceNo || row.invoice || "").trim(), Number(row.rbl || 0));
        }
      });
      (retJson?.dataSet?.data || []).forEach((item) => {
        const invKey = String(item.invoiceNo || "").trim();
        const rbl = edits.has(invKey) ? edits.get(invKey) : Number(item.rblRazorPay || 0);
        const amount = -Math.abs(rbl);
        if (amount !== 0) {
          changes.push({
            locCode: String(item.locCode || lc),
            bankAccount: "",
            amount,
            transfer: false,
          });
        }
      });
    });

    const mongoTxns = Array.isArray(mongoRes) ? mongoRes : (mongoRes?.data || []);
    mongoTxns.forEach((t) => {
      const lc = String(t.locCode || "");
      if (!storeSet.has(lc)) return;
      if (t.isAdminLevel && !includeAdminExpenses) return;
      const invoiceNo = (t.invoiceNo || "").toUpperCase();
      const cat = (t.category || "").toLowerCase().trim();
      const sub = (t.subCategory || "").toLowerCase().trim();
      const tp = (t.type || "").toLowerCase();
      const isSalesReturn = sub === "shoe sales return" || sub === "shirt sales return" || sub === "mixed sales return"
        || cat === "shoe sales return" || cat === "shirt sales return" || cat === "mixed sales return";
      const isReturnInvoice = invoiceNo.startsWith("RTN-") || invoiceNo.startsWith("RET-");
      const isSecurityRefund = cat.includes("security refund") || sub.includes("security refund")
        || (tp === "return" && !isSalesReturn && !isReturnInvoice);
      if (!isSecurityRefund) return;
      const amount = -Math.abs(Number(t.rbl || t.rblRazorPay || 0));
      if (amount !== 0) {
        changes.push({
          locCode: lc,
          bankAccount: t.bankAccount || "",
          amount,
          transfer: false,
        });
      }
    });

    return changes;
  };

  return carryBankOpening({
    rows: await openingPromise,
    manualBank,
    fromDate,
    openingDay,
    storeBanks,
    loadRows,
    loadPreStartSecurityRefundRbl,
  });
};
