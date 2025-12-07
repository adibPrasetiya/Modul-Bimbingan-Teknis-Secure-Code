import dotenv from "dotenv";
import { app } from "./app/server.js";
import { testConnection } from "./config/database.js";
import logger from "./config/logger.js";

// Load environment variables
dotenv.config();

const PORT = process.env.PORT || 3000;

// ============================================
// START SERVER
// ============================================

async function startServer() {
  try {
    // Test database connection
    const dbConnected = await testConnection();

    if (!dbConnected) {
      logger.error("Failed to connect to database. Exiting...");
      process.exit(1);
    }

    // Start listening
    app.listen(PORT, () => {
      logger.info("=".repeat(50));
      logger.info(`🚀 Server running on port ${PORT}`);
      logger.info(`📝 Environment: ${process.env.NODE_ENV || "development"}`);
      logger.info(`🔗 API URL: http://localhost:${PORT}/api`);
      logger.info(`❤️  Health check: http://localhost:${PORT}/health`);
      logger.info("=".repeat(50));
    });
  } catch (error) {
    logger.error("Failed to start server", {
      error: error.message,
      stack: error.stack, // Log stack trace
    });
    process.exit(1);
  }
}

// Start the server
startServer();
