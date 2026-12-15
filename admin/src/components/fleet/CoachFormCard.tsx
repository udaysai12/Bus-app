'use client';

import React, { useState } from 'react';
import { Check, Pencil, Plus, RotateCcw, Trash2, X } from 'lucide-react';
import { CustomSelect } from '@/components/ui/CustomSelect';
import {
  AMENITY_PRESETS,
  AXLE_TYPES,
  BUS_CATEGORIES,
  CoachFormValues,
  FLEET_FIELD_CLS,
  saveStoredAmenityOptions,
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
  const [newAmenityLabel, setNewAmenityLabel] = useState('');
  const [editingCode, setEditingCode] = useState<string | null>(null);
  const [editingLabel, setEditingLabel] = useState('');

  const amenityOptions =
    values.amenityOptions.length > 0 ? values.amenityOptions : AMENITY_PRESETS;

  const toggleAmenity = (code: string) => {
    onChange((prev) => ({
      ...prev,
      selectedAmenities: prev.selectedAmenities.includes(code)
        ? prev.selectedAmenities.filter((c) => c !== code)
        : [...prev.selectedAmenities, code],
    }));
  };

  const addAmenityOption = () => {
    const label = newAmenityLabel.trim();
    if (!label) return;
    const baseCode = label
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 28) || 'CUSTOM_OPTION';

    const existingCodes = new Set(amenityOptions.map((o) => o.code));
    let code = baseCode;
    let suffix = 2;
    while (existingCodes.has(code)) {
      code = `${baseCode}_${suffix}`;
      suffix += 1;
    }

    const nextOptions = [...amenityOptions, { code, label }];
    saveStoredAmenityOptions(nextOptions);
    onChange((prev) => ({
      ...prev,
      amenityOptions: nextOptions,
      selectedAmenities: prev.selectedAmenities.includes(code)
        ? prev.selectedAmenities
        : [...prev.selectedAmenities, code],
    }));
    setNewAmenityLabel('');
  };

  const startEditOption = (code: string, currentLabel: string) => {
    setEditingCode(code);
    setEditingLabel(currentLabel);
  };

  const saveEditOption = () => {
    const clean = editingLabel.trim();
    if (!editingCode || !clean) return;
    const nextOptions = amenityOptions.map((opt) =>
      opt.code === editingCode ? { ...opt, label: clean } : opt
    );
    saveStoredAmenityOptions(nextOptions);
    onChange((prev) => ({
      ...prev,
      amenityOptions: nextOptions,
    }));
    setEditingCode(null);
    setEditingLabel('');
  };

  const deleteAmenityOption = (code: string) => {
    const nextOptions = amenityOptions.filter((opt) => opt.code !== code);
    saveStoredAmenityOptions(nextOptions);
    if (editingCode === code) {
      setEditingCode(null);
      setEditingLabel('');
    }
    onChange((prev) => ({
      ...prev,
      amenityOptions: nextOptions,
      selectedAmenities: prev.selectedAmenities.filter((c) => c !== code),
    }));
  };

  const resetAmenityDefaults = () => {
    saveStoredAmenityOptions(AMENITY_PRESETS);
    setEditingCode(null);
    setEditingLabel('');
    onChange((prev) => ({
      ...prev,
      amenityOptions: AMENITY_PRESETS,
      selectedAmenities: prev.selectedAmenities.filter((c) =>
        AMENITY_PRESETS.some((p) => p.code === c)
      ),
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
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <label className="block text-xs font-semibold text-[#555A60]">
            Onboard Amenities ({values.selectedAmenities.length} selected)
          </label>
          <button
            type="button"
            onClick={resetAmenityDefaults}
            className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#E1E4E7] bg-[#F8F9FA] px-2.5 py-1 text-[11px] font-semibold text-[#555A60] transition hover:border-[#24272B] hover:text-[#24272B]"
          >
            <RotateCcw size={11} />
            <span>Reset Defaults</span>
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {amenityOptions.map((item) => {
            const active = values.selectedAmenities.includes(item.code);
            return (
              <div
                key={item.code}
                className={`inline-flex items-center overflow-hidden rounded-full border text-xs font-semibold transition ${
                  active
                    ? 'border-[#C62835] bg-[#C62835]/10 text-[#C62835]'
                    : 'border-[#E1E4E7] bg-[#F3F4F5] text-[#555A60]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => toggleAmenity(item.code)}
                  className="inline-flex cursor-pointer items-center gap-1.5 border-0 bg-transparent py-1.5 pl-3 pr-2 text-inherit"
                >
                  {active && <Check size={13} />}
                  <span>{item.label}</span>
                </button>
                <button
                  type="button"
                  onClick={() => startEditOption(item.code, item.label)}
                  title={`Edit ${item.label}`}
                  aria-label={`Edit ${item.label}`}
                  className="inline-flex cursor-pointer items-center justify-center border-0 border-l border-current/15 bg-transparent px-1.5 py-1.5 text-inherit opacity-70 transition hover:opacity-100"
                >
                  <Pencil size={11} />
                </button>
                <button
                  type="button"
                  onClick={() => deleteAmenityOption(item.code)}
                  title={`Delete ${item.label}`}
                  aria-label={`Delete ${item.label}`}
                  className="inline-flex cursor-pointer items-center justify-center border-0 border-l border-current/15 bg-transparent py-1.5 pl-1.5 pr-2.5 text-inherit opacity-70 transition hover:text-[#C62835] hover:opacity-100"
                >
                  <Trash2 size={11} />
                </button>
              </div>
            );
          })}
        </div>

        {editingCode && (
          <div className="mt-2.5 flex flex-wrap items-center gap-2 rounded-2xl border border-[#C62835]/30 bg-[#FFF5F5] p-2.5">
            <span className="text-[11px] font-bold text-[#C62835]">Edit option:</span>
            <input
              type="text"
              value={editingLabel}
              onChange={(e) => setEditingLabel(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  saveEditOption();
                } else if (e.key === 'Escape') {
                  setEditingCode(null);
                  setEditingLabel('');
                }
              }}
              placeholder="Option name"
              className="min-w-0 flex-1 rounded-xl border border-[#E1E4E7] bg-white px-3 py-1.5 text-xs font-medium text-[#24272B] outline-none focus:border-[#C62835]"
            />
            <button
              type="button"
              onClick={saveEditOption}
              disabled={!editingLabel.trim()}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full border-0 bg-[#C62835] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
            >
              <Check size={12} />
              <span>Save</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingCode(null);
                setEditingLabel('');
              }}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#E1E4E7] bg-white px-3 py-1.5 text-xs font-semibold text-[#555A60]"
            >
              <X size={12} />
              <span>Cancel</span>
            </button>
          </div>
        )}

        <div className="mt-2.5 flex flex-col gap-2 sm:flex-row sm:items-center">
          <input
            type="text"
            value={newAmenityLabel}
            onChange={(e) => setNewAmenityLabel(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addAmenityOption();
              }
            }}
            placeholder="Add new option (e.g. Personal TV, SOS Button, Snacks)..."
            className={`${FLEET_FIELD_CLS} sm:flex-1`}
          />
          <button
            type="button"
            onClick={addAmenityOption}
            disabled={!newAmenityLabel.trim()}
            className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-[#24272B] bg-[#24272B] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#C62835] hover:border-[#C62835] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Plus size={14} />
            <span>Add Option</span>
          </button>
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
