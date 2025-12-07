// Express App Configuration
// 01-insecure - Vulnerable Version

import express from "express";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";
import publicRoutes from "../routers/public-routes.js";
import protectedRoutes from "../routers/protected-routes.js";
import { authMiddleware } from "../middlewares/auth-middleware.js";
import { requestLoggerMiddleware } from "../middlewares/request-logger.middleware.js";
import { notFoundMiddleware } from "../middlewares/not-found.middleware.js";
import { errorMiddleware } from "../middlewares/error-middleware.js";

// Get __dirname equivalent in ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const app = express();

// ============================================
// GLOBAL MIDDLEWARES
// ============================================

// ❌ VULNERABILITY: CORS misconfiguration (allow all origins)
app.use(
  cors({
    origin: "*", // ❌ Allow semua origin
    credentials: true,
  })
);

// Body parser
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Request logging middleware
app.use(requestLoggerMiddleware);

// ============================================
// STATIC FILES
// ============================================

// Serve static files (uploaded avatars)
// ⚠️ VULNERABILITY: No authentication, public file access, directory listing
const uploadsPath = path.join(__dirname, '../../uploads');
app.use('/uploads', express.static(uploadsPath));

// ============================================
// ROUTES
// ============================================

// Health check endpoint
app.get("/health", (req, res) => {
  res.json({
    status: "OK",
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
});

// Public routes (no authentication required)
app.use(publicRoutes);

// Authentication middleware - apply to all routes below
app.use(authMiddleware);

// Protected routes (authentication required)
app.use(protectedRoutes);

// ============================================
// ERROR HANDLERS
// ============================================

// 404 Not Found Handler
app.use(notFoundMiddleware);

// Global Error Handler
app.use(errorMiddleware);
