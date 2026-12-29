import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, ChevronDown } from "lucide-react";
import baseUrl from "../api/api.js";
import { useSidebar } from "../hooks/useSidebar.js";
import useLedgerLocations from "../hooks/useLedgerLocations.js";

// Note: index.css forces every non-submit <button> to display:inline-block and
// inherit font-size; the "!" utilities (flex!, text-sm!) below win over that.

const inputClass =
  "w-full h-12 px-4 rounded-xl border border-gray-200 bg-white text-[15px] font-medium text-gray-800 placeholder:text-gray-400 placeholder:font-normal focus:outline-none focus:border-[#9B48D7] focus:ring-4 focus:ring-purple-500/10 hover:border-gray-300 transition-all duration-200 shadow-2xs";
const selectClass = `${inputClass} pr-10 appearance-none cursor-pointer`;
const labelClass = "block text-sm font-medium text-gray-700 mb-2";

const Required = () => <span className="text-red-500 ml-0.5">*</span>;

const AddInvestor = () => {
  const navigate = useNavigate();
  const isSidebarOpen = useSidebar();
  const locations = useLedgerLocations();

  const [investorCode, setInvestorCode] = useState("");
  const [investmentDate, setInvestmentDate] = useState("");
  const [storeName, setStoreName] = useState("");
  const [name, setName] = useState("");
  const [investment, setInvestment] = useState("");
  const [capitalPercent, setCapitalPercent] = useState("");

  // Existing investments, so an existing Investor ID adds another investment for
  // that person (same or another store) under the same ID and name.
  const [investors, setInvestors] = useState([]);

  const [generating, setGenerating] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState(null);

  useEffect(() => {
    const load = async () => {
      try {
        let res = await fetch(`${baseUrl.baseUrl}api/investors`);
        if (res.status === 404) res = await fetch(`${baseUrl.baseUrl}user/investors`);
        if (!res.ok) return;
        const json = await res.json();
        setInvestors(Array.isArray(json?.data) ? json.data : []);
      } catch (err) {
        console.warn("Could not load investors:", err);
      }
    };
    load();
  }, []);

  // One entry per Investor ID, with the stores already invested in
  const investorsByCode = useMemo(() => {
    const map = new Map();
    investors.forEach((i) => {
      const entry = map.get(i.investorCode) || { code: i.investorCode, name: i.name, stores: [] };
      if (!entry.stores.some((st) => st.storeName === i.storeName)) {
        entry.stores.push({ storeName: i.storeName, locCode: String(i.locCode || "") });
      }
      map.set(i.investorCode, entry);
    });
    return map;
  }, [investors]);

  const existing = investorsByCode.get(investorCode.trim()) || null;
  const investedLocCodes = new Set(existing ? existing.stores.map((st) => st.locCode) : []);
  // An existing investor keeps their name
  const investorName = existing ? existing.name : name;

  const generateCode = async () => {
    setGenerating(true);
    try {
      const res = await fetch(`${baseUrl.baseUrl}api/investors/next-code`);
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.data) setInvestorCode(json.data);
      else setStatusMessage({ type: "error", text: json?.message || "Could not generate an Investor ID." });
    } catch (err) {
      console.error(err);
      setStatusMessage({ type: "error", text: "Network error: could not generate an Investor ID." });
    } finally {
      setGenerating(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatusMessage(null);

    const fail = (text) => setStatusMessage({ type: "error", text });
    if (!investorCode.trim()) return fail("Please enter an Investor ID or click Auto.");
    if (!investmentDate) return fail("Please select the Investment Date.");
    if (!storeName) return fail("Please select a Store / Location.");
    if (!investorName.trim()) return fail("Please enter the Investor Name.");
    if (!(parseFloat(investment) > 0)) return fail("Please enter a valid Investment Amount.");
    const percent = parseFloat(capitalPercent);
    if (capitalPercent === "" || isNaN(percent) || percent < 0 || percent > 100) {
      return fail("Capital % must be between 0 and 100.");
    }

    const loc = locations.find((l) => l.locName === storeName);

    setIsSubmitting(true);
    let saved = false;
    try {
      const res = await fetch(`${baseUrl.baseUrl}api/investors`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          investorCode: investorCode.trim(),
          name: investorName.trim(),
          storeName,
          locCode: loc ? loc.locCode : "",
          investmentDate,
          investment: parseFloat(investment),
          capitalPercent: percent,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        fail(json?.message || "Failed to save investor.");
        return;
      }
      saved = true;
      setStatusMessage({
        type: "success",
        text: existing
          ? `Investment in ${storeName} added for ${json.data?.investorCode}.`
          : `Investor ${json.data?.investorCode} saved.`,
      });
      setTimeout(() => navigate("/ledgers/investor"), 600);
    } catch (err) {
      console.error(err);
      fail("Network error: Failed to save investor.");
    } finally {
      // Stay disabled after saving, so a second click cannot add the investment twice
      if (!saved) setIsSubmitting(false);
    }
  };

  const handleCancel = () => navigate("/ledgers/investor");

  return (
    <div className={`min-h-screen bg-[#FAFAFB] transition-all duration-300 ${isSidebarOpen ? "md:ml-64 ml-0" : "ml-0"}`}>
      <div className="w-full px-6 sm:px-10 py-8">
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
            <span className="text-gray-500 font-medium">Investor Ledger</span>
            <span className="text-gray-400">/</span>
            <span className="text-gray-900 font-semibold">Add new Investor</span>
          </nav>
        </div>

        {statusMessage && (
          <div
            className={`mb-6 p-4 rounded-xl flex items-center justify-between text-sm font-medium border shadow-xs ${
              statusMessage.type === "success"
                ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                : "bg-red-50 text-red-800 border-red-200"
            }`}
          >
            <span>{statusMessage.text}</span>
            <button
              type="button"
              onClick={() => setStatusMessage(null)}
              className="text-xs uppercase font-bold text-gray-500 hover:text-gray-800 cursor-pointer ml-4"
            >
              Dismiss
            </button>
          </div>
        )}

        <div className="bg-white rounded-2xl border border-gray-200 shadow-xs p-6 sm:p-8">
          <h1 className="text-lg font-bold text-gray-900 uppercase mb-6">Add New Investor</h1>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {/* Investor ID */}
              <div>
                <label htmlFor="inv-code" className={labelClass}>
                  Investor ID<Required />
                </label>
                <div className="relative">
                  <input
                    id="inv-code"
                    type="text"
                    autoComplete="off"
                    placeholder="Click Auto, or pick an existing investor"
                    list="existing-investors"
                    value={investorCode}
                    onChange={(e) => setInvestorCode(e.target.value.toUpperCase())}
                    className={`${inputClass} pr-20`}
                  />
                  <button
                    type="button"
                    onClick={generateCode}
                    disabled={generating}
                    className="absolute right-2 top-1/2 -translate-y-1/2 px-3 py-1.5 rounded-lg bg-[#9B48D7] hover:bg-[#8B38C7] text-white text-xs! font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {generating ? "..." : "Auto"}
                  </button>
                  <datalist id="existing-investors">
                    {[...investorsByCode.values()].map((inv) => (
                      <option key={inv.code} value={inv.code}>
                        {`${inv.name} · ${inv.stores.map((st) => st.storeName).join(", ")}`}
                      </option>
                    ))}
                  </datalist>
                </div>
                {existing ? (
                  <p className="mt-1.5 text-xs text-[#9B48D7]">
                    Existing investor: <span className="font-semibold">{existing.name}</span> · Invested in{" "}
                    {existing.stores.map((st) => st.storeName).join(", ")}. Pick a store to add another investment.
                  </p>
                ) : (
                  <p className="mt-1.5 text-xs text-gray-400">
                    Same investor investing again? Use their existing Investor ID.
                  </p>
                )}
              </div>

              {/* Investment Date */}
              <div>
                <label htmlFor="inv-date" className={labelClass}>
                  Investment Date<Required />
                </label>
                <input
                  id="inv-date"
                  type="date"
                  value={investmentDate}
                  onChange={(e) => setInvestmentDate(e.target.value)}
                  className={inputClass}
                />
              </div>

              {/* Store / Location */}
              <div>
                <label htmlFor="inv-store" className={labelClass}>
                  Store / Location<Required />
                </label>
                <div className="relative">
                  <select id="inv-store" value={storeName} onChange={(e) => setStoreName(e.target.value)} className={selectClass}>
                    <option value="">Select store or location</option>
                    {locations.map((loc) => {
                      const invested = investedLocCodes.has(String(loc.locCode));
                      return (
                        <option key={loc.locCode} value={loc.locName}>
                          {loc.locName}{invested ? " (already invested)" : ""}
                        </option>
                      );
                    })}
                  </select>
                  <ChevronDown size={16} className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none" />
                </div>
              </div>

              {/* Investor Name */}
              <div>
                <label htmlFor="inv-name" className={labelClass}>
                  Investor Name<Required />
                </label>
                <input
                  id="inv-name"
                  type="text"
                  autoComplete="off"
                  placeholder="Enter investor name"
                  value={investorName}
                  onChange={(e) => setName(e.target.value)}
                  readOnly={Boolean(existing)}
                  title={existing ? "Same name as the existing investor" : undefined}
                  className={`${inputClass} ${existing ? "bg-gray-50! cursor-not-allowed" : ""}`}
                />
              </div>

              {/* Investment Amount */}
              <div>
                <label htmlFor="inv-amount" className={labelClass}>
                  Investment Amount (₹)<Required />
                </label>
                <input
                  id="inv-amount"
                  type="number"
                  step="any"
                  min="0"
                  placeholder="Enter investment amount"
                  value={investment}
                  onChange={(e) => setInvestment(e.target.value)}
                  className={inputClass}
                />
              </div>

              {/* Capital % */}
              <div>
                <label htmlFor="inv-percent" className={labelClass}>
                  Capital (%)<Required />
                </label>
                <input
                  id="inv-percent"
                  type="number"
                  step="any"
                  min="0"
                  max="100"
                  placeholder="Enter capital percentage"
                  value={capitalPercent}
                  onChange={(e) => setCapitalPercent(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={handleCancel}
                className="px-6 py-2.5 rounded-xl bg-[#EFEFEF] hover:bg-gray-200 text-gray-800 font-semibold text-sm! transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-6 py-2.5 rounded-xl bg-[#9B48D7] hover:bg-[#8B38C7] text-white font-semibold text-sm transition-all shadow-xs cursor-pointer disabled:opacity-50"
              >
                {isSubmitting ? "Saving..." : "Save Investment Details"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default AddInvestor;
