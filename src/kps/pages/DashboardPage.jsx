import React, { useState, useMemo } from 'react';
import { useApp } from '../context/AppContext.jsx';
import { PageHeader, EmptyState } from '../components/CommonUI.jsx';
import {
  ImportExportComparisonChart,
  MonthlyJobTrendsChart,
  StatusDistributionDonut,
  HorizontalBarList,
} from '../components/Charts.jsx';
import { isDateInRange, formatINR } from '../utils/formatters.js';
import { IconSync, IconDsr, IconAlert } from '../components/Icons.jsx';

const DATE_PRESETS = [
  { id: 'all', label: 'All Period' },
  { id: '2026-11', label: 'Nov 2026' },
  { id: '2026-10', label: 'Oct 2026' },
  { id: '2026-09', label: 'Sep 2026' },
  { id: '2026-08', label: 'Aug 2026' },
  { id: 'custom', label: 'Custom Range' },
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

export default function DashboardPage() {
  const { data, allJobs, ffFinancials, navigateTo } = useApp();

  const [datePreset, setDatePreset] = useState('all');
  const [customFrom, setCustomFrom] = useState('2026-07-01');
  const [customTo, setCustomTo] = useState('2026-11-30');
  const [jobTypeFilter, setJobTypeFilter] = useState('All');
  const [customerFilter, setCustomerFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');

  const activeRange = useMemo(() => {
    if (datePreset === 'all') return { from: '', to: '' };
    if (datePreset === 'custom') return { from: customFrom, to: customTo };
    return getMonthRange(datePreset);
  }, [datePreset, customFrom, customTo]);

  const customerOptions = useMemo(() => {
    const names = new Set();
    allJobs.forEach((j) => {
      if (j.customerName) names.add(j.customerName);
    });
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [allJobs]);

  const filteredJobs = useMemo(() => {
    return allJobs.filter((j) => {
      const refDate = j.jobRefDate || j.jobDate || j.docRecDate || '';
      if ((activeRange.from || activeRange.to) && !isDateInRange(refDate, activeRange.from, activeRange.to)) {
        return false;
      }
      if (jobTypeFilter !== 'All' && j.jobType !== jobTypeFilter) return false;
      if (customerFilter !== 'All' && j.customerName !== customerFilter) return false;
      if (statusFilter !== 'All' && j.jobStatus !== statusFilter) return false;
      return true;
    });
  }, [allJobs, activeRange, jobTypeFilter, customerFilter, statusFilter]);

  const metrics = useMemo(() => {
    const imp = filteredJobs.filter((j) => j.jobType === 'Import');
    const exp = filteredJobs.filter((j) => j.jobType === 'Export');
    const live = filteredJobs.filter((j) => j.dsrGroup === 'Live');
    const completed = filteredJobs.filter((j) => j.jobStatus === 'Completed');
    const delayed = filteredJobs.filter((j) => j.jobStatus === 'Delayed');
    const pending = filteredJobs.filter((j) => j.jobStatus !== 'Completed');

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

  // Freight Forwarding P&L summary (kept strictly separate from CHA operational metrics)
  const ffSummary = useMemo(() => {
    const rows = ffFinancials.pnlRows || [];
    const totalJobs = rows.length;
    const openJobs = rows.filter((r) => r.jobStatus === 'Open').length;
    const sellNet = rows.reduce((s, r) => s + r.saleNet, 0);
    const purNet = rows.reduce((s, r) => s + r.purNet, 0);
    const grossProfit = sellNet - purNet;
    const gpPct = sellNet > 0 ? (grossProfit / sellNet) * 100 : null;
    const officeOverheads = (data.officeOverheads || []).reduce(
      (sum, oh) => sum + Object.values(oh.monthly || {}).reduce((ms, v) => ms + (Number(v) || 0), 0),
      0
    );
    const netProfit = grossProfit - officeOverheads;
    return { totalJobs, openJobs, sellNet, purNet, grossProfit, gpPct, officeOverheads, netProfit };
  }, [ffFinancials.pnlRows, data.officeOverheads]);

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
    return JOB_STATUSES.map((st) => ({
      status: st,
      count: filteredJobs.filter((j) => j.jobStatus === st).length,
    }));
  }, [filteredJobs]);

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
        return {
          id: e.name,
          label: e.name,
          value: pct,
          displayValue: e.evaluated ? `${pct}%` : '—',
          secondary: `${e.total} jobs · ${e.within}/${e.evaluated} in TAT`,
          color: pct >= 75 ? '#16A34A' : pct >= 40 ? '#1D4ED8' : '#D97706',
        };
      })
      .sort((a, b) => b.value - a.value);
  }, [filteredJobs]);

  const customerVolume = useMemo(() => {
    const map = {};
    filteredJobs.forEach((j) => {
      const cname = j.customerName || '(Blank)';
      if (!map[cname]) map[cname] = { name: cname, count: 0, inv: 0 };
      map[cname].count += 1;
      map[cname].inv += j.invoiceAmount || 0;
    });
    return Object.values(map)
      .map((c) => ({
        id: c.name,
        label: c.name,
        value: c.count,
        displayValue: `${c.count} jobs`,
        secondary: c.inv > 0 ? `Invoiced: ${formatINR(c.inv)}` : 'No invoice amt',
      }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 7);
  }, [filteredJobs]);

  const resetFilters = () => {
    setDatePreset('all');
    setJobTypeFilter('All');
    setCustomerFilter('All');
    setStatusFilter('All');
  };

  const hasFilters =
    datePreset !== 'all' || jobTypeFilter !== 'All' || customerFilter !== 'All' || statusFilter !== 'All';

  const kpiCards = [
    {
      label: 'Total Import Jobs',
      value: metrics.totalImport,
      sub: `Invoiced: ${formatINR(metrics.impInvoiceTotal)}`,
      onClick: () => navigateTo('import-jobs'),
    },
    {
      label: 'Total Export Jobs',
      value: metrics.totalExport,
      sub: `Invoiced: ${formatINR(metrics.expInvoiceTotal)}`,
      onClick: () => navigateTo('export-jobs'),
    },
    {
      label: 'Live / Open Jobs',
      value: metrics.liveCount,
      sub: `${metrics.completedCount} completed · ${metrics.delayedCount} delayed`,
      tone: 'text-amber-700 dark:text-amber-400',
      onClick: () => navigateTo('dsr'),
    },
    {
      label: 'Completed Jobs',
      value: metrics.completedCount,
      sub: `${metrics.totalJobs ? ((metrics.completedCount / metrics.totalJobs) * 100).toFixed(1) : 0}% of ${metrics.totalJobs} filtered jobs`,
      tone: 'text-emerald-700 dark:text-emerald-400',
      onClick: () => navigateTo(jobTypeFilter === 'Export' ? 'export-jobs' : 'import-jobs', { jobStatus: 'Completed' }),
    },
    {
      label: 'Avg Import TAT (BOE → A/c)',
      value: metrics.avgImpTat !== null ? `${metrics.avgImpTat.toFixed(1)} d` : 'N/A',
      sub: `Target ≤ ${data.settings.tatConfig.importTargetDays}d · ${metrics.impWithinPct !== null ? `${metrics.impWithinPct.toFixed(1)}% within TAT` : 'No TAT data'}`,
      tone:
        metrics.avgImpTat !== null && metrics.avgImpTat > data.settings.tatConfig.importTargetDays
          ? 'text-rose-600 dark:text-rose-400'
          : 'text-slate-900 dark:text-slate-100',
      onClick: () => navigateTo('kpi-kra', { tab: 'import' }),
    },
    {
      label: 'Avg Export TAT (Doc Rec → A/c)',
      value: metrics.avgExpTat !== null ? `${metrics.avgExpTat.toFixed(1)} d` : 'N/A',
      sub: `Target ≤ ${data.settings.tatConfig.exportTargetDays}d · ${metrics.expWithinPct !== null ? `${metrics.expWithinPct.toFixed(1)}% within TAT` : 'No TAT data'}`,
      tone:
        metrics.avgExpTat !== null && metrics.avgExpTat > data.settings.tatConfig.exportTargetDays
          ? 'text-rose-600 dark:text-rose-400'
          : 'text-slate-900 dark:text-slate-100',
      onClick: () => navigateTo('kpi-kra', { tab: 'export' }),
    },
    {
      label: 'Avg Finance TAT',
      value: metrics.avgFinTat !== null ? `${metrics.avgFinTat.toFixed(1)} d` : 'N/A',
      sub: `Import ≤ ${data.settings.tatConfig.importFinanceTargetDays}d · Export ≤ ${data.settings.tatConfig.exportFinanceTargetDays}d`,
      onClick: () => navigateTo('kpi-kra'),
    },
    {
      label: 'Delayed TAT Jobs',
      value: metrics.delayedCount,
      sub: `${metrics.pendingCount} total pending completion`,
      tone: metrics.delayedCount > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-400',
      onClick: () => navigateTo(jobTypeFilter === 'Export' ? 'export-jobs' : 'import-jobs', { jobStatus: 'Delayed' }),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Management Dashboard"
        description={`Live analytics from uploaded KPS Excel CSVs · ${data.importJobs.length} Import · ${data.exportJobs.length} Export · ${data.ffJobs.length} FF jobs`}
        actions={
          <>
            <button
              type="button"
              onClick={() => navigateTo('dsr')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              <IconDsr className="w-3.5 h-3.5" />
              <span>Open DSR</span>
            </button>
            <button
              type="button"
              onClick={() => navigateTo('integration-sync')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors whitespace-nowrap"
            >
              <IconSync className="w-3.5 h-3.5" />
              <span>Import CSV / Audit</span>
            </button>
          </>
        }
      />

      {/* Filter Bar */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-950 rounded-md border border-slate-200 dark:border-slate-800">
            {DATE_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setDatePreset(p.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  datePreset === p.id
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {hasFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap"
            >
              Reset All Filters
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {datePreset === 'custom' && (
            <>
              <div>
                <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">From Date</label>
                <input
                  type="date"
                  value={customFrom}
                  onChange={(e) => setCustomFrom(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">To Date</label>
                <input
                  type="date"
                  value={customTo}
                  onChange={(e) => setCustomTo(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono"
                />
              </div>
            </>
          )}

          <div>
            <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">Job Type</label>
            <select
              value={jobTypeFilter}
              onChange={(e) => setJobTypeFilter(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            >
              <option value="All">All (Import & Export)</option>
              <option value="Import">Import Only</option>
              <option value="Export">Export Only</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">Customer</label>
            <select
              value={customerFilter}
              onChange={(e) => setCustomerFilter(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            >
              <option value="All">All Customers ({customerOptions.length})</option>
              {customerOptions.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">Job Status</label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            >
              <option value="All">All Statuses</option>
              {JOB_STATUSES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* 8 Operational KPI Cards */}
      <section aria-label="Operational KPIs" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpiCards.map((card) => (
          <button
            key={card.label}
            type="button"
            onClick={card.onClick}
            className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 hover:border-blue-500 dark:hover:border-blue-500 transition-colors"
          >
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">{card.label}</div>
            <div className={`mt-2 text-2xl font-semibold font-mono tabular-nums ${card.tone || 'text-slate-900 dark:text-slate-100'}`}>
              {card.value}
            </div>
            <div className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {card.sub}
            </div>
          </button>
        ))}
      </section>

      {/* Freight Forwarding P&L Summary Strip (Separate Workbook: KPS-FF-Master Sheet.xlsx) */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Freight Forwarding P&L Overview (KPS-FF-Master Sheet)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Calculated separately from CHA operational KPIs · Based on {ffSummary.totalJobs} FF jobs & {data.purchaseSales.length} Purchase/Sales lines (net of GST)
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigateTo('freight-forwarding')}
            className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap"
          >
            Open Freight Forwarding & P&L →
          </button>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 text-xs">
          <div>
            <div className="text-slate-500 dark:text-slate-400">FF Jobs (Open)</div>
            <div className="mt-1 text-lg font-semibold font-mono tabular-nums">
              {ffSummary.totalJobs} <span className="text-xs font-normal text-amber-600">({ffSummary.openJobs} open)</span>
            </div>
          </div>
          <div>
            <div className="text-slate-500 dark:text-slate-400">Sales (Net)</div>
            <div className="mt-1 text-lg font-semibold font-mono tabular-nums">{formatINR(ffSummary.sellNet)}</div>
          </div>
          <div>
            <div className="text-slate-500 dark:text-slate-400">Purchase (Net)</div>
            <div className="mt-1 text-lg font-semibold font-mono tabular-nums">{formatINR(ffSummary.purNet)}</div>
          </div>
          <div>
            <div className="text-slate-500 dark:text-slate-400">Gross Profit</div>
            <div className="mt-1 text-lg font-semibold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
              {formatINR(ffSummary.grossProfit)}
            </div>
            <div className="text-[11px] font-mono text-slate-500">
              GP%: {ffSummary.gpPct !== null ? `${ffSummary.gpPct.toFixed(1)}%` : '—'}
            </div>
          </div>
          <div>
            <div className="text-slate-500 dark:text-slate-400">Office Overheads</div>
            <div className="mt-1 text-lg font-semibold font-mono tabular-nums text-slate-700 dark:text-slate-300">
              {formatINR(ffSummary.officeOverheads)}
            </div>
          </div>
          <div>
            <div className="text-slate-500 dark:text-slate-400">Net Profit</div>
            <div className={`mt-1 text-lg font-semibold font-mono tabular-nums ${ffSummary.netProfit >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
              {formatINR(ffSummary.netProfit)}
            </div>
          </div>
        </div>
      </section>

      {filteredJobs.length === 0 ? (
        <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
          <EmptyState
            title="No jobs match the selected dashboard filters"
            description="Adjust the date range, job type, customer, or status filters."
            actionLabel="Reset Dashboard Filters"
            onAction={resetFilters}
          />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
              <div className="flex items-center justify-between gap-2 mb-4">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Monthly Job Trends</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Actual Import & Export job volume across recorded months
                  </p>
                </div>
                <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {filteredJobs.length} jobs
                </span>
              </div>
              <MonthlyJobTrendsChart data={monthlyData} />
            </div>

            <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
              <div className="mb-3">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Import vs Export Jobs</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Click either segment to open its register
                </p>
              </div>
              <ImportExportComparisonChart
                importCount={metrics.totalImport}
                exportCount={metrics.totalExport}
                importBilling={metrics.impInvoiceTotal}
                exportBilling={metrics.expInvoiceTotal}
                onSelectType={(type) => navigateTo(type === 'Import' ? 'import-jobs' : 'export-jobs')}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
              <div className="mb-4">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Job Status Distribution</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">Click any status to filter</p>
              </div>
              <StatusDistributionDonut
                items={statusData}
                onSelectStatus={(st) => setStatusFilter((prev) => (prev === st ? 'All' : st))}
              />
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
              <div className="mb-4">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Executive TAT Compliance</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">% of evaluated jobs within Import/Export TAT</p>
              </div>
              <HorizontalBarList items={execPerf} />
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
              <div className="mb-4">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Top Customers by Job Volume</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">Click a customer to filter dashboard</p>
              </div>
              <HorizontalBarList
                items={customerVolume}
                barColor="#0F295C"
                onSelectItem={(item) => setCustomerFilter((prev) => (prev === item.id ? 'All' : item.id))}
              />
            </div>
          </div>
        </>
      )}

      {/* Missing Source Workbooks Disclosure */}
      <div className="bg-slate-100/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-4 py-3 flex items-start gap-2.5 text-xs">
        <IconAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
        <div className="text-slate-600 dark:text-slate-300">
          <span className="font-semibold text-slate-900 dark:text-slate-100">Source Package Coverage:</span>{' '}
          41 CSVs loaded across Import KPI, Export KPI, DSR Columns, and FF Master Sheet.{' '}
          <span className="font-medium text-amber-800 dark:text-amber-300">
            Missing CSVs (listed in manifest but not in folder): KPI_HRAdmin.xlsx (5 sheets) and KPS Transport KPI.xlsx (10 sheets).
          </span>{' '}
          <button
            type="button"
            onClick={() => navigateTo('integration-sync')}
            className="text-blue-700 dark:text-blue-400 font-medium hover:underline"
          >
            View full Data Audit & CSV Importer →
          </button>
        </div>
      </div>
    </div>
  );
}
