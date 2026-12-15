'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CalendarDays, CheckCircle2, RefreshCw } from 'lucide-react';
import { apiClient } from '@/lib/apiClient';
import { BusLoadingState, ErrorStateCard } from '@/components/ui/AppStateViews';
import { PageHeader } from '@/components/ui/PageHeader';
import { SchedulesTable } from '@/components/fleet/SchedulesTable';
import { QuickCreateCrewModal } from '@/components/fleet/QuickCreateCrewModal';

export default function DailyCrewSchedulesPage() {
  const [schedules, setSchedules] = useState<Array<Record<string, unknown>>>([]);
  const [conductors, setConductors] = useState<Array<Record<string, unknown>>>([]);
  const [drivers, setDrivers] = useState<Array<Record<string, unknown>>>([]);
  const [operators, setOperators] = useState<Array<Record<string, unknown>>>([]);
  const [assigningScheduleId, setAssigningScheduleId] = useState<string | null>(null);
  const [modalRole, setModalRole] = useState<'CONDUCTOR' | 'DRIVER' | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [s, cond, drv, ops] = await Promise.all([
        apiClient.get('/admin/schedules'),
        apiClient.get('/admin/conductors'),
        apiClient.get('/admin/drivers'),
        apiClient.get('/admin/operators'),
      ]);
      setSchedules((s.data?.data as Array<Record<string, unknown>>) ?? []);
      setConductors((cond.data?.data as Array<Record<string, unknown>>) ?? []);
      setDrivers((drv.data?.data as Array<Record<string, unknown>>) ?? []);
      setOperators((ops.data?.data as Array<Record<string, unknown>>) ?? []);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('lsd-admin-counts-refresh'));
      }
    } catch {
      setError('Unable to load daily bus schedules and crew roster.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const assignCrew = async (
    scheduleId: string,
    payload: { conductorId?: string | null; driverId?: string | null }
  ) => {
    setNotice(null);
    setAssigningScheduleId(scheduleId);
    try {
      await apiClient.post(`/admin/schedules/${scheduleId}/assign-crew`, payload);
      setNotice({ tone: 'success', text: 'Crew assignment updated.' });
      await loadAll();
    } catch {
      setNotice({ tone: 'error', text: 'Failed to assign crew to schedule.' });
    } finally {
      setAssigningScheduleId(null);
    }
  };

  if (loading && schedules.length === 0) {
    return <BusLoadingState message="Loading Today, Tomorrow & Upcoming bus roster..." />;
  }

  if (error && schedules.length === 0) {
    return (
      <div className="p-5 md:p-7">
        <ErrorStateCard message={error} onRetry={loadAll} />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        badge={
          <>
            <CalendarDays size={12} className="text-[#C62835]" />
            <span>DAILY BUS & CREW PLANNER</span>
          </>
        }
        title="Daily Buses, Conductors & Drivers"
        subtitle="Quickly browse Today, Tomorrow, Future & Previous days buses by registration number and assign crew"
        actions={
          <button
            type="button"
            onClick={loadAll}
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
            {notice.tone === 'success' ? <CheckCircle2 size={17} /> : <AlertCircle size={17} />}
            <span>{notice.text}</span>
          </div>
        )}

        <SchedulesTable
          schedules={schedules}
          conductors={conductors}
          drivers={drivers}
          assigningScheduleId={assigningScheduleId}
          defaultDayTab="today"
          onAssignConductor={(scheduleId, cid) =>
            assignCrew(scheduleId, { conductorId: cid || null })
          }
          onAssignDriver={(scheduleId, did) =>
            assignCrew(scheduleId, { driverId: did || null })
          }
          onOpenQuickAddCrew={(role) => setModalRole(role)}
        />
      </div>

      <QuickCreateCrewModal
        open={modalRole !== null}
        initialRole={modalRole ?? 'CONDUCTOR'}
        operators={operators}
        onClose={() => setModalRole(null)}
        onCreated={async (_role, msg) => {
          setNotice({ tone: 'success', text: msg });
          await loadAll();
        }}
      />
    </div>
  );
}
