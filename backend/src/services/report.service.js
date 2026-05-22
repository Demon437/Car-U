// services/report.service.js

const Sale = require("../models/Sale");
const SellRequest = require("../models/SellRequest");
const Expense = require("../models/Expense");
const Car = require("../models/Car");
const Payment = require("../models/Payment.js");

const {
    toNumber,
    getPaymentStatus,
    calculateSummary,
} = require("../utils/report.helpers");

/* =========================================================
   SALES REPORT
========================================================= */

const getSalesReportData = async () => {
    const sales = await Sale.find()
        .populate("carId")
        .sort({ createdAt: -1 });

    const data = await Promise.all(
        sales.map(async (sale) => {
            // ==========================================
            // RELATED DOCUMENTS
            // ==========================================
            const carDoc = sale.carId || {};
            const carInfo = carDoc.car || {};
            const buyerInfo = carDoc.buyer || {};
            const saleInfo = carDoc.sale || {};
            const paymentInfo = carDoc.payment || {};

            // ==========================================
            // TOTAL AMOUNT
            // ==========================================
            const totalAmount = toNumber(
                sale.paymentSummary?.totalAmount ??
                sale.soldPrice ??
                saleInfo.totalAmount ??
                carDoc.buyerPrice
            );

            // ==========================================
            // PAYMENT BREAKDOWN
            // ==========================================
            const paymentPlanned = {
                cashAmount: toNumber(paymentInfo.cashAmount),
                upiAmount: toNumber(paymentInfo.upiAmount),
                bankAmount: toNumber(paymentInfo.bankAmount),
                loanAmount: toNumber(paymentInfo.loanAmount),
                blackAmount: toNumber(paymentInfo.blackAmount),
            };

            const paymentPaid = {
                cashPaidAmount: toNumber(
                    paymentInfo.cashPaidAmount
                ),
                upiPaidAmount: toNumber(
                    paymentInfo.upiPaidAmount
                ),
                bankPaidAmount: toNumber(
                    paymentInfo.bankPaidAmount
                ),
                loanPaidAmount: toNumber(
                    paymentInfo.loanPaidAmount
                ),
                blackPaidAmount: toNumber(
                    paymentInfo.blackPaidAmount
                ),
            };

            const calculatedPaidAmount =
                paymentPaid.cashPaidAmount +
                paymentPaid.upiPaidAmount +
                paymentPaid.bankPaidAmount +
                paymentPaid.loanPaidAmount +
                paymentPaid.blackPaidAmount;

            const paidAmount = toNumber(
                sale.paymentSummary?.paidAmount ??
                saleInfo.paidAmount ??
                calculatedPaidAmount
            );

            const remainingAmount = Math.max(
                0,
                totalAmount - paidAmount
            );

            const paymentStatus =
                sale.paymentSummary?.status ||
                getPaymentStatus(
                    paidAmount,
                    totalAmount
                );

            // ==========================================
            // PURCHASE PRICE & PROFIT
            // ==========================================
            const purchasePrice = toNumber(
                carDoc.sellerPrice ??
                carDoc.sellerSettlement
                    ?.totalPurchaseAmount ??
                carDoc.sellerSettlement
                    ?.totalPaidAmount
            );

            const profit =
                totalAmount - purchasePrice;

            // ==========================================
            // TOTALS
            // ==========================================
            const totalPlannedPayment =
                paymentPlanned.cashAmount +
                paymentPlanned.upiAmount +
                paymentPlanned.bankAmount +
                paymentPlanned.loanAmount +
                paymentPlanned.blackAmount;

            const totalPaidPayment =
                paymentPaid.cashPaidAmount +
                paymentPaid.upiPaidAmount +
                paymentPaid.bankPaidAmount +
                paymentPaid.loanPaidAmount +
                paymentPaid.blackPaidAmount;

            // ==========================================
            // PAYMENT TYPE
            // ==========================================
            let paymentType =
                paymentInfo.type || "";

            if (!paymentType) {
                const types = [];

                if (paymentPlanned.cashAmount > 0)
                    types.push("CASH");
                if (paymentPlanned.upiAmount > 0)
                    types.push("UPI");
                if (paymentPlanned.bankAmount > 0)
                    types.push("BANK");
                if (paymentPlanned.loanAmount > 0)
                    types.push("LOAN");
                if (paymentPlanned.blackAmount > 0)
                    types.push("BLACK");

                paymentType = types.join("_");
            }

            // ==========================================
            // FETCH PAYMENT RECORDS
            // ==========================================
            let paymentRecords = [];

            try {
                paymentRecords = await Payment.find({
                    $or: [
                        { saleId: sale._id },
                        { referenceId: sale._id },
                        { transactionId: sale._id },
                    ],
                })
                    .sort({
                        paymentDate: 1,
                        createdAt: 1,
                    })
                    .lean();
            } catch (error) {
                console.error(
                    "Sales payment timeline error:",
                    error.message
                );
            }

            // ==========================================
            // PAYMENT TIMELINE
            // ==========================================
            let paymentTimeline = [];

            if (paymentRecords.length > 0) {
                paymentTimeline = paymentRecords.map(
                    (paymentDoc) => ({
                        _id: paymentDoc._id,
                        date:
                            paymentDoc.paymentDate ||
                            paymentDoc.createdAt,
                        amount: toNumber(
                            paymentDoc.amount
                        ),
                        type:
                            paymentDoc.type ||
                            paymentDoc.paymentType ||
                            "PAYMENT",
                        paymentType:
                            paymentDoc.paymentType ||
                            paymentDoc.type ||
                            "",
                        paymentMode:
                            paymentDoc.paymentMode ||
                            paymentDoc.method ||
                            paymentDoc.mode ||
                            paymentDoc.adjustAgainst ||
                            "",
                        adjustAgainst:
                            paymentDoc.adjustAgainst ||
                            paymentDoc.paymentType ||
                            "",
                        transactionId:
                            paymentDoc.transactionId ||
                            "",
                        bankName:
                            paymentDoc.bankName ||
                            "",
                        financeCompany:
                            paymentDoc.financeCompany ||
                            "",
                        receivedBy:
                            paymentDoc.receivedBy ||
                            "",
                        chequeNumber:
                            paymentDoc.chequeNumber ||
                            "",
                        referenceNumber:
                            paymentDoc.referenceNumber ||
                            "",
                        note:
                            paymentDoc.note ||
                            paymentDoc.notes ||
                            paymentDoc.remarks ||
                            "",
                        remarks:
                            paymentDoc.remarks ||
                            paymentDoc.note ||
                            paymentDoc.notes ||
                            "",
                        invoiceNumber:
                            paymentDoc.invoiceNumber ||
                            "",
                        receiptUrl:
                            paymentDoc.receiptUrl ||
                            paymentDoc.invoiceUrl ||
                            "",
                        status:
                            paymentDoc.status ||
                            "COMPLETED",
                        createdBy:
                            paymentDoc.createdBy
                                ?.name ||
                            paymentDoc.createdBy ||
                            "SYSTEM",
                        createdAt:
                            paymentDoc.createdAt,
                        updatedAt:
                            paymentDoc.updatedAt,
                    })
                );
            } else {
                const fallbackEntries = [
                    {
                        amount:
                            paymentPaid.cashPaidAmount,
                        type: "CASH_PAYMENT",
                        paymentMode: "CASH",
                    },
                    {
                        amount:
                            paymentPaid.upiPaidAmount,
                        type: "UPI_PAYMENT",
                        paymentMode: "UPI",
                        transactionId:
                            paymentInfo.upiTransactionId ||
                            "",
                    },
                    {
                        amount:
                            paymentPaid.bankPaidAmount,
                        type: "BANK_PAYMENT",
                        paymentMode: "BANK",
                        transactionId:
                            paymentInfo.bankTransactionId ||
                            "",
                    },
                    {
                        amount:
                            paymentPaid.loanPaidAmount,
                        type: "LOAN_PAYMENT",
                        paymentMode: "LOAN",
                        financeCompany:
                            paymentInfo.financeCompany ||
                            "",
                    },
                    {
                        amount:
                            paymentPaid.blackPaidAmount,
                        type: "BLACK_PAYMENT",
                        paymentMode: "BLACK",
                    },
                ];

                paymentTimeline = fallbackEntries
                    .filter(
                        (entry) =>
                            toNumber(entry.amount) > 0
                    )
                    .map((entry) => ({
                        date:
                            sale.updatedAt ||
                            sale.createdAt,
                        amount: toNumber(
                            entry.amount
                        ),
                        type: entry.type,
                        paymentType:
                            entry.type,
                        paymentMode:
                            entry.paymentMode,
                        adjustAgainst:
                            entry.paymentMode,
                        transactionId:
                            entry.transactionId ||
                            "",
                        bankName: "",
                        financeCompany:
                            entry.financeCompany ||
                            "",
                        receivedBy: "",
                        note: "",
                        remarks: "",
                        invoiceNumber: "",
                        receiptUrl: "",
                        status: "COMPLETED",
                        createdBy: "SYSTEM",
                    }));
            }

            // Sort timeline
            paymentTimeline.sort(
                (a, b) =>
                    new Date(a.date) -
                    new Date(b.date)
            );

            // ==========================================
            // ADJUSTMENT ENTRY
            // ==========================================
            const timelineTotal =
                paymentTimeline.reduce(
                    (sum, entry) =>
                        sum +
                        toNumber(entry.amount),
                    0
                );

            const adjustmentAmount =
                paidAmount - timelineTotal;

            if (adjustmentAmount !== 0) {
                paymentTimeline.push({
                    date:
                        sale.updatedAt ||
                        sale.createdAt,
                    amount:
                        adjustmentAmount,
                    type: "ADJUSTMENT",
                    paymentType:
                        "ADJUSTMENT",
                    paymentMode:
                        "ADJUSTMENT",
                    adjustAgainst:
                        "ADJUSTMENT",
                    transactionId: "",
                    bankName: "",
                    financeCompany: "",
                    receivedBy: "",
                    note:
                        "Auto-generated adjustment entry",
                    remarks:
                        "Difference between paidAmount and payment timeline",
                    invoiceNumber: "",
                    receiptUrl: "",
                    status: "COMPLETED",
                    createdBy: "SYSTEM",
                });

                paymentTimeline.sort(
                    (a, b) =>
                        new Date(a.date) -
                        new Date(b.date)
                );
            }

            // ==========================================
            // RESPONSE
            // ==========================================
            return {
                saleId:
                    sale.saleId || sale._id,

                soldAt:
                    sale.saleDate ||
                    sale.soldAt ||
                    carDoc.soldAt ||
                    sale.createdAt,

                buyer: {
                    name:
                        buyerInfo.name || "",
                    phone:
                        buyerInfo.phone || "",
                    email:
                        buyerInfo.email || "",
                    city:
                        buyerInfo.city || "",
                },

                car: {
                    brand:
                        carInfo.brand || "",
                    model:
                        carInfo.model || "",
                    variant:
                        carInfo.variant || "",
                    registrationNumber:
                        carInfo.registrationNumber ||
                        "",
                    fuelType:
                        carInfo.fuelType || "",
                    transmission:
                        carInfo.transmission ||
                        "",
                    modelYear:
                        carInfo.year || null,
                    kmsDriven: toNumber(
                        carInfo.kmDriven
                    ),
                    purchasePrice,
                    sellingPrice:
                        totalAmount,
                    status:
                        carDoc.status || "",
                },

                purchasePrice,
                totalAmount,
                paidAmount,
                remainingAmount,
                profit,

                paymentStatus,
                status:
                    sale.status ||
                    "COMPLETED",

                payment: {
                    type: paymentType,

                    planned: {
                        ...paymentPlanned,
                        totalPlannedPayment,
                    },

                    paid: {
                        ...paymentPaid,
                        totalPaidPayment,
                    },

                    financeCompany:
                        paymentInfo.financeCompany ||
                        "",

                    transactions: {
                        upiTransactionId:
                            paymentInfo.upiTransactionId ||
                            "",
                        bankTransactionId:
                            paymentInfo.bankTransactionId ||
                            "",
                    },

                    notes:
                        paymentInfo.notes || "",
                },

                paymentTimeline,

                createdAt:
                    sale.createdAt,
                updatedAt:
                    sale.updatedAt,
            };
        })
    );

    // ==========================================
    // SUMMARY
    // ==========================================
    const grossRevenue =
        calculateSummary(
            data,
            "totalAmount"
        );

    const totalReceived =
        calculateSummary(
            data,
            "paidAmount"
        );

    const totalPending =
        calculateSummary(
            data,
            "remainingAmount"
        );

    const totalProfit =
        calculateSummary(
            data,
            "profit"
        );

    const summary = {
        totalSales: data.length,
        grossRevenue,
        totalReceived,
        totalPending,
        totalProfit,
        averageSaleValue:
            data.length > 0
                ? Number(
                    (
                        grossRevenue /
                        data.length
                    ).toFixed(2)
                )
                : 0,
    };

    return {
        summary,
        data,
    };
};

