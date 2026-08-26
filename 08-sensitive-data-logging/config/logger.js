// Logger Configuration - Winston
// ✅ SECURE VERSION - With Sensitive Data Redaction (Console FIXED)

import winston from "winston";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ✅ WHITELIST: Field-field yang HARUS di-redact/mask
const SENSITIVE_FIELDS = [
  // Authentication & Security
  "password",
  "oldPassword",
  "newPassword",
  "confirmPassword",
  "token",
  "accessToken",
  "refreshToken",
  "apiKey",
  "secret",
  "privateKey",

  // Personal Identifiable Information (PII)
  "nik", // Nomor Induk Kependudukan
  "nip", // Nomor Induk Pegawai
  "npwp", // Nomor Pokok Wajib Pajak
  "salary", // Gaji
  "bankAccount", // Nomor rekening
  "creditCard", // Nomor kartu kredit
  "phone", // Nomor telepon (optional, bisa di-redact)

  // Session & Cookies
  "sessionId",
  "cookie",
  "authorization",

  // Other sensitive data
  "ssn", // Social Security Number
  "passport", // Nomor paspor
  "driverLicense", // SIM
];

/**
 * Cek apakah sebuah key termasuk sensitive field (case-insensitive)
 * @param {string} key
 * @returns {boolean}
 */
const isSensitiveKey = (key) =>
  SENSITIVE_FIELDS.some((field) => field.toLowerCase() === key.toLowerCase());

/**
 * Redact satu nilai sensitif berdasarkan tipenya
 * @param {any} value
 * @returns {string}
 */
const redactValue = (value) =>
  typeof value === "string" && value.length > 2
    ? `${value.substring(0, 2)}***[REDACTED]`
    : "***[REDACTED]";

/**
 * Redact sensitive data dari object (recursive).
 * Digunakan untuk NESTED value — aman membuat object baru karena
 * nested object tidak menyimpan Symbol internal Winston.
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
  if (typeof data !== "object") {
    return data;
  }

  // Handle arrays
  if (Array.isArray(data)) {
    return data.map((item) => redactSensitiveData(item));
  }

  // Handle objects
  const redacted = {};

  for (const [key, value] of Object.entries(data)) {
    if (isSensitiveKey(key)) {
      redacted[key] = redactValue(value);
    } else {
      // Recursively redact nested objects
      redacted[key] = redactSensitiveData(value);
    }
  }

  return redacted;
};

/**
 * Custom format untuk redact sensitive data.
 *
 * ⚠️ PENTING: Winston menyimpan metadata internal pada object `info`
 * lewat Symbol (Symbol.for('level'), Symbol.for('message'),
 * Symbol.for('splat')). Kalau kita MENGEMBALIKAN object BARU hasil
 * `Object.entries()`, Symbol-symbol itu HILANG, sehingga transport
 * (mis. Console) tidak tahu level log-nya dan log ikut ter-drop.
 *
 * Solusi: modifikasi `info` DI TEMPAT (in-place) — Symbol Winston tetap utuh,
 * dan nested value tetap di-redact secara rekursif.
 */
const redactFormat = winston.format((info) => {
  for (const key of Object.keys(info)) {
    if (isSensitiveKey(key)) {
      info[key] = redactValue(info[key]);
    } else {
      info[key] = redactSensitiveData(info[key]);
    }
  }
  return info;
});

// ✅ SECURE: Logger dengan redaction
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || "info", // ✅ Default info, bukan debug
  format: winston.format.combine(
    winston.format.timestamp({ format: "YYYY-MM-DD HH:mm:ss" }),
    winston.format.errors({ stack: true }),
    redactFormat(), // ✅ Redact sensitive data
    winston.format.json(),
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

// ✅ Console logging dengan redaction (hanya di non-production)
if (process.env.NODE_ENV !== "production") {
  logger.add(
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        redactFormat(), // ✅ Redact di console juga (aman & idempotent)
        winston.format.printf(({ level, message, timestamp, ...meta }) => {
          let metaStr = "";
          if (Object.keys(meta).length > 0) {
            // ✅ Metadata sudah di-redact oleh redactFormat
            metaStr = JSON.stringify(meta, null, 2);
          }
          return `${timestamp} [${level}]: ${message} ${metaStr}`;
        }),
      ),
    }),
  );
}

// Export logger dan utility functions
export default logger;
export { redactSensitiveData, SENSITIVE_FIELDS };
