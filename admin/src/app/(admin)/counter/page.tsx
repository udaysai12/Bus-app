'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Banknote,
  CheckCircle2,
  Printer,
  RefreshCw,
  Ticket,
} from 'lucide-react';
import { apiClient } from '@/lib/apiClient';
import { BusLoadingState, ErrorStateCard } from '@/components/ui/AppStateViews';
import { PageHeader } from '@/components/ui/PageHeader';
import { CustomSelect } from '@/components/ui/CustomSelect';

interface SeatNode {
  id: string;
  seatNumber: string;
  deck: string;
  seatType: string;
  objectType?: string;
  label?: string | null;
  price: number;
  availability: string;
  layout2d: { row: number; column: number };
}

export default function CounterPosPage() {
  const [schedules, setSchedules] = useState<Array<Record<string, unknown>>>([]);
  const [selectedScheduleId, setSelectedScheduleId] = useState('');
  const [seats, setSeats] = useState<SeatNode[]>([]);
  const [boardingPoints, setBoardingPoints] = useState<Array<Record<string, unknown>>>([]);
  const [droppingPoints, setDroppingPoints] = useState<Array<Record<string, unknown>>>([]);
  const [boardingPointId, setBoardingPointId] = useState('');
  const [droppingPointId, setDroppingPointId] = useState('');
  const [selectedSeatIds, setSelectedSeatIds] = useState<string[]>([]);
  const [deck, setDeck] = useState<'LOWER' | 'UPPER'>('LOWER');

  const [passengerName, setPassengerName] = useState('');
  const [passengerAge, setPassengerAge] = useState('28');
  const [passengerGender, setPassengerGender] = useState('MALE');
  const [contactPhone, setContactPhone] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'UPI' | 'CARD'>('CASH');

  const [shiftSummary, setShiftSummary] = useState<Record<string, unknown> | null>(null);
  const [issuedBooking, setIssuedBooking] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const loadScheduleInventory = useCallback(async (scheduleId: string) => {
    if (!scheduleId) return;
    try {
      const [seatRes, bpRes, dpRes] = await Promise.all([
        apiClient.get(`/schedules/${scheduleId}/seats`),
        apiClient.get(`/schedules/${scheduleId}/boarding-points`),
        apiClient.get(`/schedules/${scheduleId}/dropping-points`),
      ]);
      const seatList = (seatRes.data?.data?.seats as SeatNode[] | undefined) ?? [];
      const bpList = (bpRes.data?.data as Array<Record<string, unknown>> | undefined) ?? [];
      const dpList = (dpRes.data?.data as Array<Record<string, unknown>> | undefined) ?? [];
      setSeats(seatList);
      setBoardingPoints(bpList);
      setDroppingPoints(dpList);
      setBoardingPointId(bpList[0]?.id ? String(bpList[0].id) : '');
      setDroppingPointId(dpList[0]?.id ? String(dpList[0].id) : '');
      setSelectedSeatIds([]);
    } catch {
      setSeats([]);
    }
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [schRes, shiftRes] = await Promise.all([
        apiClient.get('/admin/schedules'),
        apiClient.get('/counter/shift-summary'),
      ]);
      const schList = (schRes.data?.data as Array<Record<string, unknown>> | undefined) ?? [];
      setSchedules(schList);
      setShiftSummary((shiftRes.data?.data as Record<string, unknown>) ?? null);
      const firstId = selectedScheduleId || (schList[0]?.id ? String(schList[0].id) : '');
      if (firstId) {
        setSelectedScheduleId(firstId);
        await loadScheduleInventory(firstId);
      }
    } catch {
      setError('Failed to load counter schedules and shift summary.');
    } finally {
      setLoading(false);
    }
  }, [selectedScheduleId, loadScheduleInventory]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const toggleSeat = (seat: SeatNode) => {
    if (seat.availability !== 'AVAILABLE') return;
    setSelectedSeatIds((prev) =>
      prev.includes(seat.id) ? prev.filter((id) => id !== seat.id) : [...prev.slice(-5), seat.id]
    );
  };

  const selectedSeats = seats.filter((s) => selectedSeatIds.includes(s.id));
  const baseFare = selectedSeats.reduce((s, x) => s + x.price, 0);
  const tax = Math.round(baseFare * 0.05 * 100) / 100;
  const total = Math.round((baseFare + tax) * 100) / 100;

  const issueTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedScheduleId || selectedSeatIds.length === 0) {
      setNotice({ tone: 'error', text: 'Select a schedule and at least one available seat.' });
      return;
    }
    setSubmitting(true);
    setNotice(null);
    try {
      const res = await apiClient.post('/counter/bookings', {
        scheduleId: selectedScheduleId,
        boardingPointId,
        droppingPointId,
        contactPhone: contactPhone.trim(),
        paymentMethod,
        passengers: selectedSeats.map((s) => ({
          seatId: s.id,
          fullName: passengerName.trim(),
          age: Number(passengerAge) || 28,
          gender: passengerGender,
        })),
      });
      setIssuedBooking(res.data?.data ?? null);
      setNotice({
        tone: 'success',
        text: `Issued counter ticket PNR ${res.data?.data?.pnr ?? ''} (${paymentMethod}).`,
      });
      setPassengerName('');
      setContactPhone('');
      await Promise.all([
        loadScheduleInventory(selectedScheduleId),
        apiClient.get('/counter/shift-summary').then((r) => setShiftSummary(r.data?.data ?? null)),
      ]);
      window.dispatchEvent(new Event('lsd-admin-counts-refresh'));
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ??
        'Could not issue counter booking.';
      setNotice({ tone: 'error', text: msg });
    } finally {
      setSubmitting(false);
    }
  };

  const deckSeats = seats.filter((s) => s.deck === deck);

  return (
    <div>
      <PageHeader
        badge="Counter POS"
        title="Branch & Counter Ticket Desk"
        subtitle="Book walk-in passengers against shared live inventory using Cash, UPI, or Card."
        actions={
          <button
            type="button"
            onClick={loadAll}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#E1E4E7] bg-white px-4 py-2.5 text-sm font-semibold text-[#24272B] transition hover:bg-[#F3F4F5]"
          >
            <RefreshCw size={16} />
            <span>Refresh Desk</span>
          </button>
        }
      />

      <div className="space-y-5 p-4 sm:p-5 lg:p-7">
        {notice && (
        <div
          className={`flex items-center gap-2 rounded-2xl border px-4 py-3 text-sm font-semibold ${
            notice.tone === 'success'
              ? 'border-[#23865B]/25 bg-[#23865B]/10 text-[#23865B]'
              : 'border-[#D84040]/25 bg-[#D84040]/10 text-[#D84040]'
          }`}
        >
          {notice.tone === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
          <span>{notice.text}</span>
        </div>
      )}

      {loading ? (
        <BusLoadingState message="Loading schedules, seat inventory & cash register..." />
      ) : error ? (
        <ErrorStateCard message={error} onRetry={loadAll} />
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="min-w-0 space-y-4 rounded-2xl border border-[#E1E4E7] bg-white p-4 sm:p-5 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="w-full min-w-0 flex-1 sm:min-w-[260px]">
                <CustomSelect
                  label="Select Bus Schedule"
                  value={selectedScheduleId}
                  onChange={(id) => {
                    setSelectedScheduleId(id);
                    loadScheduleInventory(id);
                  }}
                  options={schedules.map((s) => {
                    const bus = s.bus as { name?: string; busNumber?: string } | undefined;
                    const route = s.route as {
                      originCity?: { name?: string };
                      destinationCity?: { name?: string };
                    } | undefined;
                    return {
                      value: String(s.id),
                      label: `${route?.originCity?.name ?? ''} -> ${route?.destinationCity?.name ?? ''} • ${bus?.name ?? ''}`,
                      hint: new Date(String(s.departureTime)).toLocaleString(),
                    };
                  })}
                />
              </div>
              <div className="flex w-full gap-2 sm:w-auto sm:pt-5">
                {(['LOWER', 'UPPER'] as const).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDeck(d)}
                    className={`cursor-pointer rounded-xl px-3 py-2 text-xs font-bold ${
                      deck === d
                        ? 'bg-[#24272B] text-white'
                        : 'border border-[#E1E4E7] bg-[#F3F4F5] text-[#555A60]'
                    }`}
                  >
                    {d} DECK
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6 sm:gap-2.5">
              {deckSeats.map((s) => {
                const isSelected = selectedSeatIds.includes(s.id);
                const avail = s.availability;
                const badgeCls =
                  avail === 'NON_SEAT'
                    ? 'border-dashed border-[#D9DDE0] bg-[#F8F9FA] text-[#737980]'
                    : avail === 'BLOCKED'
                      ? 'border-[#E5A12B] bg-[#E5A12B]/15 text-[#9C6509] cursor-not-allowed'
                      : avail !== 'AVAILABLE'
                        ? 'border-[#E1E4E7] bg-[#E1E4E7] text-[#737980] cursor-not-allowed'
                        : isSelected
                          ? 'border-[#C62835] bg-[#C62835] text-white'
                          : 'border-[#23865B]/35 bg-[#23865B]/8 text-[#24272B] hover:border-[#C62835]';
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => toggleSeat(s)}
                    disabled={avail !== 'AVAILABLE'}
                    className={`rounded-xl border p-2.5 text-center transition ${badgeCls}`}
                  >
                    <div className="text-xs font-extrabold">{s.seatNumber}</div>
                    <div className="mt-0.5 text-[10px]">
                      {avail === 'NON_SEAT'
                        ? s.objectType
                        : avail === 'BLOCKED'
                          ? 'BLOCKED'
                          : avail !== 'AVAILABLE'
                            ? 'SOLD'
                            : `₹${s.price}`}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="min-w-0 space-y-4 lg:col-span-5">
            <form
              onSubmit={issueTicket}
              className="space-y-3 rounded-2xl border border-[#E1E4E7] bg-white p-4 sm:p-5"
            >
              <div className="flex items-center gap-2 text-base font-extrabold text-[#24272B]">
                <Ticket size={18} className="text-[#C62835]" />
                <span>Issue Walk-In Counter Ticket</span>
              </div>

              <CustomSelect
                label="Boarding Point"
                value={boardingPointId}
                onChange={setBoardingPointId}
                options={boardingPoints.map((bp) => ({
                  value: String(bp.id),
                  label: String(bp.name),
                }))}
              />
              <CustomSelect
                label="Dropping Point"
                value={droppingPointId}
                onChange={setDroppingPointId}
                options={droppingPoints.map((dp) => ({
                  value: String(dp.id),
                  label: String(dp.name),
                }))}
              />

              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  required
                  value={passengerName}
                  onChange={(e) => setPassengerName(e.target.value)}
                  placeholder="Passenger Full Name"
                  className="rounded-xl border border-[#E1E4E7] px-3 py-2.5 text-sm outline-none focus:border-[#C62835]"
                />
                <input
                  required
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="Mobile (+919876543210)"
                  className="rounded-xl border border-[#E1E4E7] px-3 py-2.5 text-sm outline-none focus:border-[#C62835]"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <input
                  type="number"
                  min={1}
                  max={110}
                  value={passengerAge}
                  onChange={(e) => setPassengerAge(e.target.value)}
                  placeholder="Age"
                  className="rounded-xl border border-[#E1E4E7] px-3 py-2.5 text-sm outline-none focus:border-[#C62835]"
                />
                <select
                  value={passengerGender}
                  onChange={(e) => setPassengerGender(e.target.value)}
                  className="rounded-xl border border-[#E1E4E7] px-3 py-2.5 text-sm outline-none focus:border-[#C62835]"
                >
                  <option value="MALE">Male</option>
                  <option value="FEMALE">Female</option>
                  <option value="OTHER">Other</option>
                </select>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as 'CASH' | 'UPI' | 'CARD')}
                  className="rounded-xl border border-[#E1E4E7] px-3 py-2.5 text-sm font-semibold outline-none focus:border-[#C62835]"
                >
                  <option value="CASH">Cash</option>
                  <option value="UPI">UPI</option>
                  <option value="CARD">Card POS</option>
                </select>
              </div>

              <div className="rounded-xl bg-[#F8F9FA] p-3 text-xs font-semibold text-[#555A60]">
                <div className="flex justify-between">
                  <span>Seats ({selectedSeats.map((s) => s.seatNumber).join(', ') || 'None'})</span>
                  <span>₹{baseFare}</span>
                </div>
                <div className="mt-1 flex justify-between">
                  <span>GST (5%)</span>
                  <span>₹{tax}</span>
                </div>
                <div className="mt-1.5 flex justify-between border-t border-[#E1E4E7] pt-1.5 text-sm font-extrabold text-[#24272B]">
                  <span>Total Collected</span>
                  <span>₹{total}</span>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full cursor-pointer rounded-xl bg-[#C62835] py-3 text-sm font-bold text-white transition hover:bg-[#a61f2b] disabled:opacity-60"
              >
                {submitting ? 'Confirming Ticket...' : `Confirm & Issue (${paymentMethod})`}
              </button>
            </form>

            {issuedBooking && (
              <div className="rounded-2xl border border-[#23865B]/30 bg-[#23865B]/5 p-4 text-xs">
                <div className="flex items-center justify-between font-bold text-[#23865B]">
                  <span>Counter Receipt Ready</span>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#23865B] px-2.5 py-1 text-white"
                  >
                    <Printer size={13} /> Print
                  </button>
                </div>
                <div className="mt-2 font-mono text-sm font-extrabold text-[#24272B]">
                  PNR: {String(issuedBooking.pnr)} • ₹{String(issuedBooking.totalAmount)}
                </div>
              </div>
            )}

            {shiftSummary && (
              <div className="rounded-2xl border border-[#E1E4E7] bg-white p-5">
                <div className="flex items-center gap-2 text-sm font-extrabold text-[#24272B]">
                  <Banknote size={17} className="text-[#23865B]" />
                  <span>Today&apos;s Counter Shift Collection</span>
                </div>
                <div className="mt-3 grid grid-cols-1 gap-2 text-center sm:grid-cols-3">
                  <div className="rounded-xl bg-[#F8F9FA] p-2.5">
                    <div className="text-[11px] text-[#737980]">Tickets</div>
                    <div className="text-base font-extrabold text-[#24272B]">
                      {String(shiftSummary.ticketCount ?? 0)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#23865B]/10 p-2.5">
                    <div className="text-[11px] text-[#23865B]">Cash</div>
                    <div className="text-base font-extrabold text-[#23865B]">
                      ₹{String(shiftSummary.cashTotal ?? 0)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#1D6CE0]/10 p-2.5">
                    <div className="text-[11px] text-[#1D6CE0]">UPI / Card</div>
                    <div className="text-base font-extrabold text-[#1D6CE0]">
                      ₹{String(shiftSummary.digitalTotal ?? 0)}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
      </div>
    </div>
  );
}
