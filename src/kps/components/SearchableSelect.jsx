import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';

/**
 * Accessible searchable dropdown selector designed for enterprise filter panels.
 * Supports string options or `{ value, label, count? }` objects.
 */
export default function SearchableSelect({
  id,
  label,
  value = 'All',
  onChange,
  options = [],
  allLabel = 'All',
  placeholder = 'Search...',
  emptyText = 'No matching options',
  disabled = false,
  className = '',
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlightIdx, setHighlightIdx] = useState(0);
  const containerRef = useRef(null);
  const searchInputRef = useRef(null);

  const normalizedOptions = useMemo(() => {
    return (options || []).map((opt) =>
      typeof opt === 'string'
        ? { value: opt, label: opt, count: undefined }
        : { value: opt.value, label: opt.label ?? opt.value, count: opt.count }
    );
  }, [options]);

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    const base = [{ value: 'All', label: allLabel, count: undefined }, ...normalizedOptions];
    if (!q) return base;
    return base.filter(
      (o) =>
        o.value === 'All' ||
        String(o.label || '').toLowerCase().includes(q) ||
        String(o.value || '').toLowerCase().includes(q)
    );
  }, [normalizedOptions, allLabel, query]);

  const selectedOption = useMemo(() => {
    if (!value || value === 'All') return { value: 'All', label: allLabel };
    const found = normalizedOptions.find(
      (o) => o.value === value || String(o.value).toUpperCase() === String(value).toUpperCase()
    );
    return found || { value, label: value };
  }, [normalizedOptions, value, allLabel]);

  useEffect(() => {
    if (!open) return undefined;
    const onDocClick = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [open]);

  useEffect(() => {
    if (open) {
      setHighlightIdx(0);
      const t = setTimeout(() => searchInputRef.current?.focus(), 10);
      return () => clearTimeout(t);
    }
    setQuery('');
    return undefined;
  }, [open]);

  const selectOption = (optVal) => {
    onChange?.(optVal);
    setOpen(false);
    setQuery('');
  };

  const handleKeyDown = (e) => {
    if (disabled) return;
    if (!open) {
      if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        setOpen(true);
      }
      return;
    }

    if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightIdx((prev) => Math.min(prev + 1, Math.max(0, filteredOptions.length - 1)));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightIdx((prev) => Math.max(prev - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const chosen = filteredOptions[highlightIdx];
      if (chosen) selectOption(chosen.value);
    }
  };

  const isActive = Boolean(value && value !== 'All');

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-label={label || allLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => !disabled && setOpen((o) => !o)}
        onKeyDown={handleKeyDown}
        className={`w-full h-9 px-2.5 text-xs rounded-lg border text-left flex items-center justify-between gap-2 transition-all focus:outline-none focus:ring-2 focus:ring-blue-500 ${
          disabled
            ? 'bg-slate-100 dark:bg-slate-900/60 border-slate-200 dark:border-slate-800 text-slate-400 cursor-not-allowed'
            : isActive
              ? 'bg-blue-50/80 dark:bg-blue-950/40 border-blue-500 dark:border-blue-600 text-blue-950 dark:text-blue-100 font-medium shadow-2xs'
              : 'bg-white dark:bg-slate-950 border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:border-blue-400 dark:hover:border-slate-500 shadow-2xs'
        }`}
      >
        <span className="truncate">{selectedOption.label}</span>
        <span className="flex items-center gap-1 shrink-0">
          {isActive && !disabled && (
            <span
              role="button"
              tabIndex={-1}
              aria-label={`Clear ${label || 'filter'}`}
              onClick={(e) => {
                e.stopPropagation();
                selectOption('All');
              }}
              className="p-0.5 rounded hover:bg-blue-100 dark:hover:bg-blue-900/50 text-blue-600 dark:text-blue-400"
            >
              <X className="w-3 h-3" />
            </span>
          )}
          <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
        </span>
      </button>

      {open && (
        <div
          className="absolute z-40 left-0 right-0 mt-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl overflow-hidden min-w-[220px]"
          onKeyDown={handleKeyDown}
        >
          <div className="p-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setHighlightIdx(0);
                }}
                placeholder={placeholder}
                aria-label={`Search ${label || 'options'}`}
                className="w-full h-8 pl-8 pr-2.5 text-xs rounded-md bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <ul
            role="listbox"
            aria-label={label || allLabel}
            className="max-h-60 overflow-y-auto py-1 divide-y divide-slate-100/70 dark:divide-slate-800/60"
          >
            {filteredOptions.length === 0 || (filteredOptions.length === 1 && query.trim() && filteredOptions[0].value === 'All') ? (
              <li className="px-3 py-3 text-xs text-slate-500 dark:text-slate-400 text-center">{emptyText}</li>
            ) : (
              filteredOptions.map((opt, idx) => {
                const isSelected =
                  opt.value === value ||
                  (opt.value !== 'All' && String(opt.value).toUpperCase() === String(value || '').toUpperCase());
                const isHighlighted = idx === highlightIdx;
                return (
                  <li
                    key={opt.value}
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => setHighlightIdx(idx)}
                    onClick={() => selectOption(opt.value)}
                    className={`px-3 py-2 text-xs cursor-pointer flex items-center justify-between gap-2 transition ${
                      isSelected
                        ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 font-semibold'
                        : isHighlighted
                          ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                          : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <span className="truncate">{opt.label}</span>
                    <span className="flex items-center gap-1.5 shrink-0">
                      {opt.count !== undefined && (
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                          {opt.count}
                        </span>
                      )}
                      {isSelected && <Check className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />}
                    </span>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
