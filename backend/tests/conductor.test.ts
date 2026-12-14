import jwt from 'jsonwebtoken';
import request from 'supertest';
import { UserRole } from '@prisma/client';
import type { NextFunction, Request, Response } from 'express';
import { createApp } from '../src/app';
import { env } from '../src/config/env';
import { requireConductor } from '../src/middlewares/auth';
import { ForbiddenError, UnauthorizedError } from '../src/utils/apiResponse';
import { signBookingQrToken, verifyBookingQrToken } from '../src/utils/qrToken';

describe('Conductor QR Token & Role Guard Tests', () => {
  const app = createApp();

  it('signs and verifies a valid booking QR token roundtrip', () => {
    const token = signBookingQrToken({
      bookingId: 'bk-123',
      pnr: 'LSD7788990',
      scheduleId: 'sch-456',
    });

    expect(token.startsWith('lsdqr.')).toBe(true);
    const decoded = verifyBookingQrToken(`  ${token}  `);
    expect(decoded).toEqual({
      bookingId: 'bk-123',
      pnr: 'LSD7788990',
      scheduleId: 'sch-456',
    });
  });

  it('rejects tampered, wrong-prefix, or malformed QR tokens', () => {
    const token = signBookingQrToken({
      bookingId: 'bk-123',
      pnr: 'LSD7788990',
      scheduleId: 'sch-456',
    });

    const parts = token.split('.');
    const tamperedSig = `${parts[0]}.${parts[1]}.${parts[2].slice(0, -1)}${parts[2].endsWith('a') ? 'b' : 'a'}`;
    expect(verifyBookingQrToken(tamperedSig)).toBeNull();

    const forgedPayload = Buffer.from(
      JSON.stringify({ bookingId: 'bk-999', pnr: 'HACKED', scheduleId: 'sch-456' }),
      'utf8'
    ).toString('base64url');
    expect(verifyBookingQrToken(`${parts[0]}.${forgedPayload}.${parts[2]}`)).toBeNull();
    expect(verifyBookingQrToken(`wrong.${parts[1]}.${parts[2]}`)).toBeNull();
    expect(verifyBookingQrToken('LSD7788990')).toBeNull();
  });

  it('requireConductor allows CONDUCTOR and blocks CUSTOMER / ADMIN / unauthenticated', () => {
    const nextUnauth = jest.fn() as jest.MockedFunction<NextFunction>;
    requireConductor({} as Request, {} as Response, nextUnauth);
    expect(nextUnauth.mock.calls[0][0]).toBeInstanceOf(UnauthorizedError);

    const nextCustomer = jest.fn() as jest.MockedFunction<NextFunction>;
    requireConductor(
      { user: { sub: 'u1', role: UserRole.CUSTOMER } } as Request,
      {} as Response,
      nextCustomer
    );
    expect(nextCustomer.mock.calls[0][0]).toBeInstanceOf(ForbiddenError);

    const nextAdmin = jest.fn() as jest.MockedFunction<NextFunction>;
    requireConductor(
      { user: { sub: 'u2', role: UserRole.ADMIN } } as Request,
      {} as Response,
      nextAdmin
    );
    expect(nextAdmin.mock.calls[0][0]).toBeInstanceOf(ForbiddenError);

    const nextConductor = jest.fn() as jest.MockedFunction<NextFunction>;
    requireConductor(
      { user: { sub: 'u3', role: UserRole.CONDUCTOR } } as Request,
      {} as Response,
      nextConductor
    );
    expect(nextConductor).toHaveBeenCalledWith();
  });

  it('rejects unauthenticated and non-conductor access on HTTP conductor/admin endpoints', async () => {
    const unauthRes = await request(app).get('/api/v1/conductor/trips');
    expect(unauthRes.status).toBe(401);

    const customerToken = jwt.sign(
      { sub: 'cust-1', role: UserRole.CUSTOMER },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '10m' }
    );
    const custConductorRes = await request(app)
      .get('/api/v1/conductor/trips')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(custConductorRes.status).toBe(403);

    const conductorToken = jwt.sign(
      { sub: 'cond-1', role: UserRole.CONDUCTOR },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '10m' }
    );
    const condAdminRes = await request(app)
      .get('/api/v1/admin/conductors')
      .set('Authorization', `Bearer ${conductorToken}`);
    expect(condAdminRes.status).toBe(403);
  });
});
