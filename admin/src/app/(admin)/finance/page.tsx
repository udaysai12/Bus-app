'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Building2,
  CheckCircle2,
  FileSpreadsheet,
  IndianRupee,
  RefreshCw,
  ScrollText,
  Sparkles,
  Trash2,
  Wrench,
} from 'lucide-react';
import { apiClient } from '@/lib/apiClient';
import { BusLoadingState, ErrorStateCard } from '@/components/ui/AppStateViews';
import { PageHeader } from '@/components/ui/PageHeader';
import { CustomSelect } from '@/components/ui/CustomSelect';
import { ErpOperationsSection } from '@/components/finance/ErpOperationsSection';

type FinanceTab = 'operators' | 'pricing' | 'ledger' | 'erp' | 'insights' | 'audit';

export default function FinanceGovernancePage() {
  const [tab, setTab] = useState<FinanceTab>('operators');
  const [operators, setOperators] = useState<Array<Record<string, unknown>>>([]);
  const [fareRules, setFareRules] = useState<Array<Record<string, unknown>>>([]);
  const [festivals, setFestivals] = useState<Array<Record<string, unknown>>>([]);
  const [ledgerData, setLedgerData] = useState<{
    entries: Array<Record<string, unknown>>;
    totals: Record<string, number>;
  }>({ entries: [], totals: {} });
  const [settlements, setSettlements] = useState<Array<Record<string, unknown>>>([]);
  const [auditLogs, setAuditLogs] = useState<Array<Record<string, unknown>>>([]);
  const [fareAudits, setFareAudits] = useState<Array<Record<string, unknown>>>([]);
  const [schedules, setSchedules] = useState<Array<Record<string, unknown>>>([]);
  const [buses, setBuses] = useState<Array<Record<string, unknown>>>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // New Operator form
  const [opName, setOpName] = useState('');
  const [opPhone, setOpPhone] = useState('');
  const [opCommission, setOpCommission] = useState('10');
  const [opAdminEmail, setOpAdminEmail] = useState('');
  const [opAdminPassword, setOpAdminPassword] = useState('');

  // New Fare Rule form
  const [ruleName, setRuleName] = useState('');
  const [ruleMultiplier, setRuleMultiplier] = useState('1.15');
  const [ruleMinOcc, setRuleMinOcc] = useState('60');
  const [ruleMaxCap, setRuleMaxCap] = useState('2500');
  const [ruleBand, setRuleBand] = useState('');
  const [ruleDayOfWeek, setRuleDayOfWeek] = useState('');
  const [overrideScheduleId, setOverrideScheduleId] = useState('');
  const [overrideFare, setOverrideFare] = useState('999');
  const [overrideReason, setOverrideReason] = useState('');

  // New Festival form
  const [festName, setFestName] = useState('');
  const [festMultiplier, setFestMultiplier] = useState('1.20');
  const [festStart, setFestStart] = useState('');
  const [festEnd, setFestEnd] = useState('');

  // Settlement generator
  const [settlementOpId, setSettlementOpId] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [ops, rules, fests, ledg, sett, aud, fAud, schRes, busRes] = await Promise.all([
        apiClient.get('/admin/operators'),
        apiClient.get('/admin/fare-rules'),
        apiClient.get('/admin/festivals'),
        apiClient.get('/admin/ledger'),
        apiClient.get('/admin/settlements'),
        apiClient.get('/admin/audit-logs'),
        apiClient.get('/admin/fare-audits'),
        apiClient.get('/admin/schedules'),
        apiClient.get('/admin/buses'),
      ]);
      const opList = (ops.data?.data as Array<Record<string, unknown>> | undefined) ?? [];
      setOperators(opList);
      setFareRules((rules.data?.data as Array<Record<string, unknown>> | undefined) ?? []);
      setFestivals((fests.data?.data as Array<Record<string, unknown>> | undefined) ?? []);
      setLedgerData(ledg.data?.data ?? { entries: [], totals: {} });
      setSettlements((sett.data?.data as Array<Record<string, unknown>> | undefined) ?? []);
      setAuditLogs((aud.data?.data as Array<Record<string, unknown>> | undefined) ?? []);
      setFareAudits((fAud.data?.data as Array<Record<string, unknown>> | undefined) ?? []);
      const schList = (schRes.data?.data as Array<Record<string, unknown>> | undefined) ?? [];
      setSchedules(schList);
      setBuses((busRes.data?.data as Array<Record<string, unknown>> | undefined) ?? []);
      if (!overrideScheduleId && schList[0]?.id) {
        setOverrideScheduleId(String(schList[0].id));
      }
      if (!settlementOpId && opList[0]?.id) {
        setSettlementOpId(String(opList[0].id));
      }
    } catch {
      setError('Failed to load operators, dynamic pricing & financial records.');
    } finally {
      setLoading(false);
    }
  }, [settlementOpId]);

  useEffect(() => {
    setFestStart((prev) => prev || new Date().toISOString().slice(0, 10));
    setFestEnd(
      (prev) => prev || new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10)
    );
    loadAll();
  }, [loadAll]);

  const handleCreateOperator = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiClient.post('/admin/operators', {
      name: opName.trim(),
      contactPhone: opPhone.trim() || undefined,
      commissionRate: Number(opCommission) || 10,
      kycStatus: 'PENDING',
      ...(opAdminEmail.trim() && opAdminPassword.trim()
        ? {
            adminAccount: {
              fullName: `${opName.trim()} Admin`,
              email: opAdminEmail.trim(),
              password: opAdminPassword.trim(),
            },
          }
        : {}),
    });
    setOpName('');
    setOpPhone('');
    setOpAdminEmail('');
    setOpAdminPassword('');
    setNotice('Operator onboarded.');
    await loadAll();
  };

  const handleCreateRule = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiClient.post('/admin/fare-rules', {
      name: ruleName.trim(),
      multiplier: Number(ruleMultiplier) || 1,
      minOccupancyPct: ruleMinOcc ? Number(ruleMinOcc) : undefined,
      maxFareGuardrail: ruleMaxCap ? Number(ruleMaxCap) : undefined,
      departureBand: ruleBand || undefined,
      dayOfWeek: ruleDayOfWeek !== '' ? Number(ruleDayOfWeek) : undefined,
    });
    setRuleName('');
    setNotice('Dynamic fare rule saved.');
    await loadAll();
  };

  const handleFareOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!overrideScheduleId || !overrideReason.trim()) return;
    await apiClient.post(`/admin/schedules/${overrideScheduleId}/fare-override`, {
      newBaseFare: Number(overrideFare) || 500,
      reason: overrideReason.trim(),
    });
    setOverrideReason('');
    setNotice('Manual fare override applied & audit logged.');
    await loadAll();
  };

  const handleCreateFestival = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiClient.post('/admin/festivals', {
      name: festName.trim(),
      multiplier: Number(festMultiplier) || 1.15,
      startDate: `${festStart}T00:00:00.000Z`,
      endDate: `${festEnd}T23:59:59.999Z`,
    });
    setFestName('');
    setNotice('Festival surge calendar added.');
    await loadAll();
  };

  const handleGenerateSettlement = async () => {
    if (!settlementOpId) return;
    const end = new Date();
    const start = new Date(end.getTime() - 30 * 86400000);
    await apiClient.post('/admin/settlements/generate', {
      operatorId: settlementOpId,
      periodStart: start.toISOString(),
      periodEnd: end.toISOString(),
    });
    setNotice('Generated 30-day operator settlement batch.');
    await loadAll();
  };

  return (
    <div>
      <PageHeader
        badge="Platform & Finance"
        title="Tenancy, Dynamic Pricing & Ledger"
        subtitle="Manage multi-operator KYC & commissions, surge rules, immutable payment ledgers, settlements, and audit logs."
        actions={
          <button
            type="button"
            onClick={loadAll}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#E1E4E7] bg-white px-4 py-2.5 text-sm font-semibold text-[#24272B]"
          >
            <RefreshCw size={16} />
            <span>Refresh</span>
          </button>
        }
      />

      <div className="space-y-5 p-4 sm:p-5 lg:p-7">
        {notice && (
        <div className="flex items-center gap-2 rounded-2xl border border-[#23865B]/25 bg-[#23865B]/10 px-4 py-3 text-sm font-semibold text-[#23865B]">
          <CheckCircle2 size={16} />
          <span>{notice}</span>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        {(
          [
            { id: 'operators', label: 'Operators & KYC', icon: Building2 },
            { id: 'pricing', label: 'Dynamic Pricing & Festivals', icon: Sparkles },
            { id: 'ledger', label: 'Ledger & Settlements', icon: IndianRupee },
            { id: 'erp', label: 'Expenses, Maint. & Staff', icon: Wrench },
            { id: 'insights', label: 'Leakage & Forecasting', icon: Activity },
            { id: 'audit', label: 'Audit Logs', icon: ScrollText },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-center text-xs font-bold transition sm:px-4 ${
                tab === item.id
                  ? 'bg-[#C62835] text-white'
                  : 'border border-[#E1E4E7] bg-white text-[#555A60] hover:bg-[#F8F9FA]'
              }`}
            >
              <Icon size={15} className="shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </div>

      {loading ? (
        <BusLoadingState message="Loading multi-operator finance & pricing data..." />
      ) : error ? (
        <ErrorStateCard message={error} onRetry={loadAll} />
      ) : tab === 'operators' ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleCreateOperator}
            className="space-y-3 rounded-2xl border border-[#E1E4E7] bg-white p-5 lg:col-span-4"
          >
            <h3 className="text-base font-extrabold text-[#24272B]">Onboard Bus Operator</h3>
            <input
              required
              value={opName}
              onChange={(e) => setOpName(e.target.value)}
              placeholder="Operator Company Name"
              className="w-full rounded-xl border border-[#E1E4E7] px-3 py-2.5 text-sm"
            />
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <input
                value={opPhone}
                onChange={(e) => setOpPhone(e.target.value)}
                placeholder="Contact Phone"
                className="rounded-xl border border-[#E1E4E7] px-3 py-2.5 text-sm"
              />
              <input
                type="number"
                value={opCommission}
                onChange={(e) => setOpCommission(e.target.value)}
                placeholder="Commission %"
                className="rounded-xl border border-[#E1E4E7] px-3 py-2.5 text-sm"
              />
            </div>
            <input
              value={opAdminEmail}
              onChange={(e) => setOpAdminEmail(e.target.value)}
              placeholder="Operator Admin Email (optional)"
              className="w-full rounded-xl border border-[#E1E4E7] px-3 py-2.5 text-sm"
            />
            <input
              type="password"
              value={opAdminPassword}
              onChange={(e) => setOpAdminPassword(e.target.value)}
              placeholder="Operator Admin Password"
              className="w-full rounded-xl border border-[#E1E4E7] px-3 py-2.5 text-sm"
            />
            <button
              type="submit"
              className="w-full cursor-pointer rounded-xl bg-[#C62835] py-2.5 text-sm font-bold text-white"
            >
              Onboard Operator
            </button>
          </form>

          <div className="space-y-3 lg:col-span-8">
            {operators.map((op) => (
              <div
                key={String(op.id)}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E1E4E7] bg-white p-4"
              >
                <div>
                  <div className="text-sm font-extrabold text-[#24272B]">{String(op.name)}</div>
                  <div className="text-xs text-[#737980]">
                    Commission: {String(op.commissionRate ?? 10)}% • Plan:{' '}
                    {String(op.subscriptionPlan ?? 'PRO')} • KYC: {String(op.kycStatus ?? 'APPROVED')}
                  </div>
                </div>
                <div className="flex gap-2">
                  {String(op.kycStatus) !== 'APPROVED' && (
                    <button
                      type="button"
                      onClick={async () => {
                        await apiClient.patch(`/admin/operators/${op.id}`, {
                          kycStatus: 'APPROVED',
                        });
                        await loadAll();
                      }}
                      className="cursor-pointer rounded-xl bg-[#23865B] px-3 py-1.5 text-xs font-bold text-white"
                    >
                      Approve KYC
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : tab === 'pricing' ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-4 rounded-2xl border border-[#E1E4E7] bg-white p-5">
            <h3 className="text-base font-extrabold text-[#24272B]">Dynamic Fare Rules</h3>
            <form onSubmit={handleCreateRule} className="grid gap-2.5 sm:grid-cols-2">
              <input
                required
                value={ruleName}
                onChange={(e) => setRuleName(e.target.value)}
                placeholder="Rule Name (e.g. High Demand Surge)"
                className="rounded-xl border border-[#E1E4E7] px-3 py-2 text-sm sm:col-span-2"
              />
              <input
                value={ruleMultiplier}
                onChange={(e) => setRuleMultiplier(e.target.value)}
                placeholder="Multiplier (1.15)"
                className="rounded-xl border border-[#E1E4E7] px-3 py-2 text-sm"
              />
              <input
                value={ruleMinOcc}
                onChange={(e) => setRuleMinOcc(e.target.value)}
                placeholder="Min Occupancy %"
                className="rounded-xl border border-[#E1E4E7] px-3 py-2 text-sm"
              />
              <input
                value={ruleMaxCap}
                onChange={(e) => setRuleMaxCap(e.target.value)}
                placeholder="Max Fare Cap (₹)"
                className="rounded-xl border border-[#E1E4E7] px-3 py-2 text-sm"
              />
              <select
                value={ruleBand}
                onChange={(e) => setRuleBand(e.target.value)}
                className="rounded-xl border border-[#E1E4E7] px-3 py-2 text-sm"
              >
                <option value="">All Time Bands</option>
                <option value="NIGHT">Night (12am–6am)</option>
                <option value="MORNING">Morning (6am–12pm)</option>
                <option value="AFTERNOON">Afternoon (12pm–5pm)</option>
                <option value="EVENING">Evening Peak (5pm–12am)</option>
              </select>
              <select
                value={ruleDayOfWeek}
                onChange={(e) => setRuleDayOfWeek(e.target.value)}
                className="rounded-xl border border-[#E1E4E7] px-3 py-2 text-sm"
              >
                <option value="">All Days</option>
                <option value="0">Sunday</option>
                <option value="5">Friday Peak</option>
                <option value="6">Saturday</option>
              </select>
              <button
                type="submit"
                className="cursor-pointer rounded-xl bg-[#24272B] py-2 text-xs font-bold text-white sm:col-span-2"
              >
                Add Fare Rule
              </button>
            </form>
            <div className="space-y-2">
              {fareRules.map((r) => (
                <div
                  key={String(r.id)}
                  className="flex items-center justify-between rounded-xl border border-[#E1E4E7] p-3 text-xs"
                >
                  <div>
                    <div className="font-bold text-[#24272B]">{String(r.name)}</div>
                    <div className="text-[#737980]">
                      x{String(r.multiplier)} • Min Occ: {String(r.minOccupancyPct ?? 0)}% • Cap: ₹
                      {String(r.maxFareGuardrail ?? '∞')}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await apiClient.delete(`/admin/fare-rules/${r.id}`);
                      await loadAll();
                    }}
                    className="cursor-pointer text-[#D84040]"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-4 rounded-2xl border border-[#E1E4E7] bg-white p-5">
            <h3 className="text-base font-extrabold text-[#24272B]">Festival Pricing Calendars</h3>
            <form onSubmit={handleCreateFestival} className="grid gap-2.5 sm:grid-cols-2">
              <input
                required
                value={festName}
                onChange={(e) => setFestName(e.target.value)}
                placeholder="Festival Name (e.g. Sankranti Surge)"
                className="rounded-xl border border-[#E1E4E7] px-3 py-2 text-sm sm:col-span-2"
              />
              <input
                type="date"
                value={festStart}
                onChange={(e) => setFestStart(e.target.value)}
                className="rounded-xl border border-[#E1E4E7] px-3 py-2 text-sm"
              />
              <input
                type="date"
                value={festEnd}
                onChange={(e) => setFestEnd(e.target.value)}
                className="rounded-xl border border-[#E1E4E7] px-3 py-2 text-sm"
              />
              <input
                value={festMultiplier}
                onChange={(e) => setFestMultiplier(e.target.value)}
                placeholder="Surge Multiplier (1.20)"
                className="rounded-xl border border-[#E1E4E7] px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="cursor-pointer rounded-xl bg-[#C62835] py-2 text-xs font-bold text-white"
              >
                Add Festival Surge
              </button>
            </form>
            <div className="space-y-2">
              {festivals.map((f) => (
                <div
                  key={String(f.id)}
                  className="flex items-center justify-between rounded-xl border border-[#E1E4E7] p-3 text-xs"
                >
                  <div>
                    <div className="font-bold text-[#24272B]">{String(f.name)}</div>
                    <div className="text-[#737980]">
                      x{String(f.multiplier)} • {new Date(String(f.startDate)).toLocaleDateString()} –{' '}
                      {new Date(String(f.endDate)).toLocaleDateString()}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await apiClient.delete(`/admin/festivals/${f.id}`);
                      await loadAll();
                    }}
                    className="cursor-pointer text-[#D84040]"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-4 rounded-2xl border border-[#E1E4E7] bg-white p-5 lg:col-span-2">
            <h3 className="text-base font-extrabold text-[#24272B]">
              Authorized Manual Fare Override & Audit Log
            </h3>
            <form onSubmit={handleFareOverride} className="grid gap-3 sm:grid-cols-4">
              <div className="sm:col-span-2">
                <CustomSelect
                  label="Select Schedule"
                  value={overrideScheduleId}
                  onChange={setOverrideScheduleId}
                  options={schedules.map((s) => ({
                    value: String(s.id),
                    label: `${String((s.bus as { name?: string })?.name ?? '')} (₹${String(s.baseFare)})`,
                  }))}
                />
              </div>
              <input
                type="number"
                required
                value={overrideFare}
                onChange={(e) => setOverrideFare(e.target.value)}
                placeholder="New Base Fare (₹)"
                className="rounded-xl border border-[#E1E4E7] px-3 py-2 text-sm"
              />
              <input
                required
                value={overrideReason}
                onChange={(e) => setOverrideReason(e.target.value)}
                placeholder="Override Reason"
                className="rounded-xl border border-[#E1E4E7] px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="cursor-pointer rounded-xl bg-[#24272B] py-2.5 text-xs font-bold text-white sm:col-span-4"
              >
                Apply & Audit Fare Override
              </button>
            </form>
            <div className="space-y-2">
              {fareAudits.slice(0, 8).map((fa) => (
                <div
                  key={String(fa.id)}
                  className="flex flex-wrap items-center justify-between rounded-xl border border-[#E1E4E7] p-2.5 text-xs"
                >
                  <div>
                    <span className="font-bold text-[#24272B]">
                      ₹{String(fa.oldFare)} → ₹{String(fa.newFare)}
                    </span>{' '}
                    • {String(fa.reason)}
                  </div>
                  <span className="text-[#737980]">
                    {new Date(String(fa.createdAt)).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : tab === 'erp' || tab === 'insights' ? (
        <ErpOperationsSection
          mode={tab}
          buses={buses}
          operators={operators}
          onNotice={setNotice}
        />
      ) : tab === 'ledger' ? (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: 'Gross Bookings', val: ledgerData.totals.grossBookings ?? 0 },
              { label: 'Platform Commission', val: ledgerData.totals.commissionTotal ?? 0 },
              { label: 'Refunds Debited', val: ledgerData.totals.refundTotal ?? 0 },
              { label: 'Counter Cash In', val: ledgerData.totals.counterCashTotal ?? 0 },
            ].map((k) => (
              <div key={k.label} className="rounded-2xl border border-[#E1E4E7] bg-white p-4">
                <div className="text-xs text-[#737980]">{k.label}</div>
                <div className="mt-1 text-xl font-extrabold text-[#24272B]">
                  ₹{Math.round(k.val).toLocaleString()}
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-[#E1E4E7] bg-white p-4 sm:p-5">
            <div className="mb-4 flex flex-wrap items-end gap-3">
              <div className="w-full min-w-0 flex-1 sm:min-w-[240px]">
                <CustomSelect
                  label="Generate 30-Day Operator Settlement"
                  value={settlementOpId}
                  onChange={setSettlementOpId}
                  options={operators.map((op) => ({
                    value: String(op.id),
                    label: String(op.name),
                  }))}
                />
              </div>
              <button
                type="button"
                onClick={handleGenerateSettlement}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#C62835] px-4 py-2.5 text-xs font-bold text-white"
              >
                <FileSpreadsheet size={15} />
                <span>Generate Settlement</span>
              </button>
            </div>

            <div className="space-y-2">
              {settlements.map((s) => (
                <div
                  key={String(s.id)}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E1E4E7] p-3 text-xs"
                >
                  <div>
                    <div className="font-bold text-[#24272B]">
                      {String((s.operator as { name?: string })?.name ?? '')} • Net ₹
                      {String(s.netPayable)}
                    </div>
                    <div className="text-[#737980]">
                      Gross ₹{String(s.grossBookings)} • Commission ₹{String(s.commissionAmount)} •
                      Status: {String(s.status)}
                    </div>
                  </div>
                  {String(s.status) !== 'PAID' && (
                    <button
                      type="button"
                      onClick={async () => {
                        await apiClient.patch(`/admin/settlements/${s.id}/status`, {
                          status: 'PAID',
                          payoutRef: `UTR-${Date.now().toString().slice(-6)}`,
                        });
                        await loadAll();
                      }}
                      className="cursor-pointer rounded-lg bg-[#23865B] px-3 py-1.5 font-bold text-white"
                    >
                      Mark Paid
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-[#E1E4E7] bg-white p-5">
            <h3 className="mb-3 text-sm font-extrabold text-[#24272B]">Recent Immutable Ledger</h3>
            <div className="space-y-2">
              {ledgerData.entries.slice(0, 25).map((e) => (
                <div
                  key={String(e.id)}
                  className="flex flex-col gap-1 border-b border-[#F3F4F5] pb-2 text-xs sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <span className="font-bold text-[#24272B]">{String(e.type)}</span> •{' '}
                    <span className="text-[#555A60]">{String(e.description)}</span>
                  </div>
                  <div
                    className={`font-extrabold ${
                      String(e.direction) === 'CREDIT' ? 'text-[#23865B]' : 'text-[#D84040]'
                    }`}
                  >
                    {String(e.direction) === 'CREDIT' ? '+' : '-'}₹{String(e.amount)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-[#E1E4E7] bg-white p-4 sm:p-5">
          <h3 className="mb-3 text-sm font-extrabold text-[#24272B]">Admin & Security Audit Log</h3>
          <div className="space-y-2">
            {auditLogs.map((a) => (
              <div
                key={String(a.id)}
                className="flex flex-col gap-1 border-b border-[#F3F4F5] pb-2 text-xs sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="break-words">
                  <span className="font-bold text-[#24272B]">{String(a.action)}</span> on{' '}
                  <span>{String(a.entity)}</span> ({String(a.entityId ?? '-')})
                </div>
                <div className="shrink-0 text-[#737980]">
                  {new Date(String(a.createdAt)).toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      </div>
    </div>
  );
}
