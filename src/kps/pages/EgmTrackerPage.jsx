import React, { useState, useMemo, useEffect } from 'react';
import { useApp } from '../context/AppContext.jsx';
import { PageHeader, SortableTh, PaginationBar, EmptyState } from '../components/CommonUI.jsx';
import { HorizontalBarList } from '../components/Charts.jsx';
import { IconDownload, IconChevronLeft, IconClose } from '../components/Icons.jsx';
import { formatDate, getStatusTone, exportToCsv } from '../utils/formatters.js';
import { buildPeriodOptions, matchesPeriodFilter } from '../utils/periodFilters.js';
import { createEmailEgmSample100 } from '../data/managementSampleData.js';
import { getEgmErrorMeaning } from '../services/kpsDataService.js';

function StatusBadge({ status }) {
  const tone = getStatusTone(status);
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded border text-xs font-medium whitespace-nowrap ${tone.text} ${tone.subtleBg} ${tone.border}`}
    >
      {status || '—'}
    </span>
  );
}

export default function EgmTrackerPage() {
  const { computedExportJobs, data, setSelectedJobModal, navParams, clearNavParams, navHistory, goBack } = useApp();
  const pageSize = data.settings?.reports?.rowsPerPage || 15;

  const [datasetMode, setDatasetMode] = useState('live'); // 'live' | 'emailSample'
  const [yearFilter, setYearFilter] = useState('All');
  const [monthFilter, setMonthFilter] = useState('All');
  const [weekFilter, setWeekFilter] = useState('All');
  const [dayFilter, setDayFilter] = useState('All');
  const [shipperFilter, setShipperFilter] = useState('All');
  const [billingPartyFilter, setBillingPartyFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [sortConfig, setSortConfig] = useState({ key: 'sbDate', direction: 'desc' });
  const [page, setPage] = useState(1);

  const sampleRecords = useMemo(() => createEmailEgmSample100(), []);

  useEffect(() => {
    if (navParams) {
      if (navParams.datasetMode) setDatasetMode(navParams.datasetMode);
      if (navParams.egmCategory) setCategoryFilter(navParams.egmCategory);
      if (navParams.shipper) setShipperFilter(navParams.shipper);
      if (navParams.billingParty) setBillingPartyFilter(navParams.billingParty);
      setPage(1);
      clearNavParams();
    }
  }, [navParams, clearNavParams]);

  const activeRecords = useMemo(() => {
    if (datasetMode === 'emailSample') return sampleRecords;
    return computedExportJobs.map((j) => {
      const isCleared = j.egmCategory === 'Cleared';
      const isPendingError = j.egmCategory === 'E Error' || j.egmCategory === 'S Error' || j.egmCategory === 'Pending';
      return {
        ...j,
        errorMeaning: getEgmErrorMeaning(j.egmStatus, false),
        shippingLineAction: isCleared ? 'Final EGM Manifest Filed' : isPendingError ? 'Pending Liner / Terminal Verification (No log in CSV)' : '—',
        shipperAction: isCleared ? 'None Required' : isPendingError ? 'Pending Amendment Confirmation (No log in CSV)' : '—',
        chaAction: isCleared ? 'Closed in Register' : isPendingError ? 'Active Follow-Up Queue' : 'Update EGM Status in Register',
        currentStatus: isCleared ? 'Completed EGM' : isPendingError ? `Pending (${j.egmCategory})` : j.egmCategory,
        pendingSince: isCleared ? '' : j.sbDate || j.leoDate || j.jobRefDate,
      };
    });
  }, [datasetMode, sampleRecords, computedExportJobs]);

  const periodOptions = useMemo(
    () => buildPeriodOptions(activeRecords, (r) => r.sbDate || r.jobRefDate || r.jobDate),
    [activeRecords]
  );

  const partyOptions = useMemo(() => {
    const shippers = new Set();
    const billingParties = new Set();
    activeRecords.forEach((r) => {
      if (r.customerName) shippers.add(r.customerName);
      if (r.billingParty) billingParties.add(r.billingParty);
    });
    return {
      shippers: Array.from(shippers).sort(),
      billingParties: Array.from(billingParties).sort(),
    };
  }, [activeRecords]);

  const baseFiltered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeRecords.filter((r) => {
      const refDate = r.sbDate || r.jobRefDate || r.jobDate;
      if (!matchesPeriodFilter(refDate, { year: yearFilter, month: monthFilter, week: weekFilter, day: dayFilter })) {
        return false;
      }
      if (shipperFilter !== 'All' && r.customerName !== shipperFilter) return false;
      if (billingPartyFilter !== 'All' && r.billingParty !== billingPartyFilter) return false;
      if (q) {
        const hay = `${r.jobNo} ${r.sbNo} ${r.egmNo} ${r.egmStatus} ${r.egmCategory} ${r.customerName} ${r.billingParty}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [activeRecords, yearFilter, monthFilter, weekFilter, dayFilter, shipperFilter, billingPartyFilter, search]);

  const summary = useMemo(() => {
    let sbFiled = 0;
    let cleared = 0;
    let eError = 0;
    let sError = 0;
    let pendingNoError = 0;
    let notFiled = 0;
    let statusBlank = 0;

    baseFiltered.forEach((r) => {
      if (r.sbNo) sbFiled += 1;
      if (r.egmCategory === 'Cleared') cleared += 1;
      else if (r.egmCategory === 'E Error') eError += 1;
      else if (r.egmCategory === 'S Error') sError += 1;
      else if (r.egmCategory === 'Pending') pendingNoError += 1;
      else if (r.egmCategory === 'Not Filed') notFiled += 1;
      else statusBlank += 1;
    });

    const pendingEgmAction = eError + sError + pendingNoError;
    return {
      totalJobs: baseFiltered.length,
      sbFiled,
      cleared,
      eError,
      sError,
      pendingNoError,
      pendingEgmAction,
      notFiled,
      statusBlank,
    };
  }, [baseFiltered]);

  const filtered = useMemo(() => {
    if (categoryFilter === 'All') return baseFiltered;
    if (categoryFilter === 'Pending for EGM') {
      return baseFiltered.filter(
        (r) => r.egmCategory === 'E Error' || r.egmCategory === 'S Error' || r.egmCategory === 'Pending'
      );
    }
    return baseFiltered.filter((r) => r.egmCategory === categoryFilter);
  }, [baseFiltered, categoryFilter]);

  const sorted = useMemo(() => {
    const arr = [...filtered];
    arr.sort((a, b) => {
      const { key, direction } = sortConfig;
      const mult = direction === 'asc' ? 1 : -1;
      return String(a[key] || '').localeCompare(String(b[key] || '')) * mult;
    });
    return arr;
  }, [filtered, sortConfig]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = useMemo(
    () => sorted.slice((safePage - 1) * pageSize, safePage * pageSize),
    [sorted, safePage, pageSize]
  );

  const errorChartItems = useMemo(() => {
    return [
      { label: 'Cleared EGM', value: summary.cleared, sublabel: `${summary.cleared} SB cleared`, color: '#059669' },
      { label: 'S Error (Shipping Bill)', value: summary.sError, sublabel: `${summary.sError} INMAA1/INENR1/INTUT1 S errors`, color: '#e11d48' },
      { label: 'E Error (EGM / Stuffing)', value: summary.eError, sublabel: `${summary.eError} STUFF / HIST / E errors`, color: '#be123c' },
      { label: 'Pending (Stuffing / Rotation)', value: summary.pendingNoError, sublabel: `${summary.pendingNoError} awaiting EGM closure`, color: '#d97706' },
      ...(summary.statusBlank > 0
        ? [{ label: 'Status Not Updated in CSV', value: summary.statusBlank, sublabel: `${summary.statusBlank} blank EGM cells`, color: '#64748b' }]
        : []),
    ];
  }, [summary]);

  const shipperErrorBars = useMemo(() => {
    const map = new Map();
    baseFiltered.forEach((r) => {
      if (r.egmCategory !== 'E Error' && r.egmCategory !== 'S Error') return;
      const key = r.customerName || 'Unknown Shipper';
      const cur = map.get(key) || { label: key, eCount: 0, sCount: 0, total: 0 };
      if (r.egmCategory === 'E Error') cur.eCount += 1;
      else cur.sCount += 1;
      cur.total += 1;
      map.set(key, cur);
    });
    return Array.from(map.values())
      .sort((a, b) => b.total - a.total)
      .slice(0, 7)
      .map((item) => ({
        label: item.label,
        value: item.total,
        sublabel: `${item.eCount} E Error · ${item.sCount} S Error`,
        color: '#e11d48',
      }));
  }, [baseFiltered]);

  const hasActiveFilter =
    yearFilter !== 'All' ||
    monthFilter !== 'All' ||
    weekFilter !== 'All' ||
    dayFilter !== 'All' ||
    shipperFilter !== 'All' ||
    billingPartyFilter !== 'All' ||
    categoryFilter !== 'All' ||
    search.trim() !== '';

  const clearFilters = () => {
    setYearFilter('All');
    setMonthFilter('All');
    setWeekFilter('All');
    setDayFilter('All');
    setShipperFilter('All');
    setBillingPartyFilter('All');
    setCategoryFilter('All');
    setSearch('');
    setPage(1);
  };

  const handleSort = (key) => {
    setSortConfig((prev) => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc',
    }));
  };

  const handleExport = () => {
    exportToCsv(
      `kps-egm-tracker-${datasetMode}`,
      ['Job No', 'SB No', 'SB Date', 'Shipper', 'Billing Party', 'EGM No', 'EGM Date', 'Raw EGM Status / Code', 'Category', 'Meaning', 'Shipping Line Action', 'Shipper Action', 'CHA Action', 'Current Status', 'Pending Since', 'Remarks'],
      sorted.map((r) => [
        r.jobNo,
        r.sbNo,
        r.sbDate,
        r.customerName,
        r.billingParty,
        r.egmNo,
        r.egmDate,
        r.egmStatus,
        r.egmCategory,
        r.errorMeaning,
        r.shippingLineAction,
        r.shipperAction,
        r.chaAction,
        r.currentStatus,
        r.pendingSince,
        r.remarks,
      ])
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="EGM & Error Resolution Tracker"
        description="Track Shipping Bill filing, EGM clearance, and port-wise E Error / S Error resolution queues."
        actions={
          <>
            {navHistory.length > 0 && (
              <button
                type="button"
                onClick={goBack}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap"
              >
                <IconChevronLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
            )}
            <div className="inline-flex rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => {
                  setDatasetMode('live');
                  setPage(1);
                }}
                className={`px-2.5 py-1 rounded font-medium transition-colors ${
                  datasetMode === 'live'
                    ? 'bg-blue-700 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                Live Excel ({computedExportJobs.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setDatasetMode('emailSample');
                  setPage(1);
                }}
                className={`px-2.5 py-1 rounded font-medium transition-colors ${
                  datasetMode === 'emailSample'
                    ? 'bg-amber-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                Email Sample (100)
              </button>
            </div>
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap"
            >
              <IconDownload className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          </>
        }
      />

      {datasetMode === 'emailSample' ? (
        <div className="rounded-lg border border-amber-200 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/30 px-4 py-3 text-xs text-amber-900 dark:text-amber-200">
          <span className="font-semibold">Illustrative Management Email Sample (100 SB Filed):</span> Demonstrates 50 Pending for EGM (10 E Error + 40 S Error) and 50 Completed EGM with sample action workflows. Switch back to <strong>Live Excel ({computedExportJobs.length})</strong> anytime for uploaded CSV records.
        </div>
      ) : (
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/70 px-4 py-2.5 text-xs text-slate-600 dark:text-slate-400">
          <span className="font-semibold text-slate-800 dark:text-slate-200">Live Workbook Reconciliation:</span>{' '}
          Raw port/stuffing status codes (<code className="text-[11px]">STUFF / E</code>, <code className="text-[11px]">INMAA1 S</code>, <code className="text-[11px]">INENR1 S</code>, etc.) are parsed dynamically from the Export register. Official ICEGATE error code meanings &amp; stakeholder action logs are explicitly shown as placeholders pending business mapping.
        </div>
      )}

      {/* KPI Strip */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4" aria-label="EGM KPIs">
        <button
          type="button"
          onClick={() => {
            setCategoryFilter('All');
            setPage(1);
          }}
          className={`text-left rounded-lg border p-4 transition-colors ${
            categoryFilter === 'All'
              ? 'border-blue-600 bg-blue-50/60 dark:bg-blue-950/40'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-blue-400'
          }`}
        >
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Total SB Filed</div>
          <div className="mt-1.5 text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">{summary.sbFiled}</div>
          <div className="mt-1 text-[11px] text-slate-500">Out of {summary.totalJobs} export jobs</div>
        </button>

        <button
          type="button"
          onClick={() => {
            setCategoryFilter(categoryFilter === 'Pending for EGM' ? 'All' : 'Pending for EGM');
            setPage(1);
          }}
          className={`text-left rounded-lg border p-4 transition-colors ${
            categoryFilter === 'Pending for EGM'
              ? 'border-amber-600 bg-amber-50/70 dark:bg-amber-950/40'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-amber-400'
          }`}
        >
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Pending for EGM</div>
          <div className="mt-1.5 text-2xl font-bold tabular-nums text-amber-700 dark:text-amber-400">{summary.pendingEgmAction}</div>
          <div className="mt-1 text-[11px] text-slate-500">
            {summary.eError} E Error + {summary.sError} S Error + {summary.pendingNoError} Queue
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setCategoryFilter(categoryFilter === 'Cleared' ? 'All' : 'Cleared');
            setPage(1);
          }}
          className={`text-left rounded-lg border p-4 transition-colors ${
            categoryFilter === 'Cleared'
              ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/40'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-emerald-400'
          }`}
        >
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Completed EGM</div>
          <div className="mt-1.5 text-2xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">{summary.cleared}</div>
          <div className="mt-1 text-[11px] text-slate-500">EGM / HIST / Scroll Closed</div>
        </button>

        <button
          type="button"
          onClick={() => {
            setCategoryFilter(categoryFilter === 'E Error' ? 'All' : 'E Error');
            setPage(1);
          }}
          className={`text-left rounded-lg border p-4 transition-colors ${
            categoryFilter === 'E Error'
              ? 'border-rose-600 bg-rose-50/70 dark:bg-rose-950/40'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-rose-400'
          }`}
        >
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">E Error Breakdown</div>
          <div className="mt-1.5 text-2xl font-bold tabular-nums text-rose-700 dark:text-rose-400">{summary.eError}</div>
          <div className="mt-1 text-[11px] text-slate-500">STUFF / E, HIST / E, EGM_ERR</div>
        </button>

        <button
          type="button"
          onClick={() => {
            setCategoryFilter(categoryFilter === 'S Error' ? 'All' : 'S Error');
            setPage(1);
          }}
          className={`text-left rounded-lg border p-4 transition-colors ${
            categoryFilter === 'S Error'
              ? 'border-rose-600 bg-rose-50/70 dark:bg-rose-950/40'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-rose-400'
          }`}
        >
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">S Error Breakdown</div>
          <div className="mt-1.5 text-2xl font-bold tabular-nums text-rose-700 dark:text-rose-400">{summary.sError}</div>
          <div className="mt-1 text-[11px] text-slate-500">INMAA1 S, INENR1 S, INTUT1 S</div>
        </button>
      </section>

      {/* Filters */}
      <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Year Wise</label>
            <select
              value={yearFilter}
              onChange={(e) => {
                setYearFilter(e.target.value);
                setPage(1);
              }}
              className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            >
              <option value="All">All Years</option>
              {periodOptions.years.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Month Wise</label>
            <select
              value={monthFilter}
              onChange={(e) => {
                setMonthFilter(e.target.value);
                setPage(1);
              }}
              className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            >
              <option value="All">All Months</option>
              {periodOptions.months.map((m) => (
                <option key={m.value} value={m.value}>{m.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Week Wise</label>
            <select
              value={weekFilter}
              onChange={(e) => {
                setWeekFilter(e.target.value);
                setPage(1);
              }}
              className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            >
              <option value="All">All Weeks</option>
              {periodOptions.weeks.map((w) => (
                <option key={w.value} value={w.value}>{w.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Day Wise</label>
            <select
              value={dayFilter}
              onChange={(e) => {
                setDayFilter(e.target.value);
                setPage(1);
              }}
              className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            >
              <option value="All">All Days</option>
              {periodOptions.days.slice(0, 60).map((d) => (
                <option key={d} value={d}>{formatDate(d)}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Shipper</label>
            <select
              value={shipperFilter}
              onChange={(e) => {
                setShipperFilter(e.target.value);
                setPage(1);
              }}
              className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            >
              <option value="All">All Shippers</option>
              {partyOptions.shippers.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Billing Party</label>
            <select
              value={billingPartyFilter}
              onChange={(e) => {
                setBillingPartyFilter(e.target.value);
                setPage(1);
              }}
              className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            >
              <option value="All">All Billing Parties</option>
              {partyOptions.billingParties.map((b) => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">EGM Category</label>
            <select
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
              className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            >
              <option value="All">All Categories</option>
              <option value="Pending for EGM">Pending for EGM (E + S + Queue)</option>
              <option value="E Error">E Error Only</option>
              <option value="S Error">S Error Only</option>
              <option value="Pending">Pending (Stuffing / Queue)</option>
              <option value="Cleared">Completed EGM (Cleared)</option>
              <option value="Status Not Updated">Status Not Updated (Blank)</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search Job No, SB No, EGM No, Error Code, Shipper..."
            className="w-full sm:w-80 px-3 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
          />
          {hasActiveFilter && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <IconClose className="w-3.5 h-3.5" />
              <span>Clear Filters</span>
            </button>
          )}
        </div>
      </section>

      {/* Error Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
            EGM Status &amp; Error Category Distribution
          </h2>
          <HorizontalBarList items={errorChartItems} />
        </div>
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
            Top Shippers with Pending E / S Errors
          </h2>
          {shipperErrorBars.length ? (
            <HorizontalBarList items={shipperErrorBars} />
          ) : (
            <p className="text-xs text-slate-500 py-4">No pending E or S errors in the current selection.</p>
          )}
        </div>
      </div>

      {/* Detailed EGM Register */}
      <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              EGM &amp; Error Resolution Register ({sorted.length})
            </h2>
            <p className="text-xs text-slate-500">
              {datasetMode === 'live'
                ? 'Click any live Excel row to inspect full milestone dates or update EGM status/remarks.'
                : 'Email sample cohort showing structured error meaning & multi-party action queue.'}
            </p>
          </div>
        </div>

        {paginated.length === 0 ? (
          <EmptyState
            title="No EGM records match filters"
            description="Adjust period, shipper, or error category filters to view records."
            actionLabel="Clear Filters"
            onAction={clearFilters}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/60">
                <tr>
                  <SortableTh label="Job No" sortKey="jobNo" sortConfig={sortConfig} onSort={handleSort} />
                  <SortableTh label="SB No / Date" sortKey="sbNo" sortConfig={sortConfig} onSort={handleSort} />
                  <SortableTh label="Shipper / Billing Party" sortKey="customerName" sortConfig={sortConfig} onSort={handleSort} />
                  <SortableTh label="Error Code / Status" sortKey="egmStatus" sortConfig={sortConfig} onSort={handleSort} />
                  <SortableTh label="Category" sortKey="egmCategory" sortConfig={sortConfig} onSort={handleSort} />
                  <th className="px-3.5 py-2.5 text-xs font-semibold text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                    Meaning &amp; Action Queue
                  </th>
                  <SortableTh label="Current Status" sortKey="currentStatus" sortConfig={sortConfig} onSort={handleSort} />
                  <SortableTh label="Pending Since" sortKey="pendingSince" sortConfig={sortConfig} onSort={handleSort} />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {paginated.map((r) => (
                  <tr
                    key={r.id}
                    onClick={() => {
                      if (datasetMode === 'live') setSelectedJobModal(r);
                    }}
                    className={`${datasetMode === 'live' ? 'cursor-pointer' : ''} hover:bg-slate-50/80 dark:hover:bg-slate-800/40`}
                  >
                    <td className="px-3.5 py-2.5 font-medium text-blue-700 dark:text-blue-400 whitespace-nowrap">
                      {r.jobNo}
                    </td>
                    <td className="px-3.5 py-2.5 whitespace-nowrap">
                      <div className="font-medium text-slate-900 dark:text-slate-100">{r.sbNo || '—'}</div>
                      <div className="text-[11px] text-slate-500">{formatDate(r.sbDate)}</div>
                    </td>
                    <td className="px-3.5 py-2.5 max-w-[200px]">
                      <div className="truncate font-medium text-slate-800 dark:text-slate-200" title={r.customerName}>
                        {r.customerName}
                      </div>
                      <div className="truncate text-[11px] text-slate-500" title={r.billingParty}>
                        BP: {r.billingParty}
                      </div>
                    </td>
                    <td className="px-3.5 py-2.5 whitespace-nowrap font-mono text-[11px] text-slate-800 dark:text-slate-200">
                      {r.egmStatus || '—'}
                    </td>
                    <td className="px-3.5 py-2.5 whitespace-nowrap">
                      <StatusBadge status={r.egmCategory} />
                    </td>
                    <td className="px-3.5 py-2.5 max-w-[280px]">
                      <div className="text-slate-700 dark:text-slate-300 line-clamp-2" title={r.errorMeaning}>
                        {r.errorMeaning}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500 truncate" title={`Line: ${r.shippingLineAction} | Shipper: ${r.shipperAction} | CHA: ${r.chaAction}`}>
                        Liner: {r.shippingLineAction} · CHA: {r.chaAction}
                      </div>
                    </td>
                    <td className="px-3.5 py-2.5 whitespace-nowrap">
                      <StatusBadge status={r.currentStatus} />
                    </td>
                    <td className="px-3.5 py-2.5 whitespace-nowrap text-slate-600 dark:text-slate-400">
                      {formatDate(r.pendingSince)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <PaginationBar
          page={safePage}
          totalPages={totalPages}
          totalItems={sorted.length}
          pageSize={pageSize}
          onPageChange={setPage}
        />
      </section>
    </div>
  );
}
