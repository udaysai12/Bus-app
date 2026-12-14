'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  BarChart3,
  Bus,
  CalendarDays,
  Grid3X3,
  IndianRupee,
  LayoutDashboard,
  LogOut,
  MonitorSmartphone,
  Shield,
  ShieldCheck,
  Tag,
  Ticket,
  UserCheck,
  Users,
  type LucideIcon,
} from 'lucide-react';
import {
  apiClient,
  getAdminToken,
  getAdminUser,
  logoutAdminSession,
  type AdminUserInfo,
} from '@/lib/apiClient';
import { AppSplashLoader } from '@/components/ui/AppStateViews';

interface SidebarCounts {
  bookings: number | null;
  offers: number | null;
  users: number | null;
  conductors: number | null;
  roles: number | null;
  reports: number | null;
}

interface SidebarNavItem {
  key: string;
  href: string;
  label: string;
  icon: LucideIcon;
  count?: number | null;
  match: (pathname: string, tab: string | null) => boolean;
}

function AdminShellInner({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();

  const [authorized, setAuthorized] = useState(false);
  const [currentUser, setCurrentUser] = useState<AdminUserInfo | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const [counts, setCounts] = useState<SidebarCounts>({
    bookings: null,
    offers: null,
    users: null,
    conductors: null,
    roles: null,
    reports: null,
  });

  const activeOpTab = searchParams.get('tab') || 'bookings';

  const loadSidebarCounts = useCallback(async () => {
    const u = getAdminUser();
    if (u?.role === 'COUNTER_STAFF') return;
    try {
      const res = await apiClient.get('/admin/sidebar-counts');
      const data = (res.data?.data as Partial<SidebarCounts> | undefined) ?? {};
      setCounts({
        bookings: typeof data.bookings === 'number' ? data.bookings : 0,
        offers: typeof data.offers === 'number' ? data.offers : 0,
        users: typeof data.users === 'number' ? data.users : 0,
        conductors: typeof data.conductors === 'number' ? data.conductors : 0,
        roles: typeof data.roles === 'number' ? data.roles : 0,
        reports: typeof data.reports === 'number' ? data.reports : 0,
      });
    } catch {
      // Keep last known counts if backend is temporarily unreachable.
    }
  }, []);

  useEffect(() => {
    const token = getAdminToken();
    if (!token) {
      router.replace('/login');
      return;
    }
    setCurrentUser(getAdminUser());
    setAuthorized(true);
    loadSidebarCounts();
  }, [router, loadSidebarCounts]);

  useEffect(() => {
    if (!authorized) return;
    const onRefresh = () => {
      loadSidebarCounts();
    };
    window.addEventListener('lsd-admin-counts-refresh', onRefresh);
    return () => {
      window.removeEventListener('lsd-admin-counts-refresh', onRefresh);
    };
  }, [authorized, loadSidebarCounts]);

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    await logoutAdminSession();
    router.replace('/login');
  };

  if (!authorized) {
    return <AppSplashLoader message="Verifying admin session..." />;
  }

  const isCounterOnly = currentUser?.role === 'COUNTER_STAFF';

  const primaryNav: SidebarNavItem[] = isCounterOnly
    ? [
        {
          key: 'counter',
          href: '/counter',
          label: 'Counter POS',
          icon: MonitorSmartphone,
          match: (p) => p === '/counter',
        },
      ]
    : [
        {
          key: 'overview',
          href: '/dashboard',
          label: 'Overview',
          icon: LayoutDashboard,
          match: (p) => p === '/dashboard',
        },
        {
          key: 'fleet',
          href: '/fleet',
          label: 'Fleet & Schedules',
          icon: Bus,
          match: (p) => p === '/fleet',
        },
        {
          key: 'crew',
          href: '/crew',
          label: 'Daily Crew & Buses',
          icon: CalendarDays,
          match: (p) => p === '/crew',
        },
        {
          key: 'counter',
          href: '/counter',
          label: 'Counter POS',
          icon: MonitorSmartphone,
          match: (p) => p === '/counter',
        },
        {
          key: 'designer',
          href: '/designer',
          label: 'Layout & Live Control',
          icon: Grid3X3,
          match: (p) => p === '/designer',
        },
        {
          key: 'finance',
          href: '/finance',
          label: 'Tenancy & Finance',
          icon: IndianRupee,
          match: (p) => p === '/finance',
        },
      ];

  const operationsNav: SidebarNavItem[] = isCounterOnly
    ? []
    : [
        {
          key: 'bookings',
          href: '/operations?tab=bookings',
          label: 'Bookings',
          icon: Ticket,
          count: counts.bookings,
          match: (p, t) => p === '/operations' && t === 'bookings',
        },
        {
          key: 'offers',
          href: '/operations?tab=offers',
          label: 'Offers',
          icon: Tag,
          count: counts.offers,
          match: (p, t) => p === '/operations' && t === 'offers',
        },
        {
          key: 'users',
          href: '/operations?tab=users',
          label: 'Users',
          icon: Users,
          count: counts.users,
          match: (p, t) => p === '/operations' && t === 'users',
        },
        {
          key: 'conductors',
          href: '/operations?tab=conductors',
          label: 'Conductors',
          icon: UserCheck,
          count: counts.conductors,
          match: (p, t) => p === '/operations' && t === 'conductors',
        },
        {
          key: 'roles',
          href: '/operations?tab=roles',
          label: 'Admin Roles',
          icon: Shield,
          count: counts.roles,
          match: (p, t) => p === '/operations' && t === 'roles',
        },
        {
          key: 'reports',
          href: '/operations?tab=reports',
          label: 'Reports',
          icon: BarChart3,
          count: counts.reports,
          match: (p, t) => p === '/operations' && t === 'reports',
        },
      ];

  const allNav = [...primaryNav, ...operationsNav];

  return (
    <div className="min-h-screen bg-[#F3F4F5] md:pl-64">
      {/* Mobile sticky navigation bar */}
      <div className="sticky top-0 z-30 border-b border-white/10 bg-[#24272B] px-3 py-3 text-white md:hidden">
        <div className="mb-2.5 flex items-center justify-between px-1">
          <div className="inline-flex items-center rounded-full bg-[#C62835] px-3 py-1 font-display text-xs font-extrabold tracking-[1px] text-white">
            LSD TRAVELS
          </div>
          <button
            type="button"
            disabled={loggingOut}
            onClick={handleLogout}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-[#D9DDE0] transition hover:border-[#C62835] hover:bg-[#C62835] hover:text-white disabled:opacity-60"
          >
            <LogOut size={14} />
            <span>{loggingOut ? 'Logging out...' : 'Logout'}</span>
          </button>
        </div>

        <nav
          className="flex gap-2 overflow-x-auto"
          aria-label="Mobile admin navigation"
        >
          {allNav.map((item) => {
            const Icon = item.icon;
            const active = item.match(pathname, activeOpTab);
            return (
              <Link
                key={item.key}
                href={item.href}
                className={`flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold no-underline transition ${
                  active
                    ? 'bg-[#C62835] text-white'
                    : 'bg-white/[0.06] text-[#D9DDE0] hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon size={15} />
                <span>{item.label}</span>
                {item.count !== undefined && item.count !== null && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                      active
                        ? 'bg-white/20 text-white'
                        : 'bg-[#24272B] text-[#D9DDE0]'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Fixed desktop sidebar */}
      <aside className="hidden bg-[#24272B] text-white md:fixed md:inset-y-0 md:left-0 md:z-30 md:flex md:w-64 md:flex-col md:px-4 md:py-6">
        <div className="mb-6 flex w-full items-center justify-between rounded-2xl bg-white/[0.06] px-3.5 py-3">
          <div>
            <div className="inline-block rounded-full bg-[#C62835] px-3 py-1 font-display text-xs font-extrabold tracking-[1px] text-white">
              LSD TRAVELS
            </div>
            <div className="mt-1 text-[11px] font-medium text-[#AEB3B8]">
              Operations Console
            </div>
          </div>
          <ShieldCheck size={18} className="text-[#C62835]" />
        </div>
        <nav
          className="flex flex-1 flex-col gap-1.5 overflow-y-auto pr-0.5"
          aria-label="Admin navigation"
        >
          <div className="px-3 pb-1 text-[11px] font-bold uppercase tracking-[0.8px] text-[#AEB3B8]/70">
            Dashboard
          </div>
          {primaryNav.map((item) => {
            const Icon = item.icon;
            const active = item.match(pathname, activeOpTab);
            return (
              <Link
                key={item.key}
                href={item.href}
                className={`flex items-center justify-between rounded-2xl px-3.5 py-2.5 text-sm font-semibold no-underline transition ${
                  active
                    ? 'bg-[#C62835] text-white shadow-sm'
                    : 'text-[#D9DDE0] hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon size={18} />
                  <span>{item.label}</span>
                </span>
              </Link>
            );
          })}

          <div className="mt-4 px-3 pb-1 text-[11px] font-bold uppercase tracking-[0.8px] text-[#AEB3B8]/70">
            Operations
          </div>
          {operationsNav.map((item) => {
            const Icon = item.icon;
            const active = item.match(pathname, activeOpTab);
            return (
              <Link
                key={item.key}
                href={item.href}
                className={`flex items-center justify-between rounded-2xl px-3.5 py-2.5 text-sm font-semibold no-underline transition ${
                  active
                    ? 'bg-[#C62835] text-white shadow-sm'
                    : 'text-[#D9DDE0] hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon size={18} />
                  <span>{item.label}</span>
                </span>
                {item.count !== undefined && item.count !== null && (
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums ${
                      active
                        ? 'bg-white text-[#C62835]'
                        : 'bg-white/10 text-white'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto border-t border-white/10 pt-4">
          {currentUser && (
            <div className="mb-2.5 rounded-2xl bg-white/[0.05] px-3 py-2.5">
              <div className="truncate text-xs font-bold text-white">
                {currentUser.fullName || currentUser.email || 'Admin User'}
              </div>
              <div className="mt-0.5 text-[10.5px] font-semibold uppercase tracking-[0.5px] text-[#AEB3B8]">
                {String(currentUser.role ?? 'ADMIN').replaceAll('_', ' ')}
              </div>
            </div>
          )}
          <button
            type="button"
            disabled={loggingOut}
            className="flex w-full cursor-pointer items-center gap-2.5 rounded-2xl border-0 bg-white/[0.06] px-3.5 py-3 text-left text-sm font-semibold text-[#D9DDE0] transition hover:bg-[#C62835] hover:text-white disabled:opacity-60"
            onClick={handleLogout}
          >
            <LogOut size={18} />
            <span>{loggingOut ? 'Logging out...' : 'Logout'}</span>
          </button>
        </div>
      </aside>

      <main className="min-h-screen w-full">
        <div className="w-full">{children}</div>
      </main>
    </div>
  );
}

export default function AdminShellLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <Suspense fallback={<AppSplashLoader message="Loading LSD Travels Console..." />}>
      <AdminShellInner>{children}</AdminShellInner>
    </Suspense>
  );
}
