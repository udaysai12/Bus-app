'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  History,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { apiClient } from '@/lib/apiClient';
import { CustomSelect } from '@/components/ui/CustomSelect';
import { FLEET_FIELD_CLS } from './types';

interface SeatItem {
  id: string;
  seatNumber: string;
  deck: string;
  row: number;
  column: number;
  seatType: string;
  berthType: string;
  objectType: string;
  genderRestriction: string;
}

interface SafetyBus {
  id: string;
  name: string;
  busNumber: string;
  serviceNumber?: string | null;
  womenFriendly: boolean;
  womenAdjacencyRestricted: boolean;
  womenAllowCompanionBooking: boolean;
  womenPreferenceRequired: boolean;
  operator?: { id: string; name: string };
  seatLayout?: {
    id: string;
    name: string;
    totalDecks: number;
    rows: number;
    columns: number;
    seats: SeatItem[];
  };
}

interface SafetySchedule {
  id: string;
  busId: string;
  departureTime: string;
  arrivalTime: string;
  womenSafetyEnabled: boolean | null;
  womenAdjacencyRestricted: boolean | null;
  womenAllowCompanionBooking: boolean | null;
  womenPreferenceRequired: boolean | null;
  bus: {
    id: string;
    name: string;
    busNumber: string;
    womenFriendly: boolean;
    womenAdjacencyRestricted: boolean;
    womenAllowCompanionBooking: boolean;
    womenPreferenceRequired: boolean;
  };
  route: {
    originCity: { name: string };
    destinationCity: { name: string };
  };
}

interface SafetyBooking {
  id: string;
  pnr: string;
  bookingRef: string;
  status: string;
  safetyPreference: string | null;
  isCompanionBooking: boolean;
  safetyOverrideReason: string | null;
  createdAt: string;
  contactPhone: string;
  schedule: {
    id: string;
    departureTime: string;
    bus: { name: string; busNumber: string };
    route: {
      originCity: { name: string };
      destinationCity: { name: string };
    };
  };
  passengers: Array<{ fullName: string; gender: string }>;
  seats: Array<{ seat: { seatNumber: string } }>;
}

interface SafetyAuditLog {
  id: string;
  action: string;
  entity: string;
  entityId: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
  adminUser?: {
    user?: {
      email?: string | null;
      profile?: { fullName?: string | null } | null;
    } | null;
  } | null;
}

type TriStateValue = 'INHERIT' | 'ENABLED' | 'DISABLED';

function toTriState(value: boolean | null | undefined): TriStateValue {
  if (value === null || value === undefined) return 'INHERIT';
  return value ? 'ENABLED' : 'DISABLED';
}

function fromTriState(value: TriStateValue): boolean | null {
  if (value === 'INHERIT') return null;
  return value === 'ENABLED';
}

interface WomenSafetyPanelProps {
  onNotify?: (tone: 'success' | 'error', text: string) => void;
}

