'use client';

// ============================================================
// SafeVision AI — Searchable Dropdown Select
// ============================================================

import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, Search, X } from 'lucide-react';
import { cn } from '@/lib/utils';

interface SearchableSelectProps {
  label: string;
  icon?: React.ReactNode;
  value: string;
  onChange: (value: string) => void;
  options: string[];
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  allLabel?: string; // e.g. "All States" for filter mode
  className?: string;
  displayMap?: Map<string, string>; // maps option values to display labels
}

export type { SearchableSelectProps };

export default function SearchableSelect({
  label,
  icon,
  value,
  onChange,
  options,
  placeholder = 'Select...',
  disabled = false,
  required = false,
  allLabel,
  className,
  displayMap,
}: SearchableSelectProps) {
  const getDisplayLabel = (opt: string) => displayMap?.get(opt) || opt;
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
        setSearchTerm('');
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isOpen]);

  const filtered = options.filter(opt => {
    const label = getDisplayLabel(opt);
    const term = searchTerm.toLowerCase();
    return label.toLowerCase().includes(term) || opt.toLowerCase().includes(term);
  });

  const displayValue = value === 'all' && allLabel ? allLabel : (value && value !== 'all' ? getDisplayLabel(value) : placeholder);

  return (
    <div ref={dropdownRef} className={cn("relative", className)}>
      {/* Trigger */}
      <button
        type="button"
        onClick={() => !disabled && setIsOpen(!isOpen)}
        disabled={disabled}
        className={cn(
          "w-full flex items-center justify-between gap-2 bg-[#0c1222] border rounded-xl px-4 py-2.5 text-sm transition-all",
          disabled
            ? "border-white/5 text-slate-600 cursor-not-allowed opacity-50"
            : isOpen
              ? "border-blue-500/50 ring-1 ring-blue-500/50 text-white"
              : "border-white/5 text-white hover:border-white/20"
        )}
      >
        <span className={cn("truncate", !value || value === 'all' ? "text-slate-500" : "text-white")}>
          {displayValue}
        </span>
        <ChevronDown className={cn("w-4 h-4 text-slate-500 shrink-0 transition-transform", isOpen && "rotate-180")} />
      </button>

      {/* Dropdown */}
      {isOpen && (
        <div className="absolute z-50 mt-1 w-full bg-[#111827] border border-white/10 rounded-xl shadow-2xl overflow-hidden animate-in fade-in slide-in-from-top-1 duration-150">
          {/* Search Input */}
          {options.length > 0 && (
            <div className="p-2 border-b border-white/5">
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" />
                <input
                  ref={inputRef}
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder={`Search ${label.toLowerCase()}...`}
                  className="w-full bg-[#0c1222] border border-white/5 rounded-lg pl-8 pr-8 py-1.5 text-white placeholder:text-slate-600 text-xs outline-none focus:border-blue-500/50"
                />
                {searchTerm && (
                  <button onClick={() => setSearchTerm('')} className="absolute right-2 top-1/2 -translate-y-1/2">
                    <X className="w-3.5 h-3.5 text-slate-500 hover:text-white" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Options */}
          <div className="max-h-48 overflow-y-auto scrollbar-thin">
            {allLabel && (
              <button
                type="button"
                onClick={() => { onChange('all'); setIsOpen(false); setSearchTerm(''); }}
                className={cn(
                  "w-full text-left px-4 py-2 text-sm transition-colors",
                  value === 'all' ? "bg-blue-500/10 text-blue-400" : "text-slate-400 hover:bg-white/5 hover:text-white"
                )}
              >
                {allLabel}
              </button>
            )}
            {filtered.length > 0 ? filtered.map(opt => (
              <button
                key={opt}
                type="button"
                onClick={() => { onChange(opt); setIsOpen(false); setSearchTerm(''); }}
                className={cn(
                  "w-full text-left px-4 py-2 text-sm transition-colors",
                  value === opt ? "bg-blue-500/10 text-blue-400" : "text-slate-300 hover:bg-white/5 hover:text-white"
                )}
              >
                {getDisplayLabel(opt)}
              </button>
            )) : (
              <div className="px-4 py-3 text-xs text-slate-500 text-center">No results found</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
