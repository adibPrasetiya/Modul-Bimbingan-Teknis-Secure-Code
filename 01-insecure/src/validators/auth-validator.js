// Auth Validator
// Input validation schemas untuk authentication endpoints

import Joi from 'joi';

/**
 * Validation schema untuk register
 */
export const registerSchema = Joi.object({
  username: Joi.string()
    .alphanum()
    .min(3)
    .max(50)
    .required()
    .messages({
      'string.alphanum': 'Username harus alphanumeric',
      'string.min': 'Username minimal 3 karakter',
      'string.max': 'Username maksimal 50 karakter',
      'any.required': 'Username wajib diisi'
    }),

  email: Joi.string()
    .email()
    .max(100)
    .required()
    .messages({
      'string.email': 'Format email tidak valid',
      'string.max': 'Email maksimal 100 karakter',
      'any.required': 'Email wajib diisi'
    }),

  password: Joi.string()
    .min(6)
    .max(100)
    .required()
    .messages({
      'string.min': 'Password minimal 6 karakter',
      'string.max': 'Password maksimal 100 karakter',
      'any.required': 'Password wajib diisi'
    }),

  fullName: Joi.string()
    .min(3)
    .max(100)
    .required()
    .messages({
      'string.min': 'Nama lengkap minimal 3 karakter',
      'string.max': 'Nama lengkap maksimal 100 karakter',
      'any.required': 'Nama lengkap wajib diisi'
    }),

  phone: Joi.string()
    .pattern(/^(\+62|62|0)[0-9]{8,13}$/)
    .optional()
    .messages({
      'string.pattern.base': 'Format nomor telepon tidak valid (contoh: 08123456789)'
    })
});

/**
 * Validation schema untuk login
 */
export const loginSchema = Joi.object({
  username: Joi.string()
    .required()
    .messages({
      'any.required': 'Username wajib diisi'
    }),

  password: Joi.string()
    .required()
    .messages({
      'any.required': 'Password wajib diisi'
    })
});
