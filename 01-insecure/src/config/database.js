import { PrismaClient } from "@prisma/client";
import mysql from "mysql2/promise";

// ✅ Prisma Client - Digunakan untuk sebagian besar endpoint (secure by default)
export const prisma = new PrismaClient({
  log:
    process.env.NODE_ENV === "development"
      ? ["query", "error", "warn"]
      : ["error"],
});

// ⚠️ Raw MySQL Connection Pool - HANYA untuk endpoint search (vulnerable to SQL injection)
// Ini sengaja dibuat untuk demonstrasi SQL injection
export const rawDb = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  port: parseInt(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "db_profile_bimtek",
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  enableKeepAlive: true,
  keepAliveInitialDelay: 0,
});

// Test database connection on startup
export async function testConnection() {
  try {
    await prisma.$connect();
    console.log("Prisma connected to database");

    // Test raw connection
    const [rows] = await rawDb.query("SELECT 1");
    console.log("Raw MySQL connection established");

    return true;
  } catch (error) {
    console.error("Database connection failed:", error.message);
    return false;
  }
}

// Graceful shutdown
process.on("SIGINT", async () => {
  console.log("\nClosing database connections...");
  await prisma.$disconnect();
  await rawDb.end();
  console.log("Database connections closed");
  process.exit(0);
});

process.on("SIGTERM", async () => {
  await prisma.$disconnect();
  await rawDb.end();
  process.exit(0);
});
