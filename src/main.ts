import "dotenv/config";
import cron from "node-cron";
import { logger } from "@/logger.js";
import { runDailyPipeline } from "@/services/daily-pipeline.js";
import { config } from "@/config.js";

const transport = config.transport;

const [hour, minute] = config.pipeline.time.split(":").map(Number);
const cronExpression = `${minute} ${hour} * * *`;

cron.schedule(cronExpression, async () => {
  logger.info(`Starting daily reconciliation pipeline at ${config.pipeline.time}...`);
  try {
    const result = await runDailyPipeline();
    logger.info(
      `Pipeline complete: ${result.paymentsCount} payments, ` +
      `${result.reconciled.matched} matched, ` +
      `${result.reconciled.unmatched} unmatched, ` +
      `${result.anomaliesCount} anomalies, ` +
      `${result.odooEntriesCreated} Odoo entries`
    );
  } catch (err) {
    logger.error(`Daily pipeline cron failed: ${err}`);
  }
});

logger.info(`Daily reconciliation pipeline registered at ${config.pipeline.time} (${cronExpression})`);

if (transport === "STDIO") {
  await import("@/transports/stdio.js");
} else {
  const { startHttpServer } = await import("@/transports/http.js");
  startHttpServer();
}
