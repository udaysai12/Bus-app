import { Server as HttpServer } from 'http';
import { Server, Socket } from 'socket.io';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { AuthPayload } from '../middlewares/auth';

interface SoftHoldEntry {
  userId: string;
  socketId: string;
  expiresAt: number;
}

interface PreviewActionEntry {
  action: 'lock' | 'release';
  at: number;
}

const SOFT_HOLD_TTL_MS = 15_000;
const PREVIEW_HISTORY_TTL_MS = 30_000;
let io: Server | null = null;
const liveSoftHolds = new Map<string, Map<string, SoftHoldEntry>>();
const recentPreviewActions = new Map<string, PreviewActionEntry>();

function previewActionKey(scheduleId: string, userId: string, seatId: string): string {
  return `${scheduleId}:${userId}:${seatId}`;
}

function recordPreviewAction(
  scheduleId: string,
  userId: string,
  seatId: string,
  action: 'lock' | 'release',
  at: number
): void {
  recentPreviewActions.set(previewActionKey(scheduleId, userId, seatId), { action, at });
  for (const [k, entry] of recentPreviewActions.entries()) {
    if (at - entry.at > PREVIEW_HISTORY_TTL_MS) {
      recentPreviewActions.delete(k);
    }
  }
}

export function getLatestPreviewAction(
  scheduleId: string,
  userId: string,
  seatId: string
): PreviewActionEntry | undefined {
  const key = previewActionKey(scheduleId, userId, seatId);
  const entry = recentPreviewActions.get(key);
  if (!entry) return undefined;
  if (Date.now() - entry.at > PREVIEW_HISTORY_TTL_MS) {
    recentPreviewActions.delete(key);
    return undefined;
  }
  return entry;
}

function pruneExpiredSoftHolds(scheduleId: string, now = Date.now()): Map<string, SoftHoldEntry> | undefined {
  const scheduleHolds = liveSoftHolds.get(scheduleId);
  if (!scheduleHolds) return undefined;
  for (const [seatId, entry] of scheduleHolds.entries()) {
    if (entry.expiresAt <= now) {
      scheduleHolds.delete(seatId);
    }
  }
  if (scheduleHolds.size === 0) {
    liveSoftHolds.delete(scheduleId);
    return undefined;
  }
  return scheduleHolds;
}

export function getActiveSoftHolds(scheduleId: string): Map<string, SoftHoldEntry> {
  const active = pruneExpiredSoftHolds(scheduleId);
  return active ? new Map(active) : new Map();
}

export function clearSoftHoldsForSeats(scheduleId: string, seatIds: string[]): void {
  const scheduleHolds = liveSoftHolds.get(scheduleId);
  if (!scheduleHolds) return;
  for (const seatId of seatIds) {
    scheduleHolds.delete(seatId);
  }
  if (scheduleHolds.size === 0) {
    liveSoftHolds.delete(scheduleId);
  }
}

function clearSocketSoftHolds(socket: Socket, targetScheduleId?: string): void {
  const now = Date.now();
  const scheduleIds = targetScheduleId ? [targetScheduleId] : Array.from(liveSoftHolds.keys());
  for (const scheduleId of scheduleIds) {
    const scheduleHolds = pruneExpiredSoftHolds(scheduleId, now);
    if (!scheduleHolds) continue;

    const releasedSeatIds: string[] = [];
    let releasedByUserId: string | undefined;
    for (const [seatId, entry] of scheduleHolds.entries()) {
      if (entry.socketId === socket.id) {
        releasedSeatIds.push(seatId);
        releasedByUserId ??= entry.userId;
        scheduleHolds.delete(seatId);
      }
    }
    if (scheduleHolds.size === 0) {
      liveSoftHolds.delete(scheduleId);
    }
    if (releasedSeatIds.length > 0 && io) {
      socket.to(`schedule:${scheduleId}`).emit('seat:released', {
        scheduleId,
        seatIds: releasedSeatIds,
        reason: 'PREVIEW_DISCONNECTED',
        releasedByUserId,
        isPreview: true,
        timestamp: new Date(now).toISOString(),
      });
    }
  }
}

