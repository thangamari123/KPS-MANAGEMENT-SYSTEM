import React from 'react';
import { getStatusTone } from '../../utils/formatters.js';

export default function FfStatusBadge({ status }) {
  const s = String(status || '').trim().toLowerCase();
  let cls = '';

  if (
    s === 'met' ||
    s === 'all met' ||
    s === 'in sla' ||
    s === 'in tat' ||
    s === 'arrived' ||
    s === 'sailed' ||
    s === 'won' ||
    s === 'closed' ||
    s === 'closed / file closed' ||
    s === 'excellent' ||
    s === 'good' ||
    s === 'billing completed' ||
    s === 'invoiced' ||
    s === 'booked' ||
    s === 'profit' ||
    s === 'yes'
  ) {
    cls = 'text-emerald-700 bg-emerald-50/90 border-emerald-200 dark:text-emerald-300 dark:bg-emerald-950/50 dark:border-emerald-800';
  } else if (
    s === 'missed' ||
    s === 'out of sla' ||
    s === 'out of tat' ||
    s === 'delayed' ||
    s === 'loss' ||
    s === 'no sale – cost only' ||
    s === 'lost' ||
    s === 'below standard' ||
    s === 'needs improvement' ||
    s === 'cancelled' ||
    s === 'no'
  ) {
    cls = 'text-rose-700 bg-rose-50/90 border-rose-200 dark:text-rose-300 dark:bg-rose-950/50 dark:border-rose-800';
  } else if (
    s === 'partly billed' ||
    s === 'pending' ||
    s === 'pending invoice' ||
    s === 'bill awaited' ||
    s === 'yet to arrive' ||
    s === 'yet to sail' ||
    s === 'not billed' ||
    s === 'low margin' ||
    s === 'buy not booked' ||
    s === 'average' ||
    s === 'open' ||
    s === 'open – no milestones' ||
    s.includes('met')
  ) {
    cls = 'text-amber-700 bg-amber-50/90 border-amber-200 dark:text-amber-300 dark:bg-amber-950/50 dark:border-amber-800';
  } else {
    const t = getStatusTone(status);
    cls = `${t.text} ${t.subtleBg} ${t.border}`;
  }

  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded border text-[11px] font-medium whitespace-nowrap ${cls}`}>
      {status || '—'}
    </span>
  );
}