/* =========================================================
   PURCHASE REPORT
========================================================= */

const getPurchaseReportData = async () => {
    const purchases = await SellRequest.find({
        status: { $in: ["APPROVED", "PURCHASED", "SOLD"] },
    }).sort({ createdAt: -1 });

    // Use Promise.all because we query Payment model for each purchase
    const data = await Promise.all(
        purchases.map(async (item) => {
            // ==========================================
            // NESTED DATA
            // ==========================================
            const seller = item.seller || {};
            const carInfo = item.car || {};
            const settlement = item.sellerSettlement || {};
            const payment = item.payment || {};

            // ==========================================
            // AMOUNTS
            // ==========================================
            const expectedPrice = toNumber(
                item.expectedPrice ??
                settlement.totalPurchaseAmount
            );

            const purchasePrice = toNumber(
                item.sellerPrice ??
                item.purchasePrice ??
                settlement.totalPurchaseAmount
            );

            const adminSellingPrice = toNumber(
                item.adminSellingPrice
            );

            const settlementPaid = toNumber(
                settlement.totalPaidAmount
            );

            const settlementDue = toNumber(
                settlement.dueAmount
            );

            const estimatedProfit =
                adminSellingPrice - purchasePrice;

            // ==========================================
            // PAYMENT BREAKDOWN
            // ==========================================
            const onlineAmount = toNumber(
                settlement.onlinePayment?.amount
            );

            const cashSettlementAmount = toNumber(
                settlement.cashPayment?.amount
            );

            const paymentPlanned = {
                cashAmount: toNumber(payment.cashAmount),
                upiAmount: toNumber(payment.upiAmount),
                bankAmount: toNumber(payment.bankAmount),
                loanAmount: toNumber(payment.loanAmount),
                blackAmount: toNumber(payment.blackAmount),
            };

            const paymentPaid = {
                cashPaidAmount: toNumber(
                    payment.cashPaidAmount
                ),
                upiPaidAmount: toNumber(
                    payment.upiPaidAmount
                ),
                bankPaidAmount: toNumber(
                    payment.bankPaidAmount
                ),
                loanPaidAmount: toNumber(
                    payment.loanPaidAmount
                ),
                blackPaidAmount: toNumber(
                    payment.blackPaidAmount
                ),
            };

            // ==========================================
            // FALLBACK FROM SETTLEMENT IF PAYMENT EMPTY
            // ==========================================
            const hasPaymentData =
                Object.values(paymentPlanned).some(
                    (value) => value > 0
                ) ||
                Object.values(paymentPaid).some(
                    (value) => value > 0
                );

            if (!hasPaymentData) {
                const paymentMode = (
                    settlement.onlinePayment
                        ?.paymentMode || ""
                ).toUpperCase();

                if (onlineAmount > 0) {
                    if (paymentMode.includes("UPI")) {
                        paymentPlanned.upiAmount =
                            onlineAmount;
                        paymentPaid.upiPaidAmount =
                            onlineAmount;
                    } else {
                        paymentPlanned.bankAmount =
                            onlineAmount;
                        paymentPaid.bankPaidAmount =
                            onlineAmount;
                    }
                }

                if (cashSettlementAmount > 0) {
                    paymentPlanned.cashAmount =
                        cashSettlementAmount;
                    paymentPaid.cashPaidAmount =
                        cashSettlementAmount;
                }
            }

            // ==========================================
            // TOTALS
            // ==========================================
            const totalPlannedPayment =
                paymentPlanned.cashAmount +
                paymentPlanned.upiAmount +
                paymentPlanned.bankAmount +
                paymentPlanned.loanAmount +
                paymentPlanned.blackAmount;

            const totalPaidPayment =
                paymentPaid.cashPaidAmount +
                paymentPaid.upiPaidAmount +
                paymentPaid.bankPaidAmount +
                paymentPaid.loanPaidAmount +
                paymentPaid.blackPaidAmount;

            // ==========================================
            // PAYMENT TYPE
            // ==========================================
            let paymentType = payment.type || "";

            if (!paymentType) {
                const types = [];

                if (paymentPlanned.cashAmount > 0)
                    types.push("CASH");
                if (paymentPlanned.upiAmount > 0)
                    types.push("UPI");
                if (paymentPlanned.bankAmount > 0)
                    types.push("BANK");
                if (paymentPlanned.loanAmount > 0)
                    types.push("LOAN");
                if (paymentPlanned.blackAmount > 0)
                    types.push("BLACK");

                paymentType = types.join("_");
            }

            // ==========================================
            // FETCH ACTUAL PAYMENT RECORDS
            // ==========================================
            let paymentRecords = [];

            try {
                // Adjust field names if your Payment model differs.
                paymentRecords = await Payment.find({
                    $or: [
                        { purchaseId: item._id },
                        { sellRequestId: item._id },
                        { referenceId: item._id },
                    ],
                })
                    .sort({
                        paymentDate: 1,
                        createdAt: 1,
                    })
                    .lean();
            } catch (error) {
                console.error(
                    "Payment timeline error:",
                    error.message
                );
            }

            // ==========================================
            // PAYMENT TIMELINE
            // ==========================================
            // ==========================================
            // PAYMENT TIMELINE
            // ==========================================
            let paymentTimeline = [];

            // Prefer actual Payment collection entries
            if (paymentRecords.length > 0) {
                paymentTimeline = paymentRecords.map((paymentDoc) => {
                    const amount = toNumber(paymentDoc.amount);

                    return {
                        _id: paymentDoc._id,

                        // Core fields
                        date:
                            paymentDoc.paymentDate ||
                            paymentDoc.createdAt,

                        amount,

                        type:
                            paymentDoc.type ||
                            paymentDoc.paymentType ||
                            "PAYMENT",

                        paymentType:
                            paymentDoc.paymentType ||
                            paymentDoc.type ||
                            "",

                        paymentMode:
                            paymentDoc.paymentMode ||
                            paymentDoc.method ||
                            paymentDoc.mode ||
                            paymentDoc.adjustAgainst ||
                            "",

                        adjustAgainst:
                            paymentDoc.adjustAgainst ||
                            paymentDoc.paymentType ||
                            "",

                        // Transaction details
                        transactionId:
                            paymentDoc.transactionId || "",

                        bankName:
                            paymentDoc.bankName || "",

                        financeCompany:
                            paymentDoc.financeCompany || "",

                        receivedBy:
                            paymentDoc.receivedBy || "",

                        chequeNumber:
                            paymentDoc.chequeNumber || "",

                        referenceNumber:
                            paymentDoc.referenceNumber || "",

                        // Text fields
                        note:
                            paymentDoc.note ||
                            paymentDoc.notes ||
                            paymentDoc.remarks ||
                            "",

                        remarks:
                            paymentDoc.remarks ||
                            paymentDoc.note ||
                            paymentDoc.notes ||
                            "",

                        // Invoice details
                        invoiceNumber:
                            paymentDoc.invoiceNumber || "",

                        receiptUrl:
                            paymentDoc.receiptUrl ||
                            paymentDoc.invoiceUrl ||
                            "",

                        // Status
                        status:
                            paymentDoc.status ||
                            "COMPLETED",

                        // Audit info
                        createdBy:
                            paymentDoc.createdBy?.name ||
                            paymentDoc.createdBy ||
                            "SYSTEM",

                        createdAt:
                            paymentDoc.createdAt,

                        updatedAt:
                            paymentDoc.updatedAt,
                    };
                });
            } else {
                // Fallback from seller settlement
                paymentTimeline = [
                    ...(onlineAmount > 0
                        ? [
                            {
                                date:
                                    item.updatedAt ||
                                    item.createdAt,
                                amount: onlineAmount,
                                type: "ONLINE_PAYMENT",
                                paymentType: "ONLINE_PAYMENT",
                                paymentMode:
                                    settlement.onlinePayment
                                        ?.paymentMode || "",
                                adjustAgainst:
                                    settlement.onlinePayment
                                        ?.paymentMode || "",
                                transactionId:
                                    settlement.onlinePayment
                                        ?.transactionId || "",
                                bankName:
                                    settlement.onlinePayment
                                        ?.bankName || "",
                                financeCompany: "",
                                receivedBy: "",
                                note:
                                    settlement.onlinePayment
                                        ?.notes || "",
                                remarks:
                                    settlement.onlinePayment
                                        ?.notes || "",
                                invoiceNumber: "",
                                receiptUrl: "",
                                status: "COMPLETED",
                                createdBy: "SYSTEM",
                            },
                        ]
                        : []),

                    ...(cashSettlementAmount > 0
                        ? [
                            {
                                date:
                                    item.updatedAt ||
                                    item.createdAt,
                                amount:
                                    cashSettlementAmount,
                                type: "CASH_PAYMENT",
                                paymentType: "CASH_PAYMENT",
                                paymentMode: "CASH",
                                adjustAgainst: "CASH",
                                transactionId: "",
                                bankName: "",
                                financeCompany: "",
                                receivedBy:
                                    settlement.cashPayment
                                        ?.receivedBy || "",
                                note:
                                    settlement.cashPayment
                                        ?.notes || "",
                                remarks:
                                    settlement.cashPayment
                                        ?.notes || "",
                                invoiceNumber: "",
                                receiptUrl: "",
                                status: "COMPLETED",
                                createdBy: "SYSTEM",
                            },
                        ]
                        : []),
                ];
            }

            // Sort timeline by date ascending
            paymentTimeline.sort(
                (a, b) =>
                    new Date(a.date) -
                    new Date(b.date)
            );


            const timelineTotal = paymentTimeline.reduce(
                (sum, entry) =>
                    sum + toNumber(entry.amount),
                0
            );

            const adjustmentAmount =
                settlementPaid - timelineTotal;

            if (adjustmentAmount !== 0) {
                paymentTimeline.push({
                    date:
                        item.updatedAt ||
                        item.createdAt,

                    amount: adjustmentAmount,

                    type: "ADJUSTMENT",
                    paymentType: "ADJUSTMENT",
                    paymentMode: "ADJUSTMENT",
                    adjustAgainst: "ADJUSTMENT",

                    transactionId: "",
                    bankName: "",
                    financeCompany: "",
                    receivedBy: "",

                    note:
                        "Auto-generated adjustment entry",

                    remarks:
                        "Difference between totalPaidAmount and payment timeline",

                    invoiceNumber: "",
                    receiptUrl: "",
                    status: "COMPLETED",
                    createdBy: "SYSTEM",
                });

                // Sort again after adding adjustment
                paymentTimeline.sort(
                    (a, b) =>
                        new Date(a.date) -
                        new Date(b.date)
                );
            }

            // ==========================================
            // RESPONSE
            // ==========================================
            return {
                _id: item._id,

                // SELLER DETAILS
                contact: {
                    type: seller.type || "",
                    name: seller.name || "",
                    phone: seller.phone || "",
                    altPhone:
                        seller.altPhone || "",
                    email: seller.email || "",
                    city: seller.city || "",
                    area: seller.area || "",
                },

                // CAR DETAILS
                carDetails: {
                    brand: carInfo.brand || "",
                    model: carInfo.model || "",
                    variant:
                        carInfo.variant || "",
                    registrationNumber:
                        carInfo.registrationNumber ||
                        "",
                    fuelType:
                        carInfo.fuelType || "",
                    transmission:
                        carInfo.transmission ||
                        "",
                    modelYear:
                        carInfo.year || null,
                    kmsDriven: toNumber(
                        carInfo.kmDriven
                    ),
                    condition:
                        carInfo.condition || "",
                },

                // PRICING
                expectedPrice,
                purchasePrice,
                adminSellingPrice,
                estimatedProfit,

                // PAYMENT SUMMARY
                payment: {
                    type: paymentType,

                    planned: {
                        ...paymentPlanned,
                        totalPlannedPayment,
                    },

                    paid: {
                        ...paymentPaid,
                        totalPaidPayment,
                    },

                    financeCompany:
                        payment.financeCompany ||
                        "",

                    transactions: {
                        upiTransactionId:
                            payment.upiTransactionId ||
                            settlement
                                .onlinePayment
                                ?.transactionId ||
                            "",

                        bankTransactionId:
                            payment.bankTransactionId ||
                            settlement
                                .onlinePayment
                                ?.transactionId ||
                            "",
                    },

                    paymentMode:
                        settlement
                            .onlinePayment
                            ?.paymentMode || "",

                    bankName:
                        settlement
                            .onlinePayment
                            ?.bankName || "",

                    notes:
                        payment.notes ||
                        settlement
                            .onlinePayment
                            ?.notes ||
                        settlement
                            .cashPayment
                            ?.notes ||
                        "",
                },

                // PAYMENT TIMELINE
                paymentTimeline,

                // SELLER SETTLEMENT
                sellerSettlement: {
                    totalPurchaseAmount:
                        toNumber(
                            settlement.totalPurchaseAmount
                        ),
                    totalPaidAmount:
                        settlementPaid,
                    dueAmount:
                        settlementDue,

                    onlinePayment: {
                        paymentMode:
                            settlement
                                .onlinePayment
                                ?.paymentMode ||
                            "",
                        bankName:
                            settlement
                                .onlinePayment
                                ?.bankName ||
                            "",
                        transactionId:
                            settlement
                                .onlinePayment
                                ?.transactionId ||
                            "",
                        amount:
                            onlineAmount,
                        notes:
                            settlement
                                .onlinePayment
                                ?.notes ||
                            "",
                    },

                    cashPayment: {
                        amount:
                            cashSettlementAmount,
                        receivedBy:
                            settlement
                                .cashPayment
                                ?.receivedBy ||
                            "",
                        notes:
                            settlement
                                .cashPayment
                                ?.notes ||
                            "",
                    },
                },

                // DOCUMENTS
                sellerDocuments:
                    item.sellerDocuments || [],

                // OTHER DETAILS
                source: item.source || "",
                status: item.status || "",
                createdAt: item.createdAt,
                updatedAt: item.updatedAt,
            };
        })
    );

    // ==========================================
    // SUMMARY
    // ==========================================
    const totalPurchaseCost =
        calculateSummary(
            data,
            "purchasePrice"
        );

    const projectedRevenue =
        calculateSummary(
            data,
            "adminSellingPrice"
        );

    const projectedProfit =
        calculateSummary(
            data,
            "estimatedProfit"
        );

    const totalSettlementPaid =
        data.reduce(
            (sum, item) =>
                sum +
                toNumber(
                    item.sellerSettlement
                        .totalPaidAmount
                ),
            0
        );

    const totalSettlementDue =
        data.reduce(
            (sum, item) =>
                sum +
                toNumber(
                    item.sellerSettlement
                        .dueAmount
                ),
            0
        );

    const summary = {
        totalPurchases: data.length,
        totalPurchaseCost,
        projectedRevenue,
        projectedProfit,
        totalSettlementPaid,
        totalSettlementDue,
        averagePurchasePrice:
            data.length > 0
                ? Number(
                    (
                        totalPurchaseCost /
                        data.length
                    ).toFixed(2)
                )
                : 0,
    };

    return {
        summary,
        data,
    };
};

