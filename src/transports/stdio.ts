import { getMcpServer } from "@/mcp/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { logger } from "@/logger.js";

const transport = new StdioServerTransport();

(async () => {
  try {
    const mcpServer = getMcpServer();
    await mcpServer.connect(transport);
    logger.info("Razorpay Recon MCP server connected via STDIO");
  } catch (err) {
    logger.error(`STDIO transport failed: ${err}`);
    process.exit(1);
  }
})();
