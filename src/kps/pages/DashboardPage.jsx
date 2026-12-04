import React, { useCallback, useState, useMemo } from 'react';
import { useApp } from '../context/AppContext.jsx';
import { PageHeader, EmptyState } from '../components/CommonUI.jsx';
import {
  ImportExportComparisonChart,
  MonthlyJobTrendsChart,
  StatusDistributionDonut,
  HorizontalBarList,
} from '../components/Charts.jsx';
import { isDateInRange, REFERENCE_TODAY } from '../utils/formatters.js';
import { partitionDistinctJobs } from '../utils/periodFilters.js';
import {
  computePurchaseSaleLinesWithValidation,
  computeEnrichedFfJobs,
} from '../utils/ffCalculations.js';
import { IconSync, IconDsr, IconAlert } from '../components/Icons.jsx';

const DATE_PRESETS = [
  { id: 'all', label: 'All Period' },
  { id: 'year', label: 'Year Calendar' },
  { id: 'custom', label: 'Custom Range' },
];

const CALENDAR_MONTHS = [
  { num: '01', short: 'Jan' },
  { num: '02', short: 'Feb' },
  { num: '03', short: 'Mar' },
  { num: '04', short: 'Apr' },
  { num: '05', short: 'May' },
  { num: '06', short: 'Jun' },
  { num: '07', short: 'Jul' },
  { num: '08', short: 'Aug' },
  { num: '09', short: 'Sep' },
  { num: '10', short: 'Oct' },
  { num: '11', short: 'Nov' },
  { num: '12', short: 'Dec' },
];

const MONTHS_LABEL = {
  '01': 'Jan', '02': 'Feb', '03': 'Mar', '04': 'Apr', '05': 'May', '06': 'Jun',
  '07': 'Jul', '08': 'Aug', '09': 'Sep', '10': 'Oct', '11': 'Nov', '12': 'Dec',
};

const JOB_STATUSES = ['Completed', 'In Progress', 'Customs Pending', 'Delayed'];

function getMonthRange(ym) {
  if (!/^\d{4}-\d{2}$/.test(ym)) return { from: '', to: '' };
  const [y, m] = ym.split('-').map(Number);
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { from: `${ym}-01`, to: `${ym}-${String(lastDay).padStart(2, '0')}` };
}

function CardRadialGauge({ pct = 0, color = '#2563EB', label }) {
  const safePct = Math.max(0, Math.min(100, Math.round(Number(pct) || 0)));
  const r = 16;
  const circ = 2 * Math.PI * r;
  const dash = (safePct / 100) * circ;
  return (
    <div className="relative w-11 h-11 shrink-0 flex items-center justify-center" aria-hidden="true">
      <svg viewBox="0 0 40 40" className="w-11 h-11 -rotate-90">
        <circle cx="20" cy="20" r={r} fill="none" stroke="currentColor" strokeWidth="4" className="text-slate-200/80 dark:text-slate-800" />
        <circle
          cx="20"
          cy="20"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={`${dash} ${circ}`}
        />
      </svg>
      <span className="absolute text-[9px] font-bold font-mono tabular-nums text-slate-700 dark:text-slate-200">
        {label ?? `${safePct}%`}
      </span>
    </div>
  );
}

function CardSparkBars({ values = [], fill = '#3B82F6', height = 22 }) {
  const clean = values.length ? values : [1, 2, 1.5, 3];
  const max = Math.max(...clean, 1);
  return (
    <svg viewBox={`0 0 ${clean.length * 10} ${height}`} className="w-full h-5 overflow-visible" aria-hidden="true">
      {clean.map((v, i) => {
        const h = Math.max(3, Math.round(((Number(v) || 0) / max) * (height - 2)));
        return (
          <rect
            key={i}
            x={i * 10 + 1}
            y={height - h}
            width="7"
            height={h}
            rx="2"
            fill={fill}
            opacity={0.45 + ((i + 1) / clean.length) * 0.55}
          />
        );
      })}
    </svg>
  );
}

function CardStackedMeter({ segments = [] }) {
  const total = segments.reduce((s, seg) => s + Math.max(0, Number(seg.value) || 0), 0) || 1;
  return (
    <div className="h-2 w-full rounded-full overflow-hidden bg-slate-200/70 dark:bg-slate-800 flex" aria-hidden="true">
      {segments.map((seg, idx) => {
        const w = (Math.max(0, Number(seg.value) || 0) / total) * 100;
        if (w <= 0) return null;
        return <div key={idx} style={{ width: `${w}%`, backgroundColor: seg.color }} />;
      })}
    </div>
  );
}

