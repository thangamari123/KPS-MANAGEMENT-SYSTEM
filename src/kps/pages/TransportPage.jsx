import React, { useState, useMemo, useEffect } from 'react';
import { useApp } from '../context/AppContext.jsx';
import { PageHeader, SortableTh, PaginationBar, EmptyState, Modal } from '../components/CommonUI.jsx';
import { HorizontalBarList } from '../components/Charts.jsx';
import { IconDownload, IconChevronLeft, IconClose } from '../components/Icons.jsx';
import { formatDate, getStatusTone, exportToCsv } from '../utils/formatters.js';
import { buildPeriodOptions, matchesPeriodFilter } from '../utils/periodFilters.js';
import { INTEGRATION_CAPABILITY_MANIFEST } from '../services/kpsDataService.js';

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

export default function TransportPage() {
  const { data, navParams, clearNavParams, updateTransportVehicle, navHistory, goBack } = useApp();
  const fleet = data.transportFleet || [];
  const pageSize = data.settings?.reports?.rowsPerPage || 15;

  const [yearFilter, setYearFilter] = useState('All');
  const [monthFilter, setMonthFilter] = useState('All');
  const [weekFilter, setWeekFilter] = useState('All');
  const [dayFilter, setDayFilter] = useState('All');
  const [consigneeFilter, setConsigneeFilter] = useState('All');
  const [shipperFilter, setShipperFilter] = useState('All');
  const [billingPartyFilter, setBillingPartyFilter] = useState('All');
  const [dropLocationFilter, setDropLocationFilter] = useState('All');
  const [loadFilter, setLoadFilter] = useState('All');
  const [tatFilter, setTatFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [sortConfig, setSortConfig] = useState({ key: 'utilizationPct', direction: 'asc' });
  const [page, setPage] = useState(1);

  const [editingVeh, setEditingVeh] = useState(null);
  const [editForm, setEditForm] = useState({
    loadStatus: 'In Load',
    notInLoadReason: '',
    tatStatus: 'In TAT',
    currentStatus: '',
    outOfTatReason: '',
    utilizationPct: 80,
  });

  useEffect(() => {
    if (navParams) {
      if (navParams.loadFilter) setLoadFilter(navParams.loadFilter);
      if (navParams.tatFilter) setTatFilter(navParams.tatFilter);
      if (navParams.consignee) setConsigneeFilter(navParams.consignee);
      if (navParams.dropLocation) setDropLocationFilter(navParams.dropLocation);
      setPage(1);
      clearNavParams();
    }
  }, [navParams, clearNavParams]);

  const periodOptions = useMemo(() => buildPeriodOptions(fleet, (r) => r.dispatchDate), [fleet]);

  const filterOptions = useMemo(() => {
    const consignees = new Set();
    const shippers = new Set();
    const billingParties = new Set();
    const locations = new Set();
    fleet.forEach((v) => {
      if (v.consignee && v.consignee !== '—') consignees.add(v.consignee);
      if (v.shipper && v.shipper !== '—') shippers.add(v.shipper);
      if (v.billingParty && v.billingParty !== '—') billingParties.add(v.billingParty);
      if (v.dropLocation) locations.add(v.dropLocation);
    });
    return {
      consignees: Array.from(consignees).sort(),
      shippers: Array.from(shippers).sort(),
      billingParties: Array.from(billingParties).sort(),
      locations: Array.from(locations).sort(),
    };
  }, [fleet]);

  const baseFiltered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return fleet.filter((v) => {
      if (!matchesPeriodFilter(v.dispatchDate, { year: yearFilter, month: monthFilter, week: weekFilter, day: dayFilter })) {
        return false;
      }
      if (consigneeFilter !== 'All' && v.consignee !== consigneeFilter) return false;
      if (shipperFilter !== 'All' && v.shipper !== shipperFilter) return false;
      if (billingPartyFilter !== 'All' && v.billingParty !== billingPartyFilter) return false;
      if (dropLocationFilter !== 'All' && v.dropLocation !== dropLocationFilter) return false;
      if (q) {
        const hay = `${v.vehicleNo} ${v.driverName} ${v.jobNo} ${v.customer} ${v.dropLocation} ${v.currentStatus} ${v.outOfTatReason}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [fleet, yearFilter, monthFilter, weekFilter, dayFilter, consigneeFilter, shipperFilter, billingPartyFilter, dropLocationFilter, search]);

  const summary = useMemo(() => {
    let total = baseFiltered.length;
    let inLoad = 0;
    let notInLoad = 0;
    let inTat = 0;
    let outOfTat = 0;
    let reasonMaint = 0;
    let reasonNoDriver = 0;
    let reasonNoLoad = 0;

    baseFiltered.forEach((v) => {
      if (v.loadStatus === 'In Load') inLoad += 1;
      else {
        notInLoad += 1;
        if (v.notInLoadReason === 'Maintenance') reasonMaint += 1;
        else if (v.notInLoadReason === 'No Driver') reasonNoDriver += 1;
        else reasonNoLoad += 1;
      }
      if (v.tatStatus === 'In TAT') inTat += 1;
      else if (v.tatStatus === 'Out of TAT') outOfTat += 1;
    });

    return { total, inLoad, notInLoad, inTat, outOfTat, reasonMaint, reasonNoDriver, reasonNoLoad };
  }, [baseFiltered]);

  const filtered = useMemo(() => {
    return baseFiltered.filter((v) => {
      if (loadFilter !== 'All' && v.loadStatus !== loadFilter) return false;
      if (tatFilter !== 'All' && v.tatStatus !== tatFilter) return false;
      return true;
    });
  }, [baseFiltered, loadFilter, tatFilter]);

  const sorted = useMemo(() => {
    const arr = [...filtered];
    arr.sort((a, b) => {
      const { key, direction } = sortConfig;
      const mult = direction === 'asc' ? 1 : -1;
      if (key === 'utilizationPct' || key === 'tripsCount') {
        return ((Number(a[key]) || 0) - (Number(b[key]) || 0)) * mult;
      }
      return String(a[key] || '').localeCompare(String(b[key]) || '') * mult;
    });
    return arr;
  }, [filtered, sortConfig]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = useMemo(
    () => sorted.slice((safePage - 1) * pageSize, safePage * pageSize),
    [sorted, safePage, pageSize]
  );

  const outOfTatList = useMemo(() => baseFiltered.filter((v) => v.tatStatus === 'Out of TAT'), [baseFiltered]);

  const utilizationBars = useMemo(() => {
    return [...baseFiltered]
      .sort((a, b) => (Number(a.utilizationPct) || 0) - (Number(b.utilizationPct) || 0))
      .slice(0, 8)
      .map((v) => ({
        label: `${v.vehicleNo} (${v.customer === 'Internal Yard (KPS Fleet)' ? 'Idle' : v.dropLocation})`,
        value: Number(v.utilizationPct) || 0,
        sublabel: `${v.utilizationPct}% utilized · ${v.tripsCount} trips · ${v.loadStatus}`,
        color: v.utilizationPct < 60 ? '#e11d48' : v.utilizationPct < 75 ? '#d97706' : '#059669',
      }));
  }, [baseFiltered]);

  const customerUtilization = useMemo(() => {
    const map = new Map();
    baseFiltered.forEach((v) => {
      const cust = v.customer || 'Unassigned';
      const cur = map.get(cust) || { customer: cust, vehicles: 0, trips: 0, utilSum: 0, inTat: 0, outTat: 0 };
      cur.vehicles += 1;
      cur.trips += Number(v.tripsCount) || 0;
      cur.utilSum += Number(v.utilizationPct) || 0;
      if (v.tatStatus === 'In TAT') cur.inTat += 1;
      if (v.tatStatus === 'Out of TAT') cur.outTat += 1;
      map.set(cust, cur);
    });
    return Array.from(map.values()).sort((a, b) => a.utilSum / a.vehicles - b.utilSum / b.vehicles);
  }, [baseFiltered]);

  const hasActiveFilter =
    yearFilter !== 'All' ||
    monthFilter !== 'All' ||
    weekFilter !== 'All' ||
    dayFilter !== 'All' ||
    consigneeFilter !== 'All' ||
    shipperFilter !== 'All' ||
    billingPartyFilter !== 'All' ||
    dropLocationFilter !== 'All' ||
    loadFilter !== 'All' ||
    tatFilter !== 'All' ||
    search.trim() !== '';

  const clearFilters = () => {
    setYearFilter('All');
    setMonthFilter('All');
    setWeekFilter('All');
    setDayFilter('All');
    setConsigneeFilter('All');
    setShipperFilter('All');
    setBillingPartyFilter('All');
    setDropLocationFilter('All');
    setLoadFilter('All');
    setTatFilter('All');
    setSearch('');
    setPage(1);
  };

  const handleSort = (key) => {
    setSortConfig((prev) => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc',
    }));
  };

  const openEditModal = (v) => {
    setEditingVeh(v);
    setEditForm({
      loadStatus: v.loadStatus || 'In Load',
      notInLoadReason: v.notInLoadReason || '',
      tatStatus: v.tatStatus || 'In TAT',
      currentStatus: v.currentStatus || '',
      outOfTatReason: v.outOfTatReason || '',
      utilizationPct: v.utilizationPct || 0,
    });
  };

  const saveEdit = (e) => {
    e.preventDefault();
    if (!editingVeh) return;
    updateTransportVehicle(editingVeh.id, {
      ...editForm,
      notInLoadReason: editForm.loadStatus === 'Not in Load' ? editForm.notInLoadReason || 'No Load' : '',
      utilizationPct: Math.min(100, Math.max(0, Number(editForm.utilizationPct) || 0)),
    });
    setEditingVeh(null);
  };

  const handleExport = () => {
    exportToCsv(
      'kps-transport-fleet',
      ['Vehicle No', 'Driver', 'Job No', 'Customer', 'Drop Location', 'Dispatch Date', 'Load Status', 'Idle Reason', 'TAT Status', 'Delay', 'Out-of-TAT Reason', 'Utilization %', 'Trips'],
      sorted.map((v) => [
        v.vehicleNo,
        v.driverName,
        v.jobNo,
        v.customer,
        v.dropLocation,
        v.dispatchDate,
        v.loadStatus,
        v.notInLoadReason,
        v.tatStatus,
        v.delayDuration,
        v.outOfTatReason,
        v.utilizationPct,
        v.tripsCount,
      ])
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Transport & Fleet Performance Dashboard"
        description="Track active fleet deployment, idle truck causes, Out-of-TAT deliveries, and underutilized capacity."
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

      {/* Honest Missing Source Banner */}
      <div className="rounded-lg border border-amber-200 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/30 px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div className="text-xs text-amber-900 dark:text-amber-200">
          <span className="font-semibold">Illustrative Sample Fleet ({INTEGRATION_CAPABILITY_MANIFEST.transportWorkbook.statusLabel}):</span>{' '}
          {INTEGRATION_CAPABILITY_MANIFEST.transportWorkbook.note} Vehicle trip profitability is omitted until freight rate &amp; diesel cost masters are supplied.
        </div>
        <span className="shrink-0 inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-200 border border-amber-300 dark:border-amber-700">
          15-Vehicle Demo Fleet
        </span>
      </div>

      {/* 5 Management KPI Cards */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4" aria-label="Transport KPIs">
        <button
          type="button"
          onClick={() => {
            setLoadFilter('All');
            setTatFilter('All');
            setPage(1);
          }}
          className={`text-left rounded-lg border p-4 transition-colors ${
            loadFilter === 'All' && tatFilter === 'All'
              ? 'border-blue-600 bg-blue-50/60 dark:bg-blue-950/40'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-blue-400'
          }`}
        >
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Total No. of Vehicles</div>
          <div className="mt-1.5 text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">{summary.total}</div>
          <div className="mt-1 text-[11px] text-slate-500">All fleet units in filter</div>
        </button>

        <button
          type="button"
          onClick={() => {
            setLoadFilter(loadFilter === 'In Load' ? 'All' : 'In Load');
            setTatFilter('All');
            setPage(1);
          }}
          className={`text-left rounded-lg border p-4 transition-colors ${
            loadFilter === 'In Load'
              ? 'border-emerald-600 bg-emerald-50/60 dark:bg-emerald-950/40'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-emerald-400'
          }`}
        >
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Vehicles in Load</div>
          <div className="mt-1.5 text-2xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">{summary.inLoad}</div>
          <div className="mt-1 text-[11px] text-slate-500">Active dispatch / delivery</div>
        </button>

        <button
          type="button"
          onClick={() => {
            setLoadFilter(loadFilter === 'Not in Load' ? 'All' : 'Not in Load');
            setTatFilter('All');
            setPage(1);
          }}
          className={`text-left rounded-lg border p-4 transition-colors ${
            loadFilter === 'Not in Load'
              ? 'border-amber-600 bg-amber-50/70 dark:bg-amber-950/40'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-amber-400'
          }`}
        >
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Vehicles Not in Load</div>
          <div className="mt-1.5 text-2xl font-bold tabular-nums text-amber-700 dark:text-amber-400">{summary.notInLoad}</div>
          <div className="mt-1 text-[11px] text-slate-500">
            Maint: {summary.reasonMaint} · Driver: {summary.reasonNoDriver} · No Load: {summary.reasonNoLoad}
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setTatFilter(tatFilter === 'In TAT' ? 'All' : 'In TAT');
            setLoadFilter('All');
            setPage(1);
          }}
          className={`text-left rounded-lg border p-4 transition-colors ${
            tatFilter === 'In TAT'
              ? 'border-emerald-600 bg-emerald-50/60 dark:bg-emerald-950/40'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-emerald-400'
          }`}
        >
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Vehicles in TAT</div>
          <div className="mt-1.5 text-2xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">{summary.inTat}</div>
          <div className="mt-1 text-[11px] text-slate-500">On-schedule trips</div>
        </button>

        <button
          type="button"
          onClick={() => {
            setTatFilter(tatFilter === 'Out of TAT' ? 'All' : 'Out of TAT');
            setLoadFilter('All');
            setPage(1);
          }}
          className={`text-left rounded-lg border p-4 transition-colors ${
            tatFilter === 'Out of TAT'
              ? 'border-rose-600 bg-rose-50/70 dark:bg-rose-950/40'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-rose-400'
          }`}
        >
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Out of TAT Vehicles</div>
          <div className="mt-1.5 text-2xl font-bold tabular-nums text-rose-700 dark:text-rose-400">{summary.outOfTat}</div>
          <div className="mt-1 text-[11px] text-slate-500">Delayed trips needing action</div>
        </button>
      </section>

      {/* Filters */}
      <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Year Wise</label>
            <select value={yearFilter} onChange={(e) => { setYearFilter(e.target.value); setPage(1); }} className="w-full px-2 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800">
              <option value="All">All Years</option>
              {periodOptions.years.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Month Wise</label>
            <select value={monthFilter} onChange={(e) => { setMonthFilter(e.target.value); setPage(1); }} className="w-full px-2 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800">
              <option value="All">All Months</option>
              {periodOptions.months.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Week Wise</label>
            <select value={weekFilter} onChange={(e) => { setWeekFilter(e.target.value); setPage(1); }} className="w-full px-2 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800">
              <option value="All">All Weeks</option>
              {periodOptions.weeks.map((w) => <option key={w.value} value={w.value}>{w.label}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Day Wise</label>
            <select value={dayFilter} onChange={(e) => { setDayFilter(e.target.value); setPage(1); }} className="w-full px-2 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800">
              <option value="All">All Days</option>
              {periodOptions.days.map((d) => <option key={d} value={d}>{formatDate(d)}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Consignee</label>
            <select value={consigneeFilter} onChange={(e) => { setConsigneeFilter(e.target.value); setPage(1); }} className="w-full px-2 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800">
              <option value="All">All Consignees</option>
              {filterOptions.consignees.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Shipper</label>
            <select value={shipperFilter} onChange={(e) => { setShipperFilter(e.target.value); setPage(1); }} className="w-full px-2 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800">
              <option value="All">All Shippers</option>
              {filterOptions.shippers.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Billing Party</label>
            <select value={billingPartyFilter} onChange={(e) => { setBillingPartyFilter(e.target.value); setPage(1); }} className="w-full px-2 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800">
              <option value="All">All Billing Parties</option>
              {filterOptions.billingParties.map((b) => <option key={b} value={b}>{b}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Drop Location</label>
            <select value={dropLocationFilter} onChange={(e) => { setDropLocationFilter(e.target.value); setPage(1); }} className="w-full px-2 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800">
              <option value="All">All Drop Locations</option>
              {filterOptions.locations.map((loc) => <option key={loc} value={loc}>{loc}</option>)}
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
            placeholder="Search Vehicle No, Driver, Customer, Job No, Drop Location..."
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

      {/* Not-In-Load Breakdown & Out-of-TAT Priority Monitor */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
            Not-in-Load Reason Breakdown
          </h2>
          <HorizontalBarList
            items={[
              { label: 'Maintenance', value: summary.reasonMaint, sublabel: `${summary.reasonMaint} truck(s) in workshop`, color: '#e11d48' },
              { label: 'No Driver', value: summary.reasonNoDriver, sublabel: `${summary.reasonNoDriver} awaiting driver`, color: '#d97706' },
              { label: 'No Load', value: summary.reasonNoLoad, sublabel: `${summary.reasonNoLoad} idle on bench`, color: '#64748b' },
            ]}
          />
          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500">
            Profitability per vehicle requires validated KPS Transport freight &amp; operating cost inputs.
          </div>
        </div>

        <div className="lg:col-span-2 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Out of TAT Exception Monitor ({outOfTatList.length})
              </h2>
              <p className="text-xs text-slate-500">Vehicles exceeding planned dispatch/unloading schedule</p>
            </div>
            <StatusBadge status="Out of TAT" />
          </div>
          {outOfTatList.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">Zero Out-of-TAT vehicles in the active filter.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                    <th className="py-2 pr-3 font-medium">Vehicle</th>
                    <th className="py-2 pr-3 font-medium">Customer / Location</th>
                    <th className="py-2 pr-3 font-medium">Planned vs Actual</th>
                    <th className="py-2 pr-3 font-medium">Delay</th>
                    <th className="py-2 font-medium">Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {outOfTatList.map((v) => (
                    <tr key={v.id}>
                      <td className="py-2 pr-3 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">{v.vehicleNo}</td>
                      <td className="py-2 pr-3">
                        <div className="text-slate-800 dark:text-slate-200">{v.customer}</div>
                        <div className="text-[11px] text-slate-500">{v.dropLocation} · Job {v.jobNo}</div>
                      </td>
                      <td className="py-2 pr-3 whitespace-nowrap text-[11px] text-slate-600 dark:text-slate-400">
                        <div>Plan: {v.plannedTime}</div>
                        <div>Act: {v.actualTime}</div>
                      </td>
                      <td className="py-2 pr-3 font-semibold text-rose-700 dark:text-rose-400 whitespace-nowrap">{v.delayDuration}</td>
                      <td className="py-2 text-slate-700 dark:text-slate-300">{v.outOfTatReason || v.currentStatus}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Lowest Utilization Chart, Customer-Wise & Drop Location-Wise Utilization */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center justify-between gap-2 mb-1">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Vehicle-wise Utilization (Lowest First)
            </h2>
            <button
              type="button"
              onClick={() => {
                setLoadFilter('All');
                setSearch('');
                setSortConfig({ key: 'utilizationPct', direction: 'asc' });
                setPage(1);
              }}
              className="text-[11px] font-medium text-blue-700 dark:text-blue-400 hover:underline shrink-0"
            >
              Underutilized (&lt;70%: {baseFiltered.filter((v) => Number(v.utilizationPct) < 70).length})
            </button>
          </div>
          <p className="text-xs text-slate-500 mb-3">Sorted lowest % first to spot underutilized vehicles</p>
          <HorizontalBarList items={utilizationBars} />
        </div>

        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 overflow-hidden">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-1">
            Customer-Wise Fleet Utilization
          </h2>
          <p className="text-xs text-slate-500 mb-3">Profitability column intentionally withheld pending rate sheet</p>
          <div className="overflow-x-auto max-h-64">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 dark:bg-slate-800/60">
                <tr>
                  <th className="px-3 py-2 font-semibold text-slate-600 dark:text-slate-300">Customer</th>
                  <th className="px-3 py-2 font-semibold text-slate-600 dark:text-slate-300 text-right">Trucks</th>
                  <th className="px-3 py-2 font-semibold text-slate-600 dark:text-slate-300 text-right">Trips</th>
                  <th className="px-3 py-2 font-semibold text-slate-600 dark:text-slate-300 text-right">Avg Util %</th>
                  <th className="px-3 py-2 font-semibold text-slate-600 dark:text-slate-300">Profitability</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {customerUtilization.map((c) => {
                  const avg = Math.round(c.utilSum / Math.max(1, c.vehicles));
                  return (
                    <tr key={c.customer}>
                      <td className="px-3 py-2 font-medium text-slate-800 dark:text-slate-200 max-w-[160px] truncate" title={c.customer}>
                        {c.customer}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">{c.vehicles}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{c.trips}</td>
                      <td className={`px-3 py-2 text-right tabular-nums font-semibold ${avg < 65 ? 'text-rose-600' : 'text-emerald-700 dark:text-emerald-400'}`}>
                        {avg}%
                      </td>
                      <td className="px-3 py-2 text-[11px] text-slate-500">Not Verified</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 overflow-hidden">
          <div className="flex items-center justify-between mb-1">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Drop Location-Wise Distribution</h2>
            <span className="text-[11px] text-slate-500">Click row to filter</span>
          </div>
          <p className="text-xs text-slate-500 mb-3">Dispatches, idle assets &amp; utilization by destination</p>
          <div className="overflow-x-auto max-h-64">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 dark:bg-slate-800/60">
                <tr>
                  <th className="px-3 py-2 font-semibold text-slate-600 dark:text-slate-300">Drop Location</th>
                  <th className="px-3 py-2 font-semibold text-slate-600 dark:text-slate-300 text-right">Trucks</th>
                  <th className="px-3 py-2 font-semibold text-slate-600 dark:text-slate-300 text-right">Idle</th>
                  <th className="px-3 py-2 font-semibold text-slate-600 dark:text-slate-300 text-right">&lt;70%</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {Object.entries(
                  baseFiltered.reduce((acc, v) => {
                    const loc = v.dropLocation || '—';
                    if (!acc[loc]) acc[loc] = { trucks: 0, idle: 0, under: 0 };
                    acc[loc].trucks += 1;
                    if (v.loadStatus !== 'In Load') acc[loc].idle += 1;
                    if (Number(v.utilizationPct) < 70) acc[loc].under += 1;
                    return acc;
                  }, {})
                )
                  .sort((a, b) => b[1].trucks - a[1].trucks)
                  .map(([loc, s]) => (
                    <tr
                      key={loc}
                      onClick={() => { setDropLocationFilter(dropLocationFilter === loc ? 'All' : loc); setPage(1); }}
                      className={`cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 ${dropLocationFilter === loc ? 'bg-blue-50 dark:bg-blue-950/30' : ''}`}
                    >
                      <td className="px-3 py-2 font-medium text-slate-800 dark:text-slate-200 max-w-[160px] truncate" title={loc}>{loc}</td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">{s.trucks}</td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums text-amber-700 dark:text-amber-400">{s.idle}</td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums text-rose-600">{s.under}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Full Vehicle Register */}
      <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Vehicle &amp; Trip Status Register ({sorted.length})
            </h2>
            <p className="text-xs text-slate-500">Click Edit on any vehicle to simulate Load or TAT changes.</p>
          </div>
        </div>

        {paginated.length === 0 ? (
          <EmptyState
            title="No vehicles match current filters"
            description="Reset active filters to view all 15 sample fleet vehicles."
            actionLabel="Clear Filters"
            onAction={clearFilters}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/60">
                <tr>
                  <SortableTh label="Vehicle No" sortKey="vehicleNo" sortConfig={sortConfig} onSort={handleSort} />
                  <SortableTh label="Driver / Job" sortKey="driverName" sortConfig={sortConfig} onSort={handleSort} />
                  <SortableTh label="Customer" sortKey="customer" sortConfig={sortConfig} onSort={handleSort} />
                  <SortableTh label="Drop Location" sortKey="dropLocation" sortConfig={sortConfig} onSort={handleSort} />
                  <SortableTh label="Load Status" sortKey="loadStatus" sortConfig={sortConfig} onSort={handleSort} />
                  <SortableTh label="TAT Status" sortKey="tatStatus" sortConfig={sortConfig} onSort={handleSort} />
                  <SortableTh label="Utilization %" sortKey="utilizationPct" sortConfig={sortConfig} onSort={handleSort} align="right" />
                  <SortableTh label="Current Status" sortKey="currentStatus" sortConfig={sortConfig} onSort={handleSort} />
                  <th className="px-3.5 py-2.5 text-xs font-semibold text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {paginated.map((v) => (
                  <tr key={v.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-3.5 py-2.5 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">{v.vehicleNo}</td>
                    <td className="px-3.5 py-2.5 whitespace-nowrap">
                      <div className="text-slate-800 dark:text-slate-200">{v.driverName}</div>
                      <div className="text-[11px] text-slate-500">{v.jobNo} · {formatDate(v.dispatchDate)}</div>
                    </td>
                    <td className="px-3.5 py-2.5 max-w-[180px] truncate" title={v.customer}>{v.customer}</td>
                    <td className="px-3.5 py-2.5 text-slate-700 dark:text-slate-300 whitespace-nowrap">{v.dropLocation}</td>
                    <td className="px-3.5 py-2.5 whitespace-nowrap">
                      <StatusBadge status={v.loadStatus} />
                      {v.notInLoadReason && (
                        <div className="text-[11px] text-amber-700 dark:text-amber-400 mt-0.5">{v.notInLoadReason}</div>
                      )}
                    </td>
                    <td className="px-3.5 py-2.5 whitespace-nowrap">
                      <StatusBadge status={v.tatStatus} />
                      {v.delayDuration && v.tatStatus === 'Out of TAT' && (
                        <div className="text-[11px] text-rose-600 mt-0.5">{v.delayDuration}</div>
                      )}
                    </td>
                    <td className="px-3.5 py-2.5 text-right tabular-nums font-semibold">
                      <span className={v.utilizationPct < 60 ? 'text-rose-600' : 'text-slate-800 dark:text-slate-200'}>
                        {v.utilizationPct}%
                      </span>
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-600 dark:text-slate-400">{v.currentStatus}</td>
                    <td className="px-3.5 py-2.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEditModal(v)}
                        className="px-2 py-1 text-[11px] font-medium rounded border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        Update
                      </button>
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

      <Modal
        open={Boolean(editingVeh)}
        onClose={() => setEditingVeh(null)}
        title={`Update Vehicle — ${editingVeh?.vehicleNo || ''}`}
        subtitle={`${editingVeh?.driverName || ''} · ${editingVeh?.dropLocation || ''}`}
        footer={
          <>
            <button type="button" onClick={() => setEditingVeh(null)} className="px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700">
              Cancel
            </button>
            <button type="submit" form="veh-edit-form" className="px-3 py-1.5 text-xs font-medium rounded-md bg-blue-700 text-white hover:bg-blue-800">
              Save Update
            </button>
          </>
        }
      >
        <form id="veh-edit-form" onSubmit={saveEdit} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-medium mb-1">Load Status</label>
              <select
                value={editForm.loadStatus}
                onChange={(e) => setEditForm((p) => ({ ...p, loadStatus: e.target.value }))}
                className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              >
                <option value="In Load">In Load</option>
                <option value="Not in Load">Not in Load</option>
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">Not in Load Reason</label>
              <select
                disabled={editForm.loadStatus === 'In Load'}
                value={editForm.notInLoadReason}
                onChange={(e) => setEditForm((p) => ({ ...p, notInLoadReason: e.target.value }))}
                className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 disabled:opacity-50"
              >
                <option value="">None</option>
                <option value="Maintenance">Maintenance</option>
                <option value="No Driver">No Driver</option>
                <option value="No Load">No Load</option>
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">TAT Status</label>
              <select
                value={editForm.tatStatus}
                onChange={(e) => setEditForm((p) => ({ ...p, tatStatus: e.target.value }))}
                className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              >
                <option value="In TAT">In TAT</option>
                <option value="Out of TAT">Out of TAT</option>
                <option value="N/A">N/A</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-medium mb-1">Utilization (%)</label>
              <input
                type="number"
                min={0}
                max={100}
                value={editForm.utilizationPct}
                onChange={(e) => setEditForm((p) => ({ ...p, utilizationPct: e.target.value }))}
                className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Current Status</label>
              <input
                type="text"
                value={editForm.currentStatus}
                onChange={(e) => setEditForm((p) => ({ ...p, currentStatus: e.target.value }))}
                className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
          </div>
          <div>
            <label className="block font-medium mb-1">Out of TAT Reason / Remarks</label>
            <input
              type="text"
              value={editForm.outOfTatReason}
              onChange={(e) => setEditForm((p) => ({ ...p, outOfTatReason: e.target.value }))}
              className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}
