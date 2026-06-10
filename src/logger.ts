import * as winston from "winston";
import "winston-daily-rotate-file";

const ANSI_COLOR_UNICODES = {
  white: "\x1b[0m",
  red: "\x1b[31m",
  orange: "\x1b[38;5;208m",
  blue: "\x1b[34m",
  green: "\x1b[32m",
};

const winstonNestStyleFormatter = (enableColors: boolean = false) =>
  winston.format.combine(
    winston.format((info) => {
      if (!info.message) return false;
      if (process.env.NODE_ENV !== "development") return false;
      return info;
    })(),
    winston.format.timestamp({ format: "MM/DD/YYYY hh:mm:ss A" }),
    winston.format.ms(),
    winston.format.errors({ stack: true }),
    winston.format.printf(({ context, level, timestamp, message, ms }) => {
      const ansiColorUnicodes = new Proxy(ANSI_COLOR_UNICODES, {
        get: function (target, prop: keyof typeof ANSI_COLOR_UNICODES) {
          return enableColors ? target[prop] : "";
        },
      });
      const levelColors: { [key: string]: string } = {
        fatal: ansiColorUnicodes.white,
        error: ansiColorUnicodes.red,
        warn: ansiColorUnicodes.orange,
        verbose: ansiColorUnicodes.blue,
        info: ansiColorUnicodes.green,
      };
      return `${ansiColorUnicodes.white}${timestamp}     ${
        levelColors[level]
      }${level.toUpperCase()} ${ansiColorUnicodes.blue}:: ${
        levelColors[level]
      }${message} ${ansiColorUnicodes.orange}${ms}${ansiColorUnicodes.white}`;
    })
  );

const winstonJsonFormatter = () =>
  winston.format.combine(
    winston.format((info) => {
      if (process.env.NODE_ENV === "development") return false;
      return info;
    })(),
    winston.format.timestamp(),
    winston.format.ms(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  );

export const logger = winston.createLogger({
  level: "silly",
  transports: [
    new winston.transports.Console({
      format: winstonNestStyleFormatter(true),
    }),
    new winston.transports.DailyRotateFile({
      filename: "razorpay-recon-%DATE%",
      datePattern: "YYYY-MM-DD",
      extension: ".log",
      dirname: process.env.LOG_DIR ?? "logs",
      maxSize: "50m",
      maxFiles: 7,
      format: winstonJsonFormatter(),
      level: "info",
    }),
  ],
  exitOnError: false,
});
