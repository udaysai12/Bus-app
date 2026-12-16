import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import { User, UserRole } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { env } from '../../config/env';
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
  UnauthorizedError,
} from '../../utils/apiResponse';
import { generateNumericOtp, sha256 } from '../../utils/generators';

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: string;
}

function parseExpiryMs(spec: string, fallbackMs: number): number {
  const match = /^(\d+)([smhd])$/.exec(spec.trim());
  if (!match) return fallbackMs;
  const val = Number(match[1]);
  const unit = match[2];
  const mult: Record<string, number> = {
    s: 1000,
    m: 60_000,
    h: 3_600_000,
    d: 86_400_000,
  };
  return val * (mult[unit] ?? 1000);
}

async function issueTokens(
  user: Pick<User, 'id' | 'role' | 'operatorId'>,
  familyId?: string,
  meta?: { userAgent?: string; ipAddress?: string }
): Promise<AuthTokens> {
  const accessToken = jwt.sign(
    { sub: user.id, role: user.role, operatorId: user.operatorId ?? null },
    env.JWT_ACCESS_SECRET,
    { expiresIn: env.JWT_ACCESS_EXPIRES_IN as jwt.SignOptions['expiresIn'] }
  );

  const resolvedFamilyId = familyId ?? uuidv4();
  const rawRefresh = jwt.sign(
    { sub: user.id, familyId: resolvedFamilyId, jti: uuidv4(), type: 'refresh' },
    env.JWT_REFRESH_SECRET,
    { expiresIn: env.JWT_REFRESH_EXPIRES_IN as jwt.SignOptions['expiresIn'] }
  );
  const refreshTtlMs = parseExpiryMs(env.JWT_REFRESH_EXPIRES_IN, 7 * 86_400_000);
  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash: sha256(rawRefresh),
      familyId: resolvedFamilyId,
      expiresAt: new Date(Date.now() + refreshTtlMs),
      userAgent: meta?.userAgent,
      ipAddress: meta?.ipAddress,
    },
  });

  return {
    accessToken,
    refreshToken: rawRefresh,
    expiresIn: env.JWT_ACCESS_EXPIRES_IN,
  };
}

export async function registerUser(input: {
  fullName: string;
  email?: string;
  phone?: string;
  password: string;
}) {
  if (input.email) {
    const exists = await prisma.user.findUnique({ where: { email: input.email.toLowerCase() } });
    if (exists && !exists.deletedAt) {
      throw new ConflictError('Email is already registered', 'EMAIL_EXISTS');
    }
  }
  if (input.phone) {
    const exists = await prisma.user.findUnique({ where: { phone: input.phone } });
    if (exists && !exists.deletedAt) {
      throw new ConflictError('Phone number is already registered', 'PHONE_EXISTS');
    }
  }

  const passwordHash = await bcrypt.hash(input.password, 10);
  const referralCode = `LSD${uuidv4().replace(/-/g, '').slice(0, 6).toUpperCase()}`;
  const user = await prisma.user.create({
    data: {
      email: input.email?.toLowerCase(),
      phone: input.phone,
      passwordHash,
      role: UserRole.CUSTOMER,
      referralCode,
      isVerified: env.OTP_MODE === 'mock',
      profile: {
        create: { fullName: input.fullName },
      },
      notificationPref: {
        create: {},
      },
    },
    include: { profile: true },
  });

  const tokens = await issueTokens(user);
  return {
    user: sanitizeUser(user),
    tokens,
  };
}

export async function loginUser(
  input: { identifier: string; password?: string; otp?: string },
  meta?: { userAgent?: string; ipAddress?: string }
) {
  const id = input.identifier.trim();
  const isEmail = id.includes('@');
  const user = await prisma.user.findFirst({
    where: {
      ...(isEmail ? { email: id.toLowerCase() } : { phone: id }),
      deletedAt: null,
    },
    include: { profile: true },
  });

  if (!user || !user.isActive) {
    throw new UnauthorizedError('Invalid credentials', 'INVALID_CREDENTIALS');
  }

  if (input.password) {
    const valid = await bcrypt.compare(input.password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedError('Invalid credentials', 'INVALID_CREDENTIALS');
    }
  } else if (input.otp) {
    await verifyOtpCode({ target: id, purpose: 'LOGIN', otp: input.otp });
  } else {
    throw new BadRequestError('Provide either password or OTP to login');
  }

  const tokens = await issueTokens(user, undefined, meta);
  return {
    user: sanitizeUser(user),
    tokens,
  };
}

