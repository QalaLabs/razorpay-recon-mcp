import { logger } from "@/logger.js";
import {
  fetchPayments,
  fetchRefunds,
  fetchSettlements,
  fetchOrders,
  fetchPayouts,
  fetchSettlementRecon,
  disconnect,
} from "@/services/razorpay-client.js";
import { reconcile } from "@/services/reconciler.js";
import {
  detectAnomalies,
  type AnomalyContext,
} from "@/services/anomaly-detector.js";
import { createDraftJournalEntry } from "@/services/odoo-client.js";
import { sendWhatsApp } from "@/services/whatsapp-client.js";
import { generateSummaryReport } from "@/templates/summary-report.js";
import { config } from "@/config.js";

export type PipelineResult = {
  date: string;
  paymentsCount: number;
  reconciled: {
    matched: number;
    unmatched: number;
    refunds: number;
    failed: number;
    matchRate: number;
  };
  settledAmount: number;
  feesAmount: number;
  payoutsCount: number;
  anomaliesCount: number;
  odooEntriesCreated: number;
  reportSent: boolean;
};

export const runDailyPipeline = async (
  targetDate?: Date
): Promise<PipelineResult> => {
  const date = targetDate ?? new Date();
  const yesterday = new Date(date);
  yesterday.setDate(yesterday.getDate() - 1);
  yesterday.setHours(0, 0, 0, 0);

  const today = new Date(date);
  today.setHours(23, 59, 59, 999);

  const dateStr = yesterday.toISOString().split("T")[0];

  logger.info(`Starting daily pipeline for ${dateStr}`);

  // Fetch prior 7 days refund data for spike detection
  const priorStart = new Date(yesterday);
  priorStart.setDate(priorStart.getDate() - 7);
  const priorRefundCounts: number[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(priorStart);
    d.setDate(d.getDate() + i);
    const end = new Date(d);
    end.setHours(23, 59, 59, 999);
    const priorRefunds = await fetchRefunds(d, end);
    priorRefundCounts.push(priorRefunds.length);
  }

  const [payments, refunds, settlements, orders, payouts] = await Promise.all([
    fetchPayments(yesterday, today),
    fetchRefunds(yesterday, today),
    fetchSettlements(yesterday, today),
    fetchOrders(yesterday, today),
    fetchPayouts(yesterday, today),
  ]);

  logger.info(
    `Fetched: ${payments.length} payments, ${refunds.length} refunds, ${settlements.length} settlements, ${orders.length} orders, ${payouts.length} payouts`
  );

  // Run reconciliation
  const reconResult = await reconcile(payments, refunds, orders);

  // Detect anomalies
  const anomalyCtx: AnomalyContext = {
    payments,
    settlements,
    refunds,
    priorRefundCounts,
  };
  const anomalies = await detectAnomalies(anomalyCtx);

  // Create Odoo draft journal entries for matched payments
  let odooEntriesCreated = 0;
  if (config.odoo.baseUrl) {
    for (const tx of reconResult.transactions) {
      if (tx.classification === "matched") {
        const id = await createDraftJournalEntry({
          ref: tx.payment_id,
          amount: tx.amount,
          type: "revenue",
          partner: tx.odoo_order_name,
          date: dateStr,
          payment_id: tx.payment_id,
          order_id: tx.order_id,
        });
        if (id !== null) odooEntriesCreated++;
      }
    }
  }

  // Calculate settlement totals
  const settledAmount = settlements.reduce((sum, s) => sum + s.amount, 0);
  const feesAmount = settlements.reduce((sum, s) => sum + (s.fees ?? 0), 0);
  const totalAmount = payments.reduce((sum, p) => sum + p.amount, 0);

  // Generate summary report
  const report = generateSummaryReport(
    dateStr,
    {
      totalPayments: payments.length,
      totalAmount,
      matched: reconResult.matched,
      unmatched: reconResult.unmatched,
      refunds: reconResult.refunds,
      failed: reconResult.failed,
      totalSettled: settledAmount,
      totalFees: feesAmount,
      totalPayouts: payouts.length,
      matchRate: reconResult.matchRate,
    },
    anomalies.map((a) => a.message)
  );

  // Send report via WhatsApp
  let reportSent = false;
  if (config.financeTeamPhone) {
    reportSent = await sendWhatsApp(
      config.financeTeamPhone,
      `📊 Daily Payment Reconciliation - ${dateStr}\n\n` +
        `Payments: ${payments.length} | Matched: ${reconResult.matched} | Unmatched: ${reconResult.unmatched}\n` +
        `Refunds: ${reconResult.refunds} | Failed: ${reconResult.failed}\n` +
        `Match Rate: ${(reconResult.matchRate * 100).toFixed(1)}%\n` +
        `Settled: ₹${(settledAmount / 100).toLocaleString("en-IN")}\n` +
        `Fees: ₹${(feesAmount / 100).toLocaleString("en-IN")}\n` +
        `Anomalies: ${anomalies.length}`,
      config.convertway.reportTemplateId
    );
  }

  logger.info(`Daily pipeline complete for ${dateStr}`);

  return {
    date: dateStr,
    paymentsCount: payments.length,
    reconciled: {
      matched: reconResult.matched,
      unmatched: reconResult.unmatched,
      refunds: reconResult.refunds,
      failed: reconResult.failed,
      matchRate: reconResult.matchRate,
    },
    settledAmount,
    feesAmount,
    payoutsCount: payouts.length,
    anomaliesCount: anomalies.length,
    odooEntriesCreated,
    reportSent,
  };
};

export const runBacktest = async (days: number = 30): Promise<void> => {
  logger.info(`Starting backtest for last ${days} days`);

  const results: PipelineResult[] = [];
  const today = new Date();

  for (let i = 1; i <= days; i++) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    logger.info(`Backtesting: ${d.toISOString().split("T")[0]}`);
    const result = await runDailyPipeline(d);
    results.push(result);
  }

  const avgMatchRate =
    results.reduce((sum, r) => sum + r.reconciled.matchRate, 0) / results.length;
  const totalPayments = results.reduce((sum, r) => sum + r.paymentsCount, 0);
  const totalMatched = results.reduce((sum, r) => sum + r.reconciled.matched, 0);
  const totalAnomalies = results.reduce((sum, r) => sum + r.anomaliesCount, 0);

  const backtestReport = [
    `# Razorpay Backtest Report — Last ${days} Days`,
    "",
    `| Metric | Value |`,
    `|--------|-------|`,
    `| Days Backtested | ${results.length} |`,
    `| Total Payments | ${totalPayments} |`,
    `| Total Matched | ${totalMatched} |`,
    `| Avg Match Rate | ${(avgMatchRate * 100).toFixed(1)}% |`,
    `| Total Anomalies | ${totalAnomalies} |`,
    `| Dates | ${results[0]?.date} to ${results[results.length - 1]?.date} |`,
    "",
  ].join("\n");

  console.log(backtestReport);
  logger.info("Backtest complete");
};
