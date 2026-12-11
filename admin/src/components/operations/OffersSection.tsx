'use client';

import React, { useState } from 'react';
import { Tag, Trash2 } from 'lucide-react';
import { EmptyStateCard, StatusPill } from '@/components/ui/AppStateViews';

const FIELD_CLS =
  'w-full rounded-2xl border-[1.5px] border-transparent bg-[#F3F4F5] px-4 py-3 text-sm text-[#24272B] outline-none transition focus:border-[#24272B]';

interface OffersSectionProps {
  coupons: Array<Record<string, unknown>>;
  couponCode: string;
  couponTitle: string;
  couponDiscount: string;
  couponMinAmount: string;
  creating: boolean;
  deletingCouponId: string | null;
  onCodeChange: (val: string) => void;
  onTitleChange: (val: string) => void;
  onDiscountChange: (val: string) => void;
  onMinAmountChange: (val: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  onDeleteCoupon: (couponId: string) => void;
}

export function OffersSection({
  coupons,
  couponCode,
  couponTitle,
  couponDiscount,
  couponMinAmount,
  creating,
  deletingCouponId,
  onCodeChange,
  onTitleChange,
  onDiscountChange,
  onMinAmountChange,
  onSubmit,
  onDeleteCoupon,
}: OffersSectionProps) {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[360px_minmax(0,1fr)]">
      <form
        className="rounded-[24px] border border-[#E1E4E7] bg-white p-6"
        onSubmit={onSubmit}
      >
        <h2 className="mt-0 flex items-center gap-2 font-display text-lg font-bold text-[#24272B]">
          <Tag size={18} className="text-[#C62835]" />
          <span>Create New Offer</span>
        </h2>
        <p className="mb-4 mt-1 text-xs text-[#737980]">
          Publish flat discount promo codes valid for 30 days.
        </p>
        <div className="space-y-3">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#555A60]">
              Coupon Code
            </label>
            <input
              className={FIELD_CLS}
              placeholder="e.g. WEEKEND150"
              value={couponCode}
              onChange={(e) => onCodeChange(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#555A60]">
              Offer Title
            </label>
            <input
              className={FIELD_CLS}
              placeholder="e.g. Flat ₹150 Off Weekend Rides"
              value={couponTitle}
              onChange={(e) => onTitleChange(e.target.value)}
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#555A60]">
                Discount (₹)
              </label>
              <input
                type="number"
                min={10}
                className={FIELD_CLS}
                value={couponDiscount}
                onChange={(e) => onDiscountChange(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#555A60]">
                Min Fare (₹)
              </label>
              <input
                type="number"
                min={0}
                className={FIELD_CLS}
                value={couponMinAmount}
                onChange={(e) => onMinAmountChange(e.target.value)}
                required
              />
            </div>
          </div>
        </div>
        <button
          className="mt-5 w-full cursor-pointer rounded-full border-0 bg-[#C62835] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#AE1F2B] disabled:opacity-60"
          type="submit"
          disabled={creating}
        >
          {creating ? 'Publishing...' : 'Publish Coupon'}
        </button>
      </form>

      <section className="rounded-[24px] border border-[#E1E4E7] bg-white p-6">
        <div className="mb-4">
          <h2 className="m-0 font-display text-lg font-bold text-[#24272B]">
            Active Coupons ({coupons.length})
          </h2>
          <p className="mb-0 mt-0.5 text-xs text-[#737980]">
            Offers currently available in the mobile checkout flow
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
                      <StatusPill status={c.isActive ? 'ACTIVE' : 'CANCELLED'} />
                    </div>
                    <h3 className="mb-1 mt-3 font-display text-base font-bold text-[#24272B]">
                      {String(c.title)}
                    </h3>
                    <p className="m-0 text-xs text-[#737980]">
                      {isPercent
                        ? `${String(c.discountValue)}% off`
                        : `Flat ₹${String(c.discountValue)} off`}{' '}
                      · Min booking ₹{String(c.minBookingAmount ?? 0)}
                    </p>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E1E4E7] pt-3 text-xs text-[#555A60]">
                    <div>
                      <span>Used {String(c.usedCount ?? 0)} times</span>
                      <span className="mx-1.5 text-[#AEB3B8]">·</span>
                      <span>
                        Valid till{' '}
                        {c.validUntil
                          ? new Date(String(c.validUntil)).toLocaleDateString('en-IN')
                          : '—'}
                      </span>
                    </div>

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
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