export function WomenSafetyPanel({ onNotify }: WomenSafetyPanelProps) {
  const [loading, setLoading] = useState(true);
  const [buses, setBuses] = useState<SafetyBus[]>([]);
  const [schedules, setSchedules] = useState<SafetySchedule[]>([]);
  const [safetyBookings, setSafetyBookings] = useState<SafetyBooking[]>([]);
  const [auditLogs, setAuditLogs] = useState<SafetyAuditLog[]>([]);

  const [selectedBusId, setSelectedBusId] = useState<string>('');
  const [womenFriendly, setWomenFriendly] = useState(true);
  const [adjacencyRestricted, setAdjacencyRestricted] = useState(true);
  const [allowCompanion, setAllowCompanion] = useState(true);
  const [preferenceRequired, setPreferenceRequired] = useState(false);
  const [reservedSeatIds, setReservedSeatIds] = useState<string[]>([]);
  const [savingBus, setSavingBus] = useState(false);

  const [selectedScheduleId, setSelectedScheduleId] = useState<string>('');
  const [tripEnabled, setTripEnabled] = useState<TriStateValue>('INHERIT');
  const [tripAdjacency, setTripAdjacency] = useState<TriStateValue>('INHERIT');
  const [tripCompanion, setTripCompanion] = useState<TriStateValue>('INHERIT');
  const [tripPrefReq, setTripPrefReq] = useState<TriStateValue>('INHERIT');
  const [savingTrip, setSavingTrip] = useState(false);

  const [overrideAction, setOverrideAction] = useState<
    | 'APPROVE_BOOKING_OVERRIDE'
    | 'MARK_SEAT_WOMEN_RESERVED'
    | 'CLEAR_SEAT_WOMEN_RESERVED'
    | 'RELEASE_SEAT_BLOCKS'
  >('APPROVE_BOOKING_OVERRIDE');
  const [overrideBookingId, setOverrideBookingId] = useState('');
  const [overrideSeatId, setOverrideSeatId] = useState('');
  const [overrideReason, setOverrideReason] = useState('');
  const [savingOverride, setSavingOverride] = useState(false);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/admin/women-safety/overview');
      const data = res.data.data as {
        buses: SafetyBus[];
        schedules: SafetySchedule[];
        safetyBookings: SafetyBooking[];
        auditLogs: SafetyAuditLog[];
      };
      const busList = data.buses ?? [];
      const schList = data.schedules ?? [];
      setBuses(busList);
      setSchedules(schList);
      setSafetyBookings(data.safetyBookings ?? []);
      setAuditLogs(data.auditLogs ?? []);

      if (busList.length > 0 && !busList.some((b) => b.id === selectedBusId)) {
        const first = busList[0];
        setSelectedBusId(first.id);
        setWomenFriendly(first.womenFriendly);
        setAdjacencyRestricted(first.womenAdjacencyRestricted);
        setAllowCompanion(first.womenAllowCompanionBooking);
        setPreferenceRequired(first.womenPreferenceRequired);
        setReservedSeatIds(
          (first.seatLayout?.seats ?? [])
            .filter((s) => s.objectType === 'SEAT' && s.genderRestriction === 'FEMALE_ONLY')
            .map((s) => s.id)
        );
      }
      if (schList.length > 0 && !schList.some((s) => s.id === selectedScheduleId)) {
        const firstSch = schList[0];
        setSelectedScheduleId(firstSch.id);
        setTripEnabled(toTriState(firstSch.womenSafetyEnabled));
        setTripAdjacency(toTriState(firstSch.womenAdjacencyRestricted));
        setTripCompanion(toTriState(firstSch.womenAllowCompanionBooking));
        setTripPrefReq(toTriState(firstSch.womenPreferenceRequired));
      }
    } catch {
      onNotify?.('error', 'Failed to load Women Safety settings.');
    } finally {
      setLoading(false);
    }
  }, [onNotify, selectedBusId, selectedScheduleId]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const selectedBus = useMemo(
    () => buses.find((b) => b.id === selectedBusId) ?? null,
    [buses, selectedBusId]
  );

  const selectedSchedule = useMemo(
    () => schedules.find((s) => s.id === selectedScheduleId) ?? null,
    [schedules, selectedScheduleId]
  );

  const handleSelectBus = (busId: string) => {
    setSelectedBusId(busId);
    const bus = buses.find((b) => b.id === busId);
    if (!bus) return;
    setWomenFriendly(bus.womenFriendly);
    setAdjacencyRestricted(bus.womenAdjacencyRestricted);
    setAllowCompanion(bus.womenAllowCompanionBooking);
    setPreferenceRequired(bus.womenPreferenceRequired);
    setReservedSeatIds(
      (bus.seatLayout?.seats ?? [])
        .filter((s) => s.objectType === 'SEAT' && s.genderRestriction === 'FEMALE_ONLY')
        .map((s) => s.id)
    );
  };

  const handleSelectSchedule = (scheduleId: string) => {
    setSelectedScheduleId(scheduleId);
    const sch = schedules.find((s) => s.id === scheduleId);
    if (!sch) return;
    setTripEnabled(toTriState(sch.womenSafetyEnabled));
    setTripAdjacency(toTriState(sch.womenAdjacencyRestricted));
    setTripCompanion(toTriState(sch.womenAllowCompanionBooking));
    setTripPrefReq(toTriState(sch.womenPreferenceRequired));
  };

  const toggleReservedSeat = (seatId: string) => {
    setReservedSeatIds((prev) =>
      prev.includes(seatId) ? prev.filter((id) => id !== seatId) : [...prev, seatId]
    );
  };

  const saveBusPolicy = async () => {
    if (!selectedBus) return;
    setSavingBus(true);
    try {
      await apiClient.patch(`/admin/buses/${selectedBus.id}/women-safety`, {
        womenFriendly,
        womenAdjacencyRestricted: adjacencyRestricted,
        womenAllowCompanionBooking: allowCompanion,
        womenPreferenceRequired: preferenceRequired,
        womenReservedSeatIds: reservedSeatIds,
      });
      onNotify?.(
        'success',
        `Saved Women Safety settings & ${reservedSeatIds.length} women-reserved seat(s) for ${selectedBus.busNumber}.`
      );
      await loadOverview();
    } catch {
      onNotify?.('error', 'Failed to update bus Women Safety settings.');
    } finally {
      setSavingBus(false);
    }
  };

  const saveSchedulePolicy = async () => {
    if (!selectedSchedule) return;
    setSavingTrip(true);
    try {
      await apiClient.patch(`/admin/schedules/${selectedSchedule.id}/women-safety`, {
        womenSafetyEnabled: fromTriState(tripEnabled),
        womenAdjacencyRestricted: fromTriState(tripAdjacency),
        womenAllowCompanionBooking: fromTriState(tripCompanion),
        womenPreferenceRequired: fromTriState(tripPrefReq),
      });
      onNotify?.('success', 'Saved trip-level Women Safety overrides.');
      await loadOverview();
    } catch {
      onNotify?.('error', 'Failed to save trip-level overrides.');
    } finally {
      setSavingTrip(false);
    }
  };

  const submitOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSchedule) return;
    if (overrideReason.trim().length < 5) {
      onNotify?.('error', 'Provide an authorization reason (minimum 5 characters).');
      return;
    }
    setSavingOverride(true);
    try {
      await apiClient.post(
        `/admin/schedules/${selectedSchedule.id}/women-safety-override`,
        {
          actionType: overrideAction,
          bookingId: overrideAction === 'APPROVE_BOOKING_OVERRIDE' ? overrideBookingId : undefined,
          seatId: overrideAction !== 'APPROVE_BOOKING_OVERRIDE' ? overrideSeatId : undefined,
          reason: overrideReason.trim(),
        }
      );
      onNotify?.('success', 'Authorized override applied and recorded in Audit Log.');
      setOverrideReason('');
      await loadOverview();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Failed to apply authorized override.';
      onNotify?.('error', msg);
    } finally {
      setSavingOverride(false);
    }
  };

  const decks = useMemo(() => {
    const seats = selectedBus?.seatLayout?.seats ?? [];
    const grouped = new Map<string, SeatItem[]>();
    for (const s of seats) {
      const key = s.deck || 'LOWER';
      if (!grouped.has(key)) grouped.set(key, []);
      grouped.get(key)!.push(s);
    }
    return Array.from(grouped.entries());
  }, [selectedBus]);

  const busSeatsForSchedule = useMemo(() => {
    if (!selectedSchedule) return [];
    const bus = buses.find((b) => b.id === selectedSchedule.busId);
    return (bus?.seatLayout?.seats ?? []).filter((s) => s.objectType === 'SEAT');
  }, [buses, selectedSchedule]);

  if (loading && buses.length === 0) {
    return (
      <div className="rounded-3xl bg-white p-8 text-center text-sm text-[#555A60] shadow-sm">
        Loading Women Safety policy controls...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 1. Per-Bus Policy + Women-Reserved Seat Picker */}
      <section className="min-w-0 rounded-3xl bg-white p-4 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#ECEDEF] pb-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FDF2F8] px-3 py-1 text-[11px] font-bold text-[#BE185D]">
              <ShieldCheck size={13} />
              <span>COACH SAFETY POLICY &amp; WOMEN-RESERVED SEATS</span>
            </div>
            <h2 className="mt-2 text-lg font-extrabold text-[#24272B]">
              Per-Coach Women Safety Configuration
            </h2>
            <p className="text-xs text-[#555A60]">
              Configure default safety rules and designate Women-Reserved (`FEMALE_ONLY`) seats on each coach layout.
            </p>
          </div>
          <button
            type="button"
            onClick={() => loadOverview()}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#E1E4E7] bg-[#F3F4F5] px-3.5 py-2 text-xs font-semibold text-[#24272B] hover:bg-[#E7E9EC]"
          >
            <RefreshCw size={13} />
            <span>Reload Safety Data</span>
          </button>
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-12">
          <div className="min-w-0 space-y-4 lg:col-span-5">
            <CustomSelect
              label="Select Coach"
              searchable
              searchPlaceholder="Search bus name or number..."
              value={selectedBusId}
              onChange={handleSelectBus}
              options={buses.map((b) => ({
                value: b.id,
                label: `${b.name} (${b.busNumber})`,
                hint: b.operator?.name,
              }))}
            />

            <div className="space-y-2.5 rounded-2xl bg-[#F8F9FA] p-4">
              {[
                {
                  label: 'Enable Women-Friendly Safety System',
                  desc: 'Show female indicators, reserved badges, and preference suggestions.',
                  value: womenFriendly,
                  onChange: setWomenFriendly,
                },
                {
                  label: 'Restrict Unrelated Male Adjacent to Female',
                  desc: 'Prevent unrelated male passengers from locking seats adjacent to females.',
                  value: adjacencyRestricted,
                  onChange: setAdjacencyRestricted,
                },
                {
                  label: 'Allow Family / Companion Booking Exception',
                  desc: 'Allow linked female + male companions travelling together to sit adjacent.',
                  value: allowCompanion,
                  onChange: setAllowCompanion,
                },
                {
                  label: 'Require Female Safety Preference Selection',
                  desc: 'Require choosing a preference before payment when seats matching preference exist.',
                  value: preferenceRequired,
                  onChange: setPreferenceRequired,
                },
              ].map((item) => (
                <label
                  key={item.label}
                  className="flex cursor-pointer items-start justify-between gap-3 rounded-xl bg-white p-3 shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
                >
                  <div>
                    <div className="text-xs font-bold text-[#24272B]">{item.label}</div>
                    <div className="mt-0.5 text-[11px] text-[#6B7280]">{item.desc}</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={item.value}
                    onChange={(e) => item.onChange(e.target.checked)}
                    className="mt-1 h-4 w-4 cursor-pointer accent-[#BE185D]"
                  />
                </label>
              ))}
            </div>

            <button
              type="button"
              disabled={savingBus || !selectedBus}
              onClick={saveBusPolicy}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full border-0 bg-[#24272B] px-5 py-3 text-xs font-bold text-white transition hover:opacity-90 disabled:opacity-60"
            >
              <Check size={15} />
              <span>
                {savingBus
                  ? 'Saving Coach Policy...'
                  : `Save Coach Policy (${reservedSeatIds.length} Reserved Seats)`}
              </span>
            </button>
          </div>

          <div className="min-w-0 rounded-2xl border border-[#ECEDEF] bg-[#FAFAFB] p-3.5 sm:p-4 lg:col-span-7">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-extrabold text-[#24272B]">
                  Women-Reserved Seat Map — {selectedBus?.seatLayout?.name ?? 'Layout'}
                </div>
                <div className="text-[11px] text-[#6B7280]">
                  Click any seat to toggle Women-Reserved (`FEMALE_ONLY`) status, then save coach policy.
                </div>
              </div>
              <div className="flex items-center gap-3 text-[11px] font-semibold">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded bg-[#FBCFE8] ring-1 ring-[#DB2777]" />
                  Women Reserved
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded bg-white ring-1 ring-[#D1D5DB]" />
                  Open Seat
                </span>
              </div>
            </div>

            {decks.length === 0 ? (
              <div className="py-10 text-center text-xs text-[#6B7280]">
                No seats configured on this coach layout.
              </div>
            ) : (
              <div className="space-y-4">
                {decks.map(([deckName, deckSeats]) => {
                  const maxRow = Math.max(0, ...deckSeats.map((s) => s.row));
                  const maxCol = Math.max(0, ...deckSeats.map((s) => s.column));
                  const gridMap = new Map(
                    deckSeats.map((s) => [`${s.row}:${s.column}`, s])
                  );
                  return (
                    <div key={deckName} className="rounded-xl bg-white p-3 shadow-xs">
                      <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">
                        {deckName} DECK
                      </div>
                      <div className="overflow-x-auto pb-1">
                        <div
                          className="grid min-w-[240px] gap-1.5"
                          style={{
                            gridTemplateColumns: `repeat(${maxCol + 1}, minmax(44px, 1fr))`,
                          }}
                        >
                        {Array.from({ length: maxRow + 1 }).flatMap((_, r) =>
                          Array.from({ length: maxCol + 1 }).map((__, c) => {
                            const s = gridMap.get(`${r}:${c}`);
                            if (!s || s.objectType !== 'SEAT') {
                              return <div key={`${r}-${c}`} className="h-9" />;
                            }
                            const isReserved = reservedSeatIds.includes(s.id);
                            return (
                              <button
                                key={s.id}
                                type="button"
                                onClick={() => toggleReservedSeat(s.id)}
                                title={`Seat ${s.seatNumber} (${s.berthType})`}
                                className={`h-9 cursor-pointer rounded-lg border text-[11px] font-bold transition ${
                                  isReserved
                                    ? 'border-[#DB2777] bg-[#FCE7F3] text-[#9D174D]'
                                    : 'border-[#E5E7EB] bg-white text-[#24272B] hover:border-[#9CA3AF]'
                                }`}
                              >
                                {s.seatNumber}
                              </button>
                            );
                          })
                        )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 2. Per-Trip Schedule Overrides + Authorized Admin Override */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="min-w-0 rounded-3xl bg-white p-4 shadow-sm sm:p-6">
          <div className="mb-4">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#C62835]">
              PER-TRIP POLICY OVERRIDE
            </div>
            <h3 className="mt-1 text-base font-extrabold text-[#24272B]">
              Schedule Women Safety Settings
            </h3>
            <p className="text-xs text-[#555A60]">
              Override bus defaults for a specific departure, or keep as Inherit from Coach.
            </p>
          </div>

          <div className="space-y-4">
            <CustomSelect
              label="Select Scheduled Trip"
              searchable
              value={selectedScheduleId}
              onChange={handleSelectSchedule}
              options={schedules.map((sch) => ({
                value: sch.id,
                label: `${sch.route.originCity.name} → ${sch.route.destinationCity.name} (${sch.bus.busNumber})`,
                hint: new Date(sch.departureTime).toLocaleString(),
              }))}
            />

            <div className="grid gap-3 sm:grid-cols-2">
              {[
                {
                  label: 'Women Safety System',
                  val: tripEnabled,
                  setVal: setTripEnabled,
                  inherited: selectedSchedule?.bus.womenFriendly ? 'Enabled' : 'Disabled',
                },
                {
                  label: 'Adjacency Restriction',
                  val: tripAdjacency,
                  setVal: setTripAdjacency,
                  inherited: selectedSchedule?.bus.womenAdjacencyRestricted ? 'Enabled' : 'Disabled',
                },
                {
                  label: 'Companion Exceptions',
                  val: tripCompanion,
                  setVal: setTripCompanion,
                  inherited: selectedSchedule?.bus.womenAllowCompanionBooking ? 'Allowed' : 'Blocked',
                },
                {
                  label: 'Preference Required',
                  val: tripPrefReq,
                  setVal: setTripPrefReq,
                  inherited: selectedSchedule?.bus.womenPreferenceRequired ? 'Required' : 'Optional',
                },
              ].map((ctrl) => (
                <div key={ctrl.label} className="rounded-2xl bg-[#F8F9FA] p-3">
                  <div className="text-xs font-bold text-[#24272B]">{ctrl.label}</div>
                  <div className="mb-2 text-[11px] text-[#6B7280]">
                    Coach default: {ctrl.inherited}
                  </div>
                  <select
                    value={ctrl.val}
                    onChange={(e) => ctrl.setVal(e.target.value as TriStateValue)}
                    className={FLEET_FIELD_CLS}
                  >
                    <option value="INHERIT">Inherit Coach Default</option>
                    <option value="ENABLED">Force Enabled</option>
                    <option value="DISABLED">Force Disabled</option>
                  </select>
                </div>
              ))}
            </div>

            <button
              type="button"
              disabled={savingTrip || !selectedSchedule}
              onClick={saveSchedulePolicy}
              className="w-full cursor-pointer rounded-full border-0 bg-[#24272B] px-4 py-2.5 text-xs font-bold text-white hover:opacity-90 disabled:opacity-60"
            >
              {savingTrip ? 'Saving Trip Overrides...' : 'Save Trip Overrides'}
            </button>
          </div>
        </section>

        <section className="min-w-0 rounded-3xl bg-white p-4 shadow-sm sm:p-6">
          <div className="mb-4">
            <div className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-[#B45309]">
              <ShieldAlert size={13} />
              <span>AUTHORIZED OVERRIDE &amp; AUDIT</span>
            </div>
            <h3 className="mt-1 text-base font-extrabold text-[#24272B]">
              Manual Safety Policy Override
            </h3>
            <p className="text-xs text-[#555A60]">
              Requires a written authorization reason. Every override is permanently recorded in the Audit Log.
            </p>
          </div>

          <form onSubmit={submitOverride} className="space-y-3.5">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#555A60]">
                Override Action
              </label>
              <select
                value={overrideAction}
                onChange={(e) =>
                  setOverrideAction(e.target.value as typeof overrideAction)
                }
                className={FLEET_FIELD_CLS}
              >
                <option value="APPROVE_BOOKING_OVERRIDE">
                  Approve Exception on Booking (Record Override Reason)
                </option>
                <option value="MARK_SEAT_WOMEN_RESERVED">
                  Force Mark Seat as Women-Reserved
                </option>
                <option value="CLEAR_SEAT_WOMEN_RESERVED">
                  Clear Women-Reserved Status on Seat
                </option>
                <option value="RELEASE_SEAT_BLOCKS">
                  Release Active Operator Block on Seat
                </option>
              </select>
            </div>

            {overrideAction === 'APPROVE_BOOKING_OVERRIDE' ? (
              <CustomSelect
                label="Target Booking (PNR)"
                searchable
                value={overrideBookingId}
                onChange={setOverrideBookingId}
                placeholder="Choose booking PNR"
                options={safetyBookings.map((bk) => ({
                  value: bk.id,
                  label: `${bk.pnr} · ${bk.passengers.map((p) => `${p.fullName} (${p.gender})`).join(', ')}`,
                  hint: bk.seats.map((s) => s.seat.seatNumber).join(', '),
                }))}
              />
            ) : (
              <CustomSelect
                label="Target Seat on Selected Trip"
                searchable
                value={overrideSeatId}
                onChange={setOverrideSeatId}
                placeholder="Choose seat"
                options={busSeatsForSchedule.map((s) => ({
                  value: s.id,
                  label: `Seat ${s.seatNumber} (${s.deck} · ${s.berthType})`,
                  hint: s.genderRestriction === 'FEMALE_ONLY' ? 'Women Reserved' : 'Standard',
                }))}
              />
            )}

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#555A60]">
                Authorized Reason (Mandatory Audit Justification)
              </label>
              <textarea
                rows={2}
                required
                minLength={5}
                value={overrideReason}
                onChange={(e) => setOverrideReason(e.target.value)}
                placeholder="e.g. Verified senior family attendant verified by Operations Supervisor #104"
                className={FLEET_FIELD_CLS}
              />
            </div>

            <button
              type="submit"
              disabled={savingOverride || !selectedSchedule}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full border-0 bg-[#C62835] px-4 py-2.5 text-xs font-bold text-white hover:opacity-90 disabled:opacity-60"
            >
              <AlertTriangle size={14} />
              <span>
                {savingOverride ? 'Applying & Logging...' : 'Authorize & Log Override'}
              </span>
            </button>
          </form>
        </section>
      </div>

      {/* 3. Safety-Related Bookings & Override Audit Log */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="min-w-0 rounded-3xl bg-white p-4 shadow-sm sm:p-6">
          <div className="mb-3 flex items-center gap-2">
            <Users size={16} className="text-[#BE185D]" />
            <h3 className="text-sm font-extrabold text-[#24272B]">
              Safety-Related Bookings ({safetyBookings.length})
            </h3>
          </div>
          <div className="max-h-80 overflow-y-auto">
            {safetyBookings.length === 0 ? (
              <div className="py-6 text-center text-xs text-[#6B7280]">
                No safety-flagged or female-preference bookings recorded yet.
              </div>
            ) : (
              <div className="space-y-2.5">
                {safetyBookings.map((bk) => (
                  <div
                    key={bk.id}
                    className="rounded-2xl border border-[#F1F3F5] bg-[#FAFAFB] p-3 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-extrabold text-[#24272B]">
                        {bk.pnr} · Seats {bk.seats.map((s) => s.seat.seatNumber).join(', ')}
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {bk.safetyPreference && (
                          <span className="rounded-full bg-[#FCE7F3] px-2 py-0.5 text-[10px] font-bold text-[#9D174D]">
                            {bk.safetyPreference}
                          </span>
                        )}
                        {bk.isCompanionBooking && (
                          <span className="rounded-full bg-[#E0F2FE] px-2 py-0.5 text-[10px] font-bold text-[#0369A1]">
                            Companion Booking
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="mt-1 text-[11px] text-[#555A60]">
                      {bk.schedule.route.originCity.name} → {bk.schedule.route.destinationCity.name} ·{' '}
                      {bk.passengers.map((p) => `${p.fullName} (${p.gender})`).join(', ')}
                    </div>
                    {bk.safetyOverrideReason && (
                      <div className="mt-1 rounded-lg bg-[#FEF3C7] px-2 py-1 text-[11px] font-semibold text-[#92400E]">
                        Override: {bk.safetyOverrideReason}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        <section className="min-w-0 rounded-3xl bg-white p-4 shadow-sm sm:p-6">
          <div className="mb-3 flex items-center gap-2">
            <History size={16} className="text-[#24272B]" />
            <h3 className="text-sm font-extrabold text-[#24272B]">
              Women Safety Audit Log ({auditLogs.length})
            </h3>
          </div>
          <div className="max-h-80 overflow-y-auto">
            {auditLogs.length === 0 ? (
              <div className="py-6 text-center text-xs text-[#6B7280]">
                No Women Safety configuration changes or overrides logged yet.
              </div>
            ) : (
              <div className="space-y-2.5">
                {auditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="rounded-2xl border border-[#F1F3F5] bg-[#FAFAFB] p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-extrabold text-[#24272B]">{log.action}</span>
                      <span className="text-[10px] text-[#6B7280]">
                        {new Date(log.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <div className="mt-1 text-[11px] text-[#555A60]">
                      By:{' '}
                      {log.adminUser?.user?.profile?.fullName ||
                        log.adminUser?.user?.email ||
                        'Admin'}{' '}
                      · {log.entity}
                    </div>
                    <div className="mt-1 break-all text-[10px] text-[#6B7280]">
                      {JSON.stringify(log.metadata)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
