import React, { useEffect, useState } from 'react';
import { apiClient } from '../api/client';

export const OperationsPage: React.FC = () => {
  const [pnrQuery, setPnrQuery] = useState('');
  const [bookings, setBookings] = useState<Array<Record<string, unknown>>>([]);
  const [coupons, setCoupons] = useState<Array<Record<string, unknown>>>([]);
  const [users, setUsers] = useState<Array<Record<string, unknown>>>([]);
  const [reports, setReports] = useState<Record<string, unknown> | null>(null);
  const [notifyTitle, setNotifyTitle] = useState('');
  const [notifyBody, setNotifyBody] = useState('');
  const [couponCode, setCouponCode] = useState('');
  const [couponTitle, setCouponTitle] = useState('');

  const load = async (pnr = '') => {
    const [b, c, u, r] = await Promise.all([
      apiClient.get('/admin/bookings', { params: pnr ? { pnr } : undefined }),
      apiClient.get('/admin/coupons'),
      apiClient.get('/admin/users'),
      apiClient.get('/admin/reports'),
    ]);
    setBookings(b.data.data);
    setCoupons(c.data.data);
    setUsers(u.data.data);
    setReports(r.data.data);
  };

  useEffect(() => {
    load().catch(() => undefined);
  }, []);

  const cancelBooking = async (bookingId: string) => {
    await apiClient.post(`/bookings/${bookingId}/cancel`, { reason: 'Admin cancellation' });
    load(pnrQuery);
  };

  const broadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiClient.post('/admin/notifications/broadcast', {
      title: notifyTitle,
      body: notifyBody,
      type: 'PROMO',
    });
    setNotifyTitle('');
    setNotifyBody('');
    alert('Broadcast sent to all active users');
  };

  const createCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    const now = new Date();
    const nextMonth = new Date(now.getTime() + 30 * 86400000);
    await apiClient.post('/admin/coupons', {
      code: couponCode,
      title: couponTitle,
      description: couponTitle,
      discountType: 'FLAT',
      discountValue: 150,
      minBookingAmount: 500,
      validFrom: now.toISOString(),
      validUntil: nextMonth.toISOString(),
    });
    setCouponCode('');
    setCouponTitle('');
    load(pnrQuery);
  };

  const opPerf = (reports?.operatorPerformance as Array<Record<string, unknown>>) || [];

  return (
    <div>
      <h1 style={{ fontFamily: 'Manrope, sans-serif', marginTop: 0 }}>
        Bookings, Offers, Users & Reports
      </h1>

      <div className="card">
        <div style={{ display: 'flex', gap: 10, marginBottom: 14 }}>
          <input
            className="input"
            placeholder="Search by PNR (e.g. LSD...)"
            value={pnrQuery}
            onChange={(e) => setPnrQuery(e.target.value)}
          />
          <button className="btn-dark" onClick={() => load(pnrQuery)}>
            Search
          </button>
        </div>
        <table>
          <thead>
            <tr>
              <th>PNR</th>
              <th>Contact</th>
              <th>Amount</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {bookings.map((b) => (
              <tr key={String(b.id)}>
                <td style={{ fontWeight: 700, color: '#C62835' }}>{String(b.pnr)}</td>
                <td>{String(b.contactEmail)}</td>
                <td>₹{String(b.totalAmount)}</td>
                <td>{String(b.status)}</td>
                <td>
                  {b.status === 'CONFIRMED' && (
                    <button className="btn-primary" onClick={() => cancelBooking(String(b.id))}>
                      Cancel & Refund
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 16 }}>
        <form className="card" onSubmit={createCoupon}>
          <h3 style={{ marginTop: 0 }}>Create Coupon ({coupons.length} active)</h3>
          <input
            className="input"
            placeholder="Code (e.g. WEEKEND150)"
            value={couponCode}
            onChange={(e) => setCouponCode(e.target.value)}
            required
          />
          <input
            className="input"
            style={{ marginTop: 10 }}
            placeholder="Title"
            value={couponTitle}
            onChange={(e) => setCouponTitle(e.target.value)}
            required
          />
          <button className="btn-primary" style={{ marginTop: 12 }} type="submit">
            Publish Coupon
          </button>
        </form>

        <form className="card" onSubmit={broadcast}>
          <h3 style={{ marginTop: 0 }}>Broadcast Notification ({users.length} users)</h3>
          <input
            className="input"
            placeholder="Alert Title"
            value={notifyTitle}
            onChange={(e) => setNotifyTitle(e.target.value)}
            required
          />
          <input
            className="input"
            style={{ marginTop: 10 }}
            placeholder="Message body"
            value={notifyBody}
            onChange={(e) => setNotifyBody(e.target.value)}
            required
          />
          <button className="btn-dark" style={{ marginTop: 12 }} type="submit">
            Send Broadcast
          </button>
        </form>
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Operator Performance Report</h3>
        <table>
          <thead>
            <tr>
              <th>Operator</th>
              <th>Rating</th>
              <th>Fleet Size</th>
              <th>Confirmed Bookings</th>
              <th>Revenue</th>
            </tr>
          </thead>
          <tbody>
            {opPerf.map((op) => (
              <tr key={String(op.operatorId)}>
                <td>{String(op.operatorName)}</td>
                <td>{String(op.rating)}</td>
                <td>{String(op.totalBuses)}</td>
                <td>{String(op.bookingsCount)}</td>
                <td>₹{String(op.revenue)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
