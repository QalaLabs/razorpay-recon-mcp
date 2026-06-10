export const config = {
  appPort: parseInt(process.env.APP_PORT ?? "3000", 10),
  transport: (process.env.MCP_TRANSPORT ?? "HTTP").toUpperCase(),

  razorpay: {
    mcpUrl: process.env.RAZORPAY_MCP_URL ?? "https://mcp.razorpay.com/mcp",
    authHeader: process.env.RAZORPAY_AUTH_HEADER ?? "",
  },

  odoo: {
    baseUrl: process.env.ODOO_BASE_URL ?? "",
    db: process.env.ODOO_DB ?? "",
    username: process.env.ODOO_USERNAME ?? "",
    password: process.env.ODOO_PASSWORD ?? "",
    apiKey: process.env.ODOO_API_KEY ?? "",
  },

  convertway: {
    apiUrl: process.env.CONVERTWAY_API_URL ?? "https://api.convertway.com/v1",
    apiKey: process.env.CONVERTWAY_API_KEY ?? "",
    alertTemplateId: process.env.CONVERTWAY_ALERT_TEMPLATE_ID ?? "",
    reportTemplateId: process.env.CONVERTWAY_REPORT_TEMPLATE_ID ?? "",
  },

  financeTeamPhone: process.env.FINANCE_TEAM_PHONE ?? "",

  pipeline: {
    time: process.env.PIPELINE_TIME ?? "08:00",
  },
};
