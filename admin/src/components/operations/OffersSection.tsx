'use client';

import React, { useState } from 'react';
import { PauseCircle, PlayCircle, Tag, Trash2 } from 'lucide-react';
import { CustomSelect } from '@/components/ui/CustomSelect';
import { EmptyStateCard, StatusPill } from '@/components/ui/AppStateViews';

const FIELD_CLS =
  'w-full rounded-2xl border-[1.5px] border-transparent bg-[#F3F4F5] px-4 py-2.5 text-sm text-[#24272B] outline-none transition focus:border-[#24272B]';

export interface CouponFormValues {
  code: string;
  title: string;
  description: string;
  discountType: 'FLAT' | 'PERCENTAGE';
  discountValue: string;
  maxDiscount: string;
  minBookingAmount: string;
  usageLimit: string;
  perUserLimit: string;
  perDayLimit: string;
  maxTotalBudget: string;
  validFrom: string;
  validUntil: string;
  firstBookingOnly: boolean;
  isStackable: boolean;
  operatorId: string;
  routeId: string;
  channel: '' | 'ONLINE' | 'COUNTER' | 'CONDUCTOR';
  seatType: '' | 'SLEEPER' | 'SEATER';
}

interface OffersSectionProps {
  coupons: Array<Record<string, unknown>>;
  couponAnalytics?: Array<Record<string, unknown>>;
  operators: Array<Record<string, unknown>>;
  routes: Array<Record<string, unknown>>;
  form: CouponFormValues;
  creating: boolean;
  updatingCouponId: string | null;
  deletingCouponId: string | null;
  onFormChange: (updater: (prev: CouponFormValues) => CouponFormValues) => void;
  onSubmit: (e: React.FormEvent) => void;
  onToggleActive: (couponId: string, nextActive: boolean) => void;
  onDeleteCoupon: (couponId: string) => void;
}

