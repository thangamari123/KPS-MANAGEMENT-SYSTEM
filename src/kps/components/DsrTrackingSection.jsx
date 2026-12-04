import React, { useMemo, useState, useEffect } from 'react';
import { FileSpreadsheet, ChevronDown, ChevronUp, AlertTriangle, SlidersHorizontal, Check, RotateCcw } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { SortableTh, PaginationBar, EmptyState, Modal } from './CommonUI.jsx';
import { IconSearch, IconDownload, IconEye, IconClose } from './Icons.jsx';
import { MonthlyJobTrendsChart, StatusDistributionDonut, HorizontalBarList } from './Charts.jsx';
import { formatDate, formatINR, isDateInRange, exportToCsv } from '../utils/formatters.js';
import { groupRecordsByMonth, matchesPeriodFilter, normalizePartyKey } from '../utils/periodFilters.js';

export function getDsrStatusBadgeTone(status) {
  const s = String(status || '').trim().toLowerCase();
  if (!s || s === '—' || s === '-' || s === 'not available' || s === 'not configured') {
    return {
      label: status && status !== '—' ? status : 'Not Available',
      classes:
        'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
      dot: 'bg-slate-400',
    };
  }
  // Red — Out of TAT / Delayed / Errors
  if (
    s === 'out of tat' ||
    s === 'delayed' ||
    s === 'check dates' ||
    s === 'e error' ||
    s === 's error' ||
    s === 'egm_err' ||
    s.includes('breached')
  ) {
    return {
      label: status,
      classes:
        'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800',
      dot: 'bg-rose-600',
    };
  }
  // Green — Completed / In TAT / Billing Completed / Cleared
  if (
    s === 'completed' ||
    s === 'in tat' ||
    s === 'within tat' ||
    s === 'billed' ||
    s === 'billing completed' ||
    s === 'closed' ||
    s === 'cleared' ||
    s === 'egm' ||
    s === 'hist' ||
    s === 'arrived' ||
    s === 'sailed'
  ) {
    return {
      label: status,
      classes:
        'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
      dot: 'bg-emerald-600',
    };
  }
  // Blue — In Progress / Open / Modes
  if (s === 'in progress' || s === 'open' || s === 'ocean' || s === 'sea' || s === 'air') {
    return {
      label: status,
      classes:
        'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800',
      dot: 'bg-blue-600',
    };
  }
  // Orange — Pending / Customs Pending / Billing Pending / Not started
  if (
    s === 'pending' ||
    s === 'customs pending' ||
    s === 'pending billing' ||
    s === 'partially billed' ||
    s === 'partly billed' ||
    s === 'not billed' ||
    s === 'billed (disp pending)' ||
    s === 'live' ||
    s === 'not started' ||
    s === 'yet to arrive' ||
    s === 'yet to sail'
  ) {
    return {
      label: status,
      classes:
        'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
      dot: 'bg-amber-500',
    };
  }
  return {
    label: status,
    classes:
      'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
    dot: 'bg-slate-400',
  };
}

