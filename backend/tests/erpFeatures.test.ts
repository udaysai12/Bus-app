import jwt from 'jsonwebtoken';
import request from 'supertest';
import { UserRole } from '@prisma/client';
import { createApp } from '../src/app';
import { env } from '../src/config/env';
import { maskPhoneNumber } from '../src/modules/notifications/messaging.service';

describe('Phase 14 ERP, Masked Telephony, Pricing & Auth Guard Tests', () => {
  const app = createApp();
  const customerToken = jwt.sign(
    { sub: 'cust-test-1', role: UserRole.CUSTOMER },
    env.JWT_ACCESS_SECRET,
    { expiresIn: '10m' }
  );

  it('maskPhoneNumber redacts middle digits while preserving prefix and last 4 digits', () => {
    expect(maskPhoneNumber('+919876543210')).toBe('+91••••3210');
    expect(maskPhoneNumber('9876543210')).toBe('987••••3210');
    expect(maskPhoneNumber(null)).toBe('Dispatch Helpline');
    expect(maskPhoneNumber('123')).toBe('****');
  });

  it('rejects empty Google login payloads with 400 validation error', async () => {
    const res = await request(app).post('/api/v1/auth/google').send({});
    expect(res.status).toBe(400);
  });

  it('requires authentication for booking crew, masked calls, and resend ticket endpoints', async () => {
    const fakeId = '11111111-1111-4111-8111-111111111111';
    expect((await request(app).get(`/api/v1/bookings/${fakeId}/crew`)).status).toBe(401);
    expect(
      (
        await request(app)
          .post(`/api/v1/bookings/${fakeId}/masked-call`)
          .send({ targetRole: 'CONDUCTOR' })
      ).status
    ).toBe(401);
    expect(
      (
        await request(app)
          .post(`/api/v1/bookings/${fakeId}/resend-ticket`)
          .send({ channels: ['SMS'] })
      ).status
    ).toBe(401);
  });

  it('blocks CUSTOMER role and unauthenticated callers from admin ERP, analytics, and audit routes', async () => {
    const adminGets = [
      '/api/v1/admin/coupons/analytics',
      '/api/v1/admin/fare-audits',
      '/api/v1/admin/expenses',
      '/api/v1/admin/maintenance',
      '/api/v1/admin/attendance',
      '/api/v1/admin/revenue-leakage',
      '/api/v1/admin/reliability-scores',
      '/api/v1/admin/demand-forecast',
    ];

    for (const path of adminGets) {
      const unauth = await request(app).get(path);
      expect(unauth.status).toBe(401);

      const asCustomer = await request(app)
        .get(path)
        .set('Authorization', `Bearer ${customerToken}`);
      expect(asCustomer.status).toBe(403);
    }

    const schId = '11111111-1111-4111-8111-111111111111';
    const overrideCustomer = await request(app)
      .post(`/api/v1/admin/schedules/${schId}/fare-override`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ seatId: schId, newPrice: 999, reason: 'Unauthorized test' });
    expect(overrideCustomer.status).toBe(403);
  });
});
