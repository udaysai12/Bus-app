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
      ...(payload.emergencyContactName !== undefined
        ? {
            emergencyContactName:
              payload.emergencyContactName === null
                ? null
                : String(payload.emergencyContactName),
          }
        : {}),
      ...(payload.emergencyContactPhone !== undefined
        ? {
            emergencyContactPhone:
              payload.emergencyContactPhone === null
                ? null
                : String(payload.emergencyContactPhone),
          }
        : {}),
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

export async function getMyLoyaltySummary(userId: string) {
  let user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      loyaltyPoints: true,
      referralCode: true,
      referredByUserId: true,
    },
  });
  if (!user) throw new NotFoundError('User not found');

  if (!user.referralCode) {
    const code = `LSD${user.id.replace(/-/g, '').slice(0, 6).toUpperCase()}`;
    user = await prisma.user.update({
      where: { id: userId },
      data: { referralCode: code },
      select: {
        id: true,
        loyaltyPoints: true,
        referralCode: true,
        referredByUserId: true,
      },
    });
  }

  const transactions = await prisma.loyaltyTransaction.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    take: 30,
  });

  return {
    loyaltyPoints: user.loyaltyPoints,
    referralCode: user.referralCode,
    canApplyReferral: !user.referredByUserId,
    transactions,
  };
}

export async function applyReferralCode(userId: string, referralCode: string) {
  const cleanCode = referralCode.trim().toUpperCase();
  const [me, referrer] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId } }),
    prisma.user.findUnique({ where: { referralCode: cleanCode } }),
  ]);
  if (!me) throw new NotFoundError('User not found');
  if (me.referredByUserId) throw new BadRequestError('Referral code already applied');
  if (!referrer || referrer.id === userId) {
    throw new BadRequestError('Invalid referral code');
  }

  await prisma.$transaction([
    prisma.user.update({
      where: { id: userId },
      data: { referredByUserId: referrer.id, loyaltyPoints: { increment: 100 } },
    }),
    prisma.loyaltyTransaction.create({
      data: { userId, points: 100, reason: `Welcome referral bonus (${cleanCode})` },
    }),
    prisma.user.update({
      where: { id: referrer.id },
      data: { loyaltyPoints: { increment: 150 } },
    }),
    prisma.loyaltyTransaction.create({
      data: {
        userId: referrer.id,
        points: 150,
        reason: `Referral reward for inviting ${me.id.slice(0, 6)}`,
      },
    }),
  ]);

  return getMyLoyaltySummary(userId);
}

export async function updateMyFcmToken(userId: string, fcmToken: string | null) {
  const user = await prisma.user.findFirst({ where: { id: userId, deletedAt: null } });
  if (!user) throw new NotFoundError('User not found');

  await prisma.user.update({
    where: { id: userId },
    data: { fcmToken: fcmToken ? fcmToken.trim() : null },
  });

  return { registered: Boolean(fcmToken) };
}
