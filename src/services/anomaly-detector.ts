import type {
  RazorpayPayment,
  RazorpaySettlement,
  RazorpayRefund,
  Anomaly,
} from "@/types.js";
import { logger } from "@/logger.js";
import { sendAlertToFinance } from "@/services/whatsapp-client.js";

const LARGE_FAILURE_THRESHOLD = 500000; // ₹5,000 in paise
const REFUND_SPIKE_MULTIPLIER = 1.5;

export type AnomalyContext = {
  payments: RazorpayPayment[];
  settlements: RazorpaySettlement[];
  refunds: RazorpayRefund[];
  priorRefundCounts: number[];
};

export const detectAnomalies = async (
  ctx: AnomalyContext
): Promise<Anomaly[]> => {
  const anomalies: Anomaly[] = [];

  const largeFailures = detectLargeFailures(ctx.payments);
  anomalies.push(...largeFailures);

  const unmatchedSettlements = detectUnmatchedSettlements(ctx.settlements);
  anomalies.push(...unmatchedSettlements);

  const refundSpike = detectRefundSpike(ctx.refunds.length, ctx.priorRefundCounts);
  if (refundSpike) anomalies.push(refundSpike);

  for (const anomaly of anomalies) {
    await sendAlert(anomaly);
  }

  if (anomalies.length > 0) {
    logger.info(`Detected ${anomalies.length} anomalies`);
  }

  return anomalies;
};

const detectLargeFailures = (payments: RazorpayPayment[]): Anomaly[] => {
  const largeFailed = payments.filter(
    (p) => p.status === "failed" && p.amount >= LARGE_FAILURE_THRESHOLD
  );

  return largeFailed.map((p) => ({
    type: "large_failure" as const,
    severity: "high" as const,
    message: `High-value payment failed: ₹${(p.amount / 100).toLocaleString("en-IN")} — ${p.description ?? "Unknown reason"}`,
    details: {
      payment_id: p.id,
      amount: p.amount,
      reason: p.description,
      contact: p.contact,
      email: p.email,
    },
  }));
};

const detectUnmatchedSettlements = (
  settlements: RazorpaySettlement[]
): Anomaly[] => {
  return settlements
    .filter((s) => s.status !== "settled" && s.status !== "completed")
    .map((s) => ({
      type: "unmatched_settlement" as const,
      severity: "medium" as const,
      message: `Settlement ${s.id}: amount ₹${(s.amount / 100).toLocaleString("en-IN")} — status: ${s.status}`,
      details: {
        settlement_id: s.id,
        amount: s.amount,
        status: s.status,
        utr: s.utr,
      },
    }));
};

const detectRefundSpike = (
  currentCount: number,
  priorCounts: number[]
): Anomaly | null => {
  if (priorCounts.length === 0 || currentCount === 0) return null;

  const avgPrior =
    priorCounts.reduce((sum, c) => sum + c, 0) / priorCounts.length;
  if (avgPrior === 0) return null;

  const ratio = currentCount / avgPrior;
  if (ratio <= REFUND_SPIKE_MULTIPLIER) return null;

  const spikePercent = Math.round((ratio - 1) * 100);
  return {
    type: "refund_spike" as const,
    severity: "high" as const,
    message: `Refund spike detected: ${currentCount} refunds today vs ${avgPrior.toFixed(1)} avg (${spikePercent}% increase)`,
    details: {
      current_count: currentCount,
      prior_7day_avg: avgPrior,
      spike_percent: spikePercent,
    },
  };
};

const sendAlert = async (anomaly: Anomaly): Promise<void> => {
  if (anomaly.severity === "high") {
    await sendAlertToFinance(anomaly.type.toUpperCase(), anomaly.message);
  }
};
