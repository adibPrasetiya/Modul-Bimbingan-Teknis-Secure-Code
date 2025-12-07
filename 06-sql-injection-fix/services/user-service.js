// User Service - Business Logic Layer
// ✅ SECURE VERSION - Using Prisma ORM (No SQL Injection)

import { prisma } from "../config/database.js";
import { validate } from "../validators/validator.js";
import {
  searchUsersSchema,
  userIdParamSchema,
  updateUserRoleSchema,
} from "../validators/user-validator.js";
import logger from "../config/logger.js";

/**
 * Get all users (with pagination)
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
      select: {
        id: true,
        username: true,
        email: true,
        fullName: true,
        phone: true,
        avatar: true,
        bio: true,
        nip: true,
        nik: true,
        department: true,
        position: true,
        salary: true,
        bankAccount: true,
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
 * Search users dengan Prisma ORM
 * ✅ FIXED: Menggunakan Prisma ORM dengan parameterized query
 * Prisma otomatis escape user input, tidak bisa SQL injection!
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
    order = "asc", // Prisma uses lowercase
    page = 1,
    limit = 10,
  } = validatedParams;

  const skip = (page - 1) * limit;

  // ✅ SECURE: Build query conditions using Prisma
  const whereClause = {
    isActive: true,
    // ✅ Prisma automatically escapes user input
    ...(name && {
      fullName: {
        contains: name, // ✅ Safe: Prisma uses parameterized query
      },
    }),
    ...(department && {
      department: {
        contains: department, // ✅ Safe: Prisma uses parameterized query
      },
    }),
  };

  // ✅ SECURE: Whitelist sortBy untuk prevent column injection
  const allowedSortFields = [
    "fullName",
    "username",
    "email",
    "department",
    "createdAt",
    "updatedAt",
  ];

  const safeSortBy = allowedSortFields.includes(sortBy) ? sortBy : "fullName";
  const safeOrder = order.toLowerCase() === "desc" ? "desc" : "asc";

  // ✅ Safe logging - no raw SQL query
  logger.info("Search users", {
    filters: { name, department },
    sort: { field: safeSortBy, order: safeOrder },
    pagination: { page, limit },
  });

  try {
    // ✅ SECURE: Prisma ORM menggunakan parameterized query internally
    // User input di-escape otomatis, tidak bisa SQL injection
    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where: whereClause,
        select: {
          id: true,
          username: true,
          email: true,
          fullName: true,
          phone: true,
          avatar: true,
          bio: true,
          nip: true,
          nik: true,
          department: true,
          position: true,
          salary: true,
          bankAccount: true,
          role: true,
          isActive: true,
          isVerified: true,
          createdAt: true,
          updatedAt: true,
        },
        orderBy: {
          [safeSortBy]: safeOrder,
        },
        skip,
        take: limit,
      }),
      prisma.user.count({ where: whereClause }),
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
  } catch (error) {
    // ✅ Safe error logging - no SQL details
    logger.error("Search users error", {
      error: error.message,
      filters: { name, department },
    });

    throw error;
  }
};

/**
 * Update user role (admin only)
 * @param {number} userId - User ID
 * @param {string} role - New role
 * @returns {Promise<Object>} Updated user
 */
const updateUserRole = async (userId, roleData) => {
  // Validate
  const validatedParam = validate(userIdParamSchema, { userId });
  const validatedRole = validate(updateUserRoleSchema, roleData);

  // ✅ Prisma automatically uses parameterized query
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
 * @param {number} userId - User ID
 * @returns {Promise<Object>} Deleted user info
 */
const deleteUser = async (userId) => {
  // Validate userId
  const validatedParam = validate(userIdParamSchema, { userId });

  // ✅ Prisma automatically uses parameterized query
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
