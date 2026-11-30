import React, { useState, useMemo, useEffect } from 'react';
import { useApp } from '../context/AppContext.jsx';
import { PageHeader, StatusLabel } from '../components/CommonUI.jsx';
import { formatINR, isDateInRange, exportToCsv } from '../utils/formatters.js';
import { computeExecutiveKraRows, getFfIncentiveBand } from '../utils/calculations.js';
import { IconDownload, IconAlert } from '../components/Icons.jsx';

const PERIOD_OPTIONS = [
  { id: 'all', label: 'All Time' },
  { id: 'fy', label: 'FY 2026-27 (Apr 26 – Mar 27)' },
  { id: '2026-11', label: 'Nov 2026' },
  { id: '2026-10', label: 'Oct 2026' },
  { id: '2026-09', label: 'Sep 2026' },
  { id: '2026-08', label: 'Aug 2026' },
  { id: '2026-07', label: 'Jul 2026' },
];

function getPeriodRange(periodId) {
  if (periodId === 'all') return { from: '', to: '' };
  if (periodId === 'fy') return { from: '2026-04-01', to: '2027-03-31' };
  const [y, m] = periodId.split('-').map(Number);
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { from: `${periodId}-01`, to: `${periodId}-${String(lastDay).padStart(2, '0')}` };
}

function MetricRow({ label, value, targetNote, highlight }) {
  return (
    <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
      <td className="px-3.5 py-2 font-medium text-slate-800 dark:text-slate-200">{label}</td>
      <td className={`px-3.5 py-2 text-right font-mono tabular-nums font-semibold ${highlight || 'text-slate-900 dark:text-slate-100'}`}>
        {value}
      </td>
      <td className="px-3.5 py-2 text-slate-500 dark:text-slate-400">{targetNote}</td>
    </tr>
  );
}

