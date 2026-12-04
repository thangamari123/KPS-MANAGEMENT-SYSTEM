import React from 'react';

export function KpiRadialGauge({ pct = 0, color = '#0D9488' }) {
  const safePct = Math.max(0, Math.min(100, Math.round(Number(pct) || 0)));
  const r = 15;
  const circ = 2 * Math.PI * r;
  const dash = (safePct / 100) * circ;
  return (
    <div className="relative w-10 h-10 shrink-0 flex items-center justify-center" aria-hidden="true">
      <svg viewBox="0 0 38 38" className="w-10 h-10 -rotate-90">
        <circle
          cx="19"
          cy="19"
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth="3.5"
          className="text-slate-200/80 dark:text-slate-800"
        />
        <circle
          cx="19"
          cy="19"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeDasharray={`${dash} ${circ}`}
        />
      </svg>
      <span className="absolute text-[9px] font-bold font-mono tabular-nums text-slate-700 dark:text-slate-200">
        {safePct}%
      </span>
    </div>
  );
}

export function KpiMiniVolumeBars({ values = [], color = '#2563EB', barColors = null }) {
  if (!values || values.length === 0) return null;
  const max = Math.max(...values, 1);
  return (
    <svg viewBox={`0 0 ${values.length * 10} 20`} className="w-full h-5 overflow-visible" aria-hidden="true">
      {values.map((v, i) => {
        const h = Math.max(3, Math.round(((Number(v) || 0) / max) * 18));
        const fill = Array.isArray(barColors) && barColors[i] ? barColors[i] : color;
        return (
          <rect
            key={i}
            x={i * 10 + 1}
            y={20 - h}
            width="7"
            height={h}
            rx="2"
            fill={fill}
            opacity={Array.isArray(barColors) ? 0.9 : 0.45 + ((i + 1) / values.length) * 0.55}
          />
        );
      })}
    </svg>
  );
}

const KPI_THEMES = {
  navy: {
    cardBg: 'from-[#F4F7FC] via-white to-blue-50/70 dark:from-slate-900 dark:via-slate-900 dark:to-blue-950/30',
    borderIdle: 'border-blue-200/80 dark:border-slate-800 hover:border-[#2563EB]',
    borderActive: 'border-[#2563EB] ring-2 ring-[#2563EB]/25',
    iconBox: 'bg-[#10254A] text-white shadow-xs',
    badge: 'bg-blue-100/80 text-[#10254A] dark:bg-blue-950/60 dark:text-blue-300',
    valueText: 'text-[#10254A] dark:text-slate-100',
    divider: 'border-blue-100/80 dark:border-slate-800',
    track: 'bg-blue-100 dark:bg-slate-800',
    fill: '#2563EB',
  },
  orange: {
    cardBg: 'from-orange-50/80 via-white to-amber-50/40 dark:from-slate-900 dark:via-slate-900 dark:to-orange-950/25',
    borderIdle: 'border-orange-200/80 dark:border-slate-800 hover:border-[#EA580C]',
    borderActive: 'border-[#EA580C] ring-2 ring-[#EA580C]/25',
    iconBox: 'bg-orange-100 text-[#EA580C] dark:bg-orange-950/60 dark:text-orange-400',
    badge: 'bg-orange-100 text-[#EA580C] dark:bg-orange-950/60 dark:text-orange-300',
    valueText: 'text-[#EA580C] dark:text-orange-400',
    divider: 'border-orange-100/80 dark:border-slate-800',
    track: 'bg-orange-100 dark:bg-slate-800',
    fill: '#EA580C',
  },
  teal: {
    cardBg: 'from-teal-50/80 via-white to-cyan-50/40 dark:from-slate-900 dark:via-slate-900 dark:to-teal-950/25',
    borderIdle: 'border-teal-200/80 dark:border-slate-800 hover:border-[#0D9488]',
    borderActive: 'border-[#0D9488] ring-2 ring-[#0D9488]/25',
    iconBox: 'bg-teal-100 text-[#0D9488] dark:bg-teal-950/60 dark:text-teal-400',
    badge: 'bg-teal-100 text-[#0D9488] dark:bg-teal-950/60 dark:text-teal-300',
    valueText: 'text-[#0D9488] dark:text-teal-400',
    divider: 'border-teal-100/80 dark:border-slate-800',
    track: 'bg-teal-100 dark:bg-slate-800',
    fill: '#0D9488',
  },
  red: {
    cardBg: 'from-rose-50/85 via-white to-red-50/40 dark:from-slate-900 dark:via-slate-900 dark:to-rose-950/25',
    borderIdle: 'border-rose-200/80 dark:border-slate-800 hover:border-[#DC2626]',
    borderActive: 'border-[#DC2626] ring-2 ring-[#DC2626]/25',
    iconBox: 'bg-rose-100 text-[#DC2626] dark:bg-rose-950/60 dark:text-rose-400',
    badge: 'bg-rose-100 text-[#DC2626] dark:bg-rose-950/60 dark:text-rose-300',
    valueText: 'text-[#DC2626] dark:text-rose-400',
    divider: 'border-rose-100/80 dark:border-slate-800',
    track: 'bg-rose-100 dark:bg-slate-800',
    fill: '#DC2626',
  },
  green: {
    cardBg: 'from-emerald-50/80 via-white to-green-50/40 dark:from-slate-900 dark:via-slate-900 dark:to-emerald-950/25',
    borderIdle: 'border-emerald-200/80 dark:border-slate-800 hover:border-[#16A34A]',
    borderActive: 'border-[#16A34A] ring-2 ring-[#16A34A]/25',
    iconBox: 'bg-emerald-100 text-[#16A34A] dark:bg-emerald-950/60 dark:text-emerald-400',
    badge: 'bg-emerald-100 text-[#16A34A] dark:bg-emerald-950/60 dark:text-emerald-300',
    valueText: 'text-[#16A34A] dark:text-emerald-400',
    divider: 'border-emerald-100/80 dark:border-slate-800',
    track: 'bg-emerald-100 dark:bg-slate-800',
    fill: '#16A34A',
  },
  purple: {
    cardBg: 'from-violet-50/80 via-white to-purple-50/40 dark:from-slate-900 dark:via-slate-900 dark:to-violet-950/25',
    borderIdle: 'border-violet-200/80 dark:border-slate-800 hover:border-[#7C3AED]',
    borderActive: 'border-[#7C3AED] ring-2 ring-[#7C3AED]/25',
    iconBox: 'bg-violet-100 text-[#7C3AED] dark:bg-violet-950/60 dark:text-violet-400',
    badge: 'bg-violet-100 text-[#7C3AED] dark:bg-violet-950/60 dark:text-violet-300',
    valueText: 'text-[#7C3AED] dark:text-violet-400',
    divider: 'border-violet-100/80 dark:border-slate-800',
    track: 'bg-violet-100 dark:bg-slate-800',
    fill: '#7C3AED',
  },
};

