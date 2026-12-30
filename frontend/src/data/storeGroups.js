// Store groups used by the Store filter on the dashboard and the report pages.
// Departments: Head Office, Office, Production and the two warehouses.
// Franchise stores: G-Perumbavoor, G-Chavakkad. Every other store is a direct store.
// When a store becomes a franchise (or stops being one), change FRANCHISE_CODES here.

export const DEPT_CODES = new Set(["759", "102", "101", "858", "103"]);
export const FRANCHISE_CODES = new Set(["703", "706"]);

export const isDepartment = (locCode) => DEPT_CODES.has(String(locCode));
export const isFranchise = (locCode) => FRANCHISE_CODES.has(String(locCode));
export const isDirectStore = (locCode) => !isDepartment(locCode) && !isFranchise(locCode);

// Filter choices that stand for a group of locations; any other value is one locCode
export const GROUP_FILTERS = {
  all: "All Stores",
  stores: "All Stores", // every store, no departments
  direct: "Direct Stores",
  franchise: "Franchise Stores",
  departments: "Departments",
  multiple: "Multiple Stores",
};
// Name of "all" where it is offered next to "stores" (dashboard, Income & Expense report)
export const ALL_WITH_DEPARTMENTS_LABEL = "All Stores + Departments";
export const isGroupFilter = (value) => Object.prototype.hasOwnProperty.call(GROUP_FILTERS, value);

// Splits a list of locations ({ locCode, ... }) into the three groups, keeping order
export const splitStoreGroups = (locations) => ({
  direct: locations.filter((l) => isDirectStore(l.locCode)),
  franchise: locations.filter((l) => isFranchise(l.locCode)),
  departments: locations.filter((l) => isDepartment(l.locCode)),
});

// The locCodes a filter value covers, out of `locations`.
// Returns null for "all" (no store filter); `multiple` is the list ticked for Multiple Stores.
export const resolveStoreFilter = (value, locations, multiple = []) => {
  const groups = splitStoreGroups(locations);
  switch (value) {
    case "all": return null;
    case "stores": return [...groups.direct, ...groups.franchise].map((l) => String(l.locCode));
    case "direct": return groups.direct.map((l) => String(l.locCode));
    case "franchise": return groups.franchise.map((l) => String(l.locCode));
    case "departments": return groups.departments.map((l) => String(l.locCode));
    case "multiple": return multiple.map(String);
    default: return [String(value)];
  }
};
