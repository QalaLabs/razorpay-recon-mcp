export const generateSummaryReport = (
  date: string,
  summary: {
    totalPayments: number;
    totalAmount: number;
    matched: number;
    unmatched: number;
    refunds: number;
    failed: number;
    totalSettled: number;
    totalFees: number;
    totalPayouts: number;
    matchRate: number;
  },
  anomalies: string[]
): string => {
  const { totalPayments, totalAmount, matched, unmatched, refunds, failed, totalSettled, totalFees, totalPayouts, matchRate } = summary;

  return [
    `# Razorpay Daily Payment Reconciliation — ${date}`,
    "",
    "## Summary",
    "",
    `| Metric | Value |`,
    `|--------|-------|`,
    `| Total Payments | ${totalPayments} |`,
    `| Total Amount | ₹${(totalAmount / 100).toLocaleString("en-IN")} |`,
    `| Matched | ${matched} |`,
    `| Unmatched | ${unmatched} |`,
    `| Refunds | ${refunds} |`,
    `| Failed | ${failed} |`,
    `| Match Rate | ${(matchRate * 100).toFixed(1)}% |`,
    `| Total Settled | ₹${(totalSettled / 100).toLocaleString("en-IN")} |`,
    `| Total Fees | ₹${(totalFees / 100).toLocaleString("en-IN")} |`,
    `| Total Payouts | ₹${(totalPayouts / 100).toLocaleString("en-IN")} |`,
    "",
    anomalies.length > 0
      ? [
          "## Anomalies Detected",
          "",
          ...anomalies.map((a, i) => `${i + 1}. ${a}`),
          "",
        ].join("\n")
      : "✅ No anomalies detected.",
    "",
    "---",
    `_Generated at ${new Date().toISOString()} by Razorpay Recon Pipeline_`,
  ].join("\n");
};
