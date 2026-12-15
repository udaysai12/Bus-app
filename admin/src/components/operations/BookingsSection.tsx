'use client';

import React from 'react';
import { ArrowRight, Search } from 'lucide-react';
import { EmptyStateCard, StatusPill } from '@/components/ui/AppStateViews';

export type BookingFilter = 'ALL' | 'CONFIRMED' | 'PENDING_PAYMENT' | 'CANCELLED';

interface BookingsSectionProps {
  bookings: Array<Record<string, unknown>>;
  statusFilter: BookingFilter;
  pnrQuery: string;
  cancellingId: string | null;
  onFilterChange: (filter: BookingFilter) => void;
  onPnrQueryChange: (query: string) => void;
  onSearch: () => void;
  onCancelBooking: (bookingId: string) => void;
}

export function BookingsSection({
  bookings,
  statusFilter,
  pnrQuery,
  cancellingId,
  onFilterChange,
  onPnrQueryChange,
  onSearch,
  onCancelBooking,
}: BookingsSectionProps) {
  const filteredBookings =
    statusFilter === 'ALL'
      ? bookings
      : bookings.filter((b) => String(b.status) === statusFilter);

  const filterTabs: Array<{ key: BookingFilter; label: string }> = [
    { key: 'ALL', label: `All (${bookings.length})` },
    { key: 'CONFIRMED', label: 'Confirmed' },
    { key: 'PENDING_PAYMENT', label: 'Pending' },
    { key: 'CANCELLED', label: 'Cancelled' },
  ];

  return (
    <section className="rounded-[24px] border border-[#E1E4E7] bg-white p-4 sm:p-6">
      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
          {filterTabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => onFilterChange(tab.key)}
              className={`cursor-pointer rounded-xl border-0 px-3.5 py-2 text-center text-xs font-semibold transition sm:rounded-full ${
                statusFilter === tab.key
                  ? 'bg-[#24272B] text-white'
                  : 'bg-[#F3F4F5] text-[#555A60] hover:bg-[#E1E4E7]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <form
          className="flex w-full items-center gap-2 lg:w-auto lg:min-w-[340px]"
          onSubmit={(e) => {
            e.preventDefault();
            onSearch();
          }}
        >
          <div className="flex flex-1 items-center gap-2 rounded-full border-[1.5px] border-transparent bg-[#F3F4F5] px-4 focus-within:border-[#24272B]">
            <Search size={15} className="shrink-0 text-[#737980]" />
            <input
              className="w-full border-0 bg-transparent py-2.5 text-sm text-[#24272B] outline-none placeholder:text-[#737980]"
              placeholder="Search by PNR (e.g. LSD...)"
              value={pnrQuery}
              onChange={(e) => onPnrQueryChange(e.target.value)}
            />
          </div>
          <button
            type="submit"
            className="shrink-0 cursor-pointer rounded-full border-0 bg-[#24272B] px-4 py-2.5 text-xs font-semibold text-white transition hover:opacity-90"
          >
            Search
          </button>
        </form>
      </div>

      {filteredBookings.length === 0 ? (
        <EmptyStateCard
          title="No matching bookings"
          subtitle="Try clearing the PNR search or switching the booking status filter."
        />
      ) : (
        <>
          <div className="space-y-3 md:hidden">
            {filteredBookings.map((b) => {
              const id = String(b.id);
              const user = b.user as Record<string, unknown> | undefined;
              const profile = user?.profile as Record<string, unknown> | undefined;
              const schedule = b.schedule as Record<string, unknown> | undefined;
              const bus = schedule?.bus as Record<string, unknown> | undefined;
              const route = schedule?.route as
                | Record<string, Record<string, unknown>>
                | undefined;
              const seats = (b.seats as Array<unknown> | undefined) ?? [];

              return (
                <div
                  key={id}
                  className="space-y-2.5 rounded-2xl border border-[#E1E4E7] bg-[#FAFAFB] p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex rounded-full bg-[#C62835]/10 px-2.5 py-0.5 font-mono text-xs font-bold text-[#C62835]">
                      {String(b.pnr)}
                    </span>
                    <StatusPill status={String(b.status)} />
                  </div>
                  <div>
                    <div className="font-semibold text-[#24272B]">
                      {String(profile?.fullName ?? 'Guest Traveler')}
                    </div>
                    <div className="truncate text-xs text-[#737980]">
                      {String(b.contactEmail || b.contactPhone || '')}
                    </div>
                  </div>
                  <div className="rounded-xl bg-white px-3 py-2 text-xs ring-1 ring-[#E1E4E7]/80">
                    <div className="font-semibold text-[#24272B]">
                      {String(bus?.name ?? 'Coach')}
                      {seats.length > 0 ? ` · ${seats.length} seat(s)` : ''}
                    </div>
                    {route && (
                      <div className="mt-0.5 inline-flex items-center gap-1 text-[#737980]">
                        <span>{String(route.originCity?.name ?? '')}</span>
                        <ArrowRight size={12} className="text-[#AEB3B8]" />
                        <span>{String(route.destinationCity?.name ?? '')}</span>
                      </div>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="text-sm font-extrabold tabular-nums text-[#24272B]">
                      ₹{Number(b.totalAmount ?? 0).toLocaleString('en-IN')}
                    </span>
                    {b.status === 'CONFIRMED' && (
                      <button
                        type="button"
                        disabled={cancellingId === id}
                        className="cursor-pointer rounded-full border-0 bg-[#C62835] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#AE1F2B] disabled:opacity-60"
                        onClick={() => onCancelBooking(id)}
                      >
                        {cancellingId === id ? 'Cancelling...' : 'Cancel & Refund'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="hidden overflow-x-auto md:block">
            <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#E1E4E7] text-left text-xs font-semibold uppercase tracking-[0.4px] text-[#737980]">
                <th className="px-3 py-3">PNR</th>
                <th className="px-3 py-3">Traveler</th>
                <th className="px-3 py-3">Coach &amp; Route</th>
                <th className="px-3 py-3 text-right">Amount</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredBookings.map((b) => {
                const id = String(b.id);
                const user = b.user as Record<string, unknown> | undefined;
                const profile = user?.profile as Record<string, unknown> | undefined;
                const schedule = b.schedule as Record<string, unknown> | undefined;
                const bus = schedule?.bus as Record<string, unknown> | undefined;
                const route = schedule?.route as
                  | Record<string, Record<string, unknown>>
                  | undefined;
                const seats = (b.seats as Array<unknown> | undefined) ?? [];

                return (
                  <tr
                    key={id}
                    className="border-b border-[#E1E4E7]/70 transition hover:bg-[#F3F4F5]/60 last:border-b-0"
                  >
                    <td className="px-3 py-3.5 align-middle">
                      <span className="inline-flex rounded-full bg-[#C62835]/10 px-2.5 py-1 font-mono text-xs font-bold text-[#C62835]">
                        {String(b.pnr)}
                      </span>
                    </td>
                    <td className="px-3 py-3.5 align-middle">
                      <div className="font-semibold text-[#24272B]">
                        {String(profile?.fullName ?? 'Guest Traveler')}
                      </div>
                      <div className="text-xs text-[#737980]">
                        {String(b.contactEmail || b.contactPhone || '')}
                      </div>
                    </td>
                    <td className="px-3 py-3.5 align-middle">
                      <div className="font-medium text-[#24272B]">
                        {String(bus?.name ?? 'Coach')}
                        {seats.length > 0 ? ` · ${seats.length} seat(s)` : ''}
                      </div>
                      {route && (
                        <div className="mt-0.5 inline-flex items-center gap-1 text-xs text-[#737980]">
                          <span>{String(route.originCity?.name ?? '')}</span>
                          <ArrowRight size={12} className="text-[#AEB3B8]" />
                          <span>{String(route.destinationCity?.name ?? '')}</span>
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-3.5 text-right align-middle font-bold tabular-nums text-[#24272B]">
                      ₹{Number(b.totalAmount ?? 0).toLocaleString('en-IN')}
                    </td>
                    <td className="px-3 py-3.5 align-middle">
                      <StatusPill status={String(b.status)} />
                    </td>
                    <td className="px-3 py-3.5 text-right align-middle">
                      {b.status === 'CONFIRMED' ? (
                        <button
                          type="button"
                          disabled={cancellingId === id}
                          className="cursor-pointer rounded-full border-0 bg-[#C62835] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#AE1F2B] disabled:opacity-60"
                          onClick={() => onCancelBooking(id)}
                        >
                          {cancellingId === id ? 'Cancelling...' : 'Cancel & Refund'}
                        </button>
                      ) : (
                        <span className="text-xs text-[#AEB3B8]">—</span>
                      )}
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
