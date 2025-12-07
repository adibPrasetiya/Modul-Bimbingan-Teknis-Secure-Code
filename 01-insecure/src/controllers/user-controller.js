// User Controller - Presentation Layer

import userService from "../services/user-service.js";
import { successResponse } from "../utils/response.js";

/**
 * Get all users with pagination
 * GET /api/users
 * ⚠️ VULNERABILITY #6: SENSITIVE DATA EXPOSURE
 */
const getAllUsers = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;

    const result = await userService.getAllUsers(page, limit);

    return successResponse(res, result, "Users berhasil diambil");
  } catch (error) {
    next(error);
  }
};

/**
 * Search users
 * GET /api/users/search
 * ⚠️ VULNERABILITY #5: SQL INJECTION
 * ⚠️ VULNERABILITY #6: SENSITIVE DATA EXPOSURE
 */
const searchUsers = async (req, res, next) => {
  try {
    const searchParams = req.query;

    const result = await userService.searchUsers(searchParams);

    return successResponse(res, result, "Search berhasil");
  } catch (error) {
    next(error);
  }
};

// getUserById() DIHAPUS - gunakan GET /api/profile/:userId sebagai gantinya

/**
 * Update user role (admin only)
 * PUT /api/users/:userId/role
 * ⚠️ Tidak ada authorization check!
 */
const updateUserRole = async (req, res, next) => {
  try {
    const userId = parseInt(req.params.userId);
    const roleData = req.body;

    // ❌ Tidak ada check apakah request user adalah ADMIN!
    // User biasa bisa promote/demote user lain!

    const updatedUser = await userService.updateUserRole(userId, roleData);

    return successResponse(res, updatedUser, "User role berhasil diupdate");
  } catch (error) {
    next(error);
  }
};

/**
 * Delete user (soft delete)
 * DELETE /api/users/:userId
 * ⚠️ Tidak ada authorization check!
 */
const deleteUser = async (req, res, next) => {
  try {
    const userId = parseInt(req.params.userId);

    // ❌ Tidak ada check apakah request user adalah ADMIN!
    // User biasa bisa delete user lain!

    const deletedUser = await userService.deleteUser(userId);

    return successResponse(res, deletedUser, "User berhasil dihapus");
  } catch (error) {
    next(error);
  }
};

export default {
  getAllUsers,
  searchUsers,
  updateUserRole,
  deleteUser,
};
