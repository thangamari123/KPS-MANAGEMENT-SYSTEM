import React from 'react';
import { getStatusTone } from '../utils/formatters.js';
import { IconClose, IconCheck, IconAlert, IconSort, IconChevronLeft, IconChevronRight } from './Icons.jsx';

export function StatusLabel({ status }) {
  const tone = getStatusTone(status);
  return (
    <span className={`inline-flex items-center font-medium text-xs whitespace-nowrap ${tone.text}`}>
      {status || '—'}
    </span>
  );
}

export function PageHeader({ title, description, subtitle, actions }) {
  const desc = description || subtitle;
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between pb-5 border-b border-slate-200 dark:border-slate-800">
      <div>
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          {title}
        </h1>
        {desc && (
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
            {desc}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2 shrink-0 no-print">
          {actions}
        </div>
      )}
    </div>
  );
}

export function SortableTh({ label, sortKey, sortConfig, onSort, align = 'left' }) {
  const active = sortConfig?.key === sortKey;
  const dir = active ? sortConfig.direction : null;
  return (
    <th
      scope="col"
      className={`px-3.5 py-2.5 text-xs font-semibold text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800 whitespace-nowrap select-none ${
        align === 'right' ? 'text-right' : 'text-left'
      }`}
    >
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className={`inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white transition-colors ${
          align === 'right' ? 'flex-row-reverse' : ''
        }`}
      >
        <span>{label}</span>
        <IconSort direction={dir} className="w-3.5 h-3.5 shrink-0" />
      </button>
    </th>
  );
}

export function PaginationBar({ page, currentPage, totalPages, totalItems, pageSize = 15, onPageChange }) {
  if (!totalItems) return null;
  const computedTotalPages = Math.max(1, totalPages || Math.ceil(totalItems / (Number(pageSize) || 15)));
  const activePage = Math.min(Math.max(1, Number(page ?? currentPage ?? 1) || 1), computedTotalPages);
  const start = (activePage - 1) * pageSize + 1;
  const end = Math.min(totalItems, activePage * pageSize);

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs text-slate-600 dark:text-slate-400 no-print">
      <div className="tabular-nums">
        Showing <span className="font-medium text-slate-900 dark:text-slate-100">{start}–{end}</span> of{' '}
        <span className="font-medium text-slate-900 dark:text-slate-100">{totalItems}</span> records
      </div>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onPageChange(Math.max(1, activePage - 1))}
          disabled={activePage <= 1}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
        >
          <IconChevronLeft className="w-3.5 h-3.5" />
          <span>Previous</span>
        </button>
        <span className="px-2.5 py-1 tabular-nums font-medium text-slate-700 dark:text-slate-200">
          Page {activePage} / {computedTotalPages}
        </span>
        <button
          type="button"
          onClick={() => onPageChange(Math.min(computedTotalPages, activePage + 1))}
          disabled={activePage >= computedTotalPages}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
        >
          <span>Next</span>
          <IconChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

export function EmptyState({ title, description, actionLabel, onAction }) {
  return (
    <div className="py-12 px-6 text-center bg-white dark:bg-slate-900">
      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{title}</p>
      {description && (
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
          {description}
        </p>
      )}
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors whitespace-nowrap"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function Modal({ open, onClose, title, subtitle, maxWidth = 'max-w-2xl', children, footer }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/55 no-print" role="dialog" aria-modal="true">
      <div
        className={`w-full ${maxWidth} bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-xl flex flex-col max-h-[90vh] overflow-hidden`}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 truncate">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
          >
            <IconClose className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6 overflow-y-auto flex-1">{children}</div>
        {footer && (
          <div className="px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex items-center justify-end gap-2 shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export function ConfirmDialog({ state, onClose }) {
  if (!state) return null;
  return (
    <Modal
      open={Boolean(state)}
      onClose={onClose}
      title={state.title}
      maxWidth="max-w-md"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              state.onConfirm?.();
              onClose();
            }}
            className={`px-4 py-2 text-xs font-medium text-white rounded-md transition-colors ${
              state.danger
                ? 'bg-rose-600 hover:bg-rose-700'
                : 'bg-blue-700 hover:bg-blue-800'
            }`}
          >
            {state.confirmLabel || 'Confirm'}
          </button>
        </>
      }
    >
      <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
        {state.message}
      </p>
    </Modal>
  );
}

export function ToastStack({ toasts, onDismiss }) {
  if (!toasts || toasts.length === 0) return null;
  return (
    <div className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 w-full max-w-sm px-4 sm:px-0 pointer-events-none no-print">
      {toasts.map((t) => {
        const isErr = t.type === 'error';
        const isWarn = t.type === 'warning';
        const iconColor = isErr
          ? 'text-rose-600 dark:text-rose-400'
          : isWarn
          ? 'text-amber-600 dark:text-amber-400'
          : 'text-emerald-600 dark:text-emerald-400';

        return (
          <div
            key={t.id}
            className="pointer-events-auto flex items-start gap-3 p-3.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg"
          >
            <div className={`mt-0.5 shrink-0 ${iconColor}`}>
              {isErr || isWarn ? <IconAlert className="w-4 h-4" /> : <IconCheck className="w-4 h-4" />}
            </div>
            <div className="flex-1 min-w-0">
              {t.title && (
                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">{t.title}</p>
              )}
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-snug">{t.message}</p>
            </div>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              aria-label="Dismiss notification"
              className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-0.5 shrink-0"
            >
              <IconClose className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
