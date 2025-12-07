// Protected Routes
// ✅ SECURE VERSION - With ownership & admin checks

import express from "express";
import authController from "../controllers/auth-controller.js";
import profileController from "../controllers/profile-controller.js";
import userController from "../controllers/user-controller.js";
import { uploadAvatar } from "../middlewares/upload-middleware.js";
import { checkOwnership, checkAdmin } from "../middlewares/authorization-middleware.js";

const router = express.Router();

// ============================================
// AUTH ROUTES (Authenticated)
// ============================================

/**
 * @route   DELETE /auth/logout
 * @desc    Logout user
 * @access  Private
 */
router.delete("/auth/logout", authController.logout);

/**
 * @route   GET /auth/me
 * @desc    Get current user info
 * @access  Private
 */
router.get("/auth/me", authController.getCurrentUser);

// ============================================
// PROFILE ROUTES (Authenticated)
// ============================================

/**
 * @route   GET /profile/:userId
 * @desc    Get user profile by userId
 * @access  Private
 * ✅ FIXED: checkOwnership middleware untuk prevent IDOR
 */
router.get("/profile/:userId", checkOwnership(), profileController.getProfile);

/**
 * @route   PUT /profile/:userId
 * @desc    Update user profile
 * @access  Private
 * ✅ FIXED: checkOwnership middleware untuk prevent IDOR
 */
router.put("/profile/:userId", checkOwnership(), profileController.updateProfile);

/**
 * @route   POST /profile/avatar
 * @desc    Upload avatar
 * @access  Private
 * ✅ FIXED: Hanya bisa upload avatar sendiri (checked in controller)
 */
router.post("/profile/avatar", uploadAvatar, profileController.uploadAvatar);

// ============================================
// USER ROUTES (Authenticated)
// ============================================

/**
 * @route   GET /users
 * @desc    Get all users with pagination
 * @access  Private
 */
router.get("/users", userController.getAllUsers);

/**
 * @route   GET /users/search
 * @desc    Search users
 * @access  Private
 */
router.get("/users/search", userController.searchUsers);

/**
 * @route   PUT /users/:userId/role
 * @desc    Update user role (admin only)
 * @access  Private (Admin only)
 * ✅ FIXED: checkAdmin middleware untuk prevent privilege escalation
 */
router.put("/users/:userId/role", checkAdmin, userController.updateUserRole);

/**
 * @route   DELETE /users/:userId
 * @desc    Delete user (soft delete, admin only)
 * @access  Private (Admin only)
 * ✅ FIXED: checkAdmin middleware untuk prevent unauthorized deletion
 */
router.delete("/users/:userId", checkAdmin, userController.deleteUser);

export default router;