export function OffersSection({
  coupons,
  couponAnalytics = [],
  operators,
  routes,
  form,
  creating,
  updatingCouponId,
  deletingCouponId,
  onFormChange,
  onSubmit,
  onToggleActive,
  onDeleteCoupon,
}: OffersSectionProps) {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  return (
    <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[410px_minmax(0,1fr)]">
      <form
        className="rounded-[24px] border border-[#E1E4E7] bg-white p-4 sm:p-6"
        onSubmit={onSubmit}
      >
        <h2 className="mt-0 flex items-center gap-2 font-display text-lg font-bold text-[#24272B]">
          <Tag size={18} className="text-[#C62835]" />
          <span>Create Promo Offer</span>
        </h2>
        <p className="mb-4 mt-1 text-xs text-[#737980]">
          Configure max total users, per-user cap, budget, percentages, and route/operator scope.
        </p>

        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#555A60]">
                Coupon Code
              </label>
              <input
                className={FIELD_CLS}
                placeholder="e.g. SAVE20"
                value={form.code}
                onChange={(e) =>
                  onFormChange((p) => ({ ...p, code: e.target.value.toUpperCase() }))
                }
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#555A60]">
                Discount Type
              </label>
              <select
                className={FIELD_CLS}
                value={form.discountType}
                onChange={(e) =>
                  onFormChange((p) => ({
                    ...p,
                    discountType: e.target.value as 'FLAT' | 'PERCENTAGE',
                  }))
                }
              >
                <option value="FLAT">Flat (₹ Off)</option>
                <option value="PERCENTAGE">Percentage (% Off)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#555A60]">
              Offer Title
            </label>
            <input
              className={FIELD_CLS}
              placeholder="e.g. 20% Off Sleeper Trips (First 100 Users)"
              value={form.title}
              onChange={(e) => onFormChange((p) => ({ ...p, title: e.target.value }))}
              required
            />
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#555A60]">
                {form.discountType === 'PERCENTAGE' ? 'Percent (%)' : 'Amount (₹)'}
              </label>
              <input
                type="number"
                min={1}
                className={FIELD_CLS}
                value={form.discountValue}
                onChange={(e) =>
                  onFormChange((p) => ({ ...p, discountValue: e.target.value }))
                }
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#555A60]">
                Max Off (₹)
              </label>
              <input
                type="number"
                min={0}
                placeholder="Optional"
                className={FIELD_CLS}
                value={form.maxDiscount}
                onChange={(e) =>
                  onFormChange((p) => ({ ...p, maxDiscount: e.target.value }))
                }
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#555A60]">
                Min Fare (₹)
              </label>
              <input
                type="number"
                min={0}
                className={FIELD_CLS}
                value={form.minBookingAmount}
                onChange={(e) =>
                  onFormChange((p) => ({ ...p, minBookingAmount: e.target.value }))
                }
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#555A60]">
                Max Total Uses
              </label>
              <input
                type="number"
                min={1}
                className={FIELD_CLS}
                value={form.usageLimit}
                onChange={(e) =>
                  onFormChange((p) => ({ ...p, usageLimit: e.target.value }))
                }
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#555A60]">
                Per User Limit
              </label>
              <input
                type="number"
                min={0}
                className={FIELD_CLS}
                value={form.perUserLimit}
                onChange={(e) =>
                  onFormChange((p) => ({ ...p, perUserLimit: e.target.value }))
                }
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#555A60]">
                Budget Cap (₹)
              </label>
              <input
                type="number"
                min={0}
                placeholder="Optional"
                className={FIELD_CLS}
                value={form.maxTotalBudget}
                onChange={(e) =>
                  onFormChange((p) => ({ ...p, maxTotalBudget: e.target.value }))
                }
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#555A60]">
                Valid From
              </label>
              <input
                type="date"
                className={FIELD_CLS}
                value={form.validFrom}
                onChange={(e) =>
                  onFormChange((p) => ({ ...p, validFrom: e.target.value }))
                }
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#555A60]">
                Valid Until
              </label>
              <input
                type="date"
                className={FIELD_CLS}
                value={form.validUntil}
                onChange={(e) =>
                  onFormChange((p) => ({ ...p, validUntil: e.target.value }))
                }
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#555A60]">
                Channel
              </label>
              <select
                className={FIELD_CLS}
                value={form.channel}
                onChange={(e) =>
                  onFormChange((p) => ({
                    ...p,
                    channel: e.target.value as CouponFormValues['channel'],
                  }))
                }
              >
                <option value="">All Channels</option>
                <option value="ONLINE">Mobile / Online</option>
                <option value="COUNTER">Counter POS</option>
                <option value="CONDUCTOR">Conductor Onboard</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#555A60]">
                Seat Type
              </label>
              <select
                className={FIELD_CLS}
                value={form.seatType}
                onChange={(e) =>
                  onFormChange((p) => ({
                    ...p,
                    seatType: e.target.value as CouponFormValues['seatType'],
                  }))
                }
              >
                <option value="">All Seat Types</option>
                <option value="SLEEPER">Sleeper Only</option>
                <option value="SEATER">Seater Only</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <CustomSelect
              label="Operator (Optional)"
              value={form.operatorId}
              onChange={(val) => onFormChange((p) => ({ ...p, operatorId: val }))}
              options={[
                { value: '', label: 'All Operators' },
                ...operators.map((op) => ({
                  value: String(op.id),
                  label: String(op.name),
                })),
              ]}
            />
            <CustomSelect
              label="Route (Optional)"
              value={form.routeId}
              onChange={(val) => onFormChange((p) => ({ ...p, routeId: val }))}
              options={[
                { value: '', label: 'All Routes' },
                ...routes.map((rt) => {
                  const o = rt.originCity as { name?: string } | undefined;
                  const d = rt.destinationCity as { name?: string } | undefined;
                  return {
                    value: String(rt.id),
                    label: `${o?.name ?? ''} -> ${d?.name ?? ''}`,
                  };
                }),
              ]}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#555A60]">
                Per Day Limit (Optional)
              </label>
              <input
                type="number"
                min={0}
                placeholder="No daily cap"
                className={FIELD_CLS}
                value={form.perDayLimit}
                onChange={(e) =>
                  onFormChange((p) => ({ ...p, perDayLimit: e.target.value }))
                }
              />
            </div>
            <label className="mt-5 flex cursor-pointer items-center gap-2 rounded-xl bg-[#F8F9FA] px-3 py-2 text-xs font-semibold text-[#555A60]">
              <input
                type="checkbox"
                checked={form.isStackable}
                onChange={(e) =>
                  onFormChange((p) => ({ ...p, isStackable: e.target.checked }))
                }
              />
              <span>Stackable Promo</span>
            </label>
          </div>

          <label className="flex cursor-pointer items-center gap-2 rounded-xl bg-[#F8F9FA] px-3 py-2 text-xs font-semibold text-[#555A60]">
            <input
              type="checkbox"
              checked={form.firstBookingOnly}
              onChange={(e) =>
                onFormChange((p) => ({ ...p, firstBookingOnly: e.target.checked }))
              }
            />
            <span>Restrict to First-Time Users (First Booking Only)</span>
          </label>
        </div>

        <button
          className="mt-5 w-full cursor-pointer rounded-full border-0 bg-[#C62835] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#AE1F2B] disabled:opacity-60"
          type="submit"
          disabled={creating}
        >
          {creating ? 'Publishing...' : 'Publish Offer'}
        </button>
      </form>

      <section className="rounded-[24px] border border-[#E1E4E7] bg-white p-4 sm:p-6">
        <div className="mb-4">
          <h2 className="m-0 font-display text-lg font-bold text-[#24272B]">
            Configured Offers ({coupons.length})
          </h2>
          <p className="mb-0 mt-0.5 text-xs text-[#737980]">
            Live usage counts, per-user limits, budget caps, and targeting rules
          </p>
        </div>

        {coupons.length === 0 ? (
          <EmptyStateCard
            title="No offers created yet"
            subtitle="Publish your first promo coupon from the form on the left."
          />
        ) : (
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
            {coupons.map((c) => {
              const id = String(c.id);
              const isPercent = String(c.discountType) === 'PERCENTAGE';
              const used = Number(c.usedCount ?? 0);
              const limit = Math.max(1, Number(c.usageLimit ?? 1000));
              const perUser = Number(c.perUserLimit ?? 0);
              const budget = c.maxTotalBudget != null ? Number(c.maxTotalBudget) : null;
              const spent = Number(c.spentBudget ?? 0);
              const pct = Math.min(100, Math.round((used / limit) * 100));
              const isActive = Boolean(c.isActive);
              const isUpdating = updatingCouponId === id;
              const isConfirming = confirmDeleteId === id;
              const isDeleting = deletingCouponId === id;

              return (
                <div
                  key={id}
                  className="flex flex-col justify-between rounded-2xl border border-dashed border-[#C62835]/35 bg-[#F3F4F5]/60 p-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex rounded-full bg-[#C62835] px-3 py-1 font-mono text-xs font-extrabold tracking-[0.6px] text-white">
                        {String(c.code)}
                      </span>
                      <StatusPill status={isActive ? 'ACTIVE' : 'CANCELLED'} />
                    </div>
                    <h3 className="mb-1 mt-3 font-display text-base font-bold text-[#24272B]">
                      {String(c.title)}
                    </h3>
                    <p className="m-0 text-xs text-[#737980]">
                      {isPercent
                        ? `${String(c.discountValue)}% off`
                        : `Flat ₹${String(c.discountValue)} off`}
                      {c.maxDiscount ? ` (Up to ₹${String(c.maxDiscount)})` : ''}
                      {' · '}Min fare ₹{String(c.minBookingAmount ?? 0)}
                    </p>

                    <div className="mt-2.5 space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] font-semibold text-[#555A60]">
                        <span>
                          Uses: {used} / {limit}
                        </span>
                        <span>
                          {perUser > 0 ? `Max ${perUser}/user` : 'Unlimited/user'}
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E1E4E7]">
                        <div
                          className="h-full rounded-full bg-[#C62835]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      {budget != null && (
                        <div className="text-[11px] font-semibold text-[#555A60]">
                          Budget: ₹{Math.round(spent)} / ₹{Math.round(budget)}
                        </div>
                      )}
                    </div>

                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {Boolean(c.firstBookingOnly) && (
                        <span className="rounded-md bg-white px-2 py-0.5 text-[10px] font-bold text-[#24272B]">
                          FIRST RIDE
                        </span>
                      )}
                      {Boolean(c.channel) && (
                        <span className="rounded-md bg-white px-2 py-0.5 text-[10px] font-bold text-[#24272B]">
                          {String(c.channel)}
                        </span>
                      )}
                      {Boolean(c.seatType) && (
                        <span className="rounded-md bg-white px-2 py-0.5 text-[10px] font-bold text-[#24272B]">
                          {String(c.seatType)}
                        </span>
                      )}
                      {Boolean((c.operator as { name?: string } | undefined)?.name) && (
                        <span className="rounded-md bg-white px-2 py-0.5 text-[10px] font-bold text-[#24272B]">
                          {String((c.operator as { name: string }).name)}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E1E4E7] pt-3 text-xs text-[#555A60]">
                    <span>
                      Valid till{' '}
                      {c.validUntil
                        ? new Date(String(c.validUntil)).toLocaleDateString('en-IN')
                        : '—'}
                    </span>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isUpdating || isDeleting}
                        onClick={() => onToggleActive(id, !isActive)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#E1E4E7] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#24272B] hover:border-[#24272B] disabled:opacity-60"
                      >
                        {isActive ? <PauseCircle size={12} /> : <PlayCircle size={12} />}
                        <span>{isActive ? 'Pause' : 'Resume'}</span>
                      </button>

                      {isConfirming ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isDeleting}
                            onClick={() => {
                              setConfirmDeleteId(null);
                              onDeleteCoupon(id);
                            }}
                            className="cursor-pointer rounded-full border-0 bg-[#C62835] px-3 py-1 text-[11px] font-semibold text-white transition hover:bg-[#AE1F2B] disabled:opacity-60"
                          >
                            {isDeleting ? 'Deleting...' : 'Confirm'}
                          </button>
                          <button
                            type="button"
                            disabled={isDeleting}
                            onClick={() => setConfirmDeleteId(null)}
                            className="cursor-pointer rounded-full border border-[#E1E4E7] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#555A60] hover:border-[#24272B]"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={isDeleting}
                          onClick={() => setConfirmDeleteId(id)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#D84040]/25 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#D84040] transition hover:bg-[#D84040] hover:text-white disabled:opacity-60"
                        >
                          <Trash2 size={12} />
                          <span>{isDeleting ? 'Deleting...' : 'Delete'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {couponAnalytics.length > 0 && (
          <div className="mt-6 border-t border-[#E1E4E7] pt-5">
            <h3 className="m-0 mb-3 text-sm font-extrabold text-[#24272B]">
              Campaign Analytics & Conversion ROI
            </h3>
            <div className="space-y-2">
              {couponAnalytics.slice(0, 8).map((a) => (
                <div
                  key={String(a.id)}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E1E4E7] bg-[#F8F9FA] px-3 py-2.5 text-xs"
                >
                  <div>
                    <span className="font-bold text-[#24272B]">{String(a.code)}</span> • Uses:{' '}
                    {String(a.usedCount)}/{String(a.usageLimit)} • Apps: {String(a.applicationsCount)}
                  </div>
                  <div className="font-semibold text-[#555A60]">
                    Conv: {String(a.conversionRatePct)}% • Cost: ₹{String(a.discountCost)} • Rev: ₹
                    {String(a.incrementalRevenue)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
