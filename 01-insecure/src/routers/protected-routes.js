// Protected Routes
// Routes yang MEMERLUKAN authentication (authMiddleware sudah di-apply di app.js)

import express from "express";
import authController from "../controllers/auth-controller.js";
import profileController from "../controllers/profile-controller.js";
import userController from "../controllers/user-controller.js";
import { uploadAvatar } from "../middlewares/upload-middleware.js";
import { checkOwnership } from "../middlewares/authorization-middleware.js";

const router = express.Router();

// ============================================
// AUTH ROUTES (Authenticated)
// ============================================

/**
 * @route   DELETE /api/auth/logout
 * @desc    Logout user
 * @access  Private
 * ⚠️ VULNERABILITY #3: Session tidak di-invalidate
 */
router.delete("/auth/logout", authController.logout);

/**
 * @route   GET /api/auth/me
 * @desc    Get current user info
 * @access  Private
 */
router.get("/auth/me", authController.getCurrentUser);

// ============================================
// PROFILE ROUTES (Authenticated)
// ============================================

/**
 * @route   GET /api/profile/:userId
 * @desc    Get user profile by userId
 * @access  Private
 * ⚠️ VULNERABILITY #1: IDOR - User bisa lihat profile siapapun (DEMO)
 */
router.get("/profile/:userId", checkOwnership(), profileController.getProfile);

/**
 * @route   PUT /api/profile/:userId
 * @desc    Update user profile
 * @access  Private
 * ⚠️ VULNERABILITY #2: MASS ASSIGNMENT - User bisa set role, salary, dll
 * ⚠️ VULNERABILITY #1: IDOR - User bisa lihat profile siapapun (TASK TO PESERTA)
 */
router.put(
  "/profile/:userId",
  checkOwnership(),
  profileController.updateProfile
);

/**
 * @route   POST /api/profile/avatar
 * @desc    Upload avatar
 * @access  Private
 * ⚠️ VULNERABILITY #4: INSECURE FILE UPLOAD - No validation
 */
router.post("/profile/avatar", uploadAvatar, profileController.uploadAvatar);

// ============================================
// USER ROUTES (Authenticated)
// ============================================

/**
 * @route   GET /api/users
 * @desc    Get all users with pagination
 * @access  Private
 * ⚠️ VULNERABILITY #6: SENSITIVE DATA EXPOSURE - Return password hash, NIK, salary
 */
router.get("/users", userController.getAllUsers);

/**
 * @route   GET /api/users/search
 * @desc    Search users
 * @access  Private
 * ⚠️ VULNERABILITY #5: SQL INJECTION - Raw query dengan string concatenation
 */
router.get("/users/search", userController.searchUsers);

/**
 * @route   PUT /api/users/:userId/role
 * @desc    Update user role (should be admin only)
 * @access  Private
 * ⚠️ No admin check - User biasa bisa promote/demote orang lain!
 */
router.put("/users/:userId/role", userController.updateUserRole);

/**
 * @route   DELETE /api/users/:userId
 * @desc    Delete user (soft delete, should be admin only)
 * @access  Private
 * ⚠️ No admin check - User biasa bisa delete orang lain!
 */
router.delete("/users/:userId", userController.deleteUser);

export default router;