/* =========================================================
   EXPENSE REPORT
========================================================= */
const getExpenseReportData = async (role = null) => {
    // ==========================================
    // FETCH DATA WITH OPTIONAL ROLE FILTER
    // ==========================================
    let expenses = await Expense.find()
        .populate({
            path: "person",
            select:
                "name role phone email department designation",
            match: role
                ? {
                    role: new RegExp(`^${role}$`, "i"),
                }
                : {},
        })
        .sort({ date: -1, createdAt: -1 });

    // Remove records where person did not match the role
    if (role) {
        expenses = expenses.filter(
            (item) => item.person
        );
    }

    // ==========================================
    // MAP DATA + RUNNING BALANCE
    // ==========================================
    let runningBalance = 0;

    const data = expenses.map((item) => {
        const amount = toNumber(item.amount);
        const taxAmount = toNumber(item.taxAmount);
        const gstAmount = toNumber(item.gstAmount);
        const totalAmount =
            amount + taxAmount + gstAmount;

        const entryType =
            totalAmount < 0
                ? "REFUND"
                : "EXPENSE";

        const isRefund =
            totalAmount < 0;

        runningBalance += totalAmount;

        return {
            _id: item._id,

            // PERSON DETAILS
            person: item.person
                ? {
                    _id: item.person._id,
                    name: item.person.name || "",
                    role: item.person.role || "",
                    phone: item.person.phone || "",
                    email: item.person.email || "",
                    department:
                        item.person.department || "",
                    designation:
                        item.person.designation || "",
                }
                : null,

            // EXPENSE DETAILS
            title: item.title || "",
            description:
                item.description || "",
            category:
                item.category || "OTHER",
            subCategory:
                item.subCategory || "",

            amount,
            taxAmount,
            gstAmount,
            totalAmount,

            entryType,
            isRefund,
            runningBalance,

            // PAYMENT DETAILS
            payment: {
                paymentMode:
                    item.paymentMode || "CASH",
                paymentStatus:
                    item.paymentStatus || "PAID",
                transactionId:
                    item.transactionId || "",
                referenceNumber:
                    item.referenceNumber || "",
                chequeNumber:
                    item.chequeNumber || "",
                bankName:
                    item.bankName || "",
                accountNumber:
                    item.accountNumber || "",
                paidBy:
                    item.paidBy || "",
            },

            // VENDOR DETAILS
            vendor: {
                name:
                    item.vendorName || "",
                phone:
                    item.vendorPhone || "",
                email:
                    item.vendorEmail || "",
                gstNumber:
                    item.vendorGST || "",
            },

            // DOCUMENTS
            attachments:
                item.attachments || [],
            billUrl:
                item.billUrl || "",
            invoiceNumber:
                item.invoiceNumber || "",

            // NOTES
            notes:
                item.notes || "",
            remarks:
                item.remarks || "",

            // DATES
            date: item.date,
            createdAt:
                item.createdAt,
            updatedAt:
                item.updatedAt,
        };
    });

    // ==========================================
    // FINANCIAL TOTALS
    // ==========================================
    const grossExpenses = data
        .filter(
            (item) =>
                item.totalAmount > 0
        )
        .reduce(
            (sum, item) =>
                sum +
                toNumber(item.totalAmount),
            0
        );

    const totalRefunds = data
        .filter(
            (item) =>
                item.totalAmount < 0
        )
        .reduce(
            (sum, item) =>
                sum +
                toNumber(item.totalAmount),
            0
        );

    const netExpenses = data.reduce(
        (sum, item) =>
            sum +
            toNumber(item.totalAmount),
        0
    );

    const totalTaxAmount = data.reduce(
        (sum, item) =>
            sum +
            toNumber(item.taxAmount),
        0
    );

    const totalGSTAmount = data.reduce(
        (sum, item) =>
            sum +
            toNumber(item.gstAmount),
        0
    );

    // ==========================================
    // GROUPED SUMMARIES
    // ==========================================
    const buildGroupedSummary = (
        keyBuilder
    ) =>
        Object.entries(
            data.reduce(
                (acc, item) => {
                    const key =
                        keyBuilder(item) ||
                        "Unassigned";

                    acc[key] =
                        (acc[key] || 0) +
                        toNumber(
                            item.totalAmount
                        );

                    return acc;
                },
                {}
            )
        )
            .map(([key, amount]) => ({
                key,
                amount,
            }))
            .sort(
                (a, b) =>
                    b.amount - a.amount
            );

    const byMonth = Object.entries(
        data.reduce((acc, item) => {
            const month =
                new Date(
                    item.date
                ).toLocaleString(
                    "en-IN",
                    {
                        month: "long",
                        year: "numeric",
                    }
                );

            acc[month] =
                (acc[month] || 0) +
                toNumber(
                    item.totalAmount
                );

            return acc;
        }, {})
    ).map(([month, amount]) => ({
        month,
        amount,
    }));

    const byPerson =
        buildGroupedSummary(
            (item) =>
                item.person?.name
        ).map((item) => ({
            name: item.key,
            amount: item.amount,
        }));

    const byRole =
        buildGroupedSummary(
            (item) =>
                item.person?.role
        ).map((item) => ({
            role: item.key,
            amount: item.amount,
        }));

    const byCategory =
        buildGroupedSummary(
            (item) =>
                item.category
        ).map((item) => ({
            category: item.key,
            amount: item.amount,
        }));

    const byPaymentMode =
        buildGroupedSummary(
            (item) =>
                item.payment
                    ?.paymentMode
        ).map((item) => ({
            paymentMode:
                item.key,
            amount: item.amount,
        }));

    // ==========================================
    // TOP LISTS
    // ==========================================
    const topExpenses = [...data]
        .filter(
            (item) =>
                item.totalAmount > 0
        )
        .sort(
            (a, b) =>
                b.totalAmount -
                a.totalAmount
        )
        .slice(0, 10);

    const topRefunds = [...data]
        .filter(
            (item) =>
                item.totalAmount < 0
        )
        .sort(
            (a, b) =>
                a.totalAmount -
                b.totalAmount
        )
        .slice(0, 10);

    // ==========================================
    // CALCULATED METRICS
    // ==========================================
    const refundPercentage =
        grossExpenses > 0
            ? Number(
                (
                    (Math.abs(
                        totalRefunds
                    ) /
                        grossExpenses) *
                    100
                ).toFixed(2)
            )
            : 0;

    const expenseCount = data.filter(
        (item) =>
            item.entryType ===
            "EXPENSE"
    ).length;

    const refundCount = data.filter(
        (item) =>
            item.entryType ===
            "REFUND"
    ).length;

    const categoryCount =
        byCategory.length;

    const personCount =
        byPerson.length;

    const averageExpense =
        data.length > 0
            ? Number(
                (
                    netExpenses /
                    data.length
                ).toFixed(2)
            )
            : 0;

    const averageMonthlyExpense =
        byMonth.length > 0
            ? Number(
                (
                    netExpenses /
                    byMonth.length
                ).toFixed(2)
            )
            : 0;

    const dateRange = {
        from:
            data.length > 0
                ? data[
                    data.length - 1
                ].date
                : null,
        to:
            data.length > 0
                ? data[0].date
                : null,
    };

    // ==========================================
    // SUMMARY
    // ==========================================
    const summary = {
        totalExpenses:
            data.length,

        expenseCount,
        refundCount,

        grossExpenses,
        totalRefunds,
        netExpenses,

        totalAmount:
            netExpenses,
        totalTaxAmount,
        totalGSTAmount,
        grandTotal:
            netExpenses,

        averageExpense,
        averageMonthlyExpense,

        refundPercentage,

        categoryCount,
        personCount,

        dateRange,

        highestExpense:
            topExpenses[0] || null,
        highestRefund:
            topRefunds[0] || null,

        byPaymentMode,
        byCategory,
        byMonth,
        byPerson,
        byRole,

        topExpenses,
        topRefunds,
    };

    // ==========================================
    // RETURN
    // ==========================================
    return {
        summary,
        data,
    };
};

