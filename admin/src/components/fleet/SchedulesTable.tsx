'use client';

import React from 'react';
import { ArrowRight, CalendarClock } from 'lucide-react';
import { CustomSelect } from '@/components/ui/CustomSelect';
import { EmptyStateCard, StatusPill } from '@/components/ui/AppStateViews';

export function SchedulesTable({
  schedules,
  conductors,
  assigningScheduleId,
  onAssignConductor,
}: {
  schedules: Array<Record<string, unknown>>;
  conductors: Array<Record<string, unknown>>;
  assigningScheduleId: string | null;
  onAssignConductor: (scheduleId: string, conductorId: string) => void;
}) {
  const conductorOptions = [
    { value: '', label: 'Unassigned' },
    ...conductors.map((c) => {
      const profile = c.profile as Record<string, unknown> | undefined;
      const staff = c.staffProfile as Record<string, unknown> | undefined;
      return {
        value: String(c.id),
        label: String(profile?.fullName ?? c.phone ?? c.email ?? 'Conductor'),
        hint: staff?.staffCode ? String(staff.staffCode) : undefined,
      };
    }),
  ];

  return (
    <section className="rounded-[24px] border border-[#E1E4E7] bg-white p-6">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="m-0 flex items-center gap-2 font-display text-lg font-bold text-[#24272B]">
            <CalendarClock size={18} className="text-[#C62835]" />
            <span>Upcoming Schedules ({schedules.length})</span>
          </h2>
          <p className="mb-0 mt-0.5 text-xs text-[#737980]">
            Showing next {Math.min(schedules.length, 25)} scheduled departures
          </p>
        </div>
      </div>

      {schedules.length === 0 ? (
        <EmptyStateCard
          title="No upcoming schedules"
          subtitle="Create a schedule above to make a coach bookable."
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#E1E4E7] text-left text-xs font-semibold uppercase tracking-[0.4px] text-[#737980]">
                <th className="px-3 py-3">Coach</th>
                <th className="px-3 py-3">Route</th>
                <th className="px-3 py-3">Departure</th>
                <th className="px-3 py-3">Base Fare</th>
                <th className="px-3 py-3">Conductor</th>
                <th className="px-3 py-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {schedules.slice(0, 25).map((s) => {
                const scheduleId = String(s.id);
                const bus = s.bus as Record<string, unknown>;
                const route = s.route as Record<string, Record<string, unknown>>;
                const assignments = (s.assignments as Array<Record<string, unknown>> | undefined) ?? [];
                const activeConductorId = assignments[0]?.conductorId
                  ? String(assignments[0].conductorId)
                  : '';
                return (
                  <tr
                    key={scheduleId}
                    className="border-b border-[#E1E4E7]/70 transition hover:bg-[#F3F4F5]/60 last:border-b-0"
                  >
                    <td className="px-3 py-3.5 font-semibold text-[#24272B]">
                      {String(bus?.name ?? '')}
                    </td>
                    <td className="px-3 py-3.5 text-[#555A60]">
                      <span className="inline-flex items-center gap-1.5">
                        <span>{String(route?.originCity?.name ?? '')}</span>
                        <ArrowRight size={13} className="text-[#AEB3B8]" />
                        <span>{String(route?.destinationCity?.name ?? '')}</span>
                      </span>
                    </td>
                    <td className="px-3 py-3.5 text-[#555A60]">
                      {new Date(String(s.departureTime)).toLocaleString('en-IN')}
                    </td>
                    <td className="px-3 py-3.5 font-bold tabular-nums text-[#24272B]">
                      ₹{Number(s.baseFare ?? 0).toLocaleString('en-IN')}
                    </td>
                    <td className="min-w-[210px] px-3 py-2.5">
                      <CustomSelect
                        value={activeConductorId}
                        onChange={(cid) => onAssignConductor(scheduleId, cid)}
                        placeholder={
                          assigningScheduleId === scheduleId ? 'Assigning...' : 'Assign conductor'
                        }
                        options={conductorOptions}
                      />
                    </td>
                    <td className="px-3 py-3.5">
                      <StatusPill status={String(s.status)} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
