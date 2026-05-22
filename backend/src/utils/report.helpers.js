// utils/report.helpers.js

/**
 * Safely convert any value to a number.
 * Returns 0 if the value is null, undefined, NaN, or empty.
 */
const toNumber = (value) => {
  const num = Number(value);
  return Number.isNaN(num) ? 0 : num;
};

/**
 * Determine payment status based on paid and total amounts.
 *
 * Examples:
 * paid = 0, total = 1000       => PENDING
 * paid = 500, total = 1000     => PARTIAL
 * paid = 1000, total = 1000    => PAID
 * paid = 1200, total = 1000    => PAID
 */
const getPaymentStatus = (paid, total) => {
  const paidAmount = toNumber(paid);
  const totalAmount = toNumber(total);

  if (totalAmount <= 0) return "PENDING";
  if (paidAmount >= totalAmount) return "PAID";
  if (paidAmount > 0) return "PARTIAL";
  return "PENDING";
};

/**
 * Sum a specific numeric field from an array of objects.
 *
 * Example:
 * calculateSummary(data, "amount")
 */
const calculateSummary = (rows = [], field) => {
  return rows.reduce((sum, row) => {
    return sum + toNumber(row?.[field]);
  }, 0);
};

/**
 * Format number as Indian currency.
 *
 * Example:
 * formatCurrency(1250000)
 * => ₹12,50,000
 */
const formatCurrency = (value) => {
  return `₹${toNumber(value).toLocaleString("en-IN")}`;
};

/**
 * Format a date to Indian locale.
 *
 * Example:
 * formatDate("2026-05-19")
 * => 19 May 2026
 */
const formatDate = (value) => {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

/**
 * Calculate percentage safely.
 *
 * Example:
 * calculatePercentage(25, 100) => 25
 */
const calculatePercentage = (part, total) => {
  const numerator = toNumber(part);
  const denominator = toNumber(total);

  if (denominator === 0) return 0;

  return Number(((numerator / denominator) * 100).toFixed(2));
};

module.exports = {
  toNumber,
  getPaymentStatus,
  calculateSummary,
  formatCurrency,
  formatDate,
  calculatePercentage,
};