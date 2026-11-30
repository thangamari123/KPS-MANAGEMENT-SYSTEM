import React, { useState } from 'react';
import { formatINR } from '../utils/formatters.js';

// Native SVG & CSS Charts — zero external chart libraries

export function ImportExportComparisonChart({ importCount, exportCount, importBilling, exportBilling, onSelectType }) {
  const total = importCount + exportCount || 1;
  const impPct = Math.round((importCount / total) * 100);
  const expPct = 100 - impPct;

  const maxCount = Math.max(importCount, exportCount, 1);
  const impH = Math.round((importCount / maxCount) * 130);
  const expH = Math.round((exportCount / maxCount) * 130);

  return (
    <div className="flex flex-col h-full justify-between gap-4">
      <div className="grid grid-cols-2 gap-4 pt-2">
        <button
          type="button"
          onClick={() => onSelectType?.('Import')}
          className="text-left p-3 rounded-md border border-slate-200 dark:border-slate-800 hover:border-blue-400 dark:hover:border-blue-600 transition-colors"
        >
          <div className="text-xs text-slate-500 dark:text-slate-400">Import Jobs</div>
          <div className="mt-1 text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {importCount}
          </div>
          <div className="mt-1 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
            {impPct}% share · {formatINR(importBilling)}
          </div>
        </button>
        <button
          type="button"
          onClick={() => onSelectType?.('Export')}
          className="text-left p-3 rounded-md border border-slate-200 dark:border-slate-800 hover:border-blue-400 dark:hover:border-blue-600 transition-colors"
        >
          <div className="text-xs text-slate-500 dark:text-slate-400">Export Jobs</div>
          <div className="mt-1 text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {exportCount}
          </div>
          <div className="mt-1 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
            {expPct}% share · {formatINR(exportBilling)}
          </div>
        </button>
      </div>

      <div className="w-full">
        <svg viewBox="0 0 320 175" className="w-full h-44" role="img" aria-label="Import versus Export Jobs comparison chart">
          {[0, 0.25, 0.5, 0.75, 1].map((t, i) => {
            const y = 148 - t * 130;
            return (
              <g key={i}>
                <line x1="36" y1={y} x2="304" y2={y} className="stroke-slate-200 dark:stroke-slate-800" strokeWidth="1" />
                <text x="30" y={y + 4} textAnchor="end" className="fill-slate-400 text-[10px] font-mono">
                  {Math.round(maxCount * t)}
                </text>
              </g>
            );
          })}
          {/* Import Bar */}
          <rect
            x="84"
            y={148 - impH}
            width="58"
            height={Math.max(4, impH)}
            rx="3"
            fill="#0F295C"
            className="cursor-pointer transition-opacity hover:opacity-85"
            onClick={() => onSelectType?.('Import')}
          />
          <text x="113" y={142 - impH} textAnchor="middle" className="fill-slate-800 dark:fill-slate-200 text-[11px] font-semibold font-mono">
            {importCount}
          </text>
          <text x="113" y="166" textAnchor="middle" className="fill-slate-600 dark:fill-slate-400 text-[11px] font-medium">
            Import
          </text>

          {/* Export Bar */}
          <rect
            x="184"
            y={148 - expH}
            width="58"
            height={Math.max(4, expH)}
            rx="3"
            fill="#1D4ED8"
            className="cursor-pointer transition-opacity hover:opacity-85"
            onClick={() => onSelectType?.('Export')}
          />
          <text x="213" y={142 - expH} textAnchor="middle" className="fill-slate-800 dark:fill-slate-200 text-[11px] font-semibold font-mono">
            {exportCount}
          </text>
          <text x="213" y="166" textAnchor="middle" className="fill-slate-600 dark:fill-slate-400 text-[11px] font-medium">
            Export
          </text>
        </svg>
      </div>

      {/* Stacked proportion bar */}
      <div>
        <div className="h-2.5 w-full rounded-full overflow-hidden bg-slate-100 dark:bg-slate-800 flex">
          <div style={{ width: `${impPct}%` }} className="bg-[#0F295C] transition-all" />
          <div style={{ width: `${expPct}%` }} className="bg-[#1D4ED8] transition-all" />
        </div>
        <div className="mt-1.5 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-[#0F295C]" /> Import ({impPct}%)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-[#1D4ED8]" /> Export ({expPct}%)
          </span>
        </div>
      </div>
    </div>
  );
}

export function MonthlyJobTrendsChart({ data }) {
  const [hoverIdx, setHoverIdx] = useState(null);
  if (!data || data.length === 0) {
    return <p className="text-xs text-slate-500 py-8 text-center">No monthly trend data for selected filters.</p>;
  }

  const maxVal = Math.max(...data.map((d) => Math.max(d.imports, d.exports, d.total)), 4);
  const yMax = Math.ceil(maxVal / 2) * 2;
  const chartW = 520;
  const chartH = 200;
  const padL = 36;
  const padR = 16;
  const padT = 18;
  const padB = 30;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;
  const groupW = plotW / data.length;

  const getY = (val) => padT + plotH - (val / yMax) * plotH;

  const totalLinePoints = data
    .map((d, i) => `${padL + i * groupW + groupW / 2},${getY(d.total)}`)
    .join(' ');

  return (
    <div className="relative">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3 text-xs text-slate-500 dark:text-slate-400">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-[#0F295C]" /> Import
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-[#2563EB]" /> Export
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-emerald-600" /> Total Volume
          </span>
        </div>
        {hoverIdx !== null && data[hoverIdx] && (
          <div className="font-mono tabular-nums text-slate-700 dark:text-slate-200">
            {data[hoverIdx].label}: Import {data[hoverIdx].imports} · Export {data[hoverIdx].exports} · Total {data[hoverIdx].total}
          </div>
        )}
      </div>

      <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full h-52 overflow-visible" role="img" aria-label="Monthly Import and Export Job Trends">
        {[0, 0.25, 0.5, 0.75, 1].map((t, i) => {
          const y = padT + plotH * (1 - t);
          return (
            <g key={i}>
              <line x1={padL} y1={y} x2={chartW - padR} y2={y} className="stroke-slate-200 dark:stroke-slate-800" strokeWidth="1" />
              <text x={padL - 8} y={y + 3.5} textAnchor="end" className="fill-slate-400 text-[10px] font-mono">
                {Math.round(yMax * t)}
              </text>
            </g>
          );
        })}

        {data.map((d, i) => {
          const cx = padL + i * groupW + groupW / 2;
          const barW = Math.min(20, groupW * 0.28);
          const impY = getY(d.imports);
          const expY = getY(d.exports);
          const base = padT + plotH;
          const isHovered = hoverIdx === i;

          return (
            <g
              key={d.key}
              onMouseEnter={() => setHoverIdx(i)}
              onMouseLeave={() => setHoverIdx(null)}
              className="cursor-pointer"
            >
              {isHovered && (
                <rect
                  x={padL + i * groupW + 2}
                  y={padT}
                  width={groupW - 4}
                  height={plotH}
                  className="fill-slate-100/70 dark:fill-slate-800/40"
                  rx="4"
                />
              )}
              <rect
                x={cx - barW - 2}
                y={impY}
                width={barW}
                height={Math.max(2, base - impY)}
                rx="2"
                fill="#0F295C"
              />
              <rect
                x={cx + 2}
                y={expY}
                width={barW}
                height={Math.max(2, base - expY)}
                rx="2"
                fill="#2563EB"
              />
              <text x={cx} y={chartH - 10} textAnchor="middle" className="fill-slate-600 dark:fill-slate-400 text-[10.5px]">
                {d.label}
              </text>
            </g>
          );
        })}

        {/* Total Trend Polyline */}
        <polyline
          fill="none"
          stroke="#16A34A"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={totalLinePoints}
        />
        {data.map((d, i) => {
          const cx = padL + i * groupW + groupW / 2;
          const cy = getY(d.total);
          return (
            <circle
              key={`pt-${d.key}`}
              cx={cx}
              cy={cy}
              r={hoverIdx === i ? 4.5 : 3}
              fill="#16A34A"
              stroke="#ffffff"
              strokeWidth="1.5"
              onMouseEnter={() => setHoverIdx(i)}
              onMouseLeave={() => setHoverIdx(null)}
            />
          );
        })}
      </svg>
    </div>
  );
}

const STATUS_COLORS = {
  Completed: '#16A34A',
  'In Progress': '#2563EB',
  'Customs Pending': '#D97706',
  Delayed: '#DC2626',
  Hold: '#64748B',
};

export function StatusDistributionDonut({ items, onSelectStatus }) {
  const [hovered, setHovered] = useState(null);
  const total = items.reduce((acc, it) => acc + it.count, 0);

  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  let cumulative = 0;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      <div className="relative shrink-0">
        <svg viewBox="0 0 150 150" className="w-36 h-36 -rotate-90" role="img" aria-label="Job Status Distribution Donut Chart">
          <circle cx="75" cy="75" r={radius} fill="none" className="stroke-slate-100 dark:stroke-slate-800" strokeWidth="18" />
          {total > 0 &&
            items.map((item) => {
              const frac = item.count / total;
              const dash = frac * circumference;
              const offset = -cumulative * circumference;
              cumulative += frac;
              const color = STATUS_COLORS[item.status] || '#64748B';
              return (
                <circle
                  key={item.status}
                  cx="75"
                  cy="75"
                  r={radius}
                  fill="none"
                  stroke={color}
                  strokeWidth={hovered === item.status ? 21 : 18}
                  strokeDasharray={`${dash} ${circumference - dash}`}
                  strokeDashoffset={offset}
                  className="cursor-pointer transition-all"
                  onMouseEnter={() => setHovered(item.status)}
                  onMouseLeave={() => setHovered(null)}
                  onClick={() => onSelectStatus?.(item.status)}
                />
              );
            })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <span className="text-xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {hovered ? items.find((i) => i.status === hovered)?.count || 0 : total}
          </span>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            {hovered || 'Total Jobs'}
          </span>
        </div>
      </div>

      <div className="flex-1 w-full space-y-2">
        {items.map((item) => {
          const pct = total > 0 ? Math.round((item.count / total) * 100) : 0;
          const color = STATUS_COLORS[item.status] || '#64748B';
          return (
            <button
              key={item.status}
              type="button"
              onClick={() => onSelectStatus?.(item.status)}
              onMouseEnter={() => setHovered(item.status)}
              onMouseLeave={() => setHovered(null)}
              className="w-full flex items-center justify-between text-xs py-1 px-2 rounded hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors text-left"
            >
              <span className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-200 truncate">
                <span className="w-2.5 h-2.5 rounded-xs shrink-0" style={{ backgroundColor: color }} />
                <span className="truncate">{item.status}</span>
              </span>
              <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400 shrink-0 ml-2">
                {item.count} ({pct}%)
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function HorizontalBarList({ items, valueSuffix = '', barColor = '#1D4ED8', onSelectItem }) {
  if (!items || items.length === 0) {
    return <p className="text-xs text-slate-500 py-8 text-center">No records match the current filters.</p>;
  }
  const maxVal = Math.max(...items.map((i) => i.value), 1);

  return (
    <div className="space-y-3">
      {items.map((item) => {
        const pct = Math.max(4, Math.round((item.value / maxVal) * 100));
        return (
          <div
            key={item.id || item.label}
            onClick={() => onSelectItem?.(item)}
            className={onSelectItem ? 'cursor-pointer group' : ''}
          >
            <div className="flex items-center justify-between gap-2 text-xs mb-1">
              <span className="font-medium text-slate-800 dark:text-slate-200 truncate group-hover:text-blue-700 dark:group-hover:text-blue-400 transition-colors">
                {item.label}
              </span>
              <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400 shrink-0">
                {item.displayValue !== undefined ? item.displayValue : `${item.value}${valueSuffix}`}
                {item.secondary ? ` · ${item.secondary}` : ''}
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full transition-all"
                style={{ width: `${pct}%`, backgroundColor: item.color || barColor }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
