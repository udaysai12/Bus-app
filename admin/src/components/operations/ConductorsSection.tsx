'use client';

import React, { useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Search,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { CustomSelect } from '@/components/ui/CustomSelect';
import { EmptyStateCard, StatusPill } from '@/components/ui/AppStateViews';

const FIELD_CLS =
  'w-full rounded-2xl border-[1.5px] border-transparent bg-[#F3F4F5] px-4 py-3 text-sm text-[#24272B] outline-none transition focus:border-[#24272B]';

export interface ConductorFormValues {
  fullName: string;
  phone: string;
  email: string;
  password: string;
  operatorId: string;
  staffCode: string;
}

interface ConductorsSectionProps {
  conductors: Array<Record<string, unknown>>;
  operators: Array<Record<string, unknown>>;
  form: ConductorFormValues;
  creating: boolean;
  updatingId: string | null;
  lastCreatedCredentials: {
    fullName: string;
    identifier: string;
    password: string;
    staffCode: string;
  } | null;
  onFormChange: (updater: (prev: ConductorFormValues) => ConductorFormValues) => void;
  onCreate: (e: React.FormEvent) => void;
  onToggleActive: (userId: string, nextActive: boolean) => void;
  onResetPassword: (userId: string, newPassword: string) => Promise<boolean>;
}

export function ConductorsSection({
  conductors,
  operators,
  form,
  creating,
  updatingId,
  lastCreatedCredentials,
  onFormChange,
  onCreate,
  onToggleActive,
  onResetPassword,
}: ConductorsSectionProps) {
  const [query, setQuery] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [copied, setCopied] = useState(false);
  const [resetTargetId, setResetTargetId] = useState<string | null>(null);
  const [resetPasswordInput, setResetPasswordInput] = useState('');

  const filtered = query.trim()
    ? conductors.filter((c) => {
        const q = query.trim().toLowerCase();
        const profile = c.profile as Record<string, unknown> | undefined;
        const staff = c.staffProfile as Record<string, unknown> | undefined;
        return (
          String(profile?.fullName ?? '').toLowerCase().includes(q) ||
          String(c.phone ?? '').toLowerCase().includes(q) ||
          String(c.email ?? '').toLowerCase().includes(q) ||
          String(staff?.staffCode ?? '').toLowerCase().includes(q)
        );
      })
    : conductors;

  const copyCredentials = async () => {
    if (!lastCreatedCredentials || typeof navigator === 'undefined') return;
    const text = `LSD Travels Conductor Login\nName: ${lastCreatedCredentials.fullName}\nStaff Code: ${lastCreatedCredentials.staffCode}\nLogin ID: ${lastCreatedCredentials.identifier}\nPassword: ${lastCreatedCredentials.password}`;
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
      <section className="rounded-[24px] border border-[#E1E4E7] bg-white p-4 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="m-0 font-display text-lg font-bold text-[#24272B]">
              Conductor Logins ({filtered.length})
            </h2>
            <p className="mb-0 mt-0.5 text-xs text-[#737980]">
              Conductors sign into the mobile app with these credentials to scan QR tickets & manage boarding
            </p>
          </div>

          <div className="flex w-full max-w-xs items-center gap-2 rounded-full border-[1.5px] border-transparent bg-[#F3F4F5] px-4 focus-within:border-[#24272B]">
            <Search size={15} className="shrink-0 text-[#737980]" />
            <input
              className="w-full border-0 bg-transparent py-2 text-sm text-[#24272B] outline-none placeholder:text-[#737980]"
              placeholder="Search name, phone, staff code..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>

        {lastCreatedCredentials && (
          <div className="mb-4 rounded-2xl border border-[#23865B]/30 bg-[#23865B]/8 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold uppercase tracking-[0.6px] text-[#23865B]">
                  Conductor Login Ready · {lastCreatedCredentials.staffCode}
                </div>
                <div className="mt-1 text-sm text-[#24272B]">
                  <strong>{lastCreatedCredentials.fullName}</strong> · ID:{' '}
                  <code className="rounded bg-white px-1.5 py-0.5 text-xs">
                    {lastCreatedCredentials.identifier}
                  </code>{' '}
                  · Password:{' '}
                  <code className="rounded bg-white px-1.5 py-0.5 text-xs">
                    {lastCreatedCredentials.password}
                  </code>
                </div>
              </div>
              <button
                type="button"
                onClick={copyCredentials}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#23865B]/30 bg-white px-3 py-1.5 text-xs font-semibold text-[#23865B] transition hover:bg-[#23865B] hover:text-white"
              >
                {copied ? <Check size={13} /> : <Copy size={13} />}
                <span>{copied ? 'Copied' : 'Copy Login'}</span>
              </button>
            </div>
          </div>
        )}

        {filtered.length === 0 ? (
          <EmptyStateCard
            title="No conductor accounts"
            subtitle="Create a conductor login using the form on the right."
          />
        ) : (
          <>
            <div className="space-y-3 md:hidden">
              {filtered.map((c) => {
                const id = String(c.id);
                const profile = c.profile as Record<string, unknown> | undefined;
                const staff = c.staffProfile as Record<string, unknown> | undefined;
                const operator = staff?.operator as Record<string, unknown> | undefined;
                const assignments = (c.tripAssignments as Array<Record<string, unknown>>) ?? [];
                const fullName = String(profile?.fullName ?? 'Conductor');
                const isActive = c.isActive !== false;
                const busy = updatingId === id;

                return (
                  <div
                    key={id}
                    className="space-y-2.5 rounded-2xl border border-[#E1E4E7] bg-[#FAFAFB] p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#24272B] text-xs font-bold text-white">
                          {fullName.slice(0, 1).toUpperCase()}
                        </span>
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-[#24272B]">{fullName}</div>
                          <div className="text-xs font-semibold text-[#C62835]">
                            {String(staff?.staffCode ?? 'CONDUCTOR')}
                          </div>
                        </div>
                      </div>
                      <StatusPill status={isActive ? 'ACTIVE' : 'INACTIVE'} />
                    </div>

                    <div className="text-xs text-[#555A60]">
                      <div>{String(c.phone ?? c.email ?? '—')}</div>
                      <div>
                        {String(operator?.name ?? '—')} · {assignments.length} trip
                        {assignments.length === 1 ? '' : 's'}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-1.5 border-t border-[#E1E4E7]/80 pt-2">
                      <button
                        type="button"
                        onClick={() => {
                          setResetTargetId(resetTargetId === id ? null : id);
                          setResetPasswordInput('');
                        }}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#E1E4E7] bg-white px-2.5 py-1 text-xs font-semibold text-[#24272B]"
                      >
                        <KeyRound size={12} />
                        <span>Reset</span>
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onToggleActive(id, !isActive)}
                        className={`cursor-pointer rounded-full border px-2.5 py-1 text-xs font-semibold transition disabled:opacity-50 ${
                          isActive
                            ? 'border-[#D84040]/30 bg-white text-[#D84040]'
                            : 'border-[#23865B]/30 bg-white text-[#23865B]'
                        }`}
                      >
                        {busy ? 'Saving...' : isActive ? 'Disable' : 'Enable'}
                      </button>
                    </div>

                    {resetTargetId === id && (
                      <form
                        className="flex flex-wrap items-center gap-2 border-t border-[#E1E4E7] pt-2"
                        onSubmit={async (e) => {
                          e.preventDefault();
                          if (resetPasswordInput.trim().length < 6) return;
                          const ok = await onResetPassword(id, resetPasswordInput.trim());
                          if (ok) {
                            setResetTargetId(null);
                            setResetPasswordInput('');
                          }
                        }}
                      >
                        <input
                          type="text"
                          minLength={6}
                          placeholder="New password (min 6 chars)"
                          value={resetPasswordInput}
                          onChange={(e) => setResetPasswordInput(e.target.value)}
                          className="w-full rounded-xl border border-[#E1E4E7] bg-white px-3 py-1.5 text-xs text-[#24272B] outline-none"
                          required
                        />
                        <button
                          type="submit"
                          disabled={busy || resetPasswordInput.trim().length < 6}
                          className="cursor-pointer rounded-full border-0 bg-[#C62835] px-3.5 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                        >
                          Save Password
                        </button>
                        <button
                          type="button"
                          onClick={() => setResetTargetId(null)}
                          className="cursor-pointer rounded-full border border-[#E1E4E7] bg-white px-3 py-1.5 text-xs font-semibold text-[#555A60]"
                        >
                          Cancel
                        </button>
                      </form>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#E1E4E7] text-left text-xs font-semibold uppercase tracking-[0.4px] text-[#737980]">
                  <th className="px-3 py-3">Conductor</th>
                  <th className="px-3 py-3">Login ID</th>
                  <th className="px-3 py-3">Operator</th>
                  <th className="px-3 py-3">Assigned Trips</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((c) => {
                  const id = String(c.id);
                  const profile = c.profile as Record<string, unknown> | undefined;
                  const staff = c.staffProfile as Record<string, unknown> | undefined;
                  const operator = staff?.operator as Record<string, unknown> | undefined;
                  const assignments = (c.tripAssignments as Array<Record<string, unknown>>) ?? [];
                  const fullName = String(profile?.fullName ?? 'Conductor');
                  const isActive = c.isActive !== false;
                  const busy = updatingId === id;

                  return (
                    <React.Fragment key={id}>
                      <tr className="border-b border-[#E1E4E7]/70 transition hover:bg-[#F3F4F5]/60 last:border-b-0">
                        <td className="px-3 py-3.5 align-middle">
                          <div className="flex items-center gap-2.5">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#24272B] text-xs font-bold text-white">
                              {fullName.slice(0, 1).toUpperCase()}
                            </span>
                            <div>
                              <div className="font-semibold text-[#24272B]">{fullName}</div>
                              <div className="text-xs font-semibold text-[#C62835]">
                                {String(staff?.staffCode ?? 'CONDUCTOR')}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3.5 align-middle">
                          <div className="text-[#24272B]">{String(c.phone ?? c.email ?? '—')}</div>
                          {Boolean(c.phone && c.email) && (
                            <div className="text-xs text-[#737980]">{String(c.email)}</div>
                          )}
                        </td>
                        <td className="px-3 py-3.5 align-middle text-[#555A60]">
                          {String(operator?.name ?? '—')}
                        </td>
                        <td className="px-3 py-3.5 align-middle">
                          <span className="inline-flex rounded-full bg-[#F3F4F5] px-2.5 py-1 text-xs font-bold text-[#24272B]">
                            {assignments.length} trip{assignments.length === 1 ? '' : 's'}
                          </span>
                        </td>
                        <td className="px-3 py-3.5 align-middle">
                          <StatusPill status={isActive ? 'ACTIVE' : 'INACTIVE'} />
                        </td>
                        <td className="px-3 py-3.5 text-right align-middle">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setResetTargetId(resetTargetId === id ? null : id);
                                setResetPasswordInput('');
                              }}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#E1E4E7] bg-white px-2.5 py-1 text-xs font-semibold text-[#24272B] transition hover:border-[#24272B]"
                            >
                              <KeyRound size={12} />
                              <span>Reset</span>
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => onToggleActive(id, !isActive)}
                              className={`cursor-pointer rounded-full border px-2.5 py-1 text-xs font-semibold transition disabled:opacity-50 ${
                                isActive
                                  ? 'border-[#D84040]/30 bg-white text-[#D84040] hover:bg-[#D84040] hover:text-white'
                                  : 'border-[#23865B]/30 bg-white text-[#23865B] hover:bg-[#23865B] hover:text-white'
                              }`}
                            >
                              {busy ? 'Saving...' : isActive ? 'Disable' : 'Enable'}
                            </button>
                          </div>
                        </td>
                      </tr>
                      {resetTargetId === id && (
                        <tr className="bg-[#F3F4F5]/70">
                          <td colSpan={6} className="px-3 py-3">
                            <form
                              className="flex flex-wrap items-center gap-2"
                              onSubmit={async (e) => {
                                e.preventDefault();
                                if (resetPasswordInput.trim().length < 6) return;
                                const ok = await onResetPassword(id, resetPasswordInput.trim());
                                if (ok) {
                                  setResetTargetId(null);
                                  setResetPasswordInput('');
                                }
                              }}
                            >
                              <input
                                type="text"
                                minLength={6}
                                placeholder="New password (min 6 chars)"
                                value={resetPasswordInput}
                                onChange={(e) => setResetPasswordInput(e.target.value)}
                                className="max-w-xs rounded-xl border border-[#E1E4E7] bg-white px-3 py-1.5 text-xs text-[#24272B] outline-none"
                                required
                              />
                              <button
                                type="submit"
                                disabled={busy || resetPasswordInput.trim().length < 6}
                                className="cursor-pointer rounded-full border-0 bg-[#C62835] px-3.5 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                              >
                                Save Password
                              </button>
                              <button
                                type="button"
                                onClick={() => setResetTargetId(null)}
                                className="cursor-pointer rounded-full border border-[#E1E4E7] bg-white px-3 py-1.5 text-xs font-semibold text-[#555A60]"
                              >
                                Cancel
                              </button>
                            </form>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
            </div>
          </>
        )}
      </section>

      <form
        className="rounded-[24px] border border-[#E1E4E7] bg-white p-4 sm:p-6"
        onSubmit={onCreate}
      >
        <div className="mb-4 flex items-center gap-2">
          <UserPlus size={18} className="text-[#C62835]" />
          <h2 className="m-0 font-display text-lg font-bold text-[#24272B]">
            Create Conductor Login
          </h2>
        </div>

        <div className="space-y-3">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#555A60]">
              Conductor Name
            </label>
            <input
              className={FIELD_CLS}
              placeholder="e.g. Ramesh Kumar"
              value={form.fullName}
              onChange={(e) => onFormChange((p) => ({ ...p, fullName: e.target.value }))}
              required
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#555A60]">
              Mobile Number (with +91)
            </label>
            <input
              className={FIELD_CLS}
              placeholder="+919876543210"
              value={form.phone}
              onChange={(e) => onFormChange((p) => ({ ...p, phone: e.target.value }))}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#555A60]">
              Email (optional if mobile entered)
            </label>
            <input
              type="email"
              className={FIELD_CLS}
              placeholder="conductor@lsdtravels.com"
              value={form.email}
              onChange={(e) => onFormChange((p) => ({ ...p, email: e.target.value }))}
            />
          </div>

          <CustomSelect
            label="Operator"
            value={form.operatorId}
            onChange={(operatorId) => onFormChange((p) => ({ ...p, operatorId }))}
            placeholder="Select operator"
            options={operators.map((op) => ({
              value: String(op.id),
              label: String(op.name),
            }))}
          />

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#555A60]">
              Staff Code (optional)
            </label>
            <input
              className={FIELD_CLS}
              placeholder="Auto-generated if blank (e.g. COND-1042)"
              value={form.staffCode}
              onChange={(e) => onFormChange((p) => ({ ...p, staffCode: e.target.value }))}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#555A60]">
              Login Password (min 6 chars)
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                minLength={6}
                className={`${FIELD_CLS} pr-11`}
                placeholder="Enter password for mobile login"
                value={form.password}
                onChange={(e) => onFormChange((p) => ({ ...p, password: e.target.value }))}
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer border-0 bg-transparent p-1 text-[#737980]"
                aria-label="Toggle password visibility"
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={creating}
          className="mt-4 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full border-0 bg-[#C62835] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#AE1F2B] disabled:opacity-60"
        >
          <UserCheck size={16} />
          <span>{creating ? 'Creating Login...' : 'Create Conductor Credentials'}</span>
        </button>
      </form>
    </div>
  );
}
