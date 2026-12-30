import BankOpeningBalance from "../model/BankOpeningBalance.js";

// GET /api/bank-opening-balance?date=YYYY-MM-DD
// The latest manual opening balance that started on or before `date` (null if none)
export const getBankOpeningBalance = async (req, res) => {
  try {
    const { date } = req.query;
    if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({ message: "date (YYYY-MM-DD) is required" });
    }
    const data = await BankOpeningBalance.findOne({ startDate: { $lte: date } })
      .sort({ startDate: -1 })
      .select("startDate balances -_id")
      .lean();
    res.status(200).json({ data });
  } catch (error) {
    console.error("getBankOpeningBalance error:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};
