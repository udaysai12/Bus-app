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
    <header className="flex w-full flex-wrap items-center justify-between gap-3 border-b border-[#E1E4E7] bg-white/95 px-4 py-3.5 shadow-[0_1px_4px_rgba(36,39,43,0.04)] backdrop-blur-sm sm:px-6 sm:py-4 lg:sticky lg:top-0 lg:z-20 lg:px-8 lg:py-5">
      <div className="min-w-0 flex-1">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F3F4F5] px-2.5 py-1 text-[10.5px] font-bold tracking-[0.4px] text-[#555A60] sm:px-3 sm:text-[11px]">
          {badge}
        </span>
        <h1 className="mb-1 mt-2 font-display text-xl font-bold text-[#24272B] sm:text-2xl">
          {title}
        </h1>
        <p className="m-0 text-xs leading-relaxed text-[#737980] sm:text-sm">
          {subtitle}
        </p>
      </div>

      {actions && (
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:justify-end">
          {actions}
        </div>
      )}
    </header>
  );
}
