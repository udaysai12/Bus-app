import request from 'supertest';
import { createApp } from '../src/app';
import { prisma } from '../src/config/prisma';
import { releaseExpiredReservations } from '../src/workers/reservationExpiry.worker';

describe('End-to-End Booking & Seat Concurrency Integration Tests', () => {
  const app = createApp();
  let dbReady = false;
  let user1Token = '';
  let user2Token = '';
  let scheduleId = '';
  let seatIds: string[] = [];
  let boardingPointId = '';
  let droppingPointId = '';

  beforeAll(async () => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      dbReady = true;
    } catch {
      dbReady = false;
      return;
    }

    const u1Res = await request(app)
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Concurrency Tester One',
        email: `u1_${Date.now()}@lsdtest.com`,
        password: 'Password@123',
      });
    user1Token = u1Res.body.data.tokens.accessToken;

    const u2Res = await request(app)
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Concurrency Tester Two',
        email: `u2_${Date.now()}@lsdtest.com`,
        password: 'Password@123',
      });
    user2Token = u2Res.body.data.tokens.accessToken;

    const searchRes = await request(app).get('/api/v1/buses/search?origin=Hyderabad&destination=Bengaluru');
    const first = searchRes.body.data[0];
    scheduleId = first.id;
    boardingPointId = first.route.boardingPoints[0].id;
    droppingPointId = first.route.droppingPoints[0].id;

    const seatRes = await request(app).get(`/api/v1/schedules/${scheduleId}/seats`);
    const available = seatRes.body.data.seats.filter(
      (s: { availability: string }) => s.availability === 'AVAILABLE'
    );
    seatIds = available.slice(0, 3).map((s: { id: string }) => s.id);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('rotates JWT refresh tokens and revokes family on token reuse', async () => {
    if (!dbReady) return;
    const reg = await request(app)
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Refresh Tester',
        email: `refresh_${Date.now()}@lsdtest.com`,
        password: 'Password@123',
      });
    expect(reg.status).toBe(201);
    const firstRefresh = reg.body.data.tokens.refreshToken as string;
    expect(firstRefresh.split('.')).toHaveLength(3);

    const refreshed = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: firstRefresh });
    expect(refreshed.status).toBe(200);
    expect(refreshed.body.data.tokens.accessToken).toBeTruthy();
    expect(refreshed.body.data.tokens.refreshToken).not.toBe(firstRefresh);

    const reuseAttempt = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: firstRefresh });
    expect(reuseAttempt.status).toBe(401);
  });

  it('prevents two different customers from reserving the same seat simultaneously', async () => {
    if (!dbReady) return;
    const targetSeat = seatIds[0];

    const [res1, res2] = await Promise.all([
      request(app)
        .post(`/api/v1/schedules/${scheduleId}/reservations`)
        .set('Authorization', `Bearer ${user1Token}`)
        .send({ seatIds: [targetSeat] }),
      request(app)
        .post(`/api/v1/schedules/${scheduleId}/reservations`)
        .set('Authorization', `Bearer ${user2Token}`)
        .send({ seatIds: [targetSeat] }),
    ]);

    const statuses = [res1.status, res2.status].sort();
    expect(statuses).toEqual([201, 409]);

    const winnerToken = res1.status === 201 ? user1Token : user2Token;
    const reservationId =
      res1.status === 201 ? res1.body.data.reservationId : res2.body.data.reservationId;

    await request(app)
      .delete(`/api/v1/reservations/${reservationId}`)
      .set('Authorization', `Bearer ${winnerToken}`);
  });

  it('releases locked seat when payment fails and completes full booking + cancellation on success', async () => {
    if (!dbReady) return;
    const seatForFail = seatIds[1];

    const resLockFail = await request(app)
      .post(`/api/v1/schedules/${scheduleId}/reservations`)
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ seatIds: [seatForFail] });
    expect(resLockFail.status).toBe(201);

    const bkFail = await request(app)
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({
        reservationId: resLockFail.body.data.reservationId,
        boardingPointId,
        droppingPointId,
        contactPhone: '+919876543210',
        contactEmail: 'failtest@lsd.com',
        passengers: [
          { seatId: seatForFail, fullName: 'Fail Case', age: 25, gender: 'MALE', passengerType: 'ADULT' },
        ],
      });
    expect(bkFail.status).toBe(201);

    const payCreateFail = await request(app)
      .post('/api/v1/payments/create')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ bookingId: bkFail.body.data.id, provider: 'MOCK' });
    expect(payCreateFail.status).toBe(201);

    const payVerifyFail = await request(app)
      .post('/api/v1/payments/verify')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ paymentId: payCreateFail.body.data.payment.id, outcome: 'FAILED' });
    expect(payVerifyFail.status).toBe(200);
    expect(payVerifyFail.body.data.bookingStatus).toBe('FAILED');

    // Now seat should be available again for user2
    const relock = await request(app)
      .post(`/api/v1/schedules/${scheduleId}/reservations`)
      .set('Authorization', `Bearer ${user2Token}`)
      .send({ seatIds: [seatForFail] });
    expect(relock.status).toBe(201);

    // Confirm booking + payment + cancel
    const bkOk = await request(app)
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${user2Token}`)
      .send({
        reservationId: relock.body.data.reservationId,
        boardingPointId,
        droppingPointId,
        contactPhone: '+919876543211',
        contactEmail: 'oktest@lsd.com',
        couponCode: 'LSDWELCOME',
        passengers: [
          { seatId: seatForFail, fullName: 'Success Rider', age: 30, gender: 'FEMALE', passengerType: 'ADULT' },
        ],
      });
    expect(bkOk.status).toBe(201);
    expect(bkOk.body.data.pnr).toMatch(/^LSD/);

    const payOkCreate = await request(app)
      .post('/api/v1/payments/create')
      .set('Authorization', `Bearer ${user2Token}`)
      .send({ bookingId: bkOk.body.data.id, provider: 'MOCK' });
    const payOkVerify = await request(app)
      .post('/api/v1/payments/verify')
      .set('Authorization', `Bearer ${user2Token}`)
      .send({ paymentId: payOkCreate.body.data.payment.id, outcome: 'SUCCESS' });
    expect(payOkVerify.body.data.bookingStatus).toBe('CONFIRMED');

    const cancelRes = await request(app)
      .post(`/api/v1/bookings/${bkOk.body.data.id}/cancel`)
      .set('Authorization', `Bearer ${user2Token}`)
      .send({ reason: 'Unit test cleanup cancellation' });
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.data.bookingStatus).toBe('CANCELLED');
    expect(cancelRes.body.data.refund.refundRef).toMatch(/^RF-/);

    await releaseExpiredReservations();
  });
});
