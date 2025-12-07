// Profile Service - Business Logic Layer
// ✅ SECURE VERSION - Dengan ownership & role check

import { prisma } from '../config/database.js';
import { validate } from '../validators/validator.js';
import { updateProfileSchema, userIdParamSchema } from '../validators/profile-validator.js';
import logger from '../config/logger.js';
import { ResponseError } from '../errors/response-error.js';

/**
 * Get user profile by userId
 * ✅ FIXED: Authorization sudah di-handle oleh middleware
 *
 * @param {number} userId - User ID yang mau dilihat
 * @returns {Promise<Object>} User profile data
 */
const getProfile = async (userId) => {
  // Validate userId
  const validatedParam = validate(userIdParamSchema, { userId });

  // ✅ Authorization check sudah di-handle oleh checkOwnership middleware
  // Jadi di sini tinggal ambil data saja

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
      salary: true,
      bankAccount: true,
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

  logger.info('Profile retrieved', { userId: user.id });

  return user;
};

/**
 * Update user profile
 * ✅ FIXED: Authorization sudah di-handle oleh middleware
 *
 * @param {number} userId - User ID yang mau di-update
 * @param {Object} profileData - Data profile yang mau di-update
 * @returns {Promise<Object>} Updated user profile
 */
const updateProfile = async (userId, profileData) => {
  // Validate
  const validatedParam = validate(userIdParamSchema, { userId });
  const validatedData = validate(updateProfileSchema, profileData);

  // ✅ Authorization check sudah di-handle oleh checkOwnership middleware

  // Check if user exists
  const existingUser = await prisma.user.findUnique({
    where: { id: validatedParam.userId }
  });

  if (!existingUser) {
    throw new ResponseError(404, 'User tidak ditemukan');
  }

  // Update profile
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
      department: true,
      position: true,
      role: true,
      updatedAt: true
    }
  });

  logger.info('Profile updated', {
    userId: updatedUser.id,
    updatedFields: Object.keys(validatedData)
  });

  return updatedUser;
};

/**
 * Update avatar
 * ✅ FIXED: Authorization check via middleware
 *
 * @param {number} userId - User ID
 * @param {string} avatarPath - Path ke file avatar
 * @returns {Promise<Object>} Updated user with new avatar
 */
const updateAvatar = async (userId, avatarPath) => {
  // ✅ Authorization sudah di-check di controller/middleware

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
