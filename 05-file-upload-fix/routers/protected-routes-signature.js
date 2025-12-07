// Protected Routes - With File Signature Validation
// ✅ SECURE VERSION - Uses file signature validation (RECOMMENDED)

import express from "express";
import profileController from "../controllers/profile-controller.js";
import { uploadAvatar, validateFileSignature } from "../middlewares/upload-middleware-signature.js";

const router = express.Router();

/**
 * @route   POST /profile/avatar
 * @desc    Upload avatar dengan file signature validation
 * @access  Private
 * ✅ SECURE: File signature validation untuk prevent malicious file upload
 *
 * Validation layers:
 * 1. uploadAvatar - Check MIME type, extension, file size (basic)
 * 2. validateFileSignature - Check file magic numbers/signature (SECURE)
 * 3. Controller - Business logic
 */
router.post(
  "/profile/avatar",
  uploadAvatar,              // ← Multer middleware (basic validation)
  validateFileSignature,     // ← File signature validation (SECURE)
  profileController.uploadAvatar
);

export default router;
