'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  RefreshCw,
  Shield,
  Tag,
  Ticket,
  UserCheck,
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
import { CouponFormValues, OffersSection } from '@/components/operations/OffersSection';
import { UsersSection } from '@/components/operations/UsersSection';
import {
  ConductorFormValues,
  ConductorsSection,
} from '@/components/operations/ConductorsSection';
import {
  AdminPanelRole,
  RoleAccountFormValues,
  RolesSection,
} from '@/components/operations/RolesSection';
import { ReportsSection } from '@/components/operations/ReportsSection';

type OperationsTab = 'bookings' | 'offers' | 'users' | 'conductors' | 'roles' | 'reports';

function parseTab(raw: string | null): OperationsTab {
  if (
    raw === 'offers' ||
    raw === 'users' ||
    raw === 'conductors' ||
    raw === 'roles' ||
    raw === 'reports'
  ) {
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
  const [couponAnalytics, setCouponAnalytics] = useState<Array<Record<string, unknown>>>([]);
  const [users, setUsers] = useState<Array<Record<string, unknown>>>([]);
  const [conductors, setConductors] = useState<Array<Record<string, unknown>>>([]);
  const [roleAccounts, setRoleAccounts] = useState<Array<Record<string, unknown>>>([]);
  const [operators, setOperators] = useState<Array<Record<string, unknown>>>([]);
  const [routes, setRoutes] = useState<Array<Record<string, unknown>>>([]);
  const [reports, setReports] = useState<Record<string, unknown> | null>(null);

  const [notifyTitle, setNotifyTitle] = useState('');
  const [notifyBody, setNotifyBody] = useState('');
  const [couponForm, setCouponForm] = useState<CouponFormValues>(() => ({
    code: '',
    title: '',
    description: '',
    discountType: 'FLAT',
    discountValue: '150',
    maxDiscount: '',
    minBookingAmount: '500',
    usageLimit: '100',
    perUserLimit: '1',
    perDayLimit: '',
    maxTotalBudget: '',
    validFrom: '',
    validUntil: '',
    firstBookingOnly: false,
    isStackable: false,
    operatorId: '',
    routeId: '',
    channel: '',
    seatType: '',
  }));
  const [updatingCouponId, setUpdatingCouponId] = useState<string | null>(null);
  const [conductorForm, setConductorForm] = useState<ConductorFormValues>({
    fullName: '',
    phone: '',
    email: '',
    password: '',
    operatorId: '',
    staffCode: '',
  });
  const [creatingConductor, setCreatingConductor] = useState(false);
  const [updatingConductorId, setUpdatingConductorId] = useState<string | null>(null);
  const [lastCreatedCredentials, setLastCreatedCredentials] = useState<{
    fullName: string;
    identifier: string;
    password: string;
    staffCode: string;
  } | null>(null);
  const [roleForm, setRoleForm] = useState<RoleAccountFormValues>({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    role: 'ADMIN',
    department: 'Operations',
    operatorId: '',
  });
  const [creatingRole, setCreatingRole] = useState(false);
  const [updatingRoleId, setUpdatingRoleId] = useState<string | null>(null);
  const [lastCreatedRoleCredentials, setLastCreatedRoleCredentials] = useState<{
    fullName: string;
    role: string;
    department: string;
    identifier: string;
    password: string;
  } | null>(null);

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
      const [b, c, cAn, u, cond, rolesRes, ops, rts, r] = await Promise.all([
        apiClient.get('/admin/bookings', { params: pnr ? { pnr } : undefined }),
        apiClient.get('/admin/coupons'),
        apiClient.get('/admin/coupons/analytics'),
        apiClient.get('/admin/users'),
        apiClient.get('/admin/conductors'),
        apiClient.get('/admin/roles'),
        apiClient.get('/admin/operators'),
        apiClient.get('/admin/routes'),
        apiClient.get('/admin/reports'),
      ]);
      const opList = (ops.data.data as Array<Record<string, unknown>>) ?? [];
      setBookings(b.data.data);
      setCoupons(c.data.data);
      setCouponAnalytics((cAn.data?.data as Array<Record<string, unknown>>) ?? []);
      setUsers(u.data.data);
      setConductors(cond.data.data);
      setRoleAccounts((rolesRes.data.data as Array<Record<string, unknown>>) ?? []);
      setOperators(opList);
      setRoutes((rts.data.data as Array<Record<string, unknown>>) ?? []);
      setConductorForm((prev) => ({
        ...prev,
        operatorId: prev.operatorId || String(opList[0]?.id ?? ''),
      }));
      setRoleForm((prev) => ({
        ...prev,
        operatorId: prev.operatorId || String(opList[0]?.id ?? ''),
      }));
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
    setCouponForm((prev) =>
      prev.validFrom
        ? prev
        : {
            ...prev,
            validFrom: new Date().toISOString().slice(0, 10),
            validUntil: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
          }
    );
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
      await apiClient.post('/admin/coupons', {
        code: couponForm.code.trim().toUpperCase(),
        title: couponForm.title.trim(),
        description: couponForm.description.trim() || couponForm.title.trim(),
        discountType: couponForm.discountType,
        discountValue: Number(couponForm.discountValue) || 150,
        maxDiscount: couponForm.maxDiscount ? Number(couponForm.maxDiscount) : undefined,
        minBookingAmount: Number(couponForm.minBookingAmount) || 0,
        usageLimit: Math.max(1, Number(couponForm.usageLimit) || 100),
        perUserLimit: Math.max(0, Number(couponForm.perUserLimit ?? 1)),
        perDayLimit: couponForm.perDayLimit ? Number(couponForm.perDayLimit) : undefined,
        isStackable: couponForm.isStackable,
        maxTotalBudget: couponForm.maxTotalBudget ? Number(couponForm.maxTotalBudget) : undefined,
        validFrom: `${couponForm.validFrom}T00:00:00.000Z`,
        validUntil: `${couponForm.validUntil}T23:59:59.999Z`,
        firstBookingOnly: couponForm.firstBookingOnly,
        operatorId: couponForm.operatorId || undefined,
        routeId: couponForm.routeId || undefined,
        channel: couponForm.channel || undefined,
        seatType: couponForm.seatType || undefined,
      });
      setCouponForm((prev) => ({
        ...prev,
        code: '',
        title: '',
        description: '',
      }));
      setNotice({ tone: 'success', text: 'Offer published with limits & targeting.' });
      await load(pnrQuery);
    } catch {
      setNotice({ tone: 'error', text: 'Unable to publish coupon.' });
    } finally {
      setCreatingCoupon(false);
    }
  };

  const toggleCouponActive = async (couponId: string, nextActive: boolean) => {
    setNotice(null);
    setUpdatingCouponId(couponId);
    try {
      await apiClient.patch(`/admin/coupons/${couponId}`, { isActive: nextActive });
      setNotice({
        tone: 'success',
        text: nextActive ? 'Offer resumed.' : 'Offer paused.',
      });
      await load(pnrQuery);
    } catch {
      setNotice({ tone: 'error', text: 'Unable to update offer status.' });
    } finally {
      setUpdatingCouponId(null);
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

  const createConductor = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setCreatingConductor(true);
    try {
      const password = conductorForm.password.trim();
      const res = await apiClient.post('/admin/conductors', {
        fullName: conductorForm.fullName.trim(),
        phone: conductorForm.phone.trim() || undefined,
        email: conductorForm.email.trim() || undefined,
        password,
        operatorId: conductorForm.operatorId || undefined,
        staffCode: conductorForm.staffCode.trim() || undefined,
      });
      const created = res.data.data as Record<string, unknown>;
      const staff = created.staffProfile as Record<string, unknown> | undefined;
      setLastCreatedCredentials({
        fullName: conductorForm.fullName.trim(),
        identifier: conductorForm.phone.trim() || conductorForm.email.trim(),
        password,
        staffCode: String(staff?.staffCode ?? 'CONDUCTOR'),
      });
      setConductorForm((prev) => ({
        fullName: '',
        phone: '',
        email: '',
        password: '',
        operatorId: prev.operatorId,
        staffCode: '',
      }));
      setNotice({ tone: 'success', text: 'Conductor login created successfully.' });
      await load(pnrQuery);
    } catch {
      setNotice({
        tone: 'error',
        text: 'Unable to create conductor account. Check phone/email uniqueness.',
      });
    } finally {
      setCreatingConductor(false);
    }
  };

  const toggleConductorActive = async (userId: string, nextActive: boolean) => {
    setNotice(null);
    setUpdatingConductorId(userId);
    try {
      await apiClient.patch(`/admin/conductors/${userId}`, { isActive: nextActive });
      setNotice({
        tone: 'success',
        text: nextActive ? 'Conductor account enabled.' : 'Conductor account disabled.',
      });
      await load(pnrQuery);
    } catch {
      setNotice({ tone: 'error', text: 'Unable to update conductor status.' });
    } finally {
      setUpdatingConductorId(null);
    }
  };

  const resetConductorPassword = async (userId: string, newPassword: string): Promise<boolean> => {
    setNotice(null);
    setUpdatingConductorId(userId);
    try {
      await apiClient.patch(`/admin/conductors/${userId}`, { password: newPassword });
      setNotice({ tone: 'success', text: 'Conductor password updated.' });
      return true;
    } catch {
      setNotice({ tone: 'error', text: 'Unable to reset conductor password.' });
      return false;
    } finally {
      setUpdatingConductorId(null);
    }
  };

  const createRoleAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setCreatingRole(true);
    try {
      const createdRes = await apiClient.post('/admin/roles', {
        fullName: roleForm.fullName.trim(),
        email: roleForm.email.trim() || undefined,
        phone: roleForm.phone.trim() || undefined,
        password: roleForm.password.trim(),
        role: roleForm.role,
        department: roleForm.department,
        operatorId:
          roleForm.role === 'OPERATOR_ADMIN' || roleForm.role === 'COUNTER_STAFF'
            ? roleForm.operatorId || undefined
            : undefined,
      });
      const created = createdRes.data?.data as Record<string, unknown> | undefined;
      const adminUser = created?.adminUser as Record<string, unknown> | undefined;
      setLastCreatedRoleCredentials({
        fullName: roleForm.fullName.trim(),
        role: String(created?.role ?? roleForm.role),
        department: String(adminUser?.department ?? roleForm.department),
        identifier: roleForm.email.trim() || roleForm.phone.trim(),
        password: roleForm.password.trim(),
      });
      setRoleForm((prev) => ({
        ...prev,
        fullName: '',
        email: '',
        phone: '',
        password: '',
      }));
      setNotice({ tone: 'success', text: 'Admin role login created successfully.' });
      await load(pnrQuery);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || 'Unable to create admin role account.';
      setNotice({ tone: 'error', text: msg });
    } finally {
      setCreatingRole(false);
    }
  };

  const changeRoleAccountRole = async (userId: string, nextRole: AdminPanelRole) => {
    setNotice(null);
    setUpdatingRoleId(userId);
    try {
      await apiClient.patch(`/admin/roles/${userId}`, { role: nextRole });
      setNotice({ tone: 'success', text: `Panel role updated to ${nextRole}.` });
      await load(pnrQuery);
    } catch {
      setNotice({ tone: 'error', text: 'Unable to update panel role.' });
    } finally {
      setUpdatingRoleId(null);
    }
  };

  const toggleRoleActive = async (userId: string, nextActive: boolean) => {
    setNotice(null);
    setUpdatingRoleId(userId);
    try {
      await apiClient.patch(`/admin/roles/${userId}`, { isActive: nextActive });
      setNotice({
        tone: 'success',
        text: nextActive ? 'Admin role login activated.' : 'Admin role login suspended.',
      });
      await load(pnrQuery);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || 'Unable to update account status.';
      setNotice({ tone: 'error', text: msg });
    } finally {
      setUpdatingRoleId(null);
    }
  };

  const resetRolePassword = async (
    userId: string,
    newPassword: string
  ): Promise<boolean> => {
    setNotice(null);
    setUpdatingRoleId(userId);
    try {
      await apiClient.patch(`/admin/roles/${userId}`, { password: newPassword });
      setNotice({ tone: 'success', text: 'Admin role password updated.' });
      return true;
    } catch {
      setNotice({ tone: 'error', text: 'Unable to reset password.' });
      return false;
    } finally {
      setUpdatingRoleId(null);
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
    conductors: {
      badge: 'CREW ACCESS',
      title: 'Conductors & Logins',
      subtitle: 'Provision mobile credentials for bus conductors and manage trip access.',
      count: conductors.length,
      icon: UserCheck,
    },
    roles: {
      badge: 'ROLE ACCESS CONTROL',
      title: 'Admin Roles & Logins',
      subtitle: 'Create Super Admin, Admin, Operator Manager & Counter Desk accounts for the admin console.',
      count: roleAccounts.length,
      icon: Shield,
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

      <div className="space-y-5 p-4 sm:p-5 lg:p-7">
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
            couponAnalytics={couponAnalytics}
            operators={operators}
            routes={routes}
            form={couponForm}
            creating={creatingCoupon}
            updatingCouponId={updatingCouponId}
            deletingCouponId={deletingCouponId}
            onFormChange={setCouponForm}
            onSubmit={createCoupon}
            onToggleActive={toggleCouponActive}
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

        {activeTab === 'conductors' && (
          <ConductorsSection
            conductors={conductors}
            operators={operators}
            form={conductorForm}
            creating={creatingConductor}
            updatingId={updatingConductorId}
            lastCreatedCredentials={lastCreatedCredentials}
            onFormChange={setConductorForm}
            onCreate={createConductor}
            onToggleActive={toggleConductorActive}
            onResetPassword={resetConductorPassword}
          />
        )}

        {activeTab === 'roles' && (
          <RolesSection
            roleAccounts={roleAccounts}
            operators={operators}
            form={roleForm}
            creating={creatingRole}
            updatingId={updatingRoleId}
            lastCreatedCredentials={lastCreatedRoleCredentials}
            onFormChange={setRoleForm}
            onCreate={createRoleAccount}
            onChangeRole={changeRoleAccountRole}
            onToggleActive={toggleRoleActive}
            onResetPassword={resetRolePassword}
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
