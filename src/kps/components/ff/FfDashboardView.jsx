import React, { useMemo, useState } from 'react';
import {
  BriefcaseBusiness,
  CalendarRange,
  CheckCircle2,
  IndianRupee,
  Plane,
  Scale,
  Ship,
  ShoppingCart,
  TrendingUp,
} from 'lucide-react';
import { HorizontalBarList, KpiDonutChart } from '../Charts.jsx';
import KpiCard from '../KpiCard.jsx';
import { formatINR } from '../../utils/formatters.js';
import {
  FF_CATEGORY_COLORS,
  FF_SHIPMENT_CATEGORIES,
  FY_MONTHS,
  computeJobDashboardRange,
  getMonthsForPeriod,
  matchesFfPeriod,
} from '../../utils/ffCalculations.js';

const SEGMENTS = FF_SHIPMENT_CATEGORIES;

export default function FfDashboardView({
  enrichedJobs,
  monthlySummary,
  officeOverheads,
  period,
  shipmentCategory = 'All',
  ffTatLimits,
  onUpdateTatLimit,
  onDrillDownJobs,
}) {
  // Job Dashboard controls (matching Job Dashboard worksheet)
  const [viewBy, setViewBy] = useState('Year');
  const [anchorDate, setAnchorDate] = useState('2026-11-19');
  const [impConsignee, setImpConsignee] = useState('All');
  const [impBillingParty, setImpBillingParty] = useState('All');
  const [expShipper, setExpShipper] = useState('All');
  const [expBillingParty, setExpBillingParty] = useState('All');

  const jdRange = useMemo(() => computeJobDashboardRange(viewBy, anchorDate), [viewBy, anchorDate]);

  // Period-scoped Financial Dashboard analytics
  const finStats = useMemo(() => {
    const scoped = enrichedJobs.filter((j) => matchesFfPeriod(j.jobDate, period));
    const monthsInScope = getMonthsForPeriod(period);
    const scopedMonths = monthlySummary.rows.filter((m) => monthsInScope.includes(m.key));

    const activeSegments = shipmentCategory === 'All' ? SEGMENTS : SEGMENTS.filter((s) => s === shipmentCategory);
    const segmentRows = activeSegments.map((seg) => {
      const sub = scoped.filter((j) => j.segment === seg);
      const open = sub.filter((j) => j.jobStatus !== 'Closed').length;
      const closed = sub.length - open;
      const saleNet = sub.reduce((s, j) => s + j.saleNet, 0);
      const saleGst = sub.reduce((s, j) => s + j.saleGst, 0);
      const saleTotal = sub.reduce((s, j) => s + j.saleTotal, 0);
      const purNet = sub.reduce((s, j) => s + j.purNet, 0);
      const purGst = sub.reduce((s, j) => s + j.purGst, 0);
      const purTotal = sub.reduce((s, j) => s + j.purTotal, 0);
      const gp = saleNet - purNet;
      const indirect = sub.reduce((s, j) => s + j.indirectAmt, 0);
      return {
        segment: seg,
        jobs: sub.length,
        open,
        closed,
        saleNet,
        saleGst,
        saleTotal,
        purNet,
        purGst,
        purTotal,
        gp,
        gpPct: saleNet > 0 ? (gp / saleNet) * 100 : null,
        marginRatio: purNet > 0 ? (gp / purNet) * 100 : null,
        netGstPayable: saleGst - purGst,
        indirect,
        netBeforeOh: gp - indirect,
      };
    });

    const totalSell = segmentRows.reduce((s, r) => s + r.saleNet, 0);
    const totalBuy = segmentRows.reduce((s, r) => s + r.purNet, 0);
    const totalSaleGst = segmentRows.reduce((s, r) => s + r.saleGst, 0);
    const totalPurGst = segmentRows.reduce((s, r) => s + r.purGst, 0);
    const totalGp = totalSell - totalBuy;
    const totalJobInd = segmentRows.reduce((s, r) => s + r.indirect, 0);
    const officeOhPeriod = (officeOverheads || []).reduce(
      (sum, oh) => sum + monthsInScope.reduce((ms, mk) => ms + (Number(oh.monthly?.[mk]) || 0), 0),
      0
    );
    const totalIndirect = totalJobInd + officeOhPeriod;
    const netProfit = totalGp - totalIndirect;

    // Quarter-wise Q1–Q4 (full FY comparison matching Section 2)
    const quarters = [
      { id: 'Q1', label: 'Q1 (Apr–Jun 26)', months: ['2026-04', '2026-05', '2026-06'] },
      { id: 'Q2', label: 'Q2 (Jul–Sep 26)', months: ['2026-07', '2026-08', '2026-09'] },
      { id: 'Q3', label: 'Q3 (Oct–Dec 26)', months: ['2026-10', '2026-11', '2026-12'] },
      { id: 'Q4', label: 'Q4 (Jan–Mar 27)', months: ['2027-01', '2027-02', '2027-03'] },
    ].map((q) => {
      const mRows = monthlySummary.rows.filter((m) => q.months.includes(m.key));
      const jobs = mRows.reduce((s, m) => s + m.jobsCount, 0);
      const seaJobs = mRows.reduce((s, m) => s + (m.segments['Sea Export']?.jobs || 0) + (m.segments['Sea Import']?.jobs || 0), 0);
      const airJobs = jobs - seaJobs;
      const sell = mRows.reduce((s, m) => s + m.saleNet, 0);
      const buy = mRows.reduce((s, m) => s + m.purNet, 0);
      const gp = sell - buy;
      const indirect = mRows.reduce((s, m) => s + m.totalIndirect, 0);
      const net = gp - indirect;
      return {
        ...q,
        jobs,
        seaJobs,
        airJobs,
        sell,
        buy,
        gp,
        gpPct: sell > 0 ? (gp / sell) * 100 : null,
        indirect,
        net,
        netMarginPct: sell > 0 ? (net / sell) * 100 : null,
      };
    });

    return {
      jobsCount: scoped.length,
      openCount: scoped.filter((j) => j.jobStatus !== 'Closed').length,
      segmentRows,
      totalSell,
      totalBuy,
      totalSaleGst,
      totalPurGst,
      totalGp,
      gpPct: totalSell > 0 ? (totalGp / totalSell) * 100 : null,
      marginRatio: totalBuy > 0 ? (totalGp / totalBuy) * 100 : null,
      netGstPayable: totalSaleGst - totalPurGst,
      officeOhPeriod,
      totalIndirect,
      netProfit,
      quarters,
      scopedMonths,
    };
  }, [enrichedJobs, monthlySummary.rows, officeOverheads, period]);

  // Job Dashboard party options & metrics
  const jobDashData = useMemo(() => {
    const allImp = enrichedJobs.filter((j) => j.impExp === 'Import');
    const allExp = enrichedJobs.filter((j) => j.impExp === 'Export');

    const impConsignees = Array.from(new Set(allImp.map((j) => j.customerName).filter(Boolean))).sort();
    const impBps = Array.from(new Set(allImp.map((j) => j.effectiveBillingParty).filter(Boolean))).sort();
    const expShippers = Array.from(new Set(allExp.map((j) => j.customerName).filter(Boolean))).sort();
    const expBps = Array.from(new Set(allExp.map((j) => j.effectiveBillingParty).filter(Boolean))).sort();

    const inRange = (j) => Boolean(j.jobDate && j.jobDate >= jdRange.from && j.jobDate <= jdRange.to);

    const impPeriod = allImp.filter(
      (j) =>
        inRange(j) &&
        (impConsignee === 'All' || j.customerName === impConsignee) &&
        (impBillingParty === 'All' || j.effectiveBillingParty === impBillingParty)
    );
    const expPeriod = allExp.filter(
      (j) =>
        inRange(j) &&
        (expShipper === 'All' || j.customerName === expShipper) &&
        (expBillingParty === 'All' || j.effectiveBillingParty === expBillingParty)
    );

    const summarizeImp = (list) => ({
      total: list.length,
      sea: list.filter((j) => j.segment === 'Sea Import').length,
      air: list.filter((j) => j.segment === 'Air Import').length,
      yetToArrive: list.filter((j) => j.arrivalSailingStatus === 'Yet to arrive').length,
      arrived: list.filter((j) => j.arrivalSailingStatus === 'Arrived').length,
      outOfTat: list.filter((j) => j.tatStatus === 'Out of TAT').length,
      inTat: list.filter((j) => j.tatStatus === 'In TAT').length,
      completed: list.filter((j) => j.billingStatus === 'Billing Completed').length,
      notStarted: list.filter((j) => j.tatStatus === 'Not started').length,
    });

    const summarizeExp = (list) => ({
      total: list.length,
      sea: list.filter((j) => j.segment === 'Sea Export').length,
      air: list.filter((j) => j.segment === 'Air Export').length,
      live: list.filter((j) => j.billingStatus === 'Not Billed').length,
      billed: list.filter((j) => j.billingStatus === 'Partly Billed' || j.billingStatus === 'Billing Completed').length,
      outOfTat: list.filter((j) => j.tatStatus === 'Out of TAT').length,
      inTat: list.filter((j) => j.tatStatus === 'In TAT').length,
      completed: list.filter((j) => j.billingStatus === 'Billing Completed').length,
      notStarted: list.filter((j) => j.tatStatus === 'Not started').length,
    });

    const impSummary = summarizeImp(impPeriod);
    const expSummary = summarizeExp(expPeriod);

    // Month-wise breakdown ignoring date range, applying party filters (exact Excel Job Dashboard behavior)
    const monthlyOps = FY_MONTHS.map((m) => {
      const mImp = allImp.filter(
        (j) =>
          j.monthKey === m.key &&
          (impConsignee === 'All' || j.customerName === impConsignee) &&
          (impBillingParty === 'All' || j.effectiveBillingParty === impBillingParty)
      );
      const mExp = allExp.filter(
        (j) =>
          j.monthKey === m.key &&
          (expShipper === 'All' || j.customerName === expShipper) &&
          (expBillingParty === 'All' || j.effectiveBillingParty === expBillingParty)
      );
      return {
        ...m,
        imp: summarizeImp(mImp),
        exp: summarizeExp(mExp),
      };
    });

    return {
      impConsignees,
      impBps,
      expShippers,
      expBps,
      impSummary,
      expSummary,
      monthlyOps,
    };
  }, [enrichedJobs, jdRange, impConsignee, impBillingParty, expShipper, expBillingParty]);

  const buyToSellPct = finStats.totalSell > 0 ? Math.min(100, Math.round((finStats.totalBuy / finStats.totalSell) * 100)) : 0;
  const gstSharePct = finStats.totalSaleGst > 0 ? Math.min(100, Math.round((Math.abs(finStats.netGstPayable) / finStats.totalSaleGst) * 100)) : 0;

  return (
    <div className="space-y-6">
      {/* Top KPI Cards matching KPS OIS design system */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        <KpiCard
          title="Jobs in Period"
          value={finStats.jobsCount}
          subtitle={`${finStats.openCount} Open · ${finStats.jobsCount - finStats.openCount} Closed`}
          icon={BriefcaseBusiness}
          theme="navy"
          onClick={() => onDrillDownJobs({})}
          sparkValues={finStats.segmentRows.map((s) => s.jobs)}
          sparkColors={finStats.segmentRows.map((s) => FF_CATEGORY_COLORS[s.segment]?.hex)}
          footerNote="Click to inspect Master Data / DSR"
        />

        <KpiCard
          title="Sell (₹ Net)"
          value={formatINR(finStats.totalSell, 2)}
          subtitle={`Sale GST: ${formatINR(finStats.totalSaleGst, 2)}`}
          icon={TrendingUp}
          theme="teal"
          sparkValues={finStats.segmentRows.map((s) => Math.round(s.saleNet))}
          sparkColors={finStats.segmentRows.map((s) => FF_CATEGORY_COLORS[s.segment]?.hex)}
          footerNote="Total billed revenue (excl. GST)"
        />

        <KpiCard
          title="Buy (₹ Net)"
          value={formatINR(finStats.totalBuy, 2)}
          subtitle={`Pur GST: ${formatINR(finStats.totalPurGst, 2)}`}
          icon={ShoppingCart}
          theme="orange"
          pct={buyToSellPct}
          badgeText={`${buyToSellPct}% of Sell`}
          footerNote="Direct carrier & vendor cost"
        />

        <KpiCard
          title="Gross Profit & GP %"
          value={formatINR(finStats.totalGp, 2)}
          subtitle={`Margin Ratio: ${finStats.marginRatio !== null ? `${finStats.marginRatio.toFixed(2)}%` : '—'}`}
          icon={IndianRupee}
          theme={finStats.totalGp >= 0 ? 'green' : 'red'}
          pct={finStats.gpPct !== null ? Math.max(0, finStats.gpPct) : 0}
          showRadial
          footerNote={`GP%: ${finStats.gpPct !== null ? `${finStats.gpPct.toFixed(2)}%` : '—'}`}
        />

        <KpiCard
          title="Net GST Position"
          value={formatINR(finStats.netGstPayable, 2)}
          subtitle="Output GST − Input GST"
          icon={Scale}
          theme="purple"
          pct={gstSharePct}
          badgeText={finStats.netGstPayable >= 0 ? 'Payable' : 'Credit'}
          footerNote={`Sale GST ${formatINR(finStats.totalSaleGst, 0)}`}
        />
      </div>

      {/* Section 1 & 7 Combined: Segment P&L + Net / GST / Total */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-slate-50/60 dark:bg-slate-950/40">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              1. Segment-wise Profit &amp; Loss + GST Reconciliation
            </h2>
            <p className="text-xs text-slate-500">Click any segment row to drill into Master Data / DSR.</p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
            Net Sale, GST &amp; Profit tie to Master Data
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs min-w-[1050px]">
            <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300">
              <tr>
                <th className="px-3.5 py-2.5 font-semibold">Segment</th>
                <th className="px-3 py-2.5 font-semibold text-right">Jobs</th>
                <th className="px-3 py-2.5 font-semibold text-right">Open / Closed</th>
                <th className="px-3 py-2.5 font-semibold text-right">Sell – Net</th>
                <th className="px-3 py-2.5 font-semibold text-right">Sell – GST</th>
                <th className="px-3 py-2.5 font-semibold text-right">Buy – Net</th>
                <th className="px-3 py-2.5 font-semibold text-right">Buy – GST</th>
                <th className="px-3 py-2.5 font-semibold text-right">Gross Profit</th>
                <th className="px-3 py-2.5 font-semibold text-right">GP %</th>
                <th className="px-3 py-2.5 font-semibold text-right">Margin Ratio</th>
                <th className="px-3 py-2.5 font-semibold text-right">Net GST Payable</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {finStats.segmentRows.map((r) => (
                <tr
                  key={r.segment}
                  onClick={() => onDrillDownJobs({ segment: r.segment })}
                  className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40"
                >
                  <td className="px-3.5 py-2.5 font-semibold whitespace-nowrap">
                    <span className="inline-flex items-center gap-2">
                      <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${FF_CATEGORY_COLORS[r.segment]?.dotClass || 'bg-slate-400'}`} aria-hidden="true" />
                      <span className={FF_CATEGORY_COLORS[r.segment]?.textClass || 'text-blue-700 dark:text-blue-400'}>{r.segment}</span>
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono">{r.jobs}</td>
                  <td className="px-3 py-2.5 text-right font-mono text-slate-500">{r.open} / {r.closed}</td>
                  <td className="px-3 py-2.5 text-right font-mono">{formatINR(r.saleNet, 2)}</td>
                  <td className="px-3 py-2.5 text-right font-mono text-slate-500">{formatINR(r.saleGst, 2)}</td>
                  <td className="px-3 py-2.5 text-right font-mono">{formatINR(r.purNet, 2)}</td>
                  <td className="px-3 py-2.5 text-right font-mono text-slate-500">{formatINR(r.purGst, 2)}</td>
                  <td className={`px-3 py-2.5 text-right font-mono font-semibold ${r.gp >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600'}`}>{formatINR(r.gp, 2)}</td>
                  <td className="px-3 py-2.5 text-right font-mono">{r.gpPct !== null ? `${r.gpPct.toFixed(2)}%` : '—'}</td>
                  <td className="px-3 py-2.5 text-right font-mono">{r.marginRatio !== null ? `${r.marginRatio.toFixed(2)}%` : '—'}</td>
                  <td className="px-3 py-2.5 text-right font-mono text-blue-700 dark:text-blue-400">{formatINR(r.netGstPayable, 2)}</td>
                </tr>
              ))}
              <tr className="bg-slate-50 dark:bg-slate-950 font-semibold border-t border-slate-300 dark:border-slate-700">
                <td className="px-3.5 py-2.5">Total – All Segments</td>
                <td className="px-3 py-2.5 text-right font-mono">{finStats.jobsCount}</td>
                <td className="px-3 py-2.5 text-right font-mono">{finStats.openCount} / {finStats.jobsCount - finStats.openCount}</td>
                <td className="px-3 py-2.5 text-right font-mono">{formatINR(finStats.totalSell, 2)}</td>
                <td className="px-3 py-2.5 text-right font-mono">{formatINR(finStats.totalSaleGst, 2)}</td>
                <td className="px-3 py-2.5 text-right font-mono">{formatINR(finStats.totalBuy, 2)}</td>
                <td className="px-3 py-2.5 text-right font-mono">{formatINR(finStats.totalPurGst, 2)}</td>
                <td className="px-3 py-2.5 text-right font-mono text-emerald-700 dark:text-emerald-400">{formatINR(finStats.totalGp, 2)}</td>
                <td className="px-3 py-2.5 text-right font-mono">{finStats.gpPct !== null ? `${finStats.gpPct.toFixed(2)}%` : '—'}</td>
                <td className="px-3 py-2.5 text-right font-mono">{finStats.marginRatio !== null ? `${finStats.marginRatio.toFixed(2)}%` : '—'}</td>
                <td className="px-3 py-2.5 text-right font-mono text-blue-700 dark:text-blue-400">{formatINR(finStats.netGstPayable, 2)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Section 2 + Visual Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">2. Quarter-wise Summary (FY 2026-27)</h3>
              <p className="text-xs text-slate-500">Quarterly Sea/Air job split, revenue, cost &amp; gross profit</p>
            </div>
            <CalendarRange className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300">
                <tr>
                  <th className="px-3.5 py-2.5 font-semibold">Quarter</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Jobs (Sea/Air)</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Sell (Net)</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Buy (Net)</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Gross Profit</th>
                  <th className="px-3 py-2.5 font-semibold text-right">GP %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {finStats.quarters.map((q) => (
                  <tr key={q.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-3.5 py-2.5 font-medium">{q.label}</td>
                    <td className="px-3 py-2.5 text-right font-mono">{q.jobs} <span className="text-[10px] text-slate-400">({q.seaJobs}/{q.airJobs})</span></td>
                    <td className="px-3 py-2.5 text-right font-mono">{formatINR(q.sell, 0)}</td>
                    <td className="px-3 py-2.5 text-right font-mono">{formatINR(q.buy, 0)}</td>
                    <td className={`px-3 py-2.5 text-right font-mono font-semibold ${q.gp >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600'}`}>{formatINR(q.gp, 0)}</td>
                    <td className="px-3 py-2.5 text-right font-mono">{q.sell > 0 ? `${((q.gp / q.sell) * 100).toFixed(1)}%` : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs p-5">
          <div className="mb-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Segment Revenue Mix (Sell Net)</h3>
            <p className="text-xs text-slate-500">Click a segment bar to filter Master Data / DSR</p>
          </div>
          <HorizontalBarList
            items={finStats.segmentRows.map((s) => ({
              label: s.segment,
              value: Math.round(s.saleNet),
              displayValue: formatINR(s.saleNet, 0),
              sublabel: `${s.jobs} jobs · GP ${formatINR(s.gp, 0)} (${s.gpPct !== null ? `${s.gpPct.toFixed(1)}%` : '—'})`,
              color: FF_CATEGORY_COLORS[s.segment]?.hex || '#2563EB',
            }))}
            onSelectItem={(item) => onDrillDownJobs({ segment: item.label })}
          />
        </div>
      </div>

      {/* P&L Visual Breakdown Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs p-5">
          <div className="mb-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Segment Revenue Share &amp; Composition</h3>
            <p className="text-xs text-slate-500">Sell Net distribution across Shipment Categories</p>
          </div>
          <KpiDonutChart
            centerLabel="Sell Net"
            totalValue={Math.max(0, Math.round(finStats.totalSell))}
            ariaLabel="Shipment Category Revenue Share Donut Chart"
            segments={finStats.segmentRows.map((s) => ({
              id: s.segment,
              label: s.segment,
              value: Math.max(0, Math.round(s.saleNet)),
              color: FF_CATEGORY_COLORS[s.segment]?.hex || '#2563EB',
              subtitle: `${s.jobs} jobs · ${formatINR(s.saleNet, 0)}`,
            }))}
          />
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs p-5">
          <div className="mb-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Segment Gross Profit Contribution</h3>
            <p className="text-xs text-slate-500">Profitability across Sea &amp; Air Freight categories</p>
          </div>
          <HorizontalBarList
            items={finStats.segmentRows.map((s) => ({
              label: s.segment,
              value: Math.max(0, Math.round(s.gp)),
              displayValue: formatINR(s.gp, 0),
              sublabel: `Buy ${formatINR(s.purNet, 0)} · Net GST ${formatINR(s.netGstPayable, 0)}`,
              color: FF_CATEGORY_COLORS[s.segment]?.hex || '#2563EB',
            }))}
            onSelectItem={(item) => onDrillDownJobs({ segment: item.label })}
          />
        </div>
      </div>

      {/* Section B: FF JOB DASHBOARD (FY / Month / Week / Day + Import & Export Parties + TAT Limits) */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3.5">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              FF Import &amp; Export Job Dashboard (Arrival, Billing Completion &amp; Segment TAT)
            </h2>
            <p className="text-xs text-slate-500">
              Replicates `Job Dashboard` worksheet rules — click any metric card to filter Master Data / DSR.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-[#0B1B3B] dark:text-blue-300 bg-blue-50 dark:bg-blue-950/50 px-3 py-1.5 rounded-lg border border-blue-200 dark:border-blue-800">
            <CalendarRange className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
            {jdRange.label}
          </span>
        </div>

        {/* Date Granularity + Editable Segment TAT Limits */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end bg-slate-50/80 dark:bg-slate-950/50 rounded-md p-3.5 border border-slate-200 dark:border-slate-800 text-xs">
          <div className="lg:col-span-3">
            <label className="block text-[11px] font-medium text-slate-500 mb-1">View By (Period Granularity)</label>
            <select
              value={viewBy}
              onChange={(e) => setViewBy(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              <option value="Year">Year (FY Apr–Mar)</option>
              <option value="Month">Month</option>
              <option value="Week">Week (Monday to Sunday)</option>
              <option value="Day">Day</option>
            </select>
          </div>
          <div className="lg:col-span-3">
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Any Date in Period</label>
            <input
              type="date"
              value={anchorDate}
              onChange={(e) => setAnchorDate(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
            />
          </div>
          <div className="lg:col-span-6">
            <div className="text-[11px] font-medium text-slate-500 mb-1">Segment TAT Limits (days: Arrival/Sailing → Billing Completed)</div>
            <div className="grid grid-cols-4 gap-2">
              {SEGMENTS.map((seg) => (
                <label key={seg} className="block">
                  <span className="text-[10px] text-slate-500 block truncate">{seg}</span>
                  <input
                    type="number"
                    min="0"
                    value={ffTatLimits?.[seg] ?? 2}
                    onChange={(e) => onUpdateTatLimit(seg, Number(e.target.value) || 0)}
                    className="w-full px-2 py-1 rounded border border-amber-300 bg-amber-50/70 dark:bg-amber-950/30 font-mono text-center"
                  />
                </label>
              ))}
            </div>
          </div>
        </div>

        {/* IMPORT & EXPORT SIDE-BY-SIDE CARDS + SEGMENT SPLIT */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* IMPORT BLOCK */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-950/30 p-4 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-[#0B1B3B] text-white">
                  <Ship className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">IMPORT (Sea Import + Air Import)</h3>
              </div>
              <div className="flex flex-wrap gap-2 text-xs">
                <select value={impConsignee} onChange={(e) => setImpConsignee(e.target.value)} className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 max-w-[155px]">
                  <option value="All">Consignee: All</option>
                  {jobDashData.impConsignees.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <select value={impBillingParty} onChange={(e) => setImpBillingParty(e.target.value)} className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 max-w-[155px]">
                  <option value="All">Billing Party: All</option>
                  {jobDashData.impBps.map((b) => <option key={b} value={b}>{b}</option>)}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-xs">
              {[
                { label: 'Total', val: jobDashData.impSummary.total, filter: { impExp: 'Import' } },
                { label: 'Yet to Arrive', val: jobDashData.impSummary.yetToArrive, cls: 'text-orange-600', filter: { impExp: 'Import', arrivalSailingStatus: 'Yet to arrive' } },
                { label: 'Arrived', val: jobDashData.impSummary.arrived, cls: 'text-teal-700', filter: { impExp: 'Import', arrivalSailingStatus: 'Arrived' } },
                { label: 'Out of TAT', val: jobDashData.impSummary.outOfTat, cls: 'text-rose-600', filter: { impExp: 'Import', tatStatus: 'Out of TAT' } },
                { label: 'In TAT', val: jobDashData.impSummary.inTat, cls: 'text-emerald-700', filter: { impExp: 'Import', tatStatus: 'In TAT' } },
                { label: 'Completed', val: jobDashData.impSummary.completed, cls: 'text-violet-700', filter: { impExp: 'Import', billingStatus: 'Billing Completed' } },
              ].map((k) => (
                <button
                  key={k.label}
                  type="button"
                  onClick={() => onDrillDownJobs(k.filter)}
                  className="text-left rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2.5 shadow-2xs hover:border-blue-500 hover:-translate-y-0.5 transition-all"
                >
                  <div className="text-[10px] font-medium text-slate-500 truncate">{k.label}</div>
                  <div className={`mt-0.5 text-lg font-extrabold font-mono tabular-nums ${k.cls || 'text-slate-900 dark:text-slate-100'}`}>{k.val}</div>
                </button>
              ))}
            </div>

            <div className="text-[11px] text-slate-600 dark:text-slate-400 flex flex-wrap gap-4 pt-1 border-t border-slate-200/70 dark:border-slate-800">
              <span>Sea Import: <strong>{jobDashData.impSummary.sea}</strong></span>
              <span>Air Import: <strong>{jobDashData.impSummary.air}</strong></span>
              <span>TAT not started: <strong>{jobDashData.impSummary.notStarted}</strong></span>
            </div>
          </div>

          {/* EXPORT BLOCK */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-950/30 p-4 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-blue-700 text-white">
                  <Plane className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">EXPORT (Sea Export + Air Export)</h3>
              </div>
              <div className="flex flex-wrap gap-2 text-xs">
                <select value={expShipper} onChange={(e) => setExpShipper(e.target.value)} className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 max-w-[155px]">
                  <option value="All">Shipper: All</option>
                  {jobDashData.expShippers.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <select value={expBillingParty} onChange={(e) => setExpBillingParty(e.target.value)} className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 max-w-[155px]">
                  <option value="All">Billing Party: All</option>
                  {jobDashData.expBps.map((b) => <option key={b} value={b}>{b}</option>)}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-xs">
              {[
                { label: 'Total', val: jobDashData.expSummary.total, filter: { impExp: 'Export' } },
                { label: 'Live (Unbilled)', val: jobDashData.expSummary.live, cls: 'text-orange-600', filter: { impExp: 'Export', billingStatus: 'Not Billed' } },
                { label: 'Jobs Billed', val: jobDashData.expSummary.billed, cls: 'text-teal-700', filter: { impExp: 'Export', billingStatus: 'BilledAny' } },
                { label: 'Out of TAT', val: jobDashData.expSummary.outOfTat, cls: 'text-rose-600', filter: { impExp: 'Export', tatStatus: 'Out of TAT' } },
                { label: 'In TAT', val: jobDashData.expSummary.inTat, cls: 'text-emerald-700', filter: { impExp: 'Export', tatStatus: 'In TAT' } },
                { label: 'Completed', val: jobDashData.expSummary.completed, cls: 'text-violet-700', filter: { impExp: 'Export', billingStatus: 'Billing Completed' } },
              ].map((k) => (
                <button
                  key={k.label}
                  type="button"
                  onClick={() => onDrillDownJobs(k.filter)}
                  className="text-left rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2.5 shadow-2xs hover:border-blue-500 hover:-translate-y-0.5 transition-all"
                >
                  <div className="text-[10px] font-medium text-slate-500 truncate">{k.label}</div>
                  <div className={`mt-0.5 text-lg font-extrabold font-mono tabular-nums ${k.cls || 'text-slate-900 dark:text-slate-100'}`}>{k.val}</div>
                </button>
              ))}
            </div>

            <div className="text-[11px] text-slate-600 dark:text-slate-400 flex flex-wrap gap-4 pt-1 border-t border-slate-200/70 dark:border-slate-800">
              <span>Sea Export: <strong>{jobDashData.expSummary.sea}</strong></span>
              <span>Air Export: <strong>{jobDashData.expSummary.air}</strong></span>
              <span>TAT not started (yet to sail): <strong>{jobDashData.expSummary.notStarted}</strong></span>
            </div>
          </div>
        </div>

        {/* Month-wise Job Dashboard Rollup (FY 2026-27) */}
        <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-md">
          <table className="w-full text-left border-collapse text-xs min-w-[960px]">
            <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-3 py-2 font-semibold" rowSpan={2}>Month (FY)</th>
                <th className="px-3 py-1.5 font-semibold text-center border-l border-slate-200 dark:border-slate-800" colSpan={6}>IMPORT</th>
                <th className="px-3 py-1.5 font-semibold text-center border-l border-slate-200 dark:border-slate-800" colSpan={6}>EXPORT</th>
              </tr>
              <tr className="text-[11px] text-slate-500">
                <th className="px-2 py-1 text-right border-l border-slate-200 dark:border-slate-800">Jobs</th>
                <th className="px-2 py-1 text-right">Yet Arr</th>
                <th className="px-2 py-1 text-right">Arrived</th>
                <th className="px-2 py-1 text-right">Out TAT</th>
                <th className="px-2 py-1 text-right">In TAT</th>
                <th className="px-2 py-1 text-right">Comp</th>
                <th className="px-2 py-1 text-right border-l border-slate-200 dark:border-slate-800">Jobs</th>
                <th className="px-2 py-1 text-right">Live</th>
                <th className="px-2 py-1 text-right">Billed</th>
                <th className="px-2 py-1 text-right">Out TAT</th>
                <th className="px-2 py-1 text-right">In TAT</th>
                <th className="px-2 py-1 text-right">Comp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {jobDashData.monthlyOps.map((m) => (
                <tr key={m.key} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="px-3 py-1.5 font-medium">{m.label}</td>
                  <td className="px-2 py-1.5 text-right font-mono border-l border-slate-100 dark:border-slate-800">{m.imp.total}</td>
                  <td className="px-2 py-1.5 text-right font-mono">{m.imp.yetToArrive}</td>
                  <td className="px-2 py-1.5 text-right font-mono">{m.imp.arrived}</td>
                  <td className="px-2 py-1.5 text-right font-mono text-rose-600">{m.imp.outOfTat}</td>
                  <td className="px-2 py-1.5 text-right font-mono text-emerald-700">{m.imp.inTat}</td>
                  <td className="px-2 py-1.5 text-right font-mono">{m.imp.completed}</td>
                  <td className="px-2 py-1.5 text-right font-mono border-l border-slate-100 dark:border-slate-800">{m.exp.total}</td>
                  <td className="px-2 py-1.5 text-right font-mono text-amber-700">{m.exp.live}</td>
                  <td className="px-2 py-1.5 text-right font-mono text-blue-700">{m.exp.billed}</td>
                  <td className="px-2 py-1.5 text-right font-mono text-rose-600">{m.exp.outOfTat}</td>
                  <td className="px-2 py-1.5 text-right font-mono text-emerald-700">{m.exp.inTat}</td>
                  <td className="px-2 py-1.5 text-right font-mono text-emerald-700">{m.exp.completed}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
