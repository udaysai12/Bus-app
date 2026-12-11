'use client';

import React from 'react';
import {
  Bus,
  CalendarClock,
  IndianRupee,
  TicketCheck,
  Users,
  XCircle,
} from 'lucide-react';

export interface DashboardKpis {
  totalBookings: number;
  totalRevenue: number;
  activeBuses: number;
  totalPassengers: number;
  upcomingJourneys: number;
  cancelledBookings: number;
}

export function DashboardKpiGrid({ kpis }: { kpis: DashboardKpis }) {
  const cards = [
    {
      label: 'Total Revenue',
      value: `₹${kpis.totalRevenue.toLocaleString('en-IN')}`,
      icon: IndianRupee,
      badge: 'bg-[#C62835]/10 text-[#C62835]',
    },
    {
      label: 'Total Bookings',
      value: kpis.totalBookings.toLocaleString('en-IN'),
      icon: TicketCheck,
      badge: 'bg-[#24272B]/8 text-[#24272B]',
    },
    {
      label: 'Active Coaches',
      value: kpis.activeBuses.toLocaleString('en-IN'),
      icon: Bus,
      badge: 'bg-[#23865B]/12 text-[#23865B]',
    },
    {
      label: 'Total Passengers',
      value: kpis.totalPassengers.toLocaleString('en-IN'),
      icon: Users,
      badge: 'bg-[#24272B]/8 text-[#24272B]',
    },
    {
      label: 'Upcoming Journeys',
      value: kpis.upcomingJourneys.toLocaleString('en-IN'),
      icon: CalendarClock,
      badge: 'bg-[#E5A12B]/15 text-[#9A670D]',
    },
    {
      label: 'Cancelled Bookings',
      value: kpis.cancelledBookings.toLocaleString('en-IN'),
      icon: XCircle,
      badge: 'bg-[#D84040]/12 text-[#D84040]',
    },
  ];

  return (
    <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {cards.map(({ label, value, icon: Icon, badge }) => (
        <div
          key={label}
          className="flex items-center justify-between rounded-[22px] border border-[#E1E4E7] bg-white p-5 transition hover:border-[#24272B]/25"
        >
          <div>
            <div className="text-xs font-semibold uppercase tracking-[0.4px] text-[#737980]">
              {label}
            </div>
            <div className="mt-2 font-display text-[28px] font-extrabold tabular-nums text-[#24272B]">
              {value}
            </div>
          </div>
          <div
            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${badge}`}
          >
            <Icon size={22} />
          </div>
        </div>
      ))}
    </section>
  );
}
