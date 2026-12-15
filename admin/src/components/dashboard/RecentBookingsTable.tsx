'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { EmptyStateCard, StatusPill } from '@/components/ui/AppStateViews';

export interface RecentBookingRow {
  id: string;
  pnr: string;
  status: string;
  totalAmount: number;
  schedule: {
    bus: { name: string };
    route: { originCity: { name: string }; destinationCity: { name: string } };
  };
}

export function RecentBookingsTable({
  bookings,
}: {
  bookings: RecentBookingRow[];
}) {
  return (
    <section className="rounded-[24px] border border-[#E1E4E7] bg-white p-4 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="m-0 font-display text-lg font-bold text-[#24272B]">
            Recent Bookings
          </h2>
          <p className="mb-0 mt-0.5 text-xs text-[#737980]">
            Latest passenger reservations across active routes
          </p>
        </div>
        <Link
          href="/operations?tab=bookings"
          className="inline-flex items-center gap-1 text-xs font-bold text-[#C62835] no-underline hover:underline"
        >
          <span>View all bookings</span>
          <ArrowRight size={14} />
        </Link>
      </div>

      {bookings.length === 0 ? (
        <EmptyStateCard
          title="No bookings yet"
          subtitle="New passenger reservations will appear here automatically."
        />
      ) : (
        <>
          <div className="space-y-2.5 md:hidden">
            {bookings.map((b) => (
              <div
                key={b.id}
                className="rounded-2xl border border-[#E1E4E7] bg-[#FAFAFB] p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex rounded-full bg-[#C62835]/10 px-2.5 py-0.5 font-mono text-xs font-bold text-[#C62835]">
                    {b.pnr}
                  </span>
                  <StatusPill status={b.status} />
                </div>
                <div className="mt-2 font-semibold text-[#24272B]">
                  {b.schedule.bus.name}
                </div>
                <div className="mt-1 flex items-center justify-between gap-2 text-xs text-[#555A60]">
                  <span className="inline-flex min-w-0 items-center gap-1 truncate">
                    <span>{b.schedule.route.originCity.name}</span>
                    <ArrowRight size={12} className="shrink-0 text-[#AEB3B8]" />
                    <span>{b.schedule.route.destinationCity.name}</span>
                  </span>
                  <span className="shrink-0 font-bold tabular-nums text-[#24272B]">
                    ₹{b.totalAmount.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div className="hidden overflow-x-auto md:block">
            <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#E1E4E7] text-left text-xs font-semibold uppercase tracking-[0.4px] text-[#737980]">
                <th className="px-3 py-3">PNR</th>
                <th className="px-3 py-3">Coach</th>
                <th className="px-3 py-3">Route</th>
                <th className="px-3 py-3 text-right">Amount</th>
                <th className="px-3 py-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {bookings.map((b) => (
                <tr
                  key={b.id}
                  className="border-b border-[#E1E4E7]/70 transition hover:bg-[#F3F4F5]/60 last:border-b-0"
                >
                  <td className="px-3 py-3.5">
                    <span className="inline-flex rounded-full bg-[#C62835]/10 px-2.5 py-1 font-mono text-xs font-bold text-[#C62835]">
                      {b.pnr}
                    </span>
                  </td>
                  <td className="px-3 py-3.5 font-semibold text-[#24272B]">
                    {b.schedule.bus.name}
                  </td>
                  <td className="px-3 py-3.5 text-[#555A60]">
                    <span className="inline-flex items-center gap-1.5">
                      <span>{b.schedule.route.originCity.name}</span>
                      <ArrowRight size={13} className="text-[#AEB3B8]" />
                      <span>{b.schedule.route.destinationCity.name}</span>
                    </span>
                  </td>
                  <td className="px-3 py-3.5 text-right font-bold tabular-nums text-[#24272B]">
                    ₹{b.totalAmount.toLocaleString('en-IN')}
                  </td>
                  <td className="px-3 py-3.5">
                    <StatusPill status={b.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </>
      )}
    </section>
  );
}
