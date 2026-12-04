// Utility functions for consistent INR currency, date formatting, CSV export, and filtering

export const REFERENCE_TODAY = '2026-11-30';

export function formatINR(value, decimals = 0) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return '₹0';
  }
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(Number(value));
}

export function formatNumber(value, decimals = 0) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return '0';
  }
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(Number(value));
}

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatDate(dateStr, format = 'DD-MMM-YYYY') {
  if (!dateStr) return '—';
  const clean = String(dateStr).slice(0, 10);
  const parts = clean.split('-');
  if (parts.length !== 3) return dateStr;
  const [y, m, d] = parts;
  const monthIdx = parseInt(m, 10) - 1;
  if (monthIdx < 0 || monthIdx > 11) return dateStr;
  if (format === 'DD/MM/YYYY') {
    return `${d}/${m}/${y}`;
  }
  if (format === 'YYYY-MM-DD') {
    return `${y}-${m}-${d}`;
  }
  return `${d}-${MONTHS_SHORT[monthIdx]}-${y}`;
}

export function formatDateTime(dateTimeStr) {
  if (!dateTimeStr) return '—';
  const [datePart, timePart] = String(dateTimeStr).split(' ');
  const formattedDate = formatDate(datePart);
  return timePart ? `${formattedDate}, ${timePart}` : formattedDate;
}

export function getRangeDates(preset) {
  // Anchored to REFERENCE_TODAY (2026-11-30) and FY 2026-27 (Apr 2026 – Mar 2027)
  if (preset === 'today') {
    return { from: '2026-11-30', to: '2026-11-30' };
  }
  if (preset === 'week') {
    return { from: '2026-11-24', to: '2026-11-30' };
  }
  if (preset === 'month') {
    return { from: '2026-11-01', to: '2026-11-30' };
  }
  if (preset === 'fy') {
    return { from: '2026-04-01', to: '2027-03-31' };
  }
  return { from: '', to: '' };
}

export function isDateInRange(dateStr, from, to) {
  if (!dateStr) return false;
  const d = String(dateStr).slice(0, 10);
  if (from && d < from) return false;
  if (to && d > to) return false;
  return true;
}

export function exportToCsv(filename, headers, rows) {
  const escapeCell = (cell) => {
    if (cell === null || cell === undefined) return '';
    const str = String(cell);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const lines = [
    headers.map(escapeCell).join(','),
    ...rows.map((row) => row.map(escapeCell).join(',')),
  ];
  const csvContent = '\uFEFF' + lines.join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename.endsWith('.csv') ? filename : `${filename}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function getStatusTone(status) {
  const s = String(status || '').toLowerCase();
  if (
    s === 'completed' ||
    s === 'billed' ||
    s === 'billing completed' ||
    s === 'paid' ||
    s === 'granted' ||
    s === 'filed' ||
    s === 'verified' ||
    s === 'cleared' ||
    s === 'closed' ||
    s === 'within tat' ||
    s === 'in tat' ||
    s === 'excellent' ||
    s === 'good' ||
    s === 'profit' ||
    s === 'invoiced' ||
    s === 'booked' ||
    s === 'won' ||
    s === 'success' ||
    s === 'active' ||
    s === 'meeting target' ||
    s === 'exceeding' ||
    s === 'refund credited' ||
    s === 'in load' ||
    s === 'arrived' ||
    s === 'submitted'
  ) {
    return {
      text: 'text-emerald-700 dark:text-emerald-400',
      subtleBg: 'bg-emerald-50/80 dark:bg-emerald-950/50',
      border: 'border-emerald-200 dark:border-emerald-800/70',
      bar: 'bg-emerald-600',
    };
  }
  if (
    s === 'in progress' ||
    s === 'live' ||
    s === 'open' ||
    s === 'customs pending' ||
    s === 'pending' ||
    s === 'pending billing' ||
    s === 'partially billed' ||
    s === 'partly billed' ||
    s === 'not billed' ||
    s === 'pending invoice' ||
    s === 'bill awaited' ||
    s === 'average' ||
    s === 'low margin' ||
    s === 'buy not booked' ||
    s === 'under examination' ||
    s === 'partial failure' ||
    s === 'needs attention' ||
    s === 'deposit pending' ||
    s === 'feedback pending' ||
    s === 'refund awaited' ||
    s === 'yet to arrive' ||
    s === 'on arrival' ||
    s === 'not in load' ||
    s === 'maintenance' ||
    s === 'no driver' ||
    s === 'no load' ||
    s === 'status not updated' ||
    s === 'not filed'
  ) {
    return {
      text: 'text-amber-700 dark:text-amber-400',
      subtleBg: 'bg-amber-50/80 dark:bg-amber-950/50',
      border: 'border-amber-200 dark:border-amber-800/70',
      bar: 'bg-amber-500',
    };
  }
  if (
    s === 'delayed' ||
    s === 'out of tat' ||
    s === 'check dates' ||
    s === 'hold' ||
    s === 'failed' ||
    s === 'inactive' ||
    s === 'below target' ||
    s === 'below standard' ||
    s === 'needs improvement' ||
    s === 'critical' ||
    s === 'loss' ||
    s === 'lost' ||
    s === 'no sale – cost only' ||
    s === 'out of tat' ||
    s === 'e error' ||
    s === 's error'
  ) {
    return {
      text: 'text-rose-700 dark:text-rose-400',
      subtleBg: 'bg-rose-50/80 dark:bg-rose-950/50',
      border: 'border-rose-200 dark:border-rose-800/70',
      bar: 'bg-rose-600',
    };
  }
  return {
    text: 'text-slate-700 dark:text-slate-300',
    subtleBg: 'bg-slate-100 dark:bg-slate-800',
    border: 'border-slate-200 dark:border-slate-700',
    bar: 'bg-slate-500',
  };
}

export function calculateKpiMetrics(target, actual, weightage) {
  const safeTarget = Number(target) || 1;
  const safeActual = Number(actual) || 0;
  const safeWeight = Number(weightage) || 0;
  const achievementPct = (safeActual / safeTarget) * 100;
  const weightedScore = (achievementPct * safeWeight) / 100;
  return {
    achievementPct: Number(achievementPct.toFixed(1)),
    weightedScore: Number(weightedScore.toFixed(1)),
  };
}

export function getPerformanceLabel(achievementPct, config = { targetMetThreshold: 90, warningThreshold: 75 }) {
  if (achievementPct >= 100) return 'Exceeding';
  if (achievementPct >= (config.targetMetThreshold ?? 90)) return 'Meeting Target';
  if (achievementPct >= (config.warningThreshold ?? 75)) return 'Needs Attention';
  return 'Below Target';
}
