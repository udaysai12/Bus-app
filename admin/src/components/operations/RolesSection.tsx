'use client';

import React, { useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Search,
  Shield,
  ShieldPlus,
} from 'lucide-react';
import { CustomSelect } from '@/components/ui/CustomSelect';
import { EmptyStateCard, StatusPill } from '@/components/ui/AppStateViews';

const FIELD_CLS =
  'w-full rounded-2xl border-[1.5px] border-transparent bg-[#F3F4F5] px-4 py-3 text-sm text-[#24272B] outline-none transition focus:border-[#24272B]';

export type AdminPanelRole =
  | 'ADMIN'
  | 'OPERATOR_ADMIN'
  | 'COUNTER_STAFF'
  | 'SUPER_ADMIN';

export interface RoleAccountFormValues {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  role: AdminPanelRole;
  department: string;
  operatorId: string;
}

const ROLE_OPTIONS = [
  { value: 'ADMIN', label: 'Operations Admin', hint: 'Full Admin Console' },
  {
    value: 'OPERATOR_ADMIN',
    label: 'Operator Manager',
    hint: 'Scoped Operator Fleet',
  },
  { value: 'COUNTER_STAFF', label: 'Counter POS Staff', hint: 'Counter Bookings' },
  { value: 'SUPER_ADMIN', label: 'Super Admin', hint: 'Owner / Root Access' },
];

const DEPARTMENT_OPTIONS = [
  { value: 'Operations', label: 'Operations' },
  { value: 'Fleet & Dispatch', label: 'Fleet & Dispatch' },
  { value: 'Finance & Refunds', label: 'Finance & Refunds' },
  { value: 'Customer Support', label: 'Customer Support' },
  { value: 'Counter Desk', label: 'Counter Desk' },
  { value: 'Management', label: 'Management' },
];

interface RolesSectionProps {
  roleAccounts: Array<Record<string, unknown>>;
  operators: Array<Record<string, unknown>>;
  form: RoleAccountFormValues;
  creating: boolean;
  updatingId: string | null;
  lastCreatedCredentials: {
    fullName: string;
    role: string;
    department: string;
    identifier: string;
    password: string;
  } | null;
  onFormChange: (
    updater: (prev: RoleAccountFormValues) => RoleAccountFormValues
  ) => void;
  onCreate: (e: React.FormEvent) => void;
  onChangeRole: (userId: string, nextRole: AdminPanelRole) => void;
  onToggleActive: (userId: string, nextActive: boolean) => void;
  onResetPassword: (userId: string, newPassword: string) => Promise<boolean>;
}

