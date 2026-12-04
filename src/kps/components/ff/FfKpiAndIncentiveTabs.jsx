import React, { useMemo, useState } from 'react';
import { Award, Gauge, SlidersHorizontal, Target } from 'lucide-react';
import { EmptyState, Modal } from '../CommonUI.jsx';
import KpiCard from '../KpiCard.jsx';
import FfStatusBadge from './FfStatusBadge.jsx';
import { IconPlus, IconTrash } from '../Icons.jsx';
import { formatINR } from '../../utils/formatters.js';
import { FF_KRA_GUIDE, FY_MONTHS, getMonthAndQuarter } from '../../utils/ffCalculations.js';

export function FfKpiSettingsTab({
  kpiEngine,
  slaParameters,
  incentiveBands,
  updateFfKpiSetting,
  addFfKpiSetting,
  updateSlaParameter,
  updateIncentiveBand,
  canEdit = true,
}) {
  const [addOpen, setAddOpen] = useState(false);
  const [newKpi, setNewKpi] = useState({
    dept: 'Sales',
    role: 'Sales / BD',
    kra: 'Revenue & Volume Growth',
    kpi: '',
    measurementMethod: '',
    target: '1',
    weight: '5',
    direction: 'Higher is Better',
    manualActual: '',
    remarks: '',
  });

  const handleAddKpi = (e) => {
    e.preventDefault();
    if (!newKpi.kpi.trim()) return;
    addFfKpiSetting(newKpi);
    setNewKpi({
      dept: 'Sales',
      role: 'Sales / BD',
      kra: 'Revenue & Volume Growth',
      kpi: '',
      measurementMethod: '',
      target: '1',
      weight: '5',
      direction: 'Higher is Better',
      manualActual: '',
      remarks: '',
    });
    setAddOpen(false);
  };

  const overallScorePctVal = kpiEngine.overallScorePct !== null ? kpiEngine.overallScorePct * 100 : 0;

  return (
    <div className="space-y-6">
      {/* KPI Settings Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <KpiCard
          title="Configured KPIs"
          value={kpiEngine.kpiRows.length}
          subtitle={`${slaParameters.length} SLA threshold parameters`}
          icon={SlidersHorizontal}
          theme="navy"
          footerNote="Live auto-scoring enabled"
        />
        <KpiCard
          title="Scored Weight"
          value={`${kpiEngine.scoredWeight} / ${kpiEngine.totalWeightAll}`}
          subtitle="Weight with available data"
          icon={Target}
          theme="teal"
          pct={kpiEngine.totalWeightAll > 0 ? (kpiEngine.scoredWeight / kpiEngine.totalWeightAll) * 100 : 0}
          footerNote={`Total Score: ${kpiEngine.totalScore.toFixed(2)}`}
        />
        <KpiCard
          title="Overall KPI Score"
          value={kpiEngine.overallScorePct !== null ? `${overallScorePctVal.toFixed(1)}%` : 'No data'}
          subtitle="Weighted attainment"
          icon={Gauge}
          theme="purple"
          pct={overallScorePctVal}
          showRadial={kpiEngine.overallScorePct !== null}
          footerNote="Derived from DSR & overrides"
        />
        <div className="h-full flex flex-col justify-between rounded-2xl border border-slate-200 dark:border-slate-800 bg-gradient-to-br from-slate-50 via-white to-slate-100/60 dark:from-slate-900 dark:via-slate-900 dark:to-slate-800/40 p-4 shadow-xs">
          <div className="flex items-start justify-between gap-2">
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-[#0B1B3B] text-white shrink-0">
              <Award className="w-4 h-4" aria-hidden="true" />
            </span>
            <span className="text-[10.5px] font-mono font-semibold text-slate-500">Status</span>
          </div>
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Overall Performance</div>
            <div className="mt-2"><FfStatusBadge status={kpiEngine.overallPerformance} /></div>
          </div>
          <div className="pt-3 mt-3 border-t border-slate-200/80 dark:border-slate-800 text-[10.5px] font-mono text-slate-500">
            {FF_KRA_GUIDE.length} Role KRA groups
          </div>
        </div>
      </div>

      {/* Main 14-Column KPI Settings Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              KPI Settings – Targets, Weights, Direction &amp; Auto Scoring
            </h2>
            <p className="text-xs text-slate-500">
              Actual uses Manual Override (if entered) else Auto Actual from Master Data / DSR. Score % counts only KPIs with data.
            </p>
          </div>
          {canEdit && (
            <button
              type="button"
              onClick={() => setAddOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#0B1B3B] hover:bg-[#132957] text-white shadow-xs transition-colors"
            >
              <IconPlus className="w-3.5 h-3.5" /> Add KPI Row
            </button>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs min-w-[1380px]">
            <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-3 py-2 font-semibold">Dept</th>
                <th className="px-2.5 py-2 font-semibold">Role / Team</th>
                <th className="px-2.5 py-2 font-semibold">KRA</th>
                <th className="px-2.5 py-2 font-semibold">KPI &amp; Method</th>
                <th className="px-2.5 py-2 font-semibold text-right">Target</th>
                <th className="px-2.5 py-2 font-semibold text-right">Auto Actual</th>
                <th className="px-2.5 py-2 font-semibold text-right">Manual Actual</th>
                <th className="px-2.5 py-2 font-semibold text-right">Actual Used</th>
                <th className="px-2.5 py-2 font-semibold text-right">Weight</th>
                <th className="px-2.5 py-2 font-semibold text-right">Score</th>
                <th className="px-2.5 py-2 font-semibold">Direction</th>
                <th className="px-2.5 py-2 font-semibold">Status</th>
                <th className="px-2.5 py-2 font-semibold">Remarks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {kpiEngine.kpiRows.map((k) => (
                <tr key={k.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-3 py-2 font-medium whitespace-nowrap">{k.dept}</td>
                  <td className="px-2.5 py-2 whitespace-nowrap text-slate-600 dark:text-slate-400">{k.role}</td>
                  <td className="px-2.5 py-2 max-w-[150px]">{k.kra}</td>
                  <td className="px-2.5 py-2 max-w-[230px]">
                    <div className="font-medium text-slate-900 dark:text-slate-100">{k.kpi}</div>
                    <div className="text-[10px] text-slate-500 line-clamp-2" title={k.measurementMethod}>{k.measurementMethod}</div>
                  </td>
                  <td className="px-2.5 py-2 text-right">
                    <input
                      type="number"
                      step="0.01"
                      disabled={!canEdit}
                      value={k.target}
                      onChange={(e) => updateFfKpiSetting(k.id, { target: Number(e.target.value) || 0 })}
                      className="w-16 text-right px-1.5 py-1 rounded border border-amber-300 bg-amber-50/70 dark:bg-amber-950/30 font-mono"
                    />
                  </td>
                  <td className="px-2.5 py-2 text-right font-mono text-slate-600 dark:text-slate-400">
                    {k.autoActual !== null ? `${(k.autoActual * 100).toFixed(1)}%` : '–'}
                    {k.dataPoints > 0 && <div className="text-[10px] text-slate-400">{k.dataPoints} pts</div>}
                  </td>
                  <td className="px-2.5 py-2 text-right">
                    <input
                      type="number"
                      step="0.01"
                      disabled={!canEdit}
                      placeholder="Auto"
                      value={k.manualActual ?? ''}
                      onChange={(e) =>
                        updateFfKpiSetting(k.id, {
                          manualActual: e.target.value === '' ? null : Number(e.target.value),
                        })
                      }
                      className="w-16 text-right px-1.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                    />
                  </td>
                  <td className="px-2.5 py-2 text-right font-mono font-semibold">
                    {k.actual !== null ? `${(k.actual * 100).toFixed(1)}%` : '–'}
                  </td>
                  <td className="px-2.5 py-2 text-right">
                    <input
                      type="number"
                      min="0"
                      disabled={!canEdit}
                      value={k.weight}
                      onChange={(e) => updateFfKpiSetting(k.id, { weight: Number(e.target.value) || 0 })}
                      className="w-14 text-right px-1.5 py-1 rounded border border-amber-300 bg-amber-50/70 dark:bg-amber-950/30 font-mono"
                    />
                  </td>
                  <td className="px-2.5 py-2 text-right font-mono font-semibold">
                    {k.score !== null ? k.score.toFixed(2) : '–'}
                  </td>
                  <td className="px-2.5 py-2">
                    <select
                      disabled={!canEdit}
                      value={k.direction}
                      onChange={(e) => updateFfKpiSetting(k.id, { direction: e.target.value })}
                      className="px-1.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-[11px]"
                    >
                      <option value="Higher is Better">Higher is Better</option>
                      <option value="Lower is Better">Lower is Better</option>
                    </select>
                  </td>
                  <td className="px-2.5 py-2"><FfStatusBadge status={k.performanceStatus} /></td>
                  <td className="px-2.5 py-2">
                    <input
                      disabled={!canEdit}
                      value={k.remarks || ''}
                      onChange={(e) => updateFfKpiSetting(k.id, { remarks: e.target.value })}
                      placeholder="Remarks..."
                      className="w-28 px-1.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                  </td>
                </tr>
              ))}
              <tr className="bg-slate-50 dark:bg-slate-950 font-semibold border-t border-slate-300 dark:border-slate-700">
                <td colSpan={7} className="px-3 py-2.5">Total Scorecard Summary ({kpiEngine.scoredWeight}/{kpiEngine.totalWeightAll} weight scored)</td>
                <td className="px-2.5 py-2.5 text-right font-mono">{kpiEngine.overallScorePct !== null ? `${(kpiEngine.overallScorePct * 100).toFixed(1)}%` : '–'}</td>
                <td className="px-2.5 py-2.5 text-right font-mono">{kpiEngine.totalWeightAll}</td>
                <td className="px-2.5 py-2.5 text-right font-mono">{kpiEngine.totalScore.toFixed(2)}</td>
                <td colSpan={3} className="px-2.5 py-2.5"><FfStatusBadge status={kpiEngine.overallPerformance} /></td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* SLA Parameters & KRA Guide (Incentive Bands excluded from Phase 1) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Configured SLA Parameters &amp; Operational Thresholds</h3>
            <p className="text-xs text-slate-500">Used live by Master Data / DSR and KPI SLA checks.</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-3 py-2 font-semibold">Parameter</th>
                  <th className="px-3 py-2 font-semibold text-right">Value</th>
                  <th className="px-3 py-2 font-semibold">Unit / Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {slaParameters.map((s) => (
                  <tr key={s.parameter}>
                    <td className="px-3 py-2 font-medium">{s.parameter}</td>
                    <td className="px-3 py-1.5 text-right">
                      <input
                        type="number"
                        step="0.5"
                        min="0"
                        disabled={!canEdit}
                        value={s.value}
                        onChange={(e) => updateSlaParameter(s.parameter, e.target.value)}
                        className="w-20 text-right px-2 py-1 rounded border border-amber-300 bg-amber-50/70 dark:bg-amber-950/30 font-mono"
                      />
                    </td>
                    <td className="px-3 py-2 text-[11px] text-slate-500">{s.unitSource}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="space-y-5">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 text-sm font-bold text-slate-900 dark:text-slate-100">
              KRA Guide – Main Objective &amp; Focus per Role
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {FF_KRA_GUIDE.map((g) => (
                <div key={g.team} className="p-3">
                  <div className="font-semibold text-slate-900 dark:text-slate-100">{g.team}</div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">{g.objective}</div>
                  <div className="text-[11px] text-blue-700 dark:text-blue-400 mt-0.5">Focus: {g.focus}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add New KPI Row to Settings" maxWidth="max-w-lg">
        <form onSubmit={handleAddKpi} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div><label className="block font-medium mb-1">Department *</label><input required value={newKpi.dept} onChange={(e) => setNewKpi((p) => ({ ...p, dept: e.target.value }))} className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" /></div>
            <div><label className="block font-medium mb-1">Role / Team</label><input value={newKpi.role} onChange={(e) => setNewKpi((p) => ({ ...p, role: e.target.value }))} className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" /></div>
          </div>
          <div><label className="block font-medium mb-1">KRA *</label><input required value={newKpi.kra} onChange={(e) => setNewKpi((p) => ({ ...p, kra: e.target.value }))} className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" /></div>
          <div><label className="block font-medium mb-1">KPI Description *</label><input required value={newKpi.kpi} onChange={(e) => setNewKpi((p) => ({ ...p, kpi: e.target.value }))} className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" /></div>
          <div><label className="block font-medium mb-1">Measurement Method</label><input value={newKpi.measurementMethod} onChange={(e) => setNewKpi((p) => ({ ...p, measurementMethod: e.target.value }))} className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" /></div>
          <div className="grid grid-cols-3 gap-3">
            <div><label className="block font-medium mb-1">Target</label><input type="number" step="0.01" value={newKpi.target} onChange={(e) => setNewKpi((p) => ({ ...p, target: e.target.value }))} className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono" /></div>
            <div><label className="block font-medium mb-1">Weight</label><input type="number" value={newKpi.weight} onChange={(e) => setNewKpi((p) => ({ ...p, weight: e.target.value }))} className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono" /></div>
            <div>
              <label className="block font-medium mb-1">Direction</label>
              <select value={newKpi.direction} onChange={(e) => setNewKpi((p) => ({ ...p, direction: e.target.value }))} className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
                <option value="Higher is Better">Higher is Better</option>
                <option value="Lower is Better">Lower is Better</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button type="button" onClick={() => setAddOpen(false)} className="px-3.5 py-1.5 rounded border border-slate-300 dark:border-slate-700">Cancel</button>
            <button type="submit" className="px-4 py-1.5 rounded bg-blue-700 text-white font-medium">Add KPI</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function FfIndirectExpensesTab({
  officeOverheads,
  jobIndirectExpenses,
  ffJobs,
  updateOfficeOverhead,
  addJobIndirectExpense,
  deleteJobIndirectExpense,
  canEdit = true,
}) {
  const [form, setForm] = useState({
    jobNo: '',
    expenseHead: 'Courier / Documentation',
    amount: '',
    remarks: '',
  });

  const jobMap = useMemo(() => new Map(ffJobs.map((j) => [j.jobNo, j])), [ffJobs]);

  const monthTotals = useMemo(() => {
    const map = {};
    FY_MONTHS.forEach((m) => {
      map[m.key] = officeOverheads.reduce((s, oh) => s + (Number(oh.monthly?.[m.key]) || 0), 0);
    });
    const fyGrand = Object.values(map).reduce((s, v) => s + v, 0);
    return { map, fyGrand };
  }, [officeOverheads]);

  const jobIndTotal = useMemo(
    () => (jobIndirectExpenses || []).reduce((s, e) => s + (Number(e.amount) || 0), 0),
    [jobIndirectExpenses]
  );

  const handleAddJobInd = (e) => {
    e.preventDefault();
    const res = addJobIndirectExpense(form);
    if (res?.ok) setForm({ jobNo: '', expenseHead: 'Courier / Documentation', amount: '', remarks: '' });
  };

  return (
    <div className="space-y-6">
      {/* Table 1: Office / Common Overheads (13 Heads x 12 FY Months) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Office / Common Overheads – Month-wise (FY Apr 2026 – Mar 2027)
          </h2>
          <p className="text-xs text-slate-500">
            Kept strictly separate from direct job purchases; flows into FF Dashboard &amp; Master View company Net Profit only.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs min-w-[1400px]">
            <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-3.5 py-2.5 font-semibold sticky left-0 bg-slate-50 dark:bg-slate-950">Expense Head (13)</th>
                {FY_MONTHS.map((m) => (
                  <th key={m.key} className="px-2 py-2.5 font-semibold text-right whitespace-nowrap">{m.label}</th>
                ))}
                <th className="px-3.5 py-2.5 font-semibold text-right">FY Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {officeOverheads.map((oh) => {
                const rowFy = FY_MONTHS.reduce((s, m) => s + (Number(oh.monthly?.[m.key]) || 0), 0);
                return (
                  <tr key={oh.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-3.5 py-2 font-medium sticky left-0 bg-white dark:bg-slate-900 whitespace-nowrap">{oh.expenseHead}</td>
                    {FY_MONTHS.map((m) => (
                      <td key={m.key} className="px-1.5 py-1.5 text-right">
                        <input
                          type="number"
                          min="0"
                          disabled={!canEdit}
                          value={oh.monthly?.[m.key] ?? 0}
                          onChange={(e) => updateOfficeOverhead(oh.id, m.key, e.target.value)}
                          className="w-20 text-right px-1.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-[11px]"
                        />
                      </td>
                    ))}
                    <td className="px-3.5 py-2 text-right font-mono font-semibold">{formatINR(rowFy, 0)}</td>
                  </tr>
                );
              })}
              <tr className="bg-amber-50/60 dark:bg-amber-950/30 font-semibold border-t border-slate-300 dark:border-slate-700">
                <td className="px-3.5 py-2.5 sticky left-0 bg-amber-50/90 dark:bg-amber-950/60">Total Office Overheads</td>
                {FY_MONTHS.map((m) => (
                  <td key={m.key} className="px-2 py-2.5 text-right font-mono text-amber-800 dark:text-amber-300">
                    {formatINR(monthTotals.map[m.key], 0)}
                  </td>
                ))}
                <td className="px-3.5 py-2.5 text-right font-mono text-amber-800 dark:text-amber-300">
                  {formatINR(monthTotals.fyGrand, 0)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Table 2: Job-level Indirect Expenses */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Job-level Indirect Expenses Log (e.g. Conveyance, Courier, Refreshments)
            </h3>
            <p className="text-xs text-slate-500">Total Job-level Indirect: {formatINR(jobIndTotal, 2)}</p>
          </div>
        </div>

        {canEdit && (
          <form onSubmit={handleAddJobInd} className="grid grid-cols-1 sm:grid-cols-5 gap-2.5 text-xs bg-slate-50 dark:bg-slate-950/50 p-3 rounded border border-slate-200 dark:border-slate-800">
            <select required value={form.jobNo} onChange={(e) => setForm((p) => ({ ...p, jobNo: e.target.value }))} className="px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono">
              <option value="">Select Job No (DSR) *</option>
              {ffJobs.map((j) => <option key={j.id} value={j.jobNo}>{j.jobNo} ({j.segment})</option>)}
            </select>
            <input required value={form.expenseHead} onChange={(e) => setForm((p) => ({ ...p, expenseHead: e.target.value }))} placeholder="Expense Head" className="px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
            <input type="number" step="0.01" min="0" required value={form.amount} onChange={(e) => setForm((p) => ({ ...p, amount: e.target.value }))} placeholder="Amount ₹ excl. GST *" className="px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono" />
            <input value={form.remarks} onChange={(e) => setForm((p) => ({ ...p, remarks: e.target.value }))} placeholder="Details / Remarks" className="px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
            <button type="submit" className="px-3 py-1.5 rounded bg-blue-700 hover:bg-blue-800 text-white font-medium">Add Job Indirect</button>
          </form>
        )}

        {(jobIndirectExpenses || []).length === 0 ? (
          <EmptyState title="No job-level indirect expenses recorded" description="Matches workbook baseline (₹0 across jobs). Add one above if incurred." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-3 py-2 font-semibold">Job No (DSR)</th>
                  <th className="px-3 py-2 font-semibold">Segment (Auto)</th>
                  <th className="px-3 py-2 font-semibold">Month (Auto)</th>
                  <th className="px-3 py-2 font-semibold">Expense Head</th>
                  <th className="px-3 py-2 font-semibold text-right">Amount (₹)</th>
                  <th className="px-3 py-2 font-semibold">Remarks</th>
                  {canEdit && <th className="px-3 py-2 font-semibold text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {jobIndirectExpenses.map((e) => {
                  const j = jobMap.get(e.jobNo);
                  const mq = getMonthAndQuarter(j?.jobDate);
                  return (
                    <tr key={e.id}>
                      <td className="px-3 py-2 font-mono font-semibold">{e.jobNo}</td>
                      <td className="px-3 py-2">{j?.segment || 'Unmatched'}</td>
                      <td className="px-3 py-2 font-mono">{mq.monthLabel}</td>
                      <td className="px-3 py-2">{e.expenseHead}</td>
                      <td className="px-3 py-2 text-right font-mono font-semibold">{formatINR(e.amount, 2)}</td>
                      <td className="px-3 py-2 text-slate-500">{e.remarks || '—'}</td>
                      {canEdit && (
                        <td className="px-3 py-2 text-right">
                          <button type="button" onClick={() => deleteJobIndirectExpense(e.id)} className="text-rose-600 hover:text-rose-700 p-1">
                            <IconTrash className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export function FfIncentiveTab({
  kpiEngine,
  incentiveBands,
  periodLabel,
  updateFfIncentive,
  canEdit = true,
}) {
  const { incentiveRows } = kpiEngine;
  const totalBase = incentiveRows.reduce((s, r) => s + r.baseAmt, 0);
  const totalFinal = incentiveRows.reduce((s, r) => s + (r.finalIncentive || 0), 0);

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Incentive – Team / Employee Payout Calculation ({periodLabel})
          </h2>
          <p className="text-xs text-slate-500">
            Enter Base Incentive Amount (₹). Total KPI Score %, Performance Level, and Payout % evaluate dynamically from KPI Settings &amp; Score Bands.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs min-w-[960px]">
            <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-3.5 py-2.5 font-semibold">Employee / Team</th>
                <th className="px-3 py-2.5 font-semibold">Department</th>
                <th className="px-3 py-2.5 font-semibold">Review Period</th>
                <th className="px-3 py-2.5 font-semibold text-right">Base Incentive Amount (₹)</th>
                <th className="px-3 py-2.5 font-semibold text-right">Total KPI Score %</th>
                <th className="px-3 py-2.5 font-semibold">Performance Level</th>
                <th className="px-3 py-2.5 font-semibold text-right">Payout %</th>
                <th className="px-3 py-2.5 font-semibold text-right">Final Incentive (₹)</th>
                <th className="px-3 py-2.5 font-semibold">Remarks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {incentiveRows.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="px-3.5 py-2.5 font-semibold">{r.team}</td>
                  <td className="px-3 py-2.5">{r.dept}</td>
                  <td className="px-3 py-2.5 text-slate-500">{periodLabel}</td>
                  <td className="px-3 py-2 text-right">
                    <input
                      type="number"
                      min="0"
                      disabled={!canEdit}
                      value={r.baseAmount}
                      onChange={(e) => updateFfIncentive(r.id, { baseAmount: Number(e.target.value) || 0 })}
                      className="w-28 text-right px-2 py-1 rounded border border-amber-300 bg-amber-50/70 dark:bg-amber-950/30 font-mono"
                    />
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono">
                    {r.scorePct !== null ? `${(r.scorePct * 100).toFixed(1)}%` : '—'}
                  </td>
                  <td className="px-3 py-2.5"><FfStatusBadge status={r.performanceLevel} /></td>
                  <td className="px-3 py-2.5 text-right font-mono">
                    {r.payoutPct !== null ? `${(r.payoutPct * 100).toFixed(0)}%` : '—'}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono font-bold text-emerald-700 dark:text-emerald-400">
                    {r.finalIncentive !== null ? formatINR(r.finalIncentive, 0) : '—'}
                  </td>
                  <td className="px-3 py-2">
                    <input
                      disabled={!canEdit}
                      value={r.remarks || ''}
                      onChange={(e) => updateFfIncentive(r.id, { remarks: e.target.value })}
                      placeholder="Remarks..."
                      className="w-36 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                  </td>
                </tr>
              ))}
              <tr className="bg-slate-50 dark:bg-slate-950 font-semibold border-t border-slate-300 dark:border-slate-700">
                <td colSpan={3} className="px-3.5 py-2.5">Total Team Incentive</td>
                <td className="px-3 py-2.5 text-right font-mono">{formatINR(totalBase, 0)}</td>
                <td colSpan={3} />
                <td className="px-3 py-2.5 text-right font-mono text-emerald-700 dark:text-emerald-400">{formatINR(totalFinal, 0)}</td>
                <td />
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Reference Score Bands Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 text-xs">
        <h3 className="font-semibold text-slate-900 dark:text-slate-100 mb-2">Active Payout Multipliers (Configurable on KPI Settings)</h3>
        <div className="flex flex-wrap gap-3">
          {incentiveBands.map((b, i) => (
            <div key={i} className="px-3 py-2 rounded border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40">
              <span className="font-semibold">{b.performance}:</span> {b.scoreRange} → <span className="font-mono font-bold">{(Number(b.payoutPct) * 100).toFixed(0)}%</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