/* =========================================================
   INVENTORY REPORT
========================================================= */
const getInventoryReportData = async () => {
    // ==========================================
    // FETCH INVENTORY
    // ==========================================
    const cars = await Car.find()
        .sort({ createdAt: -1 });

    // ==========================================
    // MAP DATA
    // ==========================================
    const data = cars.map((car) => {
        // --------------------------------------
        // BASIC PRICING
        // --------------------------------------
        const purchasePrice = toNumber(
            car.purchasePrice ||
            car.sellerPrice
        );

        const sellingPrice = toNumber(
            car.sellingPrice ||
            car.adminSellingPrice ||
            car.buyerPrice
        );

        const potentialProfit =
            sellingPrice - purchasePrice;

        // --------------------------------------
        // CAR DETAILS
        // --------------------------------------
        const carDetails = car.car || car;

        // --------------------------------------
        // CONTACT DETAILS
        // --------------------------------------
        const seller = car.seller || {};
        const buyer = car.buyer || {};

        // --------------------------------------
        // DOCUMENTS
        // --------------------------------------
        const documents = {
            rcImage:
                car.rcDetails?.rcImage || "",
            insurance:
                car.insurance || "",
            puc:
                car.puc || "",
            sellerDocuments:
                car.sellerDocuments || [],
            buyerKyc:
                car.buyerKyc || {},
            buyerRto:
                car.buyerRto || {},
        };

        // --------------------------------------
        // SETTLEMENT
        // --------------------------------------
        const settlement =
            car.sellerSettlement || {};

        // --------------------------------------
        // INVENTORY AGE
        // --------------------------------------
        const inventoryAgeDays = Math.floor(
            (new Date() -
                new Date(car.createdAt)) /
            (1000 * 60 * 60 * 24)
        );

        // --------------------------------------
        // RESPONSE
        // --------------------------------------
        return {
            _id: car._id,

            // Vehicle details
            carDetails: {
                brand:
                    carDetails.brand || "",
                model:
                    carDetails.model || "",
                variant:
                    carDetails.variant || "",
                registrationNumber:
                    carDetails.registrationNumber ||
                    "",
                fuelType:
                    carDetails.fuelType || "",
                transmission:
                    carDetails.transmission ||
                    "",
                modelYear:
                    carDetails.year ||
                    carDetails.modelYear ||
                    null,
                kmsDriven: toNumber(
                    carDetails.kmDriven ||
                    carDetails.kmsDriven
                ),
                ownership:
                    carDetails.ownership ||
                    car.ownership ||
                    "",
                color:
                    carDetails.color || "",
                condition:
                    carDetails.condition ||
                    "",
                status:
                    car.status ||
                    carDetails.status ||
                    "",
                source:
                    car.source || "",
            },

            // Seller information
            seller: {
                type:
                    seller.type || "",
                name:
                    seller.name || "",
                phone:
                    seller.phone || "",
                altPhone:
                    seller.altPhone || "",
                email:
                    seller.email || "",
                city:
                    seller.city || "",
                area:
                    seller.area || "",
            },

            // Buyer information (if sold)
            buyer: {
                name:
                    buyer.name || "",
                phone:
                    buyer.phone || "",
                email:
                    buyer.email || "",
                city:
                    buyer.city || "",
            },

            // Financials
            financials: {
                expectedPrice: toNumber(
                    car.expectedPrice
                ),
                purchasePrice,
                sellingPrice,
                potentialProfit,
                roiPercentage:
                    purchasePrice > 0
                        ? Number(
                            (
                                (potentialProfit /
                                    purchasePrice) *
                                100
                            ).toFixed(2)
                        )
                        : 0,
            },

            // Settlement
            sellerSettlement: {
                totalPurchaseAmount: toNumber(
                    settlement.totalPurchaseAmount
                ),
                totalPaidAmount: toNumber(
                    settlement.totalPaidAmount
                ),
                dueAmount: toNumber(
                    settlement.dueAmount
                ),
            },

            // Inventory metrics
            inventoryAgeDays,
            ageCategory:
                inventoryAgeDays <= 30
                    ? "0-30 Days"
                    : inventoryAgeDays <= 60
                        ? "31-60 Days"
                        : inventoryAgeDays <= 90
                            ? "61-90 Days"
                            : "90+ Days",

            // Media & documents
            images:
                carDetails.images || [],
            coverImage:
                carDetails.coverImage || "",
            videos:
                carDetails.videos || [],
            documents,

            // Metadata
            source:
                car.source || "",
            status:
                car.status || "",
            createdAt:
                car.createdAt,
            updatedAt:
                car.updatedAt,
        };
    });

    // ==========================================
    // SUMMARY CALCULATIONS
    // ==========================================
    const totalInvestment = data.reduce(
        (sum, item) =>
            sum +
            toNumber(
                item.financials.purchasePrice
            ),
        0
    );

    const totalExpectedRevenue =
        data.reduce(
            (sum, item) =>
                sum +
                toNumber(
                    item.financials
                        .sellingPrice
                ),
            0
        );

    const totalPotentialProfit =
        data.reduce(
            (sum, item) =>
                sum +
                toNumber(
                    item.financials
                        .potentialProfit
                ),
            0
        );

    const averageCarValue =
        data.length > 0
            ? Number(
                (
                    totalExpectedRevenue /
                    data.length
                ).toFixed(2)
            )
            : 0;

    const averageInventoryAge =
        data.length > 0
            ? Number(
                (
                    data.reduce(
                        (sum, item) =>
                            sum +
                            toNumber(
                                item.inventoryAgeDays
                            ),
                        0
                    ) / data.length
                ).toFixed(2)
            )
            : 0;

    // ==========================================
    // STATUS BREAKDOWN
    // ==========================================
    const byStatus = Object.entries(
        data.reduce((acc, item) => {
            const key =
                item.status || "UNKNOWN";

            acc[key] =
                (acc[key] || 0) + 1;

            return acc;
        }, {})
    ).map(([status, count]) => ({
        status,
        count,
    }));

    // ==========================================
    // BRAND BREAKDOWN
    // ==========================================
    const byBrand = Object.entries(
        data.reduce((acc, item) => {
            const key =
                item.carDetails.brand ||
                "UNKNOWN";

            acc[key] =
                (acc[key] || 0) + 1;

            return acc;
        }, {})
    )
        .map(([brand, count]) => ({
            brand,
            count,
        }))
        .sort(
            (a, b) =>
                b.count - a.count
        );

    // ==========================================
    // AGE BREAKDOWN
    // ==========================================
    const byAgeCategory =
        Object.entries(
            data.reduce((acc, item) => {
                const key =
                    item.ageCategory;

                acc[key] =
                    (acc[key] || 0) + 1;

                return acc;
            }, {})
        ).map(
            ([ageCategory, count]) => ({
                ageCategory,
                count,
            })
        );

    // ==========================================
    // TOP PROFIT CARS
    // ==========================================
    const topPotentialProfitCars =
        [...data]
            .sort(
                (a, b) =>
                    b.financials
                        .potentialProfit -
                    a.financials
                        .potentialProfit
            )
            .slice(0, 10);

    // ==========================================
    // LOWEST ROI CARS
    // ==========================================
    const lowestROICars =
        [...data]
            .sort(
                (a, b) =>
                    a.financials
                        .roiPercentage -
                    b.financials
                        .roiPercentage
            )
            .slice(0, 10);

    // ==========================================
    // SUMMARY
    // ==========================================
    const summary = {
        totalCars: data.length,

        totalInvestment,
        totalExpectedRevenue,
        totalPotentialProfit,

        averageCarValue,
        averageInventoryAge,

        overallROI:
            totalInvestment > 0
                ? Number(
                    (
                        (totalPotentialProfit /
                            totalInvestment) *
                        100
                    ).toFixed(2)
                )
                : 0,

        inStockCount: data.filter(
            (item) =>
                item.status ===
                "IN_STOCK"
        ).length,

        soldCount: data.filter(
            (item) =>
                item.status ===
                "SOLD"
        ).length,

        reservedCount:
            data.filter(
                (item) =>
                    item.status ===
                    "RESERVED"
            ).length,

        byStatus,
        byBrand,
        byAgeCategory,

        topPotentialProfitCars,
        lowestROICars,

        highestProfitCar:
            topPotentialProfitCars[0] ||
            null,

        slowMovingCars:
            data.filter(
                (item) =>
                    item.inventoryAgeDays >
                    90
            ),
    };

    // ==========================================
    // RETURN
    // ==========================================
    return {
        summary,
        data,
    };
};

