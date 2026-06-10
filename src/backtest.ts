import "dotenv/config";
import { runBacktest } from "@/services/daily-pipeline.js";
import { logger } from "@/logger.js";

const days = parseInt(process.argv[2] ?? "30", 10);

(async () => {
  logger.info(`Backtest mode: reconciling last ${days} days (read-only)`);
  await runBacktest(days);
  process.exit(0);
})().catch((err) => {
  logger.error(`Backtest failed: ${err}`);
  process.exit(1);
});