export function initSocket(server: HttpServer): Server {
  io = new Server(server, {
    cors: {
      origin: env.CORS_ORIGIN === '*' ? true : env.CORS_ORIGIN.split(','),
      methods: ['GET', 'POST'],
    },
  });

  io.use((socket: Socket, next) => {
    const token = socket.handshake.auth?.token as string | undefined;
    if (token) {
      try {
        const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as AuthPayload;
        socket.data.user = decoded;
      } catch {
        // Allow anonymous schedule room viewing even if token is expired
      }
    }
    next();
  });

  io.on('connection', (socket: Socket) => {
    const user = socket.data.user as AuthPayload | undefined;
    if (user?.sub) {
      socket.join(`user:${user.sub}`);
    }

    socket.on('schedule:join', (scheduleId: string) => {
      if (typeof scheduleId === 'string' && scheduleId.length > 0) {
        socket.join(`schedule:${scheduleId}`);
        const active = pruneExpiredSoftHolds(scheduleId);
        if (active && active.size > 0) {
          const byUser = new Map<string, { seatIds: string[]; expiresAt: number }>();
          for (const [seatId, entry] of active.entries()) {
            const bucket = byUser.get(entry.userId) ?? { seatIds: [], expiresAt: entry.expiresAt };
            bucket.seatIds.push(seatId);
            if (entry.expiresAt > bucket.expiresAt) bucket.expiresAt = entry.expiresAt;
            byUser.set(entry.userId, bucket);
          }
          for (const [lockedByUserId, info] of byUser.entries()) {
            socket.emit('seat:locked', {
              scheduleId,
              seatIds: info.seatIds,
              expiresAt: new Date(info.expiresAt).toISOString(),
              lockedByUserId,
              isPreview: true,
              timestamp: new Date().toISOString(),
            });
          }
        }
      }
    });

    socket.on('schedule:leave', (scheduleId: string) => {
      if (typeof scheduleId === 'string' && scheduleId.length > 0) {
        clearSocketSoftHolds(socket, scheduleId);
        socket.leave(`schedule:${scheduleId}`);
      }
    });

    socket.on('conductor:join', (scheduleId: string) => {
      const role = (socket.data.user as AuthPayload | undefined)?.role;
      if (
        typeof scheduleId === 'string' &&
        scheduleId.length > 0 &&
        (role === 'CONDUCTOR' || role === 'ADMIN' || role === 'SUPER_ADMIN')
      ) {
        socket.join(`schedule:${scheduleId}`);
        socket.join(`conductor:${scheduleId}`);
      }
    });

    socket.on('conductor:leave', (scheduleId: string) => {
      if (typeof scheduleId === 'string' && scheduleId.length > 0) {
        socket.leave(`conductor:${scheduleId}`);
      }
    });

    socket.on('chat:join', (bookingId: string) => {
      const userId = (socket.data.user as AuthPayload | undefined)?.sub;
      if (userId && typeof bookingId === 'string' && bookingId.length > 0) {
        socket.join(`trip-chat:${bookingId}`);
      }
    });

    socket.on('chat:leave', (bookingId: string) => {
      if (typeof bookingId === 'string' && bookingId.length > 0) {
        socket.leave(`trip-chat:${bookingId}`);
      }
    });

    socket.on(
      'seat:preview',
      (rawPayload: { scheduleId?: unknown; action?: unknown; seatIds?: unknown }) => {
        const userId = (socket.data.user as AuthPayload | undefined)?.sub;
        if (!userId || !rawPayload || typeof rawPayload !== 'object') return;
        const scheduleId = typeof rawPayload.scheduleId === 'string' ? rawPayload.scheduleId : '';
        const action = rawPayload.action;
        const seatIds = Array.isArray(rawPayload.seatIds)
          ? rawPayload.seatIds
              .filter((id): id is string => typeof id === 'string' && id.length > 0)
              .slice(0, 6)
          : [];
        if (!scheduleId || seatIds.length === 0) return;

        socket.join(`schedule:${scheduleId}`);
        const now = Date.now();
        const scheduleHolds = pruneExpiredSoftHolds(scheduleId, now) ?? new Map<string, SoftHoldEntry>();

        if (action === 'lock') {
          const expiresAt = now + SOFT_HOLD_TTL_MS;
          const grantedIds: string[] = [];
          const conflictByUser = new Map<string, { seatIds: string[]; expiresAt: number }>();

          for (const seatId of seatIds) {
            const existing = scheduleHolds.get(seatId);
            if (existing && existing.userId !== userId && existing.expiresAt > now) {
              const bucket = conflictByUser.get(existing.userId) ?? {
                seatIds: [],
                expiresAt: existing.expiresAt,
              };
              bucket.seatIds.push(seatId);
              conflictByUser.set(existing.userId, bucket);
              continue;
            }
            scheduleHolds.set(seatId, { userId, socketId: socket.id, expiresAt });
            recordPreviewAction(scheduleId, userId, seatId, 'lock', now);
            grantedIds.push(seatId);
          }
          if (scheduleHolds.size > 0) {
            liveSoftHolds.set(scheduleId, scheduleHolds);
          }

          if (grantedIds.length > 0) {
            socket.to(`schedule:${scheduleId}`).emit('seat:locked', {
              scheduleId,
              seatIds: grantedIds,
              expiresAt: new Date(expiresAt).toISOString(),
              lockedByUserId: userId,
              isPreview: true,
              timestamp: new Date(now).toISOString(),
            });
          }

          for (const [otherUserId, info] of conflictByUser.entries()) {
            socket.emit('seat:locked', {
              scheduleId,
              seatIds: info.seatIds,
              expiresAt: new Date(info.expiresAt).toISOString(),
              lockedByUserId: otherUserId,
              isPreview: true,
              timestamp: new Date(now).toISOString(),
            });
          }
        } else if (action === 'release') {
          const releasedIds: string[] = [];
          for (const seatId of seatIds) {
            const existing = scheduleHolds.get(seatId);
            recordPreviewAction(scheduleId, userId, seatId, 'release', now);
            if (existing && existing.userId === userId) {
              scheduleHolds.delete(seatId);
              releasedIds.push(seatId);
            } else if (!existing) {
              releasedIds.push(seatId);
            }
          }
          if (scheduleHolds.size === 0) {
            liveSoftHolds.delete(scheduleId);
          }
          if (releasedIds.length > 0) {
            socket.to(`schedule:${scheduleId}`).emit('seat:released', {
              scheduleId,
              seatIds: releasedIds,
              reason: 'USER_DESELECTED',
              releasedByUserId: userId,
              isPreview: true,
              timestamp: new Date(now).toISOString(),
            });
          }
        }
      }
    );

    socket.on('disconnect', () => {
      clearSocketSoftHolds(socket);
    });
  });

  return io;
}

