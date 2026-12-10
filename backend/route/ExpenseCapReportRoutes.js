import express from "express";
import { getExpenseCapReport } from "../controllers/ExpenseCapReportController.js";

const router = express.Router();

/**
 * @swagger
 * /api/reports/expense-cap:
 *   get:
 *     summary: Expense limit vs actual expense, per store and category, for one month
 *     parameters:
 *       - in: query
 *         name: month
 *         required: false
 *         description: Month as YYYY-MM (defaults to the current month)
 *         schema:
 *           type: string
 *       - in: query
 *         name: locCodes
 *         required: false
 *         description: Comma-separated store codes; leave out for every store
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: The month's limits and the expenses counted against them
 */
router.get("/", getExpenseCapReport);

export default router;
