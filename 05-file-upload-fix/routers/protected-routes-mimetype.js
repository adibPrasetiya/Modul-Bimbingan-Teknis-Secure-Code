// Protected Routes - With MIME Type Validation Only
// ⚠️ LESS SECURE - Only validates MIME type (NOT RECOMMENDED)

import express from "express";
import profileController from "../controllers/profile-controller.js";
import { uploadAvatar, validateMimeType } from "../middlewares/upload-middleware-mimetype.js";

const router = express.Router();

/**
 * @route   POST /profile/avatar
 * @desc    Upload avatar dengan MIME type validation saja
 * @access  Private
 * ⚠️ LESS SECURE: Hanya validate MIME type yang bisa di-fake
 *
 * Validation layers:
 * 1. uploadAvatar - Check MIME type, extension, file size
 * 2. validateMimeType - Re-check MIME type (redundant, tidak menambah security)
 * 3. Controller - Business logic
 *
 * ⚠️ VULNERABILITY: Attacker bisa upload shell.php dengan:
 *    - Rename to shell.jpg
 *    - Set Content-Type: image/jpeg
 *    - File akan pass validation!
 */
router.post(
  "/profile/avatar",
  uploadAvatar,              // ← Multer middleware (MIME type check - bisa di-fake)
  validateMimeType,          // ← MIME type validation (NOT SECURE)
  profileController.uploadAvatar
);

export default router;
