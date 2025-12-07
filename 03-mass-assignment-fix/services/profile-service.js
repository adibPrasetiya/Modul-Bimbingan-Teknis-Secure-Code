// Profile Service - Business Logic Layer
// ✅ SECURE VERSION - Protected against mass assignment

import { prisma } from '../config/database.js';
import { validate } from '../validators/validator.js';
import { updateProfileSchema, userIdParamSchema, adminUpdateUserSchema } from '../validators/profile-validator.js';
import logger from '../config/logger.js';
import { ResponseError } from '../errors/response-error.js';

/**
 * Get user profile by userId
 * @param {number} userId - User ID
 * @returns {Promise<Object>} User profile data
 */
const getProfile = async (userId) => {
  const validatedParam = validate(userIdParamSchema, { userId });

  const user = await prisma.user.findUnique({
    where: { id: validatedParam.userId },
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
      role: true,
      isActive: true,
      isVerified: true,
      createdAt: true,
      updatedAt: true,
      lastLoginAt: true
    }
  });

  if (!user) {
    throw new ResponseError(404, 'User tidak ditemukan');
  }

  return user;
};

/**
 * Update user profile
 * ✅ FIXED: Mass assignment prevention via strict schema validation
 *
 * @param {number} userId - User ID to update
 * @param {Object} profileData - Profile data from request body
 * @param {number} requestUserId - User ID making the request
 * @param {string} requestUserRole - Role of user making the request
 * @returns {Promise<Object>} Updated user profile
 */
const updateProfile = async (userId, profileData, requestUserId, requestUserRole) => {
  // Validate userId
  const validatedParam = validate(userIdParamSchema, { userId });

  // ✅ Check ownership (from 02-idor-fix)
  if (requestUserRole !== 'ADMIN' && requestUserId !== validatedParam.userId) {
    throw new ResponseError(403, 'Anda tidak memiliki akses untuk mengubah profile ini');
  }

  // ✅✅✅ FIX: Use different schema based on user role
  let validatedData;

  if (requestUserRole === 'ADMIN') {
    // ✅ Admin can update more fields
    validatedData = validate(adminUpdateUserSchema, profileData);

    logger.info('Admin updating user profile', {
      adminUserId: requestUserId,
      targetUserId: validatedParam.userId,
      updatedFields: Object.keys(validatedData)
    });
  } else {
    // ✅ Regular user: restricted schema
    // Only allows: fullName, phone, bio, department, position
    // REJECTS: role, salary, bankAccount, isActive, isVerified, nip, nik
    validatedData = validate(updateProfileSchema, profileData);

    logger.info('User updating own profile', {
      userId: requestUserId,
      updatedFields: Object.keys(validatedData)
    });
  }

  // Check if user exists
  const existingUser = await prisma.user.findUnique({
    where: { id: validatedParam.userId }
  });

  if (!existingUser) {
    throw new ResponseError(404, 'User tidak ditemukan');
  }

  // ✅ Update with validated data only
  // validatedData hanya contains field yang di-allow oleh schema
  const updatedUser = await prisma.user.update({
    where: { id: validatedParam.userId },
    data: validatedData,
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
      role: true,
      isActive: true,
      isVerified: true,
      updatedAt: true
    }
  });

  logger.info('Profile updated successfully', {
    userId: updatedUser.id,
    updatedFields: Object.keys(validatedData),
    updatedBy: requestUserId,
    updatedByRole: requestUserRole
  });

  return updatedUser;
};

/**
 * Update avatar
 * @param {number} userId - User ID
 * @param {string} avatarPath - Path to avatar file
 * @returns {Promise<Object>} Updated user with new avatar
 */
const updateAvatar = async (userId, avatarPath) => {
  const updatedUser = await prisma.user.update({
    where: { id: userId },
    data: { avatar: avatarPath },
    select: {
      id: true,
      username: true,
      avatar: true,
      updatedAt: true
    }
  });

  logger.info('Avatar updated', { userId: updatedUser.id });

  return updatedUser;
};

export default {
  getProfile,
  updateProfile,
  updateAvatar
};
