import { Download } from "lucide-react";

// "Download CSV" for the Ledger pages. Disabled until there are rows to export.
// index.css forces every non-submit <button> to display:inline-block and
// inherit font-size; the "!" utilities (flex!, text-sm!) win over that.
// `height` matches the page's other action buttons.
const DownloadCsvButton = ({ onClick, disabled, height = "h-[42px]" }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    title={disabled ? "Fetch data first to download it as CSV" : "Download the rows shown as a CSV file"}
    className={`flex! items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-5 rounded-xl text-sm! font-semibold shadow-xs transition-all cursor-pointer ${height} disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-emerald-600`}
  >
    <Download size={16} />
    <span>Download CSV</span>
  </button>
);

export default DownloadCsvButton;
