import { Server as HttpServer } from 'http';
import { Server, Socket } from 'socket.io';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { AuthPayload } from '../middlewares/auth';

let io: Server | null = null;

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
      }
    });

    socket.on('schedule:leave', (scheduleId: string) => {
      if (typeof scheduleId === 'string' && scheduleId.length > 0) {
        socket.leave(`schedule:${scheduleId}`);
      }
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
  if (!io || seatIds.length === 0) return;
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
