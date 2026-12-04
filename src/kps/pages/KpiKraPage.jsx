import React, { useState, useMemo, useEffect } from 'react';
import {
  Activity,
  AlertTriangle,
  Anchor,
  Award,
  BarChart3,
  BriefcaseBusiness,
  CheckCircle2,
  Clock,
  FileCheck,
  FileText,
  Filter,
  Gauge,
  Layers,
  Receipt,
  ShieldCheck,
  Ship,
  Target,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { EmptyState, Modal, PageHeader } from '../components/CommonUI.jsx';
import KpiCard from '../components/KpiCard.jsx';
import { HorizontalBarList, KpiDonutChart } from '../components/Charts.jsx';
import { KpiTrendLineChart, TargetVsActualBarChart } from '../components/KpiKraCharts.jsx';
import { exportToCsv, formatDate, isDateInRange } from '../utils/formatters.js';
import { buildPeriodOptions } from '../utils/periodFilters.js';
import { IconDownload, IconSearch } from '../components/Icons.jsx';
import {
  buildEmployeePerformanceRows,
  buildImportAutoKraRows,
  buildMonthlyKpiTrends,
  computeImportActivityBreakdown,
  computeMetricSnapshot,
  deduplicateJobsByJobNo,
  evaluateKpiOrKraList,
} from '../utils/kpiKraEngine.js';

const INTERNAL_TABS = [
  { id: 'overview', label: 'KPI Overview', shortDesc: 'Summary & Trends', icon: BarChart3 },
  { id: 'kra', label: 'KRA Performance', shortDesc: 'Auto Activity & Ops', icon: Target },
  { id: 'employees', label: 'Employee Performance', shortDesc: 'Executive Scorecard', icon: Users },
  { id: 'sla', label: 'SLA & TAT Analysis', shortDesc: 'Compliance & Delays', icon: ShieldCheck },
  { id: 'reports', label: 'Reports', shortDesc: 'Exports & Summaries', icon: Layers },
];

const STATUS_BADGE_MAP = {
  'On Target': 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
  'Near Target': 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800',
  'Needs Attention': 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
  Critical: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
  Pending: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
  Inactive: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700',
  'No Data': 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700',
  'Not Configured': 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700',
  Excellent: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
  Good: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800',
  'Needs Improvement': 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
};

function StatusPill({ status }) {
  const cls = STATUS_BADGE_MAP[status] || STATUS_BADGE_MAP['No Data'];
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap ${cls}`}>
      {status || 'No Data'}
    </span>
  );
}

function formatMetricVal(val, unit = '%') {
  if (val === null || val === undefined || Number.isNaN(Number(val))) return 'Not Available';
  const n = Number(val);
  return unit === '%' ? `${n.toFixed(1)}%` : `${n.toFixed(1)} ${unit}`;
}

export default function KpiKraPage() {
  const {
    data,
    computedImportJobs,
    computedExportJobs,
    navParams,
    clearNavParams,
    setSelectedJobModal,
    notify,
  } = useApp();

  const dateFmt = data.settings?.reports?.dateFormat || 'DD-MMM-YYYY';
  const kraWeights = data.settings?.kpiConfig?.kraWeights || { tat: 0.6, amendment: 0.2, clean: 0.2 };
  const tatConfig = data.settings?.tatConfig || { importTargetDays: 1, exportTargetDays: 1, financeTargetDays: 2 };

  const [category, setCategory] = useState(() =>
    navParams?.category === 'Export' || navParams?.tab === 'export' ? 'Export' : 'Import'
  );
  const [tab, setTab] = useState(() => {
    const req = navParams?.kpiTab;
    return INTERNAL_TABS.some((t) => t.id === req) ? req : 'overview';
  });

  // Filters
  const [yearFilter, setYearFilter] = useState('All');
  const [monthFilter, setMonthFilter] = useState('All');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [employeeFilter, setEmployeeFilter] = useState('All');
  const [jobStatusFilter, setJobStatusFilter] = useState('All');
  const [tatFilter, setTatFilter] = useState('All');
  const [search, setSearch] = useState('');

  // Employee drill-down modal
  const [empDrillRow, setEmpDrillRow] = useState(null);

  useEffect(() => {
    if (!navParams) return;
    if (navParams.tab === 'export' || navParams.category === 'Export') setCategory('Export');
    else if (navParams.tab === 'import' || navParams.category === 'Import') setCategory('Import');
    if (navParams.kpiTab && INTERNAL_TABS.some((t) => t.id === navParams.kpiTab)) setTab(navParams.kpiTab);
    clearNavParams();
  }, [navParams, clearNavParams]);

  const isImport = category === 'Import';
  const accentColor = isImport ? '#2563EB' : '#0D9488';

  // Category-isolated unique jobs from existing E-Royal / computed data
  const categoryJobs = useMemo(() => {
    const raw = isImport ? computedImportJobs : computedExportJobs;
    return deduplicateJobsByJobNo(raw || []);
  }, [isImport, computedImportJobs, computedExportJobs]);

  const periodOptions = useMemo(
    () => buildPeriodOptions(categoryJobs, (j) => j.jobRefDate || j.jobDate || j.docRecDate),
    [categoryJobs]
  );
  const yearOptions = periodOptions.years;

  const monthOptions = useMemo(
    () => periodOptions.months.filter((m) => yearFilter === 'All' || m.value.startsWith(`${yearFilter}-`)),
    [periodOptions.months, yearFilter]
  );

  const employeeOptions = useMemo(() => {
    const set = new Set();
    categoryJobs.forEach((j) => j.userName && set.add(j.userName));
    return Array.from(set).sort();
  }, [categoryJobs]);

  const jobStatusOptions = useMemo(() => {
    const set = new Set();
    categoryJobs.forEach((j) => {
      const st = j.jobStatus || j.lifecycleStatus;
      if (st) set.add(st);
    });
    return Array.from(set).sort();
  }, [categoryJobs]);

  const handleCategoryChange = (nextCat) => {
    setCategory(nextCat);
    setYearFilter('All');
    setMonthFilter('All');
    setEmployeeFilter('All');
    setJobStatusFilter('All');
    setTatFilter('All');
  };

  const clearAllFilters = () => {
    setYearFilter('All');
    setMonthFilter('All');
    setFromDate('');
    setToDate('');
    setEmployeeFilter('All');
    setJobStatusFilter('All');
    setTatFilter('All');
    setSearch('');
  };

  const hasActiveFilters =
    yearFilter !== 'All' ||
    monthFilter !== 'All' ||
    fromDate !== '' ||
    toDate !== '' ||
    employeeFilter !== 'All' ||
    jobStatusFilter !== 'All' ||
    tatFilter !== 'All' ||
    search.trim() !== '';

  // Apply operational filters
  const filteredJobs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return categoryJobs.filter((j) => {
      const refDate = j.jobRefDate || j.jobDate || j.docRecDate || '';
      if (yearFilter !== 'All' && !String(refDate).startsWith(`${yearFilter}-`)) return false;
      if (monthFilter !== 'All' && !String(refDate).startsWith(`${monthFilter}-`)) return false;
      if ((fromDate || toDate) && !isDateInRange(refDate, fromDate, toDate)) return false;
      if (employeeFilter !== 'All' && (j.userName || '(Unassigned)') !== employeeFilter) return false;
      const st = j.jobStatus || j.lifecycleStatus || '';
      if (jobStatusFilter !== 'All' && st !== jobStatusFilter) return false;
      if (tatFilter !== 'All' && j.primaryCategory !== tatFilter) return false;
      if (q) {
        const hay = `${j.jobNo || ''} ${j.customerName || ''} ${j.billingParty || ''} ${j.userName || ''} ${j.boeNo || ''} ${j.sbNo || ''} ${j.remarks || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [categoryJobs, yearFilter, monthFilter, fromDate, toDate, employeeFilter, jobStatusFilter, tatFilter, search]);

  const snapshot = useMemo(() => computeMetricSnapshot(filteredJobs, isImport), [filteredJobs, isImport]);

  // Automatic Import operational metrics (Documentation & Billing completion from E-Royal fields)
  const importOpsCounts = useMemo(() => {
    const docDone = filteredJobs.filter((j) => Boolean(j.docsToAccountsDate)).length;
    const billedDone = filteredJobs.filter((j) => Boolean(j.serviceInvoiceDate || j.serviceInvoiceNo)).length;
    const total = filteredJobs.length;
    return {
      docDone,
      docPct: total > 0 ? (docDone / total) * 100 : 0,
      billedDone,
      billedPct: total > 0 ? (billedDone / total) * 100 : 0,
    };
  }, [filteredJobs]);

  const activityBreakdown = useMemo(
    () => (isImport ? computeImportActivityBreakdown(filteredJobs) : []),
    [isImport, filteredJobs]
  );

  const importAutoKraRows = useMemo(
    () => (isImport ? buildImportAutoKraRows(filteredJobs, tatConfig) : []),
    [isImport, filteredJobs, tatConfig]
  );

  const scopedKpiDefs = useMemo(
    () => (data.opsKpis || []).filter((k) => k.category === category && k.active !== false),
    [data.opsKpis, category]
  );

  const scopedKraDefs = useMemo(
    () => (data.opsKras || []).filter((k) => k.category === category && k.active !== false),
    [data.opsKras, category]
  );

  const kpiEval = useMemo(
    () => evaluateKpiOrKraList(scopedKpiDefs, filteredJobs, isImport),
    [scopedKpiDefs, filteredJobs, isImport]
  );

  const kraEval = useMemo(
    () => evaluateKpiOrKraList(scopedKraDefs, filteredJobs, isImport),
    [scopedKraDefs, filteredJobs, isImport]
  );

  const monthlyTrends = useMemo(
    () => buildMonthlyKpiTrends(filteredJobs, scopedKpiDefs, isImport),
    [filteredJobs, scopedKpiDefs, isImport]
  );

  const employeeRows = useMemo(
    () => buildEmployeePerformanceRows(filteredJobs, scopedKpiDefs, scopedKraDefs, isImport, kraWeights),
    [filteredJobs, scopedKpiDefs, scopedKraDefs, isImport, kraWeights]
  );

  const delayedJobs = useMemo(
    () => filteredJobs.filter((j) => j.primaryCategory === 'Out of TAT').slice(0, 25),
    [filteredJobs]
  );

  const kpiDistributionSegments = useMemo(() => {
    const counts = new Map();
    kpiEval.rows.forEach((r) => counts.set(r.status, (counts.get(r.status) || 0) + 1));
    const palette = {
      'On Target': '#16A34A',
      'Near Target': '#2563EB',
      'Needs Attention': '#EA580C',
      Critical: '#DC2626',
      'No Data': '#CBD5E1',
      'Not Configured': '#64748B',
    };
    return Array.from(counts.entries()).map(([st, cnt]) => ({
      id: st,
      label: st,
      value: cnt,
      color: palette[st] || '#64748B',
    }));
  }, [kpiEval.rows]);

  // Report Exporters
  const exportReport = (reportType) => {
    if (reportType === 'monthly') {
      exportToCsv(
        `KPS_${category}_Monthly_Performance_Report.csv`,
        ['Month', 'Total Jobs', 'Completed Jobs', 'In TAT', 'Out of TAT', 'SLA Achievement %', 'KPI Achievement %'],
        monthlyTrends.map((m) => [
          m.label, m.total, m.completed, m.inTat, m.outOfTat,
          m.slaPct !== null ? `${m.slaPct}%` : 'Not Available',
          m.kpiAchievementPct !== null ? `${m.kpiAchievementPct}%` : 'Not Available',
        ])
      );
    } else if (reportType === 'employee') {
      exportToCsv(
        `KPS_${category}_Employee_Performance_Report.csv`,
        ['Employee', 'Total Jobs', 'Completed Jobs', 'Pending Jobs', 'Delayed Jobs', 'SLA %', 'Avg Ops TAT (d)', 'Overall Score %', 'Rating'],
        employeeRows.map((r) => [
          r.executive, r.jobs, r.completedJobs, r.pendingJobs, r.outOfTatJobs,
          r.primarySlaPct !== null ? `${r.primarySlaPct.toFixed(1)}%` : 'Not Available',
          r.avgTat !== null ? r.avgTat.toFixed(1) : 'Not Available',
          r.overallScorePct !== null ? `${r.overallScorePct.toFixed(1)}%` : 'Not Available',
          r.rating,
        ])
      );
    } else if (reportType === 'kra') {
      if (isImport) {
        exportToCsv(
          'KPS_Import_Auto_KRA_Performance_Report.csv',
          ['KRA / Performance Area', 'Assigned Employee', 'Total Assigned Jobs', 'Completed Jobs', 'Pending Jobs', 'Delayed Jobs', 'Target vs Actual', 'Achievement %', 'Status'],
          importAutoKraRows.map((r) => [
            r.kraArea, r.assignedEmployee, r.totalJobs, r.completedJobs, r.pendingJobs, r.delayedJobs,
            r.targetVsActual, r.achievementPct !== null ? `${r.achievementPct.toFixed(1)}%` : 'Not Configured', r.status,
          ])
        );
      } else {
        exportToCsv(
          'KPS_Export_KRA_Performance_Report.csv',
          ['KRA Name', 'Department', 'Assigned Employee', 'Weightage', 'Target', 'Actual', 'Achievement %', 'Status'],
          kraEval.rows.map((r) => [
            r.kraName, r.department, r.assignedEmployee, r.weightage, `${r.target} ${r.unit}`,
            formatMetricVal(r.actual, r.unit), r.achievementPct !== null ? `${r.achievementPct.toFixed(1)}%` : 'Not Available', r.status,
          ])
        );
      }
    } else if (reportType === 'sla') {
      exportToCsv(
        `KPS_${category}_SLA_Compliance_Report.csv`,
        ['Job No', 'Job Date', 'Executive', 'Customer', 'Primary Category', 'Ops TAT Days', 'Ops TAT Status', 'Fin TAT Days', 'Fin TAT Status'],
        filteredJobs.map((j) => [
          j.jobNo, j.jobRefDate || j.jobDate || '', j.userName || '', j.customerName || '',
          j.primaryCategory,
          isImport ? (j.importTatDays ?? '') : (j.exportTatDays ?? ''),
          isImport ? j.importTatStatus : j.exportTatStatus,
          j.financeTatDays ?? '', j.financeTatStatus,
        ])
      );
    }
    notify?.(`Exported ${category} ${reportType} report.`, 'success', 'CSV Exported');
  };

  const totalJobsPct = snapshot.total > 0 ? 100 : 0;
  const completedPct = snapshot.total > 0 ? (snapshot.completed / snapshot.total) * 100 : 0;
  const livePct = snapshot.total > 0 ? (snapshot.live / snapshot.total) * 100 : 0;
  const billedPct = snapshot.total > 0 ? (snapshot.billed / snapshot.total) * 100 : 0;
  const inTatPct = snapshot.total > 0 ? (snapshot.inTat / snapshot.total) * 100 : 0;
  const outTatPct = snapshot.total > 0 ? (snapshot.outOfTat / snapshot.total) * 100 : 0;
  const pendingPct = snapshot.total > 0 ? (snapshot.pending / snapshot.total) * 100 : 0;

  return (
    <div className="space-y-5">
      <PageHeader
        title="KPI & KRA Management"
        subtitle={`${category} Automatic Performance Monitoring · ${snapshot.total} unique ${category} jobs from E-Royal data`}
      />

      {/* Filter Panel immediately below Page Heading and above KPI Cards */}
      <section
        id="kpi-kra-filter-panel"
        aria-label="KPI and KRA Filters"
        className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center gap-2 text-xs font-bold text-[#0B1B3B] dark:text-slate-100">
              <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200/80 dark:border-blue-800">
                <Filter className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
              <span>KPI &amp; KRA Filters</span>
            </div>

            <div className="flex items-center gap-2">
              <label
                htmlFor="kpi-kra-category-select"
                className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 whitespace-nowrap"
              >
                KPI &amp; KRA Category
              </label>
              <select
                id="kpi-kra-category-select"
                aria-label="KPI & KRA Category"
                value={category}
                onChange={(e) => handleCategoryChange(e.target.value)}
                className="min-w-[140px] px-3 py-1.5 text-xs font-bold rounded-lg border border-blue-500 bg-blue-50/80 text-[#0B1B3B] dark:bg-blue-950/40 dark:text-blue-200 dark:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              >
                <option value="Import">Import</option>
                <option value="Export">Export</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] font-mono text-slate-500">
              {filteredJobs.length} of {categoryJobs.length} {category} jobs
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <X className="w-3 h-3" aria-hidden="true" />
                <span>Clear All Filters</span>
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
          <div className="lg:col-span-2 relative">
            <IconSearch className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Search ${category} Job No, Customer, Executive, ${isImport ? 'BOE' : 'SB'}...`}
              className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
          </div>
          <select aria-label="Filter by Year" value={yearFilter} onChange={(e) => { setYearFilter(e.target.value); setMonthFilter('All'); }} className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
            <option value="All">Year: All Years</option>
            {yearOptions.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
          <select aria-label="Filter by Month" value={monthFilter} onChange={(e) => setMonthFilter(e.target.value)} className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
            <option value="All">Month: All Months</option>
            {monthOptions.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
          </select>
          <select aria-label="Filter by Employee" value={employeeFilter} onChange={(e) => setEmployeeFilter(e.target.value)} className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
            <option value="All">Employee: All ({employeeOptions.length})</option>
            {employeeOptions.map((emp) => <option key={emp} value={emp}>{emp}</option>)}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-slate-500 shrink-0">From</span>
            <input type="date" aria-label="From Date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono" />
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-slate-500 shrink-0">To</span>
            <input type="date" aria-label="To Date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono" />
          </div>
          <select aria-label="Filter by Job Status" value={jobStatusFilter} onChange={(e) => setJobStatusFilter(e.target.value)} className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
            <option value="All">Job Status: All</option>
            {jobStatusOptions.map((st) => <option key={st} value={st}>{st}</option>)}
          </select>
          <select aria-label="Filter by TAT Status" value={tatFilter} onChange={(e) => setTatFilter(e.target.value)} className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
            <option value="All">TAT Status: All</option>
            <option value="In TAT">In TAT</option>
            <option value="Out of TAT">Out of TAT</option>
            <option value="Completed">Completed</option>
            <option value="Pending / Check Dates">Pending / Check Dates</option>
          </select>
        </div>
      </section>

      {/* Dashboard KPI Cards */}
      <section aria-label={`${category} KPI Summary Cards`} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3.5">
        <KpiCard
          title={`Total ${category} Jobs`}
          value={snapshot.total}
          subtitle={`Unique valid ${category} Job Numbers`}
          icon={BriefcaseBusiness}
          theme="navy"
          pct={totalJobsPct}
          footerNote={isImport ? `Target Ops TAT ≤ ${tatConfig.importTargetDays}d` : `Target Ops TAT ≤ ${tatConfig.exportTargetDays}d`}
        />
        <KpiCard
          title="Completed Jobs"
          value={snapshot.completed}
          subtitle={isImport ? 'Ops & billing completed' : 'Billing & dispatch completed'}
          icon={FileCheck}
          theme="purple"
          pct={completedPct}
          showRadial
          footerNote={`${completedPct.toFixed(1)}% completion`}
        />
        <KpiCard
          title="Live Jobs"
          value={snapshot.live}
          subtitle={isImport ? 'Vessel / flight yet to arrive' : 'Active jobs not yet invoiced'}
          icon={Ship}
          theme="orange"
          pct={livePct}
          footerNote={`${livePct.toFixed(1)}% of total`}
        />
        {!isImport && (
          <KpiCard
            title="Jobs Billed"
            value={snapshot.billed}
            subtitle="Service invoice completed"
            icon={Receipt}
            theme="teal"
            pct={billedPct}
            showRadial
            footerNote={`${Math.max(0, snapshot.billed - snapshot.completed)} dispatch pending`}
          />
        )}
        <KpiCard
          title="In TAT"
          value={snapshot.inTat}
          subtitle="Active jobs within SLA"
          icon={ShieldCheck}
          theme="green"
          pct={inTatPct}
          footerNote="Evaluated active jobs"
        />
        <KpiCard
          title="Out of TAT"
          value={snapshot.outOfTat}
          subtitle="SLA breached — action needed"
          icon={AlertTriangle}
          theme="red"
          pct={outTatPct}
          footerNote="Active SLA exceptions"
        />
        <KpiCard
          title="Pending Jobs"
          value={snapshot.pending}
          subtitle="Pending / Check Dates"
          icon={Clock}
          theme="orange"
          pct={pendingPct}
          footerNote="Missing milestone dates"
        />
        {isImport && (
          <>
            <KpiCard
              title="Documentation Completion"
              value={importOpsCounts.docDone}
              subtitle="Docs handed over to Accounts"
              icon={FileText}
              theme="teal"
              pct={importOpsCounts.docPct}
              showRadial
              footerNote={`${importOpsCounts.docPct.toFixed(1)}% of ${snapshot.total} jobs`}
            />
            <KpiCard
              title="Billing Completion"
              value={importOpsCounts.billedDone}
              subtitle="Service invoice issued"
              icon={Receipt}
              theme="purple"
              pct={importOpsCounts.billedPct}
              showRadial
              footerNote={`${importOpsCounts.billedPct.toFixed(1)}% invoiced`}
            />
          </>
        )}
        <KpiCard
          title="SLA Achievement %"
          value={snapshot.primarySlaPct !== null ? `${snapshot.primarySlaPct.toFixed(1)}%` : 'Not Available'}
          subtitle={`${snapshot.inTat} In TAT vs ${snapshot.outOfTat} Out of TAT`}
          icon={Anchor}
          theme="teal"
          pct={snapshot.primarySlaPct ?? 0}
          showRadial={snapshot.primarySlaPct !== null}
          footerNote={snapshot.primarySlaPct !== null ? 'Evaluated active SLA rate' : 'No evaluated active TAT jobs'}
        />
        <KpiCard
          title="Overall KPI Achievement %"
          value={kpiEval.overallAchievementPct !== null ? `${kpiEval.overallAchievementPct.toFixed(1)}%` : 'Not Configured'}
          subtitle={`Auto-calculated across ${kpiEval.rows.length} indicators`}
          icon={Gauge}
          theme="navy"
          pct={kpiEval.overallAchievementPct ?? 0}
          showRadial={kpiEval.overallAchievementPct !== null}
          footerNote="Derived from E-Royal records"
        />
      </section>

      {/* Card-Style Internal Tabs */}
      <nav aria-label="KPI and KRA Sections" className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-2 shadow-xs">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
          {INTERNAL_TABS.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                aria-current={active ? 'page' : undefined}
                className={`flex items-center gap-2.5 text-left px-3 py-2.5 rounded-xl border transition-all ${
                  active
                    ? 'bg-[#0B1B3B] text-white border-[#0B1B3B] shadow-sm dark:bg-blue-700 dark:border-blue-600'
                    : 'bg-slate-50/70 dark:bg-slate-950/60 text-slate-700 dark:text-slate-300 border-slate-200/80 dark:border-slate-800 hover:bg-white dark:hover:bg-slate-900 hover:border-blue-300'
                }`}
              >
                <span className={`inline-flex items-center justify-center w-8 h-8 rounded-lg shrink-0 ${active ? 'bg-white/15 text-white' : 'bg-white dark:bg-slate-900 text-[#0B1B3B] dark:text-blue-400 border border-slate-200 dark:border-slate-800'}`}>
                  <Icon className="w-4 h-4" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-semibold truncate">{t.label}</span>
                  <span className={`block text-[10px] truncate ${active ? 'text-blue-100/90' : 'text-slate-500'}`}>{t.shortDesc}</span>
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* TAB 1: KPI OVERVIEW */}
      {tab === 'overview' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
              <div className="mb-3">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Monthly KPI Achievement Trend ({category})</h3>
                <p className="text-xs text-slate-500">Auto-computed KPI achievement % across monthly E-Royal cohorts</p>
              </div>
              <KpiTrendLineChart
                data={monthlyTrends}
                valueKey="kpiAchievementPct"
                color={accentColor}
                label={`${category} Weighted KPI Achievement %`}
                unit="%"
              />
            </div>

            <div className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
              <div className="mb-3">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">KPI Achievement Distribution</h3>
                <p className="text-xs text-slate-500">Operational status distribution across {category} KPIs</p>
              </div>
              <KpiDonutChart
                centerLabel="KPIs"
                totalValue={kpiEval.rows.length}
                ariaLabel={`${category} KPI Achievement Distribution`}
                segments={kpiDistributionSegments}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
              <div className="mb-3">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Target vs Actual Performance</h3>
                <p className="text-xs text-slate-500">Approved thresholds vs live {category} operational actuals</p>
              </div>
              <TargetVsActualBarChart rows={kpiEval.rows} accentColor={accentColor} />
            </div>

            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
              <div className="mb-3">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Job Completion Analysis ({category})</h3>
                <p className="text-xs text-slate-500">Completed jobs per month matching active filters</p>
              </div>
              <KpiTrendLineChart
                data={monthlyTrends}
                valueKey="completed"
                color="#16A34A"
                label={`${category} Completed Jobs`}
                unit=""
                area
              />
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">{category} Automatic KPI Scorecard</h2>
              <p className="text-xs text-slate-500">Calculated automatically from live E-Royal {category} records</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs min-w-[820px]">
                <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="px-3.5 py-2.5 font-semibold">KPI Name</th>
                    <th className="px-3 py-2.5 font-semibold">Department</th>
                    <th className="px-3 py-2.5 font-semibold">Measurement</th>
                    <th className="px-3 py-2.5 font-semibold text-right">Target</th>
                    <th className="px-3 py-2.5 font-semibold text-right">Actual</th>
                    <th className="px-3 py-2.5 font-semibold text-right">Achievement %</th>
                    <th className="px-3 py-2.5 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {kpiEval.rows.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-3.5 py-2.5">
                        <div className="font-semibold text-slate-900 dark:text-slate-100">{r.name}</div>
                        <div className="text-[10.5px] text-slate-500">{r.description}</div>
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">{r.department || '—'}</td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-slate-500">{r.measurementType}</td>
                      <td className="px-3 py-2.5 text-right font-mono">{r.target} {r.unit}</td>
                      <td className="px-3 py-2.5 text-right font-mono font-semibold">{formatMetricVal(r.actual, r.unit)}</td>
                      <td className="px-3 py-2.5 text-right font-mono font-bold text-blue-700 dark:text-blue-400">
                        {r.achievementPct !== null ? `${r.achievementPct.toFixed(1)}%` : '—'}
                      </td>
                      <td className="px-3 py-2.5"><StatusPill status={r.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: KRA PERFORMANCE (AUTOMATIC) */}
      {tab === 'kra' && (
        <div className="space-y-5">
          {isImport ? (
            <>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
                  <div className="mb-3">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Performance Breakdown by Operational Activity</h3>
                    <p className="text-xs text-slate-500">Milestone completion counts from live E-Royal Import data</p>
                  </div>
                  <HorizontalBarList
                    items={activityBreakdown.map((a) => ({
                      label: a.label,
                      value: a.count,
                      displayValue: `${a.count} (${a.pct !== null ? `${a.pct.toFixed(1)}%` : '—'})`,
                      sublabel: `${a.pending} remaining of ${snapshot.total} unique jobs`,
                      color: accentColor,
                    }))}
                  />
                </div>

                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
                  <div className="mb-3">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Completed vs Pending &amp; Delayed Jobs</h3>
                    <p className="text-xs text-slate-500">Operational status distribution across filtered Import jobs</p>
                  </div>
                  <KpiDonutChart
                    centerLabel="Import Jobs"
                    totalValue={snapshot.total}
                    ariaLabel="Completed vs Pending and Delayed Import Jobs"
                    segments={[
                      { id: 'completed', label: 'Completed Jobs', value: snapshot.completed, color: '#7C3AED' },
                      { id: 'inTat', label: 'In TAT (Active)', value: snapshot.inTat, color: '#16A34A' },
                      { id: 'outOfTat', label: 'Delayed (Out of TAT)', value: snapshot.outOfTat, color: '#DC2626' },
                      { id: 'pending', label: 'Pending / Check Dates', value: snapshot.pending, color: '#EA580C' },
                    ]}
                  />
                </div>
              </div>

              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Automatic Import KRA Performance View</h2>
                  <p className="text-xs text-slate-500">Generated directly from E-Royal operational milestones and employee assignments</p>
                </div>
                {importAutoKraRows.length === 0 ? (
                  <EmptyState title="No KRA performance records" description="Adjust filters to view employee operational performance." />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs min-w-[980px]">
                      <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800">
                        <tr>
                          <th className="px-3.5 py-2.5 font-semibold">KRA / Performance Area</th>
                          <th className="px-3 py-2.5 font-semibold">Assigned Employee</th>
                          <th className="px-3 py-2.5 font-semibold text-right">Total Assigned Jobs</th>
                          <th className="px-3 py-2.5 font-semibold text-right">Completed</th>
                          <th className="px-3 py-2.5 font-semibold text-right">Pending</th>
                          <th className="px-3 py-2.5 font-semibold text-right">Delayed</th>
                          <th className="px-3 py-2.5 font-semibold">Target vs Actual</th>
                          <th className="px-3 py-2.5 font-semibold text-right">Achievement %</th>
                          <th className="px-3 py-2.5 font-semibold">Performance Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {importAutoKraRows.map((r) => (
                          <tr key={r.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                            <td className="px-3.5 py-2.5 font-semibold text-slate-900 dark:text-slate-100">{r.kraArea}</td>
                            <td className="px-3 py-2.5 font-medium text-blue-700 dark:text-blue-400 whitespace-nowrap">{r.assignedEmployee}</td>
                            <td className="px-3 py-2.5 text-right font-mono font-semibold">{r.totalJobs}</td>
                            <td className="px-3 py-2.5 text-right font-mono text-emerald-700 dark:text-emerald-400">{r.completedJobs}</td>
                            <td className="px-3 py-2.5 text-right font-mono text-amber-700 dark:text-amber-400">{r.pendingJobs}</td>
                            <td className="px-3 py-2.5 text-right font-mono text-rose-600">{r.delayedJobs}</td>
                            <td className="px-3 py-2.5 font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">{r.targetVsActual}</td>
                            <td className="px-3 py-2.5 text-right font-mono font-bold">
                              {r.achievementPct !== null ? `${r.achievementPct.toFixed(1)}%` : 'Not Configured'}
                            </td>
                            <td className="px-3 py-2.5"><StatusPill status={r.status} /></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40">
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Export KRA Performance</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs min-w-[820px]">
                  <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="px-3.5 py-2.5 font-semibold">KRA Name</th>
                      <th className="px-3 py-2.5 font-semibold">Department</th>
                      <th className="px-3 py-2.5 font-semibold text-right">Target</th>
                      <th className="px-3 py-2.5 font-semibold text-right">Actual</th>
                      <th className="px-3 py-2.5 font-semibold text-right">Achievement %</th>
                      <th className="px-3 py-2.5 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {kraEval.rows.map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="px-3.5 py-2.5 font-semibold">{r.kraName}</td>
                        <td className="px-3 py-2.5">{r.department}</td>
                        <td className="px-3 py-2.5 text-right font-mono">{r.target} {r.unit}</td>
                        <td className="px-3 py-2.5 text-right font-mono">{formatMetricVal(r.actual, r.unit)}</td>
                        <td className="px-3 py-2.5 text-right font-mono font-bold">{r.achievementPct !== null ? `${r.achievementPct.toFixed(1)}%` : '—'}</td>
                        <td className="px-3 py-2.5"><StatusPill status={r.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: EMPLOYEE PERFORMANCE */}
      {tab === 'employees' && (
        <div className="space-y-5">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
            <div className="mb-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Employee Performance Comparison ({category})</h3>
              <p className="text-xs text-slate-500">Click any executive bar to inspect job allocation &amp; TAT compliance</p>
            </div>
            <HorizontalBarList
              items={employeeRows.map((r) => ({
                id: r.executive,
                label: r.executive,
                value: r.overallScorePct !== null ? Math.round(r.overallScorePct) : 0,
                displayValue: r.overallScorePct !== null ? `${r.overallScorePct.toFixed(1)}%` : '—',
                sublabel: `${r.jobs} jobs · SLA ${r.primarySlaPct !== null ? `${r.primarySlaPct.toFixed(1)}%` : '—'} · ${r.completedJobs} completed`,
                color: accentColor,
              }))}
              onSelectItem={(item) => {
                const found = employeeRows.find((r) => r.executive === item.id);
                if (found) setEmpDrillRow(found);
              }}
            />
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">{category} Employee Job Allocation &amp; TAT Compliance</h2>
            </div>
            {employeeRows.length === 0 ? (
              <EmptyState title="No employee records match" description="Adjust filters to inspect executive performance." />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs min-w-[920px]">
                  <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="px-3.5 py-2.5 font-semibold">Employee Name</th>
                      <th className="px-3 py-2.5 font-semibold text-right">Total Jobs</th>
                      <th className="px-3 py-2.5 font-semibold text-right">Completed</th>
                      <th className="px-3 py-2.5 font-semibold text-right">Pending</th>
                      <th className="px-3 py-2.5 font-semibold text-right">Delayed</th>
                      <th className="px-3 py-2.5 font-semibold text-right">SLA Compliance %</th>
                      <th className="px-3 py-2.5 font-semibold text-right">Avg Ops TAT</th>
                      <th className="px-3 py-2.5 font-semibold text-right">Overall Score</th>
                      <th className="px-3 py-2.5 font-semibold">Rating</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {employeeRows.map((r) => (
                      <tr key={r.executive} onClick={() => setEmpDrillRow(r)} className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="px-3.5 py-2.5 font-semibold text-blue-700 dark:text-blue-400">{r.executive}</td>
                        <td className="px-3 py-2.5 text-right font-mono font-semibold">{r.jobs}</td>
                        <td className="px-3 py-2.5 text-right font-mono text-emerald-700 dark:text-emerald-400">{r.completedJobs}</td>
                        <td className="px-3 py-2.5 text-right font-mono text-amber-700 dark:text-amber-400">{r.pendingJobs}</td>
                        <td className="px-3 py-2.5 text-right font-mono text-rose-600">{r.outOfTatJobs}</td>
                        <td className="px-3 py-2.5 text-right font-mono">{r.primarySlaPct !== null ? `${r.primarySlaPct.toFixed(1)}%` : '—'}</td>
                        <td className="px-3 py-2.5 text-right font-mono">{r.avgTat !== null ? `${r.avgTat.toFixed(1)}d` : '—'}</td>
                        <td className="px-3 py-2.5 text-right font-mono font-bold">{r.overallScorePct !== null ? `${r.overallScorePct.toFixed(1)}%` : '—'}</td>
                        <td className="px-3 py-2.5"><StatusPill status={r.rating} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: SLA & TAT ANALYSIS */}
      {tab === 'sla' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
              <div className="mb-3">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">In TAT vs Out of TAT ({category})</h3>
                <p className="text-xs text-slate-500">Approved {category} SLA compliance breakdown</p>
              </div>
              <KpiDonutChart
                centerLabel="Evaluated"
                totalValue={snapshot.inTat + snapshot.outOfTat}
                ariaLabel={`${category} In TAT vs Out of TAT`}
                segments={[
                  { id: 'inTat', label: 'In TAT', value: snapshot.inTat, color: '#16A34A' },
                  { id: 'outOfTat', label: 'Out of TAT', value: snapshot.outOfTat, color: '#DC2626' },
                  { id: 'pending', label: 'Pending / Check Dates', value: snapshot.pending, color: '#EA580C' },
                ]}
              />
            </div>

            <div className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Monthly SLA Trends &amp; Average TAT</h3>
                <p className="text-xs text-slate-500">Computed from valid {category} milestone timestamps only</p>
              </div>
              <div className="grid grid-cols-3 gap-3 text-xs">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
                  <div className="text-slate-500">Avg Ops TAT</div>
                  <div className="mt-1 text-xl font-bold font-mono">{snapshot.avgOpsTat !== null ? `${snapshot.avgOpsTat.toFixed(1)}d` : 'Not Available'}</div>
                  <div className="text-[10.5px] text-slate-400">Target ≤ {isImport ? tatConfig.importTargetDays : tatConfig.exportTargetDays}d</div>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
                  <div className="text-slate-500">Avg Finance TAT</div>
                  <div className="mt-1 text-xl font-bold font-mono">{snapshot.avgFinTat !== null ? `${snapshot.avgFinTat.toFixed(1)}d` : 'Not Available'}</div>
                  <div className="text-[10.5px] text-slate-400">Target ≤ {tatConfig.financeTargetDays}d</div>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
                  <div className="text-slate-500">Avg Overall TAT</div>
                  <div className="mt-1 text-xl font-bold font-mono">{snapshot.avgOvrTat !== null ? `${snapshot.avgOvrTat.toFixed(1)}d` : 'Not Available'}</div>
                  <div className="text-[10.5px] text-slate-400">End-to-end valid jobs</div>
                </div>
              </div>
              <KpiTrendLineChart
                data={monthlyTrends}
                valueKey="slaPct"
                color="#16A34A"
                label={`${category} Monthly SLA Compliance %`}
                unit="%"
              />
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-rose-50/40 dark:bg-rose-950/20">
              <h2 className="text-sm font-bold text-rose-900 dark:text-rose-200">Delayed Job Analysis (Out of TAT)</h2>
              <p className="text-xs text-rose-700/80 dark:text-rose-300/80">Showing top {delayedJobs.length} of {snapshot.outOfTat} breached {category} jobs — click any row to inspect</p>
            </div>
            {delayedJobs.length === 0 ? (
              <EmptyState title="No Out-of-TAT jobs" description={`All evaluated ${category} jobs in the current filter are within SLA.`} />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs min-w-[780px]">
                  <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="px-3.5 py-2.5 font-semibold">Job No</th>
                      <th className="px-3 py-2.5 font-semibold">Date</th>
                      <th className="px-3 py-2.5 font-semibold">Executive</th>
                      <th className="px-3 py-2.5 font-semibold">Customer</th>
                      <th className="px-3 py-2.5 font-semibold text-right">Ops TAT</th>
                      <th className="px-3 py-2.5 font-semibold text-right">Fin TAT</th>
                      <th className="px-3 py-2.5 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {delayedJobs.map((j) => (
                      <tr key={j.id || j.jobNo} onClick={() => setSelectedJobModal?.(j)} className="cursor-pointer hover:bg-rose-50/40 dark:hover:bg-rose-950/20">
                        <td className="px-3.5 py-2 font-mono font-semibold text-blue-700 dark:text-blue-400">{j.jobNo}</td>
                        <td className="px-3 py-2 font-mono">{formatDate(j.jobRefDate || j.jobDate, dateFmt)}</td>
                        <td className="px-3 py-2">{j.userName || '—'}</td>
                        <td className="px-3 py-2 max-w-[200px] truncate">{j.customerName}</td>
                        <td className="px-3 py-2 text-right font-mono">{(isImport ? j.importTatDays : j.exportTatDays) ?? '—'}d</td>
                        <td className="px-3 py-2 text-right font-mono">{j.financeTatDays ?? '—'}d</td>
                        <td className="px-3 py-2"><StatusPill status="Critical" /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: REPORTS */}
      {tab === 'reports' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {[
            { id: 'monthly', title: 'Monthly Performance Summary', desc: `${monthlyTrends.length} monthly cohorts with job counts, completion, SLA %, and KPI %.`, icon: Activity },
            { id: 'employee', title: 'Employee-wise Performance Report', desc: `${employeeRows.length} executives with allocation, SLA %, and overall scores.`, icon: Users },
            { id: 'kra', title: 'KRA Performance Report', desc: `${isImport ? importAutoKraRows.length : kraEval.rows.length} automatic operational KRA rows.`, icon: Award },
            { id: 'sla', title: 'SLA Compliance Report', desc: `${filteredJobs.length} unique ${category} jobs with Ops & Finance TAT details.`, icon: ShieldCheck },
          ].map((rep) => {
            const Icon = rep.icon;
            return (
              <div key={rep.id} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs flex flex-col justify-between gap-4">
                <div className="flex items-start gap-3">
                  <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300 shrink-0">
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">{rep.title}</h3>
                    <p className="text-xs text-slate-500 mt-1">{rep.desc}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => exportReport(rep.id)}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                >
                  <IconDownload className="w-3.5 h-3.5" />
                  <span>Download {category} CSV</span>
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Employee Drill-down Modal */}
      <Modal
        open={Boolean(empDrillRow)}
        onClose={() => setEmpDrillRow(null)}
        title={empDrillRow ? `${empDrillRow.executive} · ${category} Performance` : ''}
        subtitle="Executive-level operational metrics & SLA breakdown"
        maxWidth="max-w-lg"
      >
        {empDrillRow && (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
                <div className="text-slate-500">Total {category} Jobs</div>
                <div className="text-xl font-bold font-mono">{empDrillRow.jobs}</div>
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
                <div className="text-slate-500">Overall Score</div>
                <div className="text-xl font-bold font-mono text-blue-700">{empDrillRow.overallScorePct !== null ? `${empDrillRow.overallScorePct.toFixed(1)}%` : '—'}</div>
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
                <div className="text-slate-500">In TAT / Completed</div>
                <div className="text-base font-bold font-mono text-emerald-700">{empDrillRow.inTatJobs} / {empDrillRow.completedJobs}</div>
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
                <div className="text-slate-500">Out of TAT / Amendments</div>
                <div className="text-base font-bold font-mono text-rose-600">{empDrillRow.outOfTatJobs} / {empDrillRow.amendments}</div>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => { setEmployeeFilter(empDrillRow.executive); setEmpDrillRow(null); }}
                className="px-3.5 py-1.5 rounded-lg bg-[#0B1B3B] text-white font-semibold"
              >
                Filter Dashboard to {empDrillRow.executive}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
