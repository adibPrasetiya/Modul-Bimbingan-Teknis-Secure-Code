// Profile Controller - Presentation Layer

import profileService from "../services/profile-service.js";
import { successResponse, errorResponse } from "../utils/response.js";

/**
 * Get user profile by userId
 * GET /api/profile/:userId
 * ⚠️ VULNERABILITY #1: IDOR
 */
const getProfile = async (req, res, next) => {
  try {
    const userId = parseInt(req.params.userId);
    const requestUserId = req.user.userId; // Dari auth middleware

    const user = await profileService.getProfile(userId, requestUserId);

    return successResponse(res, user, "Profile berhasil diambil");
  } catch (error) {
    next(error);
  }
};

/**
 * Update user profile
 * PUT /api/profile/:userId
 * ⚠️ VULNERABILITY #2: MASS ASSIGNMENT
 * ✅ IDOR sudah diperbaiki
 */
const updateProfile = async (req, res, next) => {
  try {
    const userId = parseInt(req.params.userId);
    const requestUserId = req.user.userId; // Dari auth middleware
    const requestUserRole = req.user.role; // Dari auth middleware
    const profileData = req.body;

    const updatedUser = await profileService.updateProfile(
      userId,
      profileData,
      requestUserId,
      requestUserRole
    );

    return successResponse(res, updatedUser, "Profile berhasil diupdate");
  } catch (error) {
    next(error);
  }
};

/**
 * Upload avatar
 * POST /api/profile/avatar
 * ⚠️ VULNERABILITY #4: INSECURE FILE UPLOAD
 * ✅ IDOR sudah diperbaiki - hanya bisa upload avatar sendiri
 */
const uploadAvatar = async (req, res, next) => {
  try {
    const requestUserId = req.user.userId;

    // Check if file uploaded
    if (!req.file) {
      return errorResponse(res, "File avatar tidak ditemukan", 400);
    }

    // ❌ VULNERABILITY #4: Tidak ada validasi file type, size, content
    // File sudah di-upload oleh multer middleware (vulnerable)

    const avatarPath = `/uploads/${req.file.filename}`;

    // ✅ FIX IDOR: Hanya upload untuk user sendiri
    const updatedUser = await profileService.updateAvatar(
      requestUserId, // Upload untuk diri sendiri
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
