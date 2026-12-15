import jwt from 'jsonwebtoken';
import { env } from '../../config/env';
import { prisma } from '../../config/prisma';

const FCM_SCOPE = 'https://www.googleapis.com/auth/firebase.messaging';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';

let cachedAccessToken: { token: string; expiresAtMs: number } | null = null;

export interface FcmPushInput {
  userId?: string;
  fcmToken: string;
  title: string;
  body: string;
  data?: Record<string, string>;
  vibrate?: boolean;
  channelId?: string;
}

export interface FcmPushResult {
  sent: boolean;
  messageId?: string;
  reason?: string;
  error?: string;
}

export function normalizePrivateKey(raw: string): string {
  return raw.replace(/\\n/g, '\n').trim();
}

export function isFcmConfigured(): boolean {
  return (
    env.FCM_ENABLED &&
    env.FCM_PROJECT_ID.trim().length > 0 &&
    env.FCM_CLIENT_EMAIL.trim().length > 0 &&
    normalizePrivateKey(env.FCM_PRIVATE_KEY).includes('PRIVATE KEY')
  );
}

export function buildGoogleServiceAccountJwt(nowSeconds = Math.floor(Date.now() / 1000)): string {
  const privateKey = normalizePrivateKey(env.FCM_PRIVATE_KEY);
  return jwt.sign(
    {
      iss: env.FCM_CLIENT_EMAIL.trim(),
      sub: env.FCM_CLIENT_EMAIL.trim(),
      aud: GOOGLE_TOKEN_URL,
      scope: FCM_SCOPE,
      iat: nowSeconds,
      exp: nowSeconds + 3600,
    },
    privateKey,
    { algorithm: 'RS256' }
  );
}

async function getGoogleAccessToken(): Promise<string> {
  const now = Date.now();
  if (cachedAccessToken && cachedAccessToken.expiresAtMs - 60_000 > now) {
    return cachedAccessToken.token;
  }

  const assertion = buildGoogleServiceAccountJwt(Math.floor(now / 1000));
  const response = await fetch(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }).toString(),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`OAuth token exchange failed (${response.status}): ${errText}`);
  }

  const data = (await response.json()) as { access_token?: string; expires_in?: number };
  if (!data.access_token) {
    throw new Error('OAuth response missing access_token');
  }
  const ttlMs = ((data.expires_in ?? 3600) * 1000);
  cachedAccessToken = { token: data.access_token, expiresAtMs: now + ttlMs };
  return data.access_token;
}

export async function sendFcmPush(input: FcmPushInput): Promise<FcmPushResult> {
  const token = input.fcmToken.trim();
  if (!token) {
    return { sent: false, reason: 'MISSING_TOKEN' };
  }
  if (!isFcmConfigured()) {
    return { sent: false, reason: 'FCM_NOT_CONFIGURED' };
  }

  try {
    const accessToken = await getGoogleAccessToken();
    const projectId = env.FCM_PROJECT_ID.trim();
    const endpoint = `https://fcm.googleapis.com/v1/projects/${projectId}/messages:send`;
    const vibrate = input.vibrate !== false;
    const channelId = input.channelId ?? 'lsd_destination_alerts';

    const payload = {
      message: {
        token,
        notification: {
          title: input.title,
          body: input.body,
        },
        data: {
          ...(input.data ?? {}),
          vibrate: vibrate ? 'true' : 'false',
        },
        android: {
          priority: 'HIGH',
          notification: {
            channel_id: channelId,
            notification_priority: 'PRIORITY_MAX',
            default_sound: true,
            default_vibrate_timings: false,
            vibrate_timings: vibrate
              ? ['0s', '0.65s', '0.2s', '0.65s', '0.2s', '0.9s']
              : ['0s'],
          },
        },
        apns: {
          headers: {
            'apns-priority': '10',
          },
          payload: {
            aps: {
              sound: 'default',
              'interruption-level': 'time-sensitive',
            },
          },
        },
      },
    };

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const errorBody = await res.text();
      if (
        input.userId &&
        (errorBody.includes('UNREGISTERED') || errorBody.includes('NOT_FOUND'))
      ) {
        await prisma.user.updateMany({
          where: { id: input.userId, fcmToken: token },
          data: { fcmToken: null },
        });
      }
      return { sent: false, reason: `HTTP_${res.status}`, error: errorBody };
    }

    const okBody = (await res.json()) as { name?: string };
    return { sent: true, messageId: okBody.name };
  } catch (err) {
    return {
      sent: false,
      reason: 'SEND_FAILED',
      error: err instanceof Error ? err.message : 'Unknown FCM error',
    };
  }
}

export async function sendPushToUser(input: {
  userId: string;
  title: string;
  body: string;
  data?: Record<string, string>;
  vibrate?: boolean;
  preferenceKey?: 'bookingUpdates' | 'journeyReminders' | 'promotionalOffers';
}): Promise<FcmPushResult> {
  const user = await prisma.user.findUnique({
    where: { id: input.userId },
    select: { fcmToken: true, notificationPref: true },
  });
  if (!user?.fcmToken) {
    return { sent: false, reason: 'NO_FCM_TOKEN' };
  }
  if (user.notificationPref?.pushEnabled === false) {
    return { sent: false, reason: 'PUSH_DISABLED' };
  }
  if (input.preferenceKey && user.notificationPref?.[input.preferenceKey] === false) {
    return { sent: false, reason: 'PREFERENCE_DISABLED' };
  }

  return sendFcmPush({
    userId: input.userId,
    fcmToken: user.fcmToken,
    title: input.title,
    body: input.body,
    data: input.data,
    vibrate: input.vibrate ?? true,
  });
}
