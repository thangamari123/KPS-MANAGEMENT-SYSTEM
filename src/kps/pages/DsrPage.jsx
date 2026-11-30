import React, { useState, useMemo, useEffect } from 'react';
import { useApp } from '../context/AppContext.jsx';
import { PageHeader, StatusLabel, EmptyState, PaginationBar, SortableTh } from '../components/CommonUI.jsx';
import {
  REFERENCE_TODAY,
  formatDate,
  formatINR,
  isDateInRange,
  exportToCsv,
} from '../utils/formatters.js';
import { IconDownload, IconPrint, IconSearch } from '../components/Icons.jsx';

// Maps DSR_COLUMNS Master column names to actual fields on normalized Import / Export records
function getDsrFieldValue(job, masterColumn, dateFmt) {
  const isImp = job.jobType === 'Import';
  switch (masterColumn) {
    case 'Job No': return job.jobNo || '(Blank)';
    case 'Job Date': return formatDate(job.jobDate, dateFmt);
    case 'Customer (Consignee / Exporter)':
    case 'Customer Name':
      return job.customerName || '—';
    case 'Billing Party / Client (blank = same as consignee)':
    case 'Billing Party / Client (blank = same as customer)':
      return job.billingParty || job.customerName || '—';
    case 'BOE / SB No': return isImp ? (job.boeNo || '—') : (job.sbNo || '—');
    case 'SB NO': return job.sbNo || '—';
    case 'BOE / SB Date': return isImp ? formatDate(job.boeDate, dateFmt) : formatDate(job.sbDate, dateFmt);
    case 'SB Date': return formatDate(job.sbDate, dateFmt);
    case 'OOC Date': return formatDate(job.oocDate, dateFmt);
    case 'Delivery / Empty Return Date': return formatDate(job.deliveryDate, dateFmt);
    case 'LEO Date':
    case 'LEO DATE':
      return formatDate(job.leoDate, dateFmt);
    case 'EGM No': return job.egmNo || '—';
    case 'EGM Date': return job.egmDate ? formatDate(job.egmDate, dateFmt) : (job.egmDateNote || '—');
    case 'EGM Status': return job.egmStatus || '—';
    case 'ETA / Arrival Date': return formatDate(job.arrivalDate, dateFmt);
    case 'Job Status': return job.jobStatus || '—';
    case 'Export Status (Live / Completed)': return job.lifecycleStatus || '—';
    case 'DSR Group':
    case 'DSR Group (Live / Cleared)':
      return job.dsrGroup || '—';
    case 'DSR Remarks (shown to customer)':
    case 'Remarks':
      return job.remarks || '—';
    case 'Internal Remarks': return job.remarks || '—';
    case 'Error Code / Stage Remarks': return job.egmStatus || job.remarks || '—';
    case 'User Name':
    case 'Executive':
      return job.userName || '—';
    case 'Doc Rec Date': return formatDate(job.docRecDate, dateFmt);
    case 'Docs to Accounts Date':
    case 'Doc Handed over To Accounts':
      return formatDate(job.docsToAccountsDate, dateFmt);
    case 'Service Invoice No':
    case 'Service Invoice no':
      return job.serviceInvoiceNo || '—';
    case 'Invoice Date':
    case 'Service Invoice Date':
      return formatDate(job.serviceInvoiceDate, dateFmt);
    case 'Invoice Amount (₹)':
    case 'Invoice Amount':
      return job.invoiceAmount !== null ? formatINR(job.invoiceAmount) : '—';
    case 'Doc Dispatch Date': return formatDate(job.docDispatchDate, dateFmt);
    case 'Buy':
    case 'Buy (₹)':
      return job.buy !== null ? formatINR(job.buy) : '—';
    case 'Sell':
    case 'Sell (₹)':
      return job.sell !== null ? formatINR(job.sell) : '—';
    case 'GP (₹)':
    case 'Profit (AUTO)':
      return job.profit !== null ? formatINR(job.profit) : '—';
    case 'Import TAT Days (BOE → Docs to A/c)':
      return job.importTatDays !== null ? `${job.importTatDays}` : '—';
    case 'Import TAT Status': return job.importTatStatus || '—';
    case 'Export TAT (AUTO)': return job.exportTatStatus || '—';
    case 'Export TAT (Days) (AUTO)':
      return job.exportTatDays !== null ? `${job.exportTatDays}` : '—';
    case 'Finance TAT Days (Docs → Invoice)':
    case 'Finance TAT Days (AUTO)':
      return job.financeTatDays !== null ? `${job.financeTatDays}` : '—';
    case 'Finance TAT Status':
    case 'Finance TAT (AUTO)':
      return job.financeTatStatus || '—';
    case 'Overall TAT Days':
    case 'Overall TAT (Days) = Export + Finance (AUTO)':
      return job.overallTatDays !== null ? `${job.overallTatDays}` : '—';
    case 'Overall TAT Status':
    case 'Overall TAT (AUTO)':
      return job.overallTatStatus || '—';
    case 'Clearance Days (BOE → OOC)':
    case 'Clearance Days (SB → LEO)':
      return job.clearanceDays !== null ? `${job.clearanceDays}` : '—';
    case 'Delivery Days (OOC → Delivery)':
      return job.deliveryDays !== null ? `${job.deliveryDays}` : '—';
    case 'Job Ref Date (Job › Doc Rec › BOE)':
    case 'Job Ref Date (Job › Doc Rec › SB)':
      return formatDate(job.jobRefDate, dateFmt);
    case 'Job Type':
    case 'Job Type (Import / Export)':
      return job.jobType;
    case 'Data Check':
      return job.hasDateError ? 'Check' : 'OK';
    default:
      return '—';
  }
}

