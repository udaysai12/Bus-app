'use client';

import React from 'react';
import { Plus } from 'lucide-react';
import { CustomSelect } from '@/components/ui/CustomSelect';
import { FLEET_FIELD_CLS, ScheduleFormValues } from './types';

interface ScheduleFormCardProps {
  values: ScheduleFormValues;
  buses: Array<Record<string, unknown>>;
  routes: Array<Record<string, unknown>>;
  submitting: boolean;
  onChange: (updater: (prev: ScheduleFormValues) => ScheduleFormValues) => void;
  onRouteChange: (routeId: string) => void;
  onDepartureChange: (departureTime: string) => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function ScheduleFormCard({
  values,
  buses,
  routes,
  submitting,
  onChange,
  onRouteChange,
  onDepartureChange,
  onSubmit,
}: ScheduleFormCardProps) {
  return (
    <form
      className="rounded-[24px] border border-[#E1E4E7] bg-white p-4 sm:p-6"
      onSubmit={onSubmit}
    >
      <div className="mb-5">
        <h2 className="m-0 font-display text-lg font-bold text-[#24272B]">
          Add New Bus Schedule
        </h2>
        <p className="mb-0 mt-0.5 text-xs text-[#737980]">
          Assign an active coach to a route with departure, arrival, and base fare
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
        <CustomSelect
          label="Coach"
          searchable
          searchPlaceholder="Search bus or reg no..."
          value={values.busId}
          onChange={(busId) => onChange((p) => ({ ...p, busId }))}
          placeholder="Select coach"
          options={buses.map((b) => ({
            value: String(b.id),
            label: String(b.name),
            hint: String(b.busNumber),
          }))}
        />

        <CustomSelect
          label="Route"
          searchable
          searchPlaceholder="Search city or route..."
          value={values.routeId}
          onChange={onRouteChange}
          placeholder="Select route"
          options={routes.map((r) => {
            const origin = r.originCity as Record<string, unknown> | undefined;
            const dest = r.destinationCity as Record<string, unknown> | undefined;
            return {
              value: String(r.id),
              label: `${String(origin?.name ?? '')} → ${String(dest?.name ?? '')}`,
              hint: r.distanceKm ? `${String(r.distanceKm)} km` : undefined,
            };
          })}
        />

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#555A60]">
            Departure Time
          </label>
          <input
            type="datetime-local"
            className={FLEET_FIELD_CLS}
            value={values.departureTime}
            onChange={(e) => onDepartureChange(e.target.value)}
            required
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#555A60]">
            Arrival Time
          </label>
          <input
            type="datetime-local"
            className={FLEET_FIELD_CLS}
            value={values.arrivalTime}
            onChange={(e) =>
              onChange((p) => ({ ...p, arrivalTime: e.target.value }))
            }
            required
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#555A60]">
            Base Fare (₹)
          </label>
          <input
            type="number"
            min={100}
            className={FLEET_FIELD_CLS}
            value={values.baseFare}
            onChange={(e) =>
              onChange((p) => ({ ...p, baseFare: e.target.value }))
            }
            required
          />
        </div>
      </div>

      <button
        className="mt-5 inline-flex cursor-pointer items-center gap-2 rounded-full border-0 bg-[#C62835] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#AE1F2B] disabled:opacity-60"
        type="submit"
        disabled={submitting}
      >
        <Plus size={16} />
        <span>{submitting ? 'Scheduling...' : 'Create Schedule'}</span>
      </button>
    </form>
  );
}
