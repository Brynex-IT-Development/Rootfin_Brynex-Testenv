import { ChevronDown } from "lucide-react";
import MultiStorePicker from "./MultiStorePicker.jsx";
import { splitStoreGroups } from "../data/storeGroups.js";

// Store filter shared by the dashboard and the report pages: All / Direct /
// Franchise / Departments / Multiple Stores, then the single stores by group.
// value: "all" | "stores" | "direct" | "franchise" | "departments" | "multiple" | a locCode.
// locations: the stores this user may pick ({ locCode, locName }).
// multiStores / onMultiChange: the stores ticked for "Multiple Stores".
// showGroups: false hides the group choices (users who only see their own store).
// allLabel: text for "all" (e.g. "All My Stores" for cluster managers).
// showStoresOnly: adds "All Stores" (every store, no departments) under "all".
// chevronClassName: draws a dropdown arrow inside the box (for selects styled appearance-none).
const StoreGroupFilter = ({
  value,
  onChange,
  locations,
  multiStores,
  onMultiChange,
  showGroups = true,
  allLabel = "All Stores",
  showStoresOnly = false,
  disabled = false,
  label = "Store",
  selectClassName = "w-full text-[14px] font-medium text-gray-800 bg-transparent outline-none cursor-pointer",
  boxClassName = "flex items-center bg-white border border-gray-200 rounded-lg px-3 h-[42px]",
  labelClassName = "text-[12px] text-gray-400 mb-2",
  id,
  chevronClassName,
}) => {
  const { direct, franchise, departments } = splitStoreGroups(locations);
  const option = (s) => <option key={s.locCode} value={s.locCode}>{s.locName}</option>;

  return (
    <>
      <div className="flex flex-col">
        {label && <p className={labelClassName}>{label}</p>}
        <div className={boxClassName} style={{ minWidth: "180px" }}>
          <select
            id={id}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className={selectClassName}
            disabled={disabled}
          >
            {showGroups && <option value="all">{allLabel}</option>}
            {showGroups && showStoresOnly && <option value="stores">All Stores</option>}
            {showGroups && direct.length > 0 && <option value="direct">Direct Stores</option>}
            {showGroups && franchise.length > 0 && <option value="franchise">Franchise Stores</option>}
            {showGroups && departments.length > 0 && <option value="departments">Departments</option>}
            {showGroups && locations.length > 1 && <option value="multiple">{showStoresOnly ? "Multiple Stores / Departments…" : "Multiple Stores…"}</option>}
            {direct.length > 0 && <optgroup label="Direct Stores">{direct.map(option)}</optgroup>}
            {franchise.length > 0 && <optgroup label="Franchise Stores">{franchise.map(option)}</optgroup>}
            {departments.length > 0 && <optgroup label="Departments">{departments.map(option)}</optgroup>}
          </select>
          {chevronClassName && <ChevronDown size={14} className={chevronClassName} />}
        </div>
      </div>
      {value === "multiple" && (
        <div className="flex flex-col">
          {label && <p className={labelClassName}>Stores</p>}
          <MultiStorePicker
            groups={[
              { label: "Direct Stores", stores: direct },
              { label: "Franchise Stores", stores: franchise },
              { label: "Departments", stores: departments },
            ]}
            value={multiStores}
            onChange={onMultiChange}
          />
        </div>
      )}
    </>
  );
};

export default StoreGroupFilter;