/* =========================================================
   SELL REQUESTS REPORT
========================================================= */
const getSellRequestsReportData = async () => {
    const requests = await SellRequest.find()
        .populate("contact", "name phone email")
        .populate(
            "carDetails",
            "brand model variant registrationNumber"
        )
        .sort({ createdAt: -1 });

    const data = requests.map((item) => ({
        _id: item._id,

        contact: item.contact
            ? {
                name: item.contact.name,
                phone: item.contact.phone,
                email: item.contact.email,
            }
            : null,

        carDetails: item.carDetails
            ? {
                brand: item.carDetails.brand,
                model: item.carDetails.model,
                variant: item.carDetails.variant,
                registrationNumber:
                    item.carDetails.registrationNumber,
            }
            : null,

        expectedPrice: toNumber(item.expectedPrice),
        adminSellingPrice: toNumber(item.adminSellingPrice),
        status: item.status,
        createdAt: item.createdAt,
    }));

    const summary = {
        totalRequests: data.length,
        approvedRequests: data.filter(
            (item) => item.status === "APPROVED"
        ).length,
        pendingRequests: data.filter(
            (item) => item.status === "PENDING"
        ).length,
        rejectedRequests: data.filter(
            (item) => item.status === "REJECTED"
        ).length,
    };

    return { summary, data };
};

