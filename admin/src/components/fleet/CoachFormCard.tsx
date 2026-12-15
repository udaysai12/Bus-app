'use client';

import React from 'react';
import { Check, Plus, X } from 'lucide-react';
import { CustomSelect } from '@/components/ui/CustomSelect';
import {
  AMENITY_PRESETS,
  AXLE_TYPES,
  BUS_CATEGORIES,
  CoachFormValues,
  FLEET_FIELD_CLS,
} from './types';

interface CoachFormCardProps {
  editingBusId: string | null;
  values: CoachFormValues;
  operators: Array<Record<string, unknown>>;
  layouts: Array<Record<string, unknown>>;
  submitting: boolean;
  onChange: (updater: (prev: CoachFormValues) => CoachFormValues) => void;
  onCategoryChange: (nextCategory: string) => void;
  onLayoutChange: (nextLayoutId: string) => void;
  onCancelEdit: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function CoachFormCard({
  editingBusId,
  values,
  operators,
  layouts,
  submitting,
  onChange,
  onCategoryChange,
  onLayoutChange,
  onCancelEdit,
  onSubmit,
}: CoachFormCardProps) {
  const toggleAmenity = (code: string) => {
    onChange((prev) => ({
      ...prev,
      selectedAmenities: prev.selectedAmenities.includes(code)
        ? prev.selectedAmenities.filter((c) => c !== code)
        : [...prev.selectedAmenities, code],
    }));
  };

  const featureFlags = [
    {
      key: 'ac',
      label: 'AC Coach',
      active: values.isAc,
      toggle: () => onChange((p) => ({ ...p, isAc: !p.isAc })),
    },
    {
      key: 'sleeper',
      label: 'Sleeper',
      active: values.hasSleeper,
      toggle: () => onChange((p) => ({ ...p, hasSleeper: !p.hasSleeper })),
    },
    {
      key: 'seater',
      label: 'Seater',
      active: values.hasSeater,
      toggle: () => onChange((p) => ({ ...p, hasSeater: !p.hasSeater })),
    },
    {
      key: 'women',
      label: 'Women Friendly',
      active: values.womenFriendly,
      toggle: () => onChange((p) => ({ ...p, womenFriendly: !p.womenFriendly })),
    },
    {
      key: 'womenAdjacency',
      label: 'Adjacency Guard',
      active: values.womenAdjacencyRestricted,
      toggle: () =>
        onChange((p) => ({
          ...p,
          womenAdjacencyRestricted: !p.womenAdjacencyRestricted,
        })),
    },
    {
      key: 'womenCompanion',
      label: 'Companion Exception',
      active: values.womenAllowCompanionBooking,
      toggle: () =>
        onChange((p) => ({
          ...p,
          womenAllowCompanionBooking: !p.womenAllowCompanionBooking,
        })),
    },
    {
      key: 'womenPrefReq',
      label: 'Require Safety Pref',
      active: values.womenPreferenceRequired,
      toggle: () =>
        onChange((p) => ({
          ...p,
          womenPreferenceRequired: !p.womenPreferenceRequired,
        })),
    },
    {
      key: 'active',
      label: 'Active',
      active: values.isActive,
      toggle: () => onChange((p) => ({ ...p, isActive: !p.isActive })),
    },
  ];

  return (
    <form
      className="rounded-[24px] border border-[#E1E4E7] bg-white p-4 sm:p-6"
      onSubmit={onSubmit}
    >
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="m-0 font-display text-lg font-bold text-[#24272B]">
            {editingBusId ? 'Edit Coach Details' : 'Register New Coach'}
          </h2>
          <p className="mb-0 mt-0.5 text-xs text-[#737980]">
            {editingBusId
              ? 'Update specifications, operator, layout, or policies for this coach'
              : 'Enter complete coach specifications, amenities, and boarding policies'}
          </p>
        </div>

        {editingBusId && (
          <button
            type="button"
            onClick={onCancelEdit}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#E1E4E7] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#555A60] hover:border-[#24272B] hover:text-[#24272B]"
          >
            <X size={14} />
            <span>Cancel Edit</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#555A60]">
            Coach Name
          </label>
          <input
            className={FLEET_FIELD_CLS}
            placeholder="e.g. Garuda Luxury Sleeper"
            value={values.name}
            onChange={(e) => onChange((p) => ({ ...p, name: e.target.value }))}
            required
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#555A60]">
            Registration Number *
          </label>
          <input
            className={FLEET_FIELD_CLS}
            placeholder="e.g. TS09LSD8899"
            value={values.busNumber}
            onChange={(e) =>
              onChange((p) => ({ ...p, busNumber: e.target.value }))
            }
            required
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#555A60]">
            Service Number
          </label>
          <input
            className={FLEET_FIELD_CLS}
            placeholder="e.g. LSD-101 / SVC-809"
            value={values.serviceNumber}
            onChange={(e) =>
              onChange((p) => ({ ...p, serviceNumber: e.target.value }))
            }
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#555A60]">
            Coach Make / Model
          </label>
          <input
            className={FLEET_FIELD_CLS}
            placeholder="e.g. Volvo B11R Multi-Axle"
            value={values.busModel}
            onChange={(e) =>
              onChange((p) => ({ ...p, busModel: e.target.value }))
            }
          />
        </div>

        <CustomSelect
          label="Operator"
          searchable
          searchPlaceholder="Search operator..."
          value={values.operatorId}
          onChange={(operatorId) => onChange((p) => ({ ...p, operatorId }))}
          placeholder="Select operator"
          options={operators.map((o) => ({
            value: String(o.id),
            label: String(o.name),
            hint: o.rating ? `${String(o.rating)} ★` : undefined,
          }))}
        />

        <CustomSelect
          label="Seat Layout"
          searchable
          searchPlaceholder="Search seat layout..."
          value={values.seatLayoutId}
          onChange={onLayoutChange}
          placeholder="Select seat layout"
          options={layouts.map((l) => {
            const countObj = l._count as { seats?: number } | undefined;
            const seats =
              typeof countObj?.seats === 'number'
                ? countObj.seats
                : Array.isArray(l.seats)
                  ? l.seats.length
                  : 0;
            return {
              value: String(l.id),
              label: String(l.name),
              hint: seats > 0 ? `${seats} seats` : undefined,
            };
          })}
        />

        <CustomSelect
          label="Bus Category"
          value={values.category}
          onChange={onCategoryChange}
          options={BUS_CATEGORIES}
        />

        <CustomSelect
          label="Axle Type"
          value={values.axleType}
          onChange={(axleType) => onChange((p) => ({ ...p, axleType }))}
          options={AXLE_TYPES}
        />

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#555A60]">
            Total Seats
          </label>
          <input
            type="number"
            min={10}
            max={80}
            className={FLEET_FIELD_CLS}
            value={values.totalSeats}
            onChange={(e) =>
              onChange((p) => ({ ...p, totalSeats: e.target.value }))
            }
            required
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#555A60]">
            Rating (1.0 - 5.0)
          </label>
          <input
            type="number"
            step="0.1"
            min={1}
            max={5}
            className={FLEET_FIELD_CLS}
            value={values.rating}
            onChange={(e) =>
              onChange((p) => ({ ...p, rating: e.target.value }))
            }
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#555A60]">
            GPS Tracker / Device ID
          </label>
          <input
            className={FLEET_FIELD_CLS}
            placeholder="e.g. GPS-TS09-8899"
            value={values.gpsDeviceId}
            onChange={(e) =>
              onChange((p) => ({ ...p, gpsDeviceId: e.target.value }))
            }
          />
        </div>

        <div className="sm:col-span-2">
          <label className="mb-1.5 block text-xs font-semibold text-[#555A60]">
            Coach Description / Highlights
          </label>
          <input
            className={FLEET_FIELD_CLS}
            placeholder="e.g. Express overnight coach with charging ports, clean linen & zero-stop express corridor"
            value={values.description}
            onChange={(e) =>
              onChange((p) => ({ ...p, description: e.target.value }))
            }
          />
        </div>

        <div className="sm:col-span-2 lg:col-span-4">
          <label className="mb-1.5 block text-xs font-semibold text-[#555A60]">
            Coach Configuration
          </label>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {featureFlags.map((flag) => (
              <button
                key={flag.key}
                type="button"
                onClick={flag.toggle}
                className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                  flag.active
                    ? 'border-[#24272B] bg-[#24272B] text-white'
                    : 'border-[#E1E4E7] bg-[#F3F4F5] text-[#555A60] hover:border-[#AEB3B8]'
                }`}
              >
                {flag.active && <Check size={12} />}
                <span>{flag.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-4">
        <label className="mb-2 block text-xs font-semibold text-[#555A60]">
          Onboard Amenities
        </label>
        <div className="flex flex-wrap gap-2">
          {AMENITY_PRESETS.map((item) => {
            const active = values.selectedAmenities.includes(item.code);
            return (
              <button
                key={item.code}
                type="button"
                onClick={() => toggleAmenity(item.code)}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'border-[#C62835] bg-[#C62835]/10 text-[#C62835]'
                    : 'border-[#E1E4E7] bg-[#F3F4F5] text-[#555A60] hover:border-[#AEB3B8]'
                }`}
              >
                {active && <Check size={13} />}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3.5 md:grid-cols-3">
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#555A60]">
            Cancellation Policy
          </label>
          <input
            className={FLEET_FIELD_CLS}
            placeholder="e.g. 90% refund >24h before departure"
            value={values.cancellationPolicy}
            onChange={(e) =>
              onChange((p) => ({ ...p, cancellationPolicy: e.target.value }))
            }
          />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#555A60]">
            Passenger Policy
          </label>
          <input
            className={FLEET_FIELD_CLS}
            placeholder="e.g. Arrive 15 mins early; carry valid Govt ID"
            value={values.passengerPolicy}
            onChange={(e) =>
              onChange((p) => ({ ...p, passengerPolicy: e.target.value }))
            }
          />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#555A60]">
            Luggage Policy
          </label>
          <input
            className={FLEET_FIELD_CLS}
            placeholder="e.g. 1 cabin bag + 15kg check-in luggage free"
            value={values.luggagePolicy}
            onChange={(e) =>
              onChange((p) => ({ ...p, luggagePolicy: e.target.value }))
            }
          />
        </div>
      </div>

      <div className="mt-5 flex items-center gap-3">
        <button
          className="inline-flex cursor-pointer items-center gap-2 rounded-full border-0 bg-[#C62835] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#AE1F2B] disabled:opacity-60"
          type="submit"
          disabled={submitting}
        >
          {editingBusId ? <Check size={16} /> : <Plus size={16} />}
          <span>
            {submitting
              ? 'Saving...'
              : editingBusId
                ? 'Save Coach Changes'
                : 'Add Coach'}
          </span>
        </button>
      </div>
    </form>
  );
}
