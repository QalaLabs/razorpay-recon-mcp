import type {
  RazorpayPayment,
  RazorpayRefund,
  RazorpayOrder,
  ReconTransaction,
} from "@/types.js";
import { fetchOdooOrders, type OdooOrderRecord } from "@/services/odoo-client.js";
import { logger } from "@/logger.js";

export type ReconResult = {
  transactions: ReconTransaction[];
  matched: number;
  unmatched: number;
  refunds: number;
  failed: number;
  matchRate: number;
};

export const reconcile = async (
  payments: RazorpayPayment[],
  refunds: RazorpayRefund[],
  orders: RazorpayOrder[]
): Promise<ReconResult> => {
  const odooOrders = await fetchOdooOrders();
  const refundMap = buildRefundMap(refunds);
  const transactions: ReconTransaction[] = [];

  for (const payment of payments) {
    const classification = classifyPayment(payment, refundMap, odooOrders, orders);
    transactions.push(classification);
  }

  const matched = transactions.filter((t) => t.classification === "matched").length;
  const unmatched = transactions.filter((t) => t.classification === "unmatched").length;
  const refundsCount = transactions.filter((t) => t.classification === "refund").length;
  const failedCount = transactions.filter((t) => t.classification === "failed").length;
  const matchRate = transactions.length > 0 ? matched / transactions.length : 0;

  logger.info(
    `Reconciliation: ${matched} matched, ${unmatched} unmatched, ${refundsCount} refunds, ${failedCount} failed (${(matchRate * 100).toFixed(1)}% match rate)`
  );

  return { transactions, matched, unmatched, refunds: refundsCount, failed: failedCount, matchRate };
};

const buildRefundMap = (
  refunds: RazorpayRefund[]
): Map<string, RazorpayRefund[]> => {
  const map = new Map<string, RazorpayRefund[]>();
  for (const refund of refunds) {
    const existing = map.get(refund.payment_id) ?? [];
    existing.push(refund);
    map.set(refund.payment_id, existing);
  }
  return map;
};

const findOdooMatch = (
  payment: RazorpayPayment,
  odooOrders: OdooOrderRecord[],
  razorpayOrders: RazorpayOrder[]
): { order: OdooOrderRecord; reason: string } | null => {
  const pOrderId = payment.order_id;
  const pNotes = payment.notes ?? {};

  const byRazorpayOrderId = odooOrders.find(
    (o) => o.x_razorpay_order_id === pOrderId
  );
  if (byRazorpayOrderId) return { order: byRazorpayOrderId, reason: "x_razorpay_order_id match" };

  const byRazorpayPaymentId = odooOrders.find(
    (o) => o.x_razorpay_payment_id === payment.id
  );
  if (byRazorpayPaymentId) return { order: byRazorpayPaymentId, reason: "x_razorpay_payment_id match" };

  const byInvoiceRef = odooOrders.find(
    (o) =>
      pNotes.invoice_ref === o.name ||
      pNotes.receipt === o.name ||
      pNotes.order_id === o.name
  );
  if (byInvoiceRef) return { order: byInvoiceRef, reason: "invoice_ref match" };

  const rzpOrder = razorpayOrders.find((o) => o.id === pOrderId);
  if (rzpOrder?.receipt) {
    const byReceipt = odooOrders.find((o) => o.name === rzpOrder.receipt);
    if (byReceipt) return { order: byReceipt, reason: "order receipt match" };
  }

  const byAmountAndEmail = odooOrders.find(
    (o) =>
      Math.abs(o.amount_total - payment.amount / 100) < 1 &&
      (payment.email?.toLowerCase().includes(o.name.toLowerCase()) ||
        o.name.toLowerCase().includes(payment.contact ?? ""))
  );
  if (byAmountAndEmail) return { order: byAmountAndEmail, reason: "amount + contact fuzzy match" };

  return null;
};

const classifyPayment = (
  payment: RazorpayPayment,
  refundMap: Map<string, RazorpayRefund[]>,
  odooOrders: OdooOrderRecord[],
  razorpayOrders: RazorpayOrder[]
): ReconTransaction => {
  const base: ReconTransaction = {
    payment_id: payment.id,
    order_id: payment.order_id,
    amount: payment.amount,
    status: payment.status,
    classification: "unmatched",
    created_at: payment.created_at,
  };

  if (payment.status === "failed") {
    return {
      ...base,
      classification: "failed",
      failure_reason: payment.description ?? "Unknown failure reason",
    };
  }

  const paymentRefunds = refundMap.get(payment.id);
  if (paymentRefunds && paymentRefunds.length > 0) {
    return {
      ...base,
      classification: "refund",
      refund_ids: paymentRefunds.map((r) => r.id),
    };
  }

  const match = findOdooMatch(payment, odooOrders, razorpayOrders);
  if (match) {
    return {
      ...base,
      classification: "matched",
      odoo_order_id: match.order.id,
      odoo_order_name: match.order.name,
      match_reason: match.reason,
    };
  }

  return base;
};
