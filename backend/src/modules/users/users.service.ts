import bcrypt from 'bcryptjs';
import { prisma } from '../../config/prisma';
import { storageService } from '../../config/r2';
import { BadRequestError, ConflictError, NotFoundError } from '../../utils/apiResponse';
import { sanitizeUser } from '../auth/auth.service';

export async function getMyProfile(userId: string) {
  const user = await prisma.user.findFirst({
    where: { id: userId, deletedAt: null },
    include: {
      profile: true,
      notificationPref: true,
    },
  });
  if (!user) throw new NotFoundError('User not found');
  return sanitizeUser(user);
}

export async function updateMyProfile(userId: string, payload: Record<string, unknown>) {
  const user = await prisma.user.findFirst({
    where: { id: userId, deletedAt: null },
    include: { profile: true },
  });
  if (!user) throw new NotFoundError('User not found');

  if (payload.email && payload.email !== user.email) {
    const email = String(payload.email).toLowerCase();
    const taken = await prisma.user.findUnique({ where: { email } });
    if (taken && taken.id !== userId) {
      throw new ConflictError('Email is already in use', 'EMAIL_EXISTS');
    }
  }

  if (payload.phone && payload.phone !== user.phone) {
    const taken = await prisma.user.findUnique({ where: { phone: String(payload.phone) } });
    if (taken && taken.id !== userId) {
      throw new ConflictError('Phone number is already in use', 'PHONE_EXISTS');
    }
  }

  let newPasswordHash: string | undefined;
  if (payload.newPassword) {
    if (!payload.currentPassword) {
      throw new BadRequestError('Current password is required to change password');
    }
    const valid = await bcrypt.compare(String(payload.currentPassword), user.passwordHash);
    if (!valid) {
      throw new BadRequestError('Current password is incorrect');
    }
    newPasswordHash = await bcrypt.hash(String(payload.newPassword), 10);
  }

  const notifPref = payload.notificationPreferences as Record<string, boolean> | undefined;

  const updated = await prisma.user.update({
    where: { id: userId },
    data: {
      ...(payload.email ? { email: String(payload.email).toLowerCase() } : {}),
      ...(payload.phone ? { phone: String(payload.phone) } : {}),
      ...(payload.fcmToken ? { fcmToken: String(payload.fcmToken) } : {}),
      ...(newPasswordHash ? { passwordHash: newPasswordHash } : {}),
      profile: {
        upsert: {
          create: {
            fullName: String(payload.fullName ?? user.profile?.fullName ?? 'Traveler'),
          },
          update: {
            ...(payload.fullName !== undefined ? { fullName: String(payload.fullName) } : {}),
            ...(payload.avatarUrl !== undefined
              ? { avatarUrl: payload.avatarUrl === null ? null : String(payload.avatarUrl) }
              : {}),
            ...(payload.dateOfBirth !== undefined
              ? { dateOfBirth: new Date(String(payload.dateOfBirth)) }
              : {}),
            ...(payload.gender !== undefined ? { gender: payload.gender as never } : {}),
            ...(payload.preferredLanguage !== undefined
              ? { preferredLanguage: String(payload.preferredLanguage) }
              : {}),
            ...(payload.savedRoutes !== undefined
              ? { savedRoutes: payload.savedRoutes as never }
              : {}),
            ...(payload.privacySettings !== undefined
              ? { privacySettings: payload.privacySettings as never }
              : {}),
          },
        },
      },
      ...(notifPref
        ? {
            notificationPref: {
              upsert: {
                create: notifPref,
                update: notifPref,
              },
            },
          }
        : {}),
    },
    include: { profile: true, notificationPref: true },
  });

  return sanitizeUser(updated);
}

export async function uploadMyAvatar(
  userId: string,
  imageBase64: string,
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp'
) {
  const user = await prisma.user.findFirst({
    where: { id: userId, deletedAt: null },
    include: { profile: true },
  });
  if (!user) throw new NotFoundError('User not found');

  const stripped = imageBase64.replace(/^data:image\/[a-zA-Z+]+;base64,/, '');
  const buffer = Buffer.from(stripped, 'base64');
  if (buffer.length === 0) {
    throw new BadRequestError('Invalid image payload');
  }
  if (buffer.length > 5 * 1024 * 1024) {
    throw new BadRequestError('Profile image must be 5 MB or smaller');
  }

  const ext = mimeType === 'image/png' ? 'png' : mimeType === 'image/webp' ? 'webp' : 'jpg';
  const uploaded = await storageService.uploadBuffer(`avatars/${userId}.${ext}`, buffer, mimeType);

  const updated = await prisma.user.update({
    where: { id: userId },
    data: {
      profile: {
        upsert: {
          create: {
            fullName: user.profile?.fullName ?? 'Traveler',
            avatarUrl: uploaded.url,
          },
          update: {
            avatarUrl: uploaded.url,
          },
        },
      },
    },
    include: { profile: true, notificationPref: true },
  });

  return sanitizeUser(updated);
}

export async function removeMyAvatar(userId: string) {
  const user = await prisma.user.findFirst({
    where: { id: userId, deletedAt: null },
    include: { profile: true },
  });
  if (!user) throw new NotFoundError('User not found');

  const updated = await prisma.user.update({
    where: { id: userId },
    data: {
      profile: {
        upsert: {
          create: {
            fullName: user.profile?.fullName ?? 'Traveler',
            avatarUrl: null,
          },
          update: {
            avatarUrl: null,
          },
        },
      },
    },
    include: { profile: true, notificationPref: true },
  });

  return sanitizeUser(updated);
}

export async function deleteMyAccount(userId: string) {
  await prisma.$transaction([
    prisma.user.update({
      where: { id: userId },
      data: {
        isActive: false,
        deletedAt: new Date(),
        email: null,
        phone: null,
      },
    }),
    prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
  ]);
  return { deleted: true };
}
