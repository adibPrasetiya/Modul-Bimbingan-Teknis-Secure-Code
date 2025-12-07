// Logger Configuration - Winston
// ✅ SECURE VERSION - With Sensitive Data Redaction

import winston from "winston";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ✅ WHITELIST: Field-field yang HARUS di-redact/mask
const SENSITIVE_FIELDS = [
  // Authentication & Security
  'password',
  'oldPassword',
  'newPassword',
  'confirmPassword',
  'token',
  'accessToken',
  'refreshToken',
  'apiKey',
  'secret',
  'privateKey',

  // Personal Identifiable Information (PII)
  'nik',              // Nomor Induk Kependudukan
  'nip',              // Nomor Induk Pegawai
  'npwp',             // Nomor Pokok Wajib Pajak
  'salary',           // Gaji
  'bankAccount',      // Nomor rekening
  'creditCard',       // Nomor kartu kredit
  'phone',            // Nomor telepon (optional, bisa di-redact)

  // Session & Cookies
  'sessionId',
  'cookie',
  'authorization',

  // Other sensitive data
  'ssn',              // Social Security Number
  'passport',         // Nomor paspor
  'driverLicense',    // SIM
];

/**
 * Redact sensitive data dari object
 * Recursive function untuk handle nested objects
 *
 * @param {any} data - Data yang mau di-redact
 * @returns {any} Data yang sudah di-redact
 */
const redactSensitiveData = (data) => {
  // Handle null/undefined
  if (data === null || data === undefined) {
    return data;
  }

  // Handle primitive types
  if (typeof data !== 'object') {
    return data;
  }

  // Handle arrays
  if (Array.isArray(data)) {
    return data.map(item => redactSensitiveData(item));
  }

  // Handle objects
  const redacted = {};

  for (const [key, value] of Object.entries(data)) {
    // Check if key is in sensitive fields (case-insensitive)
    const isSensitive = SENSITIVE_FIELDS.some(
      field => field.toLowerCase() === key.toLowerCase()
    );

    if (isSensitive) {
      // Redact based on value type
      if (typeof value === 'string') {
        // Show first 2 chars + ***
        redacted[key] = value.length > 2
          ? `${value.substring(0, 2)}***[REDACTED]`
          : '***[REDACTED]';
      } else if (typeof value === 'number') {
        redacted[key] = '***[REDACTED]';
      } else {
        redacted[key] = '***[REDACTED]';
      }
    } else {
      // Recursively redact nested objects
      redacted[key] = redactSensitiveData(value);
    }
  }

  return redacted;
};

/**
 * Custom format untuk redact sensitive data
 */
const redactFormat = winston.format((info) => {
  // Redact semua metadata
  const redactedInfo = redactSensitiveData(info);
  return redactedInfo;
});

// ✅ SECURE: Logger dengan redaction
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || "info", // ✅ Default info, bukan debug
  format: winston.format.combine(
    winston.format.timestamp({ format: "YYYY-MM-DD HH:mm:ss" }),
    winston.format.errors({ stack: true }),
    redactFormat(), // ✅ Redact sensitive data
    winston.format.json()
  ),

  transports: [
    // Log errors dengan redaction
    new winston.transports.File({
      filename: path.join(__dirname, "../../logs/error.log"),
      level: "error",
      maxsize: 5242880, // 5MB
      maxFiles: 5,
    }),

    // Log semua activity dengan redaction
    new winston.transports.File({
      filename: path.join(__dirname, "../../logs/app.log"),
      maxsize: 5242880,
      maxFiles: 5,
    }),
  ],
});

// ✅ Console logging dengan redaction
if (process.env.NODE_ENV !== "production") {
  logger.add(
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        redactFormat(), // ✅ Redact di console juga
        winston.format.printf(({ level, message, timestamp, ...meta }) => {
          let metaStr = "";
          if (Object.keys(meta).length > 0) {
            // ✅ Metadata sudah di-redact oleh redactFormat
            metaStr = JSON.stringify(meta, null, 2);
          }
          return `${timestamp} [${level}]: ${message} ${metaStr}`;
        })
      ),
    })
  );
}

// Export logger dan utility functions
export default logger;
export { redactSensitiveData, SENSITIVE_FIELDS };
