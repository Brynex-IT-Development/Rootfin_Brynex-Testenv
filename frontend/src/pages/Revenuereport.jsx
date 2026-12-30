import { useMemo, useState } from "react";
import Header from '../components/Header.jsx';
import useFetch from '../hooks/useFetch.jsx';
import baseUrl from '../api/api.js';
import { Helmet } from "react-helmet";
import { useSidebar } from '../hooks/useSidebar.js';
import { Calendar, Download, Printer } from "lucide-react";
import html2pdf from 'html2pdf.js';

// Never cached, so an income that was just added shows up on the next fetch
const INCOME_FETCH_OPTIONS = { useCache: false };

const toTitleCase = (text) => (text || "").replace(/\b\w/g, (c) => c.toUpperCase());

const Revenuereport = () => {
    const [fromDate, setFromDate] = useState("");
    const [toDate, setToDate] = useState("");
    const [apiUrl, setApiUrl] = useState("");
    const [apiUrl1, setApiUrl1] = useState("");
    const [incomeUrl, setIncomeUrl] = useState("");
    const [fetched, setFetched] = useState(false);
    const [categoryFilter, setCategoryFilter] = useState("All");

    const isSidebarOpen = useSidebar();
    const currentusers = JSON.parse(localStorage.getItem("rootfinuser")) || {};

    const handleFetch = () => {
        if (!fromDate || !toDate) {
            alert("Please select both From and To dates.");
            return;
        }
        const baseUrl1 = "https://rentalapi.rootments.live/api/GetBooking";
        const updatedApiUrl = `${baseUrl1}/GetBookingList?LocCode=${currentusers.locCode}&DateFrom=${fromDate}&DateTo=${toDate}`;
        const updatedApiUrl1 = `${baseUrl1}/GetRentoutList?LocCode=${currentusers.locCode}&DateFrom=${fromDate}&DateTo=${toDate}`;
        setApiUrl(updatedApiUrl);
        setApiUrl1(updatedApiUrl1);
        // The timestamp makes every click on Fetch Data reload, even for the same dates
        setIncomeUrl(`${baseUrl.baseUrl}user/Getpayment?LocCode=${currentusers.locCode}&DateFrom=${fromDate}&DateTo=${toDate}&t=${Date.now()}`);
        setFetched(true);
    };

    const fetchOptions = useMemo(() => ({}), []);
    const { data, loading: loadingBooking } = useFetch(apiUrl, fetchOptions);
    const { data: data1, loading: loadingRentout } = useFetch(apiUrl1, fetchOptions);
    const { data: incomeData, loading: loadingIncome, error: incomeError } = useFetch(incomeUrl, INCOME_FETCH_OPTIONS);
    const loading = loadingBooking || loadingRentout || loadingIncome;

    const bookingTransactions = useMemo(() => {
        return (data?.dataSet?.data || []).map(transaction => ({
            ...transaction,
            date: transaction.bookingDate || transaction.date || "",
            invoiceNo: transaction.invoiceNo || transaction.locCode || "-",
            customerName: transaction.customerName || "-",
            Category: "Booking",
            SubCategory: "Advance",
            quantity: Number(transaction.quantity) || 0,
            billValue: parseFloat(transaction.invoiceAmount || transaction.totalAmount || 0) || 0,
            amount: parseInt(transaction.bookingBankAmount || 0, 10) + parseInt(transaction.bookingUPIAmount || 0, 10) + parseInt(transaction.bookingCashAmount || 0, 10),
        }));
    }, [data]);

    const rentOutTransactions = useMemo(() => {
        return (data1?.dataSet?.data || []).map(transaction => {
            const upi = parseInt(transaction.rentoutUPIAmount || 0, 10);
            const bank = parseInt(transaction.rentoutBankAmount || 0, 10);
            const cash = parseInt(transaction.rentoutCashAmount || 0, 10);
            const sec = parseInt(transaction.securityAmount || 0, 10);
            const netRentout = (upi + bank + cash) - sec;
            return {
                ...transaction,
                date: transaction.rentOutDate || transaction.date || "",
                invoiceNo: transaction.invoiceNo || transaction.locCode || "-",
                customerName: transaction.customerName || "-",
                Category: "Rent Out",
                SubCategory: "Balance Payable",
                quantity: Number(transaction.quantity) || 0,
                billValue: parseFloat(transaction.invoiceAmount || transaction.totalAmount || 0) || 0,
                amount: netRentout >= 0 ? netRentout : 0,
            };
        });
    }, [data1]);

    // Sales invoices, their returns, and entries made on the Income page.
    // Creating an invoice also saves a transaction, so one request returns them all.
    const incomeTransactions = useMemo(() => {
        if (incomeError) return [];
        return (incomeData?.data || []).flatMap((t) => {
            const type = (t.type || "").toLowerCase().trim();
            const category = (t.category || "").toLowerCase().trim();
            const invoiceNo = t.invoiceNo || "";
            const isReturn = /^(RTN|RET)-/i.test(invoiceNo)
                || (/^INV-/i.test(invoiceNo) && ["return", "refund", "cancel"].includes(type));
            // Income page entries never have a customer name; invoices do
            const isSale = !isReturn && type === "income" && (/^INV-/i.test(invoiceNo) || !!t.customerName);
            // Bank to Cash only moves the store's own money, it is not revenue
            const isIncomeEntry = !isReturn && !isSale && type === "income" && category !== "bank to cash";
            if (!isReturn && !isSale && !isIncomeEntry) return [];

            // Returns take money, quantity and bill value back out of the totals
            const signed = (value) => (isReturn ? -Math.abs(Number(value) || 0) : Number(value) || 0);
            return [{
                date: t.date || "",
                dateOnly: true,
                invoiceNo: invoiceNo || "-",
                customerName: t.customerName || "-",
                Category: isReturn ? "Sales Return" : isSale ? "Sales" : "Income",
                SubCategory: toTitleCase(isIncomeEntry ? t.category : t.subCategory || t.category) || "-",
                quantity: signed(t.quantity),
                billValue: isIncomeEntry ? 0 : signed(t.billValue),
                amount: signed(t.amount),
                notABill: !isSale,
            }];
        });
    }, [incomeData, incomeError]);

    const allTransactions = useMemo(() => {
        const list = [...rentOutTransactions, ...bookingTransactions, ...incomeTransactions];
        return list.sort((a, b) => {
            const dateA = new Date(a.date).getTime() || 0;
            const dateB = new Date(b.date).getTime() || 0;
            return dateA - dateB;
        });
    }, [rentOutTransactions, bookingTransactions, incomeTransactions]);

    const filteredTransactions = useMemo(() => {
        if (categoryFilter === "All") return allTransactions;
        return allTransactions.filter(t => t.Category === categoryFilter);
    }, [allTransactions, categoryFilter]);

    const filteredTotal = useMemo(() => {
        return filteredTransactions.reduce((sum, item) => sum + (item.amount || 0), 0);
    }, [filteredTransactions]);

    // Bill Count / Quantity / Bill Value totals count each bill once: the same
    // invoice can show up as both its Booking (advance) and its Rent Out (balance)
    const billTotals = useMemo(() => {
        const seen = new Set();
        let bills = 0, quantity = 0, billValue = 0;
        filteredTransactions.forEach((t) => {
            if (t.notABill) {
                quantity += t.quantity || 0;
                billValue += t.billValue || 0;
                return;
            }
            const key = t.invoiceNo && t.invoiceNo !== "-" ? t.invoiceNo : null;
            if (key && seen.has(key)) return;
            if (key) seen.add(key);
            bills += 1;
            quantity += t.quantity || 0;
            billValue += t.billValue || 0;
        });
        return { bills, quantity, billValue };
    }, [filteredTransactions]);

    const formatNumber = (num) => {
        if (!num) return "0";
        return new Intl.NumberFormat('en-IN').format(num);
    };

    const formatDate = (dateString, dateOnly = false) => {
        if (!dateString) return "-";
        const d = new Date(dateString);
        if (isNaN(d)) return dateString;
        const datePart = d.toLocaleDateString("en-GB", { day: '2-digit', month: 'short', year: 'numeric' });
        if (dateOnly) return datePart;
        const timePart = d.toLocaleTimeString("en-US", { hour: '2-digit', minute: '2-digit', hour12: true }).toLowerCase();
        return (
            <div className="flex flex-col leading-tight">
                <span>{datePart}</span>
                <span className="text-[11px] text-gray-400 mt-0.5">{timePart}</span>
            </div>
        );
    };

    const formatDateCSV = (dateString) => {
        if (!dateString) return "-";
        const d = new Date(dateString);
        if (isNaN(d)) return dateString;
        return d.toLocaleDateString("en-GB", { day: '2-digit', month: 'short', year: 'numeric' });
    };

    const handleExportCSV = () => {
        if (filteredTransactions.length === 0) return;
        const csvRows = [['Date', 'Invoice No.', 'Customer Name', 'Category', 'Subcategory', 'Bill Count', 'Quantity', 'Bill Value', 'Income']];
        filteredTransactions.forEach(item => {
            csvRows.push([formatDateCSV(item.date), item.invoiceNo || "-", item.customerName || "-", item.Category, item.SubCategory, item.notABill ? 0 : 1, item.quantity || 0, item.billValue || 0, item.amount || 0]);
        });
        csvRows.push(['TOTAL', '', '', '', '', billTotals.bills, billTotals.quantity, billTotals.billValue, filteredTotal]);
        const csvContent = "data:text/csv;charset=utf-8," + csvRows.map(e => e.join(",")).join("\n");
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", `Revenue_Report_${fromDate}_to_${toDate}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const handlePrintPDF = () => {
        const element = document.getElementById('report-table-container');
        const opt = {
            margin: 0.5,
            filename: `Revenue_Report_${fromDate}_to_${toDate}.pdf`,
            image: { type: 'jpeg', quality: 0.98 },
            html2canvas: { scale: 2 },
            jsPDF: { unit: 'in', format: 'letter', orientation: 'landscape' }
        };
        html2pdf().set(opt).from(element).save();
    };

    return (
        <>
            <Helmet>
                <title>Revenue Report | RootFin</title>
            </Helmet>

            <Header title="Revenue Report" />
            <div className={`transition-all duration-300 min-h-screen bg-white ${isSidebarOpen ? 'ml-[240px]' : 'ml-0'}`}>

                {/* Filter Bar */}
                <div className="flex items-end justify-between px-6 py-5 border-b border-gray-100">
                    <div className="flex items-end gap-4">
                        <div className="flex flex-col gap-1">
                            <label className="text-[12px] font-medium text-gray-500">From Date</label>
                            <div className="relative">
                                <input
                                    type="date"
                                    value={fromDate}
                                    onChange={(e) => setFromDate(e.target.value)}
                                    className="w-[155px] h-[40px] border border-gray-300 rounded-md pl-3 pr-10 text-sm text-gray-700 focus:outline-none focus:border-purple-500 transition-colors bg-white z-10"
                                />
                                
                            </div>
                        </div>

                        <div className="flex flex-col gap-1">
                            <label className="text-[12px] font-medium text-gray-500">To Date</label>
                            <div className="relative">
                                <input
                                    type="date"
                                    value={toDate}
                                    onChange={(e) => setToDate(e.target.value)}
                                    className="w-[155px] h-[40px] border border-gray-300 rounded-md pl-3 pr-10 text-sm text-gray-700 focus:outline-none focus:border-purple-500 transition-colors bg-white z-10"
                                />
                                
                            </div>
                        </div>

                        <button
                            onClick={handleFetch}
                            disabled={loading}
                            className="h-[40px] px-7 bg-[#a855f7] hover:bg-[#9333ea] active:bg-[#7e22ce] text-white text-sm font-semibold rounded-md transition-colors flex items-center justify-center disabled:opacity-60 shadow-sm"
                        >
                            {loading ? (
                                <>
                                    <svg className="animate-spin h-4 w-4 mr-2" viewBox="0 0 24 24" fill="none">
                                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                                    </svg>
                                    Fetching...
                                </>
                            ) : 'Fetch Data'}
                        </button>

                        <div className="flex flex-col gap-1">
                            <label className="text-[12px] font-medium text-gray-500">Category</label>
                            <select
                                value={categoryFilter}
                                onChange={(e) => setCategoryFilter(e.target.value)}
                                className="w-[155px] h-[40px] border border-gray-300 rounded-md px-3 text-sm text-gray-700 focus:outline-none focus:border-purple-500 transition-colors bg-white cursor-pointer"
                            >
                                <option value="All">All</option>
                                <option value="Booking">Booking</option>
                                <option value="Rent Out">Rent Out</option>
                                <option value="Sales">Sales</option>
                                <option value="Sales Return">Sales Return</option>
                                <option value="Income">Income</option>
                            </select>
                        </div>
                    </div>

                    <div className="flex items-center gap-3">
                        <button
                            onClick={handleExportCSV}
                            disabled={filteredTransactions.length === 0}
                            className="h-[38px] px-5 border border-gray-300 bg-gray-100 hover:bg-gray-200 text-gray-800 text-[13px] font-medium rounded-lg transition-colors flex items-center gap-2 disabled:opacity-40 shadow-sm"
                        >
                            Export CSV <Download size={14} strokeWidth={2} />
                        </button>
                        <button
                            onClick={handlePrintPDF}
                            disabled={filteredTransactions.length === 0}
                            className="h-[38px] px-5 border border-gray-300 bg-gray-100 hover:bg-gray-200 text-gray-800 text-[13px] font-medium rounded-lg transition-colors flex items-center gap-2 disabled:opacity-40 shadow-sm"
                        >
                            Print PDF <Printer size={14} strokeWidth={2} />
                        </button>
                    </div>
                </div>

                {/* Table */}
                {incomeError && !loading && (
                    <p className="px-6 mt-4 text-sm text-red-600">Could not load sales invoices and income entries. Click Fetch Data to try again.</p>
                )}
                <div id="report-table-container" className="px-6 pb-12 mt-5">
                    <div className="border border-gray-200 overflow-hidden">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="bg-[#1a1f2e]">
                                    <th className="px-5 py-3 text-left text-[11px] font-semibold tracking-widest text-white uppercase">Date</th>
                                    <th className="px-5 py-3 text-left text-[11px] font-semibold tracking-widest text-white uppercase">Invoice No.</th>
                                    <th className="px-5 py-3 text-left text-[11px] font-semibold tracking-widest text-white uppercase">Customer Name</th>
                                    <th className="px-5 py-3 text-left text-[11px] font-semibold tracking-widest text-white uppercase">Category</th>
                                    <th className="px-5 py-3 text-left text-[11px] font-semibold tracking-widest text-white uppercase">Subcategory</th>
                                    <th className="px-5 py-3 text-right text-[11px] font-semibold tracking-widest text-white uppercase">Bill Count</th>
                                    <th className="px-5 py-3 text-right text-[11px] font-semibold tracking-widest text-white uppercase">Quantity</th>
                                    <th className="px-5 py-3 text-right text-[11px] font-semibold tracking-widest text-white uppercase">Bill Value</th>
                                    <th className="px-5 py-3 text-right text-[11px] font-semibold tracking-widest text-white uppercase">Income</th>
                                </tr>
                            </thead>
                            <tbody>
                                {loading ? (
                                    <tr>
                                        <td colSpan="9" className="px-5 py-14 text-center text-gray-400 text-sm">
                                            <div className="flex flex-col items-center gap-2">
                                                <svg className="animate-spin h-6 w-6 text-purple-500" viewBox="0 0 24 24" fill="none">
                                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                                                </svg>
                                                <span>Fetching data...</span>
                                            </div>
                                        </td>
                                    </tr>
                                ) : filteredTransactions.length > 0 ? (
                                    filteredTransactions.map((transaction, index) => (
                                        <tr key={index} className="border-b border-gray-100 hover:bg-gray-50 transition-colors bg-white">
                                            <td className="px-5 py-[14px] text-gray-700 whitespace-nowrap align-top">
                                                {formatDate(transaction.date, transaction.dateOnly)}
                                            </td>
                                            <td className="px-5 py-[14px] text-gray-700 whitespace-nowrap">
                                                {transaction.invoiceNo}
                                            </td>
                                            <td className="px-5 py-[14px] text-gray-700 whitespace-nowrap">
                                                {transaction.customerName}
                                            </td>
                                            <td className="px-5 py-[14px] text-gray-700 whitespace-nowrap">
                                                {transaction.Category}
                                            </td>
                                            <td className="px-5 py-[14px] text-gray-700 whitespace-nowrap">
                                                {transaction.SubCategory}
                                            </td>
                                            <td className="px-5 py-[14px] text-gray-700 whitespace-nowrap text-right">{transaction.notABill ? 0 : 1}</td>
                                            <td className="px-5 py-[14px] text-gray-700 whitespace-nowrap text-right">
                                                {formatNumber(transaction.quantity)}
                                            </td>
                                            <td className="px-5 py-[14px] text-gray-700 whitespace-nowrap text-right">
                                                {formatNumber(transaction.billValue)}
                                            </td>
                                            <td className="px-5 py-[14px] text-gray-700 whitespace-nowrap text-right">
                                                {formatNumber(transaction.amount)}
                                            </td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td colSpan="9" className="px-5 py-14 text-center text-gray-400 text-sm">
                                            {!fetched
                                                ? "Select a date range and click Fetch Data"
                                                : "No transactions found for the selected range"}
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                            {filteredTransactions.length > 0 && (
                                <tfoot>
                                    <tr className="bg-[#f3f4f6] border-t border-gray-200">
                                        <td colSpan="5" className="px-5 py-4 text-sm font-bold text-gray-800">
                                            Total
                                        </td>
                                        <td className="px-5 py-4 text-sm font-bold text-gray-800 text-right">
                                            {formatNumber(billTotals.bills)}
                                        </td>
                                        <td className="px-5 py-4 text-sm font-bold text-gray-800 text-right">
                                            {formatNumber(billTotals.quantity)}
                                        </td>
                                        <td className="px-5 py-4 text-sm font-bold text-gray-800 text-right">
                                            {formatNumber(billTotals.billValue)}
                                        </td>
                                        <td className="px-5 py-4 text-sm font-bold text-gray-800 text-right">
                                            {formatNumber(filteredTotal)}
                                        </td>
                                    </tr>
                                </tfoot>
                            )}
                        </table>
                    </div>
                </div>
            </div>
        </>
    );
};

export default Revenuereport;
