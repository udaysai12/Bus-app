'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertOctagon,
  CalendarCheck2,
  ReceiptIndianRupee,
  ShieldCheck,
  TrendingUp,
  Wrench,
  Trash2,
} from 'lucide-react';
import { apiClient } from '@/lib/apiClient';
import { CustomSelect } from '@/components/ui/CustomSelect';

interface ErpOperationsSectionProps {
  mode: 'erp' | 'insights';
  buses: Array<Record<string, unknown>>;
  operators: Array<Record<string, unknown>>;
  onNotice: (msg: string) => void;
}

export function ErpOperationsSection({
  mode,
  buses,
  operators,
  onNotice,
}: ErpOperationsSectionProps) {
  const [expenses, setExpenses] = useState<Array<Record<string, unknown>>>([]);
  const [maintenance, setMaintenance] = useState<Array<Record<string, unknown>>>([]);
  const [attendance, setAttendance] = useState<Array<Record<string, unknown>>>([]);
  const [staffList, setStaffList] = useState<Array<Record<string, unknown>>>([]);
  const [leakage, setLeakage] = useState<Array<Record<string, unknown>>>([]);
  const [reliability, setReliability] = useState<Array<Record<string, unknown>>>([]);
  const [forecast, setForecast] = useState<Array<Record<string, unknown>>>([]);

  const [expBusId, setExpBusId] = useState('');
  const [expCategory, setExpCategory] = useState('FUEL');
  const [expAmount, setExpAmount] = useState('');
  const [expDesc, setExpDesc] = useState('');

  const [maintBusId, setMaintBusId] = useState('');
  const [maintTitle, setMaintTitle] = useState('');
  const [maintCost, setMaintCost] = useState('');
  const [maintDate, setMaintDate] = useState(() => new Date().toISOString().slice(0, 10));

  const [attStaffId, setAttStaffId] = useState('');
  const [attStatus, setAttStatus] = useState<'PRESENT' | 'ABSENT' | 'ON_LEAVE' | 'HALF_DAY'>('PRESENT');
  const [attNotes, setAttNotes] = useState('');

  const loadData = useCallback(async () => {
    try {
      if (mode === 'erp') {
        const [eRes, mRes, aRes, cRes, dRes] = await Promise.all([
          apiClient.get('/admin/expenses'),
          apiClient.get('/admin/maintenance'),
          apiClient.get('/admin/attendance'),
          apiClient.get('/admin/conductors'),
          apiClient.get('/admin/drivers'),
        ]);
        setExpenses((eRes.data?.data as Array<Record<string, unknown>>) ?? []);
        setMaintenance((mRes.data?.data as Array<Record<string, unknown>>) ?? []);
        setAttendance((aRes.data?.data as Array<Record<string, unknown>>) ?? []);
        const combined = [
          ...((cRes.data?.data as Array<Record<string, unknown>>) ?? []),
          ...((dRes.data?.data as Array<Record<string, unknown>>) ?? []),
        ];
        setStaffList(combined);
        if (!attStaffId && combined[0]?.id) setAttStaffId(String(combined[0].id));
        if (!expBusId && buses[0]?.id) setExpBusId(String(buses[0].id));
        if (!maintBusId && buses[0]?.id) setMaintBusId(String(buses[0].id));
      } else {
        const [lRes, rRes, fRes] = await Promise.all([
          apiClient.get('/admin/revenue-leakage'),
          apiClient.get('/admin/reliability-scores'),
          apiClient.get('/admin/demand-forecast'),
        ]);
        setLeakage((lRes.data?.data as Array<Record<string, unknown>>) ?? []);
        setReliability((rRes.data?.data as Array<Record<string, unknown>>) ?? []);
        setForecast((fRes.data?.data as Array<Record<string, unknown>>) ?? []);
      }
    } catch {
      // keep silent if partial data loads
    }
  }, [mode, attStaffId, expBusId, maintBusId, buses]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  if (mode === 'erp') {
    const defaultOpId = operators[0]?.id ? String(operators[0].id) : '';
    return (
      <div className="space-y-6">
        <div className="grid gap-6 lg:grid-cols-3">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await apiClient.post('/admin/expenses', {
                operatorId: defaultOpId || undefined,
                busId: expBusId || undefined,
                category: expCategory,
                amount: Number(expAmount) || 0,
                description: expDesc.trim(),
              });
              setExpAmount('');
              setExpDesc('');
              onNotice('Coach/trip expense recorded.');
              await loadData();
            }}
            className="space-y-3 rounded-2xl border border-[#E1E4E7] bg-white p-5"
          >
            <h3 className="flex items-center gap-2 text-sm font-extrabold text-[#24272B]">
              <ReceiptIndianRupee size={16} className="text-[#C62835]" />
              <span>Record Bus Expense</span>
            </h3>
            <CustomSelect
              label="Coach"
              value={expBusId}
              onChange={setExpBusId}
              options={[
                { value: '', label: 'General / Fleet' },
                ...buses.map((b) => ({
                  value: String(b.id),
                  label: `${String(b.name)} (${String(b.busNumber)})`,
                })),
              ]}
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={expCategory}
                onChange={(e) => setExpCategory(e.target.value)}
                className="rounded-xl border border-[#E1E4E7] px-3 py-2 text-xs font-semibold"
              >
                <option value="FUEL">Fuel / Diesel</option>
                <option value="TOLL">Highway Toll</option>
                <option value="MAINTENANCE">Maintenance</option>
                <option value="STAFF_ALLOWANCE">Crew Bata / Allowance</option>
                <option value="OTHER">Other</option>
              </select>
              <input
                type="number"
                required
                value={expAmount}
                onChange={(e) => setExpAmount(e.target.value)}
                placeholder="Amount (₹)"
                className="rounded-xl border border-[#E1E4E7] px-3 py-2 text-xs"
              />
            </div>
            <input
              required
              value={expDesc}
              onChange={(e) => setExpDesc(e.target.value)}
              placeholder="Expense notes (e.g. Fastag & Diesel refill)"
              className="w-full rounded-xl border border-[#E1E4E7] px-3 py-2 text-xs"
            />
            <button
              type="submit"
              className="w-full cursor-pointer rounded-xl bg-[#24272B] py-2.5 text-xs font-bold text-white"
            >
              Add Expense
            </button>
          </form>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!maintBusId) return;
              await apiClient.post('/admin/maintenance', {
                busId: maintBusId,
                title: maintTitle.trim(),
                cost: Number(maintCost) || 0,
                scheduledDate: `${maintDate}T09:00:00.000Z`,
              });
              setMaintTitle('');
              setMaintCost('');
              onNotice('Maintenance job scheduled.');
              await loadData();
            }}
            className="space-y-3 rounded-2xl border border-[#E1E4E7] bg-white p-5"
          >
            <h3 className="flex items-center gap-2 text-sm font-extrabold text-[#24272B]">
              <Wrench size={16} className="text-[#C62835]" />
              <span>Schedule Bus Maintenance</span>
            </h3>
            <CustomSelect
              label="Coach"
              value={maintBusId}
              onChange={setMaintBusId}
              options={buses.map((b) => ({
                value: String(b.id),
                label: `${String(b.name)} (${String(b.busNumber)})`,
              }))}
            />
            <input
              required
              value={maintTitle}
              onChange={(e) => setMaintTitle(e.target.value)}
              placeholder="Service title (e.g. AC Filter & Brake Inspection)"
              className="w-full rounded-xl border border-[#E1E4E7] px-3 py-2 text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                value={maintDate}
                onChange={(e) => setMaintDate(e.target.value)}
                className="rounded-xl border border-[#E1E4E7] px-3 py-2 text-xs"
              />
              <input
                type="number"
                value={maintCost}
                onChange={(e) => setMaintCost(e.target.value)}
                placeholder="Est. Cost (₹)"
                className="rounded-xl border border-[#E1E4E7] px-3 py-2 text-xs"
              />
            </div>
            <button
              type="submit"
              className="w-full cursor-pointer rounded-xl bg-[#C62835] py-2.5 text-xs font-bold text-white"
            >
              Schedule Maintenance
            </button>
          </form>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!attStaffId) return;
              await apiClient.post('/admin/attendance', {
                staffUserId: attStaffId,
                status: attStatus,
                notes: attNotes.trim() || undefined,
              });
              setAttNotes('');
              onNotice('Crew attendance updated.');
              await loadData();
            }}
            className="space-y-3 rounded-2xl border border-[#E1E4E7] bg-white p-5"
          >
            <h3 className="flex items-center gap-2 text-sm font-extrabold text-[#24272B]">
              <CalendarCheck2 size={16} className="text-[#C62835]" />
              <span>Crew Attendance & Leave</span>
            </h3>
            <CustomSelect
              label="Staff Member"
              value={attStaffId}
              onChange={setAttStaffId}
              options={staffList.map((u) => {
                const prof = u.profile as { fullName?: string } | undefined;
                return {
                  value: String(u.id),
                  label: `${prof?.fullName ?? 'Staff'} (${String(u.role)})`,
                };
              })}
            />
            <select
              value={attStatus}
              onChange={(e) => setAttStatus(e.target.value as 'PRESENT')}
              className="w-full rounded-xl border border-[#E1E4E7] px-3 py-2 text-xs font-semibold"
            >
              <option value="PRESENT">Present / On Duty</option>
              <option value="HALF_DAY">Half Day</option>
              <option value="ON_LEAVE">Approved Leave</option>
              <option value="ABSENT">Absent</option>
            </select>
            <input
              value={attNotes}
              onChange={(e) => setAttNotes(e.target.value)}
              placeholder="Roster shift / leave note"
              className="w-full rounded-xl border border-[#E1E4E7] px-3 py-2 text-xs"
            />
            <button
              type="submit"
              className="w-full cursor-pointer rounded-xl bg-[#23865B] py-2.5 text-xs font-bold text-white"
            >
              Record Attendance
            </button>
          </form>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="rounded-2xl border border-[#E1E4E7] bg-white p-4">
            <h4 className="mb-3 text-xs font-extrabold uppercase tracking-wide text-[#737980]">
              Recent Expenses ({expenses.length})
            </h4>
            <div className="space-y-2">
              {expenses.slice(0, 12).map((ex) => (
                <div
                  key={String(ex.id)}
                  className="flex items-center justify-between rounded-xl border border-[#E1E4E7] p-2.5 text-xs"
                >
                  <div>
                    <div className="font-bold text-[#24272B]">
                      {String(ex.category)} • ₹{String(ex.amount)}
                    </div>
                    <div className="text-[#737980]">{String(ex.description)}</div>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await apiClient.delete(`/admin/expenses/${ex.id}`);
                      await loadData();
                    }}
                    className="cursor-pointer text-[#D84040]"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-[#E1E4E7] bg-white p-4">
            <h4 className="mb-3 text-xs font-extrabold uppercase tracking-wide text-[#737980]">
              Maintenance Queue ({maintenance.length})
            </h4>
            <div className="space-y-2">
              {maintenance.slice(0, 12).map((m) => (
                <div
                  key={String(m.id)}
                  className="flex items-center justify-between rounded-xl border border-[#E1E4E7] p-2.5 text-xs"
                >
                  <div>
                    <div className="font-bold text-[#24272B]">{String(m.title)}</div>
                    <div className="text-[#737980]">
                      {String((m.bus as { name?: string })?.name ?? '')} • ₹{String(m.cost)} •{' '}
                      {String(m.status)}
                    </div>
                  </div>
                  {String(m.status) !== 'COMPLETED' && (
                    <button
                      type="button"
                      onClick={async () => {
                        await apiClient.patch(`/admin/maintenance/${m.id}`, {
                          status: 'COMPLETED',
                        });
                        await loadData();
                      }}
                      className="cursor-pointer rounded-lg bg-[#23865B] px-2.5 py-1 font-bold text-white"
                    >
                      Done
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-[#E1E4E7] bg-white p-4">
            <h4 className="mb-3 text-xs font-extrabold uppercase tracking-wide text-[#737980]">
              Attendance Log ({attendance.length})
            </h4>
            <div className="space-y-2">
              {attendance.slice(0, 12).map((a) => {
                const st = a.staff as { role?: string; profile?: { fullName?: string } } | undefined;
                return (
                  <div
                    key={String(a.id)}
                    className="flex items-center justify-between rounded-xl border border-[#E1E4E7] p-2.5 text-xs"
                  >
                    <div>
                      <div className="font-bold text-[#24272B]">
                        {st?.profile?.fullName ?? 'Staff'} ({st?.role ?? ''})
                      </div>
                      <div className="text-[#737980]">
                        {new Date(String(a.attendanceDate)).toLocaleDateString()} •{' '}
                        {String(a.notes ?? 'Regular shift')}
                      </div>
                    </div>
                    <span className="rounded-full bg-[#24272B]/10 px-2 py-0.5 text-[10px] font-bold">
                      {String(a.status)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[#E1E4E7] bg-white p-5">
        <h3 className="mb-3 flex items-center gap-2 text-sm font-extrabold text-[#24272B]">
          <AlertOctagon size={16} className="text-[#C62835]" />
          <span>Revenue Leakage & Boarding Reconciliation Alerts</span>
        </h3>
        <div className="space-y-2">
          {leakage.map((item) => {
            const flags = Array.isArray(item.flags) ? (item.flags as string[]) : [];
            const isAlert = flags.length > 0;
            return (
              <div
                key={String(item.scheduleId)}
                className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 text-xs ${
                  isAlert ? 'border-[#D84040]/40 bg-[#D84040]/5' : 'border-[#E1E4E7]'
                }`}
              >
                <div>
                  <div className="font-bold text-[#24272B]">
                    {String(item.routeLabel)} • {String(item.busName)}
                  </div>
                  <div className="text-[#737980]">
                    Confirmed {String(item.confirmedSeats)} • Boarded {String(item.boardedSeats)} •
                    QR Scans {String(item.validQrScans)} • Expected ₹{String(item.expectedTotal)} vs
                    Ledger ₹{String(item.ledgerTotal)}
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {flags.length === 0 ? (
                    <span className="rounded-full bg-[#23865B]/15 px-2.5 py-0.5 text-[10px] font-bold text-[#23865B]">
                      RECONCILED
                    </span>
                  ) : (
                    flags.map((f) => (
                      <span
                        key={f}
                        className="rounded-full bg-[#D84040]/15 px-2.5 py-0.5 text-[10px] font-bold text-[#D84040]"
                      >
                        {f}
                      </span>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#E1E4E7] bg-white p-5">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-extrabold text-[#24272B]">
            <ShieldCheck size={16} className="text-[#23865B]" />
            <span>Service Reliability Scores</span>
          </h3>
          <div className="space-y-2.5">
            {reliability.map((r) => {
              const m = (r.metrics as Record<string, unknown> | undefined) ?? {};
              return (
                <div
                  key={String(r.busId)}
                  className="flex items-center justify-between rounded-xl border border-[#E1E4E7] p-3 text-xs"
                >
                  <div>
                    <div className="font-bold text-[#24272B]">
                      {String(r.busName)} ({String(r.busNumber)})
                    </div>
                    <div className="text-[#737980]">
                      On-Time {String(m.onTimePct ?? 100)}% • Rating {String(m.avgRating ?? 4.5)}★ •
                      Open Incidents {String(m.openIncidents ?? 0)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-base font-black text-[#24272B]">
                      {String(r.compositeScore)}/100
                    </div>
                    <div className="text-[10px] font-bold text-[#23865B]">{String(r.grade)}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-2xl border border-[#E1E4E7] bg-white p-5">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-extrabold text-[#24272B]">
            <TrendingUp size={16} className="text-[#0284C7]" />
            <span>Route Demand Forecasting & Capacity Suggestions</span>
          </h3>
          <div className="space-y-2.5">
            {forecast.map((fc) => (
              <div
                key={String(fc.routeId)}
                className="rounded-xl border border-[#E1E4E7] p-3 text-xs"
              >
                <div className="flex items-center justify-between">
                  <div className="font-bold text-[#24272B]">{String(fc.routeLabel)}</div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#0284C7]/15 px-2 py-0.5 text-[10px] font-bold text-[#0284C7]">
                    <Activity size={11} />
                    {String(fc.demandLevel)} ({String(fc.occupancyPct)}%)
                  </span>
                </div>
                <div className="mt-1 text-[#555A60]">{String(fc.recommendation)}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