export default function DashboardPage() {
  const { data, allJobs, computedImportJobs, computedExportJobs, ffFinancials, navigateTo, dashboardFilters, setDashboardFilters } = useApp();

  const datePreset = dashboardFilters?.datePreset || 'all';
  const calendarYear = dashboardFilters?.calendarYear || '2026';
  const calendarMonth = dashboardFilters?.calendarMonth || 'all';
  const customFrom = dashboardFilters?.customFrom || '2026-07-01';
  const customTo = dashboardFilters?.customTo || '2026-11-30';
  const departmentFilter = dashboardFilters?.department || 'All';
  const customerFilter = dashboardFilters?.customer || 'All';
  const statusFilter = dashboardFilters?.status || 'All';

  const [resetCounter, setResetCounter] = useState(0);

  const setDatePreset = (val) => setDashboardFilters((p) => ({ ...p, datePreset: val }));
  const setCalendarYear = (val) => setDashboardFilters((p) => ({ ...p, datePreset: 'year', calendarYear: String(val) }));
  const setCalendarMonth = (val) => setDashboardFilters((p) => ({ ...p, datePreset: 'year', calendarMonth: val }));
  const setCustomFrom = (val) => setDashboardFilters((p) => ({ ...p, customFrom: val }));
  const setCustomTo = (val) => setDashboardFilters((p) => ({ ...p, customTo: val }));
  const setDepartmentFilter = (val) => setDashboardFilters((p) => ({ ...p, department: val }));
  const setCustomerFilter = (val) => setDashboardFilters((p) => ({ ...p, customer: typeof val === 'function' ? val(p.customer || 'All') : val }));
  const setStatusFilter = (val) => setDashboardFilters((p) => ({ ...p, status: typeof val === 'function' ? val(p.status || 'All') : val }));

  const activeRange = useMemo(() => {
    if (datePreset === 'all') return { from: '', to: '' };
    if (datePreset === 'year') {
      if (calendarMonth && calendarMonth !== 'all') {
        return getMonthRange(`${calendarYear}-${calendarMonth}`);
      }
      return { from: `${calendarYear}-01-01`, to: `${calendarYear}-12-31` };
    }
    if (datePreset === 'custom') return { from: customFrom, to: customTo };
    return getMonthRange(datePreset);
  }, [datePreset, calendarYear, calendarMonth, customFrom, customTo]);

  const ffOperationalJobs = useMemo(() => {
    const valLines = computePurchaseSaleLinesWithValidation(
      data.ffJobs || [],
      data.purchaseSales || [],
      data.settings?.gstRate ?? 0.18
    );
    const enriched = computeEnrichedFfJobs(
      data.ffJobs || [],
      valLines,
      data.jobIndirectExpenses || [],
      data.slaParameters || [],
      data.settings?.ffTatLimits,
      REFERENCE_TODAY
    );
    return enriched.map((r) => {
      const isImport = String(r.segment || '').toLowerCase().includes('import');
      const normalizedTat = r.tatStatus === 'In TAT' ? 'Within TAT' : r.tatStatus === 'Out of TAT' ? 'Delayed' : '';
      const mappedStatus =
        r.jobStatus === 'Closed' ? 'Completed' : r.tatStatus === 'Out of TAT' ? 'Delayed' : 'In Progress';
      return {
        ...r,
        jobRefDate: r.jobDate || '',
        jobType: isImport ? 'Import' : 'Export',
        jobStatus: mappedStatus,
        ffOriginalStatus: r.jobStatus,
        userName: r.segment || 'Freight Forwarding',
        importTatStatus: isImport ? normalizedTat : '',
        exportTatStatus: !isImport ? normalizedTat : '',
        arrived: r.arrivalSailingStatus === 'Arrived' || r.arrivalSailingStatus === 'Sailed',
        dsrGroup: r.jobStatus === 'Open' ? 'Live' : 'Cleared',
        importTatDays: isImport ? r.tatDays : null,
        exportTatDays: !isImport ? r.tatDays : null,
        financeTatDays: null,
        invoiceAmount: 0,
      };
    });
  }, [
    data.ffJobs,
    data.purchaseSales,
    data.jobIndirectExpenses,
    data.slaParameters,
    data.settings?.gstRate,
    data.settings?.ffTatLimits,
  ]);

  const isFfSelected = departmentFilter === 'Freight Forwarding';

  const customerOptions = useMemo(() => {
    const sourceForCust =
      departmentFilter === 'Import'
        ? computedImportJobs
        : departmentFilter === 'Export'
          ? computedExportJobs
          : isFfSelected
            ? ffOperationalJobs
            : [...allJobs, ...ffOperationalJobs];
    const names = new Set();
    sourceForCust.forEach((j) => {
      if (j.customerName) names.add(j.customerName);
    });
    if (customerFilter !== 'All') names.add(customerFilter);
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [departmentFilter, isFfSelected, computedImportJobs, computedExportJobs, allJobs, ffOperationalJobs, customerFilter]);

  // Unified AND filter predicate applied consistently across Import CHA, Export CHA, and Freight Forwarding datasets
  const matchesRecord = useCallback(
    (j) => {
      const refDate = j.jobRefDate || j.jobDate || j.docRecDate || '';
      if ((activeRange.from || activeRange.to) && !isDateInRange(refDate, activeRange.from, activeRange.to)) {
        return false;
      }
      if (customerFilter !== 'All' && j.customerName !== customerFilter) return false;
      if (statusFilter !== 'All' && j.jobStatus !== statusFilter) return false;
      return true;
    },
    [activeRange, customerFilter, statusFilter]
  );

  const distinctImportJobs = useMemo(() => partitionDistinctJobs(computedImportJobs).distinctJobs, [computedImportJobs]);
  const distinctExportJobs = useMemo(() => partitionDistinctJobs(computedExportJobs).distinctJobs, [computedExportJobs]);

  const impFiltered = useMemo(
    () => (departmentFilter === 'All' || departmentFilter === 'Import' ? distinctImportJobs.filter(matchesRecord) : []),
    [departmentFilter, distinctImportJobs, matchesRecord]
  );

  const expFiltered = useMemo(
    () => (departmentFilter === 'All' || departmentFilter === 'Export' ? distinctExportJobs.filter(matchesRecord) : []),
    [departmentFilter, distinctExportJobs, matchesRecord]
  );

  const ffFiltered = useMemo(
    () => (departmentFilter === 'All' || isFfSelected ? ffOperationalJobs.filter(matchesRecord) : []),
    [departmentFilter, isFfSelected, ffOperationalJobs, matchesRecord]
  );

  const filteredJobs = useMemo(
    () => (isFfSelected ? ffFiltered : [...impFiltered, ...expFiltered]),
    [isFfSelected, ffFiltered, impFiltered, expFiltered]
  );

  const metrics = useMemo(() => {
    const imp = filteredJobs.filter((j) => j.jobType === 'Import');
    const exp = filteredJobs.filter((j) => j.jobType === 'Export');
    const live = filteredJobs.filter((j) =>
      isFfSelected ? j.dsrGroup === 'Live' : j.jobType === 'Import' ? !j.arrived : !j.isBilled
    );
    const completed = filteredJobs.filter((j) => (isFfSelected ? j.jobStatus === 'Completed' : j.isCompleted));
    const delayed = filteredJobs.filter((j) =>
      isFfSelected ? j.jobStatus === 'Delayed' : j.primaryCategory === 'Out of TAT'
    );
    const pending = filteredJobs.filter((j) => (isFfSelected ? j.jobStatus !== 'Completed' : !j.isCompleted));

    const impValidTat = imp.filter((j) => j.importTatDays !== null && j.importTatDays >= 0);
    const avgImpTat = impValidTat.length
      ? impValidTat.reduce((s, j) => s + j.importTatDays, 0) / impValidTat.length
      : null;

    const expValidTat = exp.filter((j) => j.exportTatDays !== null && j.exportTatDays >= 0);
    const avgExpTat = expValidTat.length
      ? expValidTat.reduce((s, j) => s + j.exportTatDays, 0) / expValidTat.length
      : null;

    const impEval = imp.filter((j) => j.importTatStatus === 'Within TAT' || j.importTatStatus === 'Delayed');
    const impWithinPct = impEval.length
      ? (impEval.filter((j) => j.importTatStatus === 'Within TAT').length / impEval.length) * 100
      : null;

    const expEval = exp.filter((j) => j.exportTatStatus === 'Within TAT' || j.exportTatStatus === 'Delayed');
    const expWithinPct = expEval.length
      ? (expEval.filter((j) => j.exportTatStatus === 'Within TAT').length / expEval.length) * 100
      : null;

    const finValid = filteredJobs.filter((j) => j.financeTatDays !== null && j.financeTatDays >= 0);
    const avgFinTat = finValid.length
      ? finValid.reduce((s, j) => s + j.financeTatDays, 0) / finValid.length
      : null;

    const impInvoiceTotal = imp.reduce((s, j) => s + (j.invoiceAmount || 0), 0);
    const expInvoiceTotal = exp.reduce((s, j) => s + (j.invoiceAmount || 0), 0);

    return {
      totalJobs: filteredJobs.length,
      totalImport: imp.length,
      totalExport: exp.length,
      liveCount: live.length,
      completedCount: completed.length,
      pendingCount: pending.length,
      delayedCount: delayed.length,
      avgImpTat,
      avgExpTat,
      impWithinPct,
      expWithinPct,
      avgFinTat,
      impInvoiceTotal,
      expInvoiceTotal,
    };
  }, [filteredJobs]);

  // Freight Forwarding operational job count summary derived from unified ffFiltered dataset
  const ffSummary = useMemo(() => {
    const rows = ffFiltered;
    const totalJobs = rows.length;
    const openJobs = rows.filter((r) => r.ffOriginalStatus === 'Open').length;
    const inTat = rows.filter((r) => r.tatStatus === 'In TAT').length;
    const outOfTat = rows.filter((r) => r.tatStatus === 'Out of TAT').length;
    const arrivedOrSailed = rows.filter((r) => r.arrived).length;
    const yetToArriveSail = Math.max(0, totalJobs - arrivedOrSailed);
    const impCount = rows.filter((r) => r.jobType === 'Import').length;
    const expCount = rows.filter((r) => r.jobType === 'Export').length;
    const impOutTat = rows.filter((r) => r.jobType === 'Import' && r.tatStatus === 'Out of TAT').length;
    const expOutTat = rows.filter((r) => r.jobType === 'Export' && r.tatStatus === 'Out of TAT').length;
    const impInTat = rows.filter((r) => r.jobType === 'Import' && r.tatStatus === 'In TAT').length;
    const expInTat = rows.filter((r) => r.jobType === 'Export' && r.tatStatus === 'In TAT').length;
    return {
      totalJobs,
      openJobs,
      inTat,
      outOfTat,
      arrivedOrSailed,
      yetToArriveSail,
      impCount,
      expCount,
      impOutTat,
      expOutTat,
      impInTat,
      expInTat,
    };
  }, [ffFiltered]);

  // Dynamic monthly trend derived from actual jobRefDate values
  const monthlyData = useMemo(() => {
    const monthSet = new Set();
    filteredJobs.forEach((j) => {
      const ym = String(j.jobRefDate || j.jobDate || j.docRecDate || '').slice(0, 7);
      if (/^\d{4}-\d{2}$/.test(ym)) monthSet.add(ym);
    });
    return Array.from(monthSet)
      .sort()
      .map((ym) => {
        const [y, m] = ym.split('-');
        const label = `${MONTHS_LABEL[m] || m} ${y.slice(2)}`;
        const mJobs = filteredJobs.filter((j) =>
          String(j.jobRefDate || j.jobDate || j.docRecDate || '').startsWith(ym)
        );
        const imports = mJobs.filter((j) => j.jobType === 'Import').length;
        const exports = mJobs.filter((j) => j.jobType === 'Export').length;
        return { key: ym, label, imports, exports, total: imports + exports };
      });
  }, [filteredJobs]);

  const statusData = useMemo(() => {
    const rows = JOB_STATUSES.map((st) => ({
      status: st,
      count: filteredJobs.filter((j) => j.jobStatus === st).length,
    }));
    if (statusFilter !== 'All') {
      return rows.filter((r) => r.status === statusFilter || r.count > 0);
    }
    return rows;
  }, [filteredJobs, statusFilter]);

  const execPerf = useMemo(() => {
    const map = {};
    filteredJobs.forEach((j) => {
      const exec = j.userName || '(Unassigned)';
      if (!map[exec]) map[exec] = { name: exec, total: 0, within: 0, evaluated: 0 };
      map[exec].total += 1;
      const st = j.jobType === 'Import' ? j.importTatStatus : j.exportTatStatus;
      if (st === 'Within TAT' || st === 'Delayed') {
        map[exec].evaluated += 1;
        if (st === 'Within TAT') map[exec].within += 1;
      }
    });
    return Object.values(map)
      .map((e) => {
        const pct = e.evaluated ? Math.round((e.within / e.evaluated) * 100) : 0;
        const barGrad = !e.evaluated
          ? 'linear-gradient(90deg, #94A3B8, #64748B)'
          : pct >= 75
            ? 'linear-gradient(90deg, #34D399, #059669)'
            : pct >= 40
              ? 'linear-gradient(90deg, #38BDF8, #2563EB)'
              : pct >= 15
                ? 'linear-gradient(90deg, #FBBF24, #D97706)'
                : 'linear-gradient(90deg, #FB7185, #E11D48)';
        const badgeClass = !e.evaluated
          ? 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
          : pct >= 75
            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
            : pct >= 40
              ? 'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300'
              : pct >= 15
                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                : 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300';
        return {
          id: e.name,
          label: e.name,
          value: pct,
          displayValue: e.evaluated ? `${pct}%` : '—',
          secondary: `${e.total} jobs · ${e.within}/${e.evaluated} in TAT`,
          color: pct >= 75 ? '#16A34A' : pct >= 40 ? '#1D4ED8' : pct >= 15 ? '#D97706' : '#E11D48',
          gradient: barGrad,
          badgeClass,
        };
      })
      .sort((a, b) => b.value - a.value);
  }, [filteredJobs]);

  const customerVolume = useMemo(() => {
    const map = {};
    filteredJobs.forEach((j) => {
      const cname = j.customerName || '(Blank)';
      if (!map[cname]) map[cname] = { name: cname, count: 0, imp: 0, exp: 0 };
      map[cname].count += 1;
      if (j.jobType === 'Import') map[cname].imp += 1;
      else map[cname].exp += 1;
    });
    return Object.values(map)
      .map((c) => ({
        id: c.name,
        label: c.name,
        value: c.count,
        displayValue: `${c.count} jobs`,
        secondary: `${c.imp} Import · ${c.exp} Export`,
        badgeClass: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300',
        segments: [
          { value: c.imp, gradient: 'linear-gradient(90deg, #06B6D4, #2563EB)' },
          { value: c.exp, gradient: 'linear-gradient(90deg, #6366F1, #9333EA)' },
        ],
      }))
      .sort((a, b) => b.value - a.value);
  }, [filteredJobs]);

  // Available years & per-month counts for the Year Calendar widget (respects active Department, Customer, and Status)
  const yearCalendarMeta = useMemo(() => {
    const source =
      departmentFilter === 'Import'
        ? computedImportJobs
        : departmentFilter === 'Export'
          ? computedExportJobs
          : isFfSelected
            ? ffOperationalJobs
            : allJobs;
    const yearSet = new Set(['2025', '2026', '2027']);
    if (/^\d{4}$/.test(String(calendarYear))) yearSet.add(String(calendarYear));
    const monthCounts = {};
    source.forEach((j) => {
      if (customerFilter !== 'All' && j.customerName !== customerFilter) return;
      if (statusFilter !== 'All' && j.jobStatus !== statusFilter) return;
      const dt = String(j.jobRefDate || j.jobDate || j.docRecDate || '');
      if (/^\d{4}-\d{2}/.test(dt)) {
        const y = dt.slice(0, 4);
        const m = dt.slice(5, 7);
        yearSet.add(y);
        if (y === String(calendarYear)) {
          monthCounts[m] = (monthCounts[m] || 0) + 1;
        }
      }
    });
    return {
      years: Array.from(yearSet).sort(),
      monthCounts,
      yearTotal: Object.values(monthCounts).reduce((s, n) => s + n, 0),
    };
  }, [
    departmentFilter,
    isFfSelected,
    computedImportJobs,
    computedExportJobs,
    ffOperationalJobs,
    allJobs,
    customerFilter,
    statusFilter,
    calendarYear,
  ]);

  const resetFilters = () => {
    setDashboardFilters({
      datePreset: 'all',
      calendarYear: '2026',
      calendarMonth: 'all',
      customFrom: '2026-07-01',
      customTo: '2026-11-30',
      department: 'All',
      customer: 'All',
      status: 'All',
    });
    setResetCounter((c) => c + 1);
  };

  const hasFilters =
    datePreset !== 'all' || departmentFilter !== 'All' || customerFilter !== 'All' || statusFilter !== 'All';

  const hasMatchedRecords =
    filteredJobs.length > 0 || (departmentFilter === 'All' && ffFiltered.length > 0);

  const buildRegisterParams = (extra = {}) => ({
    ...(activeRange.from ? { fromDate: activeRange.from } : {}),
    ...(activeRange.to ? { toDate: activeRange.to } : {}),
    ...(customerFilter !== 'All' ? { customerName: customerFilter } : {}),
    ...(statusFilter !== 'All' ? { jobStatus: statusFilter } : {}),
    ...extra,
  });

  const buildFfParams = (extra = {}) => {
    const mappedFfStatus =
      statusFilter === 'Completed'
        ? 'Closed'
        : statusFilter === 'In Progress' || statusFilter === 'Delayed'
          ? 'Open'
          : undefined;
    return {
      ...(customerFilter !== 'All' ? { customerName: customerFilter } : {}),
      ...(mappedFfStatus ? { jobStatus: mappedFfStatus } : {}),
      ...(statusFilter === 'Delayed' ? { tatStatus: 'Out of TAT' } : {}),
      ...extra,
    };
  };

  // Director Priority Summary derived strictly from unified filtered impFiltered & expFiltered datasets
  const directorSummary = useMemo(() => {
    const impOutTat = impFiltered.filter((j) => j.primaryCategory === 'Out of TAT').length;
    const impArrived = impFiltered.filter((j) => j.arrived).length;
    const impInTat = impFiltered.filter((j) => j.primaryCategory === 'In TAT').length;
    const impLiveCount = impFiltered.filter((j) => !j.arrived).length;
    const expOutTat = expFiltered.filter((j) => j.primaryCategory === 'Out of TAT').length;
    const expInTat = expFiltered.filter((j) => j.primaryCategory === 'In TAT').length;
    const expLiveCount = expFiltered.filter((j) => !j.isBilled).length;
    const expCompleted = expFiltered.filter((j) => j.primaryCategory === 'Completed').length;

    const chaPending = [...impFiltered, ...expFiltered].filter((j) => !j.isCompleted).length;
    const chaOutOfTat = impOutTat + expOutTat;
    const totalInTat = impInTat + expInTat;

    return {
      impTotal: impFiltered.length,
      impArrived,
      impOutTat,
      impInTat,
      expTotal: expFiltered.length,
      expCompleted,
      expOutTat,
      expInTat,
      liveJobsAll: impLiveCount + expLiveCount,
      totalInTat,
      chaPending,
      chaOutOfTat,
    };
  }, [impFiltered, expFiltered]);

  const allKpiCards = [
    {
      label: 'Total Import Jobs',
      visible: departmentFilter === 'All' || departmentFilter === 'Import' || isFfSelected,
      value: metrics.totalImport,
      sub: isFfSelected
        ? `${ffSummary.impInTat} FF In TAT · ${ffSummary.impOutTat} FF Out of TAT`
        : `${directorSummary.impArrived} arrived · ${Math.max(0, directorSummary.impTotal - directorSummary.impArrived)} yet to arrive`,
      tone: 'text-blue-700 dark:text-blue-400',
      accentTop: 'from-blue-600 to-indigo-500',
      cardBg: 'bg-gradient-to-br from-blue-50/80 via-white to-white dark:from-blue-950/30 dark:via-slate-900 dark:to-slate-900 border-blue-200/80 dark:border-blue-900/60',
      visualType: 'spark',
      sparkData: monthlyData.map((m) => m.imports),
      sparkColor: '#2563EB',
      onClick: () =>
        navigateTo(
          isFfSelected ? 'freight-forwarding' : 'import-jobs',
          isFfSelected ? buildFfParams({ ffTab: 'masterData', impExp: 'Import' }) : buildRegisterParams()
        ),
    },
    {
      label: 'Total Export Jobs',
      visible: departmentFilter === 'All' || departmentFilter === 'Export' || isFfSelected,
      value: metrics.totalExport,
      sub: isFfSelected
        ? `${ffSummary.expInTat} FF In TAT · ${ffSummary.expOutTat} FF Out of TAT`
        : `${directorSummary.expInTat} In TAT · ${directorSummary.expOutTat} Out of TAT`,
      tone: 'text-indigo-700 dark:text-indigo-400',
      accentTop: 'from-indigo-600 to-violet-500',
      cardBg: 'bg-gradient-to-br from-indigo-50/80 via-white to-white dark:from-indigo-950/30 dark:via-slate-900 dark:to-slate-900 border-indigo-200/80 dark:border-indigo-900/60',
      visualType: 'spark',
      sparkData: monthlyData.map((m) => m.exports),
      sparkColor: '#4F46E5',
      onClick: () =>
        navigateTo(
          isFfSelected ? 'freight-forwarding' : 'export-jobs',
          isFfSelected ? buildFfParams({ ffTab: 'masterData', impExp: 'Export' }) : buildRegisterParams()
        ),
    },
    {
      label: 'Live Jobs',
      visible: true,
      value: metrics.liveCount,
      sub: `${metrics.pendingCount} active / awaiting closure`,
      tone: 'text-amber-700 dark:text-amber-400',
      accentTop: 'from-amber-500 to-orange-500',
      cardBg: 'bg-gradient-to-br from-amber-50/80 via-white to-white dark:from-amber-950/30 dark:via-slate-900 dark:to-slate-900 border-amber-200/80 dark:border-amber-900/60',
      visualType: 'meter',
      segments: [
        { value: metrics.liveCount, color: '#D97706' },
        { value: Math.max(0, metrics.totalJobs - metrics.liveCount), color: '#E2E8F0' },
      ],
      onClick: () =>
        navigateTo(
          isFfSelected ? 'freight-forwarding' : 'dsr',
          isFfSelected
            ? buildFfParams({ ffTab: 'masterData', jobStatus: 'Open' })
            : buildRegisterParams({
                sourceScope:
                  departmentFilter === 'Import'
                    ? 'Import CHA'
                    : departmentFilter === 'Export'
                      ? 'Export CHA'
                      : 'All',
              })
        ),
    },
    {
      label: 'Arrived Jobs',
      visible: departmentFilter === 'All' || departmentFilter === 'Import' || isFfSelected,
      value: isFfSelected ? ffSummary.arrivedOrSailed : directorSummary.impArrived,
      sub: isFfSelected
        ? `Of ${ffSummary.totalJobs} FF shipments (${ffSummary.yetToArriveSail} pending)`
        : `Of ${directorSummary.impTotal} Imports (${Math.max(0, directorSummary.impTotal - directorSummary.impArrived)} yet to arrive)`,
      tone: 'text-sky-700 dark:text-sky-400',
      accentTop: 'from-sky-500 to-cyan-500',
      cardBg: 'bg-gradient-to-br from-sky-50/80 via-white to-white dark:from-sky-950/30 dark:via-slate-900 dark:to-slate-900 border-sky-200/80 dark:border-sky-900/60',
      visualType: 'meter',
      segments: [
        { value: isFfSelected ? ffSummary.arrivedOrSailed : directorSummary.impArrived, color: '#0284C7' },
        { value: isFfSelected ? ffSummary.yetToArriveSail : Math.max(0, directorSummary.impTotal - directorSummary.impArrived), color: '#BAE6FD' },
      ],
      onClick: () =>
        navigateTo(
          isFfSelected ? 'freight-forwarding' : 'import-jobs',
          isFfSelected
            ? buildFfParams({ ffTab: 'ffDashboard' })
            : buildRegisterParams({ stageFilter: 'Arrived' })
        ),
    },
    {
      label: 'Completed Jobs',
      visible: true,
      value: metrics.completedCount,
      sub: `${metrics.totalJobs ? ((metrics.completedCount / metrics.totalJobs) * 100).toFixed(1) : 0}% of ${metrics.totalJobs} filtered ${isFfSelected ? 'FF' : 'CHA'} jobs`,
      tone: 'text-emerald-700 dark:text-emerald-400',
      accentTop: 'from-emerald-600 to-teal-500',
      cardBg: 'bg-gradient-to-br from-emerald-50/80 via-white to-white dark:from-emerald-950/30 dark:via-slate-900 dark:to-slate-900 border-emerald-200/80 dark:border-emerald-900/60',
      visualType: 'meter',
      segments: [
        { value: metrics.completedCount, color: '#059669' },
        { value: Math.max(0, metrics.totalJobs - metrics.completedCount), color: '#D1FAE5' },
      ],
      onClick: () =>
        navigateTo(
          isFfSelected ? 'freight-forwarding' : departmentFilter === 'Export' ? 'export-jobs' : 'import-jobs',
          isFfSelected
            ? buildFfParams({ ffTab: 'masterData', jobStatus: 'Closed' })
            : buildRegisterParams({ jobStatus: 'Completed' })
        ),
    },
    {
      label: 'Out of TAT Jobs',
      visible: true,
      value: isFfSelected ? ffSummary.outOfTat : directorSummary.chaOutOfTat,
      sub: isFfSelected
        ? `${ffSummary.impOutTat} Import · ${ffSummary.expOutTat} Export FF breached`
        : `${directorSummary.impOutTat} Import · ${directorSummary.expOutTat} Export breached`,
      tone: 'text-rose-600 dark:text-rose-400',
      accentTop: 'from-rose-600 to-pink-500',
      cardBg: 'bg-gradient-to-br from-rose-50/80 via-white to-white dark:from-rose-950/30 dark:via-slate-900 dark:to-slate-900 border-rose-200/80 dark:border-rose-900/60',
      visualType: 'meter',
      segments: isFfSelected
        ? [
            { value: ffSummary.impOutTat, color: '#E11D48' },
            { value: ffSummary.expOutTat, color: '#FB7185' },
            { value: ffSummary.inTat, color: '#E2E8F0' },
          ]
        : [
            { value: directorSummary.impOutTat, color: '#E11D48' },
            { value: directorSummary.expOutTat, color: '#FB7185' },
            { value: directorSummary.totalInTat, color: '#E2E8F0' },
          ],
      onClick: () =>
        navigateTo(
          isFfSelected ? 'freight-forwarding' : departmentFilter === 'Export' ? 'export-jobs' : 'import-jobs',
          isFfSelected
            ? buildFfParams({ ffTab: 'masterData', tatStatus: 'Out of TAT' })
            : buildRegisterParams({ tatStatus: 'Delayed' })
        ),
    },
    {
      label: 'In TAT Jobs',
      visible: true,
      value: isFfSelected ? ffSummary.inTat : directorSummary.totalInTat,
      sub: isFfSelected
        ? 'Sea/Air Freight Forwarding SLA targets'
        : `Import ≤ ${data.settings.tatConfig.importTargetDays}d · Export ≤ ${data.settings.tatConfig.exportTargetDays}d`,
      tone: 'text-teal-700 dark:text-teal-400',
      accentTop: 'from-teal-600 to-emerald-500',
      cardBg: 'bg-gradient-to-br from-teal-50/80 via-white to-white dark:from-teal-950/30 dark:via-slate-900 dark:to-slate-900 border-teal-200/80 dark:border-teal-900/60',
      visualType: 'meter',
      segments: isFfSelected
        ? [
            { value: ffSummary.inTat, color: '#0D9488' },
            { value: ffSummary.outOfTat, color: '#CCFBF1' },
          ]
        : [
            { value: directorSummary.totalInTat, color: '#0D9488' },
            { value: directorSummary.chaOutOfTat, color: '#CCFBF1' },
          ],
      onClick: () =>
        navigateTo(
          isFfSelected ? 'freight-forwarding' : 'kpi-kra',
          isFfSelected ? buildFfParams({ ffTab: 'masterData', tatStatus: 'In TAT' }) : null
        ),
    },
    {
      label: 'FF Operational Jobs',
      visible: departmentFilter === 'All' || isFfSelected,
      value: ffSummary.totalJobs,
      sub: `${ffSummary.openJobs} open · ${Math.max(0, ffSummary.totalJobs - ffSummary.openJobs)} closed shipments`,
      tone: 'text-blue-700 dark:text-blue-400',
      accentTop: 'from-blue-500 to-sky-500',
      cardBg: 'bg-gradient-to-br from-sky-50/70 via-white to-white dark:from-sky-950/30 dark:via-slate-900 dark:to-slate-900 border-sky-200/80 dark:border-sky-900/60',
      visualType: 'meter',
      segments: [
        { value: Math.max(0, ffSummary.totalJobs - ffSummary.openJobs), color: '#2563EB' },
        { value: ffSummary.openJobs, color: '#F59E0B' },
      ],
      onClick: () => navigateTo('freight-forwarding', buildFfParams({ ffTab: 'masterData' })),
    },
  ];
  const kpiCards = allKpiCards.filter((c) => c.visible);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Management Dashboard"
        description={`Live analytics from uploaded KPS Excel CSVs · ${data.importJobs.length} Import · ${data.exportJobs.length} Export · ${data.ffJobs.length} FF jobs`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                navigateTo(
                  'dsr',
                  buildRegisterParams({
                    sourceScope:
                      departmentFilter === 'Import'
                        ? 'Import CHA'
                        : departmentFilter === 'Export'
                          ? 'Export CHA'
                          : isFfSelected
                            ? 'Freight Forwarding'
                            : 'All',
                  })
                )
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 shadow-xs transition-all whitespace-nowrap"
            >
              <IconDsr className="w-3.5 h-3.5" />
              <span>Open DSR</span>
            </button>
            <button
              type="button"
              onClick={() => navigateTo('integration-sync')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-full text-white bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 hover:brightness-110 shadow-sm transition-all whitespace-nowrap"
            >
              <IconSync className="w-3.5 h-3.5" />
              <span>Import CSV / Audit</span>
            </button>
          </div>
        }
      />

      {/* FIRST POSITION: Responsive Interactive Filter Bar with Distinct Pill Buttons */}
      <section
        id="dashboard-filters"
        aria-label="Dashboard Filters"
        className="rounded-2xl border border-indigo-200/80 dark:border-indigo-900/60 bg-gradient-to-br from-white via-blue-50/35 to-indigo-50/40 dark:from-slate-900 dark:via-slate-900 dark:to-indigo-950/20 p-4 sm:p-5 shadow-xs space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {DATE_PRESETS.map((p) => {
              const isSelected = datePreset === p.id;
              const isCustom = p.id === 'custom';
              const isYear = p.id === 'year';
              const yearLabel =
                isYear && isSelected
                  ? calendarMonth !== 'all'
                    ? `${MONTHS_LABEL[calendarMonth] || calendarMonth} ${calendarYear}`
                    : `Year ${calendarYear}`
                  : p.label;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setDatePreset(p.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-full transition-all whitespace-nowrap ${
                    isSelected
                      ? isCustom
                        ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-sm ring-2 ring-violet-400/30'
                        : isYear
                          ? 'bg-gradient-to-r from-cyan-600 via-blue-600 to-indigo-600 text-white shadow-sm ring-2 ring-cyan-400/30'
                          : 'bg-gradient-to-r from-[#0B1B3B] via-blue-700 to-indigo-600 text-white shadow-sm ring-2 ring-blue-500/25'
                      : isCustom
                        ? 'bg-violet-50/80 dark:bg-violet-950/40 text-violet-700 dark:text-violet-300 border border-violet-200 dark:border-violet-800 hover:bg-violet-100 dark:hover:bg-violet-900/50'
                        : isYear
                          ? 'bg-cyan-50/80 dark:bg-cyan-950/40 text-cyan-800 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-800 hover:bg-cyan-100 dark:hover:bg-cyan-900/50'
                          : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-blue-400 hover:bg-blue-50/60 dark:hover:bg-slate-800'
                  }`}
                >
                  {isYear && (
                    <svg viewBox="0 0 20 20" fill="currentColor" className="w-3.5 h-3.5" aria-hidden="true">
                      <path
                        fillRule="evenodd"
                        d="M5.75 2a.75.75 0 01.75.75V4h7V2.75a.75.75 0 011.5 0V4h.25A2.75 2.75 0 0118 6.75v8.5A2.75 2.75 0 0115.25 18H4.75A2.75 2.75 0 012 15.25v-8.5A2.75 2.75 0 014.75 4H5V2.75A.75.75 0 015.75 2zm-1 5.5c-.69 0-1.25.56-1.25 1.25v6.5c0 .69.56 1.25 1.25 1.25h10.5c.69 0 1.25-.56 1.25-1.25v-6.5c0-.69-.56-1.25-1.25-1.25H4.75z"
                        clipRule="evenodd"
                      />
                    </svg>
                  )}
                  <span>{yearLabel}</span>
                </button>
              );
            })}
          </div>

          {hasFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-full bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300 border border-rose-200 dark:border-rose-800 hover:bg-rose-100 dark:hover:bg-rose-900/50 shadow-xs transition-all whitespace-nowrap"
            >
              <span>✕ Reset All Filters</span>
            </button>
          )}
        </div>

        {/* Interactive Responsive Year Calendar Picker */}
        {datePreset === 'year' && (
          <div
            aria-label="Year Calendar Selector"
            className="rounded-xl border border-cyan-200/90 dark:border-cyan-900/60 bg-white/95 dark:bg-slate-950/80 p-3.5 space-y-3 shadow-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setCalendarYear(Number(calendarYear) - 1)}
                  aria-label="Previous year"
                  className="px-2.5 py-1 text-xs font-bold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-cyan-400 hover:text-cyan-700 transition-colors"
                >
                  ◀
                </button>
                <select
                  aria-label="Select Year"
                  value={calendarYear}
                  onChange={(e) => setCalendarYear(e.target.value)}
                  className="px-3 py-1 text-xs font-bold font-mono rounded-lg border border-cyan-200 dark:border-cyan-800 bg-cyan-50/70 dark:bg-cyan-950/50 text-cyan-900 dark:text-cyan-200 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                >
                  {yearCalendarMeta.years.map((y) => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setCalendarYear(Number(calendarYear) + 1)}
                  aria-label="Next year"
                  className="px-2.5 py-1 text-xs font-bold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-cyan-400 hover:text-cyan-700 transition-colors"
                >
                  ▶
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCalendarMonth('all')}
                  className={`px-3 py-1 text-xs font-semibold rounded-full transition-all ${
                    calendarMonth === 'all'
                      ? 'bg-gradient-to-r from-cyan-600 to-blue-600 text-white shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-cyan-50 dark:hover:bg-slate-700'
                  }`}
                >
                  Full Year {calendarYear} ({yearCalendarMeta.yearTotal})
                </button>
                <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  {activeRange.from} → {activeRange.to}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 xl:grid-cols-12 gap-2">
              {CALENDAR_MONTHS.map((m) => {
                const count = yearCalendarMeta.monthCounts[m.num] || 0;
                const isActive = calendarMonth === m.num;
                return (
                  <button
                    key={m.num}
                    type="button"
                    onClick={() => setCalendarMonth(isActive ? 'all' : m.num)}
                    className={`rounded-xl border px-2 py-2 text-center transition-all ${
                      isActive
                        ? 'bg-gradient-to-br from-cyan-600 to-blue-600 text-white border-blue-600 shadow-sm ring-2 ring-cyan-400/30'
                        : count > 0
                          ? 'bg-slate-50/90 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:border-cyan-400 hover:bg-cyan-50/60 dark:hover:bg-slate-800'
                          : 'bg-slate-50/40 dark:bg-slate-950/40 border-slate-100 dark:border-slate-800/70 text-slate-400 dark:text-slate-500 hover:border-slate-300'
                    }`}
                  >
                    <div className="text-xs font-bold">{m.short}</div>
                    <div
                      className={`mt-0.5 text-[10px] font-mono tabular-nums ${
                        isActive ? 'text-cyan-100' : count > 0 ? 'text-blue-700 dark:text-blue-400 font-semibold' : 'text-slate-400 dark:text-slate-600'
                      }`}
                    >
                      {count} jobs
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className={`grid grid-cols-1 sm:grid-cols-2 ${datePreset === 'custom' ? 'md:grid-cols-3 xl:grid-cols-5' : 'md:grid-cols-3'} gap-3`}>
          {datePreset === 'custom' && (
            <>
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wide text-violet-700 dark:text-violet-400 mb-1">
                  From Date
                </label>
                <input
                  type="date"
                  value={customFrom}
                  onChange={(e) => setCustomFrom(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-violet-200 dark:border-violet-800 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono shadow-xs focus:outline-none focus:ring-2 focus:ring-violet-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wide text-violet-700 dark:text-violet-400 mb-1">
                  To Date
                </label>
                <input
                  type="date"
                  value={customTo}
                  onChange={(e) => setCustomTo(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-violet-200 dark:border-violet-800 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono shadow-xs focus:outline-none focus:ring-2 focus:ring-violet-500"
                />
              </div>
            </>
          )}

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">
              Department
            </label>
            <select
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              className="w-full px-3 py-2 text-xs font-medium rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="All">All Operational Departments</option>
              <option value="Import">Import CHA</option>
              <option value="Export">Export CHA</option>
              <option value="Freight Forwarding">Freight Forwarding</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">
              Customer
            </label>
            <select
              value={customerFilter}
              onChange={(e) => setCustomerFilter(e.target.value)}
              className="w-full px-3 py-2 text-xs font-medium rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="All">All Customers ({customerOptions.length})</option>
              {customerOptions.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">
              Job Status
            </label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full px-3 py-2 text-xs font-medium rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="All">All Statuses</option>
              {JOB_STATUSES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Unified Empty State when NO records match across active AND filters */}
      {!hasMatchedRecords ? (
        <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden bg-white dark:bg-slate-900 shadow-xs">
          <EmptyState
            title="No data found"
            description="No records match the active filter combination (Date Range, Department, Customer, or Job Status). Reset or relax a filter to restore results."
            actionLabel="Reset All Filters"
            onAction={resetFilters}
          />
        </div>
      ) : (
        <>
          <div className="space-y-5">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="relative overflow-hidden lg:col-span-7 bg-gradient-to-br from-white via-blue-50/20 to-indigo-50/30 dark:from-slate-900 dark:via-slate-900 dark:to-indigo-950/20 border border-blue-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-xs">
                <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-cyan-500 via-blue-600 to-violet-600" />
                <div className="flex items-center justify-between gap-2 mb-3 pt-0.5">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Monthly Job Trends</h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Actual Import &amp; Export job volume with smooth trend telemetry
                    </p>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold font-mono tabular-nums bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-xs">
                    {filteredJobs.length} jobs
                  </span>
                </div>
                <MonthlyJobTrendsChart data={monthlyData} resetVersion={resetCounter} />
              </div>

              <div className="relative overflow-hidden lg:col-span-5 bg-gradient-to-br from-white via-indigo-50/20 to-violet-50/30 dark:from-slate-900 dark:via-slate-900 dark:to-violet-950/20 border border-indigo-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-xs">
                <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-cyan-500 via-indigo-500 to-violet-600" />
                <div className="flex items-center justify-between gap-2 mb-3 pt-0.5">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Import vs Export Jobs</h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Click either segment to open its register
                    </p>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-800">
                    Split View
                  </span>
                </div>
                <ImportExportComparisonChart
                  importCount={metrics.totalImport}
                  exportCount={metrics.totalExport}
                  importBilling={null}
                  exportBilling={null}
                  onSelectType={(type) =>
                    isFfSelected
                      ? navigateTo('freight-forwarding', buildFfParams({ ffTab: 'masterData', impExp: type }))
                      : navigateTo(type === 'Import' ? 'import-jobs' : 'export-jobs', buildRegisterParams())
                  }
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              <div className="relative overflow-hidden min-w-0 md:col-span-2 xl:col-span-1 bg-gradient-to-br from-white via-emerald-50/20 to-sky-50/20 dark:from-slate-900 dark:via-slate-900 dark:to-emerald-950/15 border border-emerald-200/80 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xs">
                <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-emerald-500 via-sky-500 to-rose-500" />
                <div className="flex items-start justify-between gap-2 mb-4 pt-0.5">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Job Status Distribution</h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Click any status to filter</p>
                  </div>
                  {statusFilter !== 'All' ? (
                    <button
                      type="button"
                      onClick={() => setStatusFilter('All')}
                      className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300 border border-rose-200 dark:border-rose-800 hover:bg-rose-100 transition-colors"
                    >
                      ✕ {statusFilter}
                    </button>
                  ) : (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800">
                      {filteredJobs.length} jobs
                    </span>
                  )}
                </div>
                <StatusDistributionDonut
                  items={statusData}
                  activeStatus={statusFilter}
                  onSelectStatus={(st) => setStatusFilter((prev) => (prev === st ? 'All' : st))}
                />
              </div>

              <div className="relative overflow-hidden min-w-0 bg-gradient-to-br from-white via-amber-50/20 to-emerald-50/20 dark:from-slate-900 dark:via-slate-900 dark:to-amber-950/15 border border-amber-200/80 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xs">
                <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-emerald-500 via-blue-500 to-amber-500" />
                <div className="flex items-start justify-between gap-2 mb-3.5 pt-0.5">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {isFfSelected ? 'FF Segment TAT Compliance' : 'Executive TAT Compliance'}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {isFfSelected ? '% of evaluated FF shipments within segment SLA' : '% of evaluated jobs within Import/Export TAT'}
                    </p>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800">
                    {execPerf.length} {isFfSelected ? 'segments' : 'execs'}
                  </span>
                </div>
                <HorizontalBarList
                  items={execPerf}
                  searchable
                  searchPlaceholder={isFfSelected ? 'Search segment...' : 'Search executive...'}
                  defaultVisibleCount={8}
                  resetVersion={resetCounter}
                />
              </div>

              <div className="relative overflow-hidden min-w-0 bg-gradient-to-br from-white via-violet-50/20 to-cyan-50/20 dark:from-slate-900 dark:via-slate-900 dark:to-violet-950/15 border border-violet-200/80 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xs">
                <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-cyan-500 via-indigo-500 to-violet-600" />
                <div className="flex items-start justify-between gap-2 mb-3.5 pt-0.5">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Top Customers by Job Volume</h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Search all customers or click to filter</p>
                  </div>
                  {customerFilter !== 'All' ? (
                    <button
                      type="button"
                      onClick={() => setCustomerFilter('All')}
                      className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300 border border-rose-200 dark:border-rose-800 hover:bg-rose-100 transition-colors shrink-0"
                    >
                      ✕ Clear
                    </button>
                  ) : (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-violet-50 text-violet-700 dark:bg-violet-950/50 dark:text-violet-300 border border-violet-200/80 dark:border-violet-800 shrink-0">
                      {customerVolume.length} accts
                    </span>
                  )}
                </div>
                <HorizontalBarList
                  items={customerVolume}
                  barColor="#4F46E5"
                  searchable
                  searchPlaceholder="Search customer name..."
                  defaultVisibleCount={7}
                  showRank
                  activeId={customerFilter !== 'All' ? customerFilter : null}
                  onSelectItem={(item) => setCustomerFilter((prev) => (prev === item.id ? 'All' : item.id))}
                  resetVersion={resetCounter}
                />
              </div>
            </div>
          </div>

          {/* Director's Priority Monitoring (Colorful Graphical Exception Cards) */}
          <section aria-label="Director Priority Monitoring" className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-gradient-to-r from-slate-50 via-blue-50/40 to-indigo-50/40 dark:from-slate-900 dark:via-slate-900 dark:to-slate-900/80 p-4 sm:p-5 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Director&apos;s Priority Monitoring
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Live exception monitors with visual SLA ratios — click any card to drill down.
                </p>
              </div>
              <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-white/90 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300">
                Live Graphical SLA Monitors
              </span>
            </div>

            <div className={`grid grid-cols-1 sm:grid-cols-2 ${departmentFilter === 'Export' ? 'lg:grid-cols-3' : 'lg:grid-cols-4'} gap-3.5`}>
              {(departmentFilter === 'All' || departmentFilter === 'Import' || departmentFilter === 'Export') && (
                <button
                  type="button"
                  onClick={() =>
                    navigateTo(
                      departmentFilter === 'Export' ? 'export-jobs' : 'import-jobs',
                      departmentFilter === 'Export'
                        ? buildRegisterParams({ effectiveTat: 'Delayed' })
                        : buildRegisterParams({ stageFilter: 'Job Out of TAT' })
                    )
                  }
                  className="text-left rounded-xl border border-rose-200 dark:border-rose-900/70 bg-gradient-to-br from-rose-50 via-white to-orange-50/50 dark:from-rose-950/40 dark:via-slate-900 dark:to-slate-900 p-4 hover:border-rose-500 shadow-xs transition-all space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[11px] font-semibold text-rose-700 dark:text-rose-400">1. Import / Export Out of TAT</div>
                      <div className="mt-1 text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                        {departmentFilter === 'Import'
                          ? `${directorSummary.impOutTat} Imp`
                          : departmentFilter === 'Export'
                            ? `${directorSummary.expOutTat} Exp`
                            : `${directorSummary.impOutTat} Imp · ${directorSummary.expOutTat} Exp`}
                      </div>
                    </div>
                    <CardRadialGauge
                      pct={directorSummary.chaOutOfTat + directorSummary.totalInTat > 0 ? (directorSummary.chaOutOfTat / (directorSummary.chaOutOfTat + directorSummary.totalInTat)) * 100 : 0}
                      color="#E11D48"
                    />
                  </div>
                  <CardStackedMeter
                    segments={[
                      { value: directorSummary.impOutTat, color: '#E11D48' },
                      { value: directorSummary.expOutTat, color: '#FB7185' },
                      { value: directorSummary.totalInTat, color: '#10B981' },
                    ]}
                  />
                  <div className="flex justify-between text-[11px] text-slate-500">
                    <span>Breach vs In-TAT ratio</span>
                    <span className="font-mono font-medium text-rose-700 dark:text-rose-400">{directorSummary.chaOutOfTat} breached</span>
                  </div>
                </button>
              )}

              {(departmentFilter === 'All' || departmentFilter === 'Import' || departmentFilter === 'Export') && (
                <button
                  type="button"
                  onClick={() =>
                    navigateTo(
                      'dsr',
                      buildRegisterParams({
                        sourceScope:
                          departmentFilter === 'Import'
                            ? 'Import CHA'
                            : departmentFilter === 'Export'
                              ? 'Export CHA'
                              : 'All',
                      })
                    )
                  }
                  className="text-left rounded-xl border border-amber-200 dark:border-amber-900/70 bg-gradient-to-br from-amber-50 via-white to-yellow-50/50 dark:from-amber-950/40 dark:via-slate-900 dark:to-slate-900 p-4 hover:border-amber-500 shadow-xs transition-all space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[11px] font-semibold text-amber-700 dark:text-amber-400">2. Pending Operational Activities</div>
                      <div className="mt-1 text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                        {directorSummary.chaPending} CHA Pending
                      </div>
                    </div>
                    <CardRadialGauge
                      pct={metrics.totalJobs > 0 ? (directorSummary.chaPending / metrics.totalJobs) * 100 : 0}
                      color="#D97706"
                    />
                  </div>
                  <CardStackedMeter
                    segments={[
                      { value: directorSummary.liveJobsAll, color: '#D97706' },
                      ...(departmentFilter === 'All' ? [{ value: ffSummary.openJobs, color: '#0EA5E9' }] : []),
                      { value: metrics.completedCount, color: '#10B981' },
                    ]}
                  />
                  <div className="flex justify-between text-[11px] text-slate-500">
                    <span>
                      {directorSummary.liveJobsAll} Live CHA
                      {departmentFilter === 'All' ? ` · ${ffSummary.openJobs} Open FF` : ''}
                    </span>
                    <span className="font-mono font-medium text-amber-700 dark:text-amber-400">{metrics.completedCount} done</span>
                  </div>
                </button>
              )}

              {(departmentFilter === 'All' || departmentFilter === 'Import') && (
                <button
                  type="button"
                  onClick={() => navigateTo('import-jobs', buildRegisterParams({ stageFilter: 'Yet to Arrive' }))}
                  className="text-left rounded-xl border border-indigo-200 dark:border-indigo-900/70 bg-gradient-to-br from-indigo-50 via-white to-violet-50/50 dark:from-indigo-950/40 dark:via-slate-900 dark:to-slate-900 p-4 hover:border-indigo-500 shadow-xs transition-all space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-400">3. Imports Yet to Arrive</div>
                      <div className="mt-1 text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                        {Math.max(0, directorSummary.impTotal - directorSummary.impArrived)} Yet to Arrive
                      </div>
                    </div>
                    <CardRadialGauge
                      pct={directorSummary.impTotal > 0 ? (directorSummary.impArrived / directorSummary.impTotal) * 100 : 0}
                      color="#6366F1"
                    />
                  </div>
                  <CardStackedMeter
                    segments={[
                      { value: directorSummary.impArrived, color: '#6366F1' },
                      { value: Math.max(0, directorSummary.impTotal - directorSummary.impArrived), color: '#C7D2FE' },
                    ]}
                  />
                  <div className="flex justify-between text-[11px] text-slate-500">
                    <span>Vessel / Air arrival tracking</span>
                    <span className="font-mono font-medium text-indigo-700 dark:text-indigo-400">{directorSummary.impArrived}/{directorSummary.impTotal} arrived</span>
                  </div>
                </button>
              )}

              {(departmentFilter === 'All' || departmentFilter === 'Import' || departmentFilter === 'Export') && (
                <button
                  type="button"
                  onClick={() => navigateTo('kpi-kra')}
                  className="text-left rounded-xl border border-teal-200 dark:border-teal-900/70 bg-gradient-to-br from-teal-50 via-white to-emerald-50/50 dark:from-teal-950/40 dark:via-slate-900 dark:to-slate-900 p-4 hover:border-teal-500 shadow-xs transition-all space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[11px] font-semibold text-teal-700 dark:text-teal-400">4. Within TAT Compliance</div>
                      <div className="mt-1 text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                        {directorSummary.totalInTat} Within TAT
                      </div>
                    </div>
                    <CardRadialGauge
                      pct={directorSummary.totalInTat + directorSummary.chaOutOfTat > 0 ? (directorSummary.totalInTat / (directorSummary.totalInTat + directorSummary.chaOutOfTat)) * 100 : 0}
                      color="#0D9488"
                    />
                  </div>
                  <CardStackedMeter
                    segments={[
                      { value: directorSummary.totalInTat, color: '#0D9488' },
                      { value: directorSummary.chaOutOfTat, color: '#FB7185' },
                    ]}
                  />
                  <div className="flex justify-between text-[11px] text-slate-500">
                    <span>
                      {departmentFilter === 'Import'
                        ? `${directorSummary.impInTat} Imp on schedule`
                        : departmentFilter === 'Export'
                          ? `${directorSummary.expInTat} Exp on schedule`
                          : `${directorSummary.impInTat} Imp · ${directorSummary.expInTat} Exp on schedule`}
                    </span>
                  </div>
                </button>
              )}

              {isFfSelected && (
                <>
                  <button
                    type="button"
                    onClick={() => navigateTo('freight-forwarding', buildFfParams({ ffTab: 'masterData', tatStatus: 'Out of TAT' }))}
                    className="text-left rounded-xl border border-rose-200 dark:border-rose-900/70 bg-gradient-to-br from-rose-50 via-white to-orange-50/50 dark:from-rose-950/40 dark:via-slate-900 dark:to-slate-900 p-4 hover:border-rose-500 shadow-xs transition-all space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-[11px] font-semibold text-rose-700 dark:text-rose-400">1. FF Out of TAT</div>
                        <div className="mt-1 text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                          {ffSummary.outOfTat} FF Out of TAT
                        </div>
                      </div>
                      <CardRadialGauge
                        pct={ffSummary.outOfTat + ffSummary.inTat > 0 ? (ffSummary.outOfTat / (ffSummary.outOfTat + ffSummary.inTat)) * 100 : 0}
                        color="#E11D48"
                      />
                    </div>
                    <CardStackedMeter
                      segments={[
                        { value: ffSummary.impOutTat, color: '#E11D48' },
                        { value: ffSummary.expOutTat, color: '#FB7185' },
                        { value: ffSummary.inTat, color: '#10B981' },
                      ]}
                    />
                    <div className="flex justify-between text-[11px] text-slate-500">
                      <span>{ffSummary.impOutTat} Imp · {ffSummary.expOutTat} Exp breached</span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => navigateTo('freight-forwarding', buildFfParams({ ffTab: 'masterData', jobStatus: 'Open' }))}
                    className="text-left rounded-xl border border-amber-200 dark:border-amber-900/70 bg-gradient-to-br from-amber-50 via-white to-yellow-50/50 dark:from-amber-950/40 dark:via-slate-900 dark:to-slate-900 p-4 hover:border-amber-500 shadow-xs transition-all space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-[11px] font-semibold text-amber-700 dark:text-amber-400">2. Open FF Shipments</div>
                        <div className="mt-1 text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                          {ffSummary.openJobs} Open FF
                        </div>
                      </div>
                      <CardRadialGauge
                        pct={ffSummary.totalJobs > 0 ? (ffSummary.openJobs / ffSummary.totalJobs) * 100 : 0}
                        color="#D97706"
                      />
                    </div>
                    <CardStackedMeter
                      segments={[
                        { value: ffSummary.openJobs, color: '#D97706' },
                        { value: Math.max(0, ffSummary.totalJobs - ffSummary.openJobs), color: '#10B981' },
                      ]}
                    />
                    <div className="flex justify-between text-[11px] text-slate-500">
                      <span>{Math.max(0, ffSummary.totalJobs - ffSummary.openJobs)} closed files</span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => navigateTo('freight-forwarding', buildFfParams({ ffTab: 'ffDashboard' }))}
                    className="text-left rounded-xl border border-indigo-200 dark:border-indigo-900/70 bg-gradient-to-br from-indigo-50 via-white to-violet-50/50 dark:from-indigo-950/40 dark:via-slate-900 dark:to-slate-900 p-4 hover:border-indigo-500 shadow-xs transition-all space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-400">3. Arrival / Sail Pending</div>
                        <div className="mt-1 text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                          {ffSummary.yetToArriveSail} Pending
                        </div>
                      </div>
                      <CardRadialGauge
                        pct={ffSummary.totalJobs > 0 ? (ffSummary.arrivedOrSailed / ffSummary.totalJobs) * 100 : 0}
                        color="#6366F1"
                      />
                    </div>
                    <CardStackedMeter
                      segments={[
                        { value: ffSummary.arrivedOrSailed, color: '#6366F1' },
                        { value: ffSummary.yetToArriveSail, color: '#C7D2FE' },
                      ]}
                    />
                    <div className="flex justify-between text-[11px] text-slate-500">
                      <span>{ffSummary.arrivedOrSailed}/{ffSummary.totalJobs} arrived / sailed</span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => navigateTo('freight-forwarding', buildFfParams({ ffTab: 'masterData', tatStatus: 'In TAT' }))}
                    className="text-left rounded-xl border border-teal-200 dark:border-teal-900/70 bg-gradient-to-br from-teal-50 via-white to-emerald-50/50 dark:from-teal-950/40 dark:via-slate-900 dark:to-slate-900 p-4 hover:border-teal-500 shadow-xs transition-all space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-[11px] font-semibold text-teal-700 dark:text-teal-400">4. FF Within TAT Compliance</div>
                        <div className="mt-1 text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                          {ffSummary.inTat} Within TAT
                        </div>
                      </div>
                      <CardRadialGauge
                        pct={ffSummary.inTat + ffSummary.outOfTat > 0 ? (ffSummary.inTat / (ffSummary.inTat + ffSummary.outOfTat)) * 100 : 0}
                        color="#0D9488"
                      />
                    </div>
                    <CardStackedMeter
                      segments={[
                        { value: ffSummary.inTat, color: '#0D9488' },
                        { value: ffSummary.outOfTat, color: '#FB7185' },
                      ]}
                    />
                    <div className="flex justify-between text-[11px] text-slate-500">
                      <span>{ffSummary.impInTat} Imp · {ffSummary.expInTat} Exp on schedule</span>
                    </div>
                  </button>
                </>
              )}
            </div>
          </section>

          {/* Active Department Operational Cards — only show cards matching selected Department filter */}
          <section
            aria-label="Active Department Overview"
            className={`grid grid-cols-1 sm:grid-cols-2 ${
              departmentFilter === 'All' ? 'lg:grid-cols-4' : isFfSelected ? 'lg:grid-cols-2' : 'lg:grid-cols-2'
            } gap-3.5`}
          >
            {(departmentFilter === 'All' || departmentFilter === 'Import') && (
              <button
                type="button"
                onClick={() => navigateTo('import-jobs', buildRegisterParams())}
                className={`text-left rounded-xl border border-blue-200 dark:border-blue-900/60 bg-gradient-to-br from-blue-50 to-indigo-50/40 dark:from-blue-950/40 dark:to-slate-900 p-4 hover:border-blue-500 transition-all ${
                  departmentFilter === 'Import' ? 'ring-2 ring-blue-500/40 border-blue-500' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-blue-700 dark:text-blue-400">Import Operations</div>
                    <div className="mt-1 text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">{directorSummary.impTotal} Jobs</div>
                    <div className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400">{directorSummary.impArrived} arrived · {directorSummary.impInTat} In TAT</div>
                  </div>
                  <CardRadialGauge
                    pct={directorSummary.impTotal > 0 ? (directorSummary.impArrived / directorSummary.impTotal) * 100 : 0}
                    color="#2563EB"
                  />
                </div>
                <div className="mt-3">
                  <CardSparkBars values={monthlyData.map((m) => m.imports)} fill="#2563EB" />
                </div>
              </button>
            )}

            {(departmentFilter === 'All' || departmentFilter === 'Export') && (
              <button
                type="button"
                onClick={() => navigateTo('export-jobs', buildRegisterParams())}
                className={`text-left rounded-xl border border-violet-200 dark:border-violet-900/60 bg-gradient-to-br from-violet-50 to-purple-50/40 dark:from-violet-950/40 dark:to-slate-900 p-4 hover:border-violet-500 transition-all ${
                  departmentFilter === 'Export' ? 'ring-2 ring-violet-500/40 border-violet-500' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-violet-700 dark:text-violet-400">Export Operations</div>
                    <div className="mt-1 text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">{directorSummary.expTotal} Jobs</div>
                    <div className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400">{directorSummary.expCompleted} completed · {directorSummary.expInTat} In TAT</div>
                  </div>
                  <CardRadialGauge
                    pct={directorSummary.expTotal > 0 ? (directorSummary.expCompleted / directorSummary.expTotal) * 100 : 0}
                    color="#7C3AED"
                  />
                </div>
                <div className="mt-3">
                  <CardSparkBars values={monthlyData.map((m) => m.exports)} fill="#7C3AED" />
                </div>
              </button>
            )}

            {(departmentFilter === 'All' || isFfSelected) && (
              <button
                type="button"
                onClick={() => navigateTo('freight-forwarding', buildFfParams({ ffTab: 'masterData' }))}
                className={`text-left rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-gradient-to-br from-emerald-50 to-teal-50/40 dark:from-emerald-950/40 dark:to-slate-900 p-4 hover:border-emerald-500 transition-all ${
                  isFfSelected ? 'ring-2 ring-emerald-500/40 border-emerald-500' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">Freight Forwarding Ops</div>
                    <div className="mt-1 text-xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">{ffSummary.totalJobs} Jobs</div>
                    <div className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400">{ffSummary.openJobs} open · {Math.max(0, ffSummary.totalJobs - ffSummary.openJobs)} closed</div>
                  </div>
                  <CardRadialGauge
                    pct={ffSummary.totalJobs > 0 ? ((ffSummary.totalJobs - ffSummary.openJobs) / ffSummary.totalJobs) * 100 : 0}
                    color="#059669"
                  />
                </div>
                <div className="mt-3 pt-2">
                  <CardStackedMeter
                    segments={[
                      { value: Math.max(0, ffSummary.totalJobs - ffSummary.openJobs), color: '#059669' },
                      { value: ffSummary.openJobs, color: '#F59E0B' },
                    ]}
                  />
                </div>
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                navigateTo(
                  'dsr',
                  buildRegisterParams({
                    sourceScope:
                      departmentFilter === 'Import'
                        ? 'Import CHA'
                        : departmentFilter === 'Export'
                          ? 'Export CHA'
                          : isFfSelected
                            ? 'Freight Forwarding'
                            : 'All',
                  })
                )
              }
              className="text-left rounded-xl border border-amber-200 dark:border-amber-900/60 bg-gradient-to-br from-amber-50 to-orange-50/40 dark:from-amber-950/40 dark:to-slate-900 p-4 hover:border-amber-500 transition-all"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold text-amber-700 dark:text-amber-400">Customer &amp; BP DSR</div>
                  <div className="mt-1 text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                    {isFfSelected ? ffSummary.openJobs : directorSummary.chaPending} Pending
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400">Open Customer &amp; Billing Party DSR</div>
                </div>
                <CardRadialGauge
                  pct={metrics.totalJobs > 0 ? (metrics.liveCount / metrics.totalJobs) * 100 : 0}
                  color="#D97706"
                />
              </div>
              <div className="mt-3 pt-2">
                <CardStackedMeter
                  segments={[
                    { value: metrics.liveCount, color: '#D97706' },
                    { value: metrics.completedCount, color: '#10B981' },
                  ]}
                />
              </div>
            </button>
          </section>

          {/* Executive Dashboard Operational KPI Cards */}
          <section
            aria-label="Executive Dashboard KPIs"
            className={`grid grid-cols-2 ${kpiCards.length === 6 ? 'sm:grid-cols-3 lg:grid-cols-6' : kpiCards.length === 5 ? 'sm:grid-cols-3 lg:grid-cols-5' : 'sm:grid-cols-4'} gap-3.5`}
          >
            {kpiCards.map((card) => (
              <button
                key={card.label}
                type="button"
                onClick={card.onClick}
                className={`relative overflow-hidden text-left border rounded-xl p-3.5 hover:shadow-md transition-all ${card.cardBg}`}
              >
                <div className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${card.accentTop}`} />
                <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 pt-0.5">{card.label}</div>
                <div className={`mt-1.5 text-xl font-bold font-mono tabular-nums ${card.tone || 'text-slate-900 dark:text-slate-100'}`}>
                  {card.value}
                </div>
                <div className="my-2">
                  {card.visualType === 'spark' ? (
                    <CardSparkBars values={card.sparkData} fill={card.sparkColor} height={18} />
                  ) : (
                    <CardStackedMeter segments={card.segments} />
                  )}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {card.sub}
                </div>
              </button>
            ))}
          </section>
        </>
      )}

      {/* Missing Source Workbooks Disclosure */}
      <div className="bg-slate-100/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-4 py-3 flex items-start gap-2.5 text-xs">
        <IconAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
        <div className="text-slate-600 dark:text-slate-300">
          <span className="font-semibold text-slate-900 dark:text-slate-100">Source Package Coverage:</span>{' '}
          41 CSVs loaded across Import KPI, Export KPI, DSR Columns, and FF Master Sheet.{' '}
          <span className="font-medium text-amber-800 dark:text-amber-300">
            E-Royal / Tally live APIs: Awaiting Configuration · Missing external CSVs: KPI_HRAdmin.xlsx (5 sheets) and KPS Transport KPI.xlsx (10 sheets).
          </span>{' '}
          <button
            type="button"
            onClick={() => navigateTo('integration-sync')}
            className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300 border border-blue-200 dark:border-blue-800 hover:bg-blue-100 transition-colors"
          >
            View full Data Audit & CSV Importer →
          </button>
        </div>
      </div>
    </div>
  );
}