export function getIo(): Server | null {
  return io;
}

export function emitSeatEvent(
  event: 'seat:locked' | 'seat:booked' | 'seat:released',
  scheduleId: string,
  seatIds: string[],
  meta?: Record<string, unknown>
): void {
  if (seatIds.length === 0) return;
  clearSoftHoldsForSeats(scheduleId, seatIds);
  if (!io) return;
  io.to(`schedule:${scheduleId}`).emit(event, {
    scheduleId,
    seatIds,
    timestamp: new Date().toISOString(),
    ...meta,
  });
}

export function emitUserNotification(userId: string, payload: Record<string, unknown>): void {
  if (!io) return;
  io.to(`user:${userId}`).emit('notification:new', payload);
}

export function emitBoardingUpdated(
  scheduleId: string,
  payload: Record<string, unknown>
): void {
  if (!io) return;
  const body = {
    scheduleId,
    timestamp: new Date().toISOString(),
    ...payload,
  };
  io.to(`conductor:${scheduleId}`).emit('boarding:updated', body);
  io.to(`schedule:${scheduleId}`).emit('boarding:updated', body);
}

export function emitTripChatMessage(
  bookingId: string,
  recipientUserIds: string[],
  messagePayload: Record<string, unknown>
): void {
  if (!io) return;
  io.to(`trip-chat:${bookingId}`).emit('chat:message', messagePayload);
  for (const uid of recipientUserIds) {
    if (uid) {
      io.to(`user:${uid}`).emit('chat:message', messagePayload);
    }
  }
}

export function emitTripLocation(
  scheduleId: string,
  payload: Record<string, unknown>
): void {
  if (!io) return;
  io.to(`schedule:${scheduleId}`).emit('trip:location', payload);
  io.to(`conductor:${scheduleId}`).emit('trip:location', payload);
}

export function emitScheduleStatus(scheduleId: string, status: string): void {
  if (!io) return;
  const payload = { scheduleId, status, timestamp: new Date().toISOString() };
  io.to(`schedule:${scheduleId}`).emit('trip:status', payload);
  io.to(`conductor:${scheduleId}`).emit('trip:status', payload);
}

export function emitTripIncident(
  scheduleId: string,
  incident: Record<string, unknown>
): void {
  if (!io) return;
  io.to(`schedule:${scheduleId}`).emit('trip:incident', incident);
  io.to(`conductor:${scheduleId}`).emit('trip:incident', incident);
}

export function emitDestinationAlert(
  userId: string,
  scheduleId: string,
  payload: Record<string, unknown>
): void {
  if (!io) return;
  if (userId) {
    io.to(`user:${userId}`).emit('trip:destination_alert', payload);
  }
  if (scheduleId) {
    io.to(`schedule:${scheduleId}`).emit('trip:destination_alert', payload);
  }
}
