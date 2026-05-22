// routes/report.routes.js

const express = require("express");
const router = express.Router();

const {
  getSalesReport,
  getPurchaseReport,
  getExpenseReport,
  getInventoryReport,
  getSellRequestsReport,
  getDashboardSummary,
} = require("../controllers/report.controller");
const Sale = require("../models/Sale");

// Optional authentication middleware
// const { protect, adminOnly } = require("../middleware/auth");
// router.use(protect, adminOnly);

/* =========================================================
   REPORT ROUTES
========================================================= */

// Sales Report
// GET /api/reports/sales
router.get("/sales", getSalesReport);

// Purchase Report
// GET /api/reports/purchases
router.get("/purchases", getPurchaseReport);

// Expense Report
// GET /api/reports/expenses
// GET /api/reports/expenses?role=admin
// GET /api/reports/expenses?role=employee
router.get("/expenses", getExpenseReport);

// Inventory Report
// GET /api/reports/inventory
router.get("/inventory", getInventoryReport);

// Sell Requests Report
// GET /api/reports/sell-requests
router.get("/sell-requests", getSellRequestsReport);

// Dashboard Summary
// GET /api/reports/dashboard-summary
router.get("/dashboard-summary", getDashboardSummary);

router.get("/debug-sale", async (req, res) => {
  const sale = await Sale.findOne();
  res.json(sale);
});

module.exports = router;