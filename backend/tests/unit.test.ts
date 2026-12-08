import request from 'supertest';
import { Prisma } from '@prisma/client';
import type { NextFunction, Request, Response } from 'express';
import { createApp } from '../src/app';
import { buildDatabaseUrl, isDatabaseConnectivityError } from '../src/config/prisma';
import { createRedisRateLimitStore, pingRedis, redisCache } from '../src/config/redis';
import { errorHandler } from '../src/middlewares/errorHandler';
import { calculateCancellationCharges } from '../src/modules/cancellations/cancellations.service';
import {
  generateBookingRef,
  generateCancellationRef,
  generateNumericOtp,
  generatePnr,
  sha256,
} from '../src/utils/generators';

describe('Backend Unit & App Foundation Tests', () => {
  const app = createApp();

  it('responds healthy on GET /health', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.service).toBe('lsd-travels-backend');
  });

  it('generates valid unique PNR, BookingRef, CancellationRef, and OTP', () => {
    const pnr = generatePnr();
    const ref = generateBookingRef();
    const canRef = generateCancellationRef();
    const otp = generateNumericOtp(6);

    expect(pnr).toMatch(/^LSD[A-Z0-9]{7}$/);
    expect(ref.startsWith('BK-')).toBe(true);
    expect(canRef.startsWith('CN-')).toBe(true);
    expect(otp).toMatch(/^\d{6}$/);
    expect(sha256('123456')).toHaveLength(64);
  });

  it('calculates cancellation fee slabs accurately based on departure window', () => {
    const now = Date.now();
    const slab90 = calculateCancellationCharges(new Date(now + 30 * 3600 * 1000), 1000);
    expect(slab90.feePercentage).toBe(10);
    expect(slab90.cancellationFee).toBe(100);
    expect(slab90.refundAmount).toBe(900);

    const slab75 = calculateCancellationCharges(new Date(now + 15 * 3600 * 1000), 1000);
    expect(slab75.feePercentage).toBe(25);
    expect(slab75.refundAmount).toBe(750);

    const slab50 = calculateCancellationCharges(new Date(now + 6 * 3600 * 1000), 1000);
    expect(slab50.feePercentage).toBe(50);
    expect(slab50.refundAmount).toBe(500);

    const slab0 = calculateCancellationCharges(new Date(now + 2 * 3600 * 1000), 1000);
    expect(slab0.feePercentage).toBe(100);
    expect(slab0.refundAmount).toBe(0);
  });

  it('rejects unauthenticated access to protected endpoints', async () => {
    const res = await request(app).get('/api/v1/bookings');
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('validates registration payload with Zod', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      fullName: 'A',
      password: '123',
    });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });

  it('returns structured 404 JSON for unknown routes', async () => {
    const res = await request(app).get('/api/v1/nonexistent-endpoint');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.code).toBe('ROUTE_NOT_FOUND');
  });

  it('returns 400 INVALID_JSON for malformed JSON body', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"broken":');
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.code).toBe('INVALID_JSON');
  });

  it('appends conservative pooler parameters without overriding explicit ones', () => {
    const base = 'postgresql://user:pass@aws-1-ap-southeast-1.pooler.supabase.com:5432/postgres?sslmode=require';
    const normalized = new URL(buildDatabaseUrl(base));
    expect(normalized.searchParams.get('sslmode')).toBe('require');
    expect(normalized.searchParams.get('connection_limit')).toBe('5');
    expect(normalized.searchParams.get('pool_timeout')).toBe('20');
    expect(normalized.searchParams.get('connect_timeout')).toBe('15');

    const custom = new URL(buildDatabaseUrl(`${base}&connection_limit=8`));
    expect(custom.searchParams.get('connection_limit')).toBe('8');
  });

  it('detects P1001 as a database connectivity error and returns 503 DATABASE_UNAVAILABLE', () => {
    const err = new Prisma.PrismaClientKnownRequestError(
      "Can't reach database server at `aws-1-ap-southeast-1.pooler.supabase.com:5432`",
      { code: 'P1001', clientVersion: '6.19.3' }
    );
    expect(isDatabaseConnectivityError(err)).toBe(true);

    const uniqueErr = new Prisma.PrismaClientKnownRequestError('Unique failed', {
      code: 'P2002',
      clientVersion: '6.19.3',
    });
    expect(isDatabaseConnectivityError(uniqueErr)).toBe(false);

    let statusCode = 200;
    let body: unknown;
    const mockRes = {
      headersSent: false,
      status(code: number) {
        statusCode = code;
        return this;
      },
      json(payload: unknown) {
        body = payload;
        return this;
      },
    } as unknown as Response;

    errorHandler(
      err,
      { method: 'GET', originalUrl: '/api/v1/schedules/test/seats' } as Request,
      mockRes,
      (() => {}) as NextFunction
    );

    expect(statusCode).toBe(503);
    expect(body).toEqual({
      success: false,
      code: 'DATABASE_UNAVAILABLE',
      message: 'Database service is temporarily unavailable. Please try again shortly.',
    });
  });

  it('fails open on Redis helpers & rate-limit store fallback in test mode', async () => {
    expect(await pingRedis()).toBe('disabled');
    expect(await redisCache.getJson('missing:key')).toBeNull();
    await expect(redisCache.setJson('k', { a: 1 }, 60)).resolves.toBeUndefined();

    const store = createRedisRateLimitStore('test:rl:');
    store.init?.({ windowMs: 60_000 } as never);
    const first = await store.increment('127.0.0.1');
    const second = await store.increment('127.0.0.1');
    expect(first.totalHits).toBe(1);
    expect(second.totalHits).toBe(2);
    await store.resetKey('127.0.0.1');
    const afterReset = await store.increment('127.0.0.1');
    expect(afterReset.totalHits).toBe(1);
  });
});
