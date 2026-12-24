import { useState } from "react";
import { IndianRupee, CalendarDays, X } from "lucide-react";
import baseUrl from "../api/api";
import BankAccountPicker from "./BankAccountPicker.jsx";

// Today as YYYY-MM-DD in local time (toISOString shifts dates back a day in IST)
const localToday = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const fieldBox =
  "relative w-full h-12 flex items-center rounded-xl border border-gray-200 bg-white px-3.5 transition-all duration-200 focus-within:border-[#9B48D7] focus-within:ring-4 focus-within:ring-purple-500/10 hover:border-gray-300";
const labelCls = "block text-xs font-semibold text-gray-700 tracking-wide mb-2 uppercase";

// Bank to Bank Transfer on Record Expense → New Entry. Money moves between two of
// the company's own bank accounts, so it's saved with type "bank transfer" and
// 0 in the cash / bank / upi columns: it isn't income or expense and doesn't
// change any store's totals. The amount and both accounts are kept on the record.
const BankTransferForm = ({ onStatus, onCancel, canAdd, createdBy, locCode, isAdminLevel }) => {
  const [fromBank, setFromBank] = useState("");
  const [toBank, setToBank] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(localToday);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const reset = () => {
    setFromBank("");
    setToBank("");
    setAmount("");
    setDate(localToday());
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    onStatus(null);

    if (!fromBank) return onStatus({ type: "error", text: "Please select the From Bank." });
    if (!toBank) return onStatus({ type: "error", text: "Please select the To Bank." });
    if (fromBank === toBank) return onStatus({ type: "error", text: "From Bank and To Bank must be different." });
    if (!amount || parseFloat(amount) <= 0) return onStatus({ type: "error", text: "Please enter a valid Amount." });
    if (!date) return onStatus({ type: "error", text: "Please select the Date." });
    if (date > localToday()) return onStatus({ type: "error", text: "The Date can't be in the future." });

    setIsSubmitting(true);
    try {
      const res = await fetch(`${baseUrl.baseUrl}user/createPayment`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "bank transfer",
          category: "Bank to Bank",
          remark: `Bank to Bank Transfer: ${fromBank} → ${toBank}`,
          amount: String(amount),
          cash: "0",
          bank: "0",
          upi: "0",
          paymentMethod: "bank",
          bankAccount: fromBank,
          toBankAccount: toBank,
          date,
          locCode,
          isAdminLevel,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        onStatus({ type: "error", text: json?.message || "Failed to save transfer." });
      } else {
        onStatus({ type: "success", text: "Bank to Bank Transfer saved successfully!" });
        reset();
      }
    } catch (err) {
      console.error(err);
      onStatus({ type: "error", text: "Network error: Failed to save transfer." });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        <div>
          <label className={labelCls}>
            From Bank <span className="text-red-500 font-bold">*</span>
          </label>
          <BankAccountPicker
            value={fromBank}
            onChange={setFromBank}
            canAdd={canAdd}
            createdBy={createdBy}
            placeholder="Select From Bank"
          />
        </div>

        <div>
          <label className={labelCls}>
            To Bank <span className="text-red-500 font-bold">*</span>
          </label>
          <BankAccountPicker
            value={toBank}
            onChange={setToBank}
            canAdd={canAdd}
            createdBy={createdBy}
            placeholder="Select To Bank"
          />
        </div>

        <div>
          <label className={labelCls}>
            Amount <span className="text-red-500 font-bold">*</span>
          </label>
          <div className={fieldBox}>
            <IndianRupee size={16} className="text-gray-400 shrink-0 select-none mr-2" />
            <input
              type="number"
              step="any"
              min="0.01"
              placeholder="0.00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full h-full bg-transparent text-sm font-semibold text-gray-900 placeholder:text-gray-400 placeholder:font-normal focus:outline-none"
            />
            {amount && (
              <button
                type="button"
                onClick={() => setAmount("")}
                className="p-1 text-gray-300 hover:text-gray-600 rounded-full hover:bg-gray-100 transition-colors shrink-0 ml-1"
                title="Clear amount"
              >
                <X size={13} />
              </button>
            )}
          </div>
        </div>

        <div>
          <label htmlFor="transfer-date" className={labelCls}>
            Date <span className="text-red-500 font-bold">*</span>
          </label>
          <div className={fieldBox}>
            <CalendarDays size={16} className="text-gray-400 shrink-0 select-none mr-2" />
            <input
              id="transfer-date"
              type="date"
              value={date}
              max={localToday()}
              onChange={(e) => setDate(e.target.value)}
              className="w-full h-full bg-transparent text-sm font-semibold text-gray-900 focus:outline-none cursor-pointer"
            />
          </div>
        </div>
      </div>

      <div className="flex items-center gap-3 pt-4">
        <button
          type="submit"
          disabled={isSubmitting}
          className="rounded-xl bg-[#9B48D7] hover:bg-[#8B38C7] text-white px-8 py-2.5 text-sm font-semibold transition-all shadow-xs hover:shadow-sm cursor-pointer disabled:opacity-50 flex items-center gap-2"
        >
          {isSubmitting ? (
            <>
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              <span>Saving...</span>
            </>
          ) : (
            <span>Save Transfer</span>
          )}
        </button>
        <button
          type="button"
          onClick={() => { reset(); onCancel(); }}
          disabled={isSubmitting}
          className="rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 px-7 py-2.5 text-sm font-semibold transition-all cursor-pointer"
        >
          Cancel
        </button>
      </div>
    </form>
  );
};

export default BankTransferForm;
