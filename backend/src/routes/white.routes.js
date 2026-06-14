/**
 * white.routes.js
 *
 * White Dashboard Routes
 * Mount in app.js as: app.use("/api/white", whiteRoutes);
 */

const express = require("express");
const router = express.Router();
const auth = require("../middleware/auth");
const whiteController = require("../controllers/whiteController");

// ================================
// SALES
// ================================

// GET /api/white/sales
router.get("/sales", auth, whiteController.getWhiteSales);

// POST /api/white/sales/:saleId/payment
router.post("/sales/:saleId/payment", auth, whiteController.addWhiteSalePayment);

// ================================
// PURCHASES
// ================================

// GET /api/white/purchases
router.get("/purchases", auth, whiteController.getWhitePurchases);

// POST /api/white/purchases/:purchaseId/payment
router.post("/purchases/:purchaseId/payment", auth, whiteController.addWhitePurchasePayment);

// ================================
// DASHBOARD STATS
// ================================

// GET /api/white/dashboard-stats
router.get("/dashboard-stats", auth, whiteController.getWhiteDashboardStats);

module.exports = router;
