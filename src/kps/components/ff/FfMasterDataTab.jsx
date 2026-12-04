import React, { useMemo, useState, useEffect } from 'react';
import { BriefcaseBusiness, CheckCircle2, IndianRupee, TrendingUp } from 'lucide-react';
import { SortableTh, PaginationBar, EmptyState, Modal } from '../CommonUI.jsx';
import KpiCard from '../KpiCard.jsx';
import FfStatusBadge from './FfStatusBadge.jsx';
import { IconEdit, IconEye, IconSearch, IconTrash, IconClose } from '../Icons.jsx';
import { formatDate, formatINR } from '../../utils/formatters.js';
import { FF_SHIPMENT_STAGES, getMonthAndQuarter } from '../../utils/ffCalculations.js';

export const EMPTY_FF_JOB = {
  jobNo: '',
  segment: 'Sea Export',
  jobDate: '2026-11-30',
  jobStatus: 'Open',
  customerName: '',
  consigneeSupplier: '',
  billingParty: '',
  oldDsrJobNo: '',
  leadJobNo: '',
  commercialInvoiceNo: '',
  description: '',
  pol: '',
  pod: '',
  hblNo: '',
  mblNo: '',
  linerAirline: '',
  etd: '',
  eta: '',
  vesselVoyage: '',
  pkg: '',
  weightKg: '',
  containerType: '',
  containerNo: '',
  jobRemarks: '',
  billingRemarks: '',
  bookingRecAt: '',
  bookingConfAt: '',
  carrierBookingNo: '',
  milestoneUpdatesDue: '',
  updatesSentOnTime: '',
  queryRaisedAt: '',
  queryResolvedAt: '',
  cargoReadyDate: '',
  cargoCutOffAt: '',
  siSubmittedAt: '',
  actualGateInAt: '',
  rolledOver: '',
  atd: '',
  draftHblReleasedAt: '',
  hblErrors: '',
  ata: '',
  deliveryDate: '',
  containerOutDate: '',
  emptyReturnedDate: '',
  podReceivedDate: '',
  invoiceIssuedAt: '',
  fileClosedDate: '',
  kpiRemarks: '',
};