export function RolesSection({
  roleAccounts,
  operators,
  form,
  creating,
  updatingId,
  lastCreatedCredentials,
  onFormChange,
  onCreate,
  onChangeRole,
  onToggleActive,
  onResetPassword,
}: RolesSectionProps) {
  const [query, setQuery] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [copied, setCopied] = useState(false);
  const [resetTargetId, setResetTargetId] = useState<string | null>(null);
  const [resetPasswordInput, setResetPasswordInput] = useState('');

  const filtered = query.trim()
    ? roleAccounts.filter((acc) => {
        const q = query.trim().toLowerCase();
        const profile = acc.profile as Record<string, unknown> | undefined;
        const adminUser = acc.adminUser as Record<string, unknown> | undefined;
        return (
          String(profile?.fullName ?? '').toLowerCase().includes(q) ||
          String(acc.email ?? '').toLowerCase().includes(q) ||
          String(acc.phone ?? '').toLowerCase().includes(q) ||
          String(acc.role ?? '').toLowerCase().includes(q) ||
          String(adminUser?.department ?? '').toLowerCase().includes(q)
        );
      })
    : roleAccounts;

  const copyCredentials = async () => {
    if (!lastCreatedCredentials || typeof navigator === 'undefined') return;
    const text = `LSD Travels Admin Panel Login\nName: ${lastCreatedCredentials.fullName}\nRole: ${lastCreatedCredentials.role} (${lastCreatedCredentials.department})\nLogin ID: ${lastCreatedCredentials.identifier}\nPassword: ${lastCreatedCredentials.password}`;
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const needsOperator =
    form.role === 'OPERATOR_ADMIN' || form.role === 'COUNTER_STAFF';

  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_390px]">
      <section className="rounded-[24px] border border-[#E1E4E7] bg-white p-4 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="m-0 font-display text-lg font-bold text-[#24272B]">
              Admin Panel Role Accounts ({filtered.length})
            </h2>
            <p className="mb-0 mt-0.5 text-xs text-[#737980]">
              Create role-based logins (Super Admin, Admin, Operator Manager, Counter Staff) for the web admin panel
            </p>
          </div>

          <div className="flex w-full max-w-xs items-center gap-2 rounded-full border-[1.5px] border-transparent bg-[#F3F4F5] px-4 focus-within:border-[#24272B]">
            <Search size={15} className="shrink-0 text-[#737980]" />
            <input
              className="w-full border-0 bg-transparent py-2 text-sm text-[#24272B] outline-none placeholder:text-[#737980]"
              placeholder="Search name, role, department..."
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
                  Admin Role Login Created · {lastCreatedCredentials.role}
                </div>
                <div className="mt-1 text-sm text-[#24272B]">
                  <strong>{lastCreatedCredentials.fullName}</strong> (
                  {lastCreatedCredentials.department}) · ID:{' '}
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
            title="No admin role accounts found"
            subtitle="Create a new Admin, Operator Manager, or Counter Staff login on the right."
          />
        ) : (
          <>
            <div className="space-y-3 md:hidden">
              {filtered.map((acc) => {
                const id = String(acc.id);
                const profile = acc.profile as Record<string, unknown> | undefined;
                const adminUser = acc.adminUser as Record<string, unknown> | undefined;
                const staff = acc.staffProfile as Record<string, unknown> | undefined;
                const op = staff?.operator as Record<string, unknown> | undefined;
                const fullName = String(profile?.fullName ?? 'Admin Staff');
                const currentRole = String(acc.role ?? 'ADMIN') as AdminPanelRole;
                const isActive = Boolean(acc.isActive);
                const busy = updatingId === id;

                return (
                  <div
                    key={id}
                    className="space-y-2.5 rounded-2xl border border-[#E1E4E7] bg-[#FAFAFB] p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-[#24272B]">{fullName}</div>
                        <div className="text-xs text-[#737980]">
                          {String(adminUser?.department ?? 'Operations')}
                          {op?.name ? ` · ${String(op.name)}` : ''}
                        </div>
                      </div>
                      <StatusPill status={isActive ? 'ACTIVE' : 'SUSPENDED'} />
                    </div>
                    <div className="truncate text-xs text-[#555A60]">
                      {String(acc.email ?? acc.phone ?? '—')}
                    </div>
                    <CustomSelect
                      label="Panel Role"
                      size="compact"
                      value={currentRole}
                      onChange={(next) => onChangeRole(id, next as AdminPanelRole)}
                      disabled={busy}
                      options={ROLE_OPTIONS}
                    />
                    <div className="flex flex-wrap justify-end gap-1.5 border-t border-[#E1E4E7]/80 pt-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setResetTargetId(resetTargetId === id ? null : id);
                          setResetPasswordInput('');
                        }}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#E1E4E7] bg-white px-3 py-1.5 text-xs font-semibold text-[#24272B] disabled:opacity-50"
                      >
                        <KeyRound size={12} />
                        <span>Password</span>
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onToggleActive(id, !isActive)}
                        className={`cursor-pointer rounded-full border-0 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50 ${
                          isActive ? 'bg-[#24272B]' : 'bg-[#23865B]'
                        }`}
                      >
                        {isActive ? 'Suspend' : 'Activate'}
                      </button>
                    </div>
                    {resetTargetId === id && (
                      <div className="flex flex-wrap items-center gap-2 border-t border-[#E1E4E7] pt-2">
                        <input
                          type="password"
                          className="w-full rounded-xl border border-[#E1E4E7] bg-white px-3 py-1.5 text-xs text-[#24272B] outline-none"
                          placeholder="New password (min 6 chars)"
                          value={resetPasswordInput}
                          onChange={(e) => setResetPasswordInput(e.target.value)}
                        />
                        <button
                          type="button"
                          disabled={busy || resetPasswordInput.trim().length < 6}
                          onClick={async () => {
                            const ok = await onResetPassword(
                              id,
                              resetPasswordInput.trim()
                            );
                            if (ok) {
                              setResetTargetId(null);
                              setResetPasswordInput('');
                            }
                          }}
                          className="cursor-pointer rounded-full border-0 bg-[#C62835] px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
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
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#E1E4E7] text-left text-xs font-semibold uppercase tracking-[0.4px] text-[#737980]">
                  <th className="px-3 py-3">User &amp; Department</th>
                  <th className="px-3 py-3">Login ID</th>
                  <th className="px-3 py-3">Panel Role</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((acc) => {
                  const id = String(acc.id);
                  const profile = acc.profile as Record<string, unknown> | undefined;
                  const adminUser = acc.adminUser as Record<string, unknown> | undefined;
                  const staff = acc.staffProfile as Record<string, unknown> | undefined;
                  const op = staff?.operator as Record<string, unknown> | undefined;
                  const fullName = String(profile?.fullName ?? 'Admin Staff');
                  const currentRole = String(acc.role ?? 'ADMIN') as AdminPanelRole;
                  const isActive = Boolean(acc.isActive);
                  const busy = updatingId === id;

                  return (
                    <React.Fragment key={id}>
                      <tr className="border-b border-[#E1E4E7]/70 transition hover:bg-[#F3F4F5]/60 last:border-b-0">
                        <td className="px-3 py-3.5 align-middle">
                          <div className="font-semibold text-[#24272B]">{fullName}</div>
                          <div className="mt-0.5 text-xs text-[#737980]">
                            {String(adminUser?.department ?? 'Operations')}
                            {op?.name ? ` · ${String(op.name)}` : ''}
                          </div>
                        </td>
                        <td className="px-3 py-3.5 align-middle">
                          <div className="font-medium text-[#24272B]">
                            {String(acc.email ?? '—')}
                          </div>
                          {acc.phone ? (
                            <div className="text-xs text-[#737980]">
                              {String(acc.phone)}
                            </div>
                          ) : null}
                        </td>
                        <td className="w-[195px] min-w-[175px] px-3 py-2.5 align-middle">
                          <CustomSelect
                            size="compact"
                            value={currentRole}
                            onChange={(next) =>
                              onChangeRole(id, next as AdminPanelRole)
                            }
                            disabled={busy}
                            options={ROLE_OPTIONS}
                          />
                        </td>
                        <td className="px-3 py-3.5 align-middle">
                          <StatusPill status={isActive ? 'ACTIVE' : 'SUSPENDED'} />
                        </td>
                        <td className="px-3 py-3.5 text-right align-middle">
                          <div className="inline-flex flex-wrap justify-end gap-1.5">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => {
                                setResetTargetId(resetTargetId === id ? null : id);
                                setResetPasswordInput('');
                              }}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#E1E4E7] bg-white px-3 py-1.5 text-xs font-semibold text-[#24272B] transition hover:border-[#24272B] disabled:opacity-50"
                            >
                              <KeyRound size={12} />
                              <span>Password</span>
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => onToggleActive(id, !isActive)}
                              className={`cursor-pointer rounded-full border-0 px-3 py-1.5 text-xs font-semibold text-white transition disabled:opacity-50 ${
                                isActive
                                  ? 'bg-[#24272B] hover:bg-[#C62835]'
                                  : 'bg-[#23865B] hover:opacity-90'
                              }`}
                            >
                              {isActive ? 'Suspend' : 'Activate'}
                            </button>
                          </div>
                        </td>
                      </tr>
                      {resetTargetId === id && (
                        <tr className="border-b border-[#E1E4E7] bg-[#F8F9FA]">
                          <td colSpan={5} className="px-3 py-3">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs font-semibold text-[#555A60]">
                                New password for {fullName}:
                              </span>
                              <input
                                type="password"
                                className="min-w-[200px] rounded-xl border border-[#E1E4E7] bg-white px-3 py-1.5 text-xs text-[#24272B] outline-none focus:border-[#24272B]"
                                placeholder="Min 6 characters"
                                value={resetPasswordInput}
                                onChange={(e) => setResetPasswordInput(e.target.value)}
                              />
                              <button
                                type="button"
                                disabled={busy || resetPasswordInput.trim().length < 6}
                                onClick={async () => {
                                  const ok = await onResetPassword(
                                    id,
                                    resetPasswordInput.trim()
                                  );
                                  if (ok) {
                                    setResetTargetId(null);
                                    setResetPasswordInput('');
                                  }
                                }}
                                className="cursor-pointer rounded-full border-0 bg-[#C62835] px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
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
                            </div>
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
        <h2 className="m-0 flex items-center gap-2 font-display text-lg font-bold text-[#24272B]">
          <Shield size={18} className="text-[#C62835]" />
          <span>Create Admin Role Login</span>
        </h2>
        <p className="mb-4 mt-1 text-xs text-[#737980]">
          Issue credentials with role-scoped access to sign into the Admin Panel
        </p>

        <div className="space-y-3.5">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#555A60]">
              Full Name *
            </label>
            <input
              className={FIELD_CLS}
              placeholder="e.g. Kiran Reddy"
              value={form.fullName}
              onChange={(e) =>
                onFormChange((p) => ({ ...p, fullName: e.target.value }))
              }
              required
            />
          </div>

          <CustomSelect
            label="Panel Role *"
            value={form.role}
            onChange={(val) =>
              onFormChange((p) => ({
                ...p,
                role: val as AdminPanelRole,
                department:
                  val === 'COUNTER_STAFF'
                    ? 'Counter Desk'
                    : val === 'OPERATOR_ADMIN'
                      ? 'Fleet & Dispatch'
                      : p.department || 'Operations',
              }))
            }
            options={ROLE_OPTIONS}
          />

          <CustomSelect
            label="Department"
            value={form.department}
            onChange={(val) => onFormChange((p) => ({ ...p, department: val }))}
            options={DEPARTMENT_OPTIONS}
          />

          {needsOperator && (
            <CustomSelect
              label="Assigned Operator"
              searchable
              value={form.operatorId}
              onChange={(operatorId) =>
                onFormChange((p) => ({ ...p, operatorId }))
              }
              placeholder="Select bus operator"
              options={operators.map((o) => ({
                value: String(o.id),
                label: String(o.name),
              }))}
            />
          )}

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#555A60]">
              Login Email *
            </label>
            <input
              type="email"
              className={FIELD_CLS}
              placeholder="e.g. manager@lsdtravels.com"
              value={form.email}
              onChange={(e) =>
                onFormChange((p) => ({ ...p, email: e.target.value }))
              }
              required
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#555A60]">
              Mobile Number (Optional)
            </label>
            <input
              className={FIELD_CLS}
              placeholder="+919876543210"
              value={form.phone}
              onChange={(e) =>
                onFormChange((p) => ({ ...p, phone: e.target.value }))
              }
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#555A60]">
              Login Password *
            </label>
            <div className="relative flex items-center">
              <input
                type={showPassword ? 'text' : 'password'}
                className={`${FIELD_CLS} pr-11`}
                placeholder="Min 6 characters"
                value={form.password}
                onChange={(e) =>
                  onFormChange((p) => ({ ...p, password: e.target.value }))
                }
                minLength={6}
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3.5 cursor-pointer border-0 bg-transparent text-[#737980] hover:text-[#24272B]"
                aria-label="Toggle password visibility"
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={creating}
            className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full border-0 bg-[#C62835] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#AE1F2B] disabled:opacity-60"
          >
            <ShieldPlus size={16} />
            <span>{creating ? 'Creating Role Login...' : 'Create Role Account'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
