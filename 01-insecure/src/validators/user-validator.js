// User Validator
// Input validation schemas untuk user endpoints

import Joi from 'joi';

/**
 * Validation schema untuk search users
 * ⚠️ VULNERABILITY #5: Validation tidak cukup untuk prevent SQL injection!
 * Karena di service pakai raw query, validation ini jadi useless
 */
export const searchUsersSchema = Joi.object({
  // Search by name
  name: Joi.string()
    .max(100)
    .optional()
    .allow('')
    .messages({
      'string.max': 'Nama maksimal 100 karakter'
    }),

  // Search by department
  department: Joi.string()
    .max(100)
    .optional()
    .allow('')
    .messages({
      'string.max': 'Department maksimal 100 karakter'
    }),

  // ❌ VULNERABILITY #5: sortBy tidak di-whitelist di validator!
  // Whitelist seharusnya di sini, tapi kita allow string bebas
  sortBy: Joi.string()
    .max(50)
    .optional()
    .default('fullName')
    .messages({
      'string.max': 'Sort field maksimal 50 karakter'
    }),

  // ❌ VULNERABILITY #5: order tidak di-whitelist strict
  order: Joi.string()
    .max(10)
    .optional()
    .default('ASC')
    .messages({
      'string.max': 'Order maksimal 10 karakter'
    }),

  // Pagination
  page: Joi.number()
    .integer()
    .min(1)
    .optional()
    .default(1),

  limit: Joi.number()
    .integer()
    .min(1)
    .max(100)
    .optional()
    .default(10)
});

/**
 * Validation schema untuk userId parameter
 */
export const userIdParamSchema = Joi.object({
  userId: Joi.number()
    .integer()
    .positive()
    .required()
    .messages({
      'number.base': 'User ID harus berupa angka',
      'number.integer': 'User ID harus integer',
      'number.positive': 'User ID harus positif',
      'any.required': 'User ID wajib diisi'
    })
});

/**
 * Validation schema untuk update user role (admin only)
 */
export const updateUserRoleSchema = Joi.object({
  role: Joi.string()
    .valid('ADMIN', 'USER', 'GUEST')
    .required()
    .messages({
      'any.only': 'Role harus salah satu: ADMIN, USER, GUEST',
      'any.required': 'Role wajib diisi'
    })
});
