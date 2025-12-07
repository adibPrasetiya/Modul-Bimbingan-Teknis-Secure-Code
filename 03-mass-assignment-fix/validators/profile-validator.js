// Profile Validator
// ✅ SECURE VERSION - Restricted fields to prevent mass assignment

import Joi from 'joi';

/**
 * Validation schema untuk update profile (USER)
 * ✅ FIXED: Hanya allow field yang BOLEH di-update oleh user biasa
 * Field sensitif (role, salary, isActive, dll) TIDAK di-include
 */
export const updateProfileSchema = Joi.object({
  // ✅ ALLOWED: Field yang boleh di-update oleh user biasa
  fullName: Joi.string()
    .min(3)
    .max(100)
    .optional()
    .messages({
      'string.min': 'Nama lengkap minimal 3 karakter',
      'string.max': 'Nama lengkap maksimal 100 karakter'
    }),

  phone: Joi.string()
    .pattern(/^(\+62|62|0)[0-9]{8,13}$/)
    .optional()
    .messages({
      'string.pattern.base': 'Format nomor telepon tidak valid (contoh: 08123456789)'
    }),

  bio: Joi.string()
    .max(500)
    .optional()
    .allow('')
    .messages({
      'string.max': 'Bio maksimal 500 karakter'
    }),

  department: Joi.string()
    .max(100)
    .optional()
    .allow('')
    .messages({
      'string.max': 'Department maksimal 100 karakter'
    }),

  position: Joi.string()
    .max(100)
    .optional()
    .allow('')
    .messages({
      'string.max': 'Position maksimal 100 karakter'
    })

  // ✅ FIXED: Field sensitif DIHAPUS dari schema
  // User TIDAK BISA update field berikut via API:
  // - role (privilege escalation)
  // - salary (financial data)
  // - bankAccount (financial data)
  // - isActive (account status)
  // - isVerified (verification status)
  // - nip (PII - should be set by admin only)
  // - nik (PII - should be set by admin only)
  //
  // Field tersebut hanya bisa di-update oleh ADMIN via dedicated endpoints

  // Karena allowUnknown: false di validator.js,
  // jika user kirim field yang TIDAK ada di schema (role, salary, dll),
  // maka akan di-REJECT dengan validation error
});

/**
 * ✅ NEW: Validation schema untuk admin update user
 * Admin bisa update field yang lebih banyak, termasuk field sensitif
 */
export const adminUpdateUserSchema = Joi.object({
  // Basic fields (sama seperti user)
  fullName: Joi.string()
    .min(3)
    .max(100)
    .optional(),

  phone: Joi.string()
    .pattern(/^(\+62|62|0)[0-9]{8,13}$/)
    .optional(),

  bio: Joi.string()
    .max(500)
    .optional()
    .allow(''),

  department: Joi.string()
    .max(100)
    .optional()
    .allow(''),

  position: Joi.string()
    .max(100)
    .optional()
    .allow(''),

  // ✅ Admin-only fields
  nip: Joi.string()
    .max(18)
    .optional()
    .messages({
      'string.max': 'NIP maksimal 18 karakter'
    }),

  nik: Joi.string()
    .max(16)
    .optional()
    .messages({
      'string.max': 'NIK maksimal 16 karakter'
    }),

  salary: Joi.number()
    .integer()
    .min(0)
    .optional()
    .messages({
      'number.min': 'Salary tidak boleh negatif'
    }),

  bankAccount: Joi.string()
    .max(50)
    .optional()
    .messages({
      'string.max': 'Nomor rekening maksimal 50 karakter'
    }),

  isActive: Joi.boolean()
    .optional(),

  isVerified: Joi.boolean()
    .optional(),

  // NOTE: role TIDAK di-include karena ada dedicated endpoint updateUserRole
  // untuk change role (dengan security checks yang lebih ketat)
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
