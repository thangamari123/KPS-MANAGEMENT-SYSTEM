import React, { useMemo } from 'react';
import {
  Award,
  BriefcaseBusiness,
  Gauge,
  IndianRupee,
  Percent,
  ShoppingCart,
  TrendingUp,
} from 'lucide-react';
import { HorizontalBarList } from '../Charts.jsx';
import KpiCard from '../KpiCard.jsx';
import FfStatusBadge from './FfStatusBadge.jsx';
import { formatINR } from '../../utils/formatters.js';
import {
  FF_CATEGORY_COLORS,
  FF_KRA_GUIDE,
  FF_SHIPMENT_CATEGORIES,
  FF_SHIPMENT_STAGES,
  getMonthsForPeriod,
  matchesFfPeriod,
} from '../../utils/ffCalculations.js';

const SEGMENTS = FF_SHIPMENT_CATEGORIES;

export default function FfMasterViewTab({
  enrichedJobs,
  officeOverheads,
  kpiEngine,
  period,
  shipmentCategory = 'All',
  onDrillDownJobs,
}) {
  const stats = useMemo(() => {
    const scoped = enrichedJobs.filter((j) => matchesFfPeriod(j.jobDate, period));
    const monthsInScope = getMonthsForPeriod(period);
    const activeSegments = shipmentCategory === 'All' ? SEGMENTS : SEGMENTS.filter((s) => s === shipmentCategory);

    const segmentRows = activeSegments.map((seg) => {
      const sub = scoped.filter((j) => j.segment === seg);
      const open = sub.filter((j) => j.jobStatus !== 'Closed').length;
      const closed = sub.length - open;
      const sell = sub.reduce((s, j) => s + j.saleNet, 0);
      const buy = sub.reduce((s, j) => s + j.purNet, 0);
      const gp = sell - buy;
      const jobInd = sub.reduce((s, j) => s + j.indirectAmt, 0);
      const kpiChecks = sub.reduce((s, j) => s + j.kpiChecks, 0);
      const kpiMet = sub.reduce((s, j) => s + j.kpiMetCount, 0);
      return {
        segment: seg,
        jobs: sub.length,
        open,
        closed,
        sell,
        buy,
        gp,
        gpPct: sell > 0 ? (gp / sell) * 100 : null,
        jobInd,
        netBeforeOh: gp - jobInd,
        kpiChecks,
        kpiMetPct: kpiChecks > 0 ? (kpiMet / kpiChecks) * 100 : null,
      };
    });

    const totalSell = segmentRows.reduce((s, r) => s + r.sell, 0);
    const totalBuy = segmentRows.reduce((s, r) => s + r.buy, 0);
    const totalGp = totalSell - totalBuy;
    const totalJobInd = segmentRows.reduce((s, r) => s + r.jobInd, 0);
    const officeOh = (officeOverheads || []).reduce(
      (sum, oh) => sum + monthsInScope.reduce((ms, mk) => ms + (Number(oh.monthly?.[mk]) || 0), 0),
      0
    );
    const netProfit = totalGp - totalJobInd - officeOh;

    // Section B: 11-stage Shipment Status Board
    const stageMatrix = activeSegments.map((seg) => {
      const sub = scoped.filter((j) => j.segment === seg);
      const counts = {};
      FF_SHIPMENT_STAGES.forEach((st) => {
        counts[st] = sub.filter((j) => j.shipmentStage === st).length;
      });
      return { segment: seg, total: sub.length, counts };
    });

    const stageTotals = {};
    FF_SHIPMENT_STAGES.forEach((st) => {
      stageTotals[st] = scoped.filter((j) => j.shipmentStage === st).length;
    });

    return {
      jobsCount: scoped.length,
      openCount: scoped.filter((j) => j.jobStatus !== 'Closed').length,
      segmentRows,
      totalSell,
      totalBuy,
      totalGp,
      gpPct: totalSell > 0 ? (totalGp / totalSell) * 100 : null,
      officeOh,
      netProfit,
      stageMatrix,
      stageTotals,
    };
  }, [enrichedJobs, officeOverheads, period, shipmentCategory]);

  const roleCards = useMemo(() => {
    return FF_KRA_GUIDE.map((guide) => {
      const deptKpis = kpiEngine.kpiRows.filter((k) => k.dept === guide.dept);
      const scored = deptKpis.filter((k) => k.score !== null);
      const weightSum = scored.reduce((s, k) => s + (Number(k.weight) || 0), 0);
      const scoreSum = scored.reduce((s, k) => s + (Number(k.score) || 0), 0);
      const scorePct = weightSum > 0 ? scoreSum / weightSum : null;
      const incRow = kpiEngine.incentiveRows.find((r) => r.dept === guide.dept);
      return {
        ...guide,
        kpiCount: deptKpis.length,
        scorePct,
        performance: incRow?.performanceLevel || (deptKpis.length === 0 ? 'No KPIs Set' : 'Pending'),
        payoutPct: incRow?.payoutPct ?? null,
        finalIncentive: incRow?.finalIncentive ?? null,
      };
    });
  }, [kpiEngine]);

  const overallScoreVal = kpiEngine.overallScorePct !== null ? kpiEngine.overallScorePct * 100 : 0;

  return (
    <div className="space-y-6">
      {/* Executive KPI Cards matching KPS OIS design system */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3.5">
        <KpiCard
          title="Jobs in Period"
          value={stats.jobsCount}
          subtitle={`${stats.openCount} Open Jobs`}
          icon={BriefcaseBusiness}
          theme="navy"
          sparkValues={stats.segmentRows.map((s) => s.jobs)}
          sparkColors={stats.segmentRows.map((s) => FF_CATEGORY_COLORS[s.segment]?.hex)}
          footerNote={`${stats.jobsCount - stats.openCount} Closed`}
        />
        <KpiCard
          title="Sell (₹ Net)"
          value={formatINR(stats.totalSell, 2)}
          subtitle="Total customer billing"
          icon={TrendingUp}
          theme="teal"
          sparkValues={stats.segmentRows.map((s) => Math.round(s.sell))}
          sparkColors={stats.segmentRows.map((s) => FF_CATEGORY_COLORS[s.segment]?.hex)}
          footerNote="Excl. GST"
        />
        <KpiCard
          title="Gross Profit (₹)"
          value={formatINR(stats.totalGp, 2)}
          subtitle="Net Sell − Net Buy"
          icon={IndianRupee}
          theme={stats.totalGp >= 0 ? 'green' : 'red'}
          pct={stats.gpPct !== null ? Math.max(0, stats.gpPct) : 0}
          showRadial
          footerNote="Phase 1 Gross P&L"
        />
        <KpiCard
          title="Purchase & GP %"
          value={stats.gpPct !== null ? `${stats.gpPct.toFixed(1)}%` : '—'}
          subtitle={`Buy: ${formatINR(stats.totalBuy, 0)}`}
          icon={Percent}
          theme="orange"
          pct={stats.totalSell > 0 ? Math.min(100, (stats.totalBuy / stats.totalSell) * 100) : 0}
          footerNote="Direct cost vs margin"
        />
        <KpiCard
          title="Overall KPI Score"
          value={kpiEngine.overallScorePct !== null ? `${overallScoreVal.toFixed(1)}%` : 'No data'}
          subtitle={`Total weight: ${kpiEngine.totalWeightAll}`}
          icon={Gauge}
          theme="purple"
          pct={overallScoreVal}
          showRadial={kpiEngine.overallScorePct !== null}
          footerNote={`Scored weight: ${kpiEngine.scoredWeight}`}
        />
        <div className="h-full flex flex-col justify-between rounded-2xl border border-slate-200 dark:border-slate-800 bg-gradient-to-br from-slate-50 via-white to-slate-100/60 dark:from-slate-900 dark:via-slate-900 dark:to-slate-800/40 p-4 shadow-xs">
          <div className="flex items-start justify-between gap-2">
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-[#0B1B3B] text-white shrink-0">
              <Award className="w-4 h-4" aria-hidden="true" />
            </span>
            <span className="text-[10.5px] font-mono font-semibold text-slate-500">Rating</span>
          </div>
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Performance</div>
            <div className="mt-2"><FfStatusBadge status={kpiEngine.overallPerformance} /></div>
          </div>
          <div className="pt-3 mt-3 border-t border-slate-200/80 dark:border-slate-800 text-[10.5px] font-mono text-slate-500">
            Score: {kpiEngine.totalScore.toFixed(2)} pts
          </div>
        </div>
      </div>

      {/* Visual Segment P&L & Role KRA Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs p-5">
          <div className="mb-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Segment Gross Profit &amp; Revenue</h3>
            <p className="text-xs text-slate-500">Click any segment to inspect jobs in Master Data / DSR</p>
          </div>
          <HorizontalBarList
            items={stats.segmentRows.map((r) => ({
              label: r.segment,
              value: Math.max(0, Math.round(r.gp)),
              displayValue: formatINR(r.gp, 0),
              sublabel: `${r.jobs} jobs · Sell ${formatINR(r.sell, 0)} · GP ${r.gpPct !== null ? `${r.gpPct.toFixed(1)}%` : '—'}`,
              color: FF_CATEGORY_COLORS[r.segment]?.hex || '#2563EB',
            }))}
            onSelectItem={(item) => onDrillDownJobs({ segment: item.label })}
          />
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs p-5">
          <div className="mb-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Role / Team KPI Score Attainment</h3>
            <p className="text-xs text-slate-500">Weighted KPI achievement across FF teams</p>
          </div>
          <HorizontalBarList
            items={roleCards.map((rc) => ({
              label: rc.team,
              value: rc.scorePct !== null ? Math.round(rc.scorePct * 100) : 0,
              displayValue: rc.scorePct !== null ? `${(rc.scorePct * 100).toFixed(1)}%` : '—',
              sublabel: `${rc.kpiCount} KPI(s) · ${rc.performance}`,
              color: '#2563EB',
            }))}
          />
        </div>
      </div>

      {/* A. Segment Summary – Shipments & Profit / Loss */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">A. Segment Summary – Shipments &amp; Profit / Loss</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs min-w-[920px]">
            <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-3.5 py-2.5 font-semibold">Segment</th>
                <th className="px-3 py-2.5 font-semibold text-right">Jobs</th>
                <th className="px-3 py-2.5 font-semibold text-right">Open</th>
                <th className="px-3 py-2.5 font-semibold text-right">Closed</th>
                <th className="px-3 py-2.5 font-semibold text-right">Sell (₹)</th>
                <th className="px-3 py-2.5 font-semibold text-right">Buy (₹)</th>
                <th className="px-3 py-2.5 font-semibold text-right">Gross Profit</th>
                <th className="px-3 py-2.5 font-semibold text-right">GP %</th>
                <th className="px-3 py-2.5 font-semibold text-right">KPI Checks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {stats.segmentRows.map((r) => (
                <tr key={r.segment} onClick={() => onDrillDownJobs({ segment: r.segment })} className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="px-3.5 py-2.5 font-semibold whitespace-nowrap">
                    <span className="inline-flex items-center gap-2">
                      <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${FF_CATEGORY_COLORS[r.segment]?.dotClass || 'bg-slate-400'}`} aria-hidden="true" />
                      <span className={FF_CATEGORY_COLORS[r.segment]?.textClass || 'text-blue-700 dark:text-blue-400'}>{r.segment}</span>
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono">{r.jobs}</td>
                  <td className="px-3 py-2.5 text-right font-mono">{r.open}</td>
                  <td className="px-3 py-2.5 text-right font-mono">{r.closed}</td>
                  <td className="px-3 py-2.5 text-right font-mono">{formatINR(r.sale, 2)}</td>
                  <td className="px-3 py-2.5 text-right font-mono">{formatINR(r.buy, 2)}</td>
                  <td className="px-3 py-2.5 text-right font-mono font-semibold text-emerald-700 dark:text-emerald-400">{formatINR(r.gp, 2)}</td>
                  <td className="px-3 py-2.5 text-right font-mono">{r.gpPct !== null ? `${r.gpPct.toFixed(2)}%` : '—'}</td>
                  <td className="px-3 py-2.5 text-right font-mono">{r.kpiChecks}{r.kpiMetPct !== null ? ` (${r.kpiMetPct.toFixed(0)}%)` : ''}</td>
                </tr>
              ))}
              <tr className="bg-slate-50 dark:bg-slate-950 font-semibold border-t border-slate-300 dark:border-slate-700">
                <td className="px-3.5 py-2.5">Total – All Segments</td>
                <td className="px-3 py-2.5 text-right font-mono">{stats.jobsCount}</td>
                <td className="px-3 py-2.5 text-right font-mono">{stats.openCount}</td>
                <td className="px-3 py-2.5 text-right font-mono">{stats.jobsCount - stats.openCount}</td>
                <td className="px-3 py-2.5 text-right font-mono">{formatINR(stats.totalSell, 2)}</td>
                <td className="px-3 py-2.5 text-right font-mono">{formatINR(stats.totalBuy, 2)}</td>
                <td className="px-3 py-2.5 text-right font-mono text-emerald-700">{formatINR(stats.totalGp, 2)}</td>
                <td className="px-3 py-2.5 text-right font-mono">{stats.gpPct !== null ? `${stats.gpPct.toFixed(2)}%` : '—'}</td>
                <td className="px-3 py-2.5 text-right font-mono text-slate-500">Phase 1 Gross P&amp;L</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* B. 11-Stage Shipment Status Board */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">B. Shipment Status Board (11 Milestone Stages)</h2>
          <p className="text-xs text-slate-500">Click any non-zero cell to open matching jobs in Master Data / DSR.</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs min-w-[1150px]">
            <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-[11px]">
              <tr>
                <th className="px-3 py-2 font-semibold">Segment</th>
                {FF_SHIPMENT_STAGES.map((st) => (
                  <th key={st} className="px-2 py-2 font-semibold text-right">{st}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {stats.stageMatrix.map((row) => (
                <tr key={row.segment}>
                  <td className="px-3 py-2 font-medium whitespace-nowrap">
                    <span className="inline-flex items-center gap-2">
                      <span className={`w-2 h-2 rounded-full shrink-0 ${FF_CATEGORY_COLORS[row.segment]?.dotClass || 'bg-slate-400'}`} aria-hidden="true" />
                      <span>{row.segment}</span>
                    </span>
                  </td>
                  {FF_SHIPMENT_STAGES.map((st) => {
                    const cnt = row.counts[st] || 0;
                    return (
                      <td key={st} className="px-2 py-2 text-right font-mono">
                        {cnt > 0 ? (
                          <button
                            type="button"
                            onClick={() => onDrillDownJobs({ segment: row.segment, shipmentStage: st })}
                            className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 hover:bg-blue-100 dark:bg-blue-950/60 dark:text-blue-300 font-semibold"
                          >
                            {cnt}
                          </button>
                        ) : (
                          <span className="text-slate-300 dark:text-slate-700">0</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
              <tr className="bg-slate-50 dark:bg-slate-950 font-semibold border-t border-slate-300 dark:border-slate-700">
                <td className="px-3 py-2">Total</td>
                {FF_SHIPMENT_STAGES.map((st) => (
                  <td key={st} className="px-2 py-2 text-right font-mono">{stats.stageTotals[st]}</td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* C. Team KRA & Score Summary */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">C. Team / Role KRA &amp; Performance Summary</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs min-w-[780px]">
            <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-3.5 py-2.5 font-semibold">Team / Role</th>
                <th className="px-3 py-2.5 font-semibold">Main KRA Focus</th>
                <th className="px-3 py-2.5 font-semibold text-right">KPIs</th>
                <th className="px-3 py-2.5 font-semibold text-right">KPI Score %</th>
                <th className="px-3 py-2.5 font-semibold">Performance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {roleCards.map((rc) => (
                <tr key={rc.team} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="px-3.5 py-2.5 font-semibold">{rc.team}</td>
                  <td className="px-3 py-2.5 text-slate-600 dark:text-slate-400 max-w-md">{rc.focus}</td>
                  <td className="px-3 py-2.5 text-right font-mono">{rc.kpiCount}</td>
                  <td className="px-3 py-2.5 text-right font-mono">{rc.scorePct !== null ? `${(rc.scorePct * 100).toFixed(1)}%` : '—'}</td>
                  <td className="px-3 py-2.5"><FfStatusBadge status={rc.performance} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* D. KPI / KRA Scorecard – Review Period */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">D. KPI / KRA Scorecard – Review Period</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs min-w-[820px]">
            <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-3.5 py-2.5 font-semibold">Department</th>
                <th className="px-3 py-2.5 font-semibold">KRA</th>
                <th className="px-3 py-2.5 font-semibold">KPI</th>
                <th className="px-3 py-2.5 font-semibold text-right">Target</th>
                <th className="px-3 py-2.5 font-semibold text-right">Actual</th>
                <th className="px-3 py-2.5 font-semibold text-right">Weight</th>
                <th className="px-3 py-2.5 font-semibold text-right">Score</th>
                <th className="px-3 py-2.5 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {kpiEngine.kpiRows.map((k) => (
                <tr key={k.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="px-3.5 py-2 font-medium">{k.dept}</td>
                  <td className="px-3 py-2 text-slate-600 dark:text-slate-400">{k.kra}</td>
                  <td className="px-3 py-2">{k.kpi}</td>
                  <td className="px-3 py-2 text-right font-mono">{(Number(k.target) * 100).toFixed(0)}%</td>
                  <td className="px-3 py-2 text-right font-mono">{k.actual !== null ? `${(k.actual * 100).toFixed(1)}%` : '–'}</td>
                  <td className="px-3 py-2 text-right font-mono">{k.weight}</td>
                  <td className="px-3 py-2 text-right font-mono font-semibold">{k.score !== null ? k.score.toFixed(2) : '–'}</td>
                  <td className="px-3 py-2"><FfStatusBadge status={k.performanceStatus} /></td>
                </tr>
              ))}
              <tr className="bg-slate-50 dark:bg-slate-950 font-semibold border-t border-slate-300 dark:border-slate-700">
                <td colSpan={4} className="px-3.5 py-2.5">Total ({kpiEngine.scoredWeight}/{kpiEngine.totalWeightAll} scored weight)</td>
                <td className="px-3 py-2.5 text-right font-mono">{kpiEngine.overallScorePct !== null ? `${(kpiEngine.overallScorePct * 100).toFixed(1)}%` : '–'}</td>
                <td className="px-3 py-2.5 text-right font-mono">{kpiEngine.totalWeightAll}</td>
                <td className="px-3 py-2.5 text-right font-mono">{kpiEngine.totalScore.toFixed(2)}</td>
                <td className="px-3 py-2.5"><FfStatusBadge status={kpiEngine.overallPerformance} /></td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
