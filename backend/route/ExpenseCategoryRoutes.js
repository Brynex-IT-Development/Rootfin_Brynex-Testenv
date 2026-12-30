import express from "express";
import {
  getExpenseCategories,
  createExpenseCategory,
  getExpenseSubCategories,
  createExpenseSubCategory,
} from "../controllers/ExpenseCategoryController.js";
import {
  getBankAccounts,
  createBankAccount,
} from "../controllers/BankAccountController.js";
import { getBankOpeningBalance } from "../controllers/BankOpeningBalanceController.js";

const router = express.Router();

router
  .route("/expense-categories")
  .get(getExpenseCategories)
  .post(createExpenseCategory);

router
  .route("/expense-subcategories")
  .get(getExpenseSubCategories)
  .post(createExpenseSubCategory);

router
  .route("/bank-accounts")
  .get(getBankAccounts)
  .post(createBankAccount);

// Manual opening Bank + UPI balance (Income & Expense report)
router.get("/bank-opening-balance", getBankOpeningBalance);

export default router;
