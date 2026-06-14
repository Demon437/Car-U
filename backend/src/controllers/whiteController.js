/**
 * whiteController.js
 *
 * White Dashboard API — sirf WHITE money transactions dikhata hai.
 * Sirf BLACK payment type filter out hai — CASH white hai.
 *
 * Routes:
 *   GET /api/white/sales
 *   POST /api/white/sales/:saleId/payment
 *   GET /api/white/purchases
 *   POST /api/white/purchases/:purchaseId/payment
 *   GET /api/white/dashboard-stats
 */

const Sale = require("../models/Sale");
const Payment = require("../models/Payment");
const SellRequest = require("../models/SellRequest");
const PurchasePayment = require("../models/PurchasePayment");

// ================================================
// HELPER — Sirf BLACK exclude, CASH white hai
// ================================================

// ✅ FIX: CASH is WHITE — only BLACK is excluded
const BLACK_ONLY = ["BLACK"];

const isWhitePayment = (type) => {
    if (!type) return false;
    return !BLACK_ONLY.includes(type.toUpperCase());
};

// ================================================
// GET /api/white/sales
// ================================================
exports.getWhiteSales = async (req, res) => {

    try {

        const sales = await Sale.find()
            .sort({ createdAt: -1 })
            .populate("carId");

        const result = await Promise.all(
            sales.map(async (sale) => {

                const car = sale.carId;
                console.log(
                    "CAR DOC",
                    JSON.stringify(car, null, 2)
                );
                const salePayments = await Payment.find({
                    saleId: sale._id,
                }).sort({ paymentDate: 1 });

                const payment = car?.payment || {};

                const white_amount =
                    Number(payment.cashAmount || 0) +
                    Number(payment.upiAmount || 0) +
                    Number(payment.bankAmount || 0) +
                    Number(payment.loanAmount || 0);

                const white_paid =
                    Number(payment.cashPaidAmount || 0) +
                    Number(payment.upiPaidAmount || 0) +
                    Number(payment.bankPaidAmount || 0) +
                    Number(payment.loanPaidAmount || 0);

                const white_due = Math.max(
                    0,
                    white_amount - white_paid
                );

                const status =
                    white_due <= 0
                        ? "PAID"
                        : white_paid > 0
                            ? "PARTIAL"
                            : "PENDING";

                return {

                    _id: sale._id,
                    saleId: sale._id,

                    car: {
                        brand: car?.car?.brand,
                        model: car?.car?.model,
                        variant: car?.car?.variant,
                        registrationNumber:
                            car?.car?.registrationNumber ||
                            car?.registrationNumber ||
                            "—",
                        fuelType: car?.car?.fuelType,
                        transmission: car?.car?.transmission,
                        modelYear:
                            car?.car?.year ||
                            car?.year ||
                            "—",

                        kmsDriven:
                            car?.car?.kmDriven ||
                            car?.kmDriven ||
                            "—",
                    },

                    buyer: {
                        name: car?.buyer?.name,
                        phone: car?.buyer?.phone,
                        email: car?.buyer?.email,
                        city: car?.buyer?.city,
                    },

                    paymentSummary: {
                        totalAmount: white_amount,
                        paidAmount: white_paid,
                        remainingAmount: white_due,
                        status,
                    },

                    white_amount,
                    white_paid,
                    white_due,

                    purchasePrice: white_amount,
                    totalAmount: white_amount,
                    paidAmount: white_paid,
                    remainingAmount: white_due,

                    status,
                    paymentStatus: status,

                    payment,

                    paymentTimeline: salePayments
                        .filter(
                            (p) =>
                                (p.paymentType || "").toUpperCase() !== "BLACK"
                        )
                        .map((p) => ({
                            _id: p._id,
                            amount: p.amount,
                            paymentType: p.paymentType,
                            paymentMode: p.paymentMode,
                            transactionId: p.transactionId || "",
                            note: p.note || "",
                            paymentDate: p.paymentDate || p.createdAt,
                        })),
                    soldAt: sale.saleDate,
                    createdAt: sale.createdAt,
                    updatedAt: sale.updatedAt,
                };
            })
        );

        const filtered = result.filter(
            (s) => s.white_amount > 0
        );

        return res.status(200).json({
            success: true,
            data: filtered,
        });

    } catch (error) {

        console.error(
            "❌ getWhiteSales error:",
            error
        );

        return res.status(500).json({
            success: false,
            message: "Failed to fetch white sales",
            error: error.message,
        });
    }
};

