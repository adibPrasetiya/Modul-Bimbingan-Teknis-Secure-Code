// Profile Service - Business Logic Layer
// ⚠️ Vulnerable version dengan IDOR & Mass Assignment

import { prisma } from '../config/database.js';
import { validate } from '../validators/validator.js';
import { updateProfileSchema, userIdParamSchema } from '../validators/profile-validator.js';
import logger from '../config/logger.js';
import { ResponseError } from '../errors/response-error.js';

/**
 * Get user profile by userId
 * ⚠️⚠️⚠️ VULNERABILITY #1: IDOR ⚠️⚠️⚠️
 * Tidak ada authorization check - user bisa lihat profile siapapun!
 *
 * @param {number} userId - User ID yang mau dilihat
 * @param {number} requestUserId - User ID yang request (TIDAK DIPAKAI!)
 * @returns {Promise<Object>} User profile data
 */
const getProfile = async (userId, requestUserId) => {
  // Validate userId
  const validatedParam = validate(userIdParamSchema, { userId });

  // ❌ VULNERABILITY #1: IDOR - Tidak ada ownership check!
  // Seharusnya cek: if (userId !== requestUserId && requestUser.role !== 'ADMIN')
  // Tapi di sini TIDAK ada check sama sekali!

  logger.info('Get profile', {
    targetUserId: validatedParam.userId,
    requestUserId // ❌ Log tapi tidak dipakai untuk authorization
  });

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
      // ✅ Data Exposure diperbaiki - tidak expose salary & bankAccount
      // salary: true,        // ❌ Removed
      // bankAccount: true,   // ❌ Removed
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
 * ⚠️⚠️⚠️ VULNERABILITY #2: MASS ASSIGNMENT ⚠️⚠️⚠️
 * ✅ IDOR sudah diperbaiki dengan ownership check
 *
 * @param {number} userId - User ID yang mau di-update
 * @param {Object} profileData - Data profile yang mau di-update
 * @param {number} requestUserId - User ID yang request
 * @param {string} requestUserRole - Role user yang request
 * @returns {Promise<Object>} Updated user profile
 */
const updateProfile = async (userId, profileData, requestUserId, requestUserRole) => {
  // Validate userId
  const validatedParam = validate(userIdParamSchema, { userId });

  // Validate profile data
  const validatedData = validate(updateProfileSchema, profileData);

  // ✅ FIX IDOR: Check ownership
  if (requestUserRole !== 'ADMIN' && requestUserId !== validatedParam.userId) {
    throw new ResponseError(403, 'Anda tidak memiliki akses untuk mengubah profile ini');
  }

  logger.info('Update profile', {
    targetUserId: validatedParam.userId,
    requestUserId,
    updatedFields: Object.keys(validatedData) // ✅ Log field names only, not values
  });

  // Check if user exists
  const existingUser = await prisma.user.findUnique({
    where: { id: validatedParam.userId }
  });

  if (!existingUser) {
    throw new ResponseError(404, 'User tidak ditemukan');
  }

  // ❌❌❌ VULNERABILITY #2: MASS ASSIGNMENT ❌❌❌
  // Langsung pass validatedData ke Prisma TANPA field filtering!
  // User bisa kirim { role: "ADMIN", salary: 99999999, isActive: false }
  // dan semua field tersebut akan di-update!
  const updatedUser = await prisma.user.update({
    where: { id: validatedParam.userId },
    data: validatedData, // ❌ Langsung update semua field tanpa whitelist!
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
      // ✅ Data Exposure diperbaiki di response
      // salary: true,        // ❌ Removed from response (tapi masih bisa di-update via mass assignment!)
      // bankAccount: true,   // ❌ Removed from response
      role: true,
      isActive: true,
      isVerified: true,
      updatedAt: true
    }
  });

  logger.info('Profile updated successfully', {
    userId: updatedUser.id,
    updatedFields: Object.keys(validatedData) // ❌ Log field yang di-update
  });

  return updatedUser;
};

/**
 * Update avatar
 * ✅ IDOR sudah diperbaiki - hanya bisa upload avatar sendiri
 *
 * @param {number} userId - User ID (harus sama dengan requestUserId)
 * @param {string} avatarPath - Path ke file avatar
 * @returns {Promise<Object>} Updated user with new avatar
 */
const updateAvatar = async (userId, avatarPath) => {
  // ✅ FIX IDOR: Upload avatar hanya untuk diri sendiri
  // Ownership check sudah di controller (userId === requestUserId)

  logger.info('Update avatar', {
    userId
    // ✅ File path tidak di-log untuk security
  });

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

  return updatedUser;
};

export default {
  getProfile,
  updateProfile,
  updateAvatar
};