/* =========================================================
   DASHBOARD SUMMARY
========================================================= */
const getDashboardSummaryData = async () => {
    // ==========================================
    // FETCH RAW DATA
    // ==========================================
    const [
        salesReport,
        purchaseReport,
        inventoryReport,
        expenseReport,
        totalSellRequests,
    ] = await Promise.all([
        getSalesReportData(),
        getPurchaseReportData(),
        getInventoryReportData(),
        getExpenseReportData(),
        SellRequest.countDocuments(),
    ]);

    // ==========================================
    // EXTRACT SUMMARIES
    // ==========================================
    const sales = salesReport.summary;
    const purchases = purchaseReport.summary;
    const inventory = inventoryReport.summary;
    const expenses = expenseReport.summary;

    // ==========================================
    // BUSINESS METRICS
    // ==========================================
    const grossProfit =
        toNumber(sales.totalProfit);

    const operatingExpenses =
        toNumber(expenses.netExpenses);

    const netProfit =
        grossProfit - operatingExpenses;

    const receivables =
        toNumber(sales.totalPending);

    const payables =
        toNumber(
            purchases.totalSettlementDue
        );

    const cashInHand =
        toNumber(sales.totalReceived) -
        toNumber(
            purchases.totalSettlementPaid
        ) -
        operatingExpenses;

    // ==========================================
    // ALERTS
    // ==========================================
    const slowMovingCars =
        inventory.slowMovingCars?.length ||
        0;

    const pendingCustomerPayments =
        sales.data?.filter(
            (item) =>
                toNumber(
                    item.remainingAmount
                ) > 0
        ).length || 0;

    const pendingSellerPayments =
        purchaseReport.data?.filter(
            (item) =>
                toNumber(
                    item.sellerSettlement
                        ?.dueAmount
                ) > 0
        ).length || 0;

    // ==========================================
    // DASHBOARD RESPONSE
    // ==========================================
    return {
        sales: {
            totalSales:
                sales.totalSales || 0,
            grossRevenue:
                sales.grossRevenue || 0,
            totalReceived:
                sales.totalReceived || 0,
            totalPending:
                sales.totalPending || 0,
            totalProfit:
                sales.totalProfit || 0,
            averageSaleValue:
                sales.averageSaleValue || 0,
        },

        inventory: {
            totalCars:
                inventory.totalCars || 0,
            totalInvestment:
                inventory.totalInvestment || 0,
            totalExpectedRevenue:
                inventory.totalExpectedRevenue ||
                0,
            totalPotentialProfit:
                inventory.totalPotentialProfit ||
                0,
            overallROI:
                inventory.overallROI || 0,
            inStockCount:
                inventory.inStockCount || 0,
            soldCount:
                inventory.soldCount || 0,
            reservedCount:
                inventory.reservedCount ||
                0,
            averageInventoryAge:
                inventory.averageInventoryAge ||
                0,
        },

        purchases: {
            totalPurchases:
                purchases.totalPurchases ||
                0,
            totalPurchaseCost:
                purchases.totalPurchaseCost ||
                0,
            projectedRevenue:
                purchases.projectedRevenue ||
                0,
            projectedProfit:
                purchases.projectedProfit ||
                0,
            totalSettlementPaid:
                purchases.totalSettlementPaid ||
                0,
            totalSettlementDue:
                purchases.totalSettlementDue ||
                0,
        },

        expenses: {
            totalExpenses:
                expenses.totalExpenses || 0,
            grossExpenses:
                expenses.grossExpenses || 0,
            totalRefunds:
                Math.abs(
                    expenses.totalRefunds || 0
                ),
            netExpenses:
                expenses.netExpenses || 0,
            averageExpense:
                expenses.averageExpense ||
                0,
        },

        business: {
            grossProfit,
            operatingExpenses,
            netProfit,
            cashInHand,
            receivables,
            payables,
        },

        operations: {
            totalSellRequests,
        },

        alerts: {
            slowMovingCars,
            pendingCustomerPayments,
            pendingSellerPayments,
        },

        generatedAt: new Date(),
    };
};

module.exports = {
    getSalesReportData,
    getPurchaseReportData,
    getExpenseReportData,
    getInventoryReportData,
    getSellRequestsReportData,
    getDashboardSummaryData,
};