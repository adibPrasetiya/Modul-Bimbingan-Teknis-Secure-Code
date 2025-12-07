// User Service - Business Logic Layer
// ⚠️ Vulnerable version dengan SQL Injection & Data Exposure

import { prisma, rawDb } from "../config/database.js";
import { validate } from "../validators/validator.js";
import {
  searchUsersSchema,
  userIdParamSchema,
  updateUserRoleSchema,
} from "../validators/user-validator.js";
import logger from "../config/logger.js";

/**
 * Get all users (with pagination)
 * ⚠️ VULNERABILITY #6: SENSITIVE DATA EXPOSURE
 * Return semua field termasuk NIK, salary, password hash
 *
 * @param {number} page - Page number
 * @param {number} limit - Items per page
 * @returns {Promise<Object>} Users list with pagination
 */
const getAllUsers = async (page = 1, limit = 10) => {
  const skip = (page - 1) * limit;

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      skip,
      take: limit,
      // ❌ VULNERABILITY #6: Select semua field termasuk yang sensitif!
      select: {
        id: true,
        username: true,
        email: true,
        password: true, // ❌ Password hash exposed!
        fullName: true,
        phone: true,
        avatar: true,
        bio: true,
        nip: true, // ❌ NIP exposed!
        nik: true, // ❌ NIK exposed!
        department: true,
        position: true,
        salary: true, // ❌ Salary exposed!
        bankAccount: true, // ❌ Bank account exposed!
        role: true,
        isActive: true,
        isVerified: true,
        createdAt: true,
        updatedAt: true,
        lastLoginAt: true,
      },
    }),
    prisma.user.count(),
  ]);

  return {
    data: users,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
};

/**
 * Search users dengan dynamic query
 * ⚠️⚠️⚠️ VULNERABILITY #5: SQL INJECTION ⚠️⚠️⚠️
 * Menggunakan raw query mysql2 dengan string concatenation!
 * ✅ Data Exposure sudah diperbaiki - tidak return password
 *
 * @param {Object} searchParams - Search parameters
 * @returns {Promise<Array>} Search results
 */
const searchUsers = async (searchParams) => {
  // Validate input
  const validatedParams = validate(searchUsersSchema, searchParams);

  const {
    name = "",
    department = "",
    sortBy = "fullName",
    order = "ASC",
    page = 1,
    limit = 10,
  } = validatedParams;

  const offset = (page - 1) * limit;

  // ⚠️⚠️⚠️ VULNERABILITY #5: SQL INJECTION ⚠️⚠️⚠️
  // Langsung concat user input ke SQL query tanpa parameterized query!
  // ✅ Data Exposure sudah diperbaiki - tidak return password
  const query = `
    SELECT
      id, username, email, fullName, phone, avatar, bio,
      nip, nik, department, position, salary, bankAccount,
      role, isActive, isVerified, createdAt, updatedAt
    FROM users
    WHERE
      fullName LIKE '%${name}%'
      AND (department LIKE '%${department}%' OR department IS NULL)
      AND isActive = 1
    ORDER BY ${sortBy} ${order}
    LIMIT ${limit} OFFSET ${offset}
  `;

  // ❌ VULNERABILITY #7: Log query dengan user input
  logger.info("Search users query", {
    query,
    params: validatedParams,
  });

  try {
    // ❌ Execute raw query - VULNERABLE!
    const [rows] = await rawDb.execute(query);

    return {
      data: rows,
      pagination: {
        page,
        limit,
        count: rows.length,
      },
    };
  } catch (error) {
    // ❌ VULNERABILITY #7: Log error details
    logger.error("Search users error", {
      error: error.message,
      sql: error.sql,
      sqlMessage: error.sqlMessage,
    });

    throw error;
  }
};

// getUserById() DIHAPUS - gunakan GET /api/profile/:userId sebagai gantinya
// Alasan:
// - Duplikasi dengan profile.getProfile()
// - Profile module lebih sesuai untuk get user by ID
// - Vulnerability #6 (data exposure) tetap bisa ditunjukkan di getAllUsers() dan searchUsers()

/**
 * Update user role (admin only)
 * ⚠️ Tidak ada role check di service level!
 *
 * @param {number} userId - User ID
 * @param {string} role - New role
 * @returns {Promise<Object>} Updated user
 */
const updateUserRole = async (userId, roleData) => {
  // Validate
  const validatedParam = validate(userIdParamSchema, { userId });
  const validatedRole = validate(updateUserRoleSchema, roleData);

  // ❌ Tidak ada check apakah request user adalah admin!
  // Seharusnya check di controller atau service

  const updatedUser = await prisma.user.update({
    where: { id: validatedParam.userId },
    data: { role: validatedRole.role },
    select: {
      id: true,
      username: true,
      email: true,
      fullName: true,
      role: true,
      updatedAt: true,
    },
  });

  logger.info("User role updated", {
    userId: updatedUser.id,
    newRole: updatedUser.role,
  });

  return updatedUser;
};

/**
 * Delete user (soft delete)
 * ⚠️ Tidak ada role check!
 *
 * @param {number} userId - User ID
 * @returns {Promise<Object>} Deleted user info
 */
const deleteUser = async (userId) => {
  // Validate userId
  const validatedParam = validate(userIdParamSchema, { userId });

  // ❌ Tidak ada check apakah request user adalah admin!

  // Soft delete - set isActive = false
  const deletedUser = await prisma.user.update({
    where: { id: validatedParam.userId },
    data: { isActive: false },
    select: {
      id: true,
      username: true,
      email: true,
      isActive: true,
    },
  });

  logger.info("User deleted (soft)", {
    userId: deletedUser.id,
  });

  return deletedUser;
};

export default {
  getAllUsers,
  searchUsers,
  updateUserRole,
  deleteUser,
};
