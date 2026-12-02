/*
 * CSV download for report tables (Ledgers).
 *
 * - Amounts go out as plain numbers (no ₹ or thousand separators), so the
 *   sheet can sum and sort them.
 * - Cells with commas, quotes or line breaks are quoted (RFC 4180).
 * - Text starting with = + - @ gets a leading ' so Excel / Sheets don't run
 *   a typed-in name or remark as a formula.
 * - The file starts with a UTF-8 BOM so Excel shows ₹ and Malayalam text
 *   correctly, and uses CRLF line endings.
 */

const FORMULA_START = /^[=+\-@\t\r]/;

const toCell = (value) => {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "";

  let text = String(value);
  if (FORMULA_START.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

/** Local calendar date "YYYY-MM-DD" (Excel reads it as a date), "" if missing. */
export const csvDate = (value) => {
  if (!value) return "";
  const d = new Date(value);
  if (isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/** Amount as a number rounded to paise (0 when missing). */
export const csvAmount = (value) => Math.round((Number(value) || 0) * 100) / 100;

/**
 * Builds the CSV text.
 * columns: [{ label, value: (row) => cell }]
 * rows:    the table rows
 * footer:  extra rows (arrays of cells, one per column), e.g. the totals row
 */
export const buildCsv = (columns, rows, footer = []) => {
  const lines = [
    columns.map((c) => toCell(c.label)),
    ...rows.map((row) => columns.map((c) => toCell(c.value(row)))),
    ...footer.map((cells) => columns.map((_, i) => toCell(cells[i]))),
  ];
  return lines.map((cells) => cells.join(",")).join("\r\n");
};

/** Saves the CSV as a file download named `filename` (".csv" added if missing). */
export const downloadCsv = (filename, columns, rows, footer = []) => {
  const csv = buildCsv(columns, rows, footer);
  const blob = new Blob(["﻿", csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);

  const safeName = String(filename || "export").replace(/[\\/:*?"<>|]+/g, "-");
  const link = document.createElement("a");
  link.href = url;
  link.download = safeName.toLowerCase().endsWith(".csv") ? safeName : `${safeName}.csv`;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Give the browser a moment to start the download before freeing the file
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

/** Filename part for a selected filter: "" for "all", else "_" + a short slug. */
export const filenamePart = (value) => {
  if (!value || value === "all") return "";
  const slug = String(value).trim().replace(/[^a-z0-9]+/gi, "-").replace(/^-+|-+$/g, "").toLowerCase();
  return slug ? `_${slug}` : "";
};
