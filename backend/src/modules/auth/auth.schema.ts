import { z } from 'zod';

const phoneRegex = /^\+?[1-9]\d{9,14}$/;

export const registerSchema = z
  .object({
    fullName: z.string().trim().min(2).max(100),
    email: z.string().trim().email().optional(),
    phone: z.string().trim().regex(phoneRegex, 'Invalid phone number').optional(),
    password: z.string().min(6).max(72),
  })
  .refine((data) => Boolean(data.email || data.phone), {
    message: 'Either email or phone number is required',
  });

export const loginSchema = z.object({
  identifier: z.string().trim().min(3),
  password: z.string().min(6).optional(),
  otp: z.string().trim().length(6).optional(),
});

export const sendOtpSchema = z.object({
  target: z.string().trim().min(3),
  channel: z.enum(['PHONE', 'EMAIL']).default('PHONE'),
  purpose: z.enum(['LOGIN', 'REGISTER', 'RESET_PASSWORD', 'VERIFY']).default('VERIFY'),
});

export const verifyOtpSchema = z.object({
  target: z.string().trim().min(3),
  purpose: z.enum(['LOGIN', 'REGISTER', 'RESET_PASSWORD', 'VERIFY']).default('VERIFY'),
  otp: z.string().trim().length(6),
});

export const refreshSchema = z.object({
  refreshToken: z.string().min(10),
});

export const forgotPasswordSchema = z.object({
  identifier: z.string().trim().min(3),
});

export const resetPasswordSchema = z.object({
  identifier: z.string().trim().min(3),
  otp: z.string().trim().length(6),
  newPassword: z.string().min(6).max(72),
});

export const googleAuthSchema = z.object({
  idToken: z.string().trim().min(10).optional(),
  email: z.string().trim().email().optional(),
  fullName: z.string().trim().min(2).max(100).optional(),
  googleId: z.string().trim().min(4).max(128).optional(),
  avatarUrl: z.string().url().optional(),
});
