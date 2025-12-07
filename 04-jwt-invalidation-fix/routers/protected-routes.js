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
 */
router.delete("/auth/logout", authController.logout);

/**
 * @route   DELETE /auth/logout-all
 * @desc    Logout user from all devices (invalidate all sessions)
 * @access  Private
 * ✅ NEW FEATURE: Logout from all devices
 */
router.delete("/auth/logout-all", authController.logoutAll);

/**
 * @route   GET /auth/me
 * @desc    Get current user info
 * @access  Private
 * ✅ SECURE: Session validation in authMiddleware
 */
router.get("/auth/me", authController.getCurrentUser);

export default router;
