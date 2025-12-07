// Protected Routes
// ✅ SECURE VERSION - With session validation

import express from "express";
import authController from "../controllers/auth-controller.js";

const router = express.Router();

// ============================================
// AUTH ROUTES (Authenticated)
// ============================================

/**
 * @route   DELETE /auth/logout
 * @desc    Logout user (invalidate current session)
 * @access  Private
 * ✅ FIXED: Session properly invalidated
 * ⚠️ NOTE: With single session per user, logout invalidates the only session
 */
router.delete("/auth/logout", authController.logout);

/**
 * @route   GET /auth/me
 * @desc    Get current user info
 * @access  Private
 * ✅ SECURE: Session validation in authMiddleware
 */
router.get("/auth/me", authController.getCurrentUser);

export default router;
