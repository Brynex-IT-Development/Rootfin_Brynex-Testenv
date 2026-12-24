import { useEffect, useRef, useState } from "react";
import { BsBank2 } from "react-icons/bs";
import { ChevronDown, Check, Plus } from "lucide-react";
import { bankAccountLabel } from "../data/bankAccounts.js";

// Bank account dropdown that puts the selected store's own bank first,
// highlighted, and lists the other accounts greyed out with a "+": they can
// still be picked when the money went to a different account.
// options: [{ value, label }]; storeBank: the store's bank name ("" = none set).
const StoreBankSelect = ({ value, onChange, options, storeBank, placeholder = "Select Bank Account" }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const norm = (s) => String(s || "").trim().replace(/\s+/g, " ").toLowerCase();
  const storeKey = norm(storeBank);
  const storeOption = storeKey
    ? options.find((o) => norm(o.value) === storeKey) || { value: storeBank.trim(), label: bankAccountLabel(storeBank) }
    : null;
  const others = storeOption ? options.filter((o) => norm(o.value) !== norm(storeOption.value)) : options;

  const selected = options.find((o) => o.value === value) || (storeOption?.value === value ? storeOption : null);
  const pick = (v) => { onChange(v); setOpen(false); };

  return (
    <div ref={ref} className="relative w-full">
      <div
        role="button"
        tabIndex={0}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setOpen((o) => !o); } }}
        className={`w-full flex items-center rounded-xl border bg-white pl-11 pr-10 py-3 text-left text-[15px] cursor-pointer focus:outline-none ${open ? "border-[#a855f7] ring-1 ring-[#a855f7]" : "border-gray-200"}`}
      >
        <BsBank2 size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
        <span className={selected ? "text-gray-900" : "text-gray-400"}>{selected ? selected.label : placeholder}</span>
        {selected && storeOption && selected.value === storeOption.value && (
          <span className="ml-2 rounded-md bg-[#f3e8ff] px-2 py-0.5 text-[11px] font-semibold text-[#9333ea]">Store bank</span>
        )}
        <ChevronDown size={18} className={`pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 transition-transform ${open ? "rotate-180" : ""}`} />
      </div>

      {open && (
        <div role="listbox" className="absolute z-30 mt-2 w-full max-h-72 overflow-y-auto rounded-xl border border-gray-200 bg-white p-1.5 shadow-lg">
          {storeOption && (
            <>
              <div
                role="option"
                tabIndex={0}
                aria-selected={value === storeOption.value}
                onClick={() => pick(storeOption.value)}
                onKeyDown={(e) => { if (e.key === "Enter") pick(storeOption.value); }}
                className="w-full flex items-center justify-between gap-2 rounded-lg border-2 border-[#c084fc] bg-[#faf5ff] px-3 py-2.5 text-left cursor-pointer hover:bg-[#f3e8ff]"
              >
                <span className="flex items-center gap-2 text-[14px] font-semibold text-[#7e22ce]">
                  <BsBank2 size={14} /> {storeOption.label}
                  <span className="rounded-md bg-white px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#9333ea]">Store bank</span>
                </span>
                {value === storeOption.value && <Check size={16} className="text-[#9333ea] shrink-0" />}
              </div>
              {others.length > 0 && (
                <p className="px-3 pt-3 pb-1 text-[10px] font-semibold uppercase tracking-widest text-gray-400">Other banks</p>
              )}
            </>
          )}
          {!storeOption && (
            <p className="px-3 pt-2 pb-1 text-[11px] text-gray-400">No bank set for this store</p>
          )}
          {others.map((o) => {
            const isSel = o.value === value;
            return (
              <div
                key={o.value}
                role="option"
                tabIndex={0}
                aria-selected={isSel}
                onClick={() => pick(o.value)}
                onKeyDown={(e) => { if (e.key === "Enter") pick(o.value); }}
                className={`group w-full flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-[14px] cursor-pointer hover:bg-gray-50 ${
                  isSel ? "text-gray-900 font-medium bg-gray-50" : storeOption ? "text-gray-400 hover:text-gray-700" : "text-gray-700"
                }`}
              >
                <span>{o.label}</span>
                {isSel ? (
                  <Check size={16} className="text-[#9333ea] shrink-0" />
                ) : storeOption ? (
                  <Plus size={15} className="shrink-0 text-gray-300 group-hover:text-[#9333ea]" />
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default StoreBankSelect;