// ================================================
// POST /api/white/sales/:saleId/payment
// ================================================
exports.addWhiteSalePayment = async (req, res) => {
    try {
        const { saleId } = req.params;
        const { amount, paymentMode, paymentType, transactionId, note } = req.body;

        if (!amount || amount <= 0) {
            return res.status(400).json({ success: false, message: "Valid amount required" });
        }

        const mode = (paymentType || paymentMode || "").toUpperCase();

        // Only BLACK is not allowed in white dashboard
        if (BLACK_ONLY.includes(mode)) {
            return res.status(400).json({
                success: false,
                message: "Black payments not allowed in White Dashboard",
            });
        }

        const sale = await Sale.findById(saleId);
        if (!sale) return res.status(404).json({ success: false, message: "Sale not found" });

        const existingPayments = await Payment.find({ saleId });
        const currentPaid = existingPayments.reduce((s, p) => s + (p.amount || 0), 0);
        const paidTillNow = currentPaid + Number(amount);
        const remainingAfterPayment = Math.max(0, (sale.paymentSummary?.totalAmount || 0) - paidTillNow);

        const newPayment = await Payment.create({
            saleId,
            carId: sale.carId,
            amount: Number(amount),
            paymentType: mode || "UPI",
            paymentMode: paymentMode || mode || "UPI",
            transactionId: transactionId || "",
            note: note || "",
            paymentDate: new Date(),
            paidTillNow,
            remainingAfterPayment,
        });

        const newStatus =
            remainingAfterPayment <= 0 ? "PAID" : paidTillNow > 0 ? "PARTIAL" : "PENDING";

        await Sale.findByIdAndUpdate(saleId, {
            "paymentSummary.paidAmount": paidTillNow,
            "paymentSummary.remainingAmount": remainingAfterPayment,
            "paymentSummary.status": newStatus,
        });

        return res.json({ success: true, message: "White payment recorded", payment: newPayment });
    } catch (err) {
        console.error("❌ addWhiteSalePayment:", err);
        return res.status(500).json({ success: false, message: "Server error", error: err.message });
    }
};

