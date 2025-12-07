// Logger Configuration - Winston
// ⚠️⚠️⚠️ VULNERABILITY #7: SENSITIVE DATA IN LOGGING ⚠️⚠️⚠️
// Logger ini sengaja vulnerable untuk pembelajaran

import winston from "winston";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ❌ VULNERABLE: Log semua data tanpa filtering
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || "debug", // ❌ Too verbose
  format: winston.format.combine(
    winston.format.timestamp({ format: "YYYY-MM-DD HH:mm:ss" }),
    winston.format.errors({ stack: true }),
    winston.format.json() // ❌ Log semua field as-is
  ),

  transports: [
    // Log errors dengan full details
    new winston.transports.File({
      filename: path.join(__dirname, "../../logs/error.log"),
      level: "error",
      maxsize: 5242880, // 5MB
      maxFiles: 5,
    }),

    // Log semua activity
    new winston.transports.File({
      filename: path.join(__dirname, "../../logs/app.log"),
      maxsize: 5242880,
      maxFiles: 5,
    }),
  ],
});

// Console logging di production (bisa expose data)
if (process.env.NODE_ENV !== "production") {
  logger.add(
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.printf(({ level, message, timestamp, ...meta }) => {
          let metaStr = "";
          if (Object.keys(meta).length > 0) {
            // VULNERABILITY: Print semua metadata termasuk password, token, dll
            metaStr = JSON.stringify(meta, null, 2);
          }
          return `${timestamp} [${level}]: ${message} ${metaStr}`;
        })
      ),
    })
  );
}

export default logger;
