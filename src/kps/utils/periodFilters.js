// Shared Year / Month / Week (Mon-Sun) / Day & Party Filter Engine
// Reconciles cleanly with Excel Job_Dashboard / Job_&_EGM_Dashboard filter semantics.

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function getMondayIso(isoDate) {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate.slice(0, 10))) return '';
  const [y, m, d] = isoDate.slice(0, 10).split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dayOfWeek = dt.getUTCDay(); // 0=Sun..6=Sat
  const diffToMon = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  dt.setUTCDate(dt.getUTCDate() + diffToMon);
  return dt.toISOString().slice(0, 10);
}

export function getIsoWeekKey(isoDate) {
  const monIso = getMondayIso(isoDate);
  if (!monIso) return '';
  const [y, m, d] = monIso.split('-').map(Number);
  const monDate = new Date(Date.UTC(y, m - 1, d));
  const thu = new Date(monDate);
  thu.setUTCDate(thu.getUTCDate() + 3);
  const isoYear = thu.getUTCFullYear();
  const jan1 = new Date(Date.UTC(isoYear, 0, 1));
  const weekNum = Math.ceil(((thu - jan1) / 86400000 + 1) / 7);
  const monLabel = `${String(d).padStart(2, '0')}-${MONTHS_SHORT[m - 1]}`;
  return {
    key: monIso,
    label: `${isoYear}-W${String(weekNum).padStart(2, '0')} (${monLabel})`,
  };
}

export function formatMonthOption(ym) {
  if (!ym || !/^\d{4}-\d{2}$/.test(ym)) return ym;
  const [y, m] = ym.split('-');
  const idx = Number(m) - 1;
  return `${ym} (${MONTHS_SHORT[idx] || m})`;
}

