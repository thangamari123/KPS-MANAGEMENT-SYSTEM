import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { useApp, normalizeDsrSegment } from '../context/AppContext.jsx';
import { PageHeader, StatusLabel, EmptyState, PaginationBar, SortableTh } from '../components/CommonUI.jsx';
import {
  REFERENCE_TODAY,
  formatDate,
  formatINR,
  isDateInRange,
  exportToCsv,
} from '../utils/formatters.js';
import { IconDownload, IconPrint, IconSearch, IconChevronLeft } from '../components/Icons.jsx';
import { FileSpreadsheet } from 'lucide-react';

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
    unifiedDsrJobs: unifiedJobs,
    navParams,
    clearNavParams,
    navigateTo,
    getSavedPageFilters,
    savePageFilters,
    syncDsrUrlParams,
    setSelectedJobModal,
    updateDsrColumn,
    notify,
  } = useApp();

  const resolveTabFromParam = useCallback((rawTab, seg = 'All') => {
    if (rawTab === 'customer' || rawTab === 'customer-dsr') return 'CustomerDSR';
    if (rawTab === 'billing' || rawTab === 'billing-party-dsr') return 'BillingPartyDSR';
    if (rawTab === 'CustomerDSR' || rawTab === 'BillingPartyDSR' || rawTab === 'Import' || rawTab === 'Export' || rawTab === 'Columns') {
      return rawTab;
    }
    if (seg === 'Import') return 'Import';
    if (seg === 'Export') return 'Export';
    return 'CustomerDSR';
  }, []);

  const [initialBoot] = useState(() => {
    if (navParams?.restoreFilters) {
      const saved = getSavedPageFilters('dsr');
      if (saved) return saved;
    }
    if (navParams && !navParams.restoreFilters) {
      if (navParams._resetGeneral) {
        return {
          segmentContext: 'All',
          originPage: null,
          tab: 'CustomerDSR',
          viewMode: 'Customer DSR',
          dateMode: 'all',
          reportDate: REFERENCE_TODAY,
          fromDate: '',
          toDate: '',
          customerFilter: 'All',
          billingPartyFilter: 'All',
          execFilter: 'All',
          dsrGroupFilter: 'All',
          sourceScopeFilter: 'All',
          search: '',
          colConfigType: 'Import',
        };
      }
      const seg = normalizeDsrSegment(navParams.segment);
      const nextTab = resolveTabFromParam(navParams.tab, seg);
      const hasRangeDates = Boolean(navParams.fromDate || navParams.toDate);
      const nextDateMode =
        navParams.dateMode === 'single' && navParams.reportDate
          ? 'single'
          : navParams.dateMode === 'range' || hasRangeDates
          ? 'range'
          : 'all';
      return {
        segmentContext: seg,
        originPage: navParams.origin || (seg === 'Import' ? 'import-jobs' : seg === 'Export' ? 'export-jobs' : null),
        tab: nextTab,
        viewMode: navParams.viewMode === 'Internal' ? 'Internal' : 'Customer DSR',
        dateMode: nextDateMode,
        reportDate: navParams.reportDate || REFERENCE_TODAY,
        fromDate: navParams.fromDate !== undefined ? navParams.fromDate : '',
        toDate: navParams.toDate !== undefined ? navParams.toDate : '',
        customerFilter: navParams.customerName || 'All',
        billingPartyFilter: navParams.billingParty || 'All',
        execFilter: navParams.execName || 'All',
        dsrGroupFilter: navParams.dsrGroup || 'All',
        sourceScopeFilter: navParams.sourceScope || 'All',
        search: navParams.search || '',
        colConfigType: seg === 'Export' || nextTab === 'Export' ? 'Export' : 'Import',
      };
    }
    return {
      segmentContext: 'All',
      originPage: null,
      tab: 'CustomerDSR',
      viewMode: 'Customer DSR',
      dateMode: 'all',
      reportDate: REFERENCE_TODAY,
      fromDate: '2026-10-01',
      toDate: REFERENCE_TODAY,
      customerFilter: 'All',
      billingPartyFilter: 'All',
      execFilter: 'All',
      dsrGroupFilter: 'All',
      sourceScopeFilter: 'All',
      search: '',
      colConfigType: 'Import',
    };
  });

  const [segmentContext, setSegmentContext] = useState(initialBoot.segmentContext); // 'All' | 'Import' | 'Export'
  const [originPage, setOriginPage] = useState(initialBoot.originPage); // 'import-jobs' | 'export-jobs' | null
  const [tab, setTab] = useState(initialBoot.tab); // 'CustomerDSR' | 'BillingPartyDSR' | 'Import' | 'Export' | 'Columns'
  const [viewMode, setViewMode] = useState(initialBoot.viewMode); // 'Customer DSR' | 'Internal'
  const [dateMode, setDateMode] = useState(initialBoot.dateMode); // 'all' | 'single' | 'range'
  const [reportDate, setReportDate] = useState(initialBoot.reportDate);
  const [fromDate, setFromDate] = useState(initialBoot.fromDate);
  const [toDate, setToDate] = useState(initialBoot.toDate);
  const [customerFilter, setCustomerFilter] = useState(initialBoot.customerFilter);
  const [billingPartyFilter, setBillingPartyFilter] = useState(initialBoot.billingPartyFilter);
  const [execFilter, setExecFilter] = useState(initialBoot.execFilter);
  const [dsrGroupFilter, setDsrGroupFilter] = useState(initialBoot.dsrGroupFilter); // 'All' | 'Live' | 'Cleared' | status
  const [sourceScopeFilter, setSourceScopeFilter] = useState(initialBoot.sourceScopeFilter); // 'All' | 'Import CHA' | 'Export CHA' | 'Freight Forwarding'
  const [search, setSearch] = useState(initialBoot.search);
  const [sortConfig, setSortConfig] = useState(initialBoot.sortConfig || { key: 'jobRefDate', direction: 'desc' });
  const [page, setPage] = useState(initialBoot.page || 1);
  const [colConfigType, setColConfigType] = useState(initialBoot.colConfigType);

  useEffect(() => {
    if (!navParams) return;
    if (navParams.restoreFilters) {
      const saved = getSavedPageFilters('dsr');
      if (saved) {
        setSegmentContext(saved.segmentContext || 'All');
        setOriginPage(saved.originPage || null);
        setTab(saved.tab || 'CustomerDSR');
        setViewMode(saved.viewMode || 'Customer DSR');
        setDateMode(saved.dateMode || 'all');
        setReportDate(saved.reportDate || REFERENCE_TODAY);
        setFromDate(saved.fromDate || '');
        setToDate(saved.toDate || '');
        setCustomerFilter(saved.customerFilter || 'All');
        setBillingPartyFilter(saved.billingPartyFilter || 'All');
        setExecFilter(saved.execFilter || 'All');
        setDsrGroupFilter(saved.dsrGroupFilter || 'All');
        setSourceScopeFilter(saved.sourceScopeFilter || 'All');
        setSearch(saved.search || '');
        setSortConfig(saved.sortConfig || { key: 'jobRefDate', direction: 'desc' });
        setPage(saved.page || 1);
        setColConfigType(saved.colConfigType || 'Import');
      }
      clearNavParams();
      return;
    }

    if (navParams._resetGeneral) {
      setSegmentContext('All');
      setOriginPage(null);
      setTab('CustomerDSR');
      setViewMode('Customer DSR');
      setDateMode('all');
      setReportDate(REFERENCE_TODAY);
      setFromDate('');
      setToDate('');
      setCustomerFilter('All');
      setBillingPartyFilter('All');
      setExecFilter('All');
      setDsrGroupFilter('All');
      setSourceScopeFilter('All');
      setSearch('');
      setPage(1);
      clearNavParams();
      return;
    }

    const seg = normalizeDsrSegment(navParams.segment);
    const nextTab = resolveTabFromParam(navParams.tab, seg);
    setSegmentContext(seg);
    setOriginPage(navParams.origin || (seg === 'Import' ? 'import-jobs' : seg === 'Export' ? 'export-jobs' : null));
    setTab(nextTab);
    if (navParams.viewMode) setViewMode(navParams.viewMode);
    else setViewMode('Customer DSR');

    const hasRangeDates = Boolean(navParams.fromDate || navParams.toDate);
    if (navParams.dateMode === 'single' && navParams.reportDate) {
      setDateMode('single');
      setReportDate(navParams.reportDate);
      setFromDate('');
      setToDate('');
    } else if (navParams.dateMode === 'range' || hasRangeDates) {
      setDateMode('range');
      setFromDate(navParams.fromDate || '');
      setToDate(navParams.toDate || '');
    } else {
      setDateMode('all');
      setFromDate('');
      setToDate('');
    }

    setCustomerFilter(navParams.customerName || 'All');
    setBillingPartyFilter(navParams.billingParty || 'All');
    setExecFilter(navParams.execName || 'All');
    setDsrGroupFilter(navParams.dsrGroup || 'All');
    setSourceScopeFilter(navParams.sourceScope || 'All');
    setSearch(navParams.search || '');
    if (seg === 'Export' || nextTab === 'Export') setColConfigType('Export');
    else if (seg === 'Import' || nextTab === 'Import') setColConfigType('Import');
    setPage(1);
    clearNavParams();
  }, [navParams, clearNavParams, getSavedPageFilters, resolveTabFromParam]);

  useEffect(() => {
    const filterSnapshot = {
      segmentContext,
      originPage,
      tab,
      viewMode,
      dateMode,
      reportDate,
      fromDate,
      toDate,
      customerFilter,
      billingPartyFilter,
      execFilter,
      dsrGroupFilter,
      sourceScopeFilter,
      search,
      sortConfig,
      page,
      colConfigType,
    };
    savePageFilters('dsr', filterSnapshot);
    if (!navParams) {
      syncDsrUrlParams({
        segment: segmentContext,
        tab,
        origin: originPage,
        viewMode,
        dateMode,
        reportDate,
        fromDate,
        toDate,
        customerName: customerFilter,
        billingParty: billingPartyFilter,
        execName: execFilter,
        dsrGroup: dsrGroupFilter,
        sourceScope: sourceScopeFilter,
        search,
      });
    }
  }, [
    savePageFilters,
    syncDsrUrlParams,
    navParams,
    segmentContext,
    originPage,
    tab,
    viewMode,
    dateMode,
    reportDate,
    fromDate,
    toDate,
    customerFilter,
    billingPartyFilter,
    execFilter,
    dsrGroupFilter,
    sourceScopeFilter,
    search,
    sortConfig,
    page,
    colConfigType,
  ]);

  const dateFmt = data.settings.reports.dateFormat;
  const pageSize = Number(data.settings.reports.rowsPerPage) || 15;
  const ageingDays = Number(data.settings.tatConfig.ageingAlertDays) || 15;

  const unifiedScopePool = useMemo(() => {
    if (segmentContext === 'Import') {
      return unifiedJobs.filter((u) => u.impExp === 'Import');
    }
    if (segmentContext === 'Export') {
      return unifiedJobs.filter((u) => u.impExp === 'Export');
    }
    return unifiedJobs;
  }, [unifiedJobs, segmentContext]);

  const isUnifiedTab = tab === 'CustomerDSR' || tab === 'BillingPartyDSR';

  const unifiedFiltered = useMemo(() => {
    const start = dateMode === 'single' ? reportDate : dateMode === 'range' ? fromDate : '';
    const end = dateMode === 'single' ? reportDate : dateMode === 'range' ? toDate : '';
    const q = search.trim().toLowerCase();

    return unifiedScopePool.filter((u) => {
      if (sourceScopeFilter !== 'All' && u.sourceScope !== sourceScopeFilter) return false;
      if ((start || end) && !isDateInRange(u.jobRefDate, start, end)) return false;
      if (customerFilter !== 'All' && u.customerName !== customerFilter) return false;
      if (billingPartyFilter !== 'All' && u.billingParty !== billingPartyFilter) return false;
      if (q) {
        const hit =
          u.jobNo.toLowerCase().includes(q) ||
          u.customerName.toLowerCase().includes(q) ||
          u.billingParty.toLowerCase().includes(q) ||
          u.consigneeShipper.toLowerCase().includes(q) ||
          u.shipmentDetails.toLowerCase().includes(q) ||
          (u.vesselFlight || '').toLowerCase().includes(q) ||
          u.pendingActions.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [unifiedScopePool, sourceScopeFilter, dateMode, reportDate, fromDate, toDate, customerFilter, billingPartyFilter, search]);

  const unifiedGroupStats = useMemo(() => {
    const custMap = new Map();
    const bpMap = new Map();

    unifiedFiltered.forEach((u) => {
      if (!custMap.has(u.customerName)) {
        custMap.set(u.customerName, {
          name: u.customerName,
          total: 0,
          imp: 0,
          exp: 0,
          live: 0,
          outTat: 0,
          unbilled: 0,
          lastUpdated: u.lastUpdated || '',
        });
      }
      const c = custMap.get(u.customerName);
      c.total += 1;
      if (u.impExp === 'Import') c.imp += 1;
      else c.exp += 1;
      if (u.isLive) c.live += 1;
      if (u.isOutOfTat) c.outTat += 1;
      if (u.isUnbilled) c.unbilled += 1;
      if (u.lastUpdated && (!c.lastUpdated || u.lastUpdated > c.lastUpdated)) c.lastUpdated = u.lastUpdated;

      if (!bpMap.has(u.billingParty)) {
        bpMap.set(u.billingParty, {
          name: u.billingParty,
          total: 0,
          linkedCustomersSet: new Set(),
          live: 0,
          outTat: 0,
          unbilled: 0,
        });
      }
      const b = bpMap.get(u.billingParty);
      b.total += 1;
      b.linkedCustomersSet.add(u.customerName);
      if (u.isLive) b.live += 1;
      if (u.isOutOfTat) b.outTat += 1;
      if (u.isUnbilled) b.unbilled += 1;
    });

    const customers = Array.from(custMap.values()).sort((a, b) => b.total - a.total);
    const billingParties = Array.from(bpMap.values())
      .map((b) => ({
        ...b,
        linkedCustomersCount: b.linkedCustomersSet.size,
        linkedCustomersList: Array.from(b.linkedCustomersSet).sort(),
      }))
      .sort((a, b) => b.total - a.total);

    return { customers, billingParties };
  }, [unifiedFiltered]);

  const unifiedSorted = useMemo(() => {
    const list = [...unifiedFiltered];
    const { key, direction } = sortConfig;
    const mul = direction === 'asc' ? 1 : -1;
    list.sort((a, b) => String(a[key] ?? '').localeCompare(String(b[key] ?? '')) * mul);
    return list;
  }, [unifiedFiltered, sortConfig]);

  const unifiedTotalPages = Math.max(1, Math.ceil(unifiedSorted.length / pageSize));
  const unifiedSafePage = Math.min(page, unifiedTotalPages);
  const unifiedPaginated = unifiedSorted.slice((unifiedSafePage - 1) * pageSize, unifiedSafePage * pageSize);

  const importOnlyChaJobs = useMemo(
    () => computedImportJobs.filter((j) => String(j.jobType || '').trim() === 'Import'),
    [computedImportJobs]
  );

  const exportOnlyChaJobs = useMemo(
    () => computedExportJobs.filter((j) => String(j.jobType || '').trim() === 'Export'),
    [computedExportJobs]
  );

  const isImportTab = tab === 'Import';
  const sourceJobs = isImportTab ? importOnlyChaJobs : exportOnlyChaJobs;
  const dsrColumnsConfig = isImportTab ? data.dsrColumnsImport : data.dsrColumnsExport;

  const activeSegment =
    segmentContext !== 'All'
      ? segmentContext
      : tab === 'Import'
      ? 'Import'
      : tab === 'Export'
      ? 'Export'
      : 'All';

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
    setSourceScopeFilter('All');
    setSearch('');
    setPage(1);
  };

  const handleDownloadCsv = () => {
    if (tab === 'CustomerDSR') {
      const custCounts = Object.fromEntries(unifiedGroupStats.customers.map((c) => [c.name, c.total]));
      const headers = [
        'Customer Name', 'Total Jobs', 'Job Number', 'Import / Export', 'Shipment Mode', 'Shipment Type',
        'Consignee / Shipper', 'Vessel / Flight', 'ETD', 'ETA', 'Current Job Status',
        'Arrival / Departure Status', 'TAT Status', 'Billing Status', 'Last Updated',
      ];
      const rows = unifiedSorted.map((u) => [
        u.customerName, custCounts[u.customerName] || 1, u.jobNo, u.impExp, u.mode, u.shipmentType,
        u.consigneeShipper, u.vesselFlight, formatDate(u.etd, dateFmt), formatDate(u.eta, dateFmt),
        u.currentStatus, u.arrivalDepartureStatus, u.tatStatus, u.billingStatus,
        u.lastUpdated ? formatDate(u.lastUpdated, dateFmt) : '—',
      ]);
      const filePrefix = segmentContext !== 'All' ? `KPS_${segmentContext}` : 'KPS';
      exportToCsv(`${filePrefix}_Customer_Wise_DSR.csv`, headers, rows);
      notify(`Exported ${segmentContext !== 'All' ? `${segmentContext} ` : ''}Customer-wise DSR CSV (${rows.length} unified jobs).`, 'success', 'DSR Exported');
      return;
    }
    if (tab === 'BillingPartyDSR') {
      const bpMap = Object.fromEntries(unifiedGroupStats.billingParties.map((b) => [b.name, b]));
      const headers = [
        'Billing Party', 'Total Jobs', 'Linked Customers', 'Job Number', 'Import / Export', 'Shipment Mode',
        'Shipment Details', 'ETD', 'ETA', 'Current Status', 'TAT Status', 'Billing Status', 'Pending Actions',
      ];
      const rows = unifiedSorted.map((u) => {
        const meta = bpMap[u.billingParty];
        return [
          u.billingParty,
          meta?.total || 1,
          meta ? meta.linkedCustomersList.join('; ') : u.customerName,
          u.jobNo, u.impExp, u.mode, u.shipmentDetails,
          formatDate(u.etd, dateFmt), formatDate(u.eta, dateFmt),
          u.currentStatus, u.tatStatus, u.billingStatus, u.pendingActions,
        ];
      });
      const filePrefix = segmentContext !== 'All' ? `KPS_${segmentContext}` : 'KPS';
      exportToCsv(`${filePrefix}_Billing_Party_Wise_DSR.csv`, headers, rows);
      notify(`Exported ${segmentContext !== 'All' ? `${segmentContext} ` : ''}Billing Party-wise DSR CSV (${rows.length} unified jobs).`, 'success', 'DSR Exported');
      return;
    }
    const headers = activeColumns.map((c) => c.caption);
    const rows = sortedJobs.map((j) =>
      activeColumns.map((col) => getDsrFieldValue(j, col.key, dateFmt))
    );
    exportToCsv(`KPS_${tab}_DSR_${viewMode.replace(/\s+/g, '_')}.csv`, headers, rows);
    notify(`Exported ${tab} DSR CSV with ${rows.length} record(s) and ${headers.length} column(s).`, 'success', 'DSR Exported');
  };

  const switchTab = (nextTab) => {
    setTab(nextTab);
    if (nextTab === 'Import') setColConfigType('Import');
    else if (nextTab === 'Export') setColConfigType('Export');
    setSourceScopeFilter('All');
    if (segmentContext === 'All') {
      setCustomerFilter('All');
      setBillingPartyFilter('All');
      setExecFilter('All');
      setDsrGroupFilter('All');
      setSearch('');
    }
    setPage(1);
  };

  const resetToGeneralDsr = () => {
    setSegmentContext('All');
    setOriginPage(null);
    setTab('CustomerDSR');
    setSourceScopeFilter('All');
    setCustomerFilter('All');
    setBillingPartyFilter('All');
    setExecFilter('All');
    setDsrGroupFilter('All');
    setSearch('');
    setDateMode('all');
    setPage(1);
  };

  const handleBackToSegment = () => {
    const target =
      originPage || (activeSegment === 'Import' ? 'import-jobs' : activeSegment === 'Export' ? 'export-jobs' : 'dashboard');
    navigateTo(target, { restoreFilters: true });
  };

  const headerTitle =
    activeSegment === 'Import'
      ? 'Import DSR – Import Job Details'
      : activeSegment === 'Export'
      ? 'Export DSR – Export Job Details'
      : 'Daily Status Report (Customer-wise & Billing Party-wise DSR)';

  const headerDescription =
    activeSegment === 'Import'
      ? `Import-only Daily Status Report filtered by job classification (${importOnlyChaJobs.length} Import CHA jobs · ${unifiedScopePool.length} unified Import jobs).`
      : activeSegment === 'Export'
      ? `Export-only Daily Status Report filtered by job classification (${exportOnlyChaJobs.length} Export CHA jobs · ${unifiedScopePool.length} unified Export jobs).`
      : `Unified Customer-wise & Billing Party-wise DSR backed by ${unifiedJobs.length} deduplicated jobs across Import, Export & FF, plus DSR_COLUMNS registers.`;

  const availableTabs =
    segmentContext === 'Import'
      ? [
          { id: 'Import', label: `Import CHA DSR (${importOnlyChaJobs.length})` },
          { id: 'CustomerDSR', label: `Customer-wise Import DSR (${unifiedScopePool.length})` },
          { id: 'BillingPartyDSR', label: `Billing Party-wise Import DSR (${unifiedScopePool.length})` },
          { id: 'Columns', label: 'DSR Columns Config' },
        ]
      : segmentContext === 'Export'
      ? [
          { id: 'Export', label: `Export CHA DSR (${exportOnlyChaJobs.length})` },
          { id: 'CustomerDSR', label: `Customer-wise Export DSR (${unifiedScopePool.length})` },
          { id: 'BillingPartyDSR', label: `Billing Party-wise Export DSR (${unifiedScopePool.length})` },
          { id: 'Columns', label: 'DSR Columns Config' },
        ]
      : [
          { id: 'CustomerDSR', label: `Customer-wise DSR (${unifiedJobs.length})` },
          { id: 'BillingPartyDSR', label: `Billing Party-wise DSR (${unifiedJobs.length})` },
          { id: 'Import', label: `Import CHA DSR (${importOnlyChaJobs.length})` },
          { id: 'Export', label: `Export CHA DSR (${exportOnlyChaJobs.length})` },
          { id: 'Columns', label: 'DSR Columns Config' },
        ];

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
              <div className="font-semibold text-sm">{headerTitle}</div>
              <div className="text-[11px] text-slate-500">
                Segment: {activeSegment} · View: {isUnifiedTab ? tab : viewMode} · {isUnifiedTab ? unifiedSorted.length : summary.total} record(s)
              </div>
            </div>
          </div>
        </div>
      )}

      <PageHeader
        title={headerTitle}
        description={headerDescription}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {(activeSegment === 'Import' || activeSegment === 'Export') && (
              <button
                type="button"
                onClick={handleBackToSegment}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                <IconChevronLeft className="w-3.5 h-3.5" />
                <span>{activeSegment === 'Import' ? 'Back to Import' : 'Back to Export'}</span>
              </button>
            )}
            {tab !== 'Columns' && (
              <>
                <button
                  type="button"
                  onClick={handleDownloadCsv}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                >
                  <IconDownload className="w-3.5 h-3.5" />
                  <span>
                    Download {isUnifiedTab ? `${activeSegment === 'All' ? '' : `${activeSegment} `}${tab === 'CustomerDSR' ? 'Customer' : 'Billing Party'}` : tab} DSR CSV
                  </span>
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
            )}
          </div>
        }
      />

      {/* Visible Segment Context Indicator */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs">
        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-semibold border ${
              activeSegment === 'Import'
                ? 'bg-blue-50 text-blue-800 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800'
                : activeSegment === 'Export'
                ? 'bg-indigo-50 text-indigo-800 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800'
                : 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
            }`}
          >
            <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>
              {activeSegment === 'Import'
                ? 'Active Segment: Import DSR (Import Only)'
                : activeSegment === 'Export'
                ? 'Active Segment: Export DSR (Export Only)'
                : 'Active Segment: All Operations (General DSR)'}
            </span>
          </span>
          <span className="text-slate-500 dark:text-slate-400">
            {activeSegment === 'Import'
              ? `Filtered strictly to Import records (${tab === 'Import' ? `${sortedJobs.length} shown of ${importOnlyChaJobs.length}` : `${unifiedSorted.length} shown of ${unifiedScopePool.length}`})`
              : activeSegment === 'Export'
              ? `Filtered strictly to Export records (${tab === 'Export' ? `${sortedJobs.length} shown of ${exportOnlyChaJobs.length}` : `${unifiedSorted.length} shown of ${unifiedScopePool.length}`})`
              : `Showing unified Import, Export & Freight Forwarding records (${unifiedJobs.length} unique jobs)`}
          </span>
        </div>
        {segmentContext !== 'All' && (
          <button
            type="button"
            onClick={resetToGeneralDsr}
            className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline no-print whitespace-nowrap"
          >
            View All Operations (General DSR)
          </button>
        )}
      </div>

      {/* Module Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="flex flex-wrap items-center gap-1.5">
          {availableTabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => switchTab(t.id)}
              className={`px-3.5 py-2 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                tab === t.id
                  ? activeSegment === 'Export'
                    ? 'bg-indigo-700 text-white border-indigo-700 dark:bg-indigo-600 dark:border-indigo-600'
                    : 'bg-[#0B1B3B] text-white border-[#0B1B3B] dark:bg-blue-700 dark:border-blue-700'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab !== 'Columns' && !isUnifiedTab && (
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

      {isUnifiedTab ? (
        <div className="space-y-5">
          {/* Shared Unified Filter Bar (No duplicate jobs between Customer DSR and Billing Party DSR) */}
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
              <div className="flex items-center gap-3 text-xs">
                <span className="text-slate-500">
                  Single source pool: <strong className="text-slate-800 dark:text-slate-200">{unifiedScopePool.length} {segmentContext !== 'All' ? `${segmentContext} ` : ''}unique jobs</strong> (no duplication)
                </span>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="font-medium text-blue-700 dark:text-blue-400 hover:underline"
                >
                  Reset Filters
                </button>
              </div>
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
                <label className="block text-[11px] font-medium text-slate-500 mb-1">Search DSR</label>
                <IconSearch className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 bottom-2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                  placeholder="Job No, Customer, Billing Party..."
                  className="w-full pl-8 pr-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">Source Register</label>
                <select
                  value={sourceScopeFilter}
                  onChange={(e) => { setSourceScopeFilter(e.target.value); setPage(1); }}
                  className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  <option value="All">
                    {segmentContext === 'Import'
                      ? `All Import Operations (${unifiedScopePool.length})`
                      : segmentContext === 'Export'
                      ? `All Export Operations (${unifiedScopePool.length})`
                      : `All Operations (${unifiedScopePool.length})`}
                  </option>
                  {segmentContext !== 'Export' && <option value="Import CHA">Import CHA</option>}
                  {segmentContext !== 'Import' && <option value="Export CHA">Export CHA</option>}
                  <option value="Freight Forwarding">Freight Forwarding</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">Customer</label>
                <select
                  value={customerFilter}
                  onChange={(e) => { setCustomerFilter(e.target.value); setPage(1); }}
                  className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  <option value="All">All Customers ({unifiedGroupStats.customers.length})</option>
                  {unifiedGroupStats.customers.map((c) => (
                    <option key={c.name} value={c.name}>{c.name} ({c.total})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">Billing Party</label>
                <select
                  value={billingPartyFilter}
                  onChange={(e) => { setBillingPartyFilter(e.target.value); setPage(1); }}
                  className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  <option value="All">All Billing Parties ({unifiedGroupStats.billingParties.length})</option>
                  {unifiedGroupStats.billingParties.map((b) => (
                    <option key={b.name} value={b.name}>{b.name} ({b.total})</option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          {/* Group Summary Table (Customer-wise OR Billing Party-wise) */}
          {tab === 'CustomerDSR' ? (
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Customer-wise DSR Summary ({unifiedGroupStats.customers.length} distinct Customers · Click any customer to drill down)
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Preserves exact customer entities separately (including TVS and FWD when present in source data).
                  </p>
                </div>
                {customerFilter !== 'All' && (
                  <button
                    type="button"
                    onClick={() => { setCustomerFilter('All'); setPage(1); }}
                    className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
                  >
                    Show All Customers
                  </button>
                )}
              </div>
              <div className="overflow-x-auto max-h-72">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 sticky top-0">
                    <tr>
                      <th className="px-3.5 py-2 font-semibold">Customer Name</th>
                      <th className="px-3 py-2 font-semibold text-right">Total Jobs</th>
                      <th className="px-3 py-2 font-semibold text-right">Import</th>
                      <th className="px-3 py-2 font-semibold text-right">Export</th>
                      <th className="px-3 py-2 font-semibold text-right">Live</th>
                      <th className="px-3 py-2 font-semibold text-right">Out of TAT</th>
                      <th className="px-3 py-2 font-semibold text-right">Unbilled</th>
                      <th className="px-3.5 py-2 font-semibold">Last Updated</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {unifiedGroupStats.customers.slice(0, 60).map((c) => (
                      <tr
                        key={c.name}
                        onClick={() => { setCustomerFilter(customerFilter === c.name ? 'All' : c.name); setPage(1); }}
                        className={`cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 ${customerFilter === c.name ? 'bg-blue-50/70 dark:bg-blue-950/30' : ''}`}
                      >
                        <td className="px-3.5 py-2 font-medium text-blue-700 dark:text-blue-400 max-w-[240px] truncate" title={c.name}>{c.name}</td>
                        <td className="px-3 py-2 text-right font-mono font-semibold">{c.total}</td>
                        <td className="px-3 py-2 text-right font-mono">{c.imp}</td>
                        <td className="px-3 py-2 text-right font-mono">{c.exp}</td>
                        <td className="px-3 py-2 text-right font-mono text-amber-700 dark:text-amber-400">{c.live}</td>
                        <td className="px-3 py-2 text-right font-mono text-rose-600">{c.outTat}</td>
                        <td className="px-3 py-2 text-right font-mono text-amber-700">{c.unbilled}</td>
                        <td className="px-3.5 py-2 font-mono">{c.lastUpdated ? formatDate(c.lastUpdated, dateFmt) : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ) : (
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Billing Party-wise DSR Summary ({unifiedGroupStats.billingParties.length} Billing Parties · Click any row to inspect linked jobs)
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Sourced from the exact same underlying job pool as Customer-wise DSR without job duplication.
                  </p>
                </div>
                {billingPartyFilter !== 'All' && (
                  <button
                    type="button"
                    onClick={() => { setBillingPartyFilter('All'); setPage(1); }}
                    className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
                  >
                    Show All Billing Parties
                  </button>
                )}
              </div>
              <div className="overflow-x-auto max-h-72">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 sticky top-0">
                    <tr>
                      <th className="px-3.5 py-2 font-semibold">Billing Party</th>
                      <th className="px-3 py-2 font-semibold text-right">Total Jobs</th>
                      <th className="px-3 py-2 font-semibold">Linked Customers</th>
                      <th className="px-3 py-2 font-semibold text-right">Live</th>
                      <th className="px-3 py-2 font-semibold text-right">Out of TAT</th>
                      <th className="px-3 py-2 font-semibold text-right">Unbilled</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {unifiedGroupStats.billingParties.slice(0, 60).map((b) => (
                      <tr
                        key={b.name}
                        onClick={() => { setBillingPartyFilter(billingPartyFilter === b.name ? 'All' : b.name); setPage(1); }}
                        className={`cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 ${billingPartyFilter === b.name ? 'bg-blue-50/70 dark:bg-blue-950/30' : ''}`}
                      >
                        <td className="px-3.5 py-2 font-medium text-blue-700 dark:text-blue-400 max-w-[220px] truncate" title={b.name}>{b.name}</td>
                        <td className="px-3 py-2 text-right font-mono font-semibold">{b.total}</td>
                        <td className="px-3 py-2 max-w-[300px] truncate text-slate-600 dark:text-slate-300" title={b.linkedCustomersList.join(', ')}>
                          <span className="font-mono font-semibold mr-1">({b.linkedCustomersCount})</span>
                          {b.linkedCustomersList.join(', ')}
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-amber-700 dark:text-amber-400">{b.live}</td>
                        <td className="px-3 py-2 text-right font-mono text-rose-600">{b.outTat}</td>
                        <td className="px-3 py-2 text-right font-mono text-amber-700">{b.unbilled}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* Detailed Job-Level Drill-Down Table */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {tab === 'CustomerDSR' ? 'Customer-wise DSR Job Drill-Down' : 'Billing Party-wise DSR Job Drill-Down'} ({unifiedSorted.length} jobs)
              </h3>
              <span className="text-xs text-slate-500">Click CHA row to inspect job timeline modal</span>
            </div>

            {unifiedScopePool.length === 0 ? (
              <EmptyState
                title={segmentContext !== 'All' ? `No ${segmentContext} DSR records found` : 'No DSR records available'}
                description={
                  segmentContext !== 'All'
                    ? `There are currently no ${segmentContext} records available in the DSR dataset.`
                    : 'Import CSV data or add operational jobs to populate the DSR.'
                }
                actionLabel={
                  segmentContext === 'Import'
                    ? 'Back to Import'
                    : segmentContext === 'Export'
                    ? 'Back to Export'
                    : undefined
                }
                onAction={segmentContext !== 'All' ? handleBackToSegment : undefined}
              />
            ) : unifiedPaginated.length === 0 ? (
              <EmptyState
                title="No jobs match current DSR filters"
                description={`Reset filters to view all matching ${segmentContext !== 'All' ? `${segmentContext} ` : ''}DSR records.`}
                actionLabel="Reset Filters"
                onAction={resetFilters}
              />
            ) : (
              <>
                <div className="overflow-x-auto">
                  {tab === 'CustomerDSR' ? (
                    <table className="w-full text-left border-collapse text-xs min-w-[1380px]">
                      <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800">
                        <tr>
                          <SortableTh label="Customer Name" sortKey="customerName" sortConfig={sortConfig} onSort={handleSort} />
                          <th className="px-3 py-2.5 font-semibold text-right">Cust Jobs</th>
                          <SortableTh label="Job Number" sortKey="jobNo" sortConfig={sortConfig} onSort={handleSort} />
                          <th className="px-3 py-2.5 font-semibold">Import / Export</th>
                          <th className="px-3 py-2.5 font-semibold">Mode</th>
                          <th className="px-3 py-2.5 font-semibold">Shipment Type</th>
                          <th className="px-3 py-2.5 font-semibold">Consignee / Shipper</th>
                          <th className="px-3 py-2.5 font-semibold">Vessel / Flight</th>
                          <th className="px-3 py-2.5 font-semibold">ETD</th>
                          <th className="px-3 py-2.5 font-semibold">ETA</th>
                          <th className="px-3 py-2.5 font-semibold">Current Status</th>
                          <th className="px-3 py-2.5 font-semibold">Arrival / Dep Status</th>
                          <th className="px-3 py-2.5 font-semibold">TAT Status</th>
                          <th className="px-3 py-2.5 font-semibold">Billing Status</th>
                          <th className="px-3 py-2.5 font-semibold">Last Updated</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {unifiedPaginated.map((u) => {
                          const cTotal = unifiedGroupStats.customers.find((c) => c.name === u.customerName)?.total || 1;
                          return (
                            <tr
                              key={u._uniqueKey}
                              onClick={() => u.rawRecord && setSelectedJobModal(u.rawRecord)}
                              className={u.rawRecord ? 'cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50' : ''}
                            >
                              <td className="px-3.5 py-2 font-medium max-w-[180px] truncate" title={u.customerName}>{u.customerName}</td>
                              <td className="px-3 py-2 text-right font-mono">{cTotal}</td>
                              <td className="px-3 py-2 font-mono font-semibold text-blue-700 dark:text-blue-400 whitespace-nowrap">{u.jobNo}</td>
                              <td className="px-3 py-2">{u.impExp}</td>
                              <td className="px-3 py-2">{u.mode || 'Not Specified'}</td>
                              <td className="px-3 py-2 max-w-[130px] truncate">{u.shipmentType}</td>
                              <td className="px-3 py-2 max-w-[150px] truncate" title={u.consigneeShipper}>{u.consigneeShipper}</td>
                              <td className="px-3 py-2 max-w-[140px] truncate">{u.vesselFlight || '—'}</td>
                              <td className="px-3 py-2 font-mono whitespace-nowrap">{u.etd ? formatDate(u.etd, dateFmt) : '—'}</td>
                              <td className="px-3 py-2 font-mono whitespace-nowrap">{u.eta ? formatDate(u.eta, dateFmt) : '—'}</td>
                              <td className="px-3 py-2 whitespace-nowrap"><StatusLabel status={u.currentStatus} /></td>
                              <td className="px-3 py-2 whitespace-nowrap">{u.arrivalDepartureStatus}</td>
                              <td className="px-3 py-2 whitespace-nowrap"><StatusLabel status={u.tatStatus} /></td>
                              <td className="px-3 py-2 whitespace-nowrap">{u.billingStatus}</td>
                              <td className="px-3 py-2 font-mono whitespace-nowrap">{u.lastUpdated ? formatDate(u.lastUpdated, dateFmt) : '—'}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  ) : (
                    <table className="w-full text-left border-collapse text-xs min-w-[1320px]">
                      <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800">
                        <tr>
                          <SortableTh label="Billing Party" sortKey="billingParty" sortConfig={sortConfig} onSort={handleSort} />
                          <th className="px-3 py-2.5 font-semibold text-right">BP Jobs</th>
                          <th className="px-3 py-2.5 font-semibold">Linked Customers</th>
                          <SortableTh label="Job Number" sortKey="jobNo" sortConfig={sortConfig} onSort={handleSort} />
                          <th className="px-3 py-2.5 font-semibold">Import / Export</th>
                          <th className="px-3 py-2.5 font-semibold">Mode</th>
                          <th className="px-3 py-2.5 font-semibold">Shipment Details</th>
                          <th className="px-3 py-2.5 font-semibold">ETD</th>
                          <th className="px-3 py-2.5 font-semibold">ETA</th>
                          <th className="px-3 py-2.5 font-semibold">Current Status</th>
                          <th className="px-3 py-2.5 font-semibold">TAT Status</th>
                          <th className="px-3 py-2.5 font-semibold">Billing Status</th>
                          <th className="px-3 py-2.5 font-semibold">Pending Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {unifiedPaginated.map((u) => {
                          const meta = unifiedGroupStats.billingParties.find((b) => b.name === u.billingParty);
                          return (
                            <tr
                              key={u._uniqueKey}
                              onClick={() => u.rawRecord && setSelectedJobModal(u.rawRecord)}
                              className={u.rawRecord ? 'cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50' : ''}
                            >
                              <td className="px-3.5 py-2 font-medium max-w-[180px] truncate" title={u.billingParty}>{u.billingParty}</td>
                              <td className="px-3 py-2 text-right font-mono">{meta?.total || 1}</td>
                              <td className="px-3 py-2 max-w-[170px] truncate" title={meta ? meta.linkedCustomersList.join(', ') : u.customerName}>
                                {meta ? meta.linkedCustomersList.join(', ') : u.customerName}
                              </td>
                              <td className="px-3 py-2 font-mono font-semibold text-blue-700 dark:text-blue-400 whitespace-nowrap">{u.jobNo}</td>
                              <td className="px-3 py-2">{u.impExp}</td>
                              <td className="px-3 py-2">{u.mode || 'Not Specified'}</td>
                              <td className="px-3 py-2 max-w-[160px] truncate" title={u.shipmentDetails}>{u.shipmentDetails}</td>
                              <td className="px-3 py-2 font-mono whitespace-nowrap">{u.etd ? formatDate(u.etd, dateFmt) : '—'}</td>
                              <td className="px-3 py-2 font-mono whitespace-nowrap">{u.eta ? formatDate(u.eta, dateFmt) : '—'}</td>
                              <td className="px-3 py-2 whitespace-nowrap"><StatusLabel status={u.currentStatus} /></td>
                              <td className="px-3 py-2 whitespace-nowrap"><StatusLabel status={u.tatStatus} /></td>
                              <td className="px-3 py-2 whitespace-nowrap">{u.billingStatus}</td>
                              <td className="px-3 py-2 max-w-[180px] truncate text-amber-700 dark:text-amber-400 font-medium">{u.pendingActions}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )}
                </div>
                <PaginationBar
                  page={unifiedSafePage}
                  totalPages={unifiedTotalPages}
                  totalItems={unifiedSorted.length}
                  pageSize={pageSize}
                  onPageChange={setPage}
                />
              </>
            )}
          </section>
        </div>
      ) : tab === 'Columns' ? (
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

            {sourceJobs.length === 0 ? (
              <EmptyState
                title={`No ${isImportTab ? 'Import' : 'Export'} DSR records found`}
                description={`There are currently no ${isImportTab ? 'Import' : 'Export'} jobs available in the system.`}
                actionLabel={isImportTab ? 'Back to Import' : 'Back to Export'}
                onAction={handleBackToSegment}
              />
            ) : paginatedJobs.length === 0 ? (
              <EmptyState
                title={`No ${tab} DSR records match the selected filters`}
                description={`Reset filters or switch date range to view all ${sourceJobs.length} ${tab} DSR records.`}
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