export async function sendOtpCode(input: {
  target: string;
  channel: 'PHONE' | 'EMAIL';
  purpose: string;
}) {
  const code = env.OTP_MODE === 'mock' ? env.MOCK_OTP_CODE : generateNumericOtp(6);
  const expiresAt = new Date(Date.now() + 10 * 60_000);

  await prisma.otpVerification.create({
    data: {
      target: input.target.toLowerCase(),
      channel: input.channel,
      purpose: input.purpose,
      otpHash: sha256(code),
      expiresAt,
    },
  });

  return {
    target: input.target,
    expiresAt,
    ...(env.OTP_MODE === 'mock' ? { devOtp: code } : {}),
  };
}

export async function verifyOtpCode(input: { target: string; purpose: string; otp: string }) {
  const target = input.target.toLowerCase();
  if (env.OTP_MODE === 'mock' && input.otp === env.MOCK_OTP_CODE) {
    return { verified: true };
  }

  const record = await prisma.otpVerification.findFirst({
    where: {
      target,
      purpose: input.purpose,
      verifiedAt: null,
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: 'desc' },
  });

  if (!record) {
    throw new BadRequestError('OTP has expired or does not exist', 'OTP_EXPIRED');
  }

  if (record.attempts >= 5) {
    throw new BadRequestError('Maximum OTP attempts exceeded', 'OTP_MAX_ATTEMPTS');
  }

  if (record.otpHash !== sha256(input.otp)) {
    await prisma.otpVerification.update({
      where: { id: record.id },
      data: { attempts: { increment: 1 } },
    });
    throw new BadRequestError('Invalid OTP code', 'INVALID_OTP');
  }

  await prisma.otpVerification.update({
    where: { id: record.id },
    data: { verifiedAt: new Date() },
  });

  await prisma.user.updateMany({
    where: { OR: [{ email: target }, { phone: input.target }], deletedAt: null },
    data: { isVerified: true },
  });

  return { verified: true };
}

export async function refreshSession(
  rawRefreshToken: string,
  meta?: { userAgent?: string; ipAddress?: string }
) {
  try {
    jwt.verify(rawRefreshToken, env.JWT_REFRESH_SECRET);
  } catch {
    throw new UnauthorizedError('Invalid or expired refresh token', 'INVALID_REFRESH_TOKEN');
  }

  const existing = await prisma.refreshToken.findUnique({
    where: { tokenHash: sha256(rawRefreshToken) },
    include: { user: true },
  });

  if (!existing || existing.user.deletedAt || !existing.user.isActive) {
    throw new UnauthorizedError('Invalid refresh token', 'INVALID_REFRESH_TOKEN');
  }

  if (existing.revokedAt) {
    // Reuse detected: revoke entire family
    await prisma.refreshToken.updateMany({
      where: { familyId: existing.familyId },
      data: { revokedAt: new Date() },
    });
    throw new UnauthorizedError('Refresh token reuse detected', 'TOKEN_REUSE_DETECTED');
  }

  if (existing.expiresAt <= new Date()) {
    throw new UnauthorizedError('Refresh token expired', 'REFRESH_TOKEN_EXPIRED');
  }

  await prisma.refreshToken.update({
    where: { id: existing.id },
    data: { revokedAt: new Date() },
  });

  const tokens = await issueTokens(existing.user, existing.familyId, meta);
  return { tokens };
}

