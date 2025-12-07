// Upload Middleware - File Signature Validation (RECOMMENDED)
// ✅ SECURE VERSION - Validates file using magic numbers/file signatures
// Uses 'file-type' library for accurate file type detection

import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs/promises';
import crypto from 'crypto';
import { fileTypeFromFile } from 'file-type';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ✅ Allowed MIME types based on file signature
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];

// ✅ Allowed extensions (sebagai layer tambahan)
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

// ✅ SECURE: Storage configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, '../../uploads'));
  },
  filename: (req, file, cb) => {
    // ✅ Validate extension
    const ext = path.extname(file.originalname).toLowerCase();

    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      return cb(new Error('File extension not allowed'), null);
    }

    // ✅ Generate secure filename (prevent path traversal & overwrite)
    const secureFilename = generateSecureFilename(ext);
    cb(null, secureFilename);
  }
});

// ✅ SECURE: File filter (basic validation)
const fileFilter = (req, file, cb) => {
  // Layer 1: Check MIME type dari client (bisa di-fake, tapi tetap check)
  if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
    return cb(new Error('File MIME type not allowed'), false);
  }

  // Layer 2: Check extension
  const ext = path.extname(file.originalname).toLowerCase();
  if (!ALLOWED_EXTENSIONS.includes(ext)) {
    return cb(new Error('File extension not allowed'), false);
  }

  // Layer 3: File signature validation akan dilakukan di middleware terpisah
  cb(null, true);
};

// ✅ SECURE: Multer configuration dengan limits
export const uploadAvatar = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024,  // ✅ Max 5MB
    files: 1                      // ✅ Only 1 file
  }
}).single('avatar');

/**
 * ✅ MIDDLEWARE: Validate file signature using 'file-type' library
 * This is the MOST SECURE validation method
 *
 * Library 'file-type' reads file magic numbers/signatures to detect real file type
 * Tidak bisa di-bypass dengan rename extension atau fake MIME type
 *
 * Usage:
 * router.post('/avatar', uploadAvatar, validateFileSignature, controller)
 */
export const validateFileSignature = async (req, res, next) => {
  try {
    // Check if file exists
    if (!req.file) {
      return next(); // No file uploaded, let controller handle
    }

    const filePath = req.file.path;

    // ✅ Detect file type berdasarkan file signature (magic numbers)
    // Library 'file-type' membaca bytes pertama file untuk identify type
    const fileType = await fileTypeFromFile(filePath);

    // ✅ Check 1: File type harus terdeteksi
    if (!fileType) {
      // File type tidak terdeteksi - kemungkinan bukan image atau file corrupt
      await fs.unlink(filePath);

      return res.status(400).json({
        success: false,
        message: 'File type not recognized',
        details: 'Unable to detect file type. Please upload a valid image file (JPEG, PNG, GIF, or WebP).'
      });
    }

    // ✅ Check 2: MIME type harus dalam whitelist
    if (!ALLOWED_MIME_TYPES.includes(fileType.mime)) {
      await fs.unlink(filePath);

      return res.status(400).json({
        success: false,
        message: 'File type not allowed',
        details: `Detected file type: ${fileType.mime}. Only JPEG, PNG, GIF, and WebP images are allowed.`
      });
    }

    // ✅ Check 3: Verify extension matches file signature
    // Prevent upload file .php yang di-rename jadi .jpg
    const uploadedExt = path.extname(req.file.originalname).toLowerCase();
    const detectedExt = `.${fileType.ext}`;

    // Mapping untuk handle .jpg vs .jpeg
    const extMapping = {
      '.jpg': ['.jpg', '.jpeg'],
      '.jpeg': ['.jpg', '.jpeg'],
      '.png': ['.png'],
      '.gif': ['.gif'],
      '.webp': ['.webp']
    };

    const validExts = extMapping[uploadedExt] || [];
    if (!validExts.includes(detectedExt)) {
      await fs.unlink(filePath);

      return res.status(400).json({
        success: false,
        message: 'File extension mismatch',
        details: `File has extension ${uploadedExt} but actual type is ${detectedExt}. Possible file tampering detected.`
      });
    }

    // ✅ All validations passed
    // Store detected MIME type in request for logging
    req.detectedFileType = fileType;

    next();

  } catch (error) {
    // ✅ Error during validation - DELETE file if exists
    if (req.file && req.file.path) {
      try {
        await fs.unlink(req.file.path);
      } catch (unlinkError) {
        // Ignore unlink error
      }
    }

    return res.status(500).json({
      success: false,
      message: 'File validation error',
      error: error.message
    });
  }
};

export default {
  uploadAvatar,
  validateFileSignature
};
