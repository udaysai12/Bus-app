'use client';

import React from 'react';
import dynamic from 'next/dynamic';
import { AlertCircle, RefreshCw } from 'lucide-react';

const AppLottieCanvas = dynamic(
  () => import('@/components/ui/AppLottieCanvas'),
  { ssr: false }
);

export function AppSplashLoader({
  message = 'Preparing LSD Travels Console...',
}: {
  message?: string;
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-white px-6 text-center">
      <div className="animate-auth-enter flex flex-col items-center">
        <div className="h-[220px] w-[280px]">
          <AppLottieCanvas src="/animations/bus_transport.json" />
        </div>
        <span className="mt-1 inline-flex items-center gap-2 rounded-full bg-[#F3F4F5] px-4 py-1.5 text-xs font-bold tracking-[0.5px] text-[#24272B]">
          <span className="h-2 w-2 animate-pulse rounded-full bg-[#C62835]" />
          LSD TRAVELS ADMIN
        </span>
        <p className="mt-3 text-sm font-medium text-[#737980]">{message}</p>
      </div>
    </div>
  );
}

export function BusLoadingState({
  message = 'Loading luxury coaches...',
  compact = false,
}: {
  message?: string;
  compact?: boolean;
}) {
  return (
    <div
      className={
        compact
          ? 'flex flex-col items-center justify-center rounded-[24px] border border-[#E1E4E7] bg-white px-6 py-7 text-center'
          : 'flex min-h-screen w-full flex-col items-center justify-center bg-white px-6 text-center'
      }
    >
      <div className={compact ? 'h-[125px] w-[180px]' : 'h-[200px] w-[280px]'}>
        <AppLottieCanvas src="/animations/bus_motion.json" />
      </div>
      <p className="mt-3 text-sm font-semibold text-[#555A60]">{message}</p>
    </div>
  );
}

export function EmptyStateCard({
  title,
  subtitle,
}: {
  title: string;
  subtitle: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
      <div className="h-[155px] w-[195px]">
        <AppLottieCanvas src="/animations/empty_box.json" />
      </div>
      <h4 className="mb-1 mt-2 font-display text-base font-bold text-[#24272B]">
        {title}
      </h4>
      <p className="m-0 max-w-sm text-sm text-[#737980]">{subtitle}</p>
    </div>
  );
}

export function ErrorStateCard({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[24px] border border-[#D84040]/25 bg-white px-6 py-10 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#D84040]/10 text-[#D84040]">
        <AlertCircle size={24} />
      </div>
      <h3 className="mb-1 mt-3 font-display text-lg font-bold text-[#24272B]">
        Something went wrong
      </h3>
      <p className="m-0 max-w-md text-sm text-[#737980]">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-5 inline-flex cursor-pointer items-center gap-2 rounded-full border-0 bg-[#C62835] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#AE1F2B]"
        >
          <RefreshCw size={15} />
          <span>Retry</span>
        </button>
      )}
    </div>
  );
}

const STATUS_BADGE_MAP: Record<string, string> = {
  CONFIRMED: 'bg-[#23865B]/12 text-[#23865B] border-[#23865B]/25',
  SUCCESS: 'bg-[#23865B]/12 text-[#23865B] border-[#23865B]/25',
  ACTIVE: 'bg-[#23865B]/12 text-[#23865B] border-[#23865B]/25',
  SCHEDULED: 'bg-[#24272B]/8 text-[#24272B] border-[#24272B]/15',
  PENDING_PAYMENT: 'bg-[#E5A12B]/15 text-[#9A670D] border-[#E5A12B]/35',
  PENDING: 'bg-[#E5A12B]/15 text-[#9A670D] border-[#E5A12B]/35',
  CANCELLED: 'bg-[#D84040]/12 text-[#D84040] border-[#D84040]/25',
  FAILED: 'bg-[#D84040]/12 text-[#D84040] border-[#D84040]/25',
};

export function StatusPill({ status }: { status: string }) {
  const key = status.toUpperCase();
  const tone =
    STATUS_BADGE_MAP[key] ??
    'bg-[#F3F4F5] text-[#555A60] border-[#E1E4E7]';

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11.5px] font-bold tracking-[0.2px] ${tone}`}
    >
      {key.replaceAll('_', ' ')}
    </span>
  );
}
