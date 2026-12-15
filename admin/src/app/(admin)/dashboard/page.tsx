'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Bus, RefreshCw } from 'lucide-react';
import { apiClient } from '@/lib/apiClient';
import { BusLoadingState, ErrorStateCard } from '@/components/ui/AppStateViews';
import { PageHeader } from '@/components/ui/PageHeader';
import {
  DashboardKpiGrid,
  DashboardKpis,
} from '@/components/dashboard/DashboardKpiGrid';
import {
  RecentBookingRow,
  RecentBookingsTable,
} from '@/components/dashboard/RecentBookingsTable';

interface DashboardData {
  kpis: DashboardKpis;
  recentBookings: RecentBookingRow[];
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiClient.get('/admin/dashboard');
      setData(res.data.data);
    } catch {
      setError('Unable to load dashboard metrics. Ensure backend is running.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (loading && !data) {
    return <BusLoadingState message="Loading luxury fleet overview..." />;
  }

  if (error && !data) {
    return (
      <div className="p-5 md:p-7">
        <ErrorStateCard message={error} onRetry={loadDashboard} />
      </div>
    );
  }

  if (!data) return null;

  return (
    <div>
      <PageHeader
        badge={
          <>
            <span className="h-1.5 w-1.5 rounded-full bg-[#23865B]" />
            <span>LIVE OPERATIONS</span>
          </>
        }
        title="Fleet Overview"
        subtitle="Track revenue, coach utilization, and recent passenger bookings."
        actions={
          <>
            <Link
              href="/fleet"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E1E4E7] bg-white px-4 py-2 text-xs font-semibold text-[#24272B] no-underline transition hover:border-[#24272B]"
            >
              <Bus size={14} />
              <span>Manage Fleet</span>
            </Link>
            <button
              type="button"
              onClick={loadDashboard}
              disabled={loading}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border-0 bg-[#24272B] px-4 py-2 text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
              <span>{loading ? 'Refreshing...' : 'Refresh'}</span>
            </button>
          </>
        }
      />

      <div className="space-y-5 p-4 sm:p-5 lg:p-7">
        <DashboardKpiGrid kpis={data.kpis} />
        <RecentBookingsTable bookings={data.recentBookings} />
      </div>
    </div>
  );
}
