// Auth Service - Business Logic Layer
// ✅ SECURE VERSION - Session properly invalidated on logout

import bcrypt from 'bcrypt';
import { prisma } from '../config/database.js';
import { generateToken } from '../config/jwt.js';
import logger from '../config/logger.js';
import { validate } from '../validators/validator.js';
import { registerSchema, loginSchema } from '../validators/auth-validator.js';
import { ResponseError } from '../errors/response-error.js';

/**
 * Register user baru
 * @param {Object} userData - { username, email, password, fullName, phone }
 * @returns {Promise<Object>} Created user (tanpa password)
 */
const register = async (userData) => {
  // Validate input
  const validatedData = validate(registerSchema, userData);

  const { username, email, password, fullName, phone } = validatedData;

  // Safe logging - no password
  logger.info('Register attempt', {
    username,
    email,
    fullName
  });

  // Check if username already exists
  const existingUsername = await prisma.user.findUnique({
    where: { username }
  });

  if (existingUsername) {
    throw new ResponseError(400, 'Username sudah digunakan');
  }

  // Check if email already exists
  const existingEmail = await prisma.user.findUnique({
    where: { email }
  });

  if (existingEmail) {
    throw new ResponseError(400, 'Email sudah terdaftar');
  }

  // Hash password
  const saltRounds = 10;
  const hashedPassword = await bcrypt.hash(password, saltRounds);

  // Create user
  const user = await prisma.user.create({
    data: {
      username,
      email,
      password: hashedPassword,
      fullName,
      phone: phone || null,
      role: 'USER' // Default role
    },
    select: {
      id: true,
      username: true,
      email: true,
      fullName: true,
      phone: true,
      role: true,
      createdAt: true
    }
  });

  logger.info('User registered successfully', {
    userId: user.id,
    username: user.username
  });

  return user;
};

/**
 * Login user
 * @param {Object} credentials - { username, password }
 * @param {string} ipAddress - User IP address
 * @param {string} userAgent - User agent string
 * @returns {Promise<Object>} { token, user }
 */
const login = async (credentials, ipAddress, userAgent) => {
  // Validate input
  const validatedData = validate(loginSchema, credentials);

  const { username, password } = validatedData;

  // Safe logging - no password
  logger.info('Login attempt', {
    username,
    ipAddress,
    userAgent
  });

  // Find user by username
  const user = await prisma.user.findUnique({
    where: { username }
  });

  if (!user) {
    throw new ResponseError(401, 'Username atau password salah');
  }

  // Check if user is active
  if (!user.isActive) {
    throw new ResponseError(403, 'Akun Anda telah dinonaktifkan');
  }

  // Verify password
  const isPasswordValid = await bcrypt.compare(password, user.password);

  if (!isPasswordValid) {
    logger.warn('Failed login attempt - invalid password', {
      username,
      ipAddress
    });
    throw new ResponseError(401, 'Username atau password salah');
  }

  // Update last login
  await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() }
  });

  // Create session in database
  const session = await prisma.session.create({
    data: {
      userId: user.id,
      token: '', // Will be updated after token generation
      ipAddress,
      userAgent,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) // 24 hours
    }
  });

  // Generate JWT token with sessionId
  const token = generateToken({
    userId: user.id,
    username: user.username,
    role: user.role,
    sessionId: session.id // ✅ Include sessionId for validation
  });

  // Update session with token
  await prisma.session.update({
    where: { id: session.id },
    data: { token }
  });

  // Create activity log
  await prisma.activityLog.create({
    data: {
      userId: user.id,
      action: 'LOGIN',
      description: 'User logged in',
      ipAddress,
      userAgent
    }
  });

  // ✅ Safe logging - NO token
  logger.info('User logged in successfully', {
    userId: user.id,
    username: user.username,
    sessionId: session.id
    // ✅ Token NOT logged
  });

  // Return user data (exclude password)
  const { password: _, ...userWithoutPassword } = user;

  return {
    token,
    user: userWithoutPassword
  };
};

/**
 * Logout user
 * ✅ FIXED: Session properly invalidated
 *
 * @param {number} userId - User ID
 * @param {string} sessionId - Session ID from JWT
 * @param {string} ipAddress - User IP address
 * @param {string} userAgent - User agent string
 * @returns {Promise<Object>} Success message
 */
const logout = async (userId, sessionId, ipAddress, userAgent) => {
  // ✅ FIX: Invalidate session
  // Option 1: Set isActive = false (soft delete)
  await prisma.session.updateMany({
    where: {
      id: sessionId,
      userId: userId,
      isActive: true
    },
    data: {
      isActive: false,
      loggedOutAt: new Date()
    }
  });

  // Option 2: Delete session (hard delete)
  // await prisma.session.deleteMany({
  //   where: {
  //     id: sessionId,
  //     userId: userId
  //   }
  // });

  // Create activity log
  await prisma.activityLog.create({
    data: {
      userId,
      action: 'LOGOUT',
      description: 'User logged out',
      ipAddress,
      userAgent
    }
  });

  logger.info('User logged out - session invalidated', {
    userId,
    sessionId
  });

  return {
    message: 'Logout berhasil'
  };
};

/**
 * Logout all sessions (logout from all devices)
 * ✅ NEW FEATURE: Invalidate all user sessions
 *
 * @param {number} userId - User ID
 * @param {string} ipAddress - User IP address
 * @param {string} userAgent - User agent string
 * @returns {Promise<Object>} Success message with count
 */
const logoutAll = async (userId, ipAddress, userAgent) => {
  // ✅ Invalidate all active sessions for this user
  const result = await prisma.session.updateMany({
    where: {
      userId: userId,
      isActive: true
    },
    data: {
      isActive: false,
      loggedOutAt: new Date()
    }
  });

  // Create activity log
  await prisma.activityLog.create({
    data: {
      userId,
      action: 'LOGOUT_ALL',
      description: `User logged out from all devices (${result.count} sessions)`,
      ipAddress,
      userAgent
    }
  });

  logger.info('User logged out from all devices', {
    userId,
    sessionsInvalidated: result.count
  });

  return {
    message: 'Logout dari semua device berhasil',
    sessionsInvalidated: result.count
  };
};

/**
 * Get current user profile
 * @param {number} userId - User ID from JWT
 * @returns {Promise<Object>} User data
 */
const getCurrentUser = async (userId) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      username: true,
      email: true,
      fullName: true,
      phone: true,
      avatar: true,
      bio: true,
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

export default {
  register,
  login,
  logout,
  logoutAll,
  getCurrentUser
};