export function DsrStatusBadge({ status }) {
  const tone = getDsrStatusBadgeTone(status);
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium border whitespace-nowrap ${tone.classes}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${tone.dot}`} aria-hidden="true" />
      <span>{tone.label}</span>
    </span>
  );
}

function DetailField({ label, value, mono = false }) {
  return (
    <div className="flex flex-col gap-0.5 py-1.5 border-b border-slate-100 dark:border-slate-800/80 last:border-b-0">
      <span className="text-[11px] text-slate-500 dark:text-slate-400">{label}</span>
      <span className={`text-xs font-medium text-slate-900 dark:text-slate-100 ${mono ? 'font-mono tabular-nums' : ''}`}>
        {value !== null && value !== undefined && value !== '' ? value : '—'}
      </span>
    </div>
  );
}

function MiniRadialGauge({ pct = 0, color = '#2563EB', label }) {
  const safePct = Math.max(0, Math.min(100, Math.round(Number(pct) || 0)));
  const r = 16;
  const circ = 2 * Math.PI * r;
  const dash = (safePct / 100) * circ;
  return (
    <div className="relative w-11 h-11 shrink-0 flex items-center justify-center" aria-hidden="true">
      <svg viewBox="0 0 40 40" className="w-11 h-11 -rotate-90">
        <circle
          cx="20"
          cy="20"
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth="4"
          className="text-slate-200/80 dark:text-slate-800"
        />
        <circle
          cx="20"
          cy="20"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={`${dash} ${circ}`}
        />
      </svg>
      <span className="absolute text-[9px] font-bold font-mono tabular-nums text-slate-700 dark:text-slate-200">
        {label ?? `${safePct}%`}
      </span>
    </div>
  );
}

function MiniSparkBars({ values = [], fill = '#2563EB', height = 22 }) {
  const clean = values.length ? values : [0, 0, 0, 0];
  const max = Math.max(...clean, 1);
  return (
    <svg viewBox={`0 0 ${clean.length * 10} ${height}`} className="w-full h-5 overflow-visible" aria-hidden="true">
      {clean.map((v, i) => {
        const val = Number(v) || 0;
        const h = val > 0 ? Math.max(3, Math.round((val / max) * (height - 2))) : 2;
        return (
          <rect
            key={i}
            x={i * 10 + 1}
            y={height - h}
            width="7"
            height={h}
            rx="2"
            fill={fill}
            opacity={val > 0 ? 0.45 + ((i + 1) / clean.length) * 0.55 : 0.2}
          />
        );
      })}
    </svg>
  );
}

function MiniStackedBar({ segments = [] }) {
  const total = segments.reduce((s, seg) => s + Math.max(0, Number(seg.value) || 0), 0) || 1;
  return (
    <div className="h-2 w-full rounded-full overflow-hidden bg-slate-200/75 dark:bg-slate-800 flex gap-0.5" aria-hidden="true">
      {segments.map((seg, idx) => {
        const w = (Math.max(0, Number(seg.value) || 0) / total) * 100;
        if (w <= 0) return null;
        return <div key={idx} style={{ width: `${w}%`, backgroundColor: seg.color }} className="h-full" />;
      })}
    </div>
  );
}

export const IMPORT_DSR_COLUMNS = [
  { key: 'jobNo', label: 'Job Number', sortKey: 'jobNo', defaultEnabled: true },
  { key: 'jobDate', label: 'Job Date', sortKey: 'jobDate', defaultEnabled: true },
  { key: 'customerName', label: 'Importer / Customer', sortKey: 'customerName', defaultEnabled: true },
  { key: 'consignee', label: 'Consignee', sortKey: 'consignee', defaultEnabled: true },
  { key: 'billingParty', label: 'Billing Party', sortKey: 'billingParty', defaultEnabled: true },
  { key: 'mode', label: 'Shipment Mode', sortKey: 'mode', defaultEnabled: true },
  { key: 'hblNo', label: 'HBL / BL / AWB Number', sortKey: 'hblNo', defaultEnabled: true },
  { key: 'mblNo', label: 'MBL / MAWB Number', sortKey: 'mblNo', defaultEnabled: true },
  { key: 'pol', label: 'POL', sortKey: 'pol', defaultEnabled: true },
  { key: 'pod', label: 'POD', sortKey: 'pod', defaultEnabled: true },
  { key: 'linerAirline', label: 'Shipping Line / Airline', sortKey: 'linerAirline', defaultEnabled: true },
  { key: 'vesselFlight', label: 'Vessel / Voyage / Flight', sortKey: 'vesselFlight', defaultEnabled: true },
  { key: 'etd', label: 'ETD', sortKey: 'etd', defaultEnabled: true },
  { key: 'eta', label: 'ETA', sortKey: 'eta', defaultEnabled: true },
  { key: 'arrivalDate', label: 'Arrival Date', sortKey: 'arrivalDate', defaultEnabled: true },
  { key: 'boeNo', label: 'BOE Number', sortKey: 'boeNo', defaultEnabled: false },
  { key: 'boeDate', label: 'BOE Date', sortKey: 'boeDate', defaultEnabled: false },
  { key: 'currentStatus', label: 'Job Status', sortKey: 'currentStatus', defaultEnabled: true },
  { key: 'tatStatus', label: 'Import TAT Status', sortKey: 'tatStatus', defaultEnabled: true },
  { key: 'billingStatus', label: 'Billing Status', sortKey: 'billingStatus', defaultEnabled: true },
  { key: 'serviceInvoiceNo', label: 'Service Invoice Number', sortKey: 'serviceInvoiceNo', defaultEnabled: false },
  { key: 'serviceInvoiceDate', label: 'Service Invoice Date', sortKey: 'serviceInvoiceDate', defaultEnabled: false },
  { key: 'docRecDate', label: 'Documents Received Date', sortKey: 'docRecDate', defaultEnabled: false },
  { key: 'docsToAccountsDate', label: 'Documents to Accounts Date', sortKey: 'docsToAccountsDate', defaultEnabled: false },
];

export const DEFAULT_IMPORT_DSR_COLUMN_KEYS = IMPORT_DSR_COLUMNS.filter((c) => c.defaultEnabled).map((c) => c.key);

export const EXPORT_DSR_COLUMNS = [
  { key: 'jobNo', label: 'Job Number', sortKey: 'jobNo', defaultEnabled: true },
  { key: 'jobDate', label: 'Job Date', sortKey: 'jobDate', defaultEnabled: true },
  { key: 'customerName', label: 'Shipper / Customer', sortKey: 'customerName', defaultEnabled: true },
  { key: 'consignee', label: 'Consignee', sortKey: 'consignee', defaultEnabled: true },
  { key: 'billingParty', label: 'Billing Party', sortKey: 'billingParty', defaultEnabled: true },
  { key: 'mode', label: 'Shipment Mode', sortKey: 'mode', defaultEnabled: true },
  { key: 'sbNo', label: 'Shipping Bill Number', sortKey: 'sbNo', defaultEnabled: true },
  { key: 'sbDate', label: 'Shipping Bill Date', sortKey: 'sbDate', defaultEnabled: false },
  { key: 'hblNo', label: 'HBL / BL / AWB Number', sortKey: 'hblNo', defaultEnabled: true },
  { key: 'mblNo', label: 'MBL / MAWB Number', sortKey: 'mblNo', defaultEnabled: true },
  { key: 'pol', label: 'POL', sortKey: 'pol', defaultEnabled: true },
  { key: 'pod', label: 'POD', sortKey: 'pod', defaultEnabled: true },
  { key: 'linerAirline', label: 'Shipping Line / Airline', sortKey: 'linerAirline', defaultEnabled: true },
  { key: 'vesselFlight', label: 'Vessel / Voyage / Flight', sortKey: 'vesselFlight', defaultEnabled: true },
  { key: 'etd', label: 'ETD', sortKey: 'etd', defaultEnabled: true },
  { key: 'eta', label: 'ETA', sortKey: 'eta', defaultEnabled: true },
  { key: 'leoDate', label: 'LEO Date', sortKey: 'leoDate', defaultEnabled: false },
  { key: 'egmStatus', label: 'EGM Status', sortKey: 'egmStatus', defaultEnabled: true },
  { key: 'currentStatus', label: 'Job Status', sortKey: 'currentStatus', defaultEnabled: true },
  { key: 'tatStatus', label: 'Export TAT Status', sortKey: 'tatStatus', defaultEnabled: true },
  { key: 'billingStatus', label: 'Billing Status', sortKey: 'billingStatus', defaultEnabled: true },
  { key: 'serviceInvoiceNo', label: 'Service Invoice Number', sortKey: 'serviceInvoiceNo', defaultEnabled: false },
  { key: 'serviceInvoiceDate', label: 'Service Invoice Date', sortKey: 'serviceInvoiceDate', defaultEnabled: false },
  { key: 'docDispatchDate', label: 'Document Dispatch Date', sortKey: 'docDispatchDate', defaultEnabled: false },
  { key: 'docsToAccountsDate', label: 'Documents to Accounts Date', sortKey: 'docsToAccountsDate', defaultEnabled: false },
];

export const DEFAULT_EXPORT_DSR_COLUMN_KEYS = EXPORT_DSR_COLUMNS.filter((c) => c.defaultEnabled).map((c) => c.key);

function normalizeColumnKeys(keys, allColumns, defaultKeys) {
  if (!Array.isArray(keys)) return defaultKeys;
  const validSet = new Set(keys);
  const ordered = allColumns.map((c) => c.key).filter((k) => validSet.has(k));
  return ordered.length > 0 ? ordered : defaultKeys;
}

function getDsrExportValue(u, colKey, dateFmt) {
  switch (colKey) {
    case 'jobNo':
      return u.jobNo;
    case 'jobDate':
      return formatDate(u.jobDate || u.jobRefDate, dateFmt);
    case 'customerName':
      return u.customerName;
    case 'consignee':
      return u.consignee || '—';
    case 'billingParty':
      return u.billingParty;
    case 'mode':
      return u.mode || 'Not Available';
    case 'sbNo':
      return u.sbNo || '—';
    case 'sbDate':
      return u.sbDate ? formatDate(u.sbDate, dateFmt) : '—';
    case 'hblNo':
      return u.hblNo || '—';
    case 'mblNo':
      return u.mblNo || '—';
    case 'pol':
      return u.pol || '—';
    case 'pod':
      return u.pod || '—';
    case 'linerAirline':
      return u.linerAirline || '—';
    case 'vesselFlight':
      return u.vesselFlight || '—';
    case 'etd':
      return u.etd ? formatDate(u.etd, dateFmt) : '—';
    case 'eta':
      return u.eta ? formatDate(u.eta, dateFmt) : '—';
    case 'arrivalDate':
      return u.arrivalDate ? formatDate(u.arrivalDate, dateFmt) : '—';
    case 'leoDate':
      return u.leoDate ? formatDate(u.leoDate, dateFmt) : '—';
    case 'egmStatus':
      return u.egmStatus || '—';
    case 'boeNo':
      return u.boeNo || '—';
    case 'boeDate':
      return u.boeDate ? formatDate(u.boeDate, dateFmt) : '—';
    case 'currentStatus':
      return u.currentStatus;
    case 'tatStatus':
      return u.tatStatus;
    case 'billingStatus':
      return u.billingStatus;
    case 'serviceInvoiceNo':
      return u.serviceInvoiceNo || '—';
    case 'serviceInvoiceDate':
      return u.serviceInvoiceDate ? formatDate(u.serviceInvoiceDate, dateFmt) : '—';
    case 'docRecDate':
      return u.docRecDate ? formatDate(u.docRecDate, dateFmt) : '—';
    case 'docDispatchDate':
      return u.docDispatchDate ? formatDate(u.docDispatchDate, dateFmt) : '—';
    case 'docsToAccountsDate':
      return u.docsToAccountsDate ? formatDate(u.docsToAccountsDate, dateFmt) : '—';
    default:
      return '—';
  }
}

function renderDsrCell(u, colKey, dateFmt, isImport) {
  switch (colKey) {
    case 'jobNo':
      return (
        <td key={colKey} className="px-3.5 py-2.5 whitespace-nowrap">
          <div className="flex items-center gap-1.5">
            <span className="font-mono font-semibold text-blue-700 dark:text-blue-400">
              {u.jobNo}
            </span>
            {u.isOutOfTat && (
              <span
                title="Out of TAT — Immediate Attention"
                className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 dark:bg-rose-900/60 dark:text-rose-200 text-[10px] font-bold"
              >
                SLA!
              </span>
            )}
          </div>
          <div className="text-[10.5px] text-slate-400">{u.sourceScope}</div>
        </td>
      );
    case 'jobDate':
      return (
        <td key={colKey} className="px-3.5 py-2.5 font-mono tabular-nums whitespace-nowrap text-slate-700 dark:text-slate-300">
          {formatDate(u.jobDate || u.jobRefDate, dateFmt)}
        </td>
      );
    case 'customerName':
      return (
        <td key={colKey} className="px-3.5 py-2.5 font-medium text-slate-900 dark:text-slate-100 max-w-[190px] truncate" title={u.customerName}>
          {u.customerName}
        </td>
      );
    case 'consignee':
      return (
        <td key={colKey} className="px-3.5 py-2.5 text-slate-600 dark:text-slate-300 max-w-[160px] truncate" title={u.consignee || 'Not Available'}>
          {u.consignee || '—'}
        </td>
      );
    case 'billingParty':
      return (
        <td key={colKey} className="px-3.5 py-2.5 text-slate-700 dark:text-slate-300 max-w-[180px] truncate" title={u.billingParty}>
          {u.billingParty}
        </td>
      );
    case 'mode':
      return (
        <td key={colKey} className="px-3.5 py-2.5 whitespace-nowrap">
          <DsrStatusBadge status={u.mode || 'Not Available'} />
        </td>
      );
    case 'hblNo':
      return (
        <td key={colKey} className="px-3.5 py-2.5 font-mono whitespace-nowrap text-slate-700 dark:text-slate-300 max-w-[150px] truncate" title={u.hblNo || u.boeNo || ''}>
          <div>{u.hblNo || '—'}</div>
          {isImport && u.boeNo && <div className="text-[10.5px] text-slate-400">BOE {u.boeNo}</div>}
        </td>
      );
    case 'sbNo':
      return (
        <td key={colKey} className="px-3.5 py-2.5 font-mono whitespace-nowrap text-slate-700 dark:text-slate-300">
          {u.sbNo || '—'}
        </td>
      );
    case 'sbDate':
      return (
        <td key={colKey} className="px-3.5 py-2.5 font-mono tabular-nums whitespace-nowrap text-slate-600 dark:text-slate-300">
          {u.sbDate ? formatDate(u.sbDate, dateFmt) : '—'}
        </td>
      );
    case 'leoDate':
      return (
        <td key={colKey} className="px-3.5 py-2.5 font-mono tabular-nums whitespace-nowrap text-slate-600 dark:text-slate-300">
          {u.leoDate ? formatDate(u.leoDate, dateFmt) : '—'}
        </td>
      );
    case 'egmStatus':
      return (
        <td key={colKey} className="px-3.5 py-2.5 whitespace-nowrap">
          {u.egmStatus ? <DsrStatusBadge status={u.egmStatus} /> : <span className="text-slate-400">—</span>}
        </td>
      );
    case 'docDispatchDate':
      return (
        <td key={colKey} className="px-3.5 py-2.5 font-mono tabular-nums whitespace-nowrap text-slate-600 dark:text-slate-300">
          {u.docDispatchDate ? formatDate(u.docDispatchDate, dateFmt) : '—'}
        </td>
      );
    case 'mblNo':
      return (
        <td key={colKey} className="px-3.5 py-2.5 font-mono whitespace-nowrap text-slate-600 dark:text-slate-300 max-w-[140px] truncate" title={u.mblNo || ''}>
          {u.mblNo || '—'}
        </td>
      );
    case 'pol':
      return (
        <td key={colKey} className="px-3.5 py-2.5 whitespace-nowrap text-slate-700 dark:text-slate-300">
          {u.pol || '—'}
        </td>
      );
    case 'pod':
      return (
        <td key={colKey} className="px-3.5 py-2.5 whitespace-nowrap text-slate-700 dark:text-slate-300">
          {u.pod || '—'}
        </td>
      );
    case 'linerAirline':
      return (
        <td key={colKey} className="px-3.5 py-2.5 max-w-[150px] truncate text-slate-700 dark:text-slate-300" title={u.linerAirline || ''}>
          {u.linerAirline || '—'}
        </td>
      );
    case 'vesselFlight':
      return (
        <td key={colKey} className="px-3.5 py-2.5 max-w-[150px] truncate text-slate-700 dark:text-slate-300" title={u.vesselFlight || ''}>
          {u.vesselFlight || '—'}
        </td>
      );
    case 'etd':
      return (
        <td key={colKey} className="px-3.5 py-2.5 font-mono tabular-nums whitespace-nowrap text-slate-600 dark:text-slate-300">
          {u.etd ? formatDate(u.etd, dateFmt) : '—'}
        </td>
      );
    case 'eta':
      return (
        <td key={colKey} className="px-3.5 py-2.5 font-mono tabular-nums whitespace-nowrap text-slate-600 dark:text-slate-300">
          {u.eta ? formatDate(u.eta, dateFmt) : '—'}
        </td>
      );
    case 'arrivalDate':
      return (
        <td key={colKey} className="px-3.5 py-2.5 font-mono tabular-nums whitespace-nowrap text-slate-600 dark:text-slate-300">
          {u.arrivalDate ? formatDate(u.arrivalDate, dateFmt) : '—'}
        </td>
      );
    case 'boeNo':
      return (
        <td key={colKey} className="px-3.5 py-2.5 font-mono whitespace-nowrap text-slate-700 dark:text-slate-300">
          {u.boeNo || '—'}
        </td>
      );
    case 'boeDate':
      return (
        <td key={colKey} className="px-3.5 py-2.5 font-mono tabular-nums whitespace-nowrap text-slate-600 dark:text-slate-300">
          {u.boeDate ? formatDate(u.boeDate, dateFmt) : '—'}
        </td>
      );
    case 'currentStatus':
      return (
        <td key={colKey} className="px-3.5 py-2.5 whitespace-nowrap">
          <DsrStatusBadge status={u.currentStatus} />
        </td>
      );
    case 'tatStatus':
      return (
        <td key={colKey} className="px-3.5 py-2.5 whitespace-nowrap">
          <DsrStatusBadge status={u.tatStatus} />
        </td>
      );
    case 'billingStatus':
      return (
        <td key={colKey} className="px-3.5 py-2.5 whitespace-nowrap">
          <DsrStatusBadge status={u.billingStatus} />
        </td>
      );
    case 'serviceInvoiceNo':
      return (
        <td key={colKey} className="px-3.5 py-2.5 font-mono whitespace-nowrap text-slate-700 dark:text-slate-300">
          {u.serviceInvoiceNo || '—'}
        </td>
      );
    case 'serviceInvoiceDate':
      return (
        <td key={colKey} className="px-3.5 py-2.5 font-mono tabular-nums whitespace-nowrap text-slate-600 dark:text-slate-300">
          {u.serviceInvoiceDate ? formatDate(u.serviceInvoiceDate, dateFmt) : '—'}
        </td>
      );
    case 'docRecDate':
      return (
        <td key={colKey} className="px-3.5 py-2.5 font-mono tabular-nums whitespace-nowrap text-slate-600 dark:text-slate-300">
          {u.docRecDate ? formatDate(u.docRecDate, dateFmt) : '—'}
        </td>
      );
    case 'docsToAccountsDate':
      return (
        <td key={colKey} className="px-3.5 py-2.5 font-mono tabular-nums whitespace-nowrap text-slate-600 dark:text-slate-300">
          {u.docsToAccountsDate ? formatDate(u.docsToAccountsDate, dateFmt) : '—'}
        </td>
      );
    default:
      return (
        <td key={colKey} className="px-3.5 py-2.5 whitespace-nowrap text-slate-400">
          —
        </td>
      );
  }
}

export default function DsrTrackingSection({
  segment = 'Import',
  id,
  initialCustomer = 'All',
  initialBillingParty = 'All',
  initialFromDate = '',
  initialToDate = '',
  forceExpanded = false,
  externalFilterActive = false,
  externalAllowedIds = null,
  externalAllowedJobNos = null,
  externalFilterCriteria = null,
  externalFilterBadge = '',
}) {
  const {
    data,
    unifiedDsrJobs,
    setSelectedJobModal,
    notify,
    getSavedPageFilters,
    savePageFilters,
    getUserPreference,
    saveUserPreference,
  } = useApp();
  const isImport = segment === 'Import';
  const dateFmt = data?.settings?.reports?.dateFormat || 'DD-MMM-YYYY';
  const storageKey = `dsr-tracking-${segment.toLowerCase()}`;
  const savedState = getSavedPageFilters ? getSavedPageFilters(storageKey) : null;

  const columnCatalog = isImport ? IMPORT_DSR_COLUMNS : EXPORT_DSR_COLUMNS;
  const defaultColKeys = isImport ? DEFAULT_IMPORT_DSR_COLUMN_KEYS : DEFAULT_EXPORT_DSR_COLUMN_KEYS;
  const colPrefKey = isImport ? 'importDsrColumns' : 'exportDsrColumns';

  const savedCols = getUserPreference?.(colPrefKey, defaultColKeys);
  const enabledColKeys = useMemo(
    () => normalizeColumnKeys(savedCols, columnCatalog, defaultColKeys),
    [savedCols, columnCatalog, defaultColKeys]
  );
  const activeColumns = useMemo(() => {
    const enabledSet = new Set(enabledColKeys);
    return columnCatalog.filter((c) => enabledSet.has(c.key));
  }, [enabledColKeys, columnCatalog]);

  const [colConfigOpen, setColConfigOpen] = useState(false);
  const [draftColKeys, setDraftColKeys] = useState(enabledColKeys);

  const openColConfig = () => {
    setDraftColKeys(enabledColKeys);
    setColConfigOpen(true);
  };

  const toggleDraftCol = (key) => {
    setDraftColKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleSaveColConfig = () => {
    if (draftColKeys.length === 0) return;
    const ordered = columnCatalog.map((c) => c.key).filter((k) => draftColKeys.includes(k));
    saveUserPreference?.(colPrefKey, ordered);
    setColConfigOpen(false);
    notify?.(
      `Saved ${segment} DSR column configuration (${ordered.length} columns enabled).`,
      'success',
      'DSR Columns Updated'
    );
  };

  const [expanded, setExpanded] = useState(savedState?.expanded ?? true);
  const [search, setSearch] = useState(savedState?.search || '');
  const [fromDate, setFromDate] = useState(initialFromDate || savedState?.fromDate || '');
  const [toDate, setToDate] = useState(initialToDate || savedState?.toDate || '');
  const [customerFilter, setCustomerFilter] = useState(
    initialCustomer && initialCustomer !== 'All' ? initialCustomer : savedState?.customerFilter || 'All'
  );
  const [billingPartyFilter, setBillingPartyFilter] = useState(
    initialBillingParty && initialBillingParty !== 'All' ? initialBillingParty : savedState?.billingPartyFilter || 'All'
  );
  const [statusFilter, setStatusFilter] = useState(savedState?.statusFilter || 'All');
  const [tatFilter, setTatFilter] = useState(savedState?.tatFilter || 'All');
  const [sortConfig, setSortConfig] = useState(savedState?.sortConfig || { key: 'jobRefDate', direction: 'desc' });
  const [page, setPage] = useState(savedState?.page || 1);
  const [ffDetailRecord, setFfDetailRecord] = useState(null);

  useEffect(() => {
    savePageFilters?.(storageKey, {
      expanded,
      search,
      fromDate,
      toDate,
      customerFilter,
      billingPartyFilter,
      statusFilter,
      tatFilter,
      sortConfig,
      page,
    });
  }, [
    savePageFilters,
    storageKey,
    expanded,
    search,
    fromDate,
    toDate,
    customerFilter,
    billingPartyFilter,
    statusFilter,
    tatFilter,
    sortConfig,
    page,
  ]);

  useEffect(() => {
    if (forceExpanded) setExpanded(true);
  }, [forceExpanded]);

  useEffect(() => {
    if (initialCustomer && initialCustomer !== 'All') {
      setCustomerFilter(initialCustomer);
      setPage(1);
    }
  }, [initialCustomer]);

  useEffect(() => {
    if (initialBillingParty && initialBillingParty !== 'All') {
      setBillingPartyFilter(initialBillingParty);
      setPage(1);
    }
  }, [initialBillingParty]);

  useEffect(() => {
    if (initialFromDate !== undefined && initialFromDate !== '') {
      setFromDate(initialFromDate);
      setPage(1);
    }
    if (initialToDate !== undefined && initialToDate !== '') {
      setToDate(initialToDate);
      setPage(1);
    }
  }, [initialFromDate, initialToDate]);

  useEffect(() => {
    if (externalFilterActive) {
      setPage(1);
    }
  }, [externalFilterActive, externalAllowedIds, externalAllowedJobNos, externalFilterCriteria]);

  // Strict segment isolation using actual job classification field (`impExp`)
  // When parent dashboard top filters are active, synchronize matching records in real time.
  const segmentRecords = useMemo(() => {
    const base = (unifiedDsrJobs || []).filter((u) => String(u.impExp || '').trim() === segment);
    if (!externalFilterActive) return base;

    const crit = externalFilterCriteria || {};
    const q = String(crit.search || '').trim().toLowerCase();

    return base.filter((u) => {
      if (u.sourceScope !== 'Freight Forwarding') {
        const recId = u.rawRecord?.id ?? u.id;
        const normJobNo = normalizePartyKey(u.jobNo);
        const idHit = Boolean(externalAllowedIds && recId && externalAllowedIds.has(recId));
        const jobNoHit = Boolean(externalAllowedJobNos && normJobNo && externalAllowedJobNos.has(normJobNo));
        return idHit || jobNoHit;
      }

      // Freight Forwarding records: exclude if CHA-specific operational filters are active
      if (
        (crit.executive && crit.executive !== 'All') ||
        (crit.supplier && crit.supplier !== 'All') ||
        (crit.arrivalStage && crit.arrivalStage !== 'All') ||
        (crit.load && crit.load !== 'All')
      ) {
        return false;
      }

      const refDate = u.jobRefDate || u.jobDate || '';
      if (crit.period && !matchesPeriodFilter(refDate, crit.period)) return false;
      if ((crit.fromDate || crit.toDate) && !isDateInRange(refDate, crit.fromDate || '', crit.toDate || '')) {
        return false;
      }
      if (crit.customer && crit.customer !== 'All') {
        const cKey = normalizePartyKey(crit.customer);
        if (normalizePartyKey(u.customerName) !== cKey && normalizePartyKey(u.consignee) !== cKey) return false;
      }
      if (crit.billingParty && crit.billingParty !== 'All') {
        if (normalizePartyKey(u.billingParty) !== normalizePartyKey(crit.billingParty)) return false;
      }
      if (crit.mode && crit.mode !== 'All') {
        const um = String(u.mode || '').trim().toLowerCase();
        const want = String(crit.mode).trim().toLowerCase();
        if (want === 'sea') {
          if (um !== 'sea' && um !== 'ocean') return false;
        } else if (um !== want) {
          return false;
        }
      }
      if (crit.status && crit.status !== 'All') {
        const ust = String(u.currentStatus || '').trim().toLowerCase();
        const wst = String(crit.status).trim().toLowerCase();
        if (wst === 'pending') {
          if (ust !== 'pending' && ust !== 'customs pending' && ust !== 'live') return false;
        } else if (ust !== wst) {
          return false;
        }
      }
      if (crit.tat && crit.tat !== 'All') {
        const ut = String(u.tatStatus || '').trim().toLowerCase();
        if (crit.tat === 'OUT_OF_TAT' && !u.isOutOfTat) return false;
        if (crit.tat === 'IN_TAT' && ut !== 'in tat' && ut !== 'within tat') return false;
        if (crit.tat === 'PENDING' && ut !== 'pending' && ut !== 'not started') return false;
      }
      if (q) {
        const hit =
          (u.jobNo && u.jobNo.toLowerCase().includes(q)) ||
          (u.customerName && u.customerName.toLowerCase().includes(q)) ||
          (u.consignee && u.consignee.toLowerCase().includes(q)) ||
          (u.billingParty && u.billingParty.toLowerCase().includes(q)) ||
          (u.hblNo && u.hblNo.toLowerCase().includes(q)) ||
          (u.mblNo && u.mblNo.toLowerCase().includes(q)) ||
          (u.boeNo && u.boeNo.toLowerCase().includes(q)) ||
          (u.pol && u.pol.toLowerCase().includes(q)) ||
          (u.pod && u.pod.toLowerCase().includes(q)) ||
          (u.linerAirline && u.linerAirline.toLowerCase().includes(q)) ||
          (u.vesselFlight && u.vesselFlight.toLowerCase().includes(q));
        if (!hit) return false;
      }
      return true;
    });
  }, [unifiedDsrJobs, segment, externalFilterActive, externalAllowedIds, externalAllowedJobNos, externalFilterCriteria]);

  const summaryCounts = useMemo(() => {
    let cha = 0;
    let ff = 0;
    let completed = 0;
    let inTat = 0;
    let outOfTat = 0;
    let pending = 0;
    let inProgress = 0;

    segmentRecords.forEach((u) => {
      if (u.sourceScope === 'Freight Forwarding') ff += 1;
      else cha += 1;

      const st = String(u.currentStatus || '').toLowerCase();
      const tat = String(u.tatStatus || '').toLowerCase();
      if (st === 'completed' || st === 'closed') completed += 1;
      else if (st === 'in progress' || st === 'open') inProgress += 1;
      else if (st === 'customs pending' || st === 'pending' || st === 'live') pending += 1;

      if (u.isOutOfTat) outOfTat += 1;
      else if (tat === 'in tat' || tat === 'within tat') inTat += 1;
    });

    return {
      total: segmentRecords.length,
      cha,
      ff,
      completed,
      inTat,
      outOfTat,
      pending,
      inProgress,
    };
  }, [segmentRecords]);

  const customers = useMemo(() => {
    const s = new Set();
    segmentRecords.forEach((u) => u.customerName && s.add(u.customerName));
    return Array.from(s).sort();
  }, [segmentRecords]);

  const billingParties = useMemo(() => {
    const s = new Set();
    segmentRecords.forEach((u) => u.billingParty && s.add(u.billingParty));
    return Array.from(s).sort();
  }, [segmentRecords]);

  const jobStatusOptions = useMemo(() => {
    const s = new Set();
    segmentRecords.forEach((u) => u.currentStatus && s.add(u.currentStatus));
    return Array.from(s).sort();
  }, [segmentRecords]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return segmentRecords.filter((u) => {
      const refDate = u.jobRefDate || u.jobDate || '';
      if ((fromDate || toDate) && !isDateInRange(refDate, fromDate, toDate)) return false;
      if (customerFilter !== 'All' && u.customerName !== customerFilter) return false;
      if (billingPartyFilter !== 'All' && u.billingParty !== billingPartyFilter) return false;
      if (statusFilter !== 'All' && u.currentStatus !== statusFilter) return false;

      if (tatFilter === 'OUT_OF_TAT') {
        if (!u.isOutOfTat) return false;
      } else if (tatFilter === 'IN_TAT') {
        if (u.tatStatus !== 'Within TAT' && u.tatStatus !== 'In TAT') return false;
      } else if (tatFilter === 'PENDING') {
        if (u.tatStatus !== 'Pending' && u.tatStatus !== 'Not started') return false;
      } else if (tatFilter !== 'All' && u.tatStatus !== tatFilter) {
        return false;
      }

      if (q) {
        const hit =
          (u.jobNo && u.jobNo.toLowerCase().includes(q)) ||
          (u.customerName && u.customerName.toLowerCase().includes(q)) ||
          (u.consignee && u.consignee.toLowerCase().includes(q)) ||
          (u.billingParty && u.billingParty.toLowerCase().includes(q)) ||
          (u.hblNo && u.hblNo.toLowerCase().includes(q)) ||
          (u.mblNo && u.mblNo.toLowerCase().includes(q)) ||
          (u.boeNo && u.boeNo.toLowerCase().includes(q)) ||
          (u.sbNo && u.sbNo.toLowerCase().includes(q)) ||
          (u.egmStatus && u.egmStatus.toLowerCase().includes(q)) ||
          (u.pol && u.pol.toLowerCase().includes(q)) ||
          (u.pod && u.pod.toLowerCase().includes(q)) ||
          (u.linerAirline && u.linerAirline.toLowerCase().includes(q)) ||
          (u.vesselFlight && u.vesselFlight.toLowerCase().includes(q));
        if (!hit) return false;
      }
      return true;
    });
  }, [segmentRecords, fromDate, toDate, customerFilter, billingPartyFilter, statusFilter, tatFilter, search]);

  const sorted = useMemo(() => {
    const list = [...filtered];
    const { key, direction } = sortConfig;
    const mul = direction === 'asc' ? 1 : -1;
    list.sort((a, b) => String(a[key] ?? '').localeCompare(String(b[key] ?? '')) * mul);
    return list;
  }, [filtered, sortConfig]);

  const pageSize = 10;
  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = sorted.slice((safePage - 1) * pageSize, safePage * pageSize);

  const hasFilters =
    search !== '' ||
    fromDate !== '' ||
    toDate !== '' ||
    customerFilter !== 'All' ||
    billingPartyFilter !== 'All' ||
    statusFilter !== 'All' ||
    tatFilter !== 'All';

  const graphicalMetrics = useMemo(() => {
    let cha = 0;
    let ff = 0;
    let completed = 0;
    let billed = 0;
    let inTat = 0;
    let outOfTat = 0;
    let pendingTat = 0;
    let otherTat = 0;
    let pendingJobs = 0;
    let inProgress = 0;
    let ocean = 0;
    let air = 0;
    let modeMissing = 0;

    const statusCounts = new Map();
    const customerCounts = new Map();

    filtered.forEach((u) => {
      if (u.sourceScope === 'Freight Forwarding') ff += 1;
      else cha += 1;

      const st = u.currentStatus || 'Pending';
      statusCounts.set(st, (statusCounts.get(st) || 0) + 1);

      const stLower = st.toLowerCase();
      if (stLower === 'completed' || stLower === 'closed') completed += 1;
      else if (stLower === 'in progress' || stLower === 'open') inProgress += 1;
      else pendingJobs += 1;

      if (!u.isUnbilled) billed += 1;

      const tatLower = String(u.tatStatus || '').toLowerCase();
      if (u.isOutOfTat) outOfTat += 1;
      else if (tatLower === 'in tat' || tatLower === 'within tat') inTat += 1;
      else if (tatLower === 'pending' || tatLower === 'not started') pendingTat += 1;
      else otherTat += 1;

      const modeLower = String(u.mode || '').toLowerCase();
      if (modeLower === 'ocean' || modeLower === 'sea') ocean += 1;
      else if (modeLower === 'air') air += 1;
      else modeMissing += 1;

      const cname = u.customerName || '(Blank)';
      if (!customerCounts.has(cname)) {
        customerCounts.set(cname, { name: cname, count: 0, outTat: 0 });
      }
      const c = customerCounts.get(cname);
      c.count += 1;
      if (u.isOutOfTat) c.outTat += 1;
    });

    const total = filtered.length;
    const months = groupRecordsByMonth(filtered, (u) => u.jobRefDate || u.jobDate || '');
    const monthlyTrendData = months.map((m) => ({
      key: m.key,
      label: m.label,
      imports: isImport ? m.items.length : 0,
      exports: isImport ? 0 : m.items.length,
      total: m.items.length,
    }));

    const statusDonutData = Array.from(statusCounts.entries())
      .map(([status, count]) => ({ status, count }))
      .sort((a, b) => b.count - a.count);

    const topCustomers = Array.from(customerCounts.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 12)
      .map((c) => ({
        id: c.name,
        label: c.name,
        value: c.count,
        displayValue: `${c.count} jobs`,
        secondary: c.outTat > 0 ? `${c.outTat} Out of TAT` : 'All within SLA / Pending',
        color: isImport ? '#2563EB' : '#4F46E5',
        gradient: isImport
          ? 'linear-gradient(90deg, #38BDF8, #2563EB)'
          : 'linear-gradient(90deg, #818CF8, #4F46E5)',
      }));

    const evaluatedTat = inTat + outOfTat;
    const compliancePct = evaluatedTat > 0 ? Math.round((inTat / evaluatedTat) * 100) : 0;

    return {
      total,
      cha,
      ff,
      completed,
      completedPct: total > 0 ? Math.round((completed / total) * 100) : 0,
      billed,
      inTat,
      inTatPct: total > 0 ? Math.round((inTat / total) * 100) : 0,
      outOfTat,
      outOfTatPct: total > 0 ? Math.round((outOfTat / total) * 100) : 0,
      pendingTat,
      otherTat,
      pendingJobs,
      inProgress,
      ocean,
      air,
      modeMissing,
      evaluatedTat,
      compliancePct,
      monthlyTrendData,
      statusDonutData,
      topCustomers,
    };
  }, [filtered, isImport]);

  const resetFilters = () => {
    setSearch('');
    setFromDate('');
    setToDate('');
    setCustomerFilter('All');
    setBillingPartyFilter('All');
    setStatusFilter('All');
    setTatFilter('All');
    setPage(1);
  };

  const handleSort = (key) => {
    setSortConfig((prev) => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc',
    }));
  };

  const handleInspectRow = (u) => {
    if (u.rawRecord) {
      setSelectedJobModal(u.rawRecord);
    } else {
      setFfDetailRecord(u);
    }
  };

  const handleExportDsrCsv = () => {
    const headers = activeColumns.map((c) => c.label);
    const rows = sorted.map((u) => activeColumns.map((c) => getDsrExportValue(u, c.key, dateFmt)));

    exportToCsv(`KPS_${segment}_DSR_Tracking.csv`, headers, rows);
    notify?.(`Exported ${rows.length} ${segment} DSR tracking record(s).`, 'success', `${segment} DSR Exported`);
  };

  return (
    <>
      <section
        id={id || `${segment.toLowerCase()}-dsr-tracking`}
        aria-label={`${segment} DSR Tracking`}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs overflow-hidden"
      >
        {/* Header Bar */}
        <div className="px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center justify-center w-7 h-7 rounded-lg border ${
                  isImport
                    ? 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800'
                    : 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800'
                }`}
              >
                <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
              </span>
              <h2 className="text-base font-bold tracking-tight text-[#0B1B3B] dark:text-slate-100">
                {segment} DSR Tracking
              </h2>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                  isImport
                    ? 'bg-blue-50 text-blue-800 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800'
                    : 'bg-indigo-50 text-indigo-800 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800'
                }`}
              >
                {segment} Only · {summaryCounts.total} Jobs
              </span>
              {externalFilterActive && (
                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold border bg-cyan-50 text-cyan-800 border-cyan-200 dark:bg-cyan-950/50 dark:text-cyan-300 dark:border-cyan-800">
                  {externalFilterBadge || 'Synced with Top Filters'}
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Live unified {segment} DSR backed by shared KPS DSR source ({summaryCounts.cha} {segment} CHA · {summaryCounts.ff} Freight Forwarding {segment}).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Interactive Status Chips */}
            <button
              type="button"
              onClick={() => {
                setTatFilter((prev) => (prev === 'IN_TAT' ? 'All' : 'IN_TAT'));
                setExpanded(true);
                setPage(1);
              }}
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors ${
                tatFilter === 'IN_TAT'
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800'
              }`}
            >
              In TAT: {summaryCounts.inTat}
            </button>
            <button
              type="button"
              onClick={() => {
                setTatFilter((prev) => (prev === 'OUT_OF_TAT' ? 'All' : 'OUT_OF_TAT'));
                setExpanded(true);
                setPage(1);
              }}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors ${
                tatFilter === 'OUT_OF_TAT'
                  ? 'bg-rose-600 text-white border-rose-600'
                  : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800'
              }`}
            >
              <AlertTriangle className="w-3 h-3" aria-hidden="true" />
              <span>Out of TAT: {summaryCounts.outOfTat}</span>
            </button>
            <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold border bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800">
              Pending: {summaryCounts.pending}
            </span>
            <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold border bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800">
              In Progress: {summaryCounts.inProgress}
            </span>

            <button
              type="button"
              onClick={openColConfig}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0B1B3B] dark:text-blue-300 bg-blue-50/80 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 rounded-md hover:bg-blue-100 dark:hover:bg-blue-950/60 transition-colors whitespace-nowrap"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              <span>DSR Columns Config</span>
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-800">
                {activeColumns.length}/{columnCatalog.length}
              </span>
            </button>
            <button
              type="button"
              onClick={handleExportDsrCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              <IconDownload className="w-3.5 h-3.5" />
              <span>Export {segment} DSR CSV</span>
            </button>
            <button
              type="button"
              onClick={() => setExpanded((e) => !e)}
              aria-expanded={expanded}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#0B1B3B] dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-md transition-colors whitespace-nowrap"
            >
              {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              <span>{expanded ? 'Collapse' : 'Expand'}</span>
            </button>
          </div>
        </div>

        {expanded && (
          <div>
            {/* Graphical Summary KPI Cards + Charts */}
            <div className="p-4 bg-slate-50/50 dark:bg-slate-950/30 border-b border-slate-200 dark:border-slate-800 space-y-4">
              {/* 5 Graphical Metric Cards (Responsive) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3" aria-label={`${segment} DSR Graphical Cards`}>
                {/* Card 1: Total DSR Volume */}
                <button
                  type="button"
                  onClick={() => { setStatusFilter('All'); setTatFilter('All'); setPage(1); }}
                  className={`relative overflow-hidden text-left rounded-xl border p-3.5 transition-all bg-gradient-to-br ${
                    isImport
                      ? 'from-blue-50/85 via-white to-white dark:from-blue-950/35 dark:via-slate-900 dark:to-slate-900'
                      : 'from-indigo-50/85 via-white to-white dark:from-indigo-950/35 dark:via-slate-900 dark:to-slate-900'
                  } ${
                    statusFilter === 'All' && tatFilter === 'All'
                      ? 'border-blue-500 ring-2 ring-blue-500/20 shadow-xs'
                      : 'border-slate-200 dark:border-slate-800 hover:border-blue-400'
                  }`}
                >
                  <div className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${isImport ? 'from-cyan-500 to-blue-600' : 'from-indigo-500 to-violet-600'}`} />
                  <div className="flex items-start justify-between gap-2 pt-0.5">
                    <div>
                      <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        Total {segment} DSR
                      </div>
                      <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#0B1B3B] dark:text-slate-100">
                        {graphicalMetrics.total}
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-white/90 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300">
                      {graphicalMetrics.cha} CHA · {graphicalMetrics.ff} FF
                    </span>
                  </div>
                  <div className="mt-2.5">
                    <MiniSparkBars
                      values={graphicalMetrics.monthlyTrendData.map((d) => d.total)}
                      fill={isImport ? '#2563EB' : '#4F46E5'}
                    />
                  </div>
                </button>

                {/* Card 2: Completed / Billing Done (Green) */}
                <button
                  type="button"
                  onClick={() => { setStatusFilter(statusFilter === 'Completed' ? 'All' : 'Completed'); setPage(1); }}
                  className={`relative overflow-hidden text-left rounded-xl border p-3.5 transition-all bg-gradient-to-br from-emerald-50/85 via-white to-white dark:from-emerald-950/30 dark:via-slate-900 dark:to-slate-900 ${
                    statusFilter === 'Completed'
                      ? 'border-emerald-500 ring-2 ring-emerald-500/20 shadow-xs'
                      : 'border-emerald-200/80 dark:border-emerald-900/60 hover:border-emerald-400'
                  }`}
                >
                  <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-emerald-400 to-teal-600" />
                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <div>
                      <div className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
                        Completed
                      </div>
                      <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                        {graphicalMetrics.completed}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {graphicalMetrics.billed} billed / closed
                      </div>
                    </div>
                    <MiniRadialGauge pct={graphicalMetrics.completedPct} color="#059669" />
                  </div>
                </button>

                {/* Card 3: In TAT (Green) */}
                <button
                  type="button"
                  onClick={() => { setTatFilter(tatFilter === 'IN_TAT' ? 'All' : 'IN_TAT'); setPage(1); }}
                  className={`relative overflow-hidden text-left rounded-xl border p-3.5 transition-all bg-gradient-to-br from-teal-50/85 via-white to-white dark:from-teal-950/30 dark:via-slate-900 dark:to-slate-900 ${
                    tatFilter === 'IN_TAT'
                      ? 'border-teal-500 ring-2 ring-teal-500/20 shadow-xs'
                      : 'border-teal-200/80 dark:border-teal-900/60 hover:border-teal-400'
                  }`}
                >
                  <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-teal-400 to-emerald-600" />
                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <div>
                      <div className="text-[11px] font-semibold uppercase tracking-wide text-teal-700 dark:text-teal-400">
                        In TAT (Within SLA)
                      </div>
                      <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                        {graphicalMetrics.inTat}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {graphicalMetrics.compliancePct}% evaluated compliance
                      </div>
                    </div>
                    <MiniRadialGauge pct={graphicalMetrics.inTatPct} color="#0D9488" />
                  </div>
                </button>

                {/* Card 4: Out of TAT / Delayed (Red) */}
                <button
                  type="button"
                  onClick={() => { setTatFilter(tatFilter === 'OUT_OF_TAT' ? 'All' : 'OUT_OF_TAT'); setPage(1); }}
                  className={`relative overflow-hidden text-left rounded-xl border p-3.5 transition-all bg-gradient-to-br from-rose-50/90 via-white to-white dark:from-rose-950/35 dark:via-slate-900 dark:to-slate-900 ${
                    tatFilter === 'OUT_OF_TAT'
                      ? 'border-rose-500 ring-2 ring-rose-500/25 shadow-xs'
                      : 'border-rose-200/85 dark:border-rose-900/60 hover:border-rose-400'
                  }`}
                >
                  <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-rose-500 to-red-600" />
                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <div>
                      <div className="text-[11px] font-semibold uppercase tracking-wide text-rose-700 dark:text-rose-400">
                        Out of TAT
                      </div>
                      <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-rose-700 dark:text-rose-400">
                        {graphicalMetrics.outOfTat}
                      </div>
                      <div className="mt-0.5 text-[11px] text-rose-600/80 dark:text-rose-300/80">
                        SLA breached attention
                      </div>
                    </div>
                    <MiniRadialGauge pct={graphicalMetrics.outOfTatPct} color="#E11D48" />
                  </div>
                </button>

                {/* Card 5: Pending & In Progress (Orange + Blue) */}
                <button
                  type="button"
                  onClick={() => { setStatusFilter(statusFilter === 'In Progress' ? 'All' : 'In Progress'); setPage(1); }}
                  className={`relative overflow-hidden text-left rounded-xl border p-3.5 transition-all bg-gradient-to-br from-amber-50/80 via-white to-blue-50/40 dark:from-amber-950/25 dark:via-slate-900 dark:to-slate-900 ${
                    statusFilter === 'In Progress'
                      ? 'border-amber-500 ring-2 ring-amber-500/20 shadow-xs'
                      : 'border-amber-200/80 dark:border-amber-900/60 hover:border-amber-400'
                  }`}
                >
                  <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-amber-400 via-orange-500 to-blue-600" />
                  <div className="flex items-start justify-between gap-2 pt-0.5">
                    <div>
                      <div className="text-[11px] font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-400">
                        Active Pipeline
                      </div>
                      <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                        {graphicalMetrics.pendingJobs + graphicalMetrics.inProgress}
                      </div>
                    </div>
                    <span className="text-[10.5px] font-mono text-slate-600 dark:text-slate-300">
                      {graphicalMetrics.pendingJobs} Pend · {graphicalMetrics.inProgress} Prog
                    </span>
                  </div>
                  <div className="mt-3 space-y-1">
                    <MiniStackedBar
                      segments={[
                        { value: graphicalMetrics.pendingJobs, color: '#F59E0B' },
                        { value: graphicalMetrics.inProgress, color: '#2563EB' },
                      ]}
                    />
                    <div className="flex justify-between text-[10px] text-slate-500">
                      <span className="text-amber-700 dark:text-amber-400">Pending</span>
                      <span className="text-blue-700 dark:text-blue-400">In Progress</span>
                    </div>
                  </div>
                </button>
              </div>

              {/* 3 Interactive Graphical Charts Row */}
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4" aria-label={`${segment} DSR Visual Analytics`}>
                {/* Graph 1: Monthly DSR Volume Trend */}
                <div className="min-w-0 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-2xs flex flex-col justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-[#0B1B3B] dark:text-slate-100">
                      Monthly {segment} DSR Volume Trend
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Real-time monthly {segment} DSR shipment volume matching active filters.
                    </p>
                  </div>
                  <MonthlyJobTrendsChart
                    data={graphicalMetrics.monthlyTrendData}
                    lockedSeries={isImport ? 'import' : 'export'}
                  />
                </div>

                {/* Graph 2: Job Status Donut */}
                <div className="min-w-0 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-2xs flex flex-col justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-[#0B1B3B] dark:text-slate-100">
                      {segment} DSR Status Distribution
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Click any status segment to filter {segment} DSR records below.
                    </p>
                  </div>
                  {graphicalMetrics.statusDonutData.length > 0 ? (
                    <StatusDistributionDonut
                      items={graphicalMetrics.statusDonutData}
                      activeStatus={statusFilter}
                      onSelectStatus={(s) => {
                        setStatusFilter((prev) => (prev === s ? 'All' : s));
                        setPage(1);
                      }}
                    />
                  ) : (
                    <p className="text-xs text-slate-500 py-8 text-center">No status records for active filters.</p>
                  )}
                </div>

                {/* Graph 3: SLA Compliance Meter + Mode Split + Top Customers */}
                <div className="min-w-0 md:col-span-2 xl:col-span-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-2xs flex flex-col gap-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-[#0B1B3B] dark:text-slate-100">
                        SLA Health &amp; Top {isImport ? 'Importers' : 'Exporters'}
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Live TAT split &amp; top customer volume — click any customer to filter.
                      </p>
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[10.5px] font-mono font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 shrink-0">
                      {graphicalMetrics.compliancePct}% SLA
                    </span>
                  </div>

                  {/* Interactive TAT Progress Graphic */}
                  <div className="rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-3 space-y-2">
                    <MiniStackedBar
                      segments={[
                        { value: graphicalMetrics.inTat, color: '#10B981' },
                        { value: graphicalMetrics.pendingTat, color: '#F59E0B' },
                        { value: graphicalMetrics.outOfTat, color: '#F43F5E' },
                        { value: graphicalMetrics.otherTat, color: '#94A3B8' },
                      ]}
                    />
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[10.5px] font-mono">
                      <button
                        type="button"
                        onClick={() => { setTatFilter(tatFilter === 'IN_TAT' ? 'All' : 'IN_TAT'); setPage(1); }}
                        className="flex items-center justify-between px-2 py-1 rounded bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/60"
                      >
                        <span>In TAT</span>
                        <strong>{graphicalMetrics.inTat}</strong>
                      </button>
                      <button
                        type="button"
                        onClick={() => { setTatFilter(tatFilter === 'PENDING' ? 'All' : 'PENDING'); setPage(1); }}
                        className="flex items-center justify-between px-2 py-1 rounded bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200/70 dark:border-amber-800/60"
                      >
                        <span>Pending</span>
                        <strong>{graphicalMetrics.pendingTat}</strong>
                      </button>
                      <button
                        type="button"
                        onClick={() => { setTatFilter(tatFilter === 'OUT_OF_TAT' ? 'All' : 'OUT_OF_TAT'); setPage(1); }}
                        className="flex items-center justify-between px-2 py-1 rounded bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200/70 dark:border-rose-800/60"
                      >
                        <span>Out TAT</span>
                        <strong>{graphicalMetrics.outOfTat}</strong>
                      </button>
                      <div className="flex items-center justify-between px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                        <span>Ocean/Air</span>
                        <strong>{graphicalMetrics.ocean}/{graphicalMetrics.air}</strong>
                      </div>
                    </div>
                  </div>

                  {/* Top Customers Gradient Horizontal Bar List */}
                  <div className="flex-1 min-w-0">
                    <HorizontalBarList
                      items={graphicalMetrics.topCustomers}
                      defaultVisibleCount={4}
                      searchable={graphicalMetrics.topCustomers.length > 4}
                      searchPlaceholder="Filter DSR customer..."
                      activeId={customerFilter !== 'All' ? customerFilter : null}
                      onSelectItem={(item) => {
                        setCustomerFilter((prev) => (prev === item.id ? 'All' : item.id));
                        setPage(1);
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Filter Bar */}
            <div className="p-4 bg-slate-50/75 dark:bg-slate-950/40 border-b border-slate-200 dark:border-slate-800 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-2.5">
                <div className="xl:col-span-2 relative">
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                    Search {segment} DSR
                  </label>
                  <IconSearch className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 bottom-2 pointer-events-none" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                    placeholder={
                      isImport
                        ? 'Job No, Customer, HBL / BL / AWB, BOE...'
                        : 'Job No, Customer, SB No, HBL / BL / AWB...'
                    }
                    className="w-full pl-8 pr-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                    From Date
                  </label>
                  <input
                    type="date"
                    value={fromDate}
                    onChange={(e) => { setFromDate(e.target.value); setPage(1); }}
                    className="w-full px-2.5 py-1.5 text-xs font-mono rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                    To Date
                  </label>
                  <input
                    type="date"
                    value={toDate}
                    onChange={(e) => { setToDate(e.target.value); setPage(1); }}
                    className="w-full px-2.5 py-1.5 text-xs font-mono rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                    Customer
                  </label>
                  <select
                    value={customerFilter}
                    onChange={(e) => { setCustomerFilter(e.target.value); setPage(1); }}
                    className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  >
                    <option value="All">All Customers ({customers.length})</option>
                    {customers.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                    Billing Party
                  </label>
                  <select
                    value={billingPartyFilter}
                    onChange={(e) => { setBillingPartyFilter(e.target.value); setPage(1); }}
                    className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  >
                    <option value="All">All Billing Parties ({billingParties.length})</option>
                    {billingParties.map((b) => (
                      <option key={b} value={b}>{b}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                    Job Status
                  </label>
                  <select
                    value={statusFilter}
                    onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
                    className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  >
                    <option value="All">All Job Statuses</option>
                    {jobStatusOptions.map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    TAT Status:
                  </label>
                  <select
                    value={tatFilter}
                    onChange={(e) => { setTatFilter(e.target.value); setPage(1); }}
                    className="px-2.5 py-1 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  >
                    <option value="All">All TAT Statuses</option>
                    <option value="IN_TAT">In TAT / Within TAT</option>
                    <option value="OUT_OF_TAT">Out of TAT / Delayed</option>
                    <option value="PENDING">Pending / Not Started</option>
                    <option value="Check Dates">Check Dates</option>
                  </select>
                  {hasFilters && (
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    >
                      <IconClose className="w-3.5 h-3.5" />
                      <span>Reset DSR Filters</span>
                    </button>
                  )}
                </div>
                <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  Showing {sorted.length} of {segmentRecords.length} {segment} DSR records
                </span>
              </div>
            </div>

            {/* Empty States */}
            {segmentRecords.length === 0 ? (
              <EmptyState
                title={`No ${segment} DSR records available`}
                description={`Add a ${segment} job or import dataset records to populate ${segment} DSR Tracking.`}
              />
            ) : paginated.length === 0 ? (
              <EmptyState
                title={`No ${segment} DSR records match the selected filters`}
                description="Reset DSR filters or widen the date range to view matching jobs."
                actionLabel="Reset DSR Filters"
                onAction={resetFilters}
              />
            ) : (
              <>
                {/* Mobile Responsive Cards (< 768px) */}
                <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
                  {paginated.map((u) => (
                    <div
                      key={u._uniqueKey}
                      onClick={() => handleInspectRow(u)}
                      className={`p-3.5 space-y-2 cursor-pointer transition-colors ${
                        u.isOutOfTat
                          ? 'bg-rose-50/55 dark:bg-rose-950/20 border-l-4 border-l-rose-500'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs font-mono font-bold text-[#0B1B3B] dark:text-blue-400">
                              {u.jobNo}
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-medium text-slate-600 dark:text-slate-300">
                              {u.sourceScope}
                            </span>
                            {u.isOutOfTat && (
                              <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300 text-[10px] font-semibold">
                                Out of TAT
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {u.customerName}
                          </div>
                          {u.billingParty && u.billingParty !== u.customerName && (
                            <div className="text-[11px] text-slate-500 truncate">BP: {u.billingParty}</div>
                          )}
                        </div>
                        <span className="text-[11px] font-mono text-slate-500 shrink-0">
                          {formatDate(u.jobDate || u.jobRefDate, dateFmt)}
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        <DsrStatusBadge status={u.currentStatus} />
                        <DsrStatusBadge status={u.tatStatus} />
                        <DsrStatusBadge status={u.billingStatus} />
                      </div>

                      <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] text-slate-600 dark:text-slate-400 pt-1">
                        <div>Mode: <span className="font-medium text-slate-800 dark:text-slate-200">{u.mode || 'Not Available'}</span></div>
                        <div>{isImport ? `BOE: ${u.boeNo || '—'}` : `SB: ${u.sbNo || '—'}`}</div>
                        <div>HBL/BL: <span className="font-mono">{u.hblNo || '—'}</span></div>
                        <div>MBL: <span className="font-mono">{u.mblNo || '—'}</span></div>
                        <div>POL→POD: {u.pol || '—'} → {u.pod || '—'}</div>
                        <div>ETA: <span className="font-mono">{u.eta ? formatDate(u.eta, dateFmt) : '—'}</span></div>
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <span className="text-[11px] text-slate-500 truncate">
                          {u.vesselFlight || u.linerAirline || 'Click to inspect job details'}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); handleInspectRow(u); }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-800 rounded-md hover:bg-blue-50 dark:hover:bg-blue-950/40"
                        >
                          <IconEye className="w-3 h-3" />
                          <span>Details</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Desktop Table (>= 768px) */}
                <div className="hidden md:block overflow-x-auto">
                  <table
                    className="w-full text-left border-collapse"
                    style={{ minWidth: `${Math.max(640, activeColumns.length * 125)}px` }}
                  >
                    <thead className="bg-slate-50 dark:bg-slate-950/80 border-b border-slate-200 dark:border-slate-800">
                      <tr>
                        {activeColumns.map((col) => (
                          <SortableTh
                            key={col.key}
                            label={col.label}
                            sortKey={col.sortKey}
                            sortConfig={sortConfig}
                            onSort={handleSort}
                          />
                        ))}
                        <th className="px-3.5 py-2.5 text-xs font-semibold text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800 text-right whitespace-nowrap">
                          Details
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                      {paginated.map((u) => (
                        <tr
                          key={u._uniqueKey}
                          onClick={() => handleInspectRow(u)}
                          className={`cursor-pointer transition-colors ${
                            u.isOutOfTat
                              ? 'bg-rose-50/55 dark:bg-rose-950/20 hover:bg-rose-100/50 dark:hover:bg-rose-950/35 border-l-4 border-l-rose-500'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                          }`}
                        >
                          {activeColumns.map((col) => renderDsrCell(u, col.key, dateFmt, isImport))}
                          <td className="px-3.5 py-2.5 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              onClick={() => handleInspectRow(u)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-800 rounded-md hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors"
                            >
                              <IconEye className="w-3.5 h-3.5" />
                              <span>Inspect</span>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <PaginationBar
                  page={safePage}
                  totalPages={totalPages}
                  totalItems={sorted.length}
                  pageSize={pageSize}
                  onPageChange={setPage}
                />
              </>
            )}
          </div>
        )}
      </section>

      {/* Complete Details Modal for Freight Forwarding DSR Records */}
      <Modal
        open={Boolean(ffDetailRecord)}
        onClose={() => setFfDetailRecord(null)}
        title={ffDetailRecord ? `${ffDetailRecord.jobNo} · ${ffDetailRecord.sourceScope} (${ffDetailRecord.impExp})` : ''}
        subtitle={
          ffDetailRecord?.ffRecord?.segment
            ? `Segment: ${ffDetailRecord.ffRecord.segment} · Classification: ${ffDetailRecord.impExp}`
            : ''
        }
        maxWidth="max-w-3xl"
        footer={
          <button
            type="button"
            onClick={() => setFfDetailRecord(null)}
            className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors"
          >
            Close
          </button>
        }
      >
        {ffDetailRecord && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <DsrStatusBadge status={ffDetailRecord.currentStatus} />
              <DsrStatusBadge status={ffDetailRecord.tatStatus} />
              <DsrStatusBadge status={ffDetailRecord.billingStatus} />
              <DsrStatusBadge status={ffDetailRecord.mode || 'Not Available'} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1">
              <DetailField label="Job Number" value={ffDetailRecord.jobNo} mono />
              <DetailField label="Job Date" value={formatDate(ffDetailRecord.jobDate || ffDetailRecord.jobRefDate, dateFmt)} mono />
              <DetailField label={isImport ? 'Importer / Customer' : 'Shipper / Customer'} value={ffDetailRecord.customerName} />
              <DetailField label="Consignee" value={ffDetailRecord.consignee} />
              <DetailField label="Billing Party" value={ffDetailRecord.billingParty} />
              <DetailField label="Shipment Mode / Type" value={[ffDetailRecord.mode, ffDetailRecord.shipmentType].filter(Boolean).join(' · ')} />
              <DetailField label="HBL / BL / AWB Number" value={ffDetailRecord.hblNo} mono />
              <DetailField label="MBL / MAWB Number" value={ffDetailRecord.mblNo} mono />
              <DetailField label="POL (Port of Loading)" value={ffDetailRecord.pol} />
              <DetailField label="POD (Port of Discharge)" value={ffDetailRecord.pod} />
              <DetailField label="Shipping Line / Airline" value={ffDetailRecord.linerAirline} />
              <DetailField label="Vessel / Voyage / Flight" value={ffDetailRecord.vesselFlight} />
              <DetailField label="ETD" value={ffDetailRecord.etd ? formatDate(ffDetailRecord.etd, dateFmt) : '—'} mono />
              <DetailField label="ETA" value={ffDetailRecord.eta ? formatDate(ffDetailRecord.eta, dateFmt) : '—'} mono />
              <DetailField
                label={isImport ? 'Arrival Date (ATA)' : 'Departure Date (ATD)'}
                value={
                  isImport
                    ? ffDetailRecord.arrivalDate
                      ? formatDate(ffDetailRecord.arrivalDate, dateFmt)
                      : '—'
                    : ffDetailRecord.ffRecord?.atd
                    ? formatDate(ffDetailRecord.ffRecord.atd, dateFmt)
                    : '—'
                }
                mono
              />
              <DetailField label="Delivery Date" value={ffDetailRecord.deliveryDate ? formatDate(ffDetailRecord.deliveryDate, dateFmt) : '—'} mono />
              <DetailField label="Billed Sale Value" value={ffDetailRecord.invoiceAmount !== null ? formatINR(ffDetailRecord.invoiceAmount) : '—'} mono />
              <DetailField label="Remarks" value={ffDetailRecord.remarks} />
            </div>
          </div>
        )}
      </Modal>

      {/* DSR Columns Configuration Modal (Independent per segment & per user) */}
      <Modal
        open={colConfigOpen}
        onClose={() => setColConfigOpen(false)}
        title={`${segment} DSR Columns Config`}
        subtitle={`Select which columns appear in the ${segment} DSR Tracking table and CSV export. Preferences are saved independently per user.`}
        maxWidth="max-w-3xl"
        footer={
          <div className="flex flex-wrap items-center justify-between gap-2 w-full">
            <span className="text-[11px] font-mono text-slate-500">
              {draftColKeys.length} of {columnCatalog.length} columns selected
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setColConfigOpen(false)}
                className="px-3.5 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={draftColKeys.length === 0}
                onClick={handleSaveColConfig}
                className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-[#0B1B3B] hover:bg-[#132957] disabled:opacity-50 disabled:cursor-not-allowed text-white shadow-xs transition-colors"
              >
                Save Configuration
              </button>
            </div>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 p-3">
            <div className="text-xs font-medium text-slate-700 dark:text-slate-200">
              Enabled Columns:{' '}
              <span className="font-mono font-bold text-[#0B1B3B] dark:text-blue-400">
                {draftColKeys.length} / {columnCatalog.length}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setDraftColKeys(columnCatalog.map((c) => c.key))}
                className="px-2.5 py-1 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                Select All
              </button>
              <button
                type="button"
                onClick={() => setDraftColKeys([])}
                className="px-2.5 py-1 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                Deselect All
              </button>
              <button
                type="button"
                onClick={() => setDraftColKeys(defaultColKeys)}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-950/60 transition-colors"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                <span>Reset to Default</span>
              </button>
            </div>
          </div>

          {draftColKeys.length === 0 && (
            <div className="rounded-lg border border-rose-200 bg-rose-50/80 dark:border-rose-800 dark:bg-rose-950/30 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
              Select at least one column before saving the {segment} DSR configuration.
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-[55vh] overflow-y-auto pr-1">
            {columnCatalog.map((col) => {
              const checked = draftColKeys.includes(col.key);
              return (
                <label
                  key={col.key}
                  className={`flex items-center justify-between gap-2.5 rounded-xl border px-3 py-2.5 cursor-pointer transition-all text-xs ${
                    checked
                      ? 'border-blue-500/70 bg-blue-50/50 dark:bg-blue-950/30 dark:border-blue-600 text-slate-900 dark:text-slate-100 shadow-2xs'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:border-slate-300'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleDraftCol(col.key)}
                      className="sr-only"
                    />
                    <span
                      className={`inline-flex items-center justify-center w-4 h-4 rounded border shrink-0 transition-colors ${
                        checked
                          ? 'bg-[#0B1B3B] border-[#0B1B3B] text-white dark:bg-blue-600 dark:border-blue-600'
                          : 'bg-white dark:bg-slate-950 border-slate-300 dark:border-slate-700'
                      }`}
                    >
                      {checked && <Check className="w-3 h-3" aria-hidden="true" />}
                    </span>
                    <span className="font-medium truncate">{col.label}</span>
                  </span>
                  {col.defaultEnabled && (
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 shrink-0">
                      Default
                    </span>
                  )}
                </label>
              );
            })}
          </div>
        </div>
      </Modal>
    </>
  );
}
