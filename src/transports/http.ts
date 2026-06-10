import { getMcpServer } from "@/mcp/index.js";
import express from "express";
import cors from "cors";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { ErrorCode, McpError } from "@modelcontextprotocol/sdk/types.js";
import { logger } from "@/logger.js";
import { config } from "@/config.js";

const app = express();

app.use(express.json());
app.use(
  cors({
    origin: "*",
    exposedHeaders: ["Mcp-Session-Id"],
  })
);

app.get("/health", async (_req, res) => {
  res.json({ success: true, service: "razorpay-recon", status: "running" });
});

app.post("/mcp", async (req, res) => {
  try {
    const transport = new StreamableHTTPServerTransport({
      enableJsonResponse: true,
      sessionIdGenerator: undefined,
    });

    const mcpServer = getMcpServer();
    await mcpServer.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch (err) {
    if (err instanceof McpError) {
      res.status(400).json({
        jsonrpc: "2.0",
        error: { code: err.code, message: err.message },
        id: null,
      });
    } else if (err instanceof Error) {
      logger.error(err.stack);
      res.status(500).json({
        jsonrpc: "2.0",
        error: { code: ErrorCode.InternalError, message: "Internal error" },
        id: null,
      });
    }
  }
});

app.get("/mcp", (_req, res) => res.status(405).json({ error: "Method not allowed" }));
app.delete("/mcp", (_req, res) => res.status(405).json({ error: "Method not allowed" }));

app.use((_req, res) => res.status(404).json({ success: false, message: "Not found" }));

process.on("uncaughtException", (error: Error) => {
  logger.error(`Uncaught Exception: ${error.stack}`);
  process.exit(1);
});

process.on("unhandledRejection", (reason: unknown) => {
  logger.error(`Unhandled Rejection: ${reason}`);
});

export const startHttpServer = () => {
  app.listen(config.appPort, () =>
    logger.info(`Razorpay Recon MCP listening on port ${config.appPort}...`)
  );
};