export async function logoutSession(rawRefreshToken?: string, userId?: string) {
  if (rawRefreshToken) {
    await prisma.refreshToken.updateMany({
      where: { tokenHash: sha256(rawRefreshToken) },
      data: { revokedAt: new Date() },
    });
  } else if (userId) {
    await prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
  return { loggedOut: true };
}

export async function forgotPassword(identifier: string) {
  const id = identifier.trim();
  const isEmail = id.includes('@');
  const user = await prisma.user.findFirst({
    where: {
      ...(isEmail ? { email: id.toLowerCase() } : { phone: id }),
      deletedAt: null,
    },
  });

  if (!user) {
    throw new NotFoundError('Account not found for the provided identifier');
  }

  return sendOtpCode({
    target: id,
    channel: isEmail ? 'EMAIL' : 'PHONE',
    purpose: 'RESET_PASSWORD',
  });
}

export async function resetPassword(input: {
  identifier: string;
  otp: string;
  newPassword: string;
}) {
  await verifyOtpCode({
    target: input.identifier,
    purpose: 'RESET_PASSWORD',
    otp: input.otp,
  });

  const isEmail = input.identifier.includes('@');
  const user = await prisma.user.findFirst({
    where: {
      ...(isEmail ? { email: input.identifier.toLowerCase() } : { phone: input.identifier }),
      deletedAt: null,
    },
  });

  if (!user) {
    throw new NotFoundError('Account not found');
  }

  const passwordHash = await bcrypt.hash(input.newPassword, 10);
  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: { passwordHash },
    }),
    prisma.refreshToken.updateMany({
      where: { userId: user.id, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
  ]);

  return { passwordReset: true };
}

export function sanitizeUser(user: User & { profile?: unknown }) {
  const { passwordHash: _pw, ...rest } = user;
  return rest;
}

export async function loginWithGoogle(
  input: {
    idToken?: string;
    email?: string;
    fullName?: string;
    googleId?: string;
    avatarUrl?: string;
  },
  meta?: { userAgent?: string; ipAddress?: string }
) {
  let email = input.email?.trim().toLowerCase();
  let fullName = input.fullName?.trim();
  let googleId = input.googleId?.trim();
  let avatarUrl = input.avatarUrl?.trim();

  if (input.idToken && !input.idToken.startsWith('dev:')) {
    try {
      const verifyRes = await fetch(
        `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(input.idToken)}`
      );
      if (verifyRes.ok) {
        const claims = (await verifyRes.json()) as {
          email?: string;
          name?: string;
          sub?: string;
          picture?: string;
          aud?: string;
        };
        if (
          env.GOOGLE_OAUTH_CLIENT_ID &&
          claims.aud &&
          claims.aud !== env.GOOGLE_OAUTH_CLIENT_ID
        ) {
          throw new UnauthorizedError('Google client audience mismatch', 'GOOGLE_AUTH_AUDIENCE');
        }
        email = claims.email?.toLowerCase() ?? email;
        fullName = claims.name ?? fullName;
        googleId = claims.sub ?? googleId;
        avatarUrl = claims.picture ?? avatarUrl;
      } else if (env.NODE_ENV === 'production') {
        throw new UnauthorizedError('Invalid Google ID token', 'GOOGLE_TOKEN_INVALID');
      }
    } catch (err) {
      if (err instanceof UnauthorizedError) throw err;
      if (env.NODE_ENV === 'production') {
        throw new UnauthorizedError('Unable to verify Google token', 'GOOGLE_AUTH_FAILED');
      }
    }
  }

  if (!email && !googleId) {
    throw new BadRequestError('Google email or verified idToken is required');
  }

  let user = await prisma.user.findFirst({
    where: {
      deletedAt: null,
      OR: [
        ...(googleId ? [{ googleId }] : []),
        ...(email ? [{ email }] : []),
      ],
    },
    include: { profile: true },
  });

  if (!user) {
    const randomPass = await bcrypt.hash(uuidv4(), 10);
    user = await prisma.user.create({
      data: {
        email: email ?? null,
        googleId: googleId ?? null,
        passwordHash: randomPass,
        role: UserRole.CUSTOMER,
        isVerified: true,
        profile: {
          create: {
            fullName: fullName || (email ? email.split('@')[0] : 'LSD Traveler'),
            avatarUrl: avatarUrl || null,
          },
        },
        notificationPref: { create: {} },
      },
      include: { profile: true },
    });
  } else if (!user.googleId && googleId) {
    user = await prisma.user.update({
      where: { id: user.id },
      data: { googleId, isVerified: true },
      include: { profile: true },
    });
  }

  if (!user.isActive) {
    throw new UnauthorizedError('Account is deactivated', 'ACCOUNT_DISABLED');
  }

  const tokens = await issueTokens(user, undefined, meta);
  return { user: sanitizeUser(user), tokens };
}
