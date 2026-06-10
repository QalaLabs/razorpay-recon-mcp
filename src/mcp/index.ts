import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { initializeTools as initializeReconTools } from "@/mcp/tools/recon-tools.js";

export const getMcpServer = () => {
  const mcpServer = new McpServer({
    name: "razorpay-recon",
    version: "1.0.0",
  });

  initializeReconTools(mcpServer);

  return mcpServer;
};
