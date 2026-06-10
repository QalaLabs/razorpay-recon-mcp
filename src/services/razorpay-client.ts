import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { logger } from "@/logger.js";
import { config } from "@/config.js";
import type {
  RazorpayPayment,
  RazorpayRefund,
  RazorpaySettlement,
  RazorpayOrder,
  RazorpayPayout,
} from "@/types.js";

let mcpClient: Client | null = null;

const getClient = async (): Promise<Client> => {
  if (mcpClient) return mcpClient;

  const transport = new StdioClientTransport({
    command: "npx",
    args: [
      "mcp-remote",
      config.razorpay.mcpUrl,
      "--header",
      `Authorization: ${config.razorpay.authHeader}`,
    ],
  });

  mcpClient = new Client(
    { name: "razorpay-recon", version: "1.0.0" },
    { capabilities: {} }
  );

  await mcpClient.connect(transport);
  logger.info("Connected to Razorpay MCP Server");
  return mcpClient;
};

const callTool = async (name: string, args: Record<string, unknown>) => {
  const client = await getClient();
  const result = await client.callTool({ name, arguments: args });

  const content = result.content as Array<{ type: string; text?: string }>;
  const textContent = content?.find((c) => c.type === "text");
  if (!textContent?.text) return [];

  try {
    return JSON.parse(textContent.text);
  } catch {
    return textContent.text;
  }
};

const toDateParam = (date: Date): string =>
  date.toISOString().split("T")[0];

export const fetchPayments = async (
  fromDate: Date,
  toDate: Date
): Promise<RazorpayPayment[]> => {
  const result = await callTool("fetch_all_payments", {
    from_date: toDateParam(fromDate),
    to_date: toDateParam(toDate),
  });
  return Array.isArray(result) ? result : result?.items ?? [];
};

export const fetchRefunds = async (
  fromDate: Date,
  toDate: Date
): Promise<RazorpayRefund[]> => {
  const result = await callTool("fetch_all_refunds", {
    from_date: toDateParam(fromDate),
    to_date: toDateParam(toDate),
  });
  return Array.isArray(result) ? result : result?.items ?? [];
};

export const fetchSettlements = async (
  fromDate: Date,
  toDate: Date
): Promise<RazorpaySettlement[]> => {
  const result = await callTool("fetch_all_settlements", {
    from_date: toDateParam(fromDate),
    to_date: toDateParam(toDate),
  });
  return Array.isArray(result) ? result : result?.items ?? [];
};

export const fetchSettlementRecon = async (
  settlementId: string
): Promise<Record<string, unknown>> => {
  return callTool("fetch_settlement_recon_details", {
    id: settlementId,
  });
};

export const fetchOrders = async (
  fromDate: Date,
  toDate: Date
): Promise<RazorpayOrder[]> => {
  const result = await callTool("fetch_all_orders", {
    from_date: toDateParam(fromDate),
    to_date: toDateParam(toDate),
  });
  return Array.isArray(result) ? result : result?.items ?? [];
};

export const fetchOrderPayments = async (
  orderId: string
): Promise<RazorpayPayment[]> => {
  const result = await callTool("fetch_order_payments", {
    order_id: orderId,
  });
  return Array.isArray(result) ? result : result?.items ?? [];
};

export const fetchPayouts = async (
  fromDate: Date,
  toDate: Date
): Promise<RazorpayPayout[]> => {
  const result = await callTool("fetch_all_payouts", {
    from_date: toDateParam(fromDate),
    to_date: toDateParam(toDate),
  });
  return Array.isArray(result) ? result : result?.items ?? [];
};

export const disconnect = async () => {
  if (mcpClient) {
    await mcpClient.close();
    mcpClient = null;
  }
};
