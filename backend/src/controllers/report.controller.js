// controllers/report.controller.js

const reportService = require("../services/report.service");

/**
 * Generic response helper for report endpoints
 */
const sendReportResponse = async (res, serviceFn, ...args) => {
  try {
    const result = await serviceFn(...args);

    return res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    console.error("Report Error:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Failed to generate report",
    });
  }
};

/* =========================================================
   SALES REPORT
   GET /api/reports/sales
========================================================= */
const getSalesReport = async (req, res) => {
  await sendReportResponse(
    res,
    reportService.getSalesReportData
  );
};

/* =========================================================
   PURCHASE REPORT
   GET /api/reports/purchases
========================================================= */
const getPurchaseReport = async (req, res) => {
  await sendReportResponse(
    res,
    reportService.getPurchaseReportData
  );
};

/* =========================================================
   EXPENSE REPORT
   GET /api/reports/expenses?role=admin|employee
========================================================= */
const getExpenseReport = async (req, res) => {
  const role = req.query.role || null;

  await sendReportResponse(
    res,
    reportService.getExpenseReportData,
    role
  );
};

/* =========================================================
   INVENTORY REPORT
   GET /api/reports/inventory
========================================================= */
const getInventoryReport = async (req, res) => {
  await sendReportResponse(
    res,
    reportService.getInventoryReportData
  );
};

/* =========================================================
   SELL REQUESTS REPORT
   GET /api/reports/sell-requests
========================================================= */
const getSellRequestsReport = async (req, res) => {
  await sendReportResponse(
    res,
    reportService.getSellRequestsReportData
  );
};

/* =========================================================
   DASHBOARD SUMMARY
   GET /api/reports/dashboard-summary
========================================================= */
const getDashboardSummary = async (req, res) => {
  try {
    const data =
      await reportService.getDashboardSummaryData();

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    console.error("Dashboard Summary Error:", error);

    return res.status(500).json({
      success: false,
      message:
        error.message ||
        "Failed to generate dashboard summary",
    });
  }
};

module.exports = {
  getSalesReport,
  getPurchaseReport,
  getExpenseReport,
  getInventoryReport,
  getSellRequestsReport,
  getDashboardSummary,
};