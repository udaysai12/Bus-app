'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarClock,
  CalendarDays,
  Search,
  UserPlus,
  X,
} from 'lucide-react';
import { CustomSelect } from '@/components/ui/CustomSelect';
import { EmptyStateCard, StatusPill } from '@/components/ui/AppStateViews';

export type ScheduleDayBucket = 'today' | 'tomorrow' | 'future' | 'previous' | 'all';

function getLocalDayKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function classifyScheduleDay(depIso: string, todayKey: string, tomorrowKey: string): ScheduleDayBucket {
  if (!todayKey || !tomorrowKey) return 'future';
  const dep = new Date(depIso);
  if (Number.isNaN(dep.getTime())) return 'future';
  const key = getLocalDayKey(dep);
  if (key === todayKey) return 'today';
  if (key === tomorrowKey) return 'tomorrow';
  if (key > tomorrowKey) return 'future';
  return 'previous';
}

export function SchedulesTable({
  schedules,
  conductors,
  drivers = [],
  assigningScheduleId,
  defaultDayTab = 'today',
  onAssignConductor,
  onAssignDriver,
  onOpenQuickAddCrew,
}: {
  schedules: Array<Record<string, unknown>>;
  conductors: Array<Record<string, unknown>>;
  drivers?: Array<Record<string, unknown>>;
  assigningScheduleId: string | null;
  defaultDayTab?: ScheduleDayBucket;
  onAssignConductor: (scheduleId: string, conductorId: string) => void;
  onAssignDriver?: (scheduleId: string, driverId: string) => void;
  onOpenQuickAddCrew?: (role: 'CONDUCTOR' | 'DRIVER') => void;
}) {
  const [dayTab, setDayTab] = useState<ScheduleDayBucket>(defaultDayTab);
  const [pickedDate, setPickedDate] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [unassignedOnly, setUnassignedOnly] = useState(false);

  const [{ todayKey, tomorrowKey }, setDayKeys] = useState({ todayKey: '', tomorrowKey: '' });

  useEffect(() => {
    const now = new Date();
    setDayKeys({
      todayKey: getLocalDayKey(now),
      tomorrowKey: getLocalDayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)),
    });
  }, []);

  const bucketCounts = useMemo(() => {
    const counts = { today: 0, tomorrow: 0, future: 0, previous: 0, all: schedules.length };
    for (const s of schedules) {
      const b = classifyScheduleDay(String(s.departureTime ?? ''), todayKey, tomorrowKey);
      if (b === 'today') counts.today += 1;
      else if (b === 'tomorrow') counts.tomorrow += 1;
      else if (b === 'future') counts.future += 1;
      else if (b === 'previous') counts.previous += 1;
    }
    return counts;
  }, [schedules, todayKey, tomorrowKey]);

  const conductorOptions = useMemo(
    () => [
      { value: '', label: 'Unassigned', keywords: 'unassigned clear none' },
      ...conductors.map((c) => {
        const profile = c.profile as Record<string, unknown> | undefined;
        const staff = c.staffProfile as Record<string, unknown> | undefined;
        return {
          value: String(c.id),
          label: String(profile?.fullName ?? c.phone ?? c.email ?? 'Conductor'),
          hint: staff?.staffCode
            ? String(staff.staffCode)
            : c.phone
              ? String(c.phone)
              : undefined,
          keywords: [staff?.staffCode, c.phone, c.email].filter(Boolean).join(' '),
        };
      }),
    ],
    [conductors]
  );

  const driverOptions = useMemo(
    () => [
      { value: '', label: 'Unassigned', keywords: 'unassigned clear none' },
      ...drivers.map((d) => {
        const profile = d.profile as Record<string, unknown> | undefined;
        const staff = d.staffProfile as Record<string, unknown> | undefined;
        return {
          value: String(d.id),
          label: String(profile?.fullName ?? d.phone ?? d.email ?? 'Driver'),
          hint: staff?.staffCode
            ? String(staff.staffCode)
            : d.phone
              ? String(d.phone)
              : undefined,
          keywords: [staff?.staffCode, d.phone, d.email].filter(Boolean).join(' '),
        };
      }),
    ],
    [drivers]
  );

  const filteredSchedules = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = schedules.filter((s) => {
      const depStr = String(s.departureTime ?? '');
      const depDate = new Date(depStr);
      const depKey = Number.isNaN(depDate.getTime()) ? '' : getLocalDayKey(depDate);

      if (pickedDate) {
        if (depKey !== pickedDate) return false;
      } else if (dayTab !== 'all') {
        const bucket = classifyScheduleDay(depStr, todayKey, tomorrowKey);
        if (bucket !== dayTab) return false;
      }

      const bus = s.bus as Record<string, unknown> | undefined;
      const op = bus?.operator as Record<string, unknown> | undefined;
      const route = s.route as Record<string, Record<string, unknown>> | undefined;
      const assignments = (s.assignments as Array<Record<string, unknown>> | undefined) ?? [];
      const activeConductorId = assignments[0]?.conductorId
        ? String(assignments[0].conductorId)
        : '';
      const activeDriverId = assignments[0]?.driverId
        ? String(assignments[0].driverId)
        : '';

      if (unassignedOnly && activeConductorId && (!onAssignDriver || activeDriverId)) {
        return false;
      }

      if (q) {
        const conductorName = String(
          (assignments[0]?.conductor as { profile?: { fullName?: string } } | undefined)?.profile
            ?.fullName ?? ''
        );
        const driverName = String(
          (assignments[0]?.driver as { profile?: { fullName?: string } } | undefined)?.profile
            ?.fullName ?? ''
        );
        const haystack = [
          String(bus?.name ?? ''),
          String(bus?.busNumber ?? ''),
          String(op?.name ?? ''),
          String(route?.originCity?.name ?? ''),
          String(route?.destinationCity?.name ?? ''),
          conductorName,
          driverName,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    if (dayTab === 'previous' && !pickedDate) {
      return [...list].sort(
        (a, b) =>
          new Date(String(b.departureTime)).getTime() -
          new Date(String(a.departureTime)).getTime()
      );
    }
    return list;
  }, [
    schedules,
    pickedDate,
    dayTab,
    todayKey,
    tomorrowKey,
    searchQuery,
    unassignedOnly,
    onAssignDriver,
  ]);

  const dayTabs: Array<{ id: ScheduleDayBucket; label: string; count: number }> = [
    { id: 'today', label: 'Today', count: bucketCounts.today },
    { id: 'tomorrow', label: 'Tomorrow', count: bucketCounts.tomorrow },
    { id: 'future', label: 'Future Days', count: bucketCounts.future },
    { id: 'previous', label: 'Previous Days', count: bucketCounts.previous },
    { id: 'all', label: 'All', count: bucketCounts.all },
  ];

  return (
    <section className="rounded-[24px] border border-[#E1E4E7] bg-white p-4 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="m-0 flex items-center gap-2 font-display text-lg font-bold text-[#24272B]">
            <CalendarClock size={18} className="text-[#C62835]" />
            <span>Bus Schedules & Crew Roster ({filteredSchedules.length})</span>
          </h2>
          <p className="mb-0 mt-0.5 text-xs text-[#737980]">
            Filter by Today, Tomorrow, Future or Previous days, identify bus numbers, and assign Conductors & Drivers
          </p>
        </div>

        {onOpenQuickAddCrew && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onOpenQuickAddCrew('CONDUCTOR')}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border-0 bg-[#C62835] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#AE1F2B]"
            >
              <UserPlus size={14} />
              <span>+ Add Conductor</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenQuickAddCrew('DRIVER')}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#E1E4E7] bg-white px-4 py-2 text-xs font-bold text-[#24272B] transition hover:border-[#24272B]"
            >
              <UserPlus size={14} />
              <span>+ Add Driver</span>
            </button>
          </div>
        )}
      </div>

      {/* Day Tabs */}
      <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-[#E1E4E7] pb-4">
        <div className="grid w-full grid-cols-2 gap-1.5 sm:flex sm:w-auto sm:flex-1 sm:flex-wrap sm:items-center sm:gap-2">
          {dayTabs.map((t) => {
            const active = !pickedDate && dayTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setPickedDate('');
                  setDayTab(t.id);
                }}
                className={`inline-flex cursor-pointer items-center justify-between gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition sm:justify-center sm:rounded-full sm:px-3.5 sm:py-1.5 ${
                  t.id === 'all' ? 'col-span-2 sm:col-auto' : ''
                } ${
                  active
                    ? 'bg-[#24272B] text-white'
                    : 'border border-[#E1E4E7] bg-[#F8F9FA] text-[#555A60] hover:border-[#24272B]'
                }`}
              >
                <span className="truncate">{t.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                    active ? 'bg-white/20 text-white' : 'bg-white text-[#24272B]'
                  }`}
                >
                  {t.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex w-full items-center gap-2 sm:ml-auto sm:w-auto">
          <div className="flex w-full items-center justify-between gap-1.5 rounded-full border border-[#E1E4E7] bg-[#F8F9FA] px-3 py-1.5 sm:w-auto sm:justify-start sm:py-1">
            <div className="flex items-center gap-1.5">
              <CalendarDays size={14} className="text-[#737980]" />
              <input
                type="date"
                value={pickedDate}
                onChange={(e) => setPickedDate(e.target.value)}
                className="bg-transparent text-xs font-semibold text-[#24272B] outline-none"
              />
            </div>
            {pickedDate && (
              <button
                type="button"
                onClick={() => setPickedDate('')}
                className="cursor-pointer text-[#737980] hover:text-[#24272B]"
                title="Clear date filter"
              >
                <X size={13} />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Search & Unassigned filter */}
      <div className="mb-4 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
        <div className="relative w-full min-w-0 sm:min-w-[240px] sm:flex-1">
          <Search
            size={15}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#737980]"
          />
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search bus name, bus number (TS09...), route, conductor or driver..."
            className="w-full rounded-2xl border border-[#E1E4E7] bg-[#F8F9FA] py-2.5 pl-10 pr-9 text-xs font-medium text-[#24272B] outline-none transition focus:border-[#24272B] focus:bg-white"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear table search"
              className="absolute right-3 top-1/2 flex h-5 w-5 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border-0 bg-[#E1E4E7]/70 text-[#555A60] hover:bg-[#D9DDE0] hover:text-[#24272B]"
            >
              <X size={12} />
            </button>
          )}
        </div>
        <label className="flex cursor-pointer items-center gap-2 rounded-2xl border border-[#E1E4E7] bg-[#F8F9FA] px-3.5 py-2.5 text-xs font-semibold text-[#555A60]">
          <input
            type="checkbox"
            checked={unassignedOnly}
            onChange={(e) => setUnassignedOnly(e.target.checked)}
          />
          <span>Needs Crew Assignment</span>
        </label>
      </div>

      {filteredSchedules.length === 0 ? (
        <EmptyStateCard
          title="No bus schedules match this day filter"
          subtitle="Try switching between Today, Tomorrow, Future Days, Previous Days, or clear the search filter."
        />
      ) : (
        <>
          {/* Mobile & Tablet card roster */}
          <div className="space-y-3 lg:hidden">
            {filteredSchedules.map((s) => {
              const scheduleId = String(s.id);
              const bus = s.bus as Record<string, unknown>;
              const operator = bus?.operator as Record<string, unknown> | undefined;
              const route = s.route as Record<string, Record<string, unknown>>;
              const assignments =
                (s.assignments as Array<Record<string, unknown>> | undefined) ?? [];
              const activeConductorId = assignments[0]?.conductorId
                ? String(assignments[0].conductorId)
                : '';
              const activeDriverId = assignments[0]?.driverId
                ? String(assignments[0].driverId)
                : '';
              const dep = new Date(String(s.departureTime));
              const dayBucket = classifyScheduleDay(
                String(s.departureTime),
                todayKey,
                tomorrowKey
              );

              return (
                <div
                  key={scheduleId}
                  className="space-y-3 rounded-2xl border border-[#E1E4E7] bg-[#FAFAFB] p-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate font-bold text-[#24272B]">
                        {String(bus?.name ?? '')}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <span className="rounded-md bg-[#24272B] px-2 py-0.5 font-mono text-[10.5px] font-bold text-white">
                          {String(bus?.busNumber ?? 'N/A')}
                        </span>
                        {bus?.serviceNumber ? (
                          <span className="rounded-md bg-[#C62835]/10 px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-[#C62835]">
                            Svc: {String(bus.serviceNumber)}
                          </span>
                        ) : null}
                        {operator?.name ? (
                          <span className="text-[11px] font-medium text-[#737980]">
                            {String(operator.name)}
                          </span>
                        ) : null}
                      </div>
                    </div>
                    <StatusPill status={String(s.status ?? 'SCHEDULED')} />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 text-xs ring-1 ring-[#E1E4E7]/80">
                    <span className="inline-flex items-center gap-1 font-semibold text-[#24272B]">
                      <span>{String(route?.originCity?.name ?? '')}</span>
                      <ArrowRight size={12} className="text-[#AEB3B8]" />
                      <span>{String(route?.destinationCity?.name ?? '')}</span>
                    </span>
                    <span className="font-bold tabular-nums text-[#24272B]">
                      ₹{Number(s.baseFare ?? 0).toLocaleString('en-IN')}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#555A60]">
                    <span>
                      {dep.toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}{' '}
                      ·{' '}
                      {dep.toLocaleTimeString('en-IN', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        dayBucket === 'today'
                          ? 'bg-[#23865B]/15 text-[#23865B]'
                          : dayBucket === 'tomorrow'
                            ? 'bg-[#1D6CE0]/15 text-[#1D6CE0]'
                            : dayBucket === 'previous'
                              ? 'bg-[#737980]/15 text-[#737980]'
                              : 'bg-[#E5A12B]/15 text-[#9C6509]'
                      }`}
                    >
                      {dayBucket}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <CustomSelect
                      label="Conductor"
                      size="compact"
                      searchable
                      searchPlaceholder="Search conductor, code, phone..."
                      value={activeConductorId}
                      onChange={(cid) => onAssignConductor(scheduleId, cid)}
                      placeholder={
                        assigningScheduleId === scheduleId ? 'Assigning...' : 'Assign conductor'
                      }
                      options={conductorOptions}
                      disabled={assigningScheduleId === scheduleId}
                    />
                    {onAssignDriver && (
                      <CustomSelect
                        label="Driver"
                        size="compact"
                        searchable
                        searchPlaceholder="Search driver, code, phone..."
                        value={activeDriverId}
                        onChange={(did) => onAssignDriver(scheduleId, did)}
                        placeholder={
                          assigningScheduleId === scheduleId ? 'Assigning...' : 'Assign driver'
                        }
                        options={driverOptions}
                        disabled={assigningScheduleId === scheduleId}
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="-mx-2 hidden overflow-x-auto px-2 lg:block">
            <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#E1E4E7] text-left text-[11px] font-semibold uppercase tracking-[0.4px] text-[#737980]">
                <th className="px-2.5 py-3">Bus & Registration</th>
                <th className="px-2.5 py-3">Route</th>
                <th className="px-2.5 py-3">Departure</th>
                <th className="px-2.5 py-3">Fare</th>
                <th className="px-2.5 py-3">Conductor</th>
                {onAssignDriver && <th className="px-2.5 py-3">Driver</th>}
                <th className="px-2.5 py-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {filteredSchedules.map((s) => {
                const scheduleId = String(s.id);
                const bus = s.bus as Record<string, unknown>;
                const operator = bus?.operator as Record<string, unknown> | undefined;
                const route = s.route as Record<string, Record<string, unknown>>;
                const assignments = (s.assignments as Array<Record<string, unknown>> | undefined) ?? [];
                const activeConductorId = assignments[0]?.conductorId
                  ? String(assignments[0].conductorId)
                  : '';
                const activeDriverId = assignments[0]?.driverId
                  ? String(assignments[0].driverId)
                  : '';
                const dep = new Date(String(s.departureTime));
                const dayBucket = classifyScheduleDay(
                  String(s.departureTime),
                  todayKey,
                  tomorrowKey
                );

                return (
                  <tr
                    key={scheduleId}
                    className="border-b border-[#E1E4E7]/70 transition hover:bg-[#F3F4F5]/60 last:border-b-0"
                  >
                    <td className="min-w-[155px] px-2.5 py-3">
                      <div className="font-bold text-[#24272B]">{String(bus?.name ?? '')}</div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <span className="rounded-md bg-[#24272B] px-2 py-0.5 font-mono text-[10.5px] font-bold text-white">
                          {String(bus?.busNumber ?? 'N/A')}
                        </span>
                        {bus?.serviceNumber ? (
                          <span className="rounded-md bg-[#C62835]/10 px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-[#C62835]">
                            Svc: {String(bus.serviceNumber)}
                          </span>
                        ) : null}
                        {operator?.name ? (
                          <span className="text-[11px] font-medium text-[#737980]">
                            {String(operator.name)}
                          </span>
                        ) : null}
                      </div>
                    </td>
                    <td className="px-2.5 py-3 text-xs text-[#555A60] md:text-sm">
                      <span className="inline-flex flex-wrap items-center gap-1 font-medium">
                        <span>{String(route?.originCity?.name ?? '')}</span>
                        <ArrowRight size={13} className="shrink-0 text-[#AEB3B8]" />
                        <span>{String(route?.destinationCity?.name ?? '')}</span>
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-2.5 py-3 text-[#555A60]">
                      <div className="text-xs font-semibold text-[#24272B] md:text-sm">
                        {dep.toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-xs">
                        <span>
                          {dep.toLocaleTimeString('en-IN', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                        <span
                          className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                            dayBucket === 'today'
                              ? 'bg-[#23865B]/15 text-[#23865B]'
                              : dayBucket === 'tomorrow'
                                ? 'bg-[#1D6CE0]/15 text-[#1D6CE0]'
                                : dayBucket === 'previous'
                                  ? 'bg-[#737980]/15 text-[#737980]'
                                  : 'bg-[#E5A12B]/15 text-[#9C6509]'
                          }`}
                        >
                          {dayBucket}
                        </span>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-2.5 py-3 font-bold tabular-nums text-[#24272B]">
                      ₹{Number(s.baseFare ?? 0).toLocaleString('en-IN')}
                    </td>
                    <td className="w-[195px] min-w-[175px] px-2.5 py-2.5">
                      <CustomSelect
                        size="compact"
                        searchable
                        searchPlaceholder="Search conductor, code, phone..."
                        value={activeConductorId}
                        onChange={(cid) => onAssignConductor(scheduleId, cid)}
                        placeholder={
                          assigningScheduleId === scheduleId ? 'Assigning...' : 'Assign conductor'
                        }
                        options={conductorOptions}
                        disabled={assigningScheduleId === scheduleId}
                      />
                    </td>
                    {onAssignDriver && (
                      <td className="w-[195px] min-w-[175px] px-2.5 py-2.5">
                        <CustomSelect
                          size="compact"
                          searchable
                          searchPlaceholder="Search driver, code, phone..."
                          value={activeDriverId}
                          onChange={(did) => onAssignDriver(scheduleId, did)}
                          placeholder={
                            assigningScheduleId === scheduleId ? 'Assigning...' : 'Assign driver'
                          }
                          options={driverOptions}
                          disabled={assigningScheduleId === scheduleId}
                        />
                      </td>
                    )}
                    <td className="whitespace-nowrap px-2.5 py-3">
                      <StatusPill status={String(s.status ?? 'SCHEDULED')} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          </div>
        </>
      )}
    </section>
  );
}
