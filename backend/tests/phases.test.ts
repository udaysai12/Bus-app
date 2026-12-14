import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { SeatType, UserRole } from '@prisma/client';
import { createApp } from '../src/app';
import { env } from '../src/config/env';
import { getScopedOperatorId } from '../src/middlewares/auth';
import { verifyWebhookSignature } from '../src/modules/payments/payments.service';
import { computeDynamicSeatFare } from '../src/modules/pricing/pricing.service';
import {
  isPastBookingCutoff,
  normalizeSegmentRange,
  segmentsOverlap,
} from '../src/utils/segmentOverlap';

describe('Phases 1-5 Platform Engine Tests', () => {
  const app = createApp();

  it('Phase 1: resolves tenant operator scope and enforces role access on new routes', async () => {
    expect(getScopedOperatorId({ sub: 'sa', role: UserRole.SUPER_ADMIN, operatorId: 'op-1' })).toBeNull();
    expect(getScopedOperatorId({ sub: 'oa', role: UserRole.OPERATOR_ADMIN, operatorId: 'op-1' })).toBe('op-1');

    const custToken = jwt.sign(
      { sub: 'cust-1', role: UserRole.CUSTOMER },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '10m' }
    );
    const drvRes = await request(app)
      .get('/api/v1/driver/trips')
      .set('Authorization', `Bearer ${custToken}`);
    expect(drvRes.status).toBe(403);

    const cntRes = await request(app)
      .get('/api/v1/counter/shift-summary')
      .set('Authorization', `Bearer ${custToken}`);
    expect(cntRes.status).toBe(403);
  });

  it('Phase 1: verifies webhook signatures securely when configured', () => {
    const body = JSON.stringify({ event: 'payment.captured', orderId: 'ord_123' });
    const prevSecret = env.RAZORPAY_WEBHOOK_SECRET;
    (env as { RAZORPAY_WEBHOOK_SECRET: string }).RAZORPAY_WEBHOOK_SECRET = 'whsec_test_123456';
    try {
      const validSig = crypto
        .createHmac('sha256', 'whsec_test_123456')
        .update(body)
        .digest('hex');
      expect(verifyWebhookSignature(body, validSig)).toBe(true);
      expect(verifyWebhookSignature(body, 'tampered_sig')).toBe(false);
      expect(verifyWebhookSignature(body, undefined)).toBe(false);
    } finally {
      (env as { RAZORPAY_WEBHOOK_SECRET: string }).RAZORPAY_WEBHOOK_SECRET = prevSecret;
    }
  });

  it('Phase 2: detects overlapping vs disjoint route segments and booking cutoffs', () => {
    expect(segmentsOverlap(1, 2, 2, 4)).toBe(false);
    expect(segmentsOverlap(1, 3, 2, 4)).toBe(true);
    expect(segmentsOverlap(1, 999, 3, 4)).toBe(true);
    expect(normalizeSegmentRange(2, 1)).toEqual({ fromStopOrder: 2, toStopOrder: 999 });

    const now = new Date('2026-12-14T10:00:00.000Z');
    const tenMinOut = new Date('2026-12-14T10:10:00.000Z');
    const sixtyMinOut = new Date('2026-12-14T11:00:00.000Z');
    expect(isPastBookingCutoff(tenMinOut, 15, now)).toBe(true);
    expect(isPastBookingCutoff(sixtyMinOut, 15, now)).toBe(false);
  });

  it('Phase 3: computes dynamic pricing rules, festival surge, and guardrail cap', () => {
    const dep = new Date('2026-12-20T22:00:00.000Z');
    const result = computeDynamicSeatFare({
      scheduleBaseFare: 1000,
      seatMultiplier: 1.1,
      seatType: SeatType.SLEEPER,
      occupancyPct: 75,
      departureTime: dep,
      operatorId: 'op-1',
      routeId: 'rt-1',
      fareRules: [
        {
          name: 'High Occupancy Surge',
          operatorId: 'op-1',
          routeId: null,
          seatType: SeatType.SLEEPER,
          minOccupancyPct: 70,
          maxOccupancyPct: null,
          daysBeforeDepartureMin: null,
          daysBeforeDepartureMax: null,
          multiplier: 1.2,
          flatDelta: 0,
          minFareGuardrail: 800,
          maxFareGuardrail: 1450,
          priority: 1,
        },
      ],
      festivals: [
        {
          name: 'Holiday Peak',
          startDate: new Date('2026-12-19T00:00:00.000Z'),
          endDate: new Date('2026-12-22T00:00:00.000Z'),
          multiplier: 1.25,
        },
      ],
      now: new Date('2026-12-14T10:00:00.000Z'),
    });

    expect(result.baseSeatFare).toBe(1100);
    // 1100 * 1.2 = 1320, * 1.25 = 1650 -> clamped by operator max cap 1450
    expect(result.finalFare).toBe(1450);
    expect(result.adjustments.some((a) => a.type === 'GUARDRAIL')).toBe(true);
  });
});
