'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  RefreshCw,
  Tag,
  Ticket,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { apiClient } from '@/lib/apiClient';
import { BusLoadingState, ErrorStateCard } from '@/components/ui/AppStateViews';
import { PageHeader } from '@/components/ui/PageHeader';
import {
  BookingFilter,
  BookingsSection,
} from '@/components/operations/BookingsSection';
import { OffersSection } from '@/components/operations/OffersSection';
import { UsersSection } from '@/components/operations/UsersSection';
import { ReportsSection } from '@/components/operations/ReportsSection';

type OperationsTab = 'bookings' | 'offers' | 'users' | 'reports';

function parseTab(raw: string | null): OperationsTab {
  if (raw === 'offers' || raw === 'users' || raw === 'reports') {
    return raw;
  }
  return 'bookings';
}

function OperationsContent() {
  const searchParams = useSearchParams();
  const activeTab = parseTab(searchParams.get('tab'));

  const [pnrQuery, setPnrQuery] = useState('');
  const [userQuery, setUserQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<BookingFilter>('ALL');

  const [bookings, setBookings] = useState<Array<Record<string, unknown>>>([]);
  const [coupons, setCoupons] = useState<Array<Record<string, unknown>>>([]);
  const [users, setUsers] = useState<Array<Record<string, unknown>>>([]);
  const [reports, setReports] = useState<Record<string, unknown> | null>(null);

  const [notifyTitle, setNotifyTitle] = useState('');
  const [notifyBody, setNotifyBody] = useState('');
  const [couponCode, setCouponCode] = useState('');
  const [couponTitle, setCouponTitle] = useState('');
  const [couponDiscount, setCouponDiscount] = useState('150');
  const [couponMinAmount, setCouponMinAmount] = useState('500');

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [deletingCouponId, setDeletingCouponId] = useState<string | null>(null);
  const [creatingCoupon, setCreatingCoupon] = useState(false);
  const [sendingBroadcast, setSendingBroadcast] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(
    null
  );

  const load = useCallback(async (pnr = '') => {
    setLoading(true);
    setLoadError('');
    try {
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
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('lsd-admin-counts-refresh'));
      }
    } catch {
      setLoadError('Unable to load bookings and reports. Ensure backend is running.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const cancelBooking = async (bookingId: string) => {
    setNotice(null);
    setCancellingId(bookingId);
    try {
      await apiClient.post(`/bookings/${bookingId}/cancel`, {
        reason: 'Admin cancellation',
      });
      setNotice({ tone: 'success', text: 'Booking cancelled and refund initiated.' });
      await load(pnrQuery);
    } catch {
      setNotice({ tone: 'error', text: 'Failed to cancel booking.' });
    } finally {
      setCancellingId(null);
    }
  };

  const broadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setSendingBroadcast(true);
    try {
      await apiClient.post('/admin/notifications/broadcast', {
        title: notifyTitle.trim(),
        body: notifyBody.trim(),
        type: 'PROMO',
      });
      setNotifyTitle('');
      setNotifyBody('');
      setNotice({
        tone: 'success',
        text: 'Broadcast notification sent to all active users.',
      });
    } catch {
      setNotice({ tone: 'error', text: 'Unable to send broadcast notification.' });
    } finally {
      setSendingBroadcast(false);
    }
  };

  const createCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setCreatingCoupon(true);
    try {
      const now = new Date();
      const nextMonth = new Date(now.getTime() + 30 * 86400000);
      await apiClient.post('/admin/coupons', {
        code: couponCode.trim().toUpperCase(),
        title: couponTitle.trim(),
        description: couponTitle.trim(),
        discountType: 'FLAT',
        discountValue: Number(couponDiscount) || 150,
        minBookingAmount: Number(couponMinAmount) || 500,
        validFrom: now.toISOString(),
        validUntil: nextMonth.toISOString(),
      });
      setCouponCode('');
      setCouponTitle('');
      setNotice({ tone: 'success', text: 'Coupon published successfully.' });
      await load(pnrQuery);
    } catch {
      setNotice({ tone: 'error', text: 'Unable to publish coupon.' });
    } finally {
      setCreatingCoupon(false);
    }
  };

  const deleteCoupon = async (couponId: string) => {
    setNotice(null);
    setDeletingCouponId(couponId);
    try {
      await apiClient.delete(`/admin/coupons/${couponId}`);
      setNotice({ tone: 'success', text: 'Coupon deleted successfully.' });
      await load(pnrQuery);
    } catch {
      setNotice({ tone: 'error', text: 'Unable to delete coupon.' });
    } finally {
      setDeletingCouponId(null);
    }
  };

  if (loading && bookings.length === 0 && !reports) {
    return <BusLoadingState message="Loading bookings, offers, users & reports..." />;
  }

  if (loadError && bookings.length === 0 && !reports) {
    return (
      <div className="p-5 md:p-7">
        <ErrorStateCard message={loadError} onRetry={() => load(pnrQuery)} />
      </div>
    );
  }

  const opPerf =
    (reports?.operatorPerformance as Array<Record<string, unknown>>) || [];
  const bookingsByStatus =
    (reports?.bookingsByStatus as Array<{
      status: string;
      _count?: { id?: number };
      _sum?: { totalAmount?: number };
    }>) || [];

  const sectionMeta: Record<
    OperationsTab,
    { badge: string; title: string; subtitle: string; count: number; icon: LucideIcon }
  > = {
    bookings: {
      badge: 'RESERVATIONS',
      title: 'Bookings Management',
      subtitle: 'Search PNRs, filter reservation status, and process cancellations or refunds.',
      count: bookings.length,
      icon: Ticket,
    },
    offers: {
      badge: 'PROMOTIONS',
      title: 'Offers & Promo Coupons',
      subtitle: 'Create discount coupons and monitor active campaign redemptions.',
      count: coupons.length,
      icon: Tag,
    },
    users: {
      badge: 'CUSTOMERS & ALERTS',
      title: 'Users & Broadcasts',
      subtitle: 'Inspect registered travelers and send live push announcements.',
      count: users.length,
      icon: Users,
    },
    reports: {
      badge: 'ANALYTICS',
      title: 'Operator & Revenue Reports',
      subtitle: 'Track booking status breakdown and confirmed revenue per bus operator.',
      count: opPerf.length,
      icon: BarChart3,
    },
  };

  const activeMeta = sectionMeta[activeTab];
  const ActiveIcon = activeMeta.icon;

  return (
    <div>
      <PageHeader
        badge={
          <>
            <ActiveIcon size={12} className="text-[#C62835]" />
            <span>
              {activeMeta.badge} · {activeMeta.count}
            </span>
          </>
        }
        title={activeMeta.title}
        subtitle={activeMeta.subtitle}
        actions={
          <button
            type="button"
            onClick={() => load(pnrQuery)}
            disabled={loading}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border-0 bg-[#24272B] px-4 py-2 text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            <span>{loading ? 'Refreshing...' : 'Refresh'}</span>
          </button>
        }
      />

      <div className="space-y-5 p-5 md:p-7">
        {notice && (
          <div
            className={`flex items-center gap-2 rounded-2xl border px-4 py-3 text-sm font-semibold ${
              notice.tone === 'success'
                ? 'border-[#23865B]/25 bg-[#23865B]/10 text-[#23865B]'
                : 'border-[#D84040]/25 bg-[#D84040]/10 text-[#D84040]'
            }`}
          >
            {notice.tone === 'success' ? (
              <CheckCircle2 size={17} />
            ) : (
              <AlertCircle size={17} />
            )}
            <span>{notice.text}</span>
          </div>
        )}

        {activeTab === 'bookings' && (
          <BookingsSection
            bookings={bookings}
            statusFilter={statusFilter}
            pnrQuery={pnrQuery}
            cancellingId={cancellingId}
            onFilterChange={setStatusFilter}
            onPnrQueryChange={setPnrQuery}
            onSearch={() => load(pnrQuery)}
            onCancelBooking={cancelBooking}
          />
        )}

        {activeTab === 'offers' && (
          <OffersSection
            coupons={coupons}
            couponCode={couponCode}
            couponTitle={couponTitle}
            couponDiscount={couponDiscount}
            couponMinAmount={couponMinAmount}
            creating={creatingCoupon}
            deletingCouponId={deletingCouponId}
            onCodeChange={setCouponCode}
            onTitleChange={setCouponTitle}
            onDiscountChange={setCouponDiscount}
            onMinAmountChange={setCouponMinAmount}
            onSubmit={createCoupon}
            onDeleteCoupon={deleteCoupon}
          />
        )}

        {activeTab === 'users' && (
          <UsersSection
            users={users}
            userQuery={userQuery}
            notifyTitle={notifyTitle}
            notifyBody={notifyBody}
            sending={sendingBroadcast}
            onUserQueryChange={setUserQuery}
            onNotifyTitleChange={setNotifyTitle}
            onNotifyBodyChange={setNotifyBody}
            onSendBroadcast={broadcast}
          />
        )}

        {activeTab === 'reports' && (
          <ReportsSection
            bookingsByStatus={bookingsByStatus}
            operatorPerformance={opPerf}
          />
        )}
      </div>
    </div>
  );
}

export default function OperationsPage() {
  return (
    <Suspense fallback={<BusLoadingState message="Loading operations console..." />}>
      <OperationsContent />
    </Suspense>
  );
}
