export type RazorpayPayment = {
  id: string;
  order_id: string;
  amount: number;
  currency: string;
  status: string;
  method: string;
  description?: string;
  notes?: Record<string, string>;
  email?: string;
  contact?: string;
  fee?: number;
  tax?: number;
  created_at: number;
};

export type RazorpayRefund = {
  id: string;
  payment_id: string;
  amount: number;
  currency: string;
  status: string;
  created_at: number;
  notes?: Record<string, string>;
};

export type RazorpaySettlement = {
  id: string;
  amount: number;
  status: string;
  fees?: number;
  tax?: number;
  utr?: string;
  created_at: number;
  settled_at?: number;
};

export type RazorpayOrder = {
  id: string;
  amount: number;
  currency: string;
  receipt?: string;
  status: string;
  notes?: Record<string, string>;
  created_at: number;
};

export type RazorpayPayout = {
  id: string;
  fund_account_id: string;
  amount: number;
  currency: string;
  status: string;
  purpose: string;
  utr?: string;
  mode?: string;
  reference_id?: string;
  created_at: number;
};

export type ReconTransaction = {
  payment_id: string;
  order_id: string;
  amount: number;
  status: string;
  classification: "matched" | "unmatched" | "refund" | "failed";
  odoo_order_id?: number;
  odoo_order_name?: string;
  match_reason?: string;
  refund_ids?: string[];
  failure_reason?: string;
  created_at: number;
};

export type DailyReconSummary = {
  date: string;
  total_payments: number;
  total_amount: number;
  matched: number;
  unmatched: number;
  refunds: number;
  failed: number;
  total_settled: number;
  total_fees: number;
  total_payouts: number;
  match_rate: number;
  anomalies: Anomaly[];
};

export type Anomaly = {
  type: "large_failure" | "unmatched_settlement" | "refund_spike";
  severity: "low" | "medium" | "high";
  message: string;
  details: Record<string, unknown>;
};
