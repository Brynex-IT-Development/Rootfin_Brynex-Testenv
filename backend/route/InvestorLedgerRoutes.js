import express from "express";
import {
  createInvestor,
  getInvestors,
  getShareCapitalLedger,
  getShareDistributionLedger,
  getNextInvestorCode,
  setDistributionValue,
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
// Share Distribution row: the amount to distribute for this investor in this store
router.patch("/investors/:id/distribution-value", setDistributionValue);
router.delete("/investors/:id", deleteInvestor);

export default router;
