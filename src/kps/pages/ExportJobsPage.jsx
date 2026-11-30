import React, { useState, useMemo, useEffect } from 'react';
import { useApp } from '../context/AppContext.jsx';
import {
  PageHeader,
  SortableTh,
  PaginationBar,
  StatusLabel,
  EmptyState,
  Modal,
} from '../components/CommonUI.jsx';
import { formatDate, formatINR, isDateInRange, exportToCsv } from '../utils/formatters.js';
import { IconDownload, IconSearch, IconPlus, IconEye } from '../components/Icons.jsx';

const JOB_STATUSES = ['Completed', 'In Progress', 'Customs Pending', 'Delayed'];
const LIFECYCLE_STATUSES = ['Live', 'Billed', 'Completed'];
const TAT_STATUSES = ['Within TAT', 'Delayed', 'Pending', 'Check Dates'];

const EMPTY_EXPORT_FORM = {
  jobNo: '',
  jobDate: '2026-11-30',
  docRecDate: '2026-11-30',
  userName: '',
  customerName: '',
  sbNo: '',
  sbDate: '',
  leoDate: '',
  docsToAccountsDate: '',
  egmNo: '',
  egmDate: '',
  egmStatus: '',
  serviceInvoiceNo: '',
  serviceInvoiceDate: '',
  invoiceAmount: '',
  docDispatchDate: '',
  buy: '',
  sell: '',
  remarks: '',
};