// ================================================
// GET /api/white/purchases
// ================================================
exports.getWhitePurchases = async (req, res) => {
    try {
        const purchases = await SellRequest.find({
            status: { $in: ["APPROVED", "SOLD"] },
        }).sort({ createdAt: -1 });

        const result = await Promise.all(
            purchases.map(async (purchase) => {
                // ✅ PurchasePayment collection se actual payments fetch karo
                const collectionPayments = await PurchasePayment.find({
                    purchaseId: purchase._id,
                }).sort({ createdAt: 1 });

                // Embedded payments bhi check karo (fallback)
                const embeddedPayments = purchase.purchasePayments || [];

                // Collection prefer karo, nahi to embedded use karo
                const allPayments =
                    collectionPayments.length > 0 ? collectionPayments : embeddedPayments;

                // ✅ Total purchase amount (sellerPrice)
                const totalPurchaseAmount = Number(purchase.sellerPrice || 0);

                // ✅ Cash payments timeline se nikalo
                const totalCash = allPayments
                    .filter((p) => {
                        const type = (p.paymentType || "").toUpperCase();
                        return type === "CASH";
                    })
                    .reduce((sum, p) => sum + Number(p.amount || 0), 0);

                // ✅ white_amount = totalPurchaseAmount - cashAmount
                // (WhiteAllPurchases + WhiteDashboard formula)
                const white_amount = Math.max(0, totalPurchaseAmount - totalCash);

                // ✅ white_paid = sirf non-BLACK, non-CASH payments
                const whitePayments = allPayments.filter((p) =>
                    isWhitePayment(p.paymentType) &&
                    (p.paymentType || "").toUpperCase() !== "CASH"
                );
                const white_paid = whitePayments.reduce((sum, p) => sum + Number(p.amount || 0), 0);

                const white_due = Math.max(0, white_amount - white_paid);

                const status =
                    white_due <= 0 ? "PAID" : white_paid > 0 ? "PARTIAL" : "PENDING";

                return {
                    _id: purchase._id,
                    vendorId: purchase._id,
                    vendorName: purchase.seller?.name || "Unknown",
                    vendorPhone: purchase.seller?.phone || "",

                    // contact field for WhiteReports columns compatibility
                    contact: {
                        name: purchase.seller?.name || "",
                        phone: purchase.seller?.phone || "",
                        email: purchase.seller?.email || "",
                        city: purchase.seller?.city || "",
                        area: purchase.seller?.area || "",
                    },

                    carDetails: {
                        brand: purchase.car?.brand || "",
                        model: purchase.car?.model || "",
                        variant: purchase.car?.variant || "",
                        year: purchase.car?.year || "",
                        registrationNumber: purchase.car?.registrationNumber || "",
                        fuelType: purchase.car?.fuelType || "",
                        transmission: purchase.car?.transmission || "",
                        modelYear: purchase.car?.year || "",
                        kmsDriven: purchase.car?.kmDriven || "",
                        condition: purchase.car?.condition || "",
                    },

                    purchaseDate: purchase.approvedAt || purchase.createdAt,
                    createdAt: purchase.createdAt,
                    updatedAt: purchase.updatedAt,
                    status: purchase.status,
                    source: purchase.source,
                    adminSellingPrice: purchase.adminSellingPrice,
                    estimatedProfit:
                        (purchase.adminSellingPrice || 0) - totalPurchaseAmount,

                    paymentSummary: {
                        totalAmount: white_amount,
                        paidAmount: white_paid,
                        remainingAmount: white_due,
                        status,
                    },

                    // ✅ White-only fields
                    white_amount,
                    white_paid,
                    white_due,

                    white_payments: whitePayments.map((p) => ({
                        _id: p._id,
                        amount: p.amount,
                        paymentType: p.paymentType,
                        paymentMode: p.paymentType || "UPI",
                        transactionId: p.transactionId || "",
                        note: p.note || "",
                        paymentDate: p.paymentDate || p.createdAt,
                    })),
                };
            })
        );

        // Only show purchases with white_amount > 0
        const filtered = result.filter((p) => p.white_amount > 0);

        return res.json({ success: true, data: filtered });
    } catch (err) {
        console.error("❌ getWhitePurchases:", err);
        return res.status(500).json({ success: false, message: "Server error", error: err.message });
    }
};

// ================================================
// POST /api/white/purchases/:purchaseId/payment
// ================================================
exports.addWhitePurchasePayment = async (req, res) => {
    try {
        const { purchaseId } = req.params;
        const { amount, paymentMode, paymentType, transactionId, note } = req.body;

        if (!amount || amount <= 0) {
            return res.status(400).json({ success: false, message: "Valid amount required" });
        }

        const mode = (paymentType || paymentMode || "").toUpperCase();

        if (BLACK_ONLY.includes(mode)) {
            return res.status(400).json({
                success: false,
                message: "Black payments not allowed in White Dashboard",
            });
        }

        const purchase = await SellRequest.findById(purchaseId);
        if (!purchase) return res.status(404).json({ success: false, message: "Purchase not found" });

        const newPayment = await PurchasePayment.create({
            purchaseId,
            amount: Number(amount),
            paymentType: mode || "UPI",
            note: note || "",
            paymentDate: new Date(),
        });

        return res.json({ success: true, message: "White purchase payment recorded", payment: newPayment });
    } catch (err) {
        console.error("❌ addWhitePurchasePayment:", err);
        return res.status(500).json({ success: false, message: "Server error", error: err.message });
    }
};

