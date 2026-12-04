import React, { useEffect, useId, useState } from 'react';
import { formatINR } from '../utils/formatters.js';

// Native SVG & CSS Charts — zero external chart libraries

export function ImportExportComparisonChart({ importCount, exportCount, importBilling, exportBilling, onSelectType }) {
  const [hovered, setHovered] = useState(null);
  const rawUid = useId().replace(/[^a-zA-Z0-9_-]/g, '');

  const total = importCount + exportCount || 1;
  const impPct = Math.round((importCount / total) * 100);
  const expPct = 100 - impPct;

  const rawMax = Math.max(importCount, exportCount, 4);
  const stepUnit = rawMax > 500 ? 100 : rawMax > 100 ? 25 : rawMax > 20 ? 10 : 2;
  const yMax = Math.max(4, Math.ceil((rawMax * 1.15) / stepUnit) * stepUnit);

  const plotTop = 24;
  const plotH = 124;
  const base = plotTop + plotH;
  const impH = importCount > 0 ? Math.max(8, Math.round((importCount / yMax) * plotH)) : 4;
  const expH = exportCount > 0 ? Math.max(8, Math.round((exportCount / yMax) * plotH)) : 4;

  const impGradId = `impColGrad-${rawUid}`;
  const expGradId = `expColGrad-${rawUid}`;
  const ratioText =
    importCount > 0 && exportCount > 0
      ? exportCount >= importCount
        ? `1 : ${(exportCount / importCount).toFixed(1)}`
        : `${(importCount / exportCount).toFixed(1)} : 1`
      : '—';

  return (
    <div className="flex flex-col h-full justify-between gap-3.5">
      {/* Colorful Segment Selector Cards */}
      <div className="grid grid-cols-2 gap-3 pt-0.5">
        <button
          type="button"
          onClick={() => onSelectType?.('Import')}
          onMouseEnter={() => setHovered('Import')}
          onMouseLeave={() => setHovered(null)}
          className={`text-left p-3 rounded-xl border transition-all bg-gradient-to-br from-cyan-50/90 via-sky-50/40 to-white dark:from-cyan-950/40 dark:via-slate-900 dark:to-slate-900 ${
            hovered === 'Import'
              ? 'border-cyan-400 ring-2 ring-cyan-400/25 shadow-sm'
              : 'border-cyan-200/80 dark:border-cyan-900/60 hover:border-cyan-400'
          }`}
        >
          <div className="flex items-center justify-between gap-1.5">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-cyan-800 dark:text-cyan-300">
              <span className="w-2 h-2 rounded-full bg-gradient-to-br from-cyan-400 to-blue-600" />
              Import Jobs
            </span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold font-mono bg-cyan-100 text-cyan-800 dark:bg-cyan-900/60 dark:text-cyan-200">
              {impPct}%
            </span>
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {importCount}
          </div>
          <div className="mt-0.5 text-[11px] font-medium text-cyan-700/80 dark:text-cyan-400/80">
            {impPct}% share{importBilling !== null && importBilling !== undefined ? ` · ${formatINR(importBilling)}` : ' · Click register →'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onSelectType?.('Export')}
          onMouseEnter={() => setHovered('Export')}
          onMouseLeave={() => setHovered(null)}
          className={`text-left p-3 rounded-xl border transition-all bg-gradient-to-br from-indigo-50/90 via-violet-50/40 to-white dark:from-indigo-950/40 dark:via-slate-900 dark:to-slate-900 ${
            hovered === 'Export'
              ? 'border-violet-400 ring-2 ring-violet-400/25 shadow-sm'
              : 'border-violet-200/80 dark:border-violet-900/60 hover:border-violet-400'
          }`}
        >
          <div className="flex items-center justify-between gap-1.5">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-violet-800 dark:text-violet-300">
              <span className="w-2 h-2 rounded-full bg-gradient-to-br from-indigo-400 to-violet-600" />
              Export Jobs
            </span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold font-mono bg-violet-100 text-violet-800 dark:bg-violet-900/60 dark:text-violet-200">
              {expPct}%
            </span>
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {exportCount}
          </div>
          <div className="mt-0.5 text-[11px] font-medium text-violet-700/80 dark:text-violet-400/80">
            {expPct}% share{exportBilling !== null && exportBilling !== undefined ? ` · ${formatINR(exportBilling)}` : ' · Click register →'}
          </div>
        </button>
      </div>

      {/* Graphic Gradient Bar Comparison Plot */}
      <div className="rounded-xl bg-gradient-to-b from-slate-50/70 to-white dark:from-slate-950/60 dark:to-slate-900/40 border border-slate-100 dark:border-slate-800/80 p-2">
        <svg viewBox="0 0 340 176" className="w-full h-44 overflow-visible" role="img" aria-label="Import versus Export Jobs comparison chart">
          <defs>
            <linearGradient id={impGradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#06B6D4" />
              <stop offset="55%" stopColor="#2563EB" />
              <stop offset="100%" stopColor="#1D4ED8" />
            </linearGradient>
            <linearGradient id={expGradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#C084FC" />
              <stop offset="50%" stopColor="#7C3AED" />
              <stop offset="100%" stopColor="#4F46E5" />
            </linearGradient>
          </defs>

          {[0, 0.25, 0.5, 0.75, 1].map((t, i) => {
            const y = base - t * plotH;
            return (
              <g key={i}>
                <line
                  x1="40"
                  y1={y}
                  x2="322"
                  y2={y}
                  className="stroke-slate-200 dark:stroke-slate-800"
                  strokeWidth="1"
                  strokeDasharray={t === 0 ? undefined : '4 4'}
                />
                <text x="34" y={y + 3.5} textAnchor="end" className="fill-slate-400 text-[10px] font-mono">
                  {Math.round(yMax * t)}
                </text>
              </g>
            );
          })}

          {/* Import Track & Gradient Bar */}
          <g
            onMouseEnter={() => setHovered('Import')}
            onMouseLeave={() => setHovered(null)}
            onClick={() => onSelectType?.('Import')}
            className="cursor-pointer"
          >
            <rect x="82" y={plotTop} width="70" height={plotH} rx="8" className="fill-cyan-50/70 dark:fill-slate-800/40" />
            <rect
              x="82"
              y={base - impH}
              width="70"
              height={impH}
              rx="8"
              fill={`url(#${impGradId})`}
              opacity={hovered && hovered !== 'Import' ? 0.55 : 1}
              className="transition-all"
            />
            <g transform={`translate(117, ${Math.max(11, base - impH - 12)})`}>
              <rect x="-26" y="-9" width="52" height="16" rx="8" fill="#FFFFFF" stroke="#06B6D4" strokeWidth="1.2" />
              <text x="0" y="2" textAnchor="middle" className="fill-cyan-800 text-[10px] font-bold font-mono">
                {importCount}
              </text>
            </g>
            <text x="117" y="166" textAnchor="middle" className="fill-slate-700 dark:fill-slate-300 text-[11px] font-semibold">
              Import
            </text>
          </g>

          {/* Export Track & Gradient Bar */}
          <g
            onMouseEnter={() => setHovered('Export')}
            onMouseLeave={() => setHovered(null)}
            onClick={() => onSelectType?.('Export')}
            className="cursor-pointer"
          >
            <rect x="196" y={plotTop} width="70" height={plotH} rx="8" className="fill-violet-50/70 dark:fill-slate-800/40" />
            <rect
              x="196"
              y={base - expH}
              width="70"
              height={expH}
              rx="8"
              fill={`url(#${expGradId})`}
              opacity={hovered && hovered !== 'Export' ? 0.55 : 1}
              className="transition-all"
            />
            <g transform={`translate(231, ${Math.max(11, base - expH - 12)})`}>
              <rect x="-26" y="-9" width="52" height="16" rx="8" fill="#FFFFFF" stroke="#7C3AED" strokeWidth="1.2" />
              <text x="0" y="2" textAnchor="middle" className="fill-violet-800 text-[10px] font-bold font-mono">
                {exportCount}
              </text>
            </g>
            <text x="231" y="166" textAnchor="middle" className="fill-slate-700 dark:fill-slate-300 text-[11px] font-semibold">
              Export
            </text>
          </g>
        </svg>
      </div>

      {/* Gradient Proportion Strip & Ratio Pill */}
      <div className="space-y-1.5">
        <div className="h-3 w-full rounded-full overflow-hidden bg-slate-100 dark:bg-slate-800 flex p-0.5 gap-0.5">
          {impPct > 0 && (
            <div
              style={{ width: `${impPct}%` }}
              className="h-full rounded-l-full bg-gradient-to-r from-cyan-500 to-blue-600 transition-all"
            />
          )}
          {expPct > 0 && (
            <div
              style={{ width: `${expPct}%` }}
              className="h-full rounded-r-full bg-gradient-to-r from-indigo-500 to-violet-600 transition-all"
            />
          )}
        </div>
        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <span className="w-2.5 h-2.5 rounded-xs bg-gradient-to-br from-cyan-400 to-blue-600" />
            Import ({impPct}%)
          </span>
          <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 font-mono text-[10px] font-semibold text-slate-700 dark:text-slate-300">
            Ratio {ratioText}
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium">
            <span className="w-2.5 h-2.5 rounded-xs bg-gradient-to-br from-indigo-400 to-violet-600" />
            Export ({expPct}%)
          </span>
        </div>
      </div>
    </div>
  );
}

function buildSmoothTrendPath(points, minY, maxY) {
  if (!points || points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  const clampY = (val) => Math.max(minY, Math.min(maxY, val));
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = clampY(p1.y + (p2.y - p0.y) / 6);
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = clampY(p2.y - (p3.y - p1.y) / 6);
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

export function MonthlyJobTrendsChart({ data, resetVersion = 0, lockedSeries = null }) {
  const [hoverIdx, setHoverIdx] = useState(null);
  const [seriesMode, setSeriesMode] = useState(lockedSeries || 'all'); // 'all' | 'import' | 'export'
  const rawUid = useId().replace(/[^a-zA-Z0-9_-]/g, '');

  useEffect(() => {
    setSeriesMode(lockedSeries || 'all');
  }, [lockedSeries]);

  useEffect(() => {
    if (resetVersion > 0) {
      setHoverIdx(null);
      setSeriesMode(lockedSeries || 'all');
    }
  }, [resetVersion, lockedSeries]);

  if (!data || data.length === 0) {
    return <p className="text-xs text-slate-500 py-8 text-center">No data found for the selected filters.</p>;
  }

  const getMetricValue = (d) =>
    seriesMode === 'import' ? d.imports : seriesMode === 'export' ? d.exports : d.total;

  const rawMax = Math.max(
    ...data.map((d) =>
      seriesMode === 'import' ? d.imports : seriesMode === 'export' ? d.exports : Math.max(d.imports, d.exports, d.total)
    ),
    4
  );
  const stepUnit = rawMax > 500 ? 100 : rawMax > 100 ? 25 : rawMax > 20 ? 10 : 2;
  const yMax = Math.max(4, Math.ceil((rawMax * 1.1) / stepUnit) * stepUnit);

  const chartW = 580;
  const chartH = 228;
  const padL = 40;
  const padR = 18;
  const padT = 22;
  const padB = 34;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;
  const base = padT + plotH;
  const groupW = plotW / data.length;

  const getY = (val) => padT + plotH - (Math.max(0, val) / yMax) * plotH;

  const curvePts = data.map((d, i) => ({
    x: padL + i * groupW + groupW / 2,
    y: getY(getMetricValue(d)),
  }));
  const smoothLinePath = buildSmoothTrendPath(curvePts, padT, base);
  const smoothAreaPath =
    curvePts.length > 0
      ? `${smoothLinePath} L ${curvePts[curvePts.length - 1].x.toFixed(1)} ${base} L ${curvePts[0].x.toFixed(1)} ${base} Z`
      : '';

  const totalImports = data.reduce((s, d) => s + (d.imports || 0), 0);
  const totalExports = data.reduce((s, d) => s + (d.exports || 0), 0);
  const peakEntry = data.reduce((best, cur) => (getMetricValue(cur) > getMetricValue(best) ? cur : best), data[0]);
  const lastIdx = data.length - 1;
  const latest = data[lastIdx];
  const prev = data[lastIdx - 1];
  const momDelta =
    prev && getMetricValue(prev) > 0
      ? (((getMetricValue(latest) - getMetricValue(prev)) / getMetricValue(prev)) * 100).toFixed(0)
      : null;

  const impGradId = `impGrad-${rawUid}`;
  const expGradId = `expGrad-${rawUid}`;
  const areaGradId = `areaGrad-${rawUid}`;
  const lineGradId = `lineGrad-${rawUid}`;

  const activeDatum = hoverIdx !== null && data[hoverIdx] ? data[hoverIdx] : latest;
  const activeColor = seriesMode === 'import' ? '#0284C7' : seriesMode === 'export' ? '#7C3AED' : '#10B981';

  return (
    <div className="space-y-3">
      {/* Interactive Top Control & Telemetry Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        {lockedSeries ? (
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-900 text-white dark:bg-blue-600 font-medium shadow-xs">
            <span className={`w-2 h-2 rounded-full ${lockedSeries === 'import' ? 'bg-cyan-400' : 'bg-violet-400'}`} />
            <span>{lockedSeries === 'import' ? 'Import Monthly Volume' : 'Export Monthly Volume'}</span>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'all', label: 'All Volume', dot: 'bg-emerald-500' },
              { id: 'import', label: 'Import Only', dot: 'bg-cyan-500' },
              { id: 'export', label: 'Export Only', dot: 'bg-violet-500' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSeriesMode(opt.id)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-medium transition-all border ${
                  seriesMode === opt.id
                    ? 'bg-slate-900 text-white border-slate-900 dark:bg-blue-600 dark:border-blue-600 shadow-xs'
                    : 'bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-blue-400'
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${opt.dot}`} />
                <span>{opt.label}</span>
              </button>
            ))}
          </div>
        )}

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/80 text-[11px] font-semibold">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
            </span>
            Live View
          </span>
          <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-800 text-[11px] font-mono font-semibold">
            Peak: {peakEntry.label} ({getMetricValue(peakEntry)})
          </span>
        </div>
      </div>

      {/* Live Focus Telemetry Readout Banner */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-gradient-to-r from-slate-50 via-blue-50/50 to-emerald-50/40 dark:from-slate-950 dark:via-slate-900 dark:to-slate-900 border border-slate-200/80 dark:border-slate-800 text-xs">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-slate-800 dark:text-slate-100">
            {hoverIdx !== null ? 'Selected Month:' : 'Latest Month:'}{' '}
            <span className="text-blue-700 dark:text-blue-400 font-mono">{activeDatum.label}</span>
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-3 font-mono tabular-nums text-[11px]">
          {lockedSeries !== 'export' && (
            <span className="inline-flex items-center gap-1 text-sky-700 dark:text-sky-400 font-semibold">
              <span className="w-2 h-2 rounded-xs bg-gradient-to-b from-cyan-400 to-blue-600" />
              Imp: {activeDatum.imports}
            </span>
          )}
          {lockedSeries !== 'import' && (
            <span className="inline-flex items-center gap-1 text-violet-700 dark:text-violet-400 font-semibold">
              <span className="w-2 h-2 rounded-xs bg-gradient-to-b from-indigo-400 to-violet-600" />
              Exp: {activeDatum.exports}
            </span>
          )}
          <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-bold">
            <span className="w-2.5 h-0.5 bg-emerald-500 rounded-full" />
            Total: {activeDatum.total}
          </span>
        </div>
      </div>

      {/* Interactive Gradient SVG Chart */}
      <div className="relative rounded-xl bg-gradient-to-b from-slate-50/50 to-white dark:from-slate-950/60 dark:to-slate-900/40 border border-slate-100 dark:border-slate-800/80 p-2">
        <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full h-56 overflow-visible" role="img" aria-label="Monthly Import and Export Job Trends">
          <defs>
            <linearGradient id={impGradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#06B6D4" />
              <stop offset="55%" stopColor="#2563EB" />
              <stop offset="100%" stopColor="#1E3A8A" />
            </linearGradient>
            <linearGradient id={expGradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#A855F7" />
              <stop offset="50%" stopColor="#6366F1" />
              <stop offset="100%" stopColor="#4338CA" />
            </linearGradient>
            <linearGradient id={areaGradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={activeColor} stopOpacity="0.28" />
              <stop offset="75%" stopColor={activeColor} stopOpacity="0.06" />
              <stop offset="100%" stopColor={activeColor} stopOpacity="0.0" />
            </linearGradient>
            <linearGradient id={lineGradId} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor={seriesMode === 'export' ? '#8B5CF6' : seriesMode === 'import' ? '#06B6D4' : '#10B981'} />
              <stop offset="100%" stopColor={seriesMode === 'export' ? '#EC4899' : seriesMode === 'import' ? '#2563EB' : '#06B6D4'} />
            </linearGradient>
          </defs>

          {/* Horizontal Dashed Gridlines */}
          {[0, 0.25, 0.5, 0.75, 1].map((t, i) => {
            const y = padT + plotH * (1 - t);
            return (
              <g key={i}>
                <line
                  x1={padL}
                  y1={y}
                  x2={chartW - padR}
                  y2={y}
                  className="stroke-slate-200 dark:stroke-slate-800"
                  strokeWidth="1"
                  strokeDasharray={t === 0 ? undefined : '4 4'}
                />
                <text x={padL - 8} y={y + 3.5} textAnchor="end" className="fill-slate-400 text-[10px] font-mono">
                  {Math.round(yMax * t)}
                </text>
              </g>
            );
          })}

          {/* Soft Area Fill Under Smooth Trend Curve */}
          {smoothAreaPath && <path d={smoothAreaPath} fill={`url(#${areaGradId})`} />}

          {/* Month Bars + Hover Crosshair Hit Areas */}
          {data.map((d, i) => {
            const cx = padL + i * groupW + groupW / 2;
            const singleBarW = Math.max(2.5, Math.min(26, groupW * 0.48));
            const dualBarW = Math.max(2, Math.min(18, groupW * 0.3));
            const labelStep = data.length > 20 ? Math.ceil(data.length / 7) : data.length > 10 ? Math.ceil(data.length / 8) : 1;
            const showLabel = data.length <= 10 || i % labelStep === 0 || i === data.length - 1 || isHovered;
            const impY = getY(d.imports);
            const expY = getY(d.exports);
            const isHovered = hoverIdx === i;

            return (
              <g
                key={d.key}
                onMouseEnter={() => setHoverIdx(i)}
                onMouseLeave={() => setHoverIdx(null)}
                onClick={() => setHoverIdx((prev) => (prev === i ? null : i))}
                className="cursor-pointer"
              >
                {/* Invisible full-column hit target */}
                <rect
                  x={padL + i * groupW}
                  y={padT}
                  width={groupW}
                  height={plotH + padB}
                  fill="transparent"
                />

                {/* Highlight Column Backdrop + Crosshair Line */}
                {isHovered && (
                  <>
                    <rect
                      x={padL + i * groupW + 3}
                      y={padT}
                      width={Math.max(4, groupW - 6)}
                      height={plotH}
                      className="fill-indigo-500/8 dark:fill-indigo-400/10"
                      rx="6"
                    />
                    <line
                      x1={cx}
                      y1={padT}
                      x2={cx}
                      y2={base}
                      stroke={activeColor}
                      strokeWidth="1.2"
                      strokeDasharray="3 3"
                      opacity="0.7"
                    />
                  </>
                )}

                {seriesMode === 'all' && (
                  <>
                    <rect
                      x={cx - dualBarW - 2}
                      y={impY}
                      width={dualBarW}
                      height={Math.max(3, base - impY)}
                      rx="3"
                      fill={`url(#${impGradId})`}
                      opacity={hoverIdx !== null && !isHovered ? 0.6 : 1}
                    />
                    <rect
                      x={cx + 2}
                      y={expY}
                      width={dualBarW}
                      height={Math.max(3, base - expY)}
                      rx="3"
                      fill={`url(#${expGradId})`}
                      opacity={hoverIdx !== null && !isHovered ? 0.6 : 1}
                    />
                  </>
                )}

                {seriesMode === 'import' && (
                  <rect
                    x={cx - singleBarW / 2}
                    y={impY}
                    width={singleBarW}
                    height={Math.max(3, base - impY)}
                    rx="4"
                    fill={`url(#${impGradId})`}
                    opacity={hoverIdx !== null && !isHovered ? 0.6 : 1}
                  />
                )}

                {seriesMode === 'export' && (
                  <rect
                    x={cx - singleBarW / 2}
                    y={expY}
                    width={singleBarW}
                    height={Math.max(3, base - expY)}
                    rx="4"
                    fill={`url(#${expGradId})`}
                    opacity={hoverIdx !== null && !isHovered ? 0.6 : 1}
                  />
                )}

                {/* X-Axis Period Label */}
                {showLabel && (
                  <text
                    x={cx}
                    y={chartH - 10}
                    textAnchor="middle"
                    className={`text-[10.5px] font-medium ${
                      isHovered ? 'fill-blue-700 dark:fill-blue-400 font-bold' : 'fill-slate-600 dark:fill-slate-400'
                    }`}
                  >
                    {d.label}
                  </text>
                )}
              </g>
            );
          })}

          {/* Glowing Smooth Curve Line */}
          {smoothLinePath && (
            <path
              d={smoothLinePath}
              fill="none"
              stroke={`url(#${lineGradId})`}
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Data Nodes + Value Callouts + Live Pulse Dot on Latest Month */}
          {data.map((d, i) => {
            const cx = curvePts[i].x;
            const cy = curvePts[i].y;
            const val = getMetricValue(d);
            const isHovered = hoverIdx === i;
            const isLatest = i === lastIdx;

            return (
              <g
                key={`node-${d.key}`}
                onMouseEnter={() => setHoverIdx(i)}
                onMouseLeave={() => setHoverIdx(null)}
                className="cursor-pointer"
              >
                {isLatest && (
                  <circle cx={cx} cy={cy} r="8" fill={activeColor} opacity="0.22">
                    <animate attributeName="r" values="5;12;5" dur="2.2s" repeatCount="indefinite" />
                    <animate attributeName="opacity" values="0.35;0;0.35" dur="2.2s" repeatCount="indefinite" />
                  </circle>
                )}
                <circle
                  cx={cx}
                  cy={cy}
                  r={isHovered ? 5.5 : isLatest ? 4.5 : 3.5}
                  fill={activeColor}
                  stroke="#ffffff"
                  strokeWidth="2"
                />
                {(isHovered || isLatest || val === getMetricValue(peakEntry)) && (
                  <g transform={`translate(${cx}, ${Math.max(12, cy - 11)})`}>
                    <rect
                      x="-20"
                      y="-10"
                      width="40"
                      height="15"
                      rx="7"
                      fill={isHovered ? '#0F172A' : '#FFFFFF'}
                      stroke={activeColor}
                      strokeWidth="1"
                    />
                    <text
                      x="0"
                      y="0.5"
                      textAnchor="middle"
                      className={`text-[9.5px] font-mono font-bold ${
                        isHovered ? 'fill-white' : 'fill-slate-800'
                      }`}
                    >
                      {val}
                    </text>
                  </g>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Bottom Color Metric Pills */}
      <div className={`grid gap-2 text-[11px] ${lockedSeries ? 'grid-cols-2' : 'grid-cols-3'}`}>
        {lockedSeries !== 'export' && (
          <div className="rounded-lg px-2.5 py-1.5 bg-cyan-50/70 dark:bg-cyan-950/30 border border-cyan-200/70 dark:border-cyan-900/50 flex items-center justify-between">
            <span className="text-cyan-800 dark:text-cyan-300 font-medium">Import Sum</span>
            <span className="font-mono font-bold text-cyan-900 dark:text-cyan-200">{totalImports}</span>
          </div>
        )}
        {lockedSeries !== 'import' && (
          <div className="rounded-lg px-2.5 py-1.5 bg-violet-50/70 dark:bg-violet-950/30 border border-violet-200/70 dark:border-violet-900/50 flex items-center justify-between">
            <span className="text-violet-800 dark:text-violet-300 font-medium">Export Sum</span>
            <span className="font-mono font-bold text-violet-900 dark:text-violet-200">{totalExports}</span>
          </div>
        )}
        <div className="rounded-lg px-2.5 py-1.5 bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900/50 flex items-center justify-between">
          <span className="text-emerald-800 dark:text-emerald-300 font-medium">Latest vs Prev</span>
          <span className="font-mono font-bold text-emerald-900 dark:text-emerald-200">
            {momDelta !== null ? `${Number(momDelta) >= 0 ? '+' : ''}${momDelta}%` : latest.label}
          </span>
        </div>
      </div>
    </div>
  );
}

const STATUS_THEMES = {
  Completed: {
    idKey: 'completed',
    start: '#34D399',
    end: '#059669',
    solid: '#10B981',
    badge: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
    activeRing: 'border-emerald-400 bg-emerald-50/70 dark:bg-emerald-950/30 ring-2 ring-emerald-400/20',
  },
  Closed: {
    idKey: 'closed',
    start: '#34D399',
    end: '#059669',
    solid: '#10B981',
    badge: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
    activeRing: 'border-emerald-400 bg-emerald-50/70 dark:bg-emerald-950/30 ring-2 ring-emerald-400/20',
  },
  'In Progress': {
    idKey: 'inprogress',
    start: '#38BDF8',
    end: '#2563EB',
    solid: '#3B82F6',
    badge: 'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300',
    activeRing: 'border-sky-400 bg-sky-50/70 dark:bg-sky-950/30 ring-2 ring-sky-400/20',
  },
  Open: {
    idKey: 'open',
    start: '#38BDF8',
    end: '#2563EB',
    solid: '#3B82F6',
    badge: 'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300',
    activeRing: 'border-sky-400 bg-sky-50/70 dark:bg-sky-950/30 ring-2 ring-sky-400/20',
  },
  'Customs Pending': {
    idKey: 'pending',
    start: '#FBBF24',
    end: '#D97706',
    solid: '#F59E0B',
    badge: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
    activeRing: 'border-amber-400 bg-amber-50/70 dark:bg-amber-950/30 ring-2 ring-amber-400/20',
  },
  Pending: {
    idKey: 'pending-only',
    start: '#FBBF24',
    end: '#D97706',
    solid: '#F59E0B',
    badge: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
    activeRing: 'border-amber-400 bg-amber-50/70 dark:bg-amber-950/30 ring-2 ring-amber-400/20',
  },
  Delayed: {
    idKey: 'delayed',
    start: '#FB7185',
    end: '#E11D48',
    solid: '#F43F5E',
    badge: 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300',
    activeRing: 'border-rose-400 bg-rose-50/70 dark:bg-rose-950/30 ring-2 ring-rose-400/20',
  },
  Hold: {
    idKey: 'hold',
    start: '#94A3B8',
    end: '#475569',
    solid: '#64748B',
    badge: 'bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-300',
    activeRing: 'border-slate-400 bg-slate-100/70 dark:bg-slate-800/50 ring-2 ring-slate-400/20',
  },
};

export function StatusDistributionDonut({ items, onSelectStatus, activeStatus = 'All' }) {
  const [hovered, setHovered] = useState(null);
  const rawUid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const total = items.reduce((acc, it) => acc + it.count, 0);

  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  let cumulative = 0;

  const focusedStatus = hovered || (activeStatus && activeStatus !== 'All' ? activeStatus : null);
  const focusedItem = focusedStatus ? items.find((i) => i.status === focusedStatus) : null;
  const focusedPct = focusedItem && total > 0 ? Math.round((focusedItem.count / total) * 100) : null;

  return (
    <div className="@container w-full">
      {/* Adaptive Graphic Donut + Breakdown Cards (stacks cleanly on narrow cards, side-by-side on wide cards) */}
      <div className="flex flex-col @[430px]:flex-row items-center gap-4 @[430px]:gap-5">
        <div className="relative shrink-0 p-2 rounded-2xl bg-gradient-to-br from-slate-50 via-white to-blue-50/40 dark:from-slate-950 dark:via-slate-900 dark:to-slate-900 border border-slate-100 dark:border-slate-800/80">
          <svg viewBox="0 0 160 160" className="w-36 h-36 @[430px]:w-40 @[430px]:h-40 -rotate-90 overflow-visible" role="img" aria-label="Job Status Distribution Donut Chart">
            <defs>
              {Object.values(STATUS_THEMES).map((t) => (
                <linearGradient key={t.idKey} id={`stGrad-${t.idKey}-${rawUid}`} x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor={t.start} />
                  <stop offset="100%" stopColor={t.end} />
                </linearGradient>
              ))}
            </defs>

            <circle cx="80" cy="80" r={radius} fill="none" className="stroke-slate-100 dark:stroke-slate-800" strokeWidth="20" />
            {total > 0 &&
              items.map((item) => {
                const frac = item.count / total;
                const dash = frac * circumference;
                const offset = -cumulative * circumference;
                cumulative += frac;
                const theme = STATUS_THEMES[item.status] || STATUS_THEMES.Hold;
                const isFocused = focusedStatus === item.status;
                return (
                  <circle
                    key={item.status}
                    cx="80"
                    cy="80"
                    r={radius}
                    fill="none"
                    stroke={`url(#stGrad-${theme.idKey}-${rawUid})`}
                    strokeWidth={isFocused ? 23 : 19}
                    strokeDasharray={`${Math.max(0, dash - 1.5)} ${circumference - Math.max(0, dash - 1.5)}`}
                    strokeDashoffset={offset}
                    opacity={focusedStatus && !isFocused ? 0.35 : 1}
                    className="cursor-pointer transition-all"
                    onMouseEnter={() => setHovered(item.status)}
                    onMouseLeave={() => setHovered(null)}
                    onClick={() => onSelectStatus?.(item.status)}
                  />
                );
              })}
          </svg>

          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none px-3 text-center">
            <span className="text-xl @[430px]:text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 leading-none">
              {focusedItem ? focusedItem.count : total}
            </span>
            <span className="mt-1 text-[10px] @[430px]:text-[10.5px] font-semibold text-slate-600 dark:text-slate-300 truncate max-w-[84px]">
              {focusedStatus || 'Total Jobs'}
            </span>
            {focusedPct !== null && (
              <span className="mt-0.5 px-1.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-[9.5px] font-mono font-bold text-slate-700 dark:text-slate-200">
                {focusedPct}% share
              </span>
            )}
          </div>
        </div>

        {/* Clean Graphic Status Breakdown Rows (2x2 grid when stacked, column list when wide) */}
        <div className="w-full min-w-0 flex-1 grid grid-cols-1 @[290px]:grid-cols-2 @[430px]:grid-cols-1 gap-2">
          {items.map((item) => {
            const pct = total > 0 ? Math.round((item.count / total) * 100) : 0;
            const theme = STATUS_THEMES[item.status] || STATUS_THEMES.Hold;
            const isSelected = activeStatus === item.status || hovered === item.status;
            return (
              <button
                key={item.status}
                type="button"
                onClick={() => onSelectStatus?.(item.status)}
                onMouseEnter={() => setHovered(item.status)}
                onMouseLeave={() => setHovered(null)}
                className={`w-full min-w-0 rounded-xl border px-2.5 py-2 text-left transition-all ${
                  isSelected
                    ? theme.activeRing
                    : 'border-slate-100 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-900/50 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5 text-xs min-w-0">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-100 min-w-0 truncate">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ background: `linear-gradient(135deg, ${theme.start}, ${theme.end})` }}
                    />
                    <span className="truncate">{item.status}</span>
                  </span>
                  <div className="flex items-center gap-1 shrink-0 font-mono tabular-nums">
                    <span className="text-xs font-bold text-slate-900 dark:text-slate-100">{item.count}</span>
                    <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${theme.badge}`}>{pct}%</span>
                  </div>
                </div>
                <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-200/70 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${Math.max(pct, item.count > 0 ? 3 : 0)}%`,
                      background: `linear-gradient(90deg, ${theme.start}, ${theme.end})`,
                    }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function HorizontalBarList({
  items,
  valueSuffix = '',
  barColor = '#1D4ED8',
  onSelectItem,
  searchable = false,
  searchPlaceholder = 'Search...',
  defaultVisibleCount = null,
  activeId = null,
  showRank = false,
  resetVersion = 0,
}) {
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (resetVersion > 0) {
      setSearchQuery('');
    }
  }, [resetVersion]);

  if (!items || items.length === 0) {
    return <p className="text-xs text-slate-500 py-8 text-center">No data found.</p>;
  }

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredItems = normalizedQuery
    ? items.filter((item) => String(item.label || '').toLowerCase().includes(normalizedQuery))
    : items;

  const isLimited = !normalizedQuery && defaultVisibleCount && filteredItems.length > defaultVisibleCount;
  const visibleItems = isLimited
    ? filteredItems.slice(0, defaultVisibleCount)
    : filteredItems.slice(0, normalizedQuery ? 40 : filteredItems.length);

  const maxVal = Math.max(...visibleItems.map((i) => i.value), 1);

  return (
    <div className="space-y-2.5">
      {searchable && (
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <svg
              viewBox="0 0 20 20"
              fill="currentColor"
              className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            >
              <path
                fillRule="evenodd"
                d="M9 3.5a5.5 5.5 0 100 11 5.5 5.5 0 000-11zM2 9a7 7 0 1112.452 4.391l3.328 3.329a.75.75 0 11-1.06 1.06l-3.329-3.328A7 7 0 012 9z"
                clipRule="evenodd"
              />
            </svg>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              className="w-full pl-8 pr-7 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-blue-500/40 focus:border-blue-400 transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                title="Clear search"
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[11px] font-bold text-slate-400 hover:text-rose-500 px-1"
              >
                ✕
              </button>
            )}
          </div>
          <span className="shrink-0 px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-[10px] font-mono font-semibold text-slate-600 dark:text-slate-300">
            {normalizedQuery
              ? `${filteredItems.length} match${filteredItems.length === 1 ? '' : 'es'}`
              : isLimited
                ? `Top ${visibleItems.length}/${items.length}`
                : `${items.length} total`}
          </span>
        </div>
      )}

      {visibleItems.length === 0 ? (
        <div className="py-6 text-center rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            No data found matching <span className="font-semibold text-slate-700 dark:text-slate-200">&ldquo;{searchQuery}&rdquo;</span>
          </p>
        </div>
      ) : (
        <div className={`space-y-2 ${visibleItems.length > 7 ? 'max-h-[300px] overflow-y-auto pr-1' : ''}`}>
          {visibleItems.map((item, idx) => {
            const pct = Math.max(4, Math.round((item.value / maxVal) * 100));
            const isActive = activeId !== null && activeId !== undefined && activeId === item.id;
            const fillStyle = item.gradient
              ? { width: `${pct}%`, background: item.gradient }
              : { width: `${pct}%`, backgroundColor: item.color || barColor };
            const totalSegments = Array.isArray(item.segments)
              ? item.segments.reduce((s, seg) => s + Math.max(0, Number(seg.value) || 0), 0)
              : 0;

            return (
              <div
                key={item.id || item.label}
                onClick={() => onSelectItem?.(item)}
                className={`rounded-xl border px-2.5 py-2 transition-all ${
                  isActive
                    ? 'border-blue-400 bg-blue-50/70 dark:bg-blue-950/40 ring-2 ring-blue-500/20'
                    : 'border-slate-100 dark:border-slate-800/80 bg-slate-50/40 dark:bg-slate-900/40'
                } ${onSelectItem ? 'cursor-pointer hover:border-blue-300 dark:hover:border-blue-700 group' : ''}`}
              >
                <div className="flex items-center justify-between gap-2 text-xs mb-1">
                  <div className="flex items-center gap-1.5 min-w-0">
                    {showRank && (
                      <span
                        className={`inline-flex items-center justify-center w-4 h-4 rounded-md text-[9.5px] font-bold font-mono shrink-0 ${
                          idx === 0
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-200'
                            : idx === 1
                              ? 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                              : idx === 2
                                ? 'bg-orange-100 text-orange-800 dark:bg-orange-900/60 dark:text-orange-200'
                                : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                        }`}
                      >
                        {idx + 1}
                      </span>
                    )}
                    <span className="font-semibold text-slate-800 dark:text-slate-100 truncate group-hover:text-blue-700 dark:group-hover:text-blue-400 transition-colors">
                      {item.label}
                    </span>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold font-mono tabular-nums shrink-0 ${
                      item.badgeClass || 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {item.displayValue !== undefined ? item.displayValue : `${item.value}${valueSuffix}`}
                  </span>
                </div>

                {(item.secondary || item.sublabel) && (
                  <div className="flex items-center justify-between gap-2 text-[10.5px] font-mono tabular-nums text-slate-500 dark:text-slate-400 mb-1.5">
                    <span className="truncate">{item.secondary || item.sublabel}</span>
                    {isActive && (
                      <span className="text-[9.5px] font-sans font-bold text-blue-600 dark:text-blue-400 shrink-0">
                        Active Filter
                      </span>
                    )}
                  </div>
                )}

                <div className="h-2 w-full rounded-full bg-slate-200/70 dark:bg-slate-800 overflow-hidden">
                  {Array.isArray(item.segments) && totalSegments > 0 ? (
                    <div className="h-full rounded-full overflow-hidden flex" style={{ width: `${pct}%` }}>
                      {item.segments.map((seg, sIdx) => {
                        const segW = (Math.max(0, Number(seg.value) || 0) / totalSegments) * 100;
                        if (segW <= 0) return null;
                        return (
                          <div
                            key={sIdx}
                            className="h-full transition-all"
                            style={{ width: `${segW}%`, background: seg.gradient || seg.color || barColor }}
                          />
                        );
                      })}
                    </div>
                  ) : (
                    <div className="h-full rounded-full transition-all" style={fillStyle} />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/**
 * Interactive Donut Breakdown Chart with center KPI total, real percentages,
 * hover focus, and clickable legend cards for drill-down filtering.
 */
export function KpiDonutChart({
  centerLabel = 'Total',
  totalValue = 0,
  segments = [],
  activeId = null,
  onSelect,
  ariaLabel = 'KPI Distribution Donut Chart',
}) {
  const [hoveredId, setHoveredId] = useState(null);
  const total = segments.reduce((acc, s) => acc + Math.max(0, Number(s.count) || 0), 0);
  const displayTotal = totalValue !== undefined && totalValue !== null ? totalValue : total;

  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  let cumulative = 0;

  const focusedId = hoveredId || (activeId && activeId !== 'All' ? activeId : null);
  const focusedSeg = focusedId ? segments.find((s) => s.id === focusedId) : null;
  const focusedPct = focusedSeg && total > 0 ? Math.round((focusedSeg.count / total) * 100) : null;

  return (
    <div className="@container w-full">
      <div className="flex flex-col @[420px]:flex-row items-center gap-4 @[420px]:gap-5">
        <div className="relative shrink-0 p-2.5 rounded-2xl bg-gradient-to-br from-[#F4F7FC] via-white to-blue-50/40 dark:from-slate-950 dark:via-slate-900 dark:to-slate-900 border border-slate-200/80 dark:border-slate-800">
          <svg
            viewBox="0 0 156 156"
            className="w-36 h-36 @[420px]:w-40 @[420px]:h-40 -rotate-90 overflow-visible"
            role="img"
            aria-label={ariaLabel}
          >
            <circle
              cx="78"
              cy="78"
              r={radius}
              fill="none"
              className="stroke-slate-100 dark:stroke-slate-800"
              strokeWidth="20"
            />
            {total > 0 &&
              segments.map((seg) => {
                const count = Math.max(0, Number(seg.count) || 0);
                if (count <= 0) return null;
                const frac = count / total;
                const dash = frac * circumference;
                const offset = -cumulative * circumference;
                cumulative += frac;
                const isFocused = focusedId === seg.id;
                return (
                  <circle
                    key={seg.id}
                    cx="78"
                    cy="78"
                    r={radius}
                    fill="none"
                    stroke={seg.color || '#2563EB'}
                    strokeWidth={isFocused ? 23 : 19}
                    strokeDasharray={`${dash} ${circumference}`}
                    strokeDashoffset={offset}
                    strokeLinecap={segments.filter((s) => s.count > 0).length === 1 ? 'butt' : 'round'}
                    className="cursor-pointer transition-all duration-200"
                    opacity={focusedId && !isFocused ? 0.35 : 1}
                    onMouseEnter={() => setHoveredId(seg.id)}
                    onMouseLeave={() => setHoveredId(null)}
                    onClick={() => onSelect?.(seg.id)}
                  />
                );
              })}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none px-4 text-center">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 leading-tight max-w-[84px] truncate">
              {focusedSeg ? focusedSeg.label : centerLabel}
            </span>
            <span className="mt-0.5 text-2xl font-extrabold font-mono tabular-nums text-[#10254A] dark:text-slate-100 leading-none">
              {focusedSeg ? focusedSeg.count : displayTotal}
            </span>
            {focusedPct !== null && (
              <span className="mt-0.5 text-[10px] font-mono font-bold text-blue-600 dark:text-blue-400">
                {focusedPct}%
              </span>
            )}
          </div>
        </div>

        <div className="flex-1 w-full grid grid-cols-1 gap-2">
          {segments.map((seg) => {
            const count = Math.max(0, Number(seg.count) || 0);
            const pct = total > 0 ? Math.round((count / total) * 100) : 0;
            const isSelected = activeId === seg.id;
            const isFocused = focusedId === seg.id;
            return (
              <button
                key={seg.id}
                type="button"
                onMouseEnter={() => setHoveredId(seg.id)}
                onMouseLeave={() => setHoveredId(null)}
                onClick={() => onSelect?.(seg.id)}
                className={`w-full text-left px-3 py-2 rounded-xl border transition-all flex items-center justify-between gap-2.5 ${
                  isSelected
                    ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40 ring-1 ring-blue-500/30 shadow-2xs'
                    : isFocused
                      ? 'border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-800/60'
                      : 'border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-blue-300'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: seg.color || '#2563EB' }}
                    aria-hidden="true"
                  />
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                    {seg.label}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0 font-mono tabular-nums">
                  <span className="text-xs font-bold text-slate-900 dark:text-slate-100">{count}</span>
                  <span className="text-[10.5px] font-semibold px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 min-w-[38px] text-center">
                    {pct}%
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
