// The store names shown in the site's dropdowns. They come from ledgerStores.js: to rename a
// store, change it there (and in the page lists that have their own copy).
import ledgerStores from "./ledgerStores.js";

const NAME_BY_CODE = Object.fromEntries(ledgerStores.map((s) => [s.locCode, s.locName]));

// Name to show for a store code; `fallback` for stores that aren't in the list
export const storeNameByCode = (locCode, fallback = "") =>
  NAME_BY_CODE[String(locCode ?? "").trim()] || fallback;

// Stock, orders and invoices are saved under these names, so they must stay as they are in the
// data. Only the text shown for them changes.
const CODE_BY_STOCK_NAME = {
  "edapally branch": "702",
  "kottayam branch": "701",
  "perumbavoor branch": "703",
  "thrissur branch": "704",
  "palakkad branch": "705",
  "chavakkad branch": "706",
  "edappal branch": "707",
  "vadakara branch": "708",
  "perinthalmanna branch": "709",
  "manjery branch": "710",
  "kottakkal branch": "711",
  "calicut": "712",
  "kannur branch": "716",
  "kalpetta branch": "717",
  "mg road": "718",
  "suitorguy mg road": "718",
  "grooms trivandrum": "700",
  "grooms trivandum": "700",
  "head office": "759",
  "z-edapally branch": "144",
  "z-edapally1 branch": "144",
  "z-edappal branch": "100",
  "z-perinthalmanna branch": "133",
  "z-kottakkal branch": "122",
};

// Text to show for a stock / branch name ("Kottayam Branch" -> "Suitor Guy Kottayam").
// Any other text is returned as it is.
export const storeLabel = (stockName) =>
  storeNameByCode(CODE_BY_STOCK_NAME[String(stockName ?? "").trim().toLowerCase()], stockName);
