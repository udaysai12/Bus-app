import { Router } from 'express';
import { validateRequest } from '../../middlewares/validate';
import { optionalAuth } from '../../middlewares/auth';
import { verifyTurnstileIfEnabled } from '../../middlewares/turnstile';
import * as controller from './auth.controller';
import {
  forgotPasswordSchema,
  googleAuthSchema,
  loginSchema,
  refreshSchema,
  registerSchema,
  resetPasswordSchema,
  sendOtpSchema,
  verifyOtpSchema,
} from './auth.schema';

const router = Router();

/**
 * @openapi
 * /auth/register:
 *   post:
 *     tags: [Auth]
 *     summary: Register a new customer account
 */
router.post('/register', verifyTurnstileIfEnabled, validateRequest({ body: registerSchema }), controller.register);

/**
 * @openapi
 * /auth/login:
 *   post:
 *     tags: [Auth]
 *     summary: Login with email/phone and password or OTP
 */
router.post('/login', verifyTurnstileIfEnabled, validateRequest({ body: loginSchema }), controller.login);
router.post('/google', validateRequest({ body: googleAuthSchema }), controller.googleLogin);
router.post('/send-otp', validateRequest({ body: sendOtpSchema }), controller.sendOtp);
router.post('/verify-otp', validateRequest({ body: verifyOtpSchema }), controller.verifyOtp);
router.post('/refresh', validateRequest({ body: refreshSchema }), controller.refresh);
router.post('/logout', optionalAuth, controller.logout);
router.post('/forgot-password', validateRequest({ body: forgotPasswordSchema }), controller.forgotPassword);
router.post('/reset-password', validateRequest({ body: resetPasswordSchema }), controller.resetPassword);

export default router;
