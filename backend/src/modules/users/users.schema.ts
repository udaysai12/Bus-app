import { z } from 'zod';
import { Gender } from '@prisma/client';

export const updateMeSchema = z.object({
  fullName: z.string().trim().min(2).max(100).optional(),
  email: z.string().trim().email().optional(),
  phone: z.string().trim().regex(/^\+?[1-9]\d{9,14}$/).optional(),
  avatarUrl: z.string().url().nullable().optional(),
  dateOfBirth: z.string().datetime().optional(),
  gender: z.nativeEnum(Gender).optional(),
  preferredLanguage: z.string().min(2).max(10).optional(),
  emergencyContactName: z.string().trim().min(2).max(100).nullable().optional(),
  emergencyContactPhone: z.string().trim().min(8).max(20).nullable().optional(),
  savedRoutes: z.array(z.record(z.unknown())).optional(),
  privacySettings: z.record(z.unknown()).optional(),
  fcmToken: z.string().min(10).optional(),
  currentPassword: z.string().min(6).optional(),
  newPassword: z.string().min(6).max(72).optional(),
  notificationPreferences: z
    .object({
      bookingUpdates: z.boolean().optional(),
      journeyReminders: z.boolean().optional(),
      promotionalOffers: z.boolean().optional(),
      pushEnabled: z.boolean().optional(),
      emailEnabled: z.boolean().optional(),
    })
    .optional(),
});

export const uploadAvatarSchema = z.object({
  imageBase64: z.string().trim().min(32),
  mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']).default('image/jpeg'),
});

export const registerFcmTokenSchema = z.object({
  fcmToken: z.string().trim().min(10).nullable(),
});
