'use client';

import React from 'react';
import { Megaphone, Search } from 'lucide-react';
import { EmptyStateCard, StatusPill } from '@/components/ui/AppStateViews';

const FIELD_CLS =
  'w-full rounded-2xl border-[1.5px] border-transparent bg-[#F3F4F5] px-4 py-3 text-sm text-[#24272B] outline-none transition focus:border-[#24272B]';

interface UsersSectionProps {
  users: Array<Record<string, unknown>>;
  userQuery: string;
  notifyTitle: string;
  notifyBody: string;
  sending: boolean;
  onUserQueryChange: (val: string) => void;
  onNotifyTitleChange: (val: string) => void;
  onNotifyBodyChange: (val: string) => void;
  onSendBroadcast: (e: React.FormEvent) => void;
}

export function UsersSection({
  users,
  userQuery,
  notifyTitle,
  notifyBody,
  sending,
  onUserQueryChange,
  onNotifyTitleChange,
  onNotifyBodyChange,
  onSendBroadcast,
}: UsersSectionProps) {
  const filteredUsers = userQuery.trim()
    ? users.filter((u) => {
        const q = userQuery.trim().toLowerCase();
        const profile = u.profile as Record<string, unknown> | undefined;
        const name = String(profile?.fullName ?? '').toLowerCase();
        const email = String(u.email ?? '').toLowerCase();
        const phone = String(u.phone ?? '').toLowerCase();
        return name.includes(q) || email.includes(q) || phone.includes(q);
      })
    : users;

  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
      <section className="rounded-[24px] border border-[#E1E4E7] bg-white p-4 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="m-0 font-display text-lg font-bold text-[#24272B]">
              Registered Users ({filteredUsers.length})
            </h2>
            <p className="mb-0 mt-0.5 text-xs text-[#737980]">
              Travelers and admins across LSD Travels
            </p>
          </div>

          <div className="flex w-full max-w-xs items-center gap-2 rounded-full border-[1.5px] border-transparent bg-[#F3F4F5] px-4 focus-within:border-[#24272B]">
            <Search size={15} className="shrink-0 text-[#737980]" />
            <input
              className="w-full border-0 bg-transparent py-2 text-sm text-[#24272B] outline-none placeholder:text-[#737980]"
              placeholder="Filter name, email, phone..."
              value={userQuery}
              onChange={(e) => onUserQueryChange(e.target.value)}
            />
          </div>
        </div>

        {filteredUsers.length === 0 ? (
          <EmptyStateCard
            title="No users found"
            subtitle="Try adjusting your search query."
          />
        ) : (
          <>
            <div className="space-y-2.5 md:hidden">
              {filteredUsers.map((u) => {
                const profile = u.profile as Record<string, unknown> | undefined;
                const fullName = String(profile?.fullName ?? 'Traveler');
                const count = u._count as Record<string, unknown> | undefined;
                return (
                  <div
                    key={String(u.id)}
                    className="space-y-2 rounded-2xl border border-[#E1E4E7] bg-[#FAFAFB] p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#24272B] text-xs font-bold text-white">
                          {fullName.slice(0, 1).toUpperCase()}
                        </span>
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-[#24272B]">{fullName}</div>
                          <div className="truncate text-xs text-[#737980]">
                            {String(u.email ?? u.phone ?? '—')}
                          </div>
                        </div>
                      </div>
                      <StatusPill status={u.isActive ? 'ACTIVE' : 'CANCELLED'} />
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="inline-flex rounded-full bg-white px-2.5 py-0.5 font-bold text-[#24272B] ring-1 ring-[#E1E4E7]">
                        {String(u.role)}
                      </span>
                      <span className="font-semibold text-[#555A60]">
                        {String(count?.bookings ?? 0)} trips
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#E1E4E7] text-left text-xs font-semibold uppercase tracking-[0.4px] text-[#737980]">
                  <th className="px-3 py-3">User</th>
                  <th className="px-3 py-3">Contact</th>
                  <th className="px-3 py-3">Role</th>
                  <th className="px-3 py-3 text-right">Trips</th>
                  <th className="px-3 py-3">Status</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((u) => {
                  const profile = u.profile as Record<string, unknown> | undefined;
                  const fullName = String(profile?.fullName ?? 'Traveler');
                  const count = u._count as Record<string, unknown> | undefined;
                  return (
                    <tr
                      key={String(u.id)}
                      className="border-b border-[#E1E4E7]/70 transition hover:bg-[#F3F4F5]/60 last:border-b-0"
                    >
                      <td className="px-3 py-3.5 align-middle">
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#24272B] text-xs font-bold text-white">
                            {fullName.slice(0, 1).toUpperCase()}
                          </span>
                          <div>
                            <div className="font-semibold text-[#24272B]">
                              {fullName}
                            </div>
                            <div className="text-xs text-[#737980]">
                              Joined{' '}
                              {u.createdAt
                                ? new Date(String(u.createdAt)).toLocaleDateString(
                                    'en-IN'
                                  )
                                : '—'}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3.5 align-middle">
                        <div className="text-[#24272B]">
                          {String(u.email ?? '—')}
                        </div>
                        <div className="text-xs text-[#737980]">
                          {String(u.phone ?? '')}
                        </div>
                      </td>
                      <td className="px-3 py-3.5 align-middle">
                        <span className="inline-flex rounded-full bg-[#F3F4F5] px-2.5 py-0.5 text-xs font-bold text-[#24272B]">
                          {String(u.role)}
                        </span>
                      </td>
                      <td className="px-3 py-3.5 text-right align-middle font-bold tabular-nums text-[#24272B]">
                        {String(count?.bookings ?? 0)}
                      </td>
                      <td className="px-3 py-3.5 align-middle">
                        <StatusPill status={u.isActive ? 'ACTIVE' : 'CANCELLED'} />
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

      <form
        className="rounded-[24px] border border-[#E1E4E7] bg-white p-4 sm:p-6"
        onSubmit={onSendBroadcast}
      >
        <h2 className="mt-0 flex items-center gap-2 font-display text-lg font-bold text-[#24272B]">
          <Megaphone size={18} className="text-[#C62835]" />
          <span>Broadcast Notification</span>
        </h2>
        <p className="mb-4 mt-1 text-xs text-[#737980]">
          Send an instant push &amp; in-app notification to all {users.length} active users.
        </p>
        <div className="space-y-3">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#555A60]">
              Alert Title
            </label>
            <input
              className={FIELD_CLS}
              placeholder="e.g. Weekend Flash Sale"
              value={notifyTitle}
              onChange={(e) => onNotifyTitleChange(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#555A60]">
              Message Body
            </label>
            <textarea
              rows={4}
              className={`${FIELD_CLS} resize-none`}
              placeholder="Write your announcement..."
              value={notifyBody}
              onChange={(e) => onNotifyBodyChange(e.target.value)}
              required
            />
          </div>
        </div>
        <button
          className="mt-5 w-full cursor-pointer rounded-full border-0 bg-[#24272B] px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
          type="submit"
          disabled={sending}
        >
          {sending ? 'Sending...' : 'Send Broadcast'}
        </button>
      </form>
    </div>
  );
}
