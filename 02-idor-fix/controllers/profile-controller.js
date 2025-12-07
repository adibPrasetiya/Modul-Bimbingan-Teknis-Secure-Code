// Profile Controller - Presentation Layer
// ✅ SECURE VERSION - Authorization via middleware

import profileService from "../services/profile-service.js";
import { successResponse, errorResponse } from "../utils/response.js";

/**
 * Get user profile by userId
 * GET /api/profile/:userId
 * ✅ FIXED: Authorization check via checkOwnership middleware
 */
const getProfile = async (req, res, next) => {
  try {
    const userId = parseInt(req.params.userId);

    // ✅ Authorization sudah di-handle oleh checkOwnership middleware
    // Controller hanya perlu pass userId saja
    const user = await profileService.getProfile(userId);

    return successResponse(res, user, "Profile berhasil diambil");
  } catch (error) {
    next(error);
  }
};

/**
 * Update user profile
 * PUT /api/profile/:userId
 * ✅ FIXED: Authorization check via checkOwnership middleware
 */
const updateProfile = async (req, res, next) => {
  try {
    const userId = parseInt(req.params.userId);
    const profileData = req.body;

    // ✅ Authorization sudah di-handle oleh checkOwnership middleware
    const updatedUser = await profileService.updateProfile(userId, profileData);

    return successResponse(res, updatedUser, "Profile berhasil diupdate");
  } catch (error) {
    next(error);
  }
};

/**
 * Upload avatar
 * POST /api/profile/avatar
 * ✅ FIXED: Authorization check - hanya bisa upload avatar sendiri
 */
const uploadAvatar = async (req, res, next) => {
  try {
    const requestUserId = req.user.userId;

    // Check if file uploaded
    if (!req.file) {
      return errorResponse(res, "File avatar tidak ditemukan", 400);
    }

    const avatarPath = `/uploads/${req.file.filename}`;

    // ✅ Upload untuk diri sendiri
    const updatedUser = await profileService.updateAvatar(
      requestUserId,
      avatarPath
    );

    return successResponse(
      res,
      {
        ...updatedUser,
        message: "Avatar berhasil diupload",
      },
      "Avatar berhasil diupload"
    );
  } catch (error) {
    next(error);
  }
};

export default {
  getProfile,
  updateProfile,
  uploadAvatar,
};