export default function FfMasterDataTab({
  enrichedJobs,
  validatedLines,
  initialDrillFilter,
  onClearDrillFilter,
  updateFfJob,
  deleteFfJob,
  requestConfirm,
  rowsPerPage,
  dateFmt,
  canEdit = true,
}) {
  const [search, setSearch] = useState('');
  const [segmentFilter, setSegmentFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [impExpFilter, setImpExpFilter] = useState('All');
  const [arrivalFilter, setArrivalFilter] = useState('All');
  const [billingFilter, setBillingFilter] = useState('All');
  const [tatFilter, setTatFilter] = useState('All');
  const [stageFilter, setStageFilter] = useState('All');
  const [customerFilter, setCustomerFilter] = useState('All');
  const [bpFilter, setBpFilter] = useState('All');
  const [columnGroup, setColumnGroup] = useState('overview'); // 'overview' | 'finance' | 'kpi'
  const [sort, setSort] = useState({ key: 'jobDate', direction: 'desc' });
  const [page, setPage] = useState(1);

  const [modalState, setModalState] = useState({
    open: false,
    mode: 'view', // 'view' | 'edit'
    id: null,
    sectionTab: 'A',
    form: EMPTY_FF_JOB,
    error: '',
  });

  useEffect(() => {
    if (initialDrillFilter) {
      if (initialDrillFilter.segment) setSegmentFilter(initialDrillFilter.segment);
      if (initialDrillFilter.impExp) setImpExpFilter(initialDrillFilter.impExp);
      if (initialDrillFilter.arrivalSailingStatus) setArrivalFilter(initialDrillFilter.arrivalSailingStatus);
      if (initialDrillFilter.billingStatus) setBillingFilter(initialDrillFilter.billingStatus);
      if (initialDrillFilter.tatStatus) setTatFilter(initialDrillFilter.tatStatus);
      if (initialDrillFilter.shipmentStage) setStageFilter(initialDrillFilter.shipmentStage);
      if (initialDrillFilter.customerName) setCustomerFilter(initialDrillFilter.customerName);
      if (initialDrillFilter.jobStatus) setStatusFilter(initialDrillFilter.jobStatus);
      setPage(1);
      onClearDrillFilter?.();
    }
  }, [initialDrillFilter, onClearDrillFilter]);

  const filterLists = useMemo(() => {
    const custs = Array.from(new Set(enrichedJobs.map((j) => j.customerName).filter(Boolean))).sort();
    const bps = Array.from(new Set(enrichedJobs.map((j) => j.effectiveBillingParty).filter(Boolean))).sort();
    return { custs, bps };
  }, [enrichedJobs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrichedJobs.filter((j) => {
      if (segmentFilter !== 'All' && j.segment !== segmentFilter) return false;
      if (statusFilter !== 'All' && j.jobStatus !== statusFilter) return false;
      if (impExpFilter !== 'All' && j.impExp !== impExpFilter) return false;
      if (arrivalFilter !== 'All' && j.arrivalSailingStatus !== arrivalFilter) return false;
      if (billingFilter === 'BilledAny') {
        if (j.billingStatus !== 'Partly Billed' && j.billingStatus !== 'Billing Completed') return false;
      } else if (billingFilter !== 'All' && j.billingStatus !== billingFilter) {
        return false;
      }
      if (tatFilter !== 'All' && j.tatStatus !== tatFilter) return false;
      if (stageFilter !== 'All' && j.shipmentStage !== stageFilter) return false;
      if (customerFilter !== 'All' && j.customerName !== customerFilter) return false;
      if (bpFilter !== 'All' && j.effectiveBillingParty !== bpFilter) return false;
      if (!q) return true;
      return `${j.jobNo} ${j.oldDsrJobNo} ${j.leadJobNo} ${j.customerName} ${j.consigneeSupplier} ${j.billingParty} ${j.hblNo} ${j.mblNo} ${j.pol} ${j.pod} ${j.linerAirline}`
        .toLowerCase()
        .includes(q);
    });
  }, [enrichedJobs, search, segmentFilter, statusFilter, impExpFilter, arrivalFilter, billingFilter, tatFilter, stageFilter, customerFilter, bpFilter]);

  const sorted = useMemo(() => {
    const arr = [...filtered];
    const mult = sort.direction === 'asc' ? 1 : -1;
    arr.sort((a, b) => {
      const av = a[sort.key] ?? '';
      const bv = b[sort.key] ?? '';
      if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * mult;
      return String(av).localeCompare(String(bv)) * mult;
    });
    return arr;
  }, [filtered, sort]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / rowsPerPage));
  const safePage = Math.min(page, totalPages);
  const paged = sorted.slice((safePage - 1) * rowsPerPage, safePage * rowsPerPage);

  const hasFilters =
    search !== '' ||
    segmentFilter !== 'All' ||
    statusFilter !== 'All' ||
    impExpFilter !== 'All' ||
    arrivalFilter !== 'All' ||
    billingFilter !== 'All' ||
    tatFilter !== 'All' ||
    stageFilter !== 'All' ||
    customerFilter !== 'All' ||
    bpFilter !== 'All';

  const resetFilters = () => {
    setSearch('');
    setSegmentFilter('All');
    setStatusFilter('All');
    setImpExpFilter('All');
    setArrivalFilter('All');
    setBillingFilter('All');
    setTatFilter('All');
    setStageFilter('All');
    setCustomerFilter('All');
    setBpFilter('All');
    setPage(1);
  };

  const openModal = (mode, job = null, sectionTab = 'A') => {
    setModalState({
      open: true,
      mode,
      id: job?.id || null,
      sectionTab,
      form: job ? { ...EMPTY_FF_JOB, ...job, weightKg: job.weightKg ?? '' } : { ...EMPTY_FF_JOB },
      error: '',
    });
  };

  const liveJobComputed = useMemo(() => {
    if (!modalState.id) return null;
    return enrichedJobs.find((j) => j.id === modalState.id) || null;
  }, [modalState.id, enrichedJobs]);

  const liveJobLines = useMemo(() => {
    if (!modalState.form.jobNo) return [];
    const targetNo = modalState.form.leadJobNo || modalState.form.jobNo;
    return validatedLines.filter((l) => l.jobNo === modalState.form.jobNo || l.jobNo === targetNo);
  }, [validatedLines, modalState.form.jobNo, modalState.form.leadJobNo]);

  const handleSave = (e) => {
    e.preventDefault();
    const cleanNo = String(modalState.form.jobNo || '').trim();
    if (!cleanNo) {
      setModalState((m) => ({ ...m, error: 'Missing Job No: Job Number is the primary identifier and is required.' }));
      return;
    }
    const payload = {
      ...modalState.form,
      jobNo: cleanNo,
      weightKg: modalState.form.weightKg !== '' && modalState.form.weightKg !== null ? Number(modalState.form.weightKg) : null,
      milestoneUpdatesDue:
        modalState.form.milestoneUpdatesDue !== '' && modalState.form.milestoneUpdatesDue !== null
          ? Number(modalState.form.milestoneUpdatesDue)
          : '',
      updatesSentOnTime:
        modalState.form.updatesSentOnTime !== '' && modalState.form.updatesSentOnTime !== null
          ? Number(modalState.form.updatesSentOnTime)
          : '',
      hblErrors:
        modalState.form.hblErrors !== '' && modalState.form.hblErrors !== null
          ? Number(modalState.form.hblErrors)
          : '',
    };

    if (modalState.mode === 'edit') {
      const res = updateFfJob(modalState.id, payload);
      if (!res?.ok) {
        setModalState((m) => ({ ...m, error: res?.error || 'Validation failed.' }));
        return;
      }
    }
    setModalState((m) => ({ ...m, open: false }));
  };

  const formMonthQtr = getMonthAndQuarter(modalState.form.jobDate);
  const isReadOnlyModal = modalState.mode === 'view';

  const inputCls =
    'w-full px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 disabled:bg-slate-100 disabled:dark:bg-slate-900 disabled:text-slate-600';
  const autoBoxCls =
    'px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 text-slate-700 dark:text-slate-300 font-mono';

  const filteredStats = useMemo(() => {
    const sell = filtered.reduce((s, j) => s + j.saleNet, 0);
    const pur = filtered.reduce((s, j) => s + j.purNet, 0);
    const gp = sell - pur;
    const billed = filtered.filter((j) => j.billingStatus === 'Billing Completed').length;
    const inTat = filtered.filter((j) => j.tatStatus === 'In TAT').length;
    return { sell, pur, gp, billed, inTat };
  }, [filtered]);

  return (
    <div className="space-y-4">
      {/* Compact Master Data KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <KpiCard
          title="Filtered Jobs"
          value={filtered.length}
          subtitle={`of ${enrichedJobs.length} Master Data jobs`}
          icon={BriefcaseBusiness}
          theme="navy"
          pct={enrichedJobs.length > 0 ? (filtered.length / enrichedJobs.length) * 100 : 0}
          footerNote={`${filteredStats.inTat} In TAT`}
        />
        <KpiCard
          title="Billing Completed"
          value={filteredStats.billed}
          subtitle={`${filtered.length - filteredStats.billed} pending / partial`}
          icon={CheckCircle2}
          theme="teal"
          pct={filtered.length > 0 ? (filteredStats.billed / filtered.length) * 100 : 0}
          showRadial
          footerNote="Invoice completion rate"
        />
        <KpiCard
          title="Sell Net (Filtered)"
          value={formatINR(filteredStats.sell, 0)}
          subtitle={`Pur Net: ${formatINR(filteredStats.pur, 0)}`}
          icon={TrendingUp}
          theme="orange"
          footerNote="Live from Purchase & Sales lines"
        />
        <KpiCard
          title="Gross Profit (Filtered)"
          value={formatINR(filteredStats.gp, 0)}
          subtitle={`GP%: ${filteredStats.sell > 0 ? `${((filteredStats.gp / filteredStats.sell) * 100).toFixed(1)}%` : '—'}`}
          icon={IndianRupee}
          theme={filteredStats.gp >= 0 ? 'green' : 'red'}
          pct={filteredStats.sell > 0 ? Math.max(0, (filteredStats.gp / filteredStats.sell) * 100) : 0}
          showRadial
          footerNote="Net Sell − Net Purchase"
        />
      </div>

      {/* Toolbar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-slate-500 font-semibold mr-1">Column View:</span>
            {[
              { id: 'overview', label: 'A. Job Details & Status' },
              { id: 'finance', label: 'B & C. Purchase/Sell & P&L' },
              { id: 'kpi', label: 'D, E & F. CS / Ops KPI & SLA' },
            ].map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setColumnGroup(v.id)}
                className={`px-3 py-1.5 rounded-lg font-medium border transition-colors ${
                  columnGroup === v.id
                    ? 'bg-[#0B1B3B] text-white border-[#0B1B3B] dark:bg-blue-700 dark:border-blue-700 shadow-2xs'
                    : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-300'
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 text-xs">
          <div className="lg:col-span-2 relative">
            <IconSearch className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="search"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Search Job No, Old DSR, Lead Job, Customer, HBL, MBL, POL/POD..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
          </div>
          <select value={segmentFilter} onChange={(e) => { setSegmentFilter(e.target.value); setPage(1); }} className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
            <option value="All">Segment: All</option>
            <option value="Sea Export">Sea Export</option>
            <option value="Sea Import">Sea Import</option>
            <option value="Air Export">Air Export</option>
            <option value="Air Import">Air Import</option>
          </select>
          <select value={impExpFilter} onChange={(e) => { setImpExpFilter(e.target.value); setPage(1); }} className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
            <option value="All">Imp / Exp: All</option>
            <option value="Import">Import</option>
            <option value="Export">Export</option>
          </select>
          <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }} className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
            <option value="All">Job Status: All</option>
            <option value="Open">Open</option>
            <option value="In Progress">In Progress</option>
            <option value="Closed">Closed</option>
          </select>
          <select value={tatFilter} onChange={(e) => { setTatFilter(e.target.value); setPage(1); }} className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
            <option value="All">TAT Status: All</option>
            <option value="In TAT">In TAT</option>
            <option value="Out of TAT">Out of TAT</option>
            <option value="Not started">Not started</option>
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 text-xs">
          <select value={billingFilter} onChange={(e) => { setBillingFilter(e.target.value); setPage(1); }} className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
            <option value="All">Billing Status: All</option>
            <option value="Billing Completed">Billing Completed</option>
            <option value="Partly Billed">Partly Billed</option>
            <option value="Not Billed">Not Billed</option>
            <option value="BilledAny">Jobs Billed (Part or Full)</option>
          </select>
          <select value={arrivalFilter} onChange={(e) => { setArrivalFilter(e.target.value); setPage(1); }} className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
            <option value="All">Arrival/Sailing: All</option>
            <option value="Arrived">Arrived</option>
            <option value="Yet to arrive">Yet to arrive</option>
            <option value="Sailed">Sailed</option>
            <option value="Yet to sail">Yet to sail</option>
          </select>
          <select value={stageFilter} onChange={(e) => { setStageFilter(e.target.value); setPage(1); }} className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
            <option value="All">Stage: All (11 stages)</option>
            {FF_SHIPMENT_STAGES.map((st) => <option key={st} value={st}>{st}</option>)}
          </select>
          <select value={customerFilter} onChange={(e) => { setCustomerFilter(e.target.value); setPage(1); }} className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
            <option value="All">Customer: All ({filterLists.custs.length})</option>
            {filterLists.custs.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select value={bpFilter} onChange={(e) => { setBpFilter(e.target.value); setPage(1); }} className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
            <option value="All">Billing Party: All ({filterLists.bps.length})</option>
            {filterLists.bps.map((b) => <option key={b} value={b}>{b}</option>)}
          </select>
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-slate-500">{sorted.length} jobs</span>
            {hasFilters && (
              <button type="button" onClick={resetFilters} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800">
                <IconClose className="w-3 h-3" /> Clear
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Register Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
        {paged.length === 0 ? (
          <EmptyState
            title="No Freight Forwarding jobs match filters"
            description="Adjust filters or clear search to view Master Data / DSR rows."
            actionLabel={hasFilters ? 'Clear Filters' : undefined}
            onAction={hasFilters ? resetFilters : undefined}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs min-w-[1150px]">
              <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <SortableTh label="Job No" sortKey="jobNo" sortConfig={sort} onSort={(k) => setSort((p) => ({ key: k, direction: p.key === k && p.direction === 'asc' ? 'desc' : 'asc' }))} />
                  <SortableTh label="Segment" sortKey="segment" sortConfig={sort} onSort={(k) => setSort((p) => ({ key: k, direction: p.key === k && p.direction === 'asc' ? 'desc' : 'asc' }))} />
                  <SortableTh label="Job Date / Mo" sortKey="jobDate" sortConfig={sort} onSort={(k) => setSort((p) => ({ key: k, direction: p.key === k && p.direction === 'asc' ? 'desc' : 'asc' }))} />
                  <SortableTh label="Customer / Effective BP" sortKey="customerName" sortConfig={sort} onSort={(k) => setSort((p) => ({ key: k, direction: p.key === k && p.direction === 'asc' ? 'desc' : 'asc' }))} />
                  {columnGroup === 'overview' && (
                    <>
                      <th className="px-3 py-2 font-semibold">Route &amp; Liner</th>
                      <th className="px-3 py-2 font-semibold">Stage</th>
                      <th className="px-3 py-2 font-semibold">Arrival/Sail</th>
                      <th className="px-3 py-2 font-semibold">Billing Status</th>
                      <SortableTh label="TAT" sortKey="tatDays" sortConfig={sort} onSort={(k) => setSort((p) => ({ key: k, direction: p.key === k && p.direction === 'asc' ? 'desc' : 'asc' }))} />
                    </>
                  )}
                  {columnGroup === 'finance' && (
                    <>
                      <th className="px-3 py-2 font-semibold text-right">Inv #</th>
                      <SortableTh label="Sell Net" sortKey="saleNet" sortConfig={sort} onSort={(k) => setSort((p) => ({ key: k, direction: p.key === k && p.direction === 'asc' ? 'desc' : 'asc' }))} align="right" />
                      <SortableTh label="Pur Net" sortKey="purNet" sortConfig={sort} onSort={(k) => setSort((p) => ({ key: k, direction: p.key === k && p.direction === 'asc' ? 'desc' : 'asc' }))} align="right" />
                      <SortableTh label="Gross Profit" sortKey="grossProfit" sortConfig={sort} onSort={(k) => setSort((p) => ({ key: k, direction: p.key === k && p.direction === 'asc' ? 'desc' : 'asc' }))} align="right" />
                      <th className="px-3 py-2 font-semibold text-right">GP%</th>
                      <th className="px-3 py-2 font-semibold">P&amp;L Flag</th>
                    </>
                  )}
                  {columnGroup === 'kpi' && (
                    <>
                      <th className="px-3 py-2 font-semibold">Carrier Booking</th>
                      <th className="px-3 py-2 font-semibold">Bkg SLA</th>
                      <th className="px-3 py-2 font-semibold">HBL SLA</th>
                      <th className="px-3 py-2 font-semibold">0-Err HBL</th>
                      <th className="px-3 py-2 font-semibold">Inv SLA</th>
                      <th className="px-3 py-2 font-semibold">KPI Result</th>
                    </>
                  )}
                  <th className="px-3 py-2 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {paged.map((j) => (
                  <tr key={j.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                    <td className="px-3 py-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openModal('view', j, 'A')}
                        className={`font-mono font-semibold hover:underline ${
                          j.isDuplicateJobNo
                            ? 'text-rose-600'
                            : j.jobNo.startsWith('SE/') || j.jobNo.startsWith('SI/')
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-blue-700 dark:text-blue-400'
                        }`}
                      >
                        {j.jobNo}
                      </button>
                      {j.leadJobNo && (
                        <div className="text-[10px] text-slate-400 font-mono">Lead: {j.leadJobNo}</div>
                      )}
                      {j.isDuplicateJobNo && (
                        <div className="text-[10px] text-rose-600 font-semibold">Duplicate Job No!</div>
                      )}
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      <div>{j.segment}</div>
                      <FfStatusBadge status={j.jobStatus} />
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap font-mono">
                      <div>{formatDate(j.jobDate, dateFmt)}</div>
                      <div className="text-[10px] text-slate-500">{j.monthLabel} · {j.quarter}</div>
                    </td>
                    <td className="px-3 py-2 max-w-[200px]">
                      <div className="truncate font-medium" title={j.customerName}>{j.customerName}</div>
                      <div className="truncate text-[10px] text-slate-500" title={j.effectiveBillingParty}>BP: {j.effectiveBillingParty}</div>
                    </td>

                    {columnGroup === 'overview' && (
                      <>
                        <td className="px-3 py-2 max-w-[160px]">
                          <div className="truncate">{[j.pol, j.pod].filter(Boolean).join(' → ') || '—'}</div>
                          <div className="text-[10px] text-slate-500 truncate">{j.linerAirline || '—'} · {j.containerType || '—'}</div>
                        </td>
                        <td className="px-3 py-2 whitespace-nowrap"><FfStatusBadge status={j.shipmentStage} /></td>
                        <td className="px-3 py-2 whitespace-nowrap">
                          <FfStatusBadge status={j.arrivalSailingStatus} />
                          <div className="text-[10px] font-mono text-slate-400">{formatDate(j.arrivedSailedOn, dateFmt)}</div>
                        </td>
                        <td className="px-3 py-2 whitespace-nowrap">
                          <FfStatusBadge status={j.billingStatus} />
                          {j.billingCompletedDate && (
                            <div className="text-[10px] font-mono text-slate-400">{formatDate(j.billingCompletedDate, dateFmt)}</div>
                          )}
                        </td>
                        <td className="px-3 py-2 whitespace-nowrap">
                          <FfStatusBadge status={j.tatStatus} />
                          <div className="text-[10px] font-mono text-slate-500">
                            {j.tatDays !== null ? `${j.tatDays}d / ${j.tatLimitDays}d` : `Limit ${j.tatLimitDays}d`}
                          </div>
                        </td>
                      </>
                    )}

                    {columnGroup === 'finance' && (
                      <>
                        <td className="px-3 py-2 text-right font-mono">{j.salesInvoicesCount}</td>
                        <td className="px-3 py-2 text-right font-mono">{formatINR(j.saleNet, 2)}</td>
                        <td className="px-3 py-2 text-right font-mono">{formatINR(j.purNet, 2)}</td>
                        <td className={`px-3 py-2 text-right font-mono font-semibold ${j.grossProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>{formatINR(j.grossProfit, 2)}</td>
                        <td className="px-3 py-2 text-right font-mono">{j.gpMarginPct !== null ? `${(j.gpMarginPct * 100).toFixed(1)}%` : '—'}</td>
                        <td className="px-3 py-2 whitespace-nowrap">
                          <FfStatusBadge status={j.pnlFlag} />
                          {j.autoBillingRemarks && <div className="text-[10px] text-slate-400 truncate max-w-[140px]">{j.autoBillingRemarks}</div>}
                        </td>
                      </>
                    )}

                    {columnGroup === 'kpi' && (
                      <>
                        <td className="px-3 py-2 font-mono">{j.carrierBookingNo || '—'}</td>
                        <td className="px-3 py-2"><FfStatusBadge status={j.kpiBookingInSla} /></td>
                        <td className="px-3 py-2"><FfStatusBadge status={j.kpiDraftHblInSla} /></td>
                        <td className="px-3 py-2"><FfStatusBadge status={j.kpiZeroErrorHbl} /></td>
                        <td className="px-3 py-2"><FfStatusBadge status={j.kpiInvoiceInSla} /></td>
                        <td className="px-3 py-2"><FfStatusBadge status={j.kpiResult} /></td>
                      </>
                    )}

                    <td className="px-3 py-2 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button type="button" onClick={() => openModal('view', j, 'A')} title="Inspect all 89 Master Data fields" className="p-1 text-slate-500 hover:text-blue-700">
                          <IconEye className="w-3.5 h-3.5" />
                        </button>
                        {canEdit && (
                          <>
                            <button type="button" onClick={() => openModal('edit', j, 'A')} title="Edit FF Job" className="p-1 text-slate-500 hover:text-blue-700">
                              <IconEdit className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                requestConfirm({
                                  title: `Delete FF Job ${j.jobNo}`,
                                  message: 'Remove this FF job? Linked Purchase & Sales lines will show as Unmatched.',
                                  confirmLabel: 'Delete Job',
                                  danger: true,
                                  onConfirm: () => deleteFfJob(j.id),
                                })
                              }
                              title="Delete FF Job"
                              className="p-1 text-slate-500 hover:text-rose-600"
                            >
                              <IconTrash className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <PaginationBar currentPage={safePage} totalItems={sorted.length} pageSize={rowsPerPage} onPageChange={setPage} />
      </div>

      {/* Expandable 6-Section Master Data Modal (View / Edit) */}
      <Modal
        open={modalState.open}
        onClose={() => setModalState((m) => ({ ...m, open: false }))}
        title={`Master Data — ${modalState.form.jobNo || ''} (${modalState.mode === 'view' ? 'Inspect' : 'Edit'})`}
        subtitle="Yellow/white inputs are manual DSR fields; grey fields are automatically calculated from Purchase & Sales and milestone timestamps."
        maxWidth="max-w-5xl"
      >
        <div className="space-y-4 text-xs">
          {/* Modal Section Tabs */}
          <div className="flex flex-wrap gap-1 border-b border-slate-200 dark:border-slate-800 pb-2">
            {[
              { id: 'A', label: 'A. Job Details' },
              { id: 'BC', label: 'B & C. Purchase/Sell & P&L (Auto)' },
              { id: 'D', label: 'D. CS KPI Fields' },
              { id: 'E', label: 'E. Ops & Docs Fields' },
              { id: 'F', label: 'F. Auto Status, KPIs & TAT' },
            ].map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setModalState((m) => ({ ...m, sectionTab: s.id }))}
                className={`px-2.5 py-1 rounded font-medium ${
                  modalState.sectionTab === s.id
                    ? 'bg-blue-700 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          {modalState.error && (
            <div className="p-2.5 rounded border border-rose-300 bg-rose-50 text-rose-800 font-medium">
              {modalState.error}
            </div>
          )}

          <form id="ff-master-form" onSubmit={handleSave} className="space-y-4">
            {modalState.sectionTab === 'A' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block font-medium mb-1">Job No (Tally / Register) *</label>
                  <input disabled={isReadOnlyModal} required value={modalState.form.jobNo} onChange={(e) => setModalState((m) => ({ ...m, error: '', form: { ...m.form, jobNo: e.target.value } }))} className={`${inputCls} font-mono`} />
                </div>
                <div>
                  <label className="block font-medium mb-1">Segment *</label>
                  <select disabled={isReadOnlyModal} value={modalState.form.segment} onChange={(e) => setModalState((m) => ({ ...m, form: { ...m.form, segment: e.target.value } }))} className={inputCls}>
                    <option value="Sea Export">Sea Export</option>
                    <option value="Sea Import">Sea Import</option>
                    <option value="Air Export">Air Export</option>
                    <option value="Air Import">Air Import</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium mb-1">Job / Inquiry Date</label>
                  <input type="date" disabled={isReadOnlyModal} value={modalState.form.jobDate} onChange={(e) => setModalState((m) => ({ ...m, form: { ...m.form, jobDate: e.target.value } }))} className={`${inputCls} font-mono`} />
                </div>
                <div>
                  <label className="block font-medium mb-1">Month / Quarter (Auto)</label>
                  <div className={autoBoxCls}>{formMonthQtr.monthLabel} / {formMonthQtr.quarter}</div>
                </div>

                <div>
                  <label className="block font-medium mb-1">Job Status</label>
                  <select disabled={isReadOnlyModal} value={modalState.form.jobStatus} onChange={(e) => setModalState((m) => ({ ...m, form: { ...m.form, jobStatus: e.target.value } }))} className={inputCls}>
                    <option value="Open">Open</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Closed">Closed</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium mb-1">Shipper / Importer (Customer) *</label>
                  <input disabled={isReadOnlyModal} required value={modalState.form.customerName} onChange={(e) => setModalState((m) => ({ ...m, form: { ...m.form, customerName: e.target.value } }))} className={inputCls} />
                </div>
                <div>
                  <label className="block font-medium mb-1">Consignee / Supplier</label>
                  <input disabled={isReadOnlyModal} value={modalState.form.consigneeSupplier} onChange={(e) => setModalState((m) => ({ ...m, form: { ...m.form, consigneeSupplier: e.target.value } }))} className={inputCls} />
                </div>
                <div>
                  <label className="block font-medium mb-1">Billing Party</label>
                  <input disabled={isReadOnlyModal} value={modalState.form.billingParty} onChange={(e) => setModalState((m) => ({ ...m, form: { ...m.form, billingParty: e.target.value } }))} className={inputCls} />
                </div>

                <div>
                  <label className="block font-medium mb-1">Old DSR Job No (Reference)</label>
                  <input disabled={isReadOnlyModal} value={modalState.form.oldDsrJobNo} onChange={(e) => setModalState((m) => ({ ...m, form: { ...m.form, oldDsrJobNo: e.target.value } }))} className={`${inputCls} font-mono`} />
                </div>
                <div>
                  <label className="block font-medium mb-1">Billed Under Lead Job No</label>
                  <input disabled={isReadOnlyModal} value={modalState.form.leadJobNo} onChange={(e) => setModalState((m) => ({ ...m, form: { ...m.form, leadJobNo: e.target.value } }))} className={`${inputCls} font-mono`} placeholder="Optional consolidation" />
                </div>
                <div>
                  <label className="block font-medium mb-1">Commercial Invoice No</label>
                  <input disabled={isReadOnlyModal} value={modalState.form.commercialInvoiceNo} onChange={(e) => setModalState((m) => ({ ...m, form: { ...m.form, commercialInvoiceNo: e.target.value } }))} className={inputCls} />
                </div>
                <div>
                  <label className="block font-medium mb-1">Description</label>
                  <input disabled={isReadOnlyModal} value={modalState.form.description} onChange={(e) => setModalState((m) => ({ ...m, form: { ...m.form, description: e.target.value } }))} className={inputCls} />
                </div>

                <div>
                  <label className="block font-medium mb-1">POL / Origin Airport</label>
                  <input disabled={isReadOnlyModal} value={modalState.form.pol} onChange={(e) => setModalState((m) => ({ ...m, form: { ...m.form, pol: e.target.value } }))} className={inputCls} />
                </div>
                <div>
                  <label className="block font-medium mb-1">POD / Destination Airport</label>
                  <input disabled={isReadOnlyModal} value={modalState.form.pod} onChange={(e) => setModalState((m) => ({ ...m, form: { ...m.form, pod: e.target.value } }))} className={inputCls} />
                </div>
                <div>
                  <label className="block font-medium mb-1">HBL / BL / AWB No</label>
                  <input disabled={isReadOnlyModal} value={modalState.form.hblNo} onChange={(e) => setModalState((m) => ({ ...m, form: { ...m.form, hblNo: e.target.value } }))} className={`${inputCls} font-mono`} />
                </div>
                <div>
                  <label className="block font-medium mb-1">MBL / MAWB No</label>
                  <input disabled={isReadOnlyModal} value={modalState.form.mblNo} onChange={(e) => setModalState((m) => ({ ...m, form: { ...m.form, mblNo: e.target.value } }))} className={`${inputCls} font-mono`} />
                </div>

                <div>
                  <label className="block font-medium mb-1">Liner / Airline</label>
                  <input disabled={isReadOnlyModal} value={modalState.form.linerAirline} onChange={(e) => setModalState((m) => ({ ...m, form: { ...m.form, linerAirline: e.target.value } }))} className={inputCls} />
                </div>
                <div>
                  <label className="block font-medium mb-1">ETD / Sailing / Departure</label>
                  <input type="date" disabled={isReadOnlyModal} value={modalState.form.etd} onChange={(e) => setModalState((m) => ({ ...m, form: { ...m.form, etd: e.target.value } }))} className={`${inputCls} font-mono`} />
                </div>
                <div>
                  <label className="block font-medium mb-1">ETA / Arrival</label>
                  <input type="date" disabled={isReadOnlyModal} value={modalState.form.eta} onChange={(e) => setModalState((m) => ({ ...m, form: { ...m.form, eta: e.target.value } }))} className={`${inputCls} font-mono`} />
                </div>
                <div>
                  <label className="block font-medium mb-1">Vessel / Voyage / Flight</label>
                  <input disabled={isReadOnlyModal} value={modalState.form.vesselVoyage} onChange={(e) => setModalState((m) => ({ ...m, form: { ...m.form, vesselVoyage: e.target.value } }))} className={inputCls} />
                </div>

                <div>
                  <label className="block font-medium mb-1">Package</label>
                  <input disabled={isReadOnlyModal} value={modalState.form.pkg} onChange={(e) => setModalState((m) => ({ ...m, form: { ...m.form, pkg: e.target.value } }))} className={inputCls} />
                </div>
                <div>
                  <label className="block font-medium mb-1">Weight (kg)</label>
                  <input type="number" step="0.01" disabled={isReadOnlyModal} value={modalState.form.weightKg} onChange={(e) => setModalState((m) => ({ ...m, form: { ...m.form, weightKg: e.target.value } }))} className={`${inputCls} font-mono`} />
                </div>
                <div>
                  <label className="block font-medium mb-1">No of Containers / Type</label>
                  <input disabled={isReadOnlyModal} value={modalState.form.containerType} onChange={(e) => setModalState((m) => ({ ...m, form: { ...m.form, containerType: e.target.value } }))} className={inputCls} />
                </div>
                <div>
                  <label className="block font-medium mb-1">Container No</label>
                  <input disabled={isReadOnlyModal} value={modalState.form.containerNo} onChange={(e) => setModalState((m) => ({ ...m, form: { ...m.form, containerNo: e.target.value } }))} className={`${inputCls} font-mono`} />
                </div>
                <div className="sm:col-span-3 lg:col-span-4">
                  <label className="block font-medium mb-1">Job Remarks</label>
                  <input disabled={isReadOnlyModal} value={modalState.form.jobRemarks} onChange={(e) => setModalState((m) => ({ ...m, form: { ...m.form, jobRemarks: e.target.value } }))} className={inputCls} />
                </div>
              </div>
            )}

            {modalState.sectionTab === 'BC' && (
              <div className="space-y-4">
                {!liveJobComputed ? (
                  <p className="text-slate-500">Save the job first, then post bills/invoices under Purchase &amp; Sales to see aggregated P&amp;L.</p>
                ) : (
                  <>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div><span className="text-[11px] text-slate-500">Sales Invoices Raised</span><div className={autoBoxCls}>{liveJobComputed.salesInvoicesCount}</div></div>
                      <div><span className="text-[11px] text-slate-500">Last Sales Invoice Date</span><div className={autoBoxCls}>{formatDate(liveJobComputed.lastSalesInvoiceDate, dateFmt)}</div></div>
                      <div><span className="text-[11px] text-slate-500">Sell – Net (₹)</span><div className={autoBoxCls}>{formatINR(liveJobComputed.saleNet, 2)}</div></div>
                      <div><span className="text-[11px] text-slate-500">Sell – GST (₹)</span><div className={autoBoxCls}>{formatINR(liveJobComputed.saleGst, 2)}</div></div>
                      <div><span className="text-[11px] text-slate-500">Sell – Total (₹)</span><div className={autoBoxCls}>{formatINR(liveJobComputed.saleTotal, 2)}</div></div>
                      <div><span className="text-[11px] text-slate-500">Purchase – KPS WW (Net)</span><div className={autoBoxCls}>{formatINR(liveJobComputed.purKpsWw, 2)}</div></div>
                      <div><span className="text-[11px] text-slate-500">Purchase – KPS &amp; Co (Net)</span><div className={autoBoxCls}>{formatINR(liveJobComputed.purKpsCo, 2)}</div></div>
                      <div><span className="text-[11px] text-slate-500">Purchase – Net / GST / Total</span><div className={autoBoxCls}>{formatINR(liveJobComputed.purNet, 2)} / {formatINR(liveJobComputed.purGst, 2)}</div></div>
                      <div><span className="text-[11px] text-slate-500">Purchase Lines (No.)</span><div className={autoBoxCls}>{liveJobComputed.purchaseLines}</div></div>
                      <div><span className="text-[11px] text-slate-500">Gross Profit (₹)</span><div className={`${autoBoxCls} font-semibold`}>{formatINR(liveJobComputed.grossProfit, 2)}</div></div>
                      <div><span className="text-[11px] text-slate-500">GP Margin %</span><div className={autoBoxCls}>{liveJobComputed.gpMarginPct !== null ? `${(liveJobComputed.gpMarginPct * 100).toFixed(2)}%` : '—'}</div></div>
                      <div><span className="text-[11px] text-slate-500">Margin Ratio (GP ÷ Pur)</span><div className={autoBoxCls}>{liveJobComputed.marginRatio !== null ? `${(liveJobComputed.marginRatio * 100).toFixed(2)}%` : '—'}</div></div>
                    </div>
                    <div>
                      <label className="block font-medium mb-1">Billing Remarks</label>
                      <input disabled={isReadOnlyModal} value={modalState.form.billingRemarks} onChange={(e) => setModalState((m) => ({ ...m, form: { ...m.form, billingRemarks: e.target.value } }))} placeholder={liveJobComputed.autoBillingRemarks} className={inputCls} />
                    </div>
                    {liveJobLines.length > 0 && (
                      <div className="border border-slate-200 dark:border-slate-800 rounded overflow-hidden">
                        <div className="px-3 py-1.5 bg-slate-50 dark:bg-slate-950 font-semibold">Linked Purchase &amp; Sales Lines ({liveJobLines.length})</div>
                        <div className="max-h-44 overflow-y-auto">
                          <table className="w-full text-left border-collapse text-[11px]">
                            <thead><tr className="border-b border-slate-200 dark:border-slate-800"><th className="px-2.5 py-1.5">Type</th><th className="px-2.5 py-1.5">Bill No</th><th className="px-2.5 py-1.5">Party</th><th className="px-2.5 py-1.5 text-right">Net</th><th className="px-2.5 py-1.5 text-right">GST</th><th className="px-2.5 py-1.5">Status</th></tr></thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                              {liveJobLines.map((l) => (
                                <tr key={l.id}><td className="px-2.5 py-1">{l.type}</td><td className="px-2.5 py-1 font-mono">{l.billNo || '—'}</td><td className="px-2.5 py-1 truncate max-w-[160px]">{l.vendorCustomer}</td><td className="px-2.5 py-1 text-right font-mono">{formatINR(l.netAmount, 2)}</td><td className="px-2.5 py-1 text-right font-mono">{formatINR(l.gstApplied, 2)}</td><td className="px-2.5 py-1"><FfStatusBadge status={l.lineStatus} /></td></tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {modalState.sectionTab === 'D' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div><label className="block font-medium mb-1">Booking Received Date / Time</label><input type="datetime-local" disabled={isReadOnlyModal} value={modalState.form.bookingRecAt} onChange={(e) => setModalState((m) => ({ ...m, form: { ...m.form, bookingRecAt: e.target.value } }))} className={`${inputCls} font-mono`} /></div>
                <div><label className="block font-medium mb-1">Booking Confirmed Date / Time</label><input type="datetime-local" disabled={isReadOnlyModal} value={modalState.form.bookingConfAt} onChange={(e) => setModalState((m) => ({ ...m, form: { ...m.form, bookingConfAt: e.target.value } }))} className={`${inputCls} font-mono`} /></div>
                <div><label className="block font-medium mb-1">Carrier Booking No</label><input disabled={isReadOnlyModal} value={modalState.form.carrierBookingNo} onChange={(e) => setModalState((m) => ({ ...m, form: { ...m.form, carrierBookingNo: e.target.value } }))} className={`${inputCls} font-mono`} /></div>
                <div><label className="block font-medium mb-1">Milestone Updates Due (No.)</label><input type="number" min="0" disabled={isReadOnlyModal} value={modalState.form.milestoneUpdatesDue} onChange={(e) => setModalState((m) => ({ ...m, form: { ...m.form, milestoneUpdatesDue: e.target.value } }))} className={`${inputCls} font-mono`} /></div>
                <div><label className="block font-medium mb-1">Updates Sent On Time (No.)</label><input type="number" min="0" disabled={isReadOnlyModal} value={modalState.form.updatesSentOnTime} onChange={(e) => setModalState((m) => ({ ...m, form: { ...m.form, updatesSentOnTime: e.target.value } }))} className={`${inputCls} font-mono`} /></div>
                <div><label className="block font-medium mb-1">Query Raised Date / Time</label><input type="datetime-local" disabled={isReadOnlyModal} value={modalState.form.queryRaisedAt} onChange={(e) => setModalState((m) => ({ ...m, form: { ...m.form, queryRaisedAt: e.target.value } }))} className={`${inputCls} font-mono`} /></div>
                <div><label className="block font-medium mb-1">Query Resolved Date / Time</label><input type="datetime-local" disabled={isReadOnlyModal} value={modalState.form.queryResolvedAt} onChange={(e) => setModalState((m) => ({ ...m, form: { ...m.form, queryResolvedAt: e.target.value } }))} className={`${inputCls} font-mono`} /></div>
              </div>
            )}

            {modalState.sectionTab === 'E' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                <div><label className="block font-medium mb-1">Cargo Ready Date</label><input type="date" disabled={isReadOnlyModal} value={modalState.form.cargoReadyDate} onChange={(e) => setModalState((m) => ({ ...m, form: { ...m.form, cargoReadyDate: e.target.value } }))} className={`${inputCls} font-mono`} /></div>
                <div><label className="block font-medium mb-1">Cargo Cut-Off Date / Time</label><input type="datetime-local" disabled={isReadOnlyModal} value={modalState.form.cargoCutOffAt} onChange={(e) => setModalState((m) => ({ ...m, form: { ...m.form, cargoCutOffAt: e.target.value } }))} className={`${inputCls} font-mono`} /></div>
                <div><label className="block font-medium mb-1">SI Submitted Date / Time</label><input type="datetime-local" disabled={isReadOnlyModal} value={modalState.form.siSubmittedAt} onChange={(e) => setModalState((m) => ({ ...m, form: { ...m.form, siSubmittedAt: e.target.value } }))} className={`${inputCls} font-mono`} /></div>
                <div><label className="block font-medium mb-1">Actual Gate-In / Offload</label><input type="datetime-local" disabled={isReadOnlyModal} value={modalState.form.actualGateInAt} onChange={(e) => setModalState((m) => ({ ...m, form: { ...m.form, actualGateInAt: e.target.value } }))} className={`${inputCls} font-mono`} /></div>
                <div>
                  <label className="block font-medium mb-1">Rolled Over? (Y/N)</label>
                  <select disabled={isReadOnlyModal} value={modalState.form.rolledOver} onChange={(e) => setModalState((m) => ({ ...m, form: { ...m.form, rolledOver: e.target.value } }))} className={inputCls}>
                    <option value="">—</option><option value="N">N</option><option value="Y">Y</option>
                  </select>
                </div>
                <div><label className="block font-medium mb-1">ATD / Actual Departure</label><input type="date" disabled={isReadOnlyModal} value={modalState.form.atd} onChange={(e) => setModalState((m) => ({ ...m, form: { ...m.form, atd: e.target.value } }))} className={`${inputCls} font-mono`} /></div>
                <div><label className="block font-medium mb-1">Draft HBL / HAWB Released</label><input type="datetime-local" disabled={isReadOnlyModal} value={modalState.form.draftHblReleasedAt} onChange={(e) => setModalState((m) => ({ ...m, form: { ...m.form, draftHblReleasedAt: e.target.value } }))} className={`${inputCls} font-mono`} /></div>
                <div><label className="block font-medium mb-1">HBL / Manifest Errors (No.)</label><input type="number" min="0" disabled={isReadOnlyModal} value={modalState.form.hblErrors} onChange={(e) => setModalState((m) => ({ ...m, form: { ...m.form, hblErrors: e.target.value } }))} className={`${inputCls} font-mono`} /></div>
                <div><label className="block font-medium mb-1">ATA / Actual Arrival</label><input type="date" disabled={isReadOnlyModal} value={modalState.form.ata} onChange={(e) => setModalState((m) => ({ ...m, form: { ...m.form, ata: e.target.value } }))} className={`${inputCls} font-mono`} /></div>
                <div><label className="block font-medium mb-1">Delivery / POD Date</label><input type="date" disabled={isReadOnlyModal} value={modalState.form.deliveryDate} onChange={(e) => setModalState((m) => ({ ...m, form: { ...m.form, deliveryDate: e.target.value } }))} className={`${inputCls} font-mono`} /></div>
                <div><label className="block font-medium mb-1">Container Out Date</label><input type="date" disabled={isReadOnlyModal} value={modalState.form.containerOutDate} onChange={(e) => setModalState((m) => ({ ...m, form: { ...m.form, containerOutDate: e.target.value } }))} className={`${inputCls} font-mono`} /></div>
                <div><label className="block font-medium mb-1">Empty Returned Date</label><input type="date" disabled={isReadOnlyModal} value={modalState.form.emptyReturnedDate} onChange={(e) => setModalState((m) => ({ ...m, form: { ...m.form, emptyReturnedDate: e.target.value } }))} className={`${inputCls} font-mono`} /></div>
                <div><label className="block font-medium mb-1">POD Received Date</label><input type="date" disabled={isReadOnlyModal} value={modalState.form.podReceivedDate} onChange={(e) => setModalState((m) => ({ ...m, form: { ...m.form, podReceivedDate: e.target.value } }))} className={`${inputCls} font-mono`} /></div>
                <div><label className="block font-medium mb-1">Invoice Issued Date / Time</label><input type="datetime-local" disabled={isReadOnlyModal} value={modalState.form.invoiceIssuedAt} onChange={(e) => setModalState((m) => ({ ...m, form: { ...m.form, invoiceIssuedAt: e.target.value } }))} className={`${inputCls} font-mono`} /></div>
                <div><label className="block font-medium mb-1">File Closed Date</label><input type="date" disabled={isReadOnlyModal} value={modalState.form.fileClosedDate} onChange={(e) => setModalState((m) => ({ ...m, form: { ...m.form, fileClosedDate: e.target.value } }))} className={`${inputCls} font-mono`} /></div>
                <div className="sm:col-span-3 lg:col-span-4"><label className="block font-medium mb-1">KPI Remarks</label><input disabled={isReadOnlyModal} value={modalState.form.kpiRemarks} onChange={(e) => setModalState((m) => ({ ...m, form: { ...m.form, kpiRemarks: e.target.value } }))} className={inputCls} /></div>
              </div>
            )}

            {modalState.sectionTab === 'F' && (
              <div>
                {!liveJobComputed ? (
                  <p className="text-slate-500">Save job to evaluate automatic Status, Stage, KPIs, and TAT fields.</p>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
                    {[
                      ['Shipment Stage', liveJobComputed.shipmentStage],
                      ['KPI: Booking Conf in SLA', liveJobComputed.kpiBookingInSla],
                      ['KPI: Query Resolved in SLA', liveJobComputed.kpiQueryInSla],
                      ['KPI: Draft HBL in SLA', liveJobComputed.kpiDraftHblInSla],
                      ['KPI: Zero Error HBL', liveJobComputed.kpiZeroErrorHbl],
                      ['KPI: SI before Cut-Off', liveJobComputed.kpiSiBeforeCutoff],
                      ['KPI: Gate-in / No Rollover', liveJobComputed.kpiGateInOnTime],
                      ['KPI: Invoice in SLA', liveJobComputed.kpiInvoiceInSla],
                      ['KPI: File Closed in SLA', liveJobComputed.kpiFileClosedInSla],
                      ['KPI Checks / Met / Result', `${liveJobComputed.kpiChecks} / ${liveJobComputed.kpiMetCount} · ${liveJobComputed.kpiResult}`],
                      ['Import / Export', liveJobComputed.impExp],
                      ['Arrived / Sailed On', formatDate(liveJobComputed.arrivedSailedOn, dateFmt)],
                      ['Arrival / Sailing Status', liveJobComputed.arrivalSailingStatus],
                      ['Billing Status', liveJobComputed.billingStatus],
                      ['Billing Completed Date', formatDate(liveJobComputed.billingCompletedDate, dateFmt)],
                      ['TAT Limit (days)', `${liveJobComputed.tatLimitDays} d`],
                      ['TAT Days (to billing/today)', liveJobComputed.tatDays !== null ? `${liveJobComputed.tatDays} d` : '—'],
                      ['TAT Status', liveJobComputed.tatStatus],
                      ['Billing Party (Effective)', liveJobComputed.effectiveBillingParty],
                    ].map(([label, val]) => (
                      <div key={label}>
                        <span className="text-[11px] text-slate-500 block">{label}</span>
                        <div className={autoBoxCls}>{val || '—'}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              {modalState.mode === 'view' && canEdit && (
                <button
                  type="button"
                  onClick={() => setModalState((m) => ({ ...m, mode: 'edit' }))}
                  className="px-3.5 py-1.5 rounded border border-blue-200 bg-blue-50 text-blue-700 font-medium"
                >
                  Switch to Edit Mode
                </button>
              )}
              <button
                type="button"
                onClick={() => setModalState((m) => ({ ...m, open: false }))}
                className="px-3.5 py-1.5 rounded border border-slate-300 dark:border-slate-700"
              >
                Close
              </button>
              {modalState.mode !== 'view' && (
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded bg-blue-700 hover:bg-blue-800 text-white font-medium"
                >
                  Save Changes
                </button>
              )}
            </div>
          </form>
        </div>
      </Modal>
    </div>
  );
}