export default function ExportJobsPage() {
  const {
    data,
    computedExportJobs,
    navParams,
    clearNavParams,
    setSelectedJobModal,
    addJob,
    notify,
  } = useApp();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [lifecycleFilter, setLifecycleFilter] = useState('All');
  const [tatFilter, setTatFilter] = useState('All');
  const [execFilter, setExecFilter] = useState('All');
  const [customerFilter, setCustomerFilter] = useState('All');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [sortConfig, setSortConfig] = useState({ key: 'jobRefDate', direction: 'desc' });
  const [page, setPage] = useState(1);

  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_EXPORT_FORM);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (navParams) {
      if (navParams.jobStatus) setStatusFilter(navParams.jobStatus);
      if (navParams.customerName) setCustomerFilter(navParams.customerName);
      if (navParams.tatStatus) setTatFilter(navParams.tatStatus);
      setPage(1);
      clearNavParams();
    }
  }, [navParams, clearNavParams]);

  const dateFmt = data.settings.reports.dateFormat;
  const pageSize = Number(data.settings.reports.rowsPerPage) || 15;
  const compact = data.settings.theme.density === 'compact';
  const cellPad = compact ? 'px-3 py-2' : 'px-3.5 py-2.5';

  const executives = useMemo(() => {
    const s = new Set();
    computedExportJobs.forEach((j) => j.userName && s.add(j.userName));
    return Array.from(s).sort();
  }, [computedExportJobs]);

  const customers = useMemo(() => {
    const s = new Set();
    computedExportJobs.forEach((j) => j.customerName && s.add(j.customerName));
    return Array.from(s).sort();
  }, [computedExportJobs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return computedExportJobs.filter((j) => {
      if (q) {
        const hit =
          (j.jobNo && j.jobNo.toLowerCase().includes(q)) ||
          (j.customerName && j.customerName.toLowerCase().includes(q)) ||
          (j.sbNo && j.sbNo.toLowerCase().includes(q)) ||
          (j.egmNo && j.egmNo.toLowerCase().includes(q)) ||
          (j.serviceInvoiceNo && j.serviceInvoiceNo.toLowerCase().includes(q)) ||
          (j.userName && j.userName.toLowerCase().includes(q));
        if (!hit) return false;
      }
      if (statusFilter === 'PendingOnly') {
        if (j.jobStatus === 'Completed') return false;
      } else if (statusFilter !== 'All' && j.jobStatus !== statusFilter) {
        return false;
      }
      if (lifecycleFilter !== 'All' && j.lifecycleStatus !== lifecycleFilter) return false;
      if (tatFilter !== 'All' && j.exportTatStatus !== tatFilter) return false;
      if (execFilter !== 'All' && j.userName !== execFilter) return false;
      if (customerFilter !== 'All' && j.customerName !== customerFilter) return false;
      if ((fromDate || toDate) && !isDateInRange(j.jobRefDate || j.jobDate || j.docRecDate, fromDate, toDate)) {
        return false;
      }
      return true;
    });
  }, [computedExportJobs, search, statusFilter, lifecycleFilter, tatFilter, execFilter, customerFilter, fromDate, toDate]);

  const sorted = useMemo(() => {
    const list = [...filtered];
    const { key, direction } = sortConfig;
    const mul = direction === 'asc' ? 1 : -1;
    list.sort((a, b) => {
      const av = a[key] ?? '';
      const bv = b[key] ?? '';
      if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * mul;
      return String(av).localeCompare(String(bv)) * mul;
    });
    return list;
  }, [filtered, sortConfig]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = sorted.slice((safePage - 1) * pageSize, safePage * pageSize);

  const handleSort = (key) => {
    setSortConfig((prev) => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc',
    }));
  };

  const resetFilters = () => {
    setSearch('');
    setStatusFilter('All');
    setLifecycleFilter('All');
    setTatFilter('All');
    setExecFilter('All');
    setCustomerFilter('All');
    setFromDate('');
    setToDate('');
    setPage(1);
  };

  const handleExportCsv = () => {
    const headers = [
      'User Name',
      'Customer Name',
      'Doc Rec Date',
      'Job No',
      'Job Date',
      'SB NO',
      'SB Date',
      'LEO DATE',
      'Doc Handed over To Accounts',
      'EGM No',
      'EGM Date',
      'EGM Status',
      'Export TAT (Days)',
      'Export TAT',
      'Service Invoice no',
      'Service Invoice Date',
      'Invoice Amount',
      'Doc Dispatch Date',
      'Finance TAT (Days)',
      'Finance TAT',
      'Overall TAT (Days)',
      'Overall TAT',
      'Lifecycle Status',
      'Remarks',
    ];
    const rows = sorted.map((j) => [
      j.userName,
      j.customerName,
      j.docRecDate,
      j.jobNo,
      j.jobDate,
      j.sbNo,
      j.sbDate,
      j.leoDate,
      j.docsToAccountsDate,
      j.egmNo,
      j.egmDate || j.egmDateNote,
      j.egmStatus,
      j.exportTatDays ?? '',
      j.exportTatStatus,
      j.serviceInvoiceNo,
      j.serviceInvoiceDate,
      j.invoiceAmount ?? '',
      j.docDispatchDate,
      j.financeTatDays ?? '',
      j.financeTatStatus,
      j.overallTatDays ?? '',
      j.overallTatStatus,
      j.lifecycleStatus,
      j.remarks,
    ]);
    exportToCsv('KPS_Export_Jobs_Register.csv', headers, rows);
    notify(`Exported ${rows.length} Export job record(s) to CSV.`, 'success', 'CSV Exported');
  };

  const handleAddSubmit = (e) => {
    e.preventDefault();
    setFormError('');
    const res = addJob('Export', form);
    if (!res.ok) {
      setFormError(res.error);
      return;
    }
    setAddOpen(false);
    setForm(EMPTY_EXPORT_FORM);
  };

  const summary = useMemo(() => {
    const within = filtered.filter((j) => j.exportTatStatus === 'Within TAT').length;
    const delayed = filtered.filter((j) => j.exportTatStatus === 'Delayed').length;
    const live = filtered.filter((j) => j.lifecycleStatus === 'Live').length;
    const invTotal = filtered.reduce((s, j) => s + (j.invoiceAmount || 0), 0);
    return { within, delayed, live, invTotal };
  }, [filtered]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Export Jobs Register"
        description={`Source: Export_KPI_2.0.xlsx (Sheet1) · ${computedExportJobs.length} Export records · Target Export TAT (Doc Rec → A/c) ≤ ${data.settings.tatConfig.exportTargetDays}d`}
        actions={
          <>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              <IconDownload className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setForm({ ...EMPTY_EXPORT_FORM, userName: executives[0] || '' });
                setFormError('');
                setAddOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors whitespace-nowrap"
            >
              <IconPlus className="w-3.5 h-3.5" />
              <span>Add Export Job</span>
            </button>
          </>
        }
      />

      {/* Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5">
          <div className="text-slate-500 dark:text-slate-400">Filtered Export Jobs</div>
          <div className="mt-1 text-xl font-semibold font-mono tabular-nums">{filtered.length}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5">
          <div className="text-slate-500 dark:text-slate-400">Within Export TAT</div>
          <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            {summary.within}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5">
          <div className="text-slate-500 dark:text-slate-400">Delayed TAT / Live Jobs</div>
          <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-rose-600 dark:text-rose-400">
            {summary.delayed} <span className="text-xs font-normal text-amber-600">/ {summary.live} live</span>
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5">
          <div className="text-slate-500 dark:text-slate-400">Invoice Amount Total</div>
          <div className="mt-1 text-xl font-semibold font-mono tabular-nums">{formatINR(summary.invTotal)}</div>
        </div>
      </div>

      {/* Filters */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="lg:col-span-2 relative">
            <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">Search</label>
            <IconSearch className="w-3.5 h-3.5 text-slate-400 absolute left-3 bottom-2.5 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Job No, SB No, Customer, EGM, Invoice..."
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">Executive</label>
            <select
              value={execFilter}
              onChange={(e) => { setExecFilter(e.target.value); setPage(1); }}
              className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              <option value="All">All Executives</option>
              {executives.map((ex) => <option key={ex} value={ex}>{ex}</option>)}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">Export TAT Status</label>
            <select
              value={tatFilter}
              onChange={(e) => { setTatFilter(e.target.value); setPage(1); }}
              className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              <option value="All">All TAT Statuses</option>
              {TAT_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">Billing Lifecycle</label>
            <select
              value={lifecycleFilter}
              onChange={(e) => { setLifecycleFilter(e.target.value); setPage(1); }}
              className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              <option value="All">All (Live / Billed / Completed)</option>
              {LIFECYCLE_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">Customer (Exporter)</label>
            <select
              value={customerFilter}
              onChange={(e) => { setCustomerFilter(e.target.value); setPage(1); }}
              className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              <option value="All">All Customers ({customers.length})</option>
              {customers.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <div className="flex items-center gap-2">
              <span className="text-slate-500 dark:text-slate-400">Job Date:</span>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => { setFromDate(e.target.value); setPage(1); }}
                className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-xs"
              />
              <span className="text-slate-400">to</span>
              <input
                type="date"
                value={toDate}
                onChange={(e) => { setToDate(e.target.value); setPage(1); }}
                className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-xs"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
              className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
            >
              <option value="All">All Operational Statuses</option>
              <option value="PendingOnly">Pending Completion</option>
              {JOB_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <button
            type="button"
            onClick={resetFilters}
            className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
          >
            Reset Filters
          </button>
        </div>
      </section>

      {/* Register Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        {paginated.length === 0 ? (
          <EmptyState
            title="No Export jobs match your filters"
            description="Adjust search terms or date/status filters."
            actionLabel="Reset Filters"
            onAction={resetFilters}
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[1250px]">
                <thead className="bg-slate-50 dark:bg-slate-950/60">
                  <tr>
                    <SortableTh label="Job No" sortKey="jobNo" sortConfig={sortConfig} onSort={handleSort} />
                    <SortableTh label="Doc Rec / Job Date" sortKey="docRecDate" sortConfig={sortConfig} onSort={handleSort} />
                    <SortableTh label="Executive" sortKey="userName" sortConfig={sortConfig} onSort={handleSort} />
                    <SortableTh label="Customer Name" sortKey="customerName" sortConfig={sortConfig} onSort={handleSort} />
                    <SortableTh label="SB NO / Date" sortKey="sbDate" sortConfig={sortConfig} onSort={handleSort} />
                    <SortableTh label="LEO Date" sortKey="leoDate" sortConfig={sortConfig} onSort={handleSort} />
                    <SortableTh label="EGM Status" sortKey="egmStatus" sortConfig={sortConfig} onSort={handleSort} />
                    <SortableTh label="Exp TAT" sortKey="exportTatDays" sortConfig={sortConfig} onSort={handleSort} align="right" />
                    <SortableTh label="Export TAT Status" sortKey="exportTatStatus" sortConfig={sortConfig} onSort={handleSort} />
                    <SortableTh label="Lifecycle" sortKey="lifecycleStatus" sortConfig={sortConfig} onSort={handleSort} />
                    <SortableTh label="Invoice Amt" sortKey="invoiceAmount" sortConfig={sortConfig} onSort={handleSort} align="right" />
                    <th className="px-3.5 py-2.5 text-xs font-semibold text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800 text-right">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                  {paginated.map((j) => (
                    <tr
                      key={j.id}
                      onClick={() => setSelectedJobModal(j)}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer transition-colors"
                    >
                      <td className={`${cellPad} font-mono font-medium text-blue-700 dark:text-blue-400 whitespace-nowrap`}>
                        {j.jobNo || '(Blank)'}
                      </td>
                      <td className={`${cellPad} font-mono tabular-nums whitespace-nowrap`}>
                        <div>{formatDate(j.docRecDate, dateFmt)}</div>
                        {j.jobDate && j.jobDate !== j.docRecDate && (
                          <div className="text-[11px] text-slate-400">Job: {formatDate(j.jobDate, dateFmt)}</div>
                        )}
                      </td>
                      <td className={`${cellPad} whitespace-nowrap font-medium`}>{j.userName || '—'}</td>
                      <td className={`${cellPad} max-w-[220px] truncate font-medium text-slate-900 dark:text-slate-100`} title={j.customerName}>
                        {j.customerName || '—'}
                      </td>
                      <td className={`${cellPad} font-mono tabular-nums whitespace-nowrap`}>
                        <div>{j.sbNo || '—'}</div>
                        <div className="text-[11px] text-slate-500">{formatDate(j.sbDate, dateFmt)}</div>
                      </td>
                      <td className={`${cellPad} font-mono tabular-nums whitespace-nowrap`}>
                        {formatDate(j.leoDate, dateFmt)}
                      </td>
                      <td className={`${cellPad} whitespace-nowrap font-mono text-[11px]`}>
                        {j.egmStatus || '—'}
                      </td>
                      <td className={`${cellPad} text-right font-mono tabular-nums whitespace-nowrap`}>
                        {j.exportTatDays !== null ? `${j.exportTatDays}d` : '—'}
                      </td>
                      <td className={`${cellPad} whitespace-nowrap`}>
                        <StatusLabel status={j.exportTatStatus || 'Pending'} />
                      </td>
                      <td className={`${cellPad} whitespace-nowrap`}>
                        <StatusLabel status={j.lifecycleStatus} />
                        {j.serviceInvoiceNo && (
                          <div className="text-[11px] font-mono text-slate-500 truncate max-w-[120px]">{j.serviceInvoiceNo}</div>
                        )}
                      </td>
                      <td className={`${cellPad} text-right font-mono tabular-nums whitespace-nowrap`}>
                        {j.invoiceAmount !== null ? formatINR(j.invoiceAmount) : '—'}
                      </td>
                      <td className={`${cellPad} text-right whitespace-nowrap`} onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => setSelectedJobModal(j)}
                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-blue-700 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 rounded"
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

      {/* Add Export Job Modal */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add Export Job"
        subtitle="Creates a new Export_KPI_2.0 record with duplicate Job No prevention."
        maxWidth="max-w-3xl"
      >
        <form onSubmit={handleAddSubmit} className="space-y-4 text-xs">
          {formError && (
            <div className="p-2.5 rounded bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300">
              {formError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-medium mb-1">Job No *</label>
              <input
                required
                value={form.jobNo}
                onChange={(e) => setForm({ ...form, jobNo: e.target.value })}
                placeholder="e.g. EXP/8001"
                className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Executive (User Name) *</label>
              <input
                required
                value={form.userName}
                onChange={(e) => setForm({ ...form, userName: e.target.value })}
                placeholder="e.g. Sulochana"
                className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Doc Rec Date *</label>
              <input
                type="date"
                required
                value={form.docRecDate}
                onChange={(e) => setForm({ ...form, docRecDate: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-medium mb-1">Customer Name (Exporter) *</label>
              <input
                required
                value={form.customerName}
                onChange={(e) => setForm({ ...form, customerName: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Job Date</label>
              <input
                type="date"
                value={form.jobDate}
                onChange={(e) => setForm({ ...form, jobDate: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">SB NO</label>
              <input
                value={form.sbNo}
                onChange={(e) => setForm({ ...form, sbNo: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">SB Date</label>
              <input
                type="date"
                value={form.sbDate}
                onChange={(e) => setForm({ ...form, sbDate: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">LEO Date</label>
              <input
                type="date"
                value={form.leoDate}
                onChange={(e) => setForm({ ...form, leoDate: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Docs Handed to Accounts</label>
              <input
                type="date"
                value={form.docsToAccountsDate}
                onChange={(e) => setForm({ ...form, docsToAccountsDate: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">EGM Status</label>
              <input
                value={form.egmStatus}
                onChange={(e) => setForm({ ...form, egmStatus: e.target.value })}
                placeholder="e.g. Cleared / Pending"
                className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Remarks</label>
              <input
                value={form.remarks}
                onChange={(e) => setForm({ ...form, remarks: e.target.value })}
                placeholder="e.g. Amendment / Delay"
                className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAddOpen(false)}
              className="px-3.5 py-2 rounded-md border border-slate-200 dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-md bg-blue-700 hover:bg-blue-800 text-white font-medium"
            >
              Create Export Job
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