export function matchesPeriodFilter(isoDate, { year = 'All', month = 'All', week = 'All', day = 'All' } = {}) {
  const active =
    (year && year !== 'All') ||
    (month && month !== 'All') ||
    (week && week !== 'All') ||
    (day && day !== 'All');

  if (!active) return true;
  const clean = String(isoDate || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return false;

  if (year && year !== 'All' && !clean.startsWith(year)) return false;
  if (month && month !== 'All' && clean.slice(0, 7) !== month) return false;
  if (week && week !== 'All' && getMondayIso(clean) !== week) return false;
  if (day && day !== 'All' && clean !== day) return false;
  return true;
}

export function buildPeriodOptions(records, getDateFn) {
  const years = new Set();
  const months = new Set();
  const weeks = new Map();
  const days = new Set();

  (records || []).forEach((rec) => {
    const raw = getDateFn ? getDateFn(rec) : rec?.jobRefDate || rec?.jobDate || '';
    const d = String(raw || '').slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return;
    years.add(d.slice(0, 4));
    months.add(d.slice(0, 7));
    const wk = getIsoWeekKey(d);
    if (wk && !weeks.has(wk.key)) weeks.set(wk.key, wk.label);
    days.add(d);
  });

  return {
    years: Array.from(years).sort().reverse(),
    months: Array.from(months).sort().reverse().map((m) => ({ value: m, label: formatMonthOption(m) })),
    weeks: Array.from(weeks.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([value, label]) => ({ value, label })),
    days: Array.from(days).sort().reverse(),
  };
}

export function groupRecordsByMonth(records, getDateFn) {
  const map = new Map();
  (records || []).forEach((rec) => {
    const raw = getDateFn ? getDateFn(rec) : rec?.jobRefDate || rec?.jobDate || '';
    const ym = String(raw || '').slice(0, 7);
    if (!/^\d{4}-\d{2}$/.test(ym)) return;
    if (!map.has(ym)) map.set(ym, []);
    map.get(ym).push(rec);
  });
  return Array.from(map.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([ym, list]) => {
      const [y, m] = ym.split('-');
      return {
        key: ym,
        label: `${MONTHS_SHORT[Number(m) - 1] || m} ${y.slice(2)}`,
        items: list,
      };
    });
}

// Convert active period selectors (year/month/week/day) + explicit from/to dates into a normalized range for cross-page navigation
export function resolvePeriodDateRange({
  year = 'All',
  month = 'All',
  week = 'All',
  day = 'All',
  fromDate = '',
  toDate = '',
} = {}) {
  let periodFrom = '';
  let periodTo = '';

  if (day && day !== 'All' && /^\d{4}-\d{2}-\d{2}$/.test(day)) {
    periodFrom = day;
    periodTo = day;
  } else if (week && week !== 'All' && /^\d{4}-\d{2}-\d{2}$/.test(week)) {
    const [y, m, d] = week.split('-').map(Number);
    const mon = new Date(Date.UTC(y, m - 1, d));
    const sun = new Date(mon);
    sun.setUTCDate(sun.getUTCDate() + 6);
    periodFrom = week;
    periodTo = sun.toISOString().slice(0, 10);
  } else if (month && month !== 'All' && /^\d{4}-\d{2}$/.test(month)) {
    const [y, m] = month.split('-').map(Number);
    const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
    periodFrom = `${month}-01`;
    periodTo = `${month}-${String(lastDay).padStart(2, '0')}`;
  } else if (year && year !== 'All' && /^\d{4}$/.test(year)) {
    periodFrom = `${year}-01-01`;
    periodTo = `${year}-12-31`;
  }

  const cleanFrom = String(fromDate || '').slice(0, 10);
  const cleanTo = String(toDate || '').slice(0, 10);

  let effectiveFrom = periodFrom;
  if (cleanFrom && (!effectiveFrom || cleanFrom > effectiveFrom)) {
    effectiveFrom = cleanFrom;
  }

  let effectiveTo = periodTo;
  if (cleanTo && (!effectiveTo || cleanTo < effectiveTo)) {
    effectiveTo = cleanTo;
  }

  if (!effectiveFrom && !effectiveTo) {
    return { dateMode: 'all', reportDate: '', fromDate: '', toDate: '' };
  }
  if (effectiveFrom && effectiveTo && effectiveFrom === effectiveTo) {
    return { dateMode: 'single', reportDate: effectiveFrom, fromDate: effectiveFrom, toDate: effectiveTo };
  }
  return { dateMode: 'range', reportDate: '', fromDate: effectiveFrom, toDate: effectiveTo };
}

export function groupRecordsByWeek(records, getDateFn) {
  const map = new Map();
  (records || []).forEach((rec) => {
    const raw = getDateFn ? getDateFn(rec) : rec?.jobRefDate || rec?.jobDate || '';
    const d = String(raw || '').slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return;
    const wk = getIsoWeekKey(d);
    if (!wk || !wk.key) return;
    if (!map.has(wk.key)) map.set(wk.key, { label: wk.label, items: [] });
    map.get(wk.key).items.push(rec);
  });
  return Array.from(map.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([key, entry]) => ({
      key,
      label: entry.label,
      items: entry.items,
    }));
}

export function groupRecordsByDay(records, getDateFn) {
  const map = new Map();
  (records || []).forEach((rec) => {
    const raw = getDateFn ? getDateFn(rec) : rec?.jobRefDate || rec?.jobDate || '';
    const d = String(raw || '').slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return;
    if (!map.has(d)) map.set(d, []);
    map.get(d).push(rec);
  });
  return Array.from(map.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([key, items]) => {
      const [y, m, day] = key.split('-');
      return {
        key,
        label: `${day}-${MONTHS_SHORT[Number(m) - 1] || m}`,
        fullLabel: `${day}-${MONTHS_SHORT[Number(m) - 1] || m}-${y}`,
        items,
      };
    });
}

export function normalizePartyKey(val) {
  return String(val || '').trim().replace(/\s+/g, ' ').toUpperCase();
}

export function buildDistinctPartyOptions(records, getValFn) {
  const groups = new Map();
  (records || []).forEach((rec) => {
    const raw = String((getValFn ? getValFn(rec) : '') || '').trim().replace(/\s+/g, ' ');
    if (!raw) return;
    const key = normalizePartyKey(raw);
    if (!groups.has(key)) {
      groups.set(key, { value: key, labels: new Map(), count: 0 });
    }
    const entry = groups.get(key);
    entry.count += 1;
    entry.labels.set(raw, (entry.labels.get(raw) || 0) + 1);
  });

  return Array.from(groups.values())
    .map((entry) => {
      // Pick most frequent display capitalization; break ties deterministically
      const sortedLabels = Array.from(entry.labels.entries()).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
      return {
        value: entry.value,
        label: sortedLabels[0][0],
        count: entry.count,
      };
    })
    .sort((a, b) => a.label.localeCompare(b.label));
}

export function dedupeByUniqueJobNo(records, getJobNoFn) {
  const seen = new Set();
  const out = [];
  (records || []).forEach((rec, idx) => {
    const rawJobNo = getJobNoFn ? getJobNoFn(rec) : rec?.jobNo;
    const normJobNo = normalizePartyKey(rawJobNo);
    const dedupeKey = normJobNo ? `JOB::${normJobNo}` : `ROW::${rec?.id ?? idx}`;
    if (seen.has(dedupeKey)) return;
    seen.add(dedupeKey);
    out.push(rec);
  });
  return out;
}

/**
 * Partition job records into unique valid Job Numbers (excluding invoice-line duplicates
 * and blank-Job-No orphan rows from KPI totals) for strict job-level KPI reconciliation.
 */
export function partitionDistinctJobs(records, getJobNoFn) {
  const seen = new Set();
  const distinctJobs = [];
  const blankJobNoRecords = [];
  let duplicateCount = 0;

  (records || []).forEach((rec) => {
    const rawJobNo = getJobNoFn ? getJobNoFn(rec) : rec?.jobNo;
    const normJobNo = normalizePartyKey(rawJobNo);
    if (!normJobNo || normJobNo === '(BLANK)') {
      blankJobNoRecords.push(rec);
      return;
    }
    if (seen.has(normJobNo)) {
      duplicateCount += 1;
      return;
    }
    seen.add(normJobNo);
    distinctJobs.push(rec);
  });

  return {
    distinctJobs,
    blankJobNoRecords,
    duplicateCount,
  };
}
