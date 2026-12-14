'use client';

import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Search, X } from 'lucide-react';

export interface SelectOption {
  value: string;
  label: string;
  hint?: string;
  keywords?: string;
}

interface CustomSelectProps {
  label?: string;
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  disabled?: boolean;
  searchable?: boolean;
  size?: 'default' | 'compact';
}

interface MenuCoords {
  left: number;
  width: number;
  top?: number;
  bottom?: number;
  maxHeight: number;
}

export function CustomSelect({
  label,
  value,
  onChange,
  options,
  placeholder = 'Select an option',
  searchPlaceholder = 'Search...',
  disabled = false,
  searchable,
  size = 'default',
}: CustomSelectProps) {
  const triggerId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [coords, setCoords] = useState<MenuCoords | null>(null);

  const isCompact = size === 'compact';

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value) ?? null,
    [options, value]
  );

  const showSearch = searchable ?? options.length > 4;

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        (opt.hint && opt.hint.toLowerCase().includes(q)) ||
        (opt.keywords && opt.keywords.toLowerCase().includes(q))
    );
  }, [options, query]);

  const updateMenuPosition = useCallback(() => {
    const btn = buttonRef.current;
    if (!btn || typeof window === 'undefined') return;

    const rect = btn.getBoundingClientRect();
    const margin = 12;
    const minMenuWidth = isCompact ? Math.max(rect.width, 250) : rect.width;
    const width = Math.min(minMenuWidth, window.innerWidth - margin * 2);
    const left = Math.max(
      margin,
      Math.min(rect.left, window.innerWidth - width - margin)
    );

    const spaceBelow = window.innerHeight - rect.bottom - margin;
    const spaceAbove = rect.top - margin;
    const estimatedNeed = showSearch ? 280 : 230;
    const openUpward = spaceBelow < estimatedNeed && spaceAbove > spaceBelow;

    if (openUpward) {
      setCoords({
        left,
        width,
        bottom: window.innerHeight - rect.top + 6,
        maxHeight: Math.min(260, Math.max(140, spaceAbove - 60)),
      });
    } else {
      setCoords({
        left,
        width,
        top: rect.bottom + 6,
        maxHeight: Math.min(260, Math.max(140, spaceBelow - 60)),
      });
    }
  }, [isCompact, showSearch]);

  useEffect(() => {
    if (!open) return;
    updateMenuPosition();

    const handleScrollOrResize = () => updateMenuPosition();
    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener('scroll', handleScrollOrResize, true);
    return () => {
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('scroll', handleScrollOrResize, true);
    };
  }, [open, updateMenuPosition]);

  useEffect(() => {
    if (!open) return;
    const handleOutsideClick = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        containerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [open]);

  useEffect(() => {
    if (!open) {
      setQuery('');
      return;
    }
    const idx = filteredOptions.findIndex((opt) => opt.value === value);
    setHighlightedIndex(idx >= 0 ? idx : 0);
  }, [open, filteredOptions, value]);

  useEffect(() => {
    if (!open || !showSearch) return;
    const id = requestAnimationFrame(() => {
      searchInputRef.current?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(id);
  }, [open, showSearch]);

  const handleSelect = (nextValue: string) => {
    onChange(nextValue);
    setOpen(false);
    buttonRef.current?.focus({ preventScroll: true });
  };

  const handleNavigationKey = (e: React.KeyboardEvent) => {
    if (disabled) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
      buttonRef.current?.focus({ preventScroll: true });
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!open) {
        setOpen(true);
      } else if (filteredOptions.length > 0) {
        setHighlightedIndex((prev) => (prev + 1) % filteredOptions.length);
      }
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (open && filteredOptions.length > 0) {
        setHighlightedIndex(
          (prev) => (prev - 1 + filteredOptions.length) % filteredOptions.length
        );
      }
      return;
    }
    if (e.key === 'Enter' && open && filteredOptions[highlightedIndex]) {
      e.preventDefault();
      handleSelect(filteredOptions[highlightedIndex].value);
    }
  };

  const menuContent =
    open && coords ? (
      <div
        ref={menuRef}
        role="listbox"
        style={{
          position: 'fixed',
          left: coords.left,
          width: coords.width,
          top: coords.top,
          bottom: coords.bottom,
        }}
        className="z-[90] overflow-hidden rounded-2xl border border-[#E1E4E7] bg-white shadow-[0_18px_42px_rgba(36,39,43,0.16)]"
      >
        {showSearch && (
          <div className="border-b border-[#E1E4E7] bg-[#FAFAFB] p-2">
            <div className="flex items-center gap-2 rounded-xl border border-[#E1E4E7] bg-white px-2.5 py-1.5 transition focus-within:border-[#24272B]">
              <Search size={13} className="shrink-0 text-[#737980]" />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleNavigationKey}
                placeholder={searchPlaceholder}
                className="w-full border-0 bg-transparent text-xs font-medium text-[#24272B] outline-none placeholder:text-[#8E949B]"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    searchInputRef.current?.focus({ preventScroll: true });
                  }}
                  className="flex h-4 w-4 shrink-0 cursor-pointer items-center justify-center rounded-full border-0 bg-[#F3F4F5] text-[#555A60] hover:bg-[#E1E4E7] hover:text-[#24272B]"
                  aria-label="Clear search"
                >
                  <X size={10} />
                </button>
              )}
            </div>
          </div>
        )}

        <div
          style={{ maxHeight: coords.maxHeight }}
          className="overflow-y-auto overscroll-contain p-1.5"
        >
          {filteredOptions.length === 0 ? (
            <div className="px-3 py-5 text-center text-xs font-medium text-[#737980]">
              No matching options
            </div>
          ) : (
            filteredOptions.map((option, idx) => {
              const isSelected = option.value === value;
              const isHighlighted = idx === highlightedIndex;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setHighlightedIndex(idx)}
                  onClick={() => handleSelect(option.value)}
                  className={`flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-xl border-0 px-3 py-2 text-left transition ${
                    isCompact ? 'text-xs' : 'text-sm'
                  } ${
                    isSelected
                      ? 'bg-[#C62835]/10 font-semibold text-[#C62835]'
                      : isHighlighted
                        ? 'bg-[#F3F4F5] text-[#24272B]'
                        : 'bg-transparent text-[#24272B] hover:bg-[#F3F4F5]'
                  }`}
                >
                  <span className="min-w-0 flex-1 truncate">{option.label}</span>
                  <span className="flex shrink-0 items-center gap-1.5">
                    {option.hint && (
                      <span
                        title={option.hint}
                        className={`max-w-[125px] truncate rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                          isSelected
                            ? 'bg-[#C62835]/12 text-[#C62835]'
                            : 'bg-[#F3F4F5] text-[#555A60]'
                        }`}
                      >
                        {option.hint}
                      </span>
                    )}
                    {isSelected && <Check size={14} className="shrink-0 text-[#C62835]" />}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    ) : null;

  return (
    <div ref={containerRef} className="relative w-full">
      {label && (
        <label
          htmlFor={triggerId}
          className="mb-1.5 block text-xs font-semibold text-[#555A60]"
        >
          {label}
        </label>
      )}

      <button
        ref={buttonRef}
        id={triggerId}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={handleNavigationKey}
        className={`flex w-full cursor-pointer items-center justify-between gap-2 border text-left transition outline-none disabled:cursor-not-allowed disabled:opacity-60 ${
          isCompact
            ? 'rounded-xl px-3 py-2 text-xs'
            : 'rounded-2xl border-[1.5px] px-4 py-3 text-sm'
        } ${
          open
            ? 'border-[#24272B] bg-white shadow-xs'
            : isCompact
              ? 'border-[#E1E4E7] bg-[#F8F9FA] hover:border-[#AEB3B8] hover:bg-white'
              : 'border-transparent bg-[#F3F4F5] hover:border-[#D9DDE0]'
        }`}
      >
        <span
          className={`min-w-0 flex-1 truncate ${
            selectedOption ? 'font-semibold text-[#24272B]' : 'font-medium text-[#737980]'
          }`}
        >
          {selectedOption ? selectedOption.label : placeholder}
        </span>

        <span className="flex shrink-0 items-center gap-1.5">
          {selectedOption?.hint && (
            <span
              title={selectedOption.hint}
              className="max-w-[84px] truncate rounded-md border border-[#E1E4E7]/80 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-[#555A60]"
            >
              {selectedOption.hint}
            </span>
          )}
          <ChevronDown
            size={isCompact ? 14 : 16}
            className={`shrink-0 text-[#555A60] transition-transform duration-150 ${
              open ? 'rotate-180 text-[#24272B]' : ''
            }`}
          />
        </span>
      </button>

      {typeof document !== 'undefined' && menuContent
        ? createPortal(menuContent, document.body)
        : null}
    </div>
  );
}
