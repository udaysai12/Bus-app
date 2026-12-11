'use client';

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search } from 'lucide-react';

export interface SelectOption {
  value: string;
  label: string;
  hint?: string;
}

interface CustomSelectProps {
  label?: string;
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  disabled?: boolean;
  searchable?: boolean;
}

export function CustomSelect({
  label,
  value,
  onChange,
  options,
  placeholder = 'Select an option',
  disabled = false,
  searchable,
}: CustomSelectProps) {
  const triggerId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(0);

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value) ?? null,
    [options, value]
  );

  const showSearch = searchable ?? options.length > 6;

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        (opt.hint && opt.hint.toLowerCase().includes(q))
    );
  }, [options, query]);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  useEffect(() => {
    if (!open) {
      setQuery('');
      return;
    }
    const idx = filteredOptions.findIndex((opt) => opt.value === value);
    setHighlightedIndex(idx >= 0 ? idx : 0);
  }, [open, filteredOptions, value]);

  const handleSelect = (nextValue: string) => {
    onChange(nextValue);
    setOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (e.key === 'Escape') {
      setOpen(false);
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
        id={triggerId}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={handleKeyDown}
        className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-2xl border-[1.5px] bg-[#F3F4F5] px-4 py-3 text-left text-sm transition outline-none disabled:cursor-not-allowed disabled:opacity-60 ${
          open
            ? 'border-[#24272B] bg-white shadow-xs'
            : 'border-transparent hover:border-[#D9DDE0]'
        }`}
      >
        <span
          className={`truncate ${
            selectedOption ? 'font-medium text-[#24272B]' : 'text-[#737980]'
          }`}
        >
          {selectedOption ? selectedOption.label : placeholder}
        </span>

        <span className="flex shrink-0 items-center gap-2">
          {selectedOption?.hint && (
            <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-[#737980]">
              {selectedOption.hint}
            </span>
          )}
          <ChevronDown
            size={16}
            className={`text-[#555A60] transition-transform duration-150 ${
              open ? 'rotate-180 text-[#24272B]' : ''
            }`}
          />
        </span>
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute left-0 right-0 top-[calc(100%+6px)] z-30 overflow-hidden rounded-2xl border border-[#E1E4E7] bg-white shadow-[0_14px_34px_rgba(36,39,43,0.14)]"
        >
          {showSearch && (
            <div className="border-b border-[#E1E4E7] p-2">
              <div className="flex items-center gap-2 rounded-xl bg-[#F3F4F5] px-3 py-1.5">
                <Search size={14} className="shrink-0 text-[#737980]" />
                <input
                  type="text"
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search..."
                  className="w-full border-0 bg-transparent text-xs text-[#24272B] outline-none placeholder:text-[#737980]"
                />
              </div>
            </div>
          )}

          <div className="max-h-56 overflow-y-auto p-1.5">
            {filteredOptions.length === 0 ? (
              <div className="px-3 py-4 text-center text-xs text-[#737980]">
                No options available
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
                    className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border-0 px-3 py-2.5 text-left text-sm transition ${
                      isSelected
                        ? 'bg-[#C62835]/10 font-semibold text-[#C62835]'
                        : isHighlighted
                          ? 'bg-[#F3F4F5] text-[#24272B]'
                          : 'bg-transparent text-[#24272B] hover:bg-[#F3F4F5]'
                    }`}
                  >
                    <span className="truncate">{option.label}</span>
                    <span className="flex shrink-0 items-center gap-2">
                      {option.hint && (
                        <span className="text-[11px] font-medium text-[#737980]">
                          {option.hint}
                        </span>
                      )}
                      {isSelected && <Check size={15} className="text-[#C62835]" />}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
