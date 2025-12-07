// Upload Middleware - MIME Type Validation (NOT RECOMMENDED)
// ⚠️ LESS SECURE - Only validates MIME type from client
// MIME type can be easily faked/spoofed by attacker

import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import crypto from 'crypto';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ✅ Allowed MIME types
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];

// ✅ Allowed extensions
const ALLOWED_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.gif', '.webp'];

/**
 * Generate secure random filename
 * Prevent path traversal dan file overwrite
 */
const generateSecureFilename = (originalExtension) => {
  const randomName = crypto.randomBytes(16).toString('hex');
  const timestamp = Date.now();
  return `${timestamp}-${randomName}${originalExtension}`;
};

// ✅ Storage configuration (sama seperti signature validation)
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, '../../uploads'));
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();

    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      return cb(new Error('File extension not allowed'), null);
    }

    const secureFilename = generateSecureFilename(ext);
    cb(null, secureFilename);
  }
});

// ⚠️ LESS SECURE: File filter hanya check MIME type
// MIME type bisa di-fake oleh attacker dengan mudah
const fileFilter = (req, file, cb) => {
  // ⚠️ WARNING: MIME type validation TIDAK AMAN
  // Attacker bisa upload shell.php dan set Content-Type: image/jpeg
  // File akan pass validation ini!

  // Check MIME type dari HTTP header
  if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
    return cb(new Error('File MIME type not allowed'), false);
  }

  // Check extension
  const ext = path.extname(file.originalname).toLowerCase();
  if (!ALLOWED_EXTENSIONS.includes(ext)) {
    return cb(new Error('File extension not allowed'), false);
  }

  // ⚠️ VULNERABILITY: Tidak ada file signature/magic number check
  // Hanya rely pada MIME type dari client yang bisa di-fake!
  cb(null, true);
};

// Multer configuration dengan limits
export const uploadAvatar = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024,  // Max 5MB
    files: 1                      // Only 1 file
  }
}).single('avatar');

/**
 * ⚠️ OPTIONAL: Additional MIME type validation middleware
 * Ini hanya re-check MIME type, TIDAK validate file signature
 *
 * NOTE: Ini TIDAK menambah security karena MIME type bisa di-fake!
 * Hanya untuk demonstrasi comparison dengan file signature validation
 */
export const validateMimeType = (req, res, next) => {
  // Check if file exists
  if (!req.file) {
    return next();
  }

  // ⚠️ Re-check MIME type (redundant, sudah di-check di fileFilter)
  if (!ALLOWED_MIME_TYPES.includes(req.file.mimetype)) {
    return res.status(400).json({
      success: false,
      message: 'File MIME type not allowed',
      details: `MIME type ${req.file.mimetype} is not in the allowed list.`
    });
  }

  // ⚠️ WARNING: File actual content TIDAK di-validate!
  // Attacker bisa upload malicious file dengan fake MIME type
  next();
};

export default {
  uploadAvatar,
  validateMimeType
};
