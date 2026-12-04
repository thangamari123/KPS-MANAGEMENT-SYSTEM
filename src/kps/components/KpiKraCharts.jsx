import React from 'react';

export function KpiTrendLineChart({
  data = [],
  valueKey = 'kpiAchievementPct',
  color = '#2563EB',
  label = 'KPI Achievement %',
  unit = '%',
  area = false,
}) {
  const validPoints = data.filter((d) => d[valueKey] !== null && d[valueKey] !== undefined);
  if (!data.length || !validPoints.length) {
    return (
      <div className="h-52 flex items-center justify-center text-xs text-slate-500 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
        No monthly trend data available for active filters.
      </div>
    );
  }

  const w = 520;
  const h = 190;
  const padL = 36;
  const padR = 16;
  const padT = 18;
  const padB = 28;
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;

  const maxVal = unit === '%' ? Math.max(100, ...validPoints.map((d) => Number(d[valueKey]) || 0)) : Math.max(10, ...validPoints.map((d) => Number(d[valueKey]) || 0));

  const coords = data.map((d, idx) => {
    const x = data.length === 1 ? padL + innerW / 2 : padL + (idx / (data.length - 1)) * innerW;
    const raw = d[valueKey];
    const y = raw !== null && raw !== undefined ? padT + innerH - (Math.max(0, Number(raw)) / maxVal) * innerH : null;
    return { ...d, x, y, raw };
  });

  const linePoints = coords.filter((c) => c.y !== null);
  const pathD = linePoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const areaD =
    area && linePoints.length > 0
      ? `${pathD} L ${linePoints[linePoints.length - 1].x.toFixed(1)} ${(padT + innerH).toFixed(1)} L ${linePoints[0].x.toFixed(1)} ${(padT + innerH).toFixed(1)} Z`
      : '';

  const ticks = [0, 0.25, 0.5, 0.75, 1].map((r) => Math.round(r * maxVal));

  return (
    <div className="space-y-2">
      <div className="w-full overflow-x-auto">
        <svg viewBox={`0 0 ${w} ${h}`} className="w-full min-w-[340px] h-48" role="img" aria-label={label}>
          {ticks.map((t, i) => {
            const ty = padT + innerH - (t / maxVal) * innerH;
            return (
              <g key={i}>
                <line x1={padL} y1={ty} x2={w - padR} y2={ty} stroke="currentColor" strokeDasharray="3 3" className="text-slate-200 dark:text-slate-800" />
                <text x={padL - 6} y={ty + 3} textAnchor="end" className="fill-slate-400 text-[9px] font-mono">
                  {t}{unit === '%' ? '%' : ''}
                </text>
              </g>
            );
          })}
          {area && areaD && <path d={areaD} fill={color} opacity="0.14" />}
          {pathD && <path d={pathD} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />}
          {coords.map((c, idx) => (
            <g key={c.key || idx}>
              {c.y !== null && (
                <>
                  <circle cx={c.x} cy={c.y} r="4" fill={color} stroke="white" strokeWidth="1.5">
                    <title>{`${c.label}: ${c.raw}${unit}`}</title>
                  </circle>
                  <text x={c.x} y={c.y - 8} textAnchor="middle" className="fill-slate-700 dark:fill-slate-200 text-[9px] font-mono font-semibold">
                    {c.raw}{unit === '%' ? '%' : ''}
                  </text>
                </>
              )}
              <text x={c.x} y={h - 8} textAnchor="middle" className="fill-slate-500 text-[9.5px] font-medium">
                {c.label}
              </text>
            </g>
          ))}
        </svg>
      </div>
      <div className="flex items-center gap-2 text-[11px] text-slate-500">
        <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ backgroundColor: color }} aria-hidden="true" />
        <span>{label}</span>
      </div>
    </div>
  );
}

export function TargetVsActualBarChart({ rows = [], accentColor = '#2563EB' }) {
  const valid = rows.filter((r) => r.actual !== null && r.target > 0);
  if (!valid.length) {
    return (
      <div className="h-52 flex items-center justify-center text-xs text-slate-500 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
        No evaluated Target vs Actual KPI data for active filters.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-4 text-[11px] text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-slate-300 dark:bg-slate-600 inline-block" aria-hidden="true" />
          Target
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs inline-block" style={{ backgroundColor: accentColor }} aria-hidden="true" />
          Actual
        </span>
      </div>
      <div className="space-y-3">
        {valid.map((r) => {
          const maxRef = Math.max(Number(r.target) || 1, Number(r.actual) || 0, r.unit === '%' ? 100 : 1);
          const targetW = Math.min(100, Math.round(((Number(r.target) || 0) / maxRef) * 100));
          const actualW = Math.min(100, Math.round(((Number(r.actual) || 0) / maxRef) * 100));
          const unitLabel = r.unit === '%' ? '%' : ` ${r.unit}`;
          return (
            <div key={r.id} className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-medium text-slate-800 dark:text-slate-200 truncate" title={r.name}>
                  {r.name}
                </span>
                <span className="font-mono text-[11px] text-slate-600 dark:text-slate-300 shrink-0">
                  Actual: <strong>{r.actual.toFixed(1)}{unitLabel}</strong> · Target: {r.target}{unitLabel}
                </span>
              </div>
              <div className="space-y-1">
                <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div className="h-full rounded-full bg-slate-300 dark:bg-slate-600" style={{ width: `${targetW}%` }} />
                </div>
                <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div className="h-full rounded-full transition-all" style={{ width: `${actualW}%`, backgroundColor: accentColor }} />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
