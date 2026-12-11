'use client';

import React from 'react';
import dynamic from 'next/dynamic';

const LoginSideLottie = dynamic(
  () => import('@/components/auth/LoginSideLottie'),
  { ssr: false }
);

export function LoginShowcasePanel() {
  return (
    <aside
      className="animate-auth-enter order-2 flex flex-col items-center px-4 py-3 text-center lg:order-1"
      aria-label="LSD Travels Operations Showcase"
    >
      <div className="inline-flex items-center gap-2 rounded-full border border-[#E1E4E7] bg-[#F3F4F5] px-3.5 py-1.5 text-[11.5px] font-bold tracking-[0.6px] text-[#24272B]">
        <span className="h-2 w-2 rounded-full bg-[#C62835]" />
        <span>FLEET &amp; BOOKING CONSOLE</span>
      </div>

      <LoginSideLottie />

      <div>
        <h2 className="mb-2 mt-1 font-display text-lg font-bold text-[#24272B] lg:text-[22px]">
          Manage routes &amp; travelers seamlessly
        </h2>
        <p className="mx-auto max-w-[360px] text-sm leading-relaxed text-[#737980]">
          Track live coach departures, seat inventory, and customer bookings
          from one operations hub.
        </p>
      </div>
    </aside>
  );
}
