'use client';

import React, { useEffect, useRef } from 'react';
import { ArrowLeft, ShieldCheck } from 'lucide-react';

export function EdgeBlobLogo({ label = 'LSD TRAVELS' }: { label?: string }) {
  return (
    <div
      className="animate-edge-logo relative inline-flex select-none items-center py-3 pl-[18px] pr-7 font-display text-sm font-extrabold tracking-[1.4px] text-white"
      aria-label={label}
    >
      <svg
        className="pointer-events-none absolute inset-0 h-full w-full drop-shadow-[0_4px_10px_rgba(0,0,0,0.18)]"
        viewBox="0 0 180 48"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          d="M 0 6.7 Q 57.6 7.7 93.6 1.9 C 151.2 -1.9 180 10.6 180 24 C 180 38.4 151.2 49.9 93.6 46.1 Q 54 41.3 0 43.2 Z"
          fill="#24272B"
        />
      </svg>
      <span className="relative z-10 whitespace-nowrap">{label}</span>
    </div>
  );
}

export function AuthBackButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      className="inline-flex h-[42px] w-[42px] cursor-pointer items-center justify-center rounded-full border border-[#E1E4E7] bg-[#F3F4F5] text-[#24272B] transition hover:bg-[#e8eaed]"
      onClick={onClick}
      aria-label="Back"
      title="Back"
    >
      <ArrowLeft size={20} />
    </button>
  );
}

export function AdminConsoleBadge() {
  return (
    <span className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#E1E4E7] bg-[#F3F4F5] px-3.5 text-xs font-bold tracking-[0.4px] text-[#24272B]">
      <ShieldCheck size={14} color="#C62835" />
      <span>ADMIN</span>
    </span>
  );
}

export function AuthModeToggle({
  useOtp,
  onChange,
}: {
  useOtp: boolean;
  onChange: (useOtp: boolean) => void;
}) {
  return (
    <div
      className="relative mx-auto mb-6 mt-[18px] grid h-10 w-[220px] grid-cols-2 items-center rounded-3xl bg-[#F3F4F5] p-1"
      role="tablist"
      aria-label="Sign in method"
    >
      <div
        className={`absolute left-1 top-1 h-[calc(100%-8px)] w-[calc(50%-4px)] rounded-[20px] bg-[#24272B] transition-transform duration-200 ease-out ${
          useOtp ? 'translate-x-full' : 'translate-x-0'
        }`}
      />
      <button
        type="button"
        role="tab"
        aria-selected={!useOtp}
        className={`relative z-10 h-full cursor-pointer rounded-[20px] border-0 bg-transparent text-[12.5px] font-semibold transition-colors ${
          !useOtp ? 'text-white' : 'text-[#737980]'
        }`}
        onClick={() => onChange(false)}
      >
        Password
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={useOtp}
        className={`relative z-10 h-full cursor-pointer rounded-[20px] border-0 bg-transparent text-[12.5px] font-semibold transition-colors ${
          useOtp ? 'text-white' : 'text-[#737980]'
        }`}
        onClick={() => onChange(true)}
      >
        OTP
      </button>
    </div>
  );
}

interface AuthPillFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (val: string) => void;
  placeholder: string;
  type?: 'text' | 'password';
  autoComplete?: string;
  showCountryPrefix?: boolean;
  onCountryPrefixClick?: () => void;
  suffixAction?: React.ReactNode;
  helperText?: string | null;
  errorText?: string | null;
}

export function AuthPillField({
  id,
  label,
  value,
  onChange,
  placeholder,
  type = 'text',
  autoComplete,
  showCountryPrefix = false,
  onCountryPrefixClick,
  suffixAction,
  helperText,
  errorText,
}: AuthPillFieldProps) {
  return (
    <div className="mb-4">
      <label
        className="mb-2 block text-[13.5px] font-semibold text-[#24272B]"
        htmlFor={id}
      >
        {label}
      </label>
      <div
        className={`flex min-h-[54px] items-center rounded-[28px] border-[1.5px] bg-[#F3F4F5] pr-3 transition-colors focus-within:border-[#24272B] ${
          showCountryPrefix ? 'pl-3' : 'pl-[18px]'
        } ${errorText ? 'border-[#D84040]' : 'border-transparent'}`}
      >
        {showCountryPrefix && (
          <button
            type="button"
            className="mr-2 shrink-0 cursor-pointer rounded-[14px] border-0 bg-[#24272B] px-2.5 py-1 text-[12.5px] font-bold text-white"
            onClick={onCountryPrefixClick}
            title="Normalize to +91"
          >
            +91
          </button>
        )}
        <input
          id={id}
          className="min-w-0 flex-1 border-0 bg-transparent px-1 py-[15px] text-sm text-[#24272B] outline-none placeholder:text-[#737980]"
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          autoComplete={autoComplete}
        />
        {suffixAction}
      </div>
      {errorText ? (
        <p className="ml-3.5 mt-1.5 text-xs font-medium text-[#D84040]">
          {errorText}
        </p>
      ) : helperText ? (
        <p className="ml-3.5 mt-1.5 text-xs text-[#737980]">{helperText}</p>
      ) : null}
    </div>
  );
}

export function OtpDigitRow({
  value,
  onChange,
}: {
  value: string;
  onChange: (nextValue: string) => void;
}) {
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length: 6 }, (_, i) => value[i] ?? '');

  useEffect(() => {
    inputRefs.current[0]?.focus();
  }, []);

  const handleDigitChange = (index: number, raw: string) => {
    const clean = raw.replace(/\D/g, '');
    if (clean.length > 1) {
      const sliced = clean.slice(0, 6);
      onChange(sliced);
      const focusIdx = Math.min(sliced.length, 5);
      inputRefs.current[focusIdx]?.focus();
      return;
    }

    const next = [...digits];
    next[index] = clean;
    onChange(next.join(''));
    if (clean && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      const next = [...digits];
      next[index - 1] = '';
      onChange(next.join(''));
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowLeft' && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  return (
    <div
      className="mb-5 mt-1.5 grid grid-cols-6 justify-center gap-1.5"
      role="group"
      aria-label="6-digit OTP"
    >
      {digits.map((digit, index) => (
        <input
          key={index}
          ref={(el) => {
            inputRefs.current[index] = el;
          }}
          className="h-12 w-full max-w-[46px] justify-self-center rounded-3xl border-[1.5px] border-transparent bg-[#F3F4F5] text-center text-lg font-bold text-[#24272B] outline-none transition-colors focus:border-[#C62835]"
          type="text"
          inputMode="numeric"
          maxLength={6}
          value={digit}
          aria-label={`OTP digit ${index + 1}`}
          onChange={(e) => handleDigitChange(index, e.target.value)}
          onKeyDown={(e) => handleKeyDown(index, e)}
        />
      ))}
    </div>
  );
}

export function AuthPillButton({
  label,
  loading = false,
  type = 'submit',
  onClick,
}: {
  label: string;
  loading?: boolean;
  type?: 'submit' | 'button';
  onClick?: () => void;
}) {
  return (
    <button
      type={type}
      className="inline-flex h-[54px] w-full cursor-pointer items-center justify-center gap-2 rounded-[28px] border-0 bg-[#C62835] text-[15.5px] font-semibold text-white transition hover:bg-[#AE1F2B] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70"
      disabled={loading}
      onClick={onClick}
    >
      {loading ? 'Please wait...' : label}
    </button>
  );
}
