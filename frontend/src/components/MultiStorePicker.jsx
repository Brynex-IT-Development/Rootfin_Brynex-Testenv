import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";

// Checklist dropdown for the dashboard's "Multiple Stores" filter.
// groups: [{ label, stores: [{ locCode, locName }] }]; value: array of locCodes.
// Built from divs/labels rather than <button>s: a global button style in
// index.css would override the borders and layout here.
const MultiStorePicker = ({ groups, value, onChange }) => {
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

  const allCodes = groups.flatMap((g) => g.stores.map((s) => s.locCode));
  const selected = new Set(value);
  const toggle = (code) => {
    const next = new Set(selected);
    if (next.has(code)) next.delete(code); else next.add(code);
    onChange(allCodes.filter((c) => next.has(c)));
  };

  const label =
    value.length === 0 ? "Select stores"
      : value.length === 1 ? groups.flatMap((g) => g.stores).find((s) => s.locCode === value[0])?.locName || "1 store"
        : `${value.length} stores`;

  return (
    <div ref={ref} className="relative">
      <div
        role="button"
        tabIndex={0}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setOpen((o) => !o); } }}
        className={`flex items-center justify-between gap-2 bg-white border rounded-lg px-3 h-[42px] cursor-pointer select-none ${open ? "border-purple-400 ring-1 ring-purple-300" : "border-gray-200"}`}
        style={{ minWidth: "170px" }}
      >
        <span className={`text-[14px] font-medium ${value.length ? "text-gray-800" : "text-gray-400"}`}>{label}</span>
        <ChevronDown size={16} className={`text-gray-400 transition-transform ${open ? "rotate-180" : ""}`} />
      </div>

      {open && (
        <div className="absolute right-0 z-40 mt-2 w-64 max-h-80 overflow-y-auto rounded-xl border border-gray-200 bg-white p-2 shadow-lg">
          <div className="flex items-center justify-between px-2 pb-2 mb-1 border-b border-gray-100 text-[12px] font-semibold">
            <span role="button" tabIndex={0} className="text-purple-600 hover:text-purple-800 cursor-pointer"
              onClick={() => onChange(allCodes)} onKeyDown={(e) => { if (e.key === "Enter") onChange(allCodes); }}>
              Select all
            </span>
            <span role="button" tabIndex={0} className="text-gray-400 hover:text-gray-700 cursor-pointer"
              onClick={() => onChange([])} onKeyDown={(e) => { if (e.key === "Enter") onChange([]); }}>
              Clear
            </span>
          </div>
          {groups.filter((g) => g.stores.length > 0).map((g) => (
            <div key={g.label} className="mb-1">
              <p className="px-2 pt-2 pb-1 text-[10px] font-semibold uppercase tracking-widest text-gray-400">{g.label}</p>
              {g.stores.map((s) => (
                <label key={s.locCode} className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-[13px] text-gray-700 hover:bg-gray-50 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selected.has(s.locCode)}
                    onChange={() => toggle(s.locCode)}
                    className="w-4 h-4 accent-[#a855f7]"
                  />
                  {s.locName}
                </label>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default MultiStorePicker;
