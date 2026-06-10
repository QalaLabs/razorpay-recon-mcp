import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z as zod } from "zod";
import {
  fetchPayments,
  fetchRefunds,
  fetchSettlements,
  fetchOrders,
  fetchPayouts,
} from "@/services/razorpay-client.js";
import { reconcile } from "@/services/reconciler.js";
import {
  detectAnomalies,
  type AnomalyContext,
} from "@/services/anomaly-detector.js";
import { runDailyPipeline, runBacktest } from "@/services/daily-pipeline.js";
import { logger } from "@/logger.js";

const handleError = (err: unknown) => ({
  content: [
    {
      type: "text" as const,
      text: JSON.stringify({
        success: false,
        error: err instanceof Error ? err.message : String(err),
      }),
    },
  ],
});

export const initializeTools = (server: McpServer) => {
  server.tool(
    "get_payments",
    `Fetch Razorpay payments for a date range.
     Retrieves payment details including amount, status, method, and customer info.
     Use this when you need to see payment transactions, check payment statuses,
     or get data for reconciliation.

     Args:
         from_date: Start date (YYYY-MM-DD). Defaults to yesterday.
         to_date: End date (YYYY-MM-DD). Defaults to today.

     Returns: List of payments with id, amount (in paise), status, method, and timestamps.`,
    {
      from_date: zod.string().optional(),
      to_date: zod.string().optional(),
    },
    async ({ from_date: fromDate, to_date: toDate }) => {
      try {
        const from = fromDate
          ? new Date(fromDate)
          : new Date(Date.now() - 86400000);
        const to = toDate ? new Date(toDate) : new Date();
        const payments = await fetchPayments(from, to);
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(
                { count: payments.length, payments },
                null,
                2
              ),
            },
          ],
        };
      } catch (err) {
        return handleError(err);
      }
    }
  );

  server.tool(
    "get_refunds",
    `Fetch Razorpay refunds for a date range.
     Retrieves refund details including amount, payment_id, and status.
     Use this to check refund volumes, verify refund statuses,
     or detect refund anomalies.

     Args:
         from_date: Start date (YYYY-MM-DD). Defaults to yesterday.
         to_date: End date (YYYY-MM-DD). Defaults to today.

     Returns: List of refunds with id, payment_id, amount (in paise), and status.`,
    {
      from_date: zod.string().optional(),
      to_date: zod.string().optional(),
    },
    async ({ from_date: fromDate, to_date: toDate }) => {
      try {
        const from = fromDate
          ? new Date(fromDate)
          : new Date(Date.now() - 86400000);
        const to = toDate ? new Date(toDate) : new Date();
        const refunds = await fetchRefunds(from, to);
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(
                { count: refunds.length, refunds },
                null,
                2
              ),
            },
          ],
        };
      } catch (err) {
        return handleError(err);
      }
    }
  );

  server.tool(
    "get_settlements",
    `Fetch Razorpay settlements for a date range.
     Retrieves settlement details including amount, fees, tax, status, and UTR.
     Use this to check settlement status, reconcile amounts,
     or view fee breakdowns.

     Args:
         from_date: Start date (YYYY-MM-DD). Defaults to yesterday.
         to_date: End date (YYYY-MM-DD). Defaults to today.

     Returns: List of settlements with id, amount, fees, tax, and status.`,
    {
      from_date: zod.string().optional(),
      to_date: zod.string().optional(),
    },
    async ({ from_date: fromDate, to_date: toDate }) => {
      try {
        const from = fromDate
          ? new Date(fromDate)
          : new Date(Date.now() - 86400000);
        const to = toDate ? new Date(toDate) : new Date();
        const settlements = await fetchSettlements(from, to);
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(
                { count: settlements.length, settlements },
                null,
                2
              ),
            },
          ],
        };
      } catch (err) {
        return handleError(err);
      }
    }
  );

  server.tool(
    "reconcile_orders",
    `Reconcile Razorpay payments against Odoo orders.
     Fetches payments and orders from Razorpay, matches them against Odoo sale orders,
     and classifies each as: matched, unmatched, refund, or failed.
     Creates draft journal entries in Odoo for matched payments.

     Args:
         from_date: Start date (YYYY-MM-DD). Defaults to yesterday.
         to_date: End date (YYYY-MM-DD). Defaults to today.

     Returns: Reconciliation summary with match counts, rate, and transaction details.`,
    {
      from_date: zod.string().optional(),
      to_date: zod.string().optional(),
    },
    async ({ from_date: fromDate, to_date: toDate }) => {
      try {
        const from = fromDate
          ? new Date(fromDate)
          : new Date(Date.now() - 86400000);
        const to = toDate ? new Date(toDate) : new Date();

        const [payments, refunds, orders] = await Promise.all([
          fetchPayments(from, to),
          fetchRefunds(from, to),
          fetchOrders(from, to),
        ]);

        const result = await reconcile(payments, refunds, orders);

        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(
                {
                  summary: {
                    total: result.transactions.length,
                    matched: result.matched,
                    unmatched: result.unmatched,
                    refunds: result.refunds,
                    failed: result.failed,
                    match_rate: `${(result.matchRate * 100).toFixed(1)}%`,
                  },
                  transactions: result.transactions,
                },
                null,
                2
              ),
            },
          ],
        };
      } catch (err) {
        return handleError(err);
      }
    }
  );

  server.tool(
    "get_payout_status",
    `Fetch Razorpay payout details for a date range.
     Retrieves payout information including amount, status, UTR, and mode.
     Use this to check payout statuses, verify bank transfers,
     or reconcile payout amounts.

     Args:
         from_date: Start date (YYYY-MM-DD). Defaults to yesterday.
         to_date: End date (YYYY-MM-DD). Defaults to today.

     Returns: List of payouts with id, amount, status, utr, and mode.`,
    {
      from_date: zod.string().optional(),
      to_date: zod.string().optional(),
    },
    async ({ from_date: fromDate, to_date: toDate }) => {
      try {
        const from = fromDate
          ? new Date(fromDate)
          : new Date(Date.now() - 86400000);
        const to = toDate ? new Date(toDate) : new Date();
        const payouts = await fetchPayouts(from, to);
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(
                { count: payouts.length, payouts },
                null,
                2
              ),
            },
          ],
        };
      } catch (err) {
        return handleError(err);
      }
    }
  );

  server.tool(
    "run_daily_reconciliation",
    `Run the full daily reconciliation pipeline.
     Fetches all Razorpay data for the previous day, reconciles against Odoo orders,
     detects anomalies (large failures >₹5K, unmatched settlements, refund spikes),
     creates Odoo draft journal entries, and sends WhatsApp summary to finance team.

     Returns: Full pipeline result with payment counts, match rates, anomalies, and Odoo entries created.`,
    {},
    async () => {
      try {
        const result = await runDailyPipeline();
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(result, null, 2),
            },
          ],
        };
      } catch (err) {
        return handleError(err);
      }
    }
  );

  server.tool(
    "run_anomaly_detection",
    `Run anomaly detection on recent Razorpay data.
     Checks for: failed payments >₹5,000, unmatched settlements, and refund volume spikes.
     Sends WhatsApp alerts to the finance team for high-severity anomalies.

     Args:
         days: Number of days to look back for payment data (default: 1).

     Returns: List of detected anomalies with type, severity, and details.`,
    {
      days: zod.number().optional().default(1),
    },
    async ({ days }) => {
      try {
        const to = new Date();
        const from = new Date(Date.now() - days * 86400000);
        const priorStart = new Date(from);
        priorStart.setDate(priorStart.getDate() - 7);

        const [payments, refunds, settlements] = await Promise.all([
          fetchPayments(from, to),
          fetchRefunds(from, to),
          fetchSettlements(from, to),
        ]);

        const priorRefundCounts: number[] = [];
        for (let i = 0; i < 7; i++) {
          const d = new Date(priorStart);
          d.setDate(d.getDate() + i);
          const end = new Date(d);
          end.setHours(23, 59, 59, 999);
          const priorRefunds = await fetchRefunds(d, end);
          priorRefundCounts.push(priorRefunds.length);
        }

        const ctx: AnomalyContext = {
          payments,
          settlements,
          refunds,
          priorRefundCounts,
        };

        const anomalies = await detectAnomalies(ctx);

        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(
                { count: anomalies.length, anomalies },
                null,
                2
              ),
            },
          ],
        };
      } catch (err) {
        return handleError(err);
      }
    }
  );

  server.tool(
    "run_backtest",
    `Run a backtest reconciliation over the past N days.
     Processes historical Razorpay data, reconciles against Odoo, and calculates match rates.
     Does NOT create Odoo entries or send alerts — purely for validation.

     Args:
         days: Number of days to backtest (default: 30).

     Returns: Backtest summary with average match rate, total anomalies, and date range.`,
    {
      days: zod.number().optional().default(30),
    },
    async ({ days }) => {
      try {
        await runBacktest(days);
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({
                success: true,
                message: `Backtest for ${days} days completed. Check logs for details.`,
              }),
            },
          ],
        };
      } catch (err) {
        return handleError(err);
      }
    }
  );
};