// ================================================
// GET /api/white/dashboard-stats
// ================================================
exports.getWhiteDashboardStats = async (req, res) => {
    try {
        const sales = await Sale.find().sort({ createdAt: -1 });
        const purchases = await SellRequest.find({
            status: { $in: ["APPROVED", "SOLD"] },
        }).sort({ createdAt: -1 });

        let totalWhiteSales = 0;
        let totalWhiteReceived = 0;
        let totalWhitePending = 0;

        for (const sale of sales) {
            const allPayments = await Payment.find({ saleId: sale._id });

            // ✅ FIX: CASH is white, only BLACK excluded
            const whitePayments = allPayments.filter((p) =>
                isWhitePayment(p.paymentType)
            );

            const payment = sale.payment || {};
            const white_amount =
                Number(payment.cashAmount || 0) +
                Number(payment.upiAmount || 0) +
                Number(payment.bankAmount || 0) +
                Number(payment.loanAmount || 0);

            const white_paid = whitePayments.reduce((s, p) => s + (p.amount || 0), 0);

            totalWhiteSales += white_amount;
            totalWhiteReceived += white_paid;
            totalWhitePending += Math.max(0, white_amount - white_paid);
        }

        let totalWhitePurchases = 0;
        let totalWhitePaid = 0;
        let totalWhiteDue = 0;

        for (const purchase of purchases) {
            const collectionPayments = await PurchasePayment.find({ purchaseId: purchase._id });
            const embedded = purchase.purchasePayments || [];
            const allPayments = collectionPayments.length > 0 ? collectionPayments : embedded;

            const totalPurchaseAmount = Number(purchase.sellerPrice || 0);

            const totalCash = allPayments
                .filter((p) => (p.paymentType || "").toUpperCase() === "CASH")
                .reduce((sum, p) => sum + Number(p.amount || 0), 0);

            const white_amount = Math.max(0, totalPurchaseAmount - totalCash);

            const whitePayments = allPayments.filter(
                (p) =>
                    isWhitePayment(p.paymentType) &&
                    (p.paymentType || "").toUpperCase() !== "CASH"
            );
            const white_paid = whitePayments.reduce((s, p) => s + (p.amount || 0), 0);

            totalWhitePurchases += white_amount;
            totalWhitePaid += white_paid;
            totalWhiteDue += Math.max(0, white_amount - white_paid);
        }

        return res.json({
            success: true,
            data: {
                totalWhiteSales,
                totalWhiteReceived,
                totalWhitePending,
                totalWhitePurchases,
                totalWhitePaid,
                totalWhiteDue,
                whiteProfit: totalWhiteSales - totalWhitePurchases,
                recentSales: sales.slice(0, 5).map((s) => ({
                    _id: s._id,
                    car: s.car,
                    buyerSnapshot: s.buyerSnapshot,
                    white_amount:
                        Number((s.payment || {}).cashAmount || 0) +
                        Number((s.payment || {}).upiAmount || 0) +
                        Number((s.payment || {}).bankAmount || 0) +
                        Number((s.payment || {}).loanAmount || 0),
                    saleDate: s.saleDate,
                })),
                recentPurchases: purchases.slice(0, 5).map((p) => ({
                    _id: p._id,
                    vendorName: p.seller?.name,
                    carDetails: {
                        brand: p.car?.brand,
                        model: p.car?.model,
                        year: p.car?.year,
                    },
                    white_amount: Number(p.sellerPrice || 0), // dashboard overview ke liye approximate
                    purchaseDate: p.approvedAt || p.createdAt,
                })),
            },
        });
    } catch (err) {
        console.error("❌ getWhiteDashboardStats:", err);
        return res.status(500).json({ success: false, message: "Server error", error: err.message });
    }
};