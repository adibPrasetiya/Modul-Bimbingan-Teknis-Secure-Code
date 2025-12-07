// Public Routes
// Routes yang TIDAK memerlukan authentication

import express from "express";
import authController from "../controllers/auth-controller.js";

const router = express.Router();

/**
 * @route   POST /api/auth/register
 * @desc    Register user baru
 * @access  Public
 */
router.post("/auth/register", authController.register);

/**
 * @route   POST /api/auth/login
 * @desc    Login user dan get JWT token
 * @access  Public
 */
router.post("/auth/login", authController.login);

export default router;
