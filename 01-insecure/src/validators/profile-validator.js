// Profile Validator
// Input validation schemas untuk profile endpoints

import Joi from 'joi';

/**
 * Validation schema untuk update profile
 * ⚠️ VULNERABILITY #2: MASS ASSIGNMENT
 * Schema ini accept SEMUA field termasuk yang sensitif (role, salary, isActive, dll)
 * Seharusnya hanya allow field yang boleh di-update oleh user biasa!
 */
export const updateProfileSchema = Joi.object({
  // ✅ Field yang SEHARUSNYA boleh di-update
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
    }),

  // ❌❌❌ VULNERABILITY #2: Field SENSITIF yang TIDAK SEHARUSNYA bisa di-update! ❌❌❌
  // User biasa bisa promote diri jadi ADMIN, ubah gaji, status, dll
  role: Joi.string()
    .valid('ADMIN', 'USER', 'GUEST')
    .optional(),

  salary: Joi.number()
    .optional(),

  isActive: Joi.boolean()
    .optional(),

  isVerified: Joi.boolean()
    .optional(),

  nip: Joi.string()
    .max(18)
    .optional(),

  nik: Joi.string()
    .max(16)
    .optional(),

  bankAccount: Joi.string()
    .max(50)
    .optional()

  // Karena allowUnknown: false di validator.js,
  // HANYA field yang ada di schema yang bisa di-pass
  // Tapi karena kita include semua field sensitif di schema,
  // maka semua field tersebut LOLOS validasi!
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
