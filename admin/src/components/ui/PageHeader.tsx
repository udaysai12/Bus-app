'use client';

import React from 'react';

interface PageHeaderProps {
  badge: React.ReactNode;
  title: string;
  subtitle: string;
  actions?: React.ReactNode;
}

export function PageHeader({
  badge,
  title,
  subtitle,
  actions,
}: PageHeaderProps) {
  return (
    <header className="flex w-full flex-wrap items-center justify-between gap-4 border-b border-[#E1E4E7] bg-white/95 px-5 py-4 shadow-[0_1px_4px_rgba(36,39,43,0.04)] backdrop-blur-sm md:sticky md:top-0 md:z-20 md:px-8 md:py-5">
      <div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F3F4F5] px-3 py-1 text-[11px] font-bold tracking-[0.4px] text-[#555A60]">
          {badge}
        </span>
        <h1 className="mb-1 mt-2 font-display text-2xl font-bold text-[#24272B]">
          {title}
        </h1>
        <p className="m-0 text-sm text-[#737980]">{subtitle}</p>
      </div>

      {actions && <div className="flex items-center gap-2.5">{actions}</div>}
    </header>
  );
}
