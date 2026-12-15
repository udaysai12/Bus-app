'use client';

import React from 'react';
import { Pencil, Star } from 'lucide-react';
import { EmptyStateCard } from '@/components/ui/AppStateViews';

interface ActiveCoachesTableProps {
  buses: Array<Record<string, unknown>>;
  deactivatingId: string | null;
  onEdit: (bus: Record<string, unknown>) => void;
  onDeactivate: (id: string) => void;
}

export function ActiveCoachesTable({
  buses,
  deactivatingId,
  onEdit,
  onDeactivate,
}: ActiveCoachesTableProps) {
  return (
    <section className="rounded-[24px] border border-[#E1E4E7] bg-white p-4 sm:p-6">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="m-0 font-display text-lg font-bold text-[#24272B]">
            Active Coaches ({buses.length})
          </h2>
          <p className="mb-0 mt-0.5 text-xs text-[#737980]">
            Coaches currently available for schedule assignment
          </p>
        </div>
      </div>

      {buses.length === 0 ? (
        <EmptyStateCard
          title="No active coaches"
          subtitle="Register a coach above to start scheduling departures."
        />
      ) : (
        <>
          {/* Mobile card list */}
          <div className="space-y-3 md:hidden">
            {buses.map((b) => {
              const id = String(b.id);
              const operator = b.operator as Record<string, unknown> | undefined;
              const amenities = Array.isArray(b.amenities) ? b.amenities : [];
              return (
                <div
                  key={id}
                  className="rounded-2xl border border-[#E1E4E7] bg-[#FAFAFB] p-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate font-bold text-[#24272B]">
                        {String(b.name)}
                      </div>
                      <div className="mt-0.5 text-xs text-[#737980]">
                        {operator?.name ? String(operator.name) : ''}
                        {b.busModel ? ` · ${String(b.busModel)}` : ''}
                      </div>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#E5A12B]/15 px-2.5 py-0.5 text-xs font-bold text-[#9A670D]">
                      <Star size={12} fill="currentColor" />
                      {String(b.rating)}
                    </span>
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex rounded-full bg-white px-2.5 py-1 font-mono text-[11px] font-bold text-[#24272B] ring-1 ring-[#E1E4E7]">
                      {String(b.busNumber)}
                    </span>
                    {b.serviceNumber ? (
                      <span className="inline-flex rounded-full bg-[#C62835]/10 px-2.5 py-1 font-mono text-[11px] font-bold text-[#C62835]">
                        Svc: {String(b.serviceNumber)}
                      </span>
                    ) : null}
                    <span className="inline-flex rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-[#555A60] ring-1 ring-[#E1E4E7]">
                      {String(b.totalSeats)} seats
                    </span>
                  </div>

                  <div className="mt-2 text-[11px] text-[#737980]">
                    {String(b.category).replaceAll('_', ' ')} · {b.isAc ? 'AC' : 'Non-AC'}
                    {b.womenFriendly ? ' · Women Friendly' : ''}
                    {amenities.length > 0 ? ` · ${amenities.length} amenities` : ''}
                  </div>

                  <div className="mt-3 flex items-center justify-end gap-2 border-t border-[#E1E4E7]/80 pt-2.5">
                    <button
                      type="button"
                      onClick={() => onEdit(b)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#E1E4E7] bg-white px-3 py-1.5 text-xs font-semibold text-[#24272B]"
                    >
                      <Pencil size={12} />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      disabled={deactivatingId === id}
                      onClick={() => onDeactivate(id)}
                      className="cursor-pointer rounded-full border-0 bg-[#24272B] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#C62835] disabled:opacity-60"
                    >
                      {deactivatingId === id ? 'Updating...' : 'Deactivate'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="hidden overflow-x-auto md:block">
            <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#E1E4E7] text-left text-xs font-semibold uppercase tracking-[0.4px] text-[#737980]">
                <th className="px-3 py-3">Coach</th>
                <th className="px-3 py-3">Reg &amp; Service No</th>
                <th className="px-3 py-3">Category &amp; Specs</th>
                <th className="px-3 py-3">Seats</th>
                <th className="px-3 py-3">Rating</th>
                <th className="px-3 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {buses.map((b) => {
                const id = String(b.id);
                const operator = b.operator as Record<string, unknown> | undefined;
                const amenities = Array.isArray(b.amenities) ? b.amenities : [];
                return (
                  <tr
                    key={id}
                    className="border-b border-[#E1E4E7]/70 transition hover:bg-[#F3F4F5]/60 last:border-b-0"
                  >
                    <td className="px-3 py-3.5 align-middle">
                      <div className="font-semibold text-[#24272B]">
                        {String(b.name)}
                      </div>
                      <div className="text-xs text-[#737980]">
                        {operator?.name ? String(operator.name) : ''}
                        {b.busModel ? ` · ${String(b.busModel)}` : ''}
                      </div>
                    </td>
                    <td className="px-3 py-3.5 align-middle">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex rounded-full bg-[#F3F4F5] px-2.5 py-1 font-mono text-xs font-bold text-[#24272B]">
                          {String(b.busNumber)}
                        </span>
                        {b.serviceNumber ? (
                          <span className="inline-flex rounded-full bg-[#C62835]/10 px-2.5 py-1 font-mono text-[11px] font-bold text-[#C62835]">
                            Svc: {String(b.serviceNumber)}
                          </span>
                        ) : null}
                      </div>
                    </td>
                    <td className="px-3 py-3.5 align-middle">
                      <div className="text-xs font-semibold text-[#24272B]">
                        {String(b.category).replaceAll('_', ' ')}
                      </div>
                      <div className="text-[11px] text-[#737980]">
                        {b.isAc ? 'AC' : 'Non-AC'} ·{' '}
                        {String(b.axleType ?? 'SINGLE_AXLE').replaceAll('_', ' ')}
                        {b.womenFriendly ? ' · Women Friendly' : ''}
                        {amenities.length > 0 ? ` · ${amenities.length} amenities` : ''}
                      </div>
                    </td>
                    <td className="px-3 py-3.5 align-middle font-semibold tabular-nums text-[#24272B]">
                      {String(b.totalSeats)} seats
                    </td>
                    <td className="px-3 py-3.5 align-middle">
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#E5A12B]/15 px-2.5 py-0.5 text-xs font-bold text-[#9A670D]">
                        <Star size={12} fill="currentColor" />
                        {String(b.rating)}
                      </span>
                    </td>
                    <td className="px-3 py-3.5 text-right align-middle">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onEdit(b)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#E1E4E7] bg-white px-3 py-1.5 text-xs font-semibold text-[#24272B] transition hover:border-[#24272B]"
                        >
                          <Pencil size={12} />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          disabled={deactivatingId === id}
                          className="cursor-pointer rounded-full border-0 bg-[#24272B] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#C62835] disabled:opacity-60"
                          onClick={() => onDeactivate(id)}
                        >
                          {deactivatingId === id ? 'Updating...' : 'Deactivate'}
                        </button>
                      </div>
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
