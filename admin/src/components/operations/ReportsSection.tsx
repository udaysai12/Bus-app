'use client';

import React from 'react';
import { Star } from 'lucide-react';
import { EmptyStateCard, StatusPill } from '@/components/ui/AppStateViews';

interface StatusSummary {
  status: string;
  _count?: { id?: number };
  _sum?: { totalAmount?: number };
}

interface ReportsSectionProps {
  bookingsByStatus: StatusSummary[];
  operatorPerformance: Array<Record<string, unknown>>;
}

export function ReportsSection({
  bookingsByStatus,
  operatorPerformance,
}: ReportsSectionProps) {
  return (
    <div className="space-y-5">
      {bookingsByStatus.length > 0 && (
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {bookingsByStatus.map((row) => (
            <div
              key={row.status}
              className="rounded-[22px] border border-[#E1E4E7] bg-white p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <StatusPill status={row.status} />
                <span className="text-xs font-semibold text-[#737980]">
                  {row._count?.id ?? 0} bookings
                </span>
              </div>
              <div className="mt-3 font-display text-2xl font-extrabold tabular-nums text-[#24272B]">
                ₹{Number(row._sum?.totalAmount ?? 0).toLocaleString('en-IN')}
              </div>
            </div>
          ))}
        </section>
      )}

      <section className="rounded-[24px] border border-[#E1E4E7] bg-white p-4 sm:p-6">
        <div className="mb-4">
          <h2 className="m-0 font-display text-lg font-bold text-[#24272B]">
            Operator Performance Report
          </h2>
          <p className="mb-0 mt-0.5 text-xs text-[#737980]">
            Fleet utilization, confirmed bookings, and net revenue by operator
          </p>
        </div>

        {operatorPerformance.length === 0 ? (
          <EmptyStateCard
            title="No operator metrics yet"
            subtitle="Confirmed bookings per operator will populate this report."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#E1E4E7] text-left text-xs font-semibold uppercase tracking-[0.4px] text-[#737980]">
                  <th className="px-3 py-3">Operator</th>
                  <th className="px-3 py-3">Rating</th>
                  <th className="px-3 py-3 text-right">Fleet Size</th>
                  <th className="px-3 py-3 text-right">Confirmed Bookings</th>
                  <th className="px-3 py-3 text-right">Revenue</th>
                </tr>
              </thead>
              <tbody>
                {operatorPerformance.map((op) => (
                  <tr
                    key={String(op.operatorId)}
                    className="border-b border-[#E1E4E7]/70 transition hover:bg-[#F3F4F5]/60 last:border-b-0"
                  >
                    <td className="px-3 py-3.5 font-semibold text-[#24272B]">
                      {String(op.operatorName)}
                    </td>
                    <td className="px-3 py-3.5">
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#E5A12B]/15 px-2.5 py-0.5 text-xs font-bold text-[#9A670D]">
                        <Star size={12} fill="currentColor" />
                        {String(op.rating)}
                      </span>
                    </td>
                    <td className="px-3 py-3.5 text-right tabular-nums text-[#555A60]">
                      {String(op.totalBuses)} coaches
                    </td>
                    <td className="px-3 py-3.5 text-right font-semibold tabular-nums text-[#24272B]">
                      {String(op.bookingsCount)}
                    </td>
                    <td className="px-3 py-3.5 text-right font-bold tabular-nums text-[#23865B]">
                      ₹{Number(op.revenue ?? 0).toLocaleString('en-IN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
