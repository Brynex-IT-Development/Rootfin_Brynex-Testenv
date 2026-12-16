import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Plus, X } from "lucide-react";
import { BsBank2 } from "react-icons/bs";
import baseUrl from "../api/api";
import SearchableSelect from "./SearchableSelect.jsx";
import { BANK_ACCOUNTS, fetchBankAccountOptions } from "../data/bankAccounts.js";

const currentUserName = () => {
  try {
    const u = JSON.parse(localStorage.getItem("rootfinuser") || "{}");
    return u.name || u.username || "Admin";
  } catch {
    return "Admin";
  }
};

// Bank account dropdown (the accounts saved under /api/bank-accounts) with a "+"
// that saves a new account to that list and picks it. Used by the Direct / Indirect
// Expenses form and the store pages (Add New Store, Edit User, Existing Users).
// `value` is the account's full saved name; onChange gets the new name ("" = cleared).
const BankAccountPicker = ({
  value,
  onChange,
  canAdd = true,
  createdBy,
  placeholder = "Select Bank Account",
}) => {
  const [options, setOptions] = useState(BANK_ACCOUNTS);
  const [modalOpen, setModalOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const loadOptions = async () => {
    const list = await fetchBankAccountOptions();
    if (list) setOptions(list);
  };

  useEffect(() => {
    loadOptions();
  }, []);

  // A name saved before it was picked from this list (typed in by hand) still shows
  const shownOptions =
    value && !options.some((o) => o.value === value)
      ? [...options, { value, label: `${value} (not in list)` }]
      : options;

  const openModal = () => {
    setError("");
    setNewName("");
    setModalOpen(true);
  };

  const saveNewAccount = async () => {
    setError("");
    const trimmed = newName.trim();
    if (!trimmed) {
      setError("Bank account name cannot be empty.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`${baseUrl.baseUrl}api/bank-accounts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed, createdBy: createdBy || currentUserName() }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.message || "Failed to add bank account.");
        return;
      }
      await loadOptions();
      onChange(json?.data?.name || trimmed);
      setNewName("");
      setModalOpen(false);
    } catch (err) {
      console.error("Error adding bank account:", err);
      setError("Network error: Could not add bank account.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="flex items-center gap-2">
        <div className="flex-1 min-w-0">
          <SearchableSelect
            value={value}
            onChange={onChange}
            options={shownOptions}
            placeholder={placeholder}
            searchPlaceholder="Search bank account..."
            icon={BsBank2}
          />
        </div>
        {canAdd && (
          <button
            type="button"
            onClick={openModal}
            className="w-10 h-10 rounded-full bg-[#8A2BE2] hover:bg-[#7822c9] text-white p-0 shrink-0 shadow-md hover:shadow-lg transition-all cursor-pointer group hover:scale-105 active:scale-95"
            style={{ display: "grid", placeItems: "center" }}
            title="Add new bank account"
          >
            <Plus size={22} strokeWidth={2.7} className="m-auto block" />
          </button>
        )}
      </div>

      {/* Rendered on <body> and without a <form>, so it sits above other pop-ups
          and never submits the store / expense form it is placed in */}
      {modalOpen &&
        createPortal(
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 backdrop-blur-xs p-4 animate-in fade-in duration-200">
            <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-gray-100 scale-in-95 duration-150">
              <div className="flex items-center justify-between pb-3 border-b border-gray-100">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-full bg-[#8A2BE2] text-white" style={{ display: "grid", placeItems: "center" }}>
                    <Plus size={16} strokeWidth={2.8} />
                  </div>
                  <h3 className="text-base font-bold text-gray-900">Add New Bank Account</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg p-1 text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="mt-4 space-y-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 mb-1.5">
                    Bank Account Name / Details <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    autoFocus
                    placeholder="e.g. HDFC Current A/C **1234, Federal Rootments..."
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        e.stopPropagation();
                        if (!saving) saveNewAccount();
                      }
                    }}
                    className="w-full rounded-xl border border-gray-200 px-4 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-[#9B48D7] focus:ring-4 focus:ring-purple-500/10"
                  />
                  <p className="mt-1 text-[11px] text-gray-400">
                    Saved to the bank account list: it shows up in the bank account dropdown for direct and indirect
                    expenses and for stores.
                  </p>
                </div>

                {error && (
                  <div className="rounded-xl bg-red-50 p-3 text-xs font-medium text-red-600 border border-red-200">{error}</div>
                )}

                <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-gray-100">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    disabled={saving}
                    className="rounded-xl px-4 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-100 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={saveNewAccount}
                    disabled={saving || !newName.trim()}
                    className="rounded-xl bg-[#9B48D7] hover:bg-[#8B38C7] text-white px-5 py-2 text-xs font-semibold shadow-xs transition-colors disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
                  >
                    {saving ? "Saving..." : "Save Bank Account"}
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
};

export default BankAccountPicker;
