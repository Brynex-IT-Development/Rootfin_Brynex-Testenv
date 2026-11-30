import express from "express";
import {
  createInvestor,
  getInvestors,
  getShareCapitalLedger,
  getShareDistributionLedger,
  getNextInvestorCode,
  deleteInvestor,
} from "../controllers/InvestorLedgerController.js";

const router = express.Router();

// Withdrawals and distribution payments are recorded in Record Expense →
// Indirect Expense ("Investors withdrawal" / "Investors Distribution").
router.get("/investor-ledgers/share-capital", getShareCapitalLedger);
router.get("/investor-ledgers/share-distribution", getShareDistributionLedger);

router.get("/investors", getInvestors);
router.get("/investors/next-code", getNextInvestorCode);
router.post("/investors", createInvestor);
router.delete("/investors/:id", deleteInvestor);

export default router;
