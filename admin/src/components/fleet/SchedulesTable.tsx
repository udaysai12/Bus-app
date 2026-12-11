'use client';

import React from 'react';
import { ArrowRight, CalendarClock } from 'lucide-react';
import { EmptyStateCard, StatusPill } from '@/components/ui/AppStateViews';

export function SchedulesTable({
  schedules,
}: {
  schedules: Array<Record<string, unknown>>;
}) {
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
                <th className="px-3 py-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {schedules.slice(0, 25).map((s) => {
                const bus = s.bus as Record<string, unknown>;
                const route = s.route as Record<string, Record<string, unknown>>;
                return (
                  <tr
                    key={String(s.id)}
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
