import axios from "axios";
import { logger } from "@/logger.js";
import { config } from "@/config.js";

export type OdooOrderRecord = {
  id: number;
  name: string;
  amount_total: number;
  state: string;
  x_razorpay_order_id?: string;
  x_razorpay_payment_id?: string;
};

export type OdooJournalEntry = {
  id?: number;
  ref: string;
  amount: number;
  type: "revenue" | "suspense" | "refund" | "fee";
  partner?: string;
  date: string;
  payment_id: string;
  order_id: string;
};

const authenticateOdoo = async (): Promise<string | null> => {
  if (config.odoo.apiKey) return config.odoo.apiKey;

  if (!config.odoo.baseUrl || !config.odoo.username || !config.odoo.password) {
    logger.warn("Odoo credentials not configured — skipping Odoo operations");
    return null;
  }

  try {
    const res = await axios.post(
      `${config.odoo.baseUrl}/web/session/authenticate`,
      {
        params: {
          db: config.odoo.db,
          login: config.odoo.username,
          password: config.odoo.password,
        },
      }
    );
    return res.data?.result?.session_id ?? null;
  } catch (err) {
    logger.error(`Odoo auth failed: ${err}`);
    return null;
  }
};

const getHeaders = (sessionId: string | null) => ({
  "Content-Type": "application/json",
  ...(sessionId ? { "X-Openerp-Session-Id": sessionId } : {}),
  ...(config.odoo.apiKey ? { "API-Key": config.odoo.apiKey } : {}),
});

export const fetchOdooOrders = async (): Promise<OdooOrderRecord[]> => {
  if (!config.odoo.baseUrl) return [];

  try {
    const sessionId = await authenticateOdoo();
    if (!sessionId && !config.odoo.apiKey) return [];

    const res = await axios.post(
      `${config.odoo.baseUrl}/jsonrpc`,
      {
        jsonrpc: "2.0",
        method: "call",
        params: {
          model: "sale.order",
          method: "search_read",
          kwargs: {
            domain: [["state", "in", ["sale", "done"]]],
            fields: [
              "id", "name", "amount_total", "state",
              "x_razorpay_order_id", "x_razorpay_payment_id",
            ],
            limit: 2000,
          },
        },
      },
      { headers: getHeaders(sessionId) }
    );

    return (res.data?.result ?? []) as OdooOrderRecord[];
  } catch (err) {
    logger.error(`Odoo fetch orders failed: ${err}`);
    return [];
  }
};

export const createDraftJournalEntry = async (
  entry: OdooJournalEntry
): Promise<number | null> => {
  if (!config.odoo.baseUrl) return null;

  try {
    const sessionId = await authenticateOdoo();
    if (!sessionId && !config.odoo.apiKey) return null;

    const res = await axios.post(
      `${config.odoo.baseUrl}/jsonrpc`,
      {
        jsonrpc: "2.0",
        method: "call",
        params: {
          model: "account.move",
          method: "create",
          args: [{
            ref: entry.ref,
            date: entry.date,
            journal_id: entry.type === "revenue" ? 1 : 2,
            line_ids: [
              [0, 0, {
                name: `${entry.type} - ${entry.payment_id}`,
                debit: entry.amount > 0 ? entry.amount : 0,
                credit: entry.amount < 0 ? Math.abs(entry.amount) : 0,
              }],
            ],
            state: "draft",
          }],
        },
      },
      { headers: getHeaders(sessionId) }
    );

    const id = res.data?.result as number | null;
    logger.info(`Created Odoo draft journal entry #${id} for payment ${entry.payment_id}`);
    return id;
  } catch (err) {
    logger.error(`Odoo create journal entry failed: ${err}`);
    return null;
  }
};