export default function KpiCard({
  title,
  value,
  subtitle,
  icon: Icon,
  theme = 'navy',
  active = false,
  onClick,
  pct = null,
  badgeText = null,
  showRadial = false,
  sparkValues = null,
  sparkColors = null,
  footerNote = '',
}) {
  const t = KPI_THEMES[theme] || KPI_THEMES.navy;
  const safePct = pct !== null && pct !== undefined ? Math.max(0, Math.min(100, Math.round(Number(pct) || 0))) : 0;

  const Tag = onClick ? 'button' : 'div';
  const interactiveCls = onClick
    ? 'text-left cursor-pointer hover:-translate-y-0.5 hover:shadow-md'
    : 'text-left';

  return (
    <Tag
      {...(onClick ? { type: 'button', onClick } : {})}
      className={`h-full flex flex-col justify-between rounded-2xl border p-4 shadow-xs transition-all duration-200 bg-gradient-to-br ${interactiveCls} ${t.cardBg} ${
        active ? t.borderActive : t.borderIdle
      }`}
    >
      <div className="space-y-2.5 w-full">
        <div className="flex items-start justify-between gap-2">
          <span className={`inline-flex items-center justify-center w-9 h-9 rounded-xl shrink-0 ${t.iconBox}`}>
            {Icon && <Icon className="w-4 h-4" aria-hidden="true" />}
          </span>
          {showRadial ? (
            <KpiRadialGauge pct={safePct} color={t.fill} />
          ) : badgeText !== null ? (
            <span className={`px-2 py-0.5 rounded-full text-[10.5px] font-mono font-bold ${t.badge}`}>
              {badgeText}
            </span>
          ) : pct !== null ? (
            <span className={`px-2 py-0.5 rounded-full text-[10.5px] font-mono font-bold ${t.badge}`}>
              {safePct}%
            </span>
          ) : null}
        </div>
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            {title}
          </div>
          <div className={`mt-1 text-2xl font-extrabold font-mono tabular-nums ${t.valueText}`}>{value}</div>
          {subtitle && <div className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400">{subtitle}</div>}
        </div>
      </div>

      <div className={`pt-3 mt-3 border-t ${t.divider} w-full space-y-1.5`}>
        {footerNote && (
          <div className={`text-[10.5px] font-mono font-semibold truncate ${t.valueText}`}>{footerNote}</div>
        )}
        {Array.isArray(sparkValues) && sparkValues.length > 0 ? (
          <KpiMiniVolumeBars values={sparkValues} color={t.fill} barColors={sparkColors} />
        ) : (
          <div className={`h-1.5 w-full rounded-full ${t.track} overflow-hidden`}>
            <div className="h-full rounded-full transition-all" style={{ width: `${safePct}%`, backgroundColor: t.fill }} />
          </div>
        )}
      </div>
    </Tag>
  );
}