export default function KpiKraPage() {
  const {
    data,
    computedImportJobs,
    computedExportJobs,
    navParams,
    clearNavParams,
    updateSettings,
    updateFfKpiSetting,
    updateFfIncentive,
    navigateTo,
    notify,
  } = useApp();

  const [tab, setTab] = useState('import'); // 'import' | 'export' | 'ff-kpi' | 'missing'
  const [period, setPeriod] = useState('all');

  useEffect(() => {
    if (navParams?.tab) {
      setTab(navParams.tab);
      clearNavParams();
    }
  }, [navParams, clearNavParams]);

  const tatConfig = data.settings.tatConfig;
  const kraWeights = data.settings.kpiConfig?.kraWeights || { tat: 0.6, amendment: 0.2, clean: 0.2 };
  const range = useMemo(() => getPeriodRange(period), [period]);

  // --- IMPORT KPI / KRA ---
  const filteredImport = useMemo(() => {
    if (!range.from && !range.to) return computedImportJobs;
    return computedImportJobs.filter((j) => isDateInRange(j.jobRefDate || j.jobDate || j.docRecDate, range.from, range.to));
  }, [computedImportJobs, range]);

  const importSummary = useMemo(() => {
    const jobs = filteredImport;
    const total = jobs.length;
    const validImpTat = jobs.filter((j) => j.importTatDays !== null && j.importTatDays >= 0);
    const avgImpTat = validImpTat.length ? validImpTat.reduce((s, j) => s + j.importTatDays, 0) / validImpTat.length : null;
    const withinImp = jobs.filter((j) => j.importTatStatus === 'Within TAT').length;
    const delayedImp = jobs.filter((j) => j.importTatStatus === 'Delayed').length;
    const pctWithinImp = withinImp + delayedImp > 0 ? (withinImp / (withinImp + delayedImp)) * 100 : null;

    const validFinTat = jobs.filter((j) => j.financeTatDays !== null && j.financeTatDays >= 0);
    const avgFinTat = validFinTat.length ? validFinTat.reduce((s, j) => s + j.financeTatDays, 0) / validFinTat.length : null;
    const withinFin = jobs.filter((j) => j.financeTatStatus === 'Within TAT').length;
    const delayedFin = jobs.filter((j) => j.financeTatStatus === 'Delayed').length;
    const pctWithinFin = withinFin + delayedFin > 0 ? (withinFin / (withinFin + delayedFin)) * 100 : null;

    const validOvrTat = jobs.filter((j) => j.overallTatDays !== null && j.overallTatStatus !== 'Check Dates');
    const avgOvrTat = validOvrTat.length ? validOvrTat.reduce((s, j) => s + j.overallTatDays, 0) / validOvrTat.length : null;
    const withinOvr = jobs.filter((j) => j.overallTatStatus === 'Within TAT').length;
    const delayedOvr = jobs.filter((j) => j.overallTatStatus === 'Delayed').length;
    const pctWithinOvr = withinOvr + delayedOvr > 0 ? (withinOvr / (withinOvr + delayedOvr)) * 100 : null;

    const pendingHandover = jobs.filter((j) => j.importTatStatus === 'Pending').length;
    const pendingInvoice = jobs.filter((j) => j.financeTatStatus === 'Pending').length;
    const pendingDispatch = jobs.filter((j) => j.serviceInvoiceDate && !j.docDispatchDate).length;

    const clrValid = jobs.filter((j) => j.clearanceDays !== null && j.clearanceDays >= 0);
    const avgClr = clrValid.length ? clrValid.reduce((s, j) => s + j.clearanceDays, 0) / clrValid.length : null;
    const delValid = jobs.filter((j) => j.deliveryDays !== null && j.deliveryDays >= 0);
    const avgDel = delValid.length ? delValid.reduce((s, j) => s + j.deliveryDays, 0) / delValid.length : null;
    const oocNoDelivery = jobs.filter((j) => j.oocDate && !j.deliveryDate).length;

    const dateErrors = jobs.filter((j) => j.hasDateError).length;
    const customers = new Set(jobs.map((j) => j.customerName).filter(Boolean)).size;
    const totalBuy = jobs.reduce((s, j) => s + (j.buy || 0), 0);
    const totalSell = jobs.reduce((s, j) => s + (j.sell || 0), 0);
    const totalInv = jobs.reduce((s, j) => s + (j.invoiceAmount || 0), 0);
    const amendments = jobs.filter((j) => String(j.remarks || '').toLowerCase().includes('amendment')).length;

    return {
      total, customers, avgImpTat, withinImp, delayedImp, pctWithinImp,
      avgFinTat, withinFin, delayedFin, pctWithinFin,
      avgOvrTat, withinOvr, delayedOvr, pctWithinOvr,
      pendingHandover, pendingInvoice, pendingDispatch,
      avgClr, avgDel, oocNoDelivery, dateErrors,
      totalBuy, totalSell, totalInv, amendments,
    };
  }, [filteredImport]);

  const importExecKra = useMemo(
    () => computeExecutiveKraRows(filteredImport, true, kraWeights),
    [filteredImport, kraWeights]
  );

  const importCustomerBreakdown = useMemo(() => {
    const map = {};
    filteredImport.forEach((j) => {
      const c = j.customerName || '(Blank)';
      if (!map[c]) map[c] = { name: c, jobs: 0, within: 0, delayed: 0, tatSum: 0, tatCnt: 0, inv: 0 };
      map[c].jobs += 1;
      if (j.importTatStatus === 'Within TAT') map[c].within += 1;
      if (j.importTatStatus === 'Delayed') map[c].delayed += 1;
      if (j.importTatDays !== null && j.importTatDays >= 0) {
        map[c].tatSum += j.importTatDays;
        map[c].tatCnt += 1;
      }
      map[c].inv += j.invoiceAmount || 0;
    });
    return Object.values(map).sort((a, b) => b.jobs - a.jobs);
  }, [filteredImport]);

  // --- EXPORT KPI / KRA ---
  const filteredExport = useMemo(() => {
    if (!range.from && !range.to) return computedExportJobs;
    return computedExportJobs.filter((j) => isDateInRange(j.jobRefDate || j.jobDate || j.docRecDate, range.from, range.to));
  }, [computedExportJobs, range]);

  const exportSummary = useMemo(() => {
    const jobs = filteredExport;
    const total = jobs.length;
    const validExpTat = jobs.filter((j) => j.exportTatDays !== null && j.exportTatDays >= 0);
    const avgExpTat = validExpTat.length ? validExpTat.reduce((s, j) => s + j.exportTatDays, 0) / validExpTat.length : null;
    const withinExp = jobs.filter((j) => j.exportTatStatus === 'Within TAT').length;
    const delayedExp = jobs.filter((j) => j.exportTatStatus === 'Delayed').length;
    const pctWithinExp = withinExp + delayedExp > 0 ? (withinExp / (withinExp + delayedExp)) * 100 : null;

    const validFinTat = jobs.filter((j) => j.financeTatDays !== null && j.financeTatDays >= 0);
    const avgFinTat = validFinTat.length ? validFinTat.reduce((s, j) => s + j.financeTatDays, 0) / validFinTat.length : null;
    const withinFin = jobs.filter((j) => j.financeTatStatus === 'Within TAT').length;
    const delayedFin = jobs.filter((j) => j.financeTatStatus === 'Delayed').length;
    const pctWithinFin = withinFin + delayedFin > 0 ? (withinFin / (withinFin + delayedFin)) * 100 : null;

    const validOvrTat = jobs.filter((j) => j.overallTatDays !== null && j.overallTatStatus !== 'Check Dates');
    const avgOvrTat = validOvrTat.length ? validOvrTat.reduce((s, j) => s + j.overallTatDays, 0) / validOvrTat.length : null;
    const withinOvr = jobs.filter((j) => j.overallTatStatus === 'Within TAT').length;
    const delayedOvr = jobs.filter((j) => j.overallTatStatus === 'Delayed').length;
    const pctWithinOvr = withinOvr + delayedOvr > 0 ? (withinOvr / (withinOvr + delayedOvr)) * 100 : null;

    const pendingHandover = jobs.filter((j) => j.exportTatStatus === 'Pending').length;
    const pendingInvoice = jobs.filter((j) => j.docsToAccountsDate && !j.serviceInvoiceDate).length;
    const pendingDispatch = jobs.filter((j) => j.serviceInvoiceDate && !j.docDispatchDate).length;

    const clrValid = jobs.filter((j) => j.clearanceDays !== null && j.clearanceDays >= 0);
    const avgClr = clrValid.length ? clrValid.reduce((s, j) => s + j.clearanceDays, 0) / clrValid.length : null;
    const leoPending = jobs.filter((j) => j.sbDate && !j.leoDate).length;
    const liveJobs = jobs.filter((j) => j.lifecycleStatus === 'Live').length;
    const billedPendingDisp = jobs.filter((j) => j.lifecycleStatus === 'Billed').length;
    const completedJobs = jobs.filter((j) => j.lifecycleStatus === 'Completed').length;

    const dateErrors = jobs.filter((j) => j.hasDateError).length;
    const customers = new Set(jobs.map((j) => j.customerName).filter(Boolean)).size;
    const totalInv = jobs.reduce((s, j) => s + (j.invoiceAmount || 0), 0);
    const totalBuy = jobs.reduce((s, j) => s + (j.buy || 0), 0);
    const totalSell = jobs.reduce((s, j) => s + (j.sell || 0), 0);
    const amendments = jobs.filter((j) => String(j.remarks || '').toLowerCase().includes('amendment')).length;
    const delaysRemark = jobs.filter((j) => String(j.remarks || '').toLowerCase().includes('delay')).length;

    return {
      total, customers, avgExpTat, withinExp, delayedExp, pctWithinExp,
      avgFinTat, withinFin, delayedFin, pctWithinFin,
      avgOvrTat, withinOvr, delayedOvr, pctWithinOvr,
      pendingHandover, pendingInvoice, pendingDispatch,
      avgClr, leoPending, liveJobs, billedPendingDisp, completedJobs,
      dateErrors, totalInv, totalBuy, totalSell, amendments, delaysRemark,
    };
  }, [filteredExport]);

  const exportExecKra = useMemo(
    () => computeExecutiveKraRows(filteredExport, false, kraWeights),
    [filteredExport, kraWeights]
  );

  const exportCustomerBreakdown = useMemo(() => {
    const map = {};
    filteredExport.forEach((j) => {
      const c = j.customerName || '(Blank)';
      if (!map[c]) map[c] = { name: c, jobs: 0, within: 0, delayed: 0, tatSum: 0, tatCnt: 0, inv: 0 };
      map[c].jobs += 1;
      if (j.exportTatStatus === 'Within TAT') map[c].within += 1;
      if (j.exportTatStatus === 'Delayed') map[c].delayed += 1;
      if (j.exportTatDays !== null && j.exportTatDays >= 0) {
        map[c].tatSum += j.exportTatDays;
        map[c].tatCnt += 1;
      }
      map[c].inv += j.invoiceAmount || 0;
    });
    return Object.values(map).sort((a, b) => b.jobs - a.jobs);
  }, [filteredExport]);

  // --- FF KPI Settings & Incentive Calculations ---
  const ffKpiComputed = useMemo(() => {
    const pricingRows = data.pricingKpis || [];
    const wonCount = pricingRows.filter((p) => p.quoteStatus === 'Won').length;
    const lostCount = pricingRows.filter((p) => p.quoteStatus === 'Lost').length;
    const decidedCount = wonCount + lostCount;
    const winRate = decidedCount > 0 ? wonCount / decidedCount : null;

    return (data.ffKpis || []).map((k) => {
      let autoActual = null;
      let dataPoints = 0;
      let unavailableReason = '';

      if (k.id === 'FF-KPI-2') {
        // Win Rate / Conversion Rate from Pricing KPI
        autoActual = winRate;
        dataPoints = decidedCount;
      } else if (k.dept === 'Pricing') {
        unavailableReason = 'Inquiry/Quote timestamps or Buy/Sell rates not filled in Pricing KPI sheet (0/293)';
      } else {
        unavailableReason = 'CS/Ops milestone timestamps not filled in FF Master Data (0/33)';
      }

      const actual = k.manualActual !== null && k.manualActual !== undefined ? k.manualActual : autoActual;
      let score = null;
      if (actual !== null && actual !== undefined) {
        if (k.direction === 'Lower is Better') {
          score = actual <= k.target ? k.weight : (k.target / Math.max(actual, 0.0001)) * k.weight;
        } else {
          score = actual >= k.target ? k.weight : k.target === 0 ? k.weight : (actual / k.target) * k.weight;
        }
      }

      const scorePct = score !== null && k.weight > 0 ? score / k.weight : null;
      const band = getFfIncentiveBand(scorePct, data.incentiveBands || []);

      return {
        ...k,
        autoActual,
        actual,
        dataPoints,
        unavailableReason,
        score,
        performanceStatus: band.performance,
        incentiveEligible: band.performance === 'Excellent' || band.performance === 'Good' ? 'Yes' : score !== null ? 'No' : '—',
      };
    });
  }, [data.ffKpis, data.pricingKpis, data.incentiveBands]);

  const ffIncentiveRows = useMemo(() => {
    return (data.ffIncentives || []).map((inc) => {
      const deptKpis = ffKpiComputed.filter((k) => k.dept === inc.dept && k.score !== null);
      const totalScore = deptKpis.reduce((s, k) => s + k.score, 0);
      const totalWeight = deptKpis.reduce((s, k) => s + k.weight, 0);
      const scoreRatio = totalWeight > 0 ? totalScore / totalWeight : null;
      const band = getFfIncentiveBand(scoreRatio, data.incentiveBands || []);
      const finalIncentive =
        inc.baseAmount > 0 && band.payoutPct !== null ? inc.baseAmount * band.payoutPct : null;
      return {
        ...inc,
        scoreRatio,
        performance: band.performance,
        payoutPct: band.payoutPct,
        finalIncentive,
      };
    });
  }, [data.ffIncentives, ffKpiComputed, data.incentiveBands]);

  const handleExportKraCsv = (isImport) => {
    const rows = isImport ? importExecKra : exportExecKra;
    const headers = [
      'Executive', 'Jobs', isImport ? 'Avg Import TAT (d)' : 'Avg Export TAT (d)',
      'Within TAT', 'Delayed', '% Within TAT', 'Pending Handover', 'Amendments', 'Data Issues',
      'Invoice Amount (INR)', 'KRA Score %', 'Rating',
    ];
    exportToCsv(
      `KPS_${isImport ? 'Import' : 'Export'}_Executive_KRA_${period}.csv`,
      headers,
      rows.map((r) => [
        r.executive,
        r.jobs,
        r.avgTat !== null ? r.avgTat.toFixed(2) : '',
        r.withinTat,
        r.delayed,
        r.pctWithinTat !== null ? (r.pctWithinTat * 100).toFixed(1) : '',
        r.pendingHandover,
        r.amendments,
        r.dataIssues,
        r.invoiceAmount,
        r.kraScore !== null ? (r.kraScore * 100).toFixed(1) : '',
        r.rating,
      ])
    );
    notify(`Exported ${isImport ? 'Import' : 'Export'} Executive KRA scorecard.`, 'success', 'CSV Exported');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="KPI / KRA Governance"
        description="Separate Import KPI/KRA, Export KPI/KRA, and Freight Forwarding KPI/Incentive scorecards matching each Excel workbook."
        actions={
          (tab === 'import' || tab === 'export') && (
            <button
              type="button"
              onClick={() => handleExportKraCsv(tab === 'import')}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <IconDownload className="w-3.5 h-3.5" />
              <span>Export {tab === 'import' ? 'Import' : 'Export'} KRA CSV</span>
            </button>
          )
        }
      />

      {/* Module Tabs & Period Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'import', label: `Import KPI / KRA (${computedImportJobs.length})` },
            { id: 'export', label: `Export KPI / KRA (${computedExportJobs.length})` },
            { id: 'ff-kpi', label: 'FF KPI Settings & Incentive' },
            { id: 'missing', label: 'HR Admin & Transport (Missing)' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-2 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                tab === t.id
                  ? 'bg-[#0B1B3B] text-white border-[#0B1B3B] dark:bg-blue-700 dark:border-blue-700'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {(tab === 'import' || tab === 'export') && (
          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-500 dark:text-slate-400">Period:</span>
            <select
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              className="px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
            >
              {PERIOD_OPTIONS.map((p) => (
                <option key={p.id} value={p.id}>{p.label}</option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* TAB 1: IMPORT KPI / KRA */}
      {tab === 'import' && (
        <div className="space-y-6">
          {/* Editable Import TAT Targets */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold">Import TAT Targets (Import_KPI_2.0 › KPI Dashboard)</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Import TAT = Docs to Accounts − BOE Date · Finance TAT = Service Invoice Date − Docs to Accounts
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-xs">
                <label className="flex items-center gap-1.5">
                  <span className="text-slate-600 dark:text-slate-300">Import TAT (d):</span>
                  <input
                    type="number"
                    min="1"
                    value={tatConfig.importTargetDays}
                    onChange={(e) => updateSettings('tatConfig', { importTargetDays: Number(e.target.value) || 6 })}
                    className="w-16 px-2 py-1 rounded border border-amber-300 bg-amber-50/70 dark:bg-amber-950/30 font-mono text-center"
                  />
                </label>
                <label className="flex items-center gap-1.5">
                  <span className="text-slate-600 dark:text-slate-300">Finance TAT (d):</span>
                  <input
                    type="number"
                    min="1"
                    value={tatConfig.importFinanceTargetDays}
                    onChange={(e) => updateSettings('tatConfig', { importFinanceTargetDays: Number(e.target.value) || 2 })}
                    className="w-16 px-2 py-1 rounded border border-amber-300 bg-amber-50/70 dark:bg-amber-950/30 font-mono text-center"
                  />
                </label>
                <label className="flex items-center gap-1.5">
                  <span className="text-slate-600 dark:text-slate-300">Overall TAT (d):</span>
                  <input
                    type="number"
                    min="1"
                    value={tatConfig.importOverallTargetDays}
                    onChange={(e) => updateSettings('tatConfig', { importOverallTargetDays: Number(e.target.value) || 8 })}
                    className="w-16 px-2 py-1 rounded border border-amber-300 bg-amber-50/70 dark:bg-amber-950/30 font-mono text-center"
                  />
                </label>
              </div>
            </div>
          </section>

          {/* Overall Import KPIs Table */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800">
                <h3 className="text-sm font-semibold">Import & Finance TAT KPIs</h3>
              </div>
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="px-3.5 py-2 font-semibold">KPI</th>
                    <th className="px-3.5 py-2 font-semibold text-right">Value</th>
                    <th className="px-3.5 py-2 font-semibold">Target / Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  <MetricRow label="Total Import Jobs" value={importSummary.total} targetNote={`${importSummary.customers} distinct consignees`} />
                  <MetricRow label="Avg Import TAT (BOE → Docs to A/c)" value={importSummary.avgImpTat !== null ? `${importSummary.avgImpTat.toFixed(2)} d` : '—'} targetNote={`Target ≤ ${tatConfig.importTargetDays} days`} highlight={importSummary.avgImpTat > tatConfig.importTargetDays ? 'text-rose-600' : 'text-emerald-700'} />
                  <MetricRow label="% Jobs within Import TAT" value={importSummary.pctWithinImp !== null ? `${importSummary.pctWithinImp.toFixed(1)}%` : '—'} targetNote={`${importSummary.withinImp} Within / ${importSummary.delayedImp} Delayed (Goal 95%+)`} />
                  <MetricRow label="Avg Finance TAT (Docs → Invoice)" value={importSummary.avgFinTat !== null ? `${importSummary.avgFinTat.toFixed(2)} d` : '—'} targetNote={`Target ≤ ${tatConfig.importFinanceTargetDays} days`} />
                  <MetricRow label="% Jobs within Finance TAT" value={importSummary.pctWithinFin !== null ? `${importSummary.pctWithinFin.toFixed(1)}%` : '—'} targetNote={`${importSummary.withinFin} Within / ${importSummary.delayedFin} Delayed`} />
                  <MetricRow label="Avg Overall TAT (Import + Finance)" value={importSummary.avgOvrTat !== null ? `${importSummary.avgOvrTat.toFixed(2)} d` : '—'} targetNote={`Target ≤ ${tatConfig.importOverallTargetDays} days`} />
                  <MetricRow label="% Jobs within Overall TAT" value={importSummary.pctWithinOvr !== null ? `${importSummary.pctWithinOvr.toFixed(1)}%` : '—'} targetNote={`${importSummary.withinOvr} Within / ${importSummary.delayedOvr} Delayed`} />
                </tbody>
              </table>
            </section>

            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800">
                <h3 className="text-sm font-semibold">Import Pipeline, Clearance & Data Checks</h3>
              </div>
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="px-3.5 py-2 font-semibold">Metric</th>
                    <th className="px-3.5 py-2 font-semibold text-right">Value</th>
                    <th className="px-3.5 py-2 font-semibold">Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  <MetricRow label="Docs Pending Handover to Accounts" value={importSummary.pendingHandover} targetNote="BOE filed, not yet handed over" highlight="text-amber-700 dark:text-amber-400" />
                  <MetricRow label="Jobs Pending Service Invoice" value={importSummary.pendingInvoice} targetNote="Handed over, not yet invoiced" highlight="text-amber-700 dark:text-amber-400" />
                  <MetricRow label="Invoices Pending Dispatch" value={importSummary.pendingDispatch} targetNote="Invoiced, dispatch date blank" />
                  <MetricRow label="Avg Clearance Time (BOE → OOC)" value={importSummary.avgClr !== null ? `${importSummary.avgClr.toFixed(2)} d` : '—'} targetNote="Customs clearance speed" />
                  <MetricRow label="Avg Delivery Time (OOC → Delivery)" value={importSummary.avgDel !== null ? `${importSummary.avgDel.toFixed(2)} d` : '—'} targetNote={`${importSummary.oocNoDelivery} cleared, delivery pending`} />
                  <MetricRow label="Jobs with Date / Check Errors" value={importSummary.dateErrors} targetNote="Negative TAT or missing/non-date fields" highlight={importSummary.dateErrors > 0 ? 'text-rose-600' : undefined} />
                  <MetricRow label="Total Invoice Amount (₹)" value={formatINR(importSummary.totalInv)} targetNote={importSummary.totalBuy === 0 && importSummary.totalSell === 0 ? 'Buy/Sell columns are blank in source CSV' : `Buy ${formatINR(importSummary.totalBuy)} · Sell ${formatINR(importSummary.totalSell)}`} />
                </tbody>
              </table>
            </section>
          </div>

          {/* Executive KRA Scorecard (Import) */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold">Import Executive KRA Scorecard</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Formula (KPI_KRA_IMPORT): 60% Import TAT Compliance + 20% Amendment-free + 20% Clean Data Entry
                </p>
              </div>
              <span className="text-xs font-mono text-slate-500">≥90% Excellent · ≥75% Good · ≥60% Needs Improvement</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[960px] text-xs">
                <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="px-3.5 py-2.5 font-semibold">Executive</th>
                    <th className="px-3 py-2.5 font-semibold text-right">Jobs</th>
                    <th className="px-3 py-2.5 font-semibold text-right">Avg Imp TAT</th>
                    <th className="px-3 py-2.5 font-semibold text-right">Within TAT</th>
                    <th className="px-3 py-2.5 font-semibold text-right">Delayed</th>
                    <th className="px-3 py-2.5 font-semibold text-right">% Within TAT</th>
                    <th className="px-3 py-2.5 font-semibold text-right">Pending Handover</th>
                    <th className="px-3 py-2.5 font-semibold text-right">Amendments</th>
                    <th className="px-3 py-2.5 font-semibold text-right">Data Issues</th>
                    <th className="px-3 py-2.5 font-semibold text-right">Invoice Amt</th>
                    <th className="px-3 py-2.5 font-semibold text-right">KRA Score</th>
                    <th className="px-3.5 py-2.5 font-semibold">Rating</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {importExecKra.map((r) => (
                    <tr key={r.executive} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-3.5 py-2.5 font-medium">{r.executive}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">{r.jobs}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">{r.avgTat !== null ? `${r.avgTat.toFixed(1)}d` : '—'}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">{r.withinTat}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-rose-600">{r.delayed}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">{r.pctWithinTat !== null ? `${(r.pctWithinTat * 100).toFixed(1)}%` : '—'}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-amber-700">{r.pendingHandover}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">{r.amendments}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">{r.dataIssues}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">{formatINR(r.invoiceAmount)}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums font-semibold">
                        {r.kraScore !== null ? `${(r.kraScore * 100).toFixed(1)}%` : '—'}
                      </td>
                      <td className="px-3.5 py-2.5"><StatusLabel status={r.rating} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Customer-wise Import KPI Breakdown */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-semibold">Import Customer-wise KPI Breakdown ({importCustomerBreakdown.length} Customers)</h3>
            </div>
            <div className="overflow-x-auto max-h-80">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 sticky top-0">
                  <tr>
                    <th className="px-3.5 py-2 font-semibold">Customer (Consignee)</th>
                    <th className="px-3 py-2 font-semibold text-right">Jobs</th>
                    <th className="px-3 py-2 font-semibold text-right">Avg Imp TAT</th>
                    <th className="px-3 py-2 font-semibold text-right">Within TAT</th>
                    <th className="px-3 py-2 font-semibold text-right">Delayed</th>
                    <th className="px-3 py-2 font-semibold text-right">% Within TAT</th>
                    <th className="px-3.5 py-2 font-semibold text-right">Invoice Amt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {importCustomerBreakdown.map((c) => {
                    const ev = c.within + c.delayed;
                    return (
                      <tr key={c.name} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="px-3.5 py-2 font-medium max-w-[260px] truncate">{c.name}</td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums">{c.jobs}</td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums">{c.tatCnt ? `${(c.tatSum / c.tatCnt).toFixed(1)}d` : '—'}</td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums text-emerald-700">{c.within}</td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums text-rose-600">{c.delayed}</td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums">{ev ? `${((c.within / ev) * 100).toFixed(1)}%` : '—'}</td>
                        <td className="px-3.5 py-2 text-right font-mono tabular-nums">{formatINR(c.inv)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: EXPORT KPI / KRA */}
      {tab === 'export' && (
        <div className="space-y-6">
          {/* Editable Export TAT Targets */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold">Export TAT Targets (Export_KPI_2.0 › KPI Dashboard)</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Export TAT = Docs to Accounts − Doc Rec Date · Finance TAT = Doc Dispatch Date − Service Invoice Date
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-xs">
                <label className="flex items-center gap-1.5">
                  <span className="text-slate-600 dark:text-slate-300">Export TAT (d):</span>
                  <input
                    type="number"
                    min="1"
                    value={tatConfig.exportTargetDays}
                    onChange={(e) => updateSettings('tatConfig', { exportTargetDays: Number(e.target.value) || 5 })}
                    className="w-16 px-2 py-1 rounded border border-amber-300 bg-amber-50/70 dark:bg-amber-950/30 font-mono text-center"
                  />
                </label>
                <label className="flex items-center gap-1.5">
                  <span className="text-slate-600 dark:text-slate-300">Finance TAT (d):</span>
                  <input
                    type="number"
                    min="1"
                    value={tatConfig.exportFinanceTargetDays}
                    onChange={(e) => updateSettings('tatConfig', { exportFinanceTargetDays: Number(e.target.value) || 2 })}
                    className="w-16 px-2 py-1 rounded border border-amber-300 bg-amber-50/70 dark:bg-amber-950/30 font-mono text-center"
                  />
                </label>
                <label className="flex items-center gap-1.5">
                  <span className="text-slate-600 dark:text-slate-300">Overall TAT (d):</span>
                  <input
                    type="number"
                    min="1"
                    value={tatConfig.exportOverallTargetDays}
                    onChange={(e) => updateSettings('tatConfig', { exportOverallTargetDays: Number(e.target.value) || 7 })}
                    className="w-16 px-2 py-1 rounded border border-amber-300 bg-amber-50/70 dark:bg-amber-950/30 font-mono text-center"
                  />
                </label>
              </div>
            </div>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800">
                <h3 className="text-sm font-semibold">Export & Finance TAT KPIs</h3>
              </div>
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="px-3.5 py-2 font-semibold">KPI</th>
                    <th className="px-3.5 py-2 font-semibold text-right">Value</th>
                    <th className="px-3.5 py-2 font-semibold">Target / Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  <MetricRow label="Total Export Jobs" value={exportSummary.total} targetNote={`${exportSummary.customers} distinct exporters`} />
                  <MetricRow label="Avg Export TAT (Doc Rec → Docs to A/c)" value={exportSummary.avgExpTat !== null ? `${exportSummary.avgExpTat.toFixed(2)} d` : '—'} targetNote={`Target ≤ ${tatConfig.exportTargetDays} days`} highlight={exportSummary.avgExpTat > tatConfig.exportTargetDays ? 'text-rose-600' : 'text-emerald-700'} />
                  <MetricRow label="% Jobs within Export TAT" value={exportSummary.pctWithinExp !== null ? `${exportSummary.pctWithinExp.toFixed(1)}%` : '—'} targetNote={`${exportSummary.withinExp} Within / ${exportSummary.delayedExp} Delayed (Goal 95%+)`} />
                  <MetricRow label="Avg Finance TAT (Invoice → Doc Dispatch)" value={exportSummary.avgFinTat !== null ? `${exportSummary.avgFinTat.toFixed(2)} d` : '—'} targetNote={`Target ≤ ${tatConfig.exportFinanceTargetDays} days`} />
                  <MetricRow label="% Jobs within Finance TAT" value={exportSummary.pctWithinFin !== null ? `${exportSummary.pctWithinFin.toFixed(1)}%` : '—'} targetNote={`${exportSummary.withinFin} Within / ${exportSummary.delayedFin} Delayed`} />
                  <MetricRow label="Avg Overall TAT (Export + Finance)" value={exportSummary.avgOvrTat !== null ? `${exportSummary.avgOvrTat.toFixed(2)} d` : '—'} targetNote={`Target ≤ ${tatConfig.exportOverallTargetDays} days`} />
                  <MetricRow label="% Jobs within Overall TAT" value={exportSummary.pctWithinOvr !== null ? `${exportSummary.pctWithinOvr.toFixed(1)}%` : '—'} targetNote={`${exportSummary.withinOvr} Within / ${exportSummary.delayedOvr} Delayed`} />
                </tbody>
              </table>
            </section>

            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800">
                <h3 className="text-sm font-semibold">Export Lifecycle, LEO/EGM & Billing Pipeline</h3>
              </div>
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="px-3.5 py-2 font-semibold">Metric</th>
                    <th className="px-3.5 py-2 font-semibold text-right">Value</th>
                    <th className="px-3.5 py-2 font-semibold">Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  <MetricRow label="Live / Billed / Completed" value={`${exportSummary.liveJobs} / ${exportSummary.billedPendingDisp} / ${exportSummary.completedJobs}`} targetNote="Live = unbilled · Billed = awaiting dispatch" />
                  <MetricRow label="Docs Pending Handover to Accounts" value={exportSummary.pendingHandover} targetNote="Doc received, not yet handed over" highlight="text-amber-700 dark:text-amber-400" />
                  <MetricRow label="Jobs Pending Service Invoice" value={exportSummary.pendingInvoice} targetNote="Handed over, not yet invoiced" highlight="text-amber-700 dark:text-amber-400" />
                  <MetricRow label="Invoices Pending Dispatch" value={exportSummary.pendingDispatch} targetNote="Invoiced, dispatch date blank" />
                  <MetricRow label="Avg Clearance Time (SB → LEO)" value={exportSummary.avgClr !== null ? `${exportSummary.avgClr.toFixed(2)} d` : '—'} targetNote={`${exportSummary.leoPending} jobs SB filed, LEO pending`} />
                  <MetricRow label="Remarks (Amendment / Delay)" value={`${exportSummary.amendments} / ${exportSummary.delaysRemark}`} targetNote={`${exportSummary.dateErrors} job(s) with Check Dates / errors`} />
                  <MetricRow label="Total Invoice Amount (₹)" value={formatINR(exportSummary.totalInv)} targetNote={exportSummary.totalSell === 0 ? `Buy: ${formatINR(exportSummary.totalBuy)} (Sell unpopulated in CSV)` : `Sell: ${formatINR(exportSummary.totalSell)}`} />
                </tbody>
              </table>
            </section>
          </div>

          {/* Executive KRA Scorecard (Export) */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold">Export Executive KRA Scorecard</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Formula (KPI_KRA_EXPORT): 60% Export TAT Compliance + 20% Amendment-free + 20% Clean Data Entry
                </p>
              </div>
              <span className="text-xs font-mono text-slate-500">≥90% Excellent · ≥75% Good · ≥60% Needs Improvement</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[960px] text-xs">
                <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="px-3.5 py-2.5 font-semibold">Executive</th>
                    <th className="px-3 py-2.5 font-semibold text-right">Jobs</th>
                    <th className="px-3 py-2.5 font-semibold text-right">Avg Exp TAT</th>
                    <th className="px-3 py-2.5 font-semibold text-right">Within TAT</th>
                    <th className="px-3 py-2.5 font-semibold text-right">Delayed</th>
                    <th className="px-3 py-2.5 font-semibold text-right">% Within TAT</th>
                    <th className="px-3 py-2.5 font-semibold text-right">Pending Handover</th>
                    <th className="px-3 py-2.5 font-semibold text-right">Amendments</th>
                    <th className="px-3 py-2.5 font-semibold text-right">Data Issues</th>
                    <th className="px-3 py-2.5 font-semibold text-right">Invoice Amt</th>
                    <th className="px-3 py-2.5 font-semibold text-right">KRA Score</th>
                    <th className="px-3.5 py-2.5 font-semibold">Rating</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {exportExecKra.map((r) => (
                    <tr key={r.executive} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-3.5 py-2.5 font-medium">{r.executive}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">{r.jobs}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">{r.avgTat !== null ? `${r.avgTat.toFixed(1)}d` : '—'}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">{r.withinTat}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-rose-600">{r.delayed}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">{r.pctWithinTat !== null ? `${(r.pctWithinTat * 100).toFixed(1)}%` : '—'}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-amber-700">{r.pendingHandover}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">{r.amendments}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">{r.dataIssues}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">{formatINR(r.invoiceAmount)}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums font-semibold">
                        {r.kraScore !== null ? `${(r.kraScore * 100).toFixed(1)}%` : '—'}
                      </td>
                      <td className="px-3.5 py-2.5"><StatusLabel status={r.rating} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Customer-wise Export KPI Breakdown */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-sm font-semibold">Export Customer-wise KPI Breakdown ({exportCustomerBreakdown.length} Exporters)</h3>
            </div>
            <div className="overflow-x-auto max-h-80">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 sticky top-0">
                  <tr>
                    <th className="px-3.5 py-2 font-semibold">Customer (Exporter)</th>
                    <th className="px-3 py-2 font-semibold text-right">Jobs</th>
                    <th className="px-3 py-2 font-semibold text-right">Avg Exp TAT</th>
                    <th className="px-3 py-2 font-semibold text-right">Within TAT</th>
                    <th className="px-3 py-2 font-semibold text-right">Delayed</th>
                    <th className="px-3 py-2 font-semibold text-right">% Within TAT</th>
                    <th className="px-3.5 py-2 font-semibold text-right">Invoice Amt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {exportCustomerBreakdown.map((c) => {
                    const ev = c.within + c.delayed;
                    return (
                      <tr key={c.name} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="px-3.5 py-2 font-medium max-w-[260px] truncate">{c.name}</td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums">{c.jobs}</td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums">{c.tatCnt ? `${(c.tatSum / c.tatCnt).toFixed(1)}d` : '—'}</td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums text-emerald-700">{c.within}</td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums text-rose-600">{c.delayed}</td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums">{ev ? `${((c.within / ev) * 100).toFixed(1)}%` : '—'}</td>
                        <td className="px-3.5 py-2 text-right font-mono tabular-nums">{formatINR(c.inv)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: FF KPI SETTINGS & INCENTIVE */}
      {tab === 'ff-kpi' && (
        <div className="space-y-6">
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-sm font-semibold">Freight Forwarding KPI Settings (KPS-FF-Master Sheet › KPI Settings)</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Pricing Win Rate is auto-computed from Pricing KPI (293 quotes). Metrics with 0 source timestamps show Unavailable unless a Manual Override is entered.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[1100px] text-xs">
                <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="px-3.5 py-2.5 font-semibold">Dept</th>
                    <th className="px-3.5 py-2.5 font-semibold">KRA & KPI</th>
                    <th className="px-3 py-2.5 font-semibold text-right">Target</th>
                    <th className="px-3 py-2.5 font-semibold text-right">Auto Actual</th>
                    <th className="px-3 py-2.5 font-semibold text-right">Manual Override</th>
                    <th className="px-3 py-2.5 font-semibold text-right">Weight</th>
                    <th className="px-3 py-2.5 font-semibold text-right">Score</th>
                    <th className="px-3.5 py-2.5 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {ffKpiComputed.map((k) => (
                    <tr key={k.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-3.5 py-2.5 font-medium whitespace-nowrap">{k.dept}</td>
                      <td className="px-3.5 py-2.5 max-w-[320px]">
                        <div className="font-medium text-slate-900 dark:text-slate-100">{k.kra}: {k.kpi}</div>
                        <div className="text-[11px] text-slate-500 line-clamp-2">{k.measurementMethod}</div>
                        {k.unavailableReason && k.manualActual === null && (
                          <div className="text-[11px] text-amber-700 dark:text-amber-400 mt-0.5">{k.unavailableReason}</div>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono">
                        <input
                          type="number"
                          step="0.01"
                          value={k.target}
                          onChange={(e) => updateFfKpiSetting(k.id, { target: Number(e.target.value) || 0 })}
                          className="w-16 px-2 py-1 text-right rounded border border-amber-300 bg-amber-50/60 dark:bg-amber-950/30 font-mono"
                        />
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                        {k.autoActual !== null ? `${(k.autoActual * 100).toFixed(1)}% (${k.dataPoints})` : 'Unavailable'}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono">
                        <input
                          type="number"
                          step="0.01"
                          placeholder="—"
                          value={k.manualActual ?? ''}
                          onChange={(e) =>
                            updateFfKpiSetting(k.id, {
                              manualActual: e.target.value === '' ? null : Number(e.target.value),
                            })
                          }
                          className="w-16 px-2 py-1 text-right rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                        />
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono">
                        <input
                          type="number"
                          step="1"
                          value={k.weight}
                          onChange={(e) => updateFfKpiSetting(k.id, { weight: Number(e.target.value) || 0 })}
                          className="w-14 px-2 py-1 text-right rounded border border-amber-300 bg-amber-50/60 dark:bg-amber-950/30 font-mono"
                        />
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums font-semibold">
                        {k.score !== null ? k.score.toFixed(2) : '—'}
                      </td>
                      <td className="px-3.5 py-2.5"><StatusLabel status={k.performanceStatus} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Incentive Payout Table */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-sm font-semibold">Team Incentive Payout (KPS-FF-Master Sheet › Incentive)</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Enter Base Incentive Amount (₹). Payout % follows the Incentive Bands (≥95% = 120%, ≥85% = 100%, ≥70% = 80%, ≥60% = 50%, &lt;60% = 0%).
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="px-3.5 py-2.5 font-semibold">Employee / Team</th>
                    <th className="px-3.5 py-2.5 font-semibold">Dept</th>
                    <th className="px-3.5 py-2.5 font-semibold text-right">Base Incentive (₹)</th>
                    <th className="px-3.5 py-2.5 font-semibold text-right">KPI Score %</th>
                    <th className="px-3.5 py-2.5 font-semibold">Performance Level</th>
                    <th className="px-3.5 py-2.5 font-semibold text-right">Payout %</th>
                    <th className="px-3.5 py-2.5 font-semibold text-right">Final Incentive (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {ffIncentiveRows.map((row) => (
                    <tr key={row.id}>
                      <td className="px-3.5 py-2.5 font-medium">{row.team}</td>
                      <td className="px-3.5 py-2.5 text-slate-600 dark:text-slate-300">{row.dept}</td>
                      <td className="px-3.5 py-2.5 text-right">
                        <input
                          type="number"
                          min="0"
                          value={row.baseAmount || ''}
                          placeholder="0"
                          onChange={(e) => updateFfIncentive(row.id, { baseAmount: Number(e.target.value) || 0 })}
                          className="w-28 px-2.5 py-1 text-right rounded border border-amber-300 bg-amber-50/60 dark:bg-amber-950/30 font-mono"
                        />
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">
                        {row.scoreRatio !== null ? `${(row.scoreRatio * 100).toFixed(1)}%` : 'No Data'}
                      </td>
                      <td className="px-3.5 py-2.5"><StatusLabel status={row.performance} /></td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">
                        {row.payoutPct !== null ? `${(row.payoutPct * 100).toFixed(0)}%` : '—'}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums font-semibold">
                        {row.finalIncentive !== null ? formatINR(row.finalIncentive) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* TAB 4: MISSING HR ADMIN & TRANSPORT MODULES */}
      {tab === 'missing' && (
        <div className="space-y-4">
          <div className="bg-amber-50/90 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-lg p-5 space-y-3 text-xs">
            <div className="flex items-start gap-2.5">
              <IconAlert className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-semibold text-amber-900 dark:text-amber-200">
                  HR Admin KPI/KRA & Transport KPI Source CSVs Missing from Uploaded Package
                </h2>
                <p className="text-amber-800/90 dark:text-amber-300/90 mt-1">
                  Per strict data accuracy rules, no fake HR Admin or Transport records have been generated. The following workbooks are listed in{' '}
                  <code className="font-mono">WORKBOOK_SHEET_MANIFEST_09805c97.json</code> and <code className="font-mono">README_AI_STUDIO_afce3b7a.md</code>,
                  but their exported CSV files are absent from <code className="font-mono">public/assets/aistudio/</code>:
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              <div className="bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800/60 rounded-md p-4">
                <h3 className="font-semibold text-slate-900 dark:text-slate-100">KPI_HRAdmin.xlsx (0/5 CSVs present)</h3>
                <ul className="mt-2 list-disc list-inside text-slate-600 dark:text-slate-400 space-y-1 font-mono text-[11px]">
                  <li>KPI_HRAdmin/Dashboard_Summary.csv (115 rows)</li>
                  <li>KPI_HRAdmin/KPI-KRA_Dashboard.csv (24 rows)</li>
                  <li>KPI_HRAdmin/Daily_Tracker.csv (1,002 rows)</li>
                  <li>KPI_HRAdmin/KPI-KRA_Scorecard.csv (14 rows)</li>
                  <li>KPI_HRAdmin/Instructions.csv (43 rows)</li>
                </ul>
              </div>

              <div className="bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800/60 rounded-md p-4">
                <h3 className="font-semibold text-slate-900 dark:text-slate-100">KPS Transport KPI.xlsx (0/10 CSVs present)</h3>
                <ul className="mt-2 list-disc list-inside text-slate-600 dark:text-slate-400 space-y-1 font-mono text-[11px]">
                  <li>Master_Dashboard.csv, Own_Dashboard.csv, Hire_Dashboard.csv</li>
                  <li>Own_Daily_Tracker.csv (1,000 rows), Hire_Daily_Tracker.csv (2,999 rows)</li>
                  <li>Own_Vehicle_Maintenance.csv, Own_Spares_Purchase.csv, Own_Tyre_Stock.csv</li>
                  <li>Masters_&_Targets.csv, Read_Me.csv</li>
                </ul>
              </div>
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={() => navigateTo('integration-sync')}
                className="px-3.5 py-2 rounded-md bg-blue-700 hover:bg-blue-800 text-white font-medium"
              >
                Open CSV Importer & Audit Log
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