export default function DsrPage() {
  const {
    data,
    computedImportJobs,
    computedExportJobs,
    navParams,
    clearNavParams,
    setSelectedJobModal,
    updateDsrColumn,
    notify,
  } = useApp();

  const [tab, setTab] = useState('Import'); // 'Import' | 'Export' | 'Columns'
  const [viewMode, setViewMode] = useState('Customer DSR'); // 'Customer DSR' | 'Internal'
  const [dateMode, setDateMode] = useState('all'); // 'all' | 'single' | 'range'
  const [reportDate, setReportDate] = useState(REFERENCE_TODAY);
  const [fromDate, setFromDate] = useState('2026-10-01');
  const [toDate, setToDate] = useState(REFERENCE_TODAY);
  const [customerFilter, setCustomerFilter] = useState('All');
  const [billingPartyFilter, setBillingPartyFilter] = useState('All');
  const [execFilter, setExecFilter] = useState('All');
  const [dsrGroupFilter, setDsrGroupFilter] = useState('All'); // 'All' | 'Live' | 'Cleared' | status
  const [search, setSearch] = useState('');
  const [sortConfig, setSortConfig] = useState({ key: 'jobRefDate', direction: 'desc' });
  const [page, setPage] = useState(1);
  const [colConfigType, setColConfigType] = useState('Import');

  useEffect(() => {
    if (navParams?.tab) {
      setTab(navParams.tab);
      clearNavParams();
    }
  }, [navParams, clearNavParams]);

  const dateFmt = data.settings.reports.dateFormat;
  const pageSize = Number(data.settings.reports.rowsPerPage) || 15;
  const ageingDays = Number(data.settings.tatConfig.ageingAlertDays) || 15;

  const isImportTab = tab === 'Import';
  const sourceJobs = isImportTab ? computedImportJobs : computedExportJobs;
  const dsrColumnsConfig = isImportTab ? data.dsrColumnsImport : data.dsrColumnsExport;

  const activeColumns = useMemo(() => {
    if (viewMode === 'Internal') {
      // Internal view shows all columns from DSR_COLUMNS (or key operational columns first)
      return dsrColumnsConfig.map((c) => ({
        key: c.masterColumn,
        caption: isImportTab ? c.importCaption : c.exportCaption,
      }));
    }
    return dsrColumnsConfig
      .filter((c) => (isImportTab ? c.importVisible : c.exportVisible))
      .map((c) => ({
        key: c.masterColumn,
        caption: isImportTab ? c.importCaption : c.exportCaption,
      }));
  }, [dsrColumnsConfig, viewMode, isImportTab]);

  const customerOptions = useMemo(() => {
    const s = new Set();
    sourceJobs.forEach((j) => j.customerName && s.add(j.customerName));
    return Array.from(s).sort();
  }, [sourceJobs]);

  const bpOptions = useMemo(() => {
    const s = new Set();
    sourceJobs.forEach((j) => (j.billingParty || j.customerName) && s.add(j.billingParty || j.customerName));
    return Array.from(s).sort();
  }, [sourceJobs]);

  const execOptions = useMemo(() => {
    const s = new Set();
    sourceJobs.forEach((j) => j.userName && s.add(j.userName));
    return Array.from(s).sort();
  }, [sourceJobs]);

  const filteredJobs = useMemo(() => {
    const start = dateMode === 'single' ? reportDate : dateMode === 'range' ? fromDate : '';
    const end = dateMode === 'single' ? reportDate : dateMode === 'range' ? toDate : '';
    const q = search.trim().toLowerCase();

    return sourceJobs.filter((j) => {
      const refDate = j.jobRefDate || j.jobDate || j.docRecDate || '';
      if ((start || end) && !isDateInRange(refDate, start, end)) return false;
      if (customerFilter !== 'All' && j.customerName !== customerFilter) return false;
      if (billingPartyFilter !== 'All' && (j.billingParty || j.customerName) !== billingPartyFilter) return false;
      if (execFilter !== 'All' && j.userName !== execFilter) return false;
      if (dsrGroupFilter === 'Live' && j.dsrGroup !== 'Live') return false;
      else if (dsrGroupFilter === 'Cleared' && j.dsrGroup !== 'Cleared') return false;
      else if (
        dsrGroupFilter !== 'All' &&
        dsrGroupFilter !== 'Live' &&
        dsrGroupFilter !== 'Cleared' &&
        j.jobStatus !== dsrGroupFilter
      ) {
        return false;
      }
      if (q) {
        const hit =
          (j.jobNo && j.jobNo.toLowerCase().includes(q)) ||
          (j.customerName && j.customerName.toLowerCase().includes(q)) ||
          (j.billingParty && j.billingParty.toLowerCase().includes(q)) ||
          (j.boeNo && j.boeNo.toLowerCase().includes(q)) ||
          (j.sbNo && j.sbNo.toLowerCase().includes(q)) ||
          (j.serviceInvoiceNo && j.serviceInvoiceNo.toLowerCase().includes(q)) ||
          (j.remarks && j.remarks.toLowerCase().includes(q));
        if (!hit) return false;
      }
      return true;
    });
  }, [sourceJobs, dateMode, reportDate, fromDate, toDate, customerFilter, billingPartyFilter, execFilter, dsrGroupFilter, search]);

  const sortedJobs = useMemo(() => {
    const list = [...filteredJobs];
    const { key, direction } = sortConfig;
    const mul = direction === 'asc' ? 1 : -1;
    list.sort((a, b) => {
      const av = a[key] ?? '';
      const bv = b[key] ?? '';
      if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * mul;
      return String(av).localeCompare(String(bv)) * mul;
    });
    return list;
  }, [filteredJobs, sortConfig]);

  const totalPages = Math.max(1, Math.ceil(sortedJobs.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedJobs = sortedJobs.slice((safePage - 1) * pageSize, safePage * pageSize);

  const summary = useMemo(() => {
    const total = filteredJobs.length;
    const live = filteredJobs.filter((j) => j.dsrGroup === 'Live').length;
    const cleared = filteredJobs.filter((j) => j.dsrGroup === 'Cleared').length;
    const ageingAlerts = filteredJobs.filter((j) => j.dsrGroup === 'Live' && j.ageingDays > ageingDays).length;
    const dataIssues = filteredJobs.filter((j) => j.hasDateError).length;
    const totalInvoiceAmt = filteredJobs.reduce((s, j) => s + (j.invoiceAmount || 0), 0);

    const byCustomerMap = {};
    const byBpMap = {};

    filteredJobs.forEach((j) => {
      const cname = j.customerName || '(Blank)';
      if (!byCustomerMap[cname]) {
        byCustomerMap[cname] = { name: cname, total: 0, live: 0, cleared: 0, ageing: 0, invoiceAmount: 0 };
      }
      byCustomerMap[cname].total += 1;
      if (j.dsrGroup === 'Live') byCustomerMap[cname].live += 1;
      else byCustomerMap[cname].cleared += 1;
      if (j.dsrGroup === 'Live' && j.ageingDays > ageingDays) byCustomerMap[cname].ageing += 1;
      byCustomerMap[cname].invoiceAmount += j.invoiceAmount || 0;

      const bpName = j.billingParty || cname;
      if (!byBpMap[bpName]) {
        byBpMap[bpName] = { name: bpName, total: 0, live: 0, cleared: 0, ageing: 0, invoiceAmount: 0 };
      }
      byBpMap[bpName].total += 1;
      if (j.dsrGroup === 'Live') byBpMap[bpName].live += 1;
      else byBpMap[bpName].cleared += 1;
      if (j.dsrGroup === 'Live' && j.ageingDays > ageingDays) byBpMap[bpName].ageing += 1;
      byBpMap[bpName].invoiceAmount += j.invoiceAmount || 0;
    });

    return {
      total,
      live,
      cleared,
      ageingAlerts,
      dataIssues,
      totalInvoiceAmt,
      byCustomer: Object.values(byCustomerMap).sort((a, b) => b.total - a.total),
      byBillingParty: Object.values(byBpMap).sort((a, b) => b.total - a.total),
    };
  }, [filteredJobs, ageingDays]);

  const handleSort = (key) => {
    setSortConfig((prev) => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc',
    }));
  };

  const resetFilters = () => {
    setDateMode('all');
    setCustomerFilter('All');
    setBillingPartyFilter('All');
    setExecFilter('All');
    setDsrGroupFilter('All');
    setSearch('');
    setPage(1);
  };

  const handleDownloadCsv = () => {
    const headers = activeColumns.map((c) => c.caption);
    const rows = sortedJobs.map((j) =>
      activeColumns.map((col) => getDsrFieldValue(j, col.key, dateFmt))
    );
    exportToCsv(`KPS_${tab}_DSR_${viewMode.replace(/\s+/g, '_')}.csv`, headers, rows);
    notify(`Exported ${tab} DSR CSV with ${rows.length} record(s) and ${headers.length} column(s).`, 'success', 'DSR Exported');
  };

  const switchTab = (nextTab) => {
    setTab(nextTab);
    setCustomerFilter('All');
    setBillingPartyFilter('All');
    setExecFilter('All');
    setDsrGroupFilter('All');
    setSearch('');
    setPage(1);
  };

  return (
    <div className="space-y-5">
      {data.settings.reports.includeLetterheadOnPrint && tab !== 'Columns' && (
        <div className="hidden print-only pb-4 mb-4 border-b border-slate-300">
          <div className="flex items-start justify-between">
            <div>
              <h1 className="text-lg font-bold text-slate-900">{data.settings.company.name}</h1>
              <p className="text-xs text-slate-600">{data.settings.company.address}</p>
            </div>
            <div className="text-right text-xs text-slate-700">
              <div className="font-semibold text-sm">{tab} Daily Status Report (DSR)</div>
              <div className="text-[11px] text-slate-500">
                View: {viewMode} · {summary.total} record(s)
              </div>
            </div>
          </div>
        </div>
      )}

      <PageHeader
        title="Daily Status Report (Import & Export DSR)"
        description="Separate Import DSR and Export DSR modules driven by DSR_COLUMNS visibility rules and live Excel records."
        actions={
          tab !== 'Columns' && (
            <>
              <button
                type="button"
                onClick={handleDownloadCsv}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                <IconDownload className="w-3.5 h-3.5" />
                <span>Export {tab} DSR CSV</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors whitespace-nowrap"
              >
                <IconPrint className="w-3.5 h-3.5" />
                <span>Print / Save PDF</span>
              </button>
            </>
          )
        }
      />

      {/* Module Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'Import', label: `Import DSR (${computedImportJobs.length})` },
            { id: 'Export', label: `Export DSR (${computedExportJobs.length})` },
            { id: 'Columns', label: 'DSR Columns Config (DSR_COLUMNS)' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => switchTab(t.id)}
              className={`px-3.5 py-2 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                tab === t.id
                  ? 'bg-[#0B1B3B] text-white border-[#0B1B3B] dark:bg-blue-700 dark:border-blue-700'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab !== 'Columns' && (
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-950 rounded-md border border-slate-200 dark:border-slate-800 text-xs">
            <button
              type="button"
              onClick={() => setViewMode('Customer DSR')}
              className={`px-3 py-1 rounded font-medium transition-colors ${
                viewMode === 'Customer DSR'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Customer DSR ({activeColumns.length} cols)
            </button>
            <button
              type="button"
              onClick={() => setViewMode('Internal')}
              className={`px-3 py-1 rounded font-medium transition-colors ${
                viewMode === 'Internal'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Internal (All Columns)
            </button>
          </div>
        )}
      </div>

      {tab === 'Columns' ? (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                DSR_COLUMNS Configuration ({colConfigType} DSR)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Controls which columns appear on the Customer DSR view and their customer-facing captions (persisted in localStorage).
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              {['Import', 'Export'].map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setColConfigType(type)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md border ${
                    colConfigType === type
                      ? 'bg-blue-700 text-white border-blue-700'
                      : 'bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {type} DSR Columns
                </button>
              ))}
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300">
                <tr>
                  <th className="px-3.5 py-2.5 font-semibold">#</th>
                  <th className="px-3.5 py-2.5 font-semibold">Master Column</th>
                  <th className="px-3.5 py-2.5 font-semibold">Show on {colConfigType} DSR (Y/N)</th>
                  <th className="px-3.5 py-2.5 font-semibold">{colConfigType} Caption</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {(colConfigType === 'Import' ? data.dsrColumnsImport : data.dsrColumnsExport).map((col) => {
                  const isVis = colConfigType === 'Import' ? col.importVisible : col.exportVisible;
                  const caption = colConfigType === 'Import' ? col.importCaption : col.exportCaption;
                  return (
                    <tr key={col.masterColumn} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-3.5 py-2 font-mono text-slate-400">{col.order}</td>
                      <td className="px-3.5 py-2 font-medium text-slate-900 dark:text-slate-100">{col.masterColumn}</td>
                      <td className="px-3.5 py-2">
                        <button
                          type="button"
                          onClick={() =>
                            updateDsrColumn(
                              colConfigType,
                              col.masterColumn,
                              colConfigType === 'Import'
                                ? { importVisible: !isVis }
                                : { exportVisible: !isVis }
                            )
                          }
                          className={`px-2.5 py-1 rounded text-[11px] font-mono font-semibold ${
                            isVis
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                              : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                          }`}
                        >
                          {isVis ? 'Y (Shown)' : 'N (Hidden)'}
                        </button>
                      </td>
                      <td className="px-3.5 py-2">
                        <input
                          value={caption}
                          onChange={(e) =>
                            updateDsrColumn(
                              colConfigType,
                              col.masterColumn,
                              colConfigType === 'Import'
                                ? { importCaption: e.target.value }
                                : { exportCaption: e.target.value }
                            )
                          }
                          className="w-full max-w-xs px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <>
          {/* Filter Panel */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-3 no-print">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-950 rounded-md border border-slate-200 dark:border-slate-800 text-xs">
                {[
                  { id: 'all', label: 'All Dates' },
                  { id: 'single', label: 'Single Date' },
                  { id: 'range', label: 'Date Range' },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => { setDateMode(m.id); setPage(1); }}
                    className={`px-3 py-1 rounded font-medium transition-colors ${
                      dateMode === m.id
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={resetFilters}
                className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
              >
                Reset {tab} DSR Filters
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
              {dateMode === 'single' && (
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">Report Date</label>
                  <input
                    type="date"
                    value={reportDate}
                    onChange={(e) => { setReportDate(e.target.value); setPage(1); }}
                    className="w-full px-2.5 py-1.5 text-xs font-mono rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
              )}
              {dateMode === 'range' && (
                <>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">From Date</label>
                    <input
                      type="date"
                      value={fromDate}
                      onChange={(e) => { setFromDate(e.target.value); setPage(1); }}
                      className="w-full px-2.5 py-1.5 text-xs font-mono rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">To Date</label>
                    <input
                      type="date"
                      value={toDate}
                      onChange={(e) => { setToDate(e.target.value); setPage(1); }}
                      className="w-full px-2.5 py-1.5 text-xs font-mono rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                  </div>
                </>
              )}

              <div className="relative">
                <label className="block text-[11px] font-medium text-slate-500 mb-1">Search</label>
                <IconSearch className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 bottom-2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                  placeholder="Job, BOE/SB, Remarks..."
                  className="w-full pl-8 pr-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  {isImportTab ? 'Consignee' : 'Exporter'}
                </label>
                <select
                  value={customerFilter}
                  onChange={(e) => { setCustomerFilter(e.target.value); setPage(1); }}
                  className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  <option value="All">All ({customerOptions.length})</option>
                  {customerOptions.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">Billing Party</label>
                <select
                  value={billingPartyFilter}
                  onChange={(e) => { setBillingPartyFilter(e.target.value); setPage(1); }}
                  className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  <option value="All">All ({bpOptions.length})</option>
                  {bpOptions.map((b) => <option key={b} value={b}>{b}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">Executive</label>
                <select
                  value={execFilter}
                  onChange={(e) => { setExecFilter(e.target.value); setPage(1); }}
                  className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  <option value="All">All Executives</option>
                  {execOptions.map((e) => <option key={e} value={e}>{e}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">DSR / Job Status</label>
                <select
                  value={dsrGroupFilter}
                  onChange={(e) => { setDsrGroupFilter(e.target.value); setPage(1); }}
                  className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  <option value="All">All (Live & Cleared)</option>
                  <option value="Live">Live Only</option>
                  <option value="Cleared">Cleared / Billed</option>
                  <option value="Completed">Completed</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Customs Pending">Customs Pending</option>
                  <option value="Delayed">Delayed</option>
                </select>
              </div>
            </div>
          </section>

          {/* DSR Summary KPI Cards */}
          <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5">
              <div className="text-slate-500 dark:text-slate-400">Total Jobs</div>
              <div className="mt-1 text-xl font-semibold font-mono tabular-nums">{summary.total}</div>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5">
              <div className="text-slate-500 dark:text-slate-400">Live</div>
              <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-amber-700 dark:text-amber-400">{summary.live}</div>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5">
              <div className="text-slate-500 dark:text-slate-400">Cleared / Billed</div>
              <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">{summary.cleared}</div>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5">
              <div className="text-slate-500 dark:text-slate-400">Ageing Alerts (&gt;{ageingDays}d)</div>
              <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-rose-600 dark:text-rose-400">{summary.ageingAlerts}</div>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5">
              <div className="text-slate-500 dark:text-slate-400">Data Issues</div>
              <div className="mt-1 text-xl font-semibold font-mono tabular-nums">{summary.dataIssues}</div>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5">
              <div className="text-slate-500 dark:text-slate-400">Invoice Total</div>
              <div className="mt-1 text-xl font-semibold font-mono tabular-nums">{formatINR(summary.totalInvoiceAmt)}</div>
            </div>
          </section>

          {/* DSR Data Table */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {tab} Daily Status Report — {viewMode}
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Columns configured from {isImportTab ? 'KPS_DSR Imports (DSR_COLUMNS)' : 'KPS_DSR_EXPORT (DSR_COLUMNS)'}. Click any row to inspect/edit.
                </p>
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-500">{sortedJobs.length} record(s)</span>
            </div>

            {paginatedJobs.length === 0 ? (
              <EmptyState
                title={`No ${tab} DSR records match the selected filters`}
                description="Reset filters or switch date range."
                actionLabel="Reset Filters"
                onAction={resetFilters}
              />
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[1100px]">
                    <thead className="bg-slate-50 dark:bg-slate-950/60">
                      <tr>
                        <SortableTh label="Job No" sortKey="jobNo" sortConfig={sortConfig} onSort={handleSort} />
                        <SortableTh label="Ref Date" sortKey="jobRefDate" sortConfig={sortConfig} onSort={handleSort} />
                        {activeColumns
                          .filter((c) => c.key !== 'Job No' && c.key !== 'Job Date')
                          .map((col) => (
                            <th
                              key={col.key}
                              className="px-3.5 py-2.5 text-xs font-semibold text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800 whitespace-nowrap"
                            >
                              {col.caption}
                            </th>
                          ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                      {paginatedJobs.map((j) => (
                        <tr
                          key={j.id}
                          onClick={() => setSelectedJobModal(j)}
                          className="hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer transition-colors"
                        >
                          <td className="px-3.5 py-2 font-mono font-medium text-blue-700 dark:text-blue-400 whitespace-nowrap">
                            {j.jobNo || '(Blank)'}
                          </td>
                          <td className="px-3.5 py-2 font-mono tabular-nums whitespace-nowrap">
                            {formatDate(j.jobRefDate || j.jobDate, dateFmt)}
                          </td>
                          {activeColumns
                            .filter((c) => c.key !== 'Job No' && c.key !== 'Job Date')
                            .map((col) => {
                              const val = getDsrFieldValue(j, col.key, dateFmt);
                              const isStatusCol =
                                col.key.includes('Status') || col.key.includes('TAT (AUTO)') || col.key.includes('DSR Group');
                              return (
                                <td key={col.key} className="px-3.5 py-2 whitespace-nowrap max-w-[220px] truncate" title={String(val)}>
                                  {isStatusCol && val !== '—' ? <StatusLabel status={val} /> : val}
                                </td>
                              );
                            })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <PaginationBar
                  page={safePage}
                  totalPages={totalPages}
                  totalItems={sortedJobs.length}
                  pageSize={pageSize}
                  onPageChange={setPage}
                />
              </>
            )}
          </section>

          {/* Customer-wise & Billing Party-wise DSR Summaries */}
          {filteredJobs.length > 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <h3 className="text-sm font-semibold">{isImportTab ? 'Consignee Summary' : 'Exporter / Customer Summary'}</h3>
                  <span className="text-xs font-mono text-slate-500">{summary.byCustomer.length} parties</span>
                </div>
                <div className="overflow-x-auto max-h-80">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 sticky top-0">
                      <tr>
                        <th className="px-3.5 py-2 font-semibold">Party</th>
                        <th className="px-3 py-2 font-semibold text-right">Jobs</th>
                        <th className="px-3 py-2 font-semibold text-right">Live</th>
                        <th className="px-3 py-2 font-semibold text-right">Cleared</th>
                        <th className="px-3 py-2 font-semibold text-right">Ageing</th>
                        <th className="px-3.5 py-2 font-semibold text-right">Invoiced</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                      {summary.byCustomer.slice(0, 50).map((row) => (
                        <tr
                          key={row.name}
                          onClick={() => { setCustomerFilter(row.name); setPage(1); }}
                          className="hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer"
                        >
                          <td className="px-3.5 py-2 font-medium max-w-[200px] truncate">{row.name}</td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums">{row.total}</td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums text-amber-700 dark:text-amber-400">{row.live}</td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">{row.cleared}</td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums text-rose-600">{row.ageing}</td>
                          <td className="px-3.5 py-2 text-right font-mono tabular-nums">{formatINR(row.invoiceAmount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <h3 className="text-sm font-semibold">
                    Billing Party Summary {!isImportTab && <span className="text-[11px] font-normal text-slate-400">(Defaults to Customer Name in Export Sheet1)</span>}
                  </h3>
                  <span className="text-xs font-mono text-slate-500">{summary.byBillingParty.length} parties</span>
                </div>
                <div className="overflow-x-auto max-h-80">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 sticky top-0">
                      <tr>
                        <th className="px-3.5 py-2 font-semibold">Billing Party</th>
                        <th className="px-3 py-2 font-semibold text-right">Jobs</th>
                        <th className="px-3 py-2 font-semibold text-right">Live</th>
                        <th className="px-3 py-2 font-semibold text-right">Cleared</th>
                        <th className="px-3 py-2 font-semibold text-right">Ageing</th>
                        <th className="px-3.5 py-2 font-semibold text-right">Invoiced</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                      {summary.byBillingParty.slice(0, 50).map((row) => (
                        <tr
                          key={row.name}
                          onClick={() => { setBillingPartyFilter(row.name); setPage(1); }}
                          className="hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer"
                        >
                          <td className="px-3.5 py-2 font-medium max-w-[200px] truncate">{row.name}</td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums">{row.total}</td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums text-amber-700 dark:text-amber-400">{row.live}</td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">{row.cleared}</td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums text-rose-600">{row.ageing}</td>
                          <td className="px-3.5 py-2 text-right font-mono tabular-nums">{formatINR(row.invoiceAmount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
