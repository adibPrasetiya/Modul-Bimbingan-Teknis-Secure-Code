// Auth Service - Business Logic Layer
// ✅ SECURE VERSION - Safe logging without sensitive data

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

  // ✅ FIX: Safe logging - TIDAK log password
  // Logger sudah otomatis redact sensitive fields, tapi best practice tetap jangan include
  logger.info('Register attempt', {
    username,
    email,
    fullName
    // ✅ password TIDAK di-log (even though logger will redact it)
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

  // ✅ Safe logging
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

  // ✅ FIX: Safe logging - TIDAK log password
  logger.info('Login attempt', {
    username,
    ipAddress,
    userAgent
    // ✅ password TIDAK di-log
  });

  // Find user by username
  const user = await prisma.user.findUnique({
    where: { username }
  });

  // User not found atau password salah
  if (!user) {
    // ✅ Log failed attempt (for security monitoring)
    logger.warn('Login failed - user not found', {
      username,
      ipAddress
    });
    throw new ResponseError(401, 'Username atau password salah');
  }

  // Verify password
  const isPasswordValid = await bcrypt.compare(password, user.password);

  if (!isPasswordValid) {
    // ✅ Log failed attempt
    logger.warn('Login failed - invalid password', {
      userId: user.id,
      username,
      ipAddress
    });
    throw new ResponseError(401, 'Username atau password salah');
  }

  // Check if account is active
  if (!user.isActive) {
    logger.warn('Login failed - account inactive', {
      userId: user.id,
      username
    });
    throw new ResponseError(403, 'Akun Anda telah dinonaktifkan');
  }

  // Generate JWT token
  const token = generateToken({
    userId: user.id,
    username: user.username,
    role: user.role
  });

  // Update lastLoginAt dan create session
  const session = await prisma.session.create({
    data: {
      userId: user.id,
      token,
      ipAddress,
      userAgent,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) // 24 hours
    }
  });

  // ✅ Safe logging - log success WITHOUT token
  logger.info('Login successful', {
    userId: user.id,
    username: user.username,
    sessionId: session.id,
    ipAddress
    // ✅ token TIDAK di-log (akan auto-redacted kalau accidentally di-log)
  });

  // Return user data tanpa password
  const { password: _, ...userWithoutPassword } = user;

  return {
    token,
    user: userWithoutPassword
  };
};

/**
 * Logout user
 * @param {string} token - JWT token
 * @returns {Promise<void>}
 */
const logout = async (token) => {
  // ✅ Safe logging - TIDAK log token
  logger.info('Logout attempt');

  // Soft delete session (set isActive = false)
  await prisma.session.updateMany({
    where: {
      token,
      isActive: true
    },
    data: {
      isActive: false,
      loggedOutAt: new Date()
    }
  });

  logger.info('Logout successful');
};

/**
 * Get current user by token
 * @param {number} userId - User ID dari JWT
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
      role: true,
      isActive: true,
      isVerified: true,
      createdAt: true,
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
  getCurrentUser
};
