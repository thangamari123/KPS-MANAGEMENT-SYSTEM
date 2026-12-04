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
import { IconDownload, IconSearch, IconPlus, IconEye, IconChevronLeft } from '../components/Icons.jsx';
import {
  FileSpreadsheet,
  Filter,
  SlidersHorizontal,
  RotateCcw,
  BriefcaseBusiness,
  Ship,
  Receipt,
  AlertTriangle,
  ShieldCheck,
  FileCheck,
  Users,
  Building2,
  X,
} from 'lucide-react';
import { HorizontalBarList, MonthlyJobTrendsChart, StatusDistributionDonut, KpiDonutChart } from '../components/Charts.jsx';
import KpiCard from '../components/KpiCard.jsx';
import DsrTrackingSection from '../components/DsrTrackingSection.jsx';
import SearchableSelect from '../components/SearchableSelect.jsx';
import {
  buildPeriodOptions,
  groupRecordsByMonth,
  groupRecordsByWeek,
  groupRecordsByDay,
  matchesPeriodFilter,
  resolvePeriodDateRange,
  normalizePartyKey,
  buildDistinctPartyOptions,
  partitionDistinctJobs,
} from '../utils/periodFilters.js';

const getExportRefDate = (j) => j?.jobRefDate || j?.jobDate || j?.docRecDate || j?.sbDate || '';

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
  egmStatus: '',
  serviceInvoiceNo: '',
  serviceInvoiceDate: '',
  invoiceAmount: '',
  docDispatchDate: '',
  buy: '',
  sell: '',
  manualStatus: '',
  remarks: '',
};

export default function ExportJobsPage({ initialTab = 'overview' }) {
  const {
    data,
    computedExportJobs,
    unifiedDsrJobs,
    navParams,
    clearNavParams,
    navHistory,
    goBack,
    getSavedPageFilters,
    savePageFilters,
    setSelectedJobModal,
    addJob,
    notify,
  } = useApp();

  const np = navParams && !navParams.restoreFilters ? navParams : null;
  const initialSaved = !navParams || navParams.restoreFilters ? getSavedPageFilters('export-jobs') : null;
  const [activeTab, setActiveTab] = useState(
    navParams?.tab === 'dsrTracking' ? 'dsrTracking' : initialSaved?.activeTab || initialTab
  );
  const [trendGranularity, setTrendGranularity] = useState(
    np?.trendGranularity || initialSaved?.trendGranularity || 'monthly'
  );
  const [showAllShippers, setShowAllShippers] = useState(false);
  const [showAllBillingParties, setShowAllBillingParties] = useState(false);

  const [search, setSearch] = useState(np?.search || initialSaved?.search || '');
  const [statusFilter, setStatusFilter] = useState(np?.jobStatus || initialSaved?.statusFilter || 'All');
  const [lifecycleFilter, setLifecycleFilter] = useState(np?.lifecycleStatus || initialSaved?.lifecycleFilter || 'All');
  const [tatFilter, setTatFilter] = useState(np?.tatStatus || np?.tatFilter || initialSaved?.tatFilter || 'All');
  const [effectiveTatCardFilter, setEffectiveTatCardFilter] = useState(
    np?.effectiveTat || initialSaved?.effectiveTatCardFilter || 'All'
  );
  const [modeFilter, setModeFilter] = useState(np?.modeFilter || initialSaved?.modeFilter || 'All');
  const [execFilter, setExecFilter] = useState(np?.execFilter || initialSaved?.execFilter || 'All');
  const [customerFilter, setCustomerFilter] = useState(np?.customerName || initialSaved?.customerFilter || 'All');
  const [billingPartyFilter, setBillingPartyFilter] = useState(
    np?.billingParty || initialSaved?.billingPartyFilter || 'All'
  );
  const [supplierFilter, setSupplierFilter] = useState(np?.supplierName || initialSaved?.supplierFilter || 'All');
  const [yearFilter, setYearFilter] = useState(np?.yearFilter || np?.year || initialSaved?.yearFilter || 'All');
  const [monthFilter, setMonthFilter] = useState(np?.monthFilter || np?.month || initialSaved?.monthFilter || 'All');
  const [weekFilter, setWeekFilter] = useState(np?.weekFilter || np?.week || initialSaved?.weekFilter || 'All');
  const [dayFilter, setDayFilter] = useState(np?.dayFilter || np?.day || initialSaved?.dayFilter || 'All');
  const [fromDate, setFromDate] = useState(np?.fromDate !== undefined ? np.fromDate : initialSaved?.fromDate || '');
  const [toDate, setToDate] = useState(np?.toDate !== undefined ? np.toDate : initialSaved?.toDate || '');
  const [sortConfig, setSortConfig] = useState(initialSaved?.sortConfig || { key: 'jobRefDate', direction: 'desc' });
  const [page, setPage] = useState(initialSaved?.page || 1);

  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_EXPORT_FORM);
  const [formError, setFormError] = useState('');
  const [dsrJumpTick, setDsrJumpTick] = useState(0);

  useEffect(() => {
    savePageFilters('export-jobs', {
      activeTab,
      trendGranularity,
      search,
      statusFilter,
      lifecycleFilter,
      tatFilter,
      effectiveTatCardFilter,
      modeFilter,
      execFilter,
      customerFilter,
      billingPartyFilter,
      supplierFilter,
      yearFilter,
      monthFilter,
      weekFilter,
      dayFilter,
      fromDate,
      toDate,
      sortConfig,
      page,
    });
  }, [
    savePageFilters,
    activeTab,
    trendGranularity,
    search,
    statusFilter,
    lifecycleFilter,
    tatFilter,
    effectiveTatCardFilter,
    modeFilter,
    execFilter,
    customerFilter,
    billingPartyFilter,
    supplierFilter,
    yearFilter,
    monthFilter,
    weekFilter,
    dayFilter,
    fromDate,
    toDate,
    sortConfig,
    page,
  ]);

  useEffect(() => {
    if (navParams) {
      if (!navParams.restoreFilters) {
        setSearch(navParams.search || '');
        setStatusFilter(navParams.jobStatus || 'All');
        setLifecycleFilter(navParams.lifecycleStatus || 'All');
        setTatFilter(navParams.tatStatus || navParams.tatFilter || 'All');
        setEffectiveTatCardFilter(navParams.effectiveTat || 'All');
        setModeFilter(navParams.modeFilter || 'All');
        setExecFilter(navParams.execFilter || 'All');
        setCustomerFilter(navParams.customerName || 'All');
        setBillingPartyFilter(navParams.billingParty || 'All');
        setSupplierFilter(navParams.supplierName || 'All');
        setYearFilter(navParams.yearFilter || navParams.year || 'All');
        setMonthFilter(navParams.monthFilter || navParams.month || 'All');
        setWeekFilter(navParams.weekFilter || navParams.week || 'All');
        setDayFilter(navParams.dayFilter || navParams.day || 'All');
        if (navParams.trendGranularity) setTrendGranularity(navParams.trendGranularity);
        setFromDate(navParams.fromDate !== undefined ? navParams.fromDate : '');
        setToDate(navParams.toDate !== undefined ? navParams.toDate : '');
        if (navParams.tab === 'dsrTracking' || navParams.tab === 'overview') {
          setActiveTab(navParams.tab);
        } else {
          setActiveTab('overview');
        }
        setPage(1);
      }
      clearNavParams();
    }
  }, [navParams, clearNavParams]);

  const resolvedDsrRange = useMemo(
    () =>
      resolvePeriodDateRange({
        year: yearFilter,
        month: monthFilter,
        week: weekFilter,
        day: dayFilter,
        fromDate,
        toDate,
      }),
    [yearFilter, monthFilter, weekFilter, dayFilter, fromDate, toDate]
  );

  const exportDsrCount = useMemo(
    () => (unifiedDsrJobs || []).filter((u) => String(u.impExp || '').trim() === 'Export').length,
    [unifiedDsrJobs]
  );

  const handleScrollToExportDsr = () => {
    setActiveTab('dsrTracking');
    setDsrJumpTick((n) => n + 1);
  };

  const dateFmt = data.settings.reports.dateFormat;
  const pageSize = Number(data.settings.reports.rowsPerPage) || 15;
  const compact = data.settings.theme.density === 'compact';
  const cellPad = compact ? 'px-3 py-2' : 'px-3.5 py-2.5';
  const tatConfig = data.settings?.tatConfig;

  const { distinctJobs: activeJobs, blankJobNoRecords, duplicateCount } = useMemo(
    () => partitionDistinctJobs(computedExportJobs),
    [computedExportJobs]
  );

  const periodOptions = useMemo(
    () => buildPeriodOptions(activeJobs, getExportRefDate),
    [activeJobs]
  );

  const availableMonthOptions = useMemo(() => {
    if (yearFilter === 'All') return periodOptions.months;
    const sub = activeJobs.filter((j) => matchesPeriodFilter(getExportRefDate(j), { year: yearFilter }));
    return buildPeriodOptions(sub, getExportRefDate).months;
  }, [activeJobs, periodOptions.months, yearFilter]);

  const availableWeekOptions = useMemo(() => {
    if (yearFilter === 'All' && monthFilter === 'All') return periodOptions.weeks;
    const sub = activeJobs.filter((j) => matchesPeriodFilter(getExportRefDate(j), { year: yearFilter, month: monthFilter }));
    return buildPeriodOptions(sub, getExportRefDate).weeks;
  }, [activeJobs, periodOptions.weeks, yearFilter, monthFilter]);

  const availableDayOptions = useMemo(() => {
    if (yearFilter === 'All' && monthFilter === 'All' && weekFilter === 'All') return periodOptions.days;
    const sub = activeJobs.filter((j) =>
      matchesPeriodFilter(getExportRefDate(j), { year: yearFilter, month: monthFilter, week: weekFilter })
    );
    return buildPeriodOptions(sub, getExportRefDate).days;
  }, [activeJobs, periodOptions.days, yearFilter, monthFilter, weekFilter]);

  useEffect(() => {
    if (monthFilter !== 'All' && !availableMonthOptions.some((m) => m.value === monthFilter)) {
      setMonthFilter('All');
    }
  }, [monthFilter, availableMonthOptions]);

  useEffect(() => {
    if (weekFilter !== 'All' && !availableWeekOptions.some((w) => w.value === weekFilter)) {
      setWeekFilter('All');
    }
  }, [weekFilter, availableWeekOptions]);

  useEffect(() => {
    if (dayFilter !== 'All' && !availableDayOptions.includes(dayFilter)) {
      setDayFilter('All');
    }
  }, [dayFilter, availableDayOptions]);

  const executives = useMemo(() => buildDistinctPartyOptions(activeJobs, (j) => j.userName), [activeJobs]);
  const customers = useMemo(() => buildDistinctPartyOptions(activeJobs, (j) => j.customerName), [activeJobs]);
  const billingParties = useMemo(
    () => buildDistinctPartyOptions(activeJobs, (j) => j.billingParty || j.customerName),
    [activeJobs]
  );
  const suppliers = useMemo(() => buildDistinctPartyOptions(activeJobs, (j) => j.supplierName), [activeJobs]);

  const getEffectiveTat = (j) =>
    j.primaryCategory === 'Out of TAT'
      ? 'Delayed'
      : j.primaryCategory === 'In TAT'
        ? 'Within TAT'
        : j.primaryCategory;

  const baseFiltered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeJobs.filter((j) => {
      const refDate = getExportRefDate(j);
      if (!matchesPeriodFilter(refDate, { year: yearFilter, month: monthFilter, week: weekFilter, day: dayFilter })) {
        return false;
      }
      if (q) {
        const hit =
          (j.jobNo && j.jobNo.toLowerCase().includes(q)) ||
          (j.customerName && j.customerName.toLowerCase().includes(q)) ||
          (j.billingParty && j.billingParty.toLowerCase().includes(q)) ||
          (j.supplierName && j.supplierName.toLowerCase().includes(q)) ||
          (j.sbNo && j.sbNo.toLowerCase().includes(q)) ||
          (j.egmNo && j.egmNo.toLowerCase().includes(q)) ||
          (j.egmStatus && j.egmStatus.toLowerCase().includes(q)) ||
          (j.hblNo && j.hblNo.toLowerCase().includes(q)) ||
          (j.mblNo && j.mblNo.toLowerCase().includes(q)) ||
          (j.serviceInvoiceNo && j.serviceInvoiceNo.toLowerCase().includes(q)) ||
          (j.userName && j.userName.toLowerCase().includes(q));
        if (!hit) return false;
      }
      if (execFilter !== 'All' && normalizePartyKey(j.userName) !== normalizePartyKey(execFilter)) return false;
      if (customerFilter !== 'All' && normalizePartyKey(j.customerName) !== normalizePartyKey(customerFilter)) return false;
      if (
        billingPartyFilter !== 'All' &&
        normalizePartyKey(j.billingParty || j.customerName) !== normalizePartyKey(billingPartyFilter)
      ) {
        return false;
      }
      if (supplierFilter !== 'All' && normalizePartyKey(j.supplierName) !== normalizePartyKey(supplierFilter)) {
        return false;
      }
      if (modeFilter !== 'All') {
        const m = String(j.mode || '').toLowerCase();
        if (modeFilter === 'Ocean' && m !== 'ocean' && m !== 'sea') return false;
        if (modeFilter === 'Air' && m !== 'air') return false;
        if (modeFilter === 'Unclassified' && (m === 'ocean' || m === 'sea' || m === 'air')) return false;
      }
      if ((fromDate || toDate) && !isDateInRange(refDate, fromDate, toDate)) {
        return false;
      }
      return true;
    });
  }, [
    activeJobs,
    yearFilter,
    monthFilter,
    weekFilter,
    dayFilter,
    search,
    execFilter,
    customerFilter,
    billingPartyFilter,
    supplierFilter,
    modeFilter,
    fromDate,
    toDate,
  ]);

  const filtered = useMemo(() => {
    return baseFiltered.filter((j) => {
      if (statusFilter === 'PendingOnly') {
        if (j.jobStatus === 'Completed') return false;
      } else if (statusFilter !== 'All' && j.jobStatus !== statusFilter) {
        return false;
      }
      if (lifecycleFilter === 'JobsBilledAll') {
        if (!j.isBilled) return false;
      } else if (lifecycleFilter === 'Completed') {
        if (j.primaryCategory !== 'Completed') return false;
      } else if (lifecycleFilter === 'Billed') {
        if (!j.isBilled || j.isDispatched) return false;
      } else if (lifecycleFilter === 'Live') {
        if (j.isBilled) return false;
      }
      if (tatFilter !== 'All' && j.exportTatStatus !== tatFilter) return false;
      if (effectiveTatCardFilter !== 'All' && getEffectiveTat(j) !== effectiveTatCardFilter) return false;
      return true;
    });
  }, [baseFiltered, statusFilter, lifecycleFilter, tatFilter, effectiveTatCardFilter]);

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
    setEffectiveTatCardFilter('All');
    setModeFilter('All');
    setExecFilter('All');
    setCustomerFilter('All');
    setBillingPartyFilter('All');
    setSupplierFilter('All');
    setYearFilter('All');
    setMonthFilter('All');
    setWeekFilter('All');
    setDayFilter('All');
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
      'LEO Date',
      'Doc Handed over To Accounts',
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
      'Lifecycle',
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
    const total = baseFiltered.length;
    const live = baseFiltered.filter((j) => !j.isBilled).length;
    const billedOnly = baseFiltered.filter((j) => j.isBilled && !j.isDispatched).length;
    const completed = baseFiltered.filter((j) => j.primaryCategory === 'Completed').length;
    const billedDispatchedIncomplete = baseFiltered.filter(
      (j) => j.isBilled && j.isDispatched && j.primaryCategory !== 'Completed'
    ).length;
    const jobsBilledTotal = baseFiltered.filter((j) => j.isBilled).length;
    const outOfTat = baseFiltered.filter((j) => j.primaryCategory === 'Out of TAT').length;
    const inTat = baseFiltered.filter((j) => j.primaryCategory === 'In TAT').length;
    const pendingTat = baseFiltered.filter((j) => j.primaryCategory === 'Pending / Check Dates').length;

    const oceanCount = baseFiltered.filter((j) => ['ocean', 'sea'].includes(String(j.mode || '').toLowerCase())).length;
    const airCount = baseFiltered.filter((j) => String(j.mode || '').toLowerCase() === 'air').length;
    const unclassifiedMode = Math.max(0, total - oceanCount - airCount);

    const within = filtered.filter((j) => j.exportTatStatus === 'Within TAT').length;
    const delayed = filtered.filter((j) => j.exportTatStatus === 'Delayed').length;
    const evaluatedSla = inTat + outOfTat;
    const slaCompliancePct = evaluatedSla > 0 ? Math.round((inTat / evaluatedSla) * 100) : 0;
    const invTotal = filtered.reduce((s, j) => s + (j.invoiceAmount || 0), 0);
    return {
      total,
      live,
      billedOnly,
      completed,
      billedDispatchedIncomplete,
      jobsBilledTotal,
      outOfTat,
      inTat,
      pendingTat,
      oceanCount,
      airCount,
      unclassifiedMode,
      within,
      delayed,
      slaCompliancePct,
      invTotal,
    };
  }, [baseFiltered, filtered]);

  const operationalMatrix = useMemo(() => {
    const shipperMap = new Map();
    const bpMap = new Map();
    const execMap = new Map();

    filtered.forEach((j) => {
      const custRaw = String(j.customerName || '').trim().replace(/\s+/g, ' ') || '(Blank)';
      const custKey = normalizePartyKey(custRaw) || '__BLANK__';
      const bpRaw = String(j.billingParty || custRaw).trim().replace(/\s+/g, ' ') || '(Blank)';
      const bpKey = normalizePartyKey(bpRaw) || '__BLANK__';
      const execRaw = String(j.userName || '').trim().replace(/\s+/g, ' ') || '(Unassigned)';
      const execKey = normalizePartyKey(execRaw) || '__UNASSIGNED__';

      const isDone = j.primaryCategory === 'Completed';
      const isLive = !j.isBilled;
      const isInTat = j.primaryCategory === 'In TAT';
      const isOutTat = j.primaryCategory === 'Out of TAT';
      const isPending = j.primaryCategory === 'Pending / Check Dates';

      if (!shipperMap.has(custKey)) {
        shipperMap.set(custKey, {
          key: custKey,
          name: custRaw,
          total: 0,
          live: 0,
          billed: 0,
          completed: 0,
          inTat: 0,
          outTat: 0,
          invoiced: 0,
        });
      }
      const c = shipperMap.get(custKey);
      c.total += 1;
      if (isLive) c.live += 1;
      else c.billed += 1;
      if (isDone) c.completed += 1;
      if (isInTat) c.inTat += 1;
      if (isOutTat) c.outTat += 1;
      c.invoiced += j.invoiceAmount || 0;

      const bpPairKey = `${custKey}|||${bpKey}`;
      if (!bpMap.has(bpPairKey)) {
        bpMap.set(bpPairKey, {
          custKey,
          bpKey,
          shipper: custRaw,
          billingParty: bpRaw,
          total: 0,
          completed: 0,
          pending: 0,
          invoiced: 0,
        });
      }
      const b = bpMap.get(bpPairKey);
      b.total += 1;
      if (isDone) b.completed += 1;
      else b.pending += 1;
      b.invoiced += j.invoiceAmount || 0;

      if (!execMap.has(execKey)) {
        execMap.set(execKey, {
          key: execKey,
          name: execRaw,
          total: 0,
          live: 0,
          billed: 0,
          inTat: 0,
          outTat: 0,
          pending: 0,
          completed: 0,
          invoiced: 0,
        });
      }
      const ex = execMap.get(execKey);
      ex.total += 1;
      if (isLive) ex.live += 1;
      else ex.billed += 1;
      if (isInTat) ex.inTat += 1;
      if (isOutTat) ex.outTat += 1;
      if (isPending) ex.pending += 1;
      if (isDone) ex.completed += 1;
      ex.invoiced += j.invoiceAmount || 0;
    });

    return {
      shipperRows: Array.from(shipperMap.values()).sort((a, b) => b.total - a.total),
      bpRows: Array.from(bpMap.values()).sort((a, b) => b.total - a.total),
      executiveRows: Array.from(execMap.values()).sort((a, b) => b.total - a.total),
    };
  }, [filtered]);

  const outOfTatJobs = useMemo(
    () => baseFiltered.filter((j) => j.primaryCategory === 'Out of TAT').slice(0, 8),
    [baseFiltered]
  );

  const monthlySparkValues = useMemo(
    () => groupRecordsByMonth(baseFiltered, getExportRefDate).map((g) => g.items.length),
    [baseFiltered]
  );

  const trendData = useMemo(() => {
    const groups =
      trendGranularity === 'weekly'
        ? groupRecordsByWeek(baseFiltered, getExportRefDate)
        : trendGranularity === 'daily'
          ? groupRecordsByDay(baseFiltered, getExportRefDate)
          : groupRecordsByMonth(baseFiltered, getExportRefDate);
    return groups.map((g) => ({
      key: g.key,
      label: g.label,
      imports: 0,
      exports: g.items.length,
      total: g.items.length,
    }));
  }, [baseFiltered, trendGranularity]);

  const statusDonutData = useMemo(() => {
    const map = new Map();
    baseFiltered.forEach((j) => {
      const k = j.jobStatus || 'In Progress';
      map.set(k, (map.get(k) || 0) + 1);
    });
    return ['Completed', 'In Progress', 'Customs Pending', 'Delayed']
      .map((s) => ({ status: s, count: map.get(s) || 0 }))
      .filter((x) => x.count > 0);
  }, [baseFiltered]);

  const activeFilterChips = useMemo(() => {
    const chips = [];
    if (yearFilter !== 'All') chips.push({ key: 'year', label: `Year: ${yearFilter}`, onClear: () => { setYearFilter('All'); setPage(1); } });
    if (monthFilter !== 'All') {
      const lbl = periodOptions.months.find((m) => m.value === monthFilter)?.label || monthFilter;
      chips.push({ key: 'month', label: `Month: ${lbl}`, onClear: () => { setMonthFilter('All'); setPage(1); } });
    }
    if (weekFilter !== 'All') {
      const lbl = periodOptions.weeks.find((w) => w.value === weekFilter)?.label || weekFilter;
      chips.push({ key: 'week', label: `Week: ${lbl}`, onClear: () => { setWeekFilter('All'); setPage(1); } });
    }
    if (dayFilter !== 'All') chips.push({ key: 'day', label: `Day: ${formatDate(dayFilter, dateFmt)}`, onClear: () => { setDayFilter('All'); setPage(1); } });
    if (fromDate || toDate) {
      chips.push({
        key: 'range',
        label: `Range: ${fromDate ? formatDate(fromDate, dateFmt) : '...'} → ${toDate ? formatDate(toDate, dateFmt) : '...'}`,
        onClear: () => { setFromDate(''); setToDate(''); setPage(1); },
      });
    }
    if (customerFilter !== 'All') {
      const lbl = customers.find((c) => c.value === normalizePartyKey(customerFilter))?.label || customerFilter;
      chips.push({ key: 'customer', label: `Shipper: ${lbl}`, onClear: () => { setCustomerFilter('All'); setPage(1); } });
    }
    if (billingPartyFilter !== 'All') {
      const lbl = billingParties.find((b) => b.value === normalizePartyKey(billingPartyFilter))?.label || billingPartyFilter;
      chips.push({ key: 'bp', label: `Billing Party: ${lbl}`, onClear: () => { setBillingPartyFilter('All'); setPage(1); } });
    }
    if (supplierFilter !== 'All') {
      const lbl = suppliers.find((s) => s.value === normalizePartyKey(supplierFilter))?.label || supplierFilter;
      chips.push({ key: 'supplier', label: `Supplier: ${lbl}`, onClear: () => { setSupplierFilter('All'); setPage(1); } });
    }
    if (execFilter !== 'All') {
      const lbl = executives.find((e) => e.value === normalizePartyKey(execFilter))?.label || execFilter;
      chips.push({ key: 'exec', label: `Executive: ${lbl}`, onClear: () => { setExecFilter('All'); setPage(1); } });
    }
    if (lifecycleFilter !== 'All') chips.push({ key: 'life', label: `Stage: ${lifecycleFilter}`, onClear: () => { setLifecycleFilter('All'); setPage(1); } });
    if (effectiveTatCardFilter !== 'All') chips.push({ key: 'effTat', label: `TAT: ${effectiveTatCardFilter}`, onClear: () => { setEffectiveTatCardFilter('All'); setPage(1); } });
    if (modeFilter !== 'All') chips.push({ key: 'mode', label: `Mode: ${modeFilter}`, onClear: () => { setModeFilter('All'); setPage(1); } });
    if (tatFilter !== 'All') chips.push({ key: 'tat', label: `Export TAT: ${tatFilter}`, onClear: () => { setTatFilter('All'); setPage(1); } });
    if (statusFilter !== 'All') chips.push({ key: 'status', label: `Status: ${statusFilter === 'PendingOnly' ? 'Pending Completion' : statusFilter}`, onClear: () => { setStatusFilter('All'); setPage(1); } });
    if (search.trim() !== '') chips.push({ key: 'search', label: `Search: "${search.trim()}"`, onClear: () => { setSearch(''); setPage(1); } });
    return chips;
  }, [
    yearFilter, monthFilter, weekFilter, dayFilter, fromDate, toDate,
    customerFilter, billingPartyFilter, supplierFilter, execFilter,
    lifecycleFilter, effectiveTatCardFilter, modeFilter, tatFilter, statusFilter, search,
    periodOptions.months, periodOptions.weeks, customers, billingParties, suppliers, executives, dateFmt,
  ]);

  const hasActiveFilter = activeFilterChips.length > 0;

  const filteredIdSet = useMemo(() => new Set(filtered.map((j) => j.id).filter(Boolean)), [filtered]);
  const filteredJobNoSet = useMemo(() => new Set(filtered.map((j) => normalizePartyKey(j.jobNo)).filter(Boolean)), [filtered]);
  const dsrExternalCriteria = useMemo(
    () => ({
      period: { year: yearFilter, month: monthFilter, week: weekFilter, day: dayFilter },
      fromDate,
      toDate,
      customer: customerFilter,
      billingParty: billingPartyFilter,
      supplier: supplierFilter,
      executive: execFilter,
      mode: modeFilter,
      tat:
        effectiveTatCardFilter === 'Delayed' || tatFilter === 'Delayed'
          ? 'OUT_OF_TAT'
          : effectiveTatCardFilter === 'Within TAT' || tatFilter === 'Within TAT'
            ? 'IN_TAT'
            : tatFilter === 'Pending'
              ? 'PENDING'
              : 'All',
      status: statusFilter === 'PendingOnly' ? 'Pending' : statusFilter,
      search,
    }),
    [
      yearFilter, monthFilter, weekFilter, dayFilter, fromDate, toDate,
      customerFilter, billingPartyFilter, supplierFilter, execFilter,
      modeFilter, effectiveTatCardFilter, tatFilter, statusFilter, search,
    ]
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Export Operations & KPI Dashboard"
        description={`Track Live exports, Jobs Billed, Out-of-TAT SLA exceptions, and dispatch completion across ${activeJobs.length} distinct Export jobs (Target Export TAT ≤ ${tatConfig?.exportTargetDays || 5}d).`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {navHistory.length > 0 && (
              <button
                type="button"
                onClick={goBack}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                <IconChevronLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleScrollToExportDsr}
              title="Open Export DSR Tracking in separate tab"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 active:from-blue-800 active:to-indigo-800 rounded-lg shadow-sm transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-1 dark:focus-visible:ring-offset-slate-900 whitespace-nowrap"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Export DSR Tracking</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 hover:border-slate-300 dark:hover:bg-slate-800 shadow-2xs transition-all whitespace-nowrap"
            >
              <IconDownload className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setForm({ ...EMPTY_EXPORT_FORM, userName: executives[0]?.label || '' });
                setFormError('');
                setAddOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0B1B3B] hover:bg-[#142b5c] dark:bg-blue-600 dark:hover:bg-blue-700 rounded-lg shadow-sm transition-all whitespace-nowrap"
            >
              <IconPlus className="w-3.5 h-3.5" />
              <span>Add Export Job</span>
            </button>
          </div>
        }
      />

      {/* 2. COMPLETE EXPORT FILTERS PANEL — FIRST POSITION RIGHT BELOW PAGE HEADER IN OVERVIEW TAB */}
      {activeTab === 'overview' && (
        <section
          id="export-filter-panel"
          aria-label="Export Dashboard Filters"
          className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl shadow-sm"
        >
          {/* Premium Gradient Header Bar */}
          <div className="rounded-t-2xl px-4 sm:px-5 py-3.5 border-b border-slate-200/80 dark:border-slate-800 bg-gradient-to-r from-slate-50 via-blue-50/45 to-indigo-50/35 dark:from-slate-950 dark:via-blue-950/20 dark:to-slate-900 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center justify-center w-8 h-8 rounded-xl bg-[#0B1B3B] text-white dark:bg-blue-600 shadow-xs">
                <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-sm font-bold tracking-tight text-[#0B1B3B] dark:text-slate-100">Export Filters</h2>
                  {hasActiveFilter ? (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-600 text-white shadow-2xs">
                      {activeFilterChips.length} active
                    </span>
                  ) : (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-white/90 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200/90 dark:border-slate-700">
                      All Export Records
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Reference Date: Job Date → Doc Rec Date → SB Date · Updates KPIs, charts, DSR &amp; breakdowns live
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-mono tabular-nums text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-1.5 rounded-lg shadow-2xs">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-600" aria-hidden="true" />
                <span>
                  Showing <strong>{filtered.length}</strong> of {activeJobs.length} unique jobs
                </span>
              </span>
              {hasActiveFilter && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white shadow-xs transition-all whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Clear All Filters</span>
                </button>
              )}
            </div>
          </div>

          <div className="p-4 sm:p-5 space-y-3.5">
            {/* Row 1 — Period Filters Band */}
            <div className="rounded-xl bg-slate-50/80 dark:bg-slate-950/50 border border-slate-200/75 dark:border-slate-800/80 p-3">
              <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                Period &amp; Date Filters
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
                <div>
                  <label htmlFor="export-filter-year" className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Year Wise
                  </label>
                  <select
                    id="export-filter-year"
                    value={yearFilter}
                    onChange={(e) => {
                      setYearFilter(e.target.value);
                      setPage(1);
                    }}
                    className={`w-full h-9 px-2.5 text-xs rounded-lg border shadow-2xs transition-all focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                      yearFilter !== 'All'
                        ? 'border-blue-500 bg-blue-50/80 dark:bg-blue-950/40 text-blue-950 dark:text-blue-100 font-medium'
                        : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 hover:border-blue-400'
                    }`}
                  >
                    <option value="All">All Years ({periodOptions.years.length})</option>
                    {periodOptions.years.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="export-filter-month" className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Month Wise
                  </label>
                  <select
                    id="export-filter-month"
                    value={monthFilter}
                    onChange={(e) => {
                      setMonthFilter(e.target.value);
                      setPage(1);
                    }}
                    className={`w-full h-9 px-2.5 text-xs rounded-lg border shadow-2xs transition-all focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                      monthFilter !== 'All'
                        ? 'border-blue-500 bg-blue-50/80 dark:bg-blue-950/40 text-blue-950 dark:text-blue-100 font-medium'
                        : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 hover:border-blue-400'
                    }`}
                  >
                    <option value="All">All Months ({availableMonthOptions.length})</option>
                    {availableMonthOptions.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="export-filter-week" className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Week Wise
                  </label>
                  <select
                    id="export-filter-week"
                    value={weekFilter}
                    onChange={(e) => {
                      setWeekFilter(e.target.value);
                      setPage(1);
                    }}
                    className={`w-full h-9 px-2.5 text-xs rounded-lg border shadow-2xs transition-all focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                      weekFilter !== 'All'
                        ? 'border-blue-500 bg-blue-50/80 dark:bg-blue-950/40 text-blue-950 dark:text-blue-100 font-medium'
                        : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 hover:border-blue-400'
                    }`}
                  >
                    <option value="All">All Weeks ({availableWeekOptions.length})</option>
                    {availableWeekOptions.map((w) => (
                      <option key={w.value} value={w.value}>
                        {w.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="export-filter-day" className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Day Wise
                  </label>
                  <select
                    id="export-filter-day"
                    value={dayFilter}
                    onChange={(e) => {
                      setDayFilter(e.target.value);
                      setPage(1);
                    }}
                    className={`w-full h-9 px-2.5 text-xs rounded-lg border shadow-2xs transition-all focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                      dayFilter !== 'All'
                        ? 'border-blue-500 bg-blue-50/80 dark:bg-blue-950/40 text-blue-950 dark:text-blue-100 font-medium'
                        : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 hover:border-blue-400'
                    }`}
                  >
                    <option value="All">All Days ({availableDayOptions.length})</option>
                    {availableDayOptions.map((d) => (
                      <option key={d} value={d}>
                        {formatDate(d, dateFmt)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2 lg:col-span-2">
                  <span className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">Custom Date Range</span>
                  <div className="grid grid-cols-2 gap-1.5">
                    <input
                      id="export-filter-from"
                      type="date"
                      aria-label="From Date"
                      value={fromDate}
                      onChange={(e) => {
                        setFromDate(e.target.value);
                        setPage(1);
                      }}
                      className={`w-full h-9 px-2 rounded-lg border font-mono text-xs shadow-2xs focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                        fromDate
                          ? 'border-blue-500 bg-blue-50/80 dark:bg-blue-950/40 text-blue-950 dark:text-blue-100'
                          : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200'
                      }`}
                    />
                    <input
                      id="export-filter-to"
                      type="date"
                      aria-label="To Date"
                      value={toDate}
                      onChange={(e) => {
                        setToDate(e.target.value);
                        setPage(1);
                      }}
                      className={`w-full h-9 px-2 rounded-lg border font-mono text-xs shadow-2xs focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                        toDate
                          ? 'border-blue-500 bg-blue-50/80 dark:bg-blue-950/40 text-blue-950 dark:text-blue-100'
                          : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200'
                      }`}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Row 2 — Shipper, Billing Party, Supplier (if available), Executive */}
            <div className={`grid grid-cols-1 sm:grid-cols-2 ${suppliers.length > 0 ? 'lg:grid-cols-4' : 'lg:grid-cols-3'} gap-3`}>
              <div>
                <label htmlFor="export-filter-shipper" className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Shipper
                </label>
                <SearchableSelect
                  id="export-filter-shipper"
                  label="Shipper"
                  value={customerFilter}
                  onChange={(v) => {
                    setCustomerFilter(v);
                    setPage(1);
                  }}
                  options={customers}
                  allLabel={`All Shippers (${customers.length})`}
                  placeholder="Search shipper..."
                  emptyText="No matching shippers"
                />
              </div>

              <div>
                <label htmlFor="export-filter-billing-party" className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Billing Party
                </label>
                <SearchableSelect
                  id="export-filter-billing-party"
                  label="Billing Party"
                  value={billingPartyFilter}
                  onChange={(v) => {
                    setBillingPartyFilter(v);
                    setPage(1);
                  }}
                  options={billingParties}
                  allLabel={`All Billing Parties (${billingParties.length})`}
                  placeholder="Search billing party..."
                  emptyText="No matching billing parties"
                />
              </div>

              {suppliers.length > 0 && (
                <div>
                  <label htmlFor="export-filter-supplier" className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Supplier
                  </label>
                  <SearchableSelect
                    id="export-filter-supplier"
                    label="Supplier"
                    value={supplierFilter}
                    onChange={(v) => {
                      setSupplierFilter(v);
                      setPage(1);
                    }}
                    options={suppliers}
                    allLabel={`All Suppliers (${suppliers.length})`}
                    placeholder="Search supplier..."
                    emptyText="No matching suppliers"
                  />
                </div>
              )}

              <div>
                <label htmlFor="export-filter-executive" className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Executive
                </label>
                <select
                  id="export-filter-executive"
                  value={execFilter}
                  onChange={(e) => {
                    setExecFilter(e.target.value);
                    setPage(1);
                  }}
                  className={`w-full h-9 px-2.5 text-xs rounded-lg border shadow-2xs transition-all focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                    execFilter !== 'All'
                      ? 'border-blue-500 bg-blue-50/80 dark:bg-blue-950/40 text-blue-950 dark:text-blue-100 font-medium'
                      : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 hover:border-blue-400'
                  }`}
                >
                  <option value="All">All Executives ({executives.length})</option>
                  {executives.map((ex) => (
                    <option key={ex.value} value={ex.value}>
                      {ex.label} ({ex.count})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Row 3 — Operational Filters */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label htmlFor="export-filter-lifecycle" className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Lifecycle Stage
                </label>
                <select
                  id="export-filter-lifecycle"
                  value={lifecycleFilter}
                  onChange={(e) => {
                    setLifecycleFilter(e.target.value);
                    setPage(1);
                  }}
                  className={`w-full h-9 px-2.5 text-xs rounded-lg border shadow-2xs transition-all focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                    lifecycleFilter !== 'All'
                      ? 'border-blue-500 bg-blue-50/80 dark:bg-blue-950/40 text-blue-950 dark:text-blue-100 font-medium'
                      : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 hover:border-blue-400'
                  }`}
                >
                  <option value="All">All Stages</option>
                  <option value="JobsBilledAll">Jobs Billed (Billed + Completed)</option>
                  {LIFECYCLE_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="export-filter-mode" className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Shipment Mode
                </label>
                <select
                  id="export-filter-mode"
                  value={modeFilter}
                  onChange={(e) => {
                    setModeFilter(e.target.value);
                    setPage(1);
                  }}
                  className={`w-full h-9 px-2.5 text-xs rounded-lg border shadow-2xs transition-all focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                    modeFilter !== 'All'
                      ? 'border-blue-500 bg-blue-50/80 dark:bg-blue-950/40 text-blue-950 dark:text-blue-100 font-medium'
                      : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 hover:border-blue-400'
                  }`}
                >
                  <option value="All">All Modes</option>
                  <option value="Ocean">Ocean</option>
                  <option value="Air">Air</option>
                  <option value="Unclassified">Unclassified in CSV</option>
                </select>
              </div>

              <div>
                <label htmlFor="export-filter-tat" className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Export TAT Status
                </label>
                <select
                  id="export-filter-tat"
                  value={tatFilter}
                  onChange={(e) => {
                    setTatFilter(e.target.value);
                    setPage(1);
                  }}
                  className={`w-full h-9 px-2.5 text-xs rounded-lg border shadow-2xs transition-all focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                    tatFilter !== 'All'
                      ? 'border-blue-500 bg-blue-50/80 dark:bg-blue-950/40 text-blue-950 dark:text-blue-100 font-medium'
                      : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 hover:border-blue-400'
                  }`}
                >
                  <option value="All">All TAT Statuses</option>
                  {TAT_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="export-filter-status" className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Job Status
                </label>
                <select
                  id="export-filter-status"
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setPage(1);
                  }}
                  className={`w-full h-9 px-2.5 text-xs rounded-lg border shadow-2xs transition-all focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                    statusFilter !== 'All'
                      ? 'border-blue-500 bg-blue-50/80 dark:bg-blue-950/40 text-blue-950 dark:text-blue-100 font-medium'
                      : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 hover:border-blue-400'
                  }`}
                >
                  <option value="All">All Statuses</option>
                  <option value="PendingOnly">Pending Completion</option>
                  {JOB_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Row 4 — Global Search & Removable Filter Chips */}
            <div className="space-y-2.5 pt-1 border-t border-slate-100 dark:border-slate-800/80">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <div className="relative flex-1 min-w-0">
                  <label htmlFor="export-filter-search" className="sr-only">
                    Search Export Jobs
                  </label>
                  <IconSearch className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="export-filter-search"
                    type="text"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Search Job No, Shipper, Billing Party, SB No, EGM, HBL/MBL, Invoice..."
                    className="w-full h-10 pl-9 pr-9 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-2xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  {search && (
                    <button
                      type="button"
                      aria-label="Clear search"
                      onClick={() => {
                        setSearch('');
                        setPage(1);
                      }}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs shrink-0">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200/80 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800 font-mono tabular-nums">
                    <span>Within TAT:</span>
                    <strong>{summary.within}</strong>
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-rose-50 text-rose-800 border border-rose-200/80 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800 font-mono tabular-nums">
                    <span>Delayed:</span>
                    <strong>{summary.delayed}</strong>
                  </span>
                </div>
              </div>

              {activeFilterChips.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5" aria-label="Active Export Filter Chips">
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400 mr-1">
                    <Filter className="w-3 h-3" aria-hidden="true" />
                    Active:
                  </span>
                  {activeFilterChips.map((chip) => (
                    <button
                      key={chip.key}
                      type="button"
                      onClick={chip.onClear}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-800 border border-blue-200/90 hover:bg-blue-100 dark:bg-blue-950/60 dark:text-blue-200 dark:border-blue-800 shadow-2xs transition-colors"
                    >
                      <span>{chip.label}</span>
                      <X className="w-3 h-3 text-blue-600 dark:text-blue-300" aria-hidden="true" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Separate Section Tabs: Export Operations & Register vs Export DSR Tracking */}
      <nav aria-label="Export Section Tabs" className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-slate-100/90 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-all whitespace-nowrap ${
              activeTab === 'overview'
                ? 'bg-[#0B1B3B] text-white dark:bg-blue-600 shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/70 dark:hover:bg-slate-900'
            }`}
          >
            <span>Export Operations &amp; Register ({activeJobs.length})</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('dsrTracking');
              setDsrJumpTick((n) => n + 1);
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-all whitespace-nowrap ${
              activeTab === 'dsrTracking'
                ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-blue-700 dark:hover:text-blue-300 hover:bg-white/70 dark:hover:bg-slate-900'
            }`}
          >
            <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Export DSR Tracking ({exportDsrCount})</span>
          </button>
        </div>
      </nav>

      {activeTab === 'dsrTracking' ? (
        <DsrTrackingSection
          segment="Export"
          id="export-dsr-tracking"
          initialCustomer={customerFilter}
          initialBillingParty={billingPartyFilter}
          initialFromDate={resolvedDsrRange.fromDate}
          initialToDate={resolvedDsrRange.toDate}
          forceExpanded={dsrJumpTick}
          externalFilterActive={hasActiveFilter}
          externalAllowedIds={filteredIdSet}
          externalAllowedJobNos={filteredJobNoSet}
          externalFilterCriteria={dsrExternalCriteria}
          externalFilterBadge={hasActiveFilter ? `Synced with Export Filters · ${filtered.length} matching` : ''}
        />
      ) : (
        <>
          {/* 3. EXPORT KPI SUMMARY CARDS — MATCHING IMPORT PREMIUM DESIGN */}
          <section
            id="export-kpis"
            className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3.5 items-stretch"
            aria-label="Export KPIs"
          >
            <KpiCard
              title="Total No. of Jobs"
              value={summary.total}
              subtitle="Total matching Export jobs"
              icon={BriefcaseBusiness}
              theme="navy"
              badgeText="100% Scope"
              pct={summary.total > 0 ? 100 : 0}
              sparkValues={monthlySparkValues}
              active={lifecycleFilter === 'All' && effectiveTatCardFilter === 'All'}
              onClick={() => {
                setLifecycleFilter('All');
                setEffectiveTatCardFilter('All');
                setPage(1);
              }}
            />

            <KpiCard
              title="Live Jobs"
              value={summary.live}
              subtitle="Not yet service-invoiced"
              icon={Ship}
              theme="orange"
              pct={summary.total > 0 ? Math.round((summary.live / summary.total) * 100) : 0}
              active={lifecycleFilter === 'Live'}
              onClick={() => {
                setLifecycleFilter(lifecycleFilter === 'Live' ? 'All' : 'Live');
                setEffectiveTatCardFilter('All');
                setPage(1);
              }}
            />

            <KpiCard
              title="Jobs Billed (Total)"
              value={summary.jobsBilledTotal}
              subtitle={`${summary.billedOnly} disp pending · ${summary.completed} completed`}
              icon={Receipt}
              theme="teal"
              showRadial
              pct={summary.total > 0 ? Math.round((summary.jobsBilledTotal / summary.total) * 100) : 0}
              active={lifecycleFilter === 'JobsBilledAll'}
              onClick={() => {
                setLifecycleFilter(lifecycleFilter === 'JobsBilledAll' ? 'All' : 'JobsBilledAll');
                setEffectiveTatCardFilter('All');
                setPage(1);
              }}
            />

            <KpiCard
              title="Out of TAT"
              value={summary.outOfTat}
              subtitle="Active jobs exceeding SLA"
              icon={AlertTriangle}
              theme="red"
              pct={summary.total > 0 ? Math.round((summary.outOfTat / summary.total) * 100) : 0}
              active={effectiveTatCardFilter === 'Delayed'}
              onClick={() => {
                setEffectiveTatCardFilter(effectiveTatCardFilter === 'Delayed' ? 'All' : 'Delayed');
                setLifecycleFilter('All');
                setPage(1);
              }}
            />

            <KpiCard
              title="In TAT"
              value={summary.inTat}
              subtitle="Active jobs within SLA"
              icon={ShieldCheck}
              theme="green"
              pct={summary.total > 0 ? Math.round((summary.inTat / summary.total) * 100) : 0}
              active={effectiveTatCardFilter === 'Within TAT'}
              onClick={() => {
                setEffectiveTatCardFilter(effectiveTatCardFilter === 'Within TAT' ? 'All' : 'Within TAT');
                setLifecycleFilter('All');
                setPage(1);
              }}
            />

            <KpiCard
              title="Completed (Billing & Dispatch Done)"
              value={summary.completed}
              subtitle="Ops, billing & dispatch done"
              icon={FileCheck}
              theme="purple"
              showRadial
              pct={summary.total > 0 ? Math.round((summary.completed / summary.total) * 100) : 0}
              footerNote={`${formatINR(summary.invTotal)} invoiced`}
              active={lifecycleFilter === 'Completed'}
              onClick={() => {
                setLifecycleFilter(lifecycleFilter === 'Completed' ? 'All' : 'Completed');
                setEffectiveTatCardFilter('All');
                setPage(1);
              }}
            />
          </section>

          {/* Export Primary & Billing Lifecycle Reconciliation Strip */}
          <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60 px-3.5 py-2 text-[11px] text-slate-600 dark:text-slate-400 flex flex-wrap items-center justify-between gap-2">
            <div className="space-y-0.5">
              <div>
                <span className="font-semibold text-slate-800 dark:text-slate-200">Export Primary KPI Reconciliation:</span>{' '}
                <strong>Total ({summary.total})</strong> = <strong className="text-[#7C3AED] dark:text-violet-400">Completed ({summary.completed})</strong> +{' '}
                <strong className="text-[#DC2626] dark:text-rose-400">Out of TAT ({summary.outOfTat})</strong> +{' '}
                <strong className="text-[#16A34A] dark:text-emerald-400">In TAT ({summary.inTat})</strong> +{' '}
                <button
                  type="button"
                  onClick={() => {
                    setEffectiveTatCardFilter(effectiveTatCardFilter === 'Pending / Check Dates' ? 'All' : 'Pending / Check Dates');
                    setLifecycleFilter('All');
                    setPage(1);
                  }}
                  className={`font-semibold underline-offset-2 hover:underline ${
                    effectiveTatCardFilter === 'Pending / Check Dates' ? 'text-blue-700 dark:text-blue-400 underline' : 'text-amber-700 dark:text-amber-400'
                  }`}
                >
                  Pending / Check Dates ({summary.pendingTat})
                </button>
              </div>
              <div>
                <span className="font-semibold text-slate-800 dark:text-slate-200">Export Billing Lifecycle:</span>{' '}
                <strong>Total ({summary.total}) = Live ({summary.live}) + Jobs Billed ({summary.jobsBilledTotal})</strong>{' '}
                (<strong>{summary.billedOnly} Billed / Dispatch Pending</strong> + <strong>{summary.completed} Completed</strong>
                {summary.billedDispatchedIncomplete > 0 ? ` + ${summary.billedDispatchedIncomplete} Billed Missing Ops Milestone` : ''}).
              </div>
            </div>
            {(blankJobNoRecords.length > 0 || duplicateCount > 0) && (
              <span className="text-[10.5px] font-mono text-amber-700 dark:text-amber-400">
                Excludes {blankJobNoRecords.length} blank-Job-No{duplicateCount > 0 ? ` & ${duplicateCount} duplicate` : ''} row(s)
              </span>
            )}
          </div>

          {/* 4. EXPORT KPI GRAPHS: BILLING ANALYSIS + TAT PERFORMANCE */}
          <section
            id="export-kpi-graphs"
            aria-label="Export KPI Graphs"
            className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-stretch"
          >
            {/* Graph 2 – Export Billing Analysis */}
            <div
              id="export-kpi-billing-graph"
              className="min-w-0 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs p-4 sm:p-5 flex flex-col justify-between gap-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-[#10254A] dark:text-slate-100">
                    Export Billing &amp; Dispatch Analysis
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Live Jobs vs Dispatch Pending vs Completed across {summary.total} Export jobs
                  </p>
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-teal-50 text-[#0D9488] border border-teal-200/80 dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-800">
                  {summary.total > 0 ? Math.round((summary.jobsBilledTotal / summary.total) * 100) : 0}% Billed
                </span>
              </div>
              <KpiDonutChart
                centerLabel="Total Export Jobs"
                totalValue={summary.total}
                activeId={lifecycleFilter !== 'All' ? lifecycleFilter : null}
                onSelect={(id) => {
                  if (id === 'MissingOps') {
                    setEffectiveTatCardFilter('Pending / Check Dates');
                    setLifecycleFilter('JobsBilledAll');
                  } else {
                    setLifecycleFilter((prev) => (prev === id ? 'All' : id));
                    setEffectiveTatCardFilter('All');
                  }
                  setPage(1);
                }}
                ariaLabel="Export Billing Analysis Donut Chart"
                segments={[
                  { id: 'Live', label: 'Live Jobs (Unbilled)', count: summary.live, color: '#2563EB' },
                  { id: 'Billed', label: 'Dispatch Pending', count: summary.billedOnly, color: '#EA580C' },
                  { id: 'Completed', label: 'Completed (Dispatched)', count: summary.completed, color: '#0D9488' },
                  ...(summary.billedDispatchedIncomplete > 0
                    ? [{ id: 'MissingOps', label: 'Billed (Missing Ops Date)', count: summary.billedDispatchedIncomplete, color: '#64748B' }]
                    : []),
                ]}
              />
            </div>

            {/* Graph 3 – Export TAT Performance */}
            <div
              id="export-kpi-tat-graph"
              className="min-w-0 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs p-4 sm:p-5 flex flex-col justify-between gap-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-[#10254A] dark:text-slate-100">
                    Export TAT Performance
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Reconciled primary classification ({summary.completed + summary.outOfTat + summary.inTat + summary.pendingTat} of {summary.total} Total Jobs)
                  </p>
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-emerald-50 text-[#16A34A] border border-emerald-200/80 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800">
                  SLA Compliance: {summary.slaCompliancePct}%
                </span>
              </div>
              <KpiDonutChart
                centerLabel="Total Jobs"
                totalValue={summary.total}
                activeId={
                  effectiveTatCardFilter !== 'All'
                    ? effectiveTatCardFilter
                    : lifecycleFilter === 'Completed'
                      ? 'Completed'
                      : null
                }
                onSelect={(id) => {
                  if (id === 'Completed') {
                    setLifecycleFilter((prev) => (prev === 'Completed' ? 'All' : 'Completed'));
                    setEffectiveTatCardFilter('All');
                  } else {
                    setEffectiveTatCardFilter((prev) => (prev === id ? 'All' : id));
                    setLifecycleFilter('All');
                  }
                  setPage(1);
                }}
                ariaLabel="Export TAT Performance Donut Chart"
                segments={[
                  { id: 'Delayed', label: 'Out of TAT', count: summary.outOfTat, color: '#DC2626' },
                  { id: 'Within TAT', label: 'In TAT', count: summary.inTat, color: '#16A34A' },
                  { id: 'Completed', label: 'Completed', count: summary.completed, color: '#7C3AED' },
                  { id: 'Pending / Check Dates', label: 'Pending / Check Dates', count: summary.pendingTat, color: '#64748B' },
                ]}
              />
            </div>
          </section>

          {/* Graph 1 – Monthly / Weekly / Daily Export Job Trends */}
          <section
            id="export-trends"
            aria-label="Monthly Weekly Daily Export Job Trends"
            className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs p-4 sm:p-5 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Export Volume Trends ({trendGranularity === 'monthly' ? 'Monthly' : trendGranularity === 'weekly' ? 'Weekly' : 'Daily'})
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {baseFiltered.length} matching Export job(s) across {trendData.length} {trendGranularity === 'monthly' ? 'month(s)' : trendGranularity === 'weekly' ? 'ISO week(s)' : 'day(s)'}
                </p>
              </div>
              <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 p-1 bg-slate-100/80 dark:bg-slate-950">
                {[
                  { id: 'monthly', label: 'Monthly' },
                  { id: 'weekly', label: 'Weekly' },
                  { id: 'daily', label: 'Daily' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setTrendGranularity(tab.id)}
                    className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all ${
                      trendGranularity === tab.id
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
            <MonthlyJobTrendsChart data={trendData} lockedSeries="export" />
          </section>

          {/* Shipper-Wise & Billing Party-Wise Analysis (2-Column Desktop Grid matching Import) */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-stretch">
            <section
              id="export-shipper-analysis"
              aria-label="Shipper-wise Job Analysis"
              className="min-w-0 rounded-2xl border border-blue-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs p-4 sm:p-5 flex flex-col gap-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-400">
                    <Users className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Shipper-wise Job Analysis</h2>
                    <p className="text-[11px] text-slate-500">Shipper → Live · Billed · In/Out TAT · Completed</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
                    {operationalMatrix.shipperRows.length} shippers
                  </span>
                  {operationalMatrix.shipperRows.length > 10 && (
                    <button
                      type="button"
                      onClick={() => setShowAllShippers((v) => !v)}
                      className="px-2.5 py-1 rounded-md text-xs font-semibold bg-blue-50 text-blue-700 hover:bg-blue-100 dark:bg-blue-950/50 dark:text-blue-300 transition-colors"
                    >
                      {showAllShippers ? 'Show Top 10' : `Show All (${operationalMatrix.shipperRows.length})`}
                    </button>
                  )}
                </div>
              </div>
              {operationalMatrix.shipperRows.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 text-center">No Shipper data matches active filters.</p>
              ) : (
                <div className="max-h-72 overflow-y-auto overflow-x-auto flex-1">
                  <table className="w-full text-left border-collapse text-xs min-w-[500px]">
                    <thead className="bg-slate-50 dark:bg-slate-950/60 text-[10.5px] text-slate-500 uppercase sticky top-0">
                      <tr>
                        <th className="py-2 px-2">Shipper</th>
                        <th className="py-2 px-2 text-right">Jobs</th>
                        <th className="py-2 px-2 text-right">Live / Billed</th>
                        <th className="py-2 px-2 text-right">In / Out TAT</th>
                        <th className="py-2 px-2 text-right">Done</th>
                        <th className="py-2 px-2 text-right">Invoiced</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {(showAllShippers ? operationalMatrix.shipperRows : operationalMatrix.shipperRows.slice(0, 10)).map((r) => (
                        <tr
                          key={r.key}
                          onClick={() => {
                            setCustomerFilter((p) => (normalizePartyKey(p) === r.key ? 'All' : r.key));
                            setPage(1);
                          }}
                          className={`cursor-pointer transition-colors hover:bg-blue-50/50 dark:hover:bg-slate-800/60 ${
                            customerFilter !== 'All' && normalizePartyKey(customerFilter) === r.key
                              ? 'bg-blue-50/70 dark:bg-blue-950/30 font-semibold'
                              : ''
                          }`}
                        >
                          <td className="py-1.5 px-2 max-w-[180px] truncate text-slate-900 dark:text-slate-100" title={r.name}>
                            {r.name}
                          </td>
                          <td className="py-1.5 px-2 text-right font-mono font-bold text-slate-900 dark:text-slate-100">{r.total}</td>
                          <td className="py-1.5 px-2 text-right font-mono text-slate-600 dark:text-slate-300">
                            {r.live} / {r.billed}
                          </td>
                          <td className="py-1.5 px-2 text-right font-mono">
                            <span className="text-emerald-700 dark:text-emerald-400 font-semibold">{r.inTat}</span> /{' '}
                            <span className="text-rose-600 dark:text-rose-400 font-semibold">{r.outTat}</span>
                          </td>
                          <td className="py-1.5 px-2 text-right font-mono text-violet-700 dark:text-violet-400 font-bold">
                            {r.completed}
                          </td>
                          <td className="py-1.5 px-2 text-right font-mono text-slate-700 dark:text-slate-300">
                            {formatINR(r.invoiced)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section
              id="export-billing-party-analysis"
              aria-label="Billing Party-wise Job Analysis"
              className="min-w-0 rounded-2xl border border-violet-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs p-4 sm:p-5 flex flex-col gap-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-violet-50 text-violet-700 dark:bg-violet-950/60 dark:text-violet-400">
                    <Building2 className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Billing Party-wise Job Analysis</h2>
                    <p className="text-[11px] text-slate-500">Shipper → Billing Party distribution from active filtered jobs</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-violet-50 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300">
                    {operationalMatrix.bpRows.length} links
                  </span>
                  {operationalMatrix.bpRows.length > 10 && (
                    <button
                      type="button"
                      onClick={() => setShowAllBillingParties((v) => !v)}
                      className="px-2.5 py-1 rounded-md text-xs font-semibold bg-violet-50 text-violet-700 hover:bg-violet-100 dark:bg-violet-950/50 dark:text-violet-300 transition-colors"
                    >
                      {showAllBillingParties ? 'Show Top 10' : `Show All (${operationalMatrix.bpRows.length})`}
                    </button>
                  )}
                </div>
              </div>
              {operationalMatrix.bpRows.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 text-center">No Billing Party data matches active filters.</p>
              ) : (
                <div className="max-h-72 overflow-y-auto overflow-x-auto flex-1">
                  <table className="w-full text-left border-collapse text-xs min-w-[480px]">
                    <thead className="bg-slate-50 dark:bg-slate-950/60 text-[10.5px] text-slate-500 uppercase sticky top-0">
                      <tr>
                        <th className="py-2 px-2">Shipper</th>
                        <th className="py-2 px-2">Billing Party</th>
                        <th className="py-2 px-2 text-right">Jobs</th>
                        <th className="py-2 px-2 text-right">Done / Pending</th>
                        <th className="py-2 px-2 text-right">Invoiced</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {(showAllBillingParties ? operationalMatrix.bpRows : operationalMatrix.bpRows.slice(0, 10)).map((r) => (
                        <tr
                          key={`${r.custKey}-${r.bpKey}`}
                          onClick={() => {
                            const same =
                              normalizePartyKey(customerFilter) === r.custKey &&
                              normalizePartyKey(billingPartyFilter) === r.bpKey;
                            setCustomerFilter(same ? 'All' : r.custKey);
                            setBillingPartyFilter(same ? 'All' : r.bpKey);
                            setPage(1);
                          }}
                          className={`cursor-pointer transition-colors hover:bg-violet-50/50 dark:hover:bg-slate-800/60 ${
                            billingPartyFilter !== 'All' &&
                            normalizePartyKey(billingPartyFilter) === r.bpKey &&
                            normalizePartyKey(customerFilter) === r.custKey
                              ? 'bg-violet-50/70 dark:bg-violet-950/30 font-semibold'
                              : ''
                          }`}
                        >
                          <td className="py-1.5 px-2 max-w-[160px] truncate text-slate-800 dark:text-slate-200" title={r.shipper}>
                            {r.shipper}
                          </td>
                          <td className="py-1.5 px-2 max-w-[180px] truncate text-violet-700 dark:text-violet-300 font-medium" title={r.billingParty}>
                            → {r.billingParty}
                          </td>
                          <td className="py-1.5 px-2 text-right font-mono font-bold text-slate-900 dark:text-slate-100">{r.total}</td>
                          <td className="py-1.5 px-2 text-right font-mono">
                            <span className="text-emerald-700 dark:text-emerald-400 font-semibold">{r.completed}</span> /{' '}
                            <span className="text-amber-700 dark:text-amber-400">{r.pending}</span>
                          </td>
                          <td className="py-1.5 px-2 text-right font-mono text-slate-700 dark:text-slate-300">
                            {formatINR(r.invoiced)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>

          {/* Mode / Shipment Analysis + Executive-Wise Job Analysis (12-Col Desktop Row) */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
            <section
              id="export-mode-analysis"
              aria-label="Mode and Shipment Analysis"
              className="xl:col-span-5 min-w-0 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs p-4 sm:p-5 flex flex-col justify-between gap-3"
            >
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Mode &amp; Shipment Breakdown</h2>
                <p className="text-[11px] text-slate-500">
                  {summary.unclassifiedMode > 0
                    ? `${summary.unclassifiedMode} Export CSV rows do not specify mode (awaiting E-Royal sync)`
                    : 'Click any mode bar to filter Export jobs'}
                </p>
              </div>
              <HorizontalBarList
                items={[
                  { id: 'Ocean', label: 'Ocean / Sea', value: summary.oceanCount, displayValue: `${summary.oceanCount} jobs`, color: '#0F295C' },
                  { id: 'Air', label: 'Air Freight', value: summary.airCount, displayValue: `${summary.airCount} jobs`, color: '#2563EB' },
                  ...(summary.unclassifiedMode > 0
                    ? [{ id: 'Unclassified', label: 'Unclassified (CSV Not Specified)', value: summary.unclassifiedMode, displayValue: `${summary.unclassifiedMode} jobs`, color: '#94A3B8' }]
                    : []),
                ]}
                activeId={modeFilter !== 'All' ? modeFilter : null}
                onSelectItem={(item) => {
                  setModeFilter((prev) => (prev === item.id ? 'All' : item.id));
                  setPage(1);
                }}
              />
            </section>

            <section
              id="export-executive-analysis"
              aria-label="Executive-wise Job Analysis"
              className="xl:col-span-7 min-w-0 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs p-4 sm:p-5 flex flex-col gap-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Executive-wise Job Analysis</h2>
                  <p className="text-[11px] text-slate-500">Click any Executive row to filter all Export KPIs, charts &amp; registers</p>
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  {operationalMatrix.executiveRows.length} executives
                </span>
              </div>
              {operationalMatrix.executiveRows.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 text-center">No Executive records match active filters.</p>
              ) : (
                <div className="overflow-x-auto flex-1">
                  <table className="w-full text-left border-collapse text-xs min-w-[520px]">
                    <thead className="bg-slate-50 dark:bg-slate-950/60 text-[10.5px] text-slate-500 uppercase">
                      <tr>
                        <th className="py-2 px-2.5">Executive</th>
                        <th className="py-2 px-2.5 text-right">Total Jobs</th>
                        <th className="py-2 px-2.5 text-right">Live / Billed</th>
                        <th className="py-2 px-2.5 text-right">In / Out TAT</th>
                        <th className="py-2 px-2.5 text-right">Completed</th>
                        <th className="py-2 px-2.5 text-right">Invoiced</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {operationalMatrix.executiveRows.map((r) => (
                        <tr
                          key={r.key}
                          onClick={() => {
                            setExecFilter((p) => (normalizePartyKey(p) === r.key ? 'All' : r.key));
                            setPage(1);
                          }}
                          className={`cursor-pointer transition-colors hover:bg-blue-50/50 dark:hover:bg-slate-800/60 ${
                            execFilter !== 'All' && normalizePartyKey(execFilter) === r.key
                              ? 'bg-blue-50/70 dark:bg-blue-950/30 font-semibold'
                              : ''
                          }`}
                        >
                          <td className="py-2 px-2.5 font-medium text-slate-900 dark:text-slate-100">{r.name}</td>
                          <td className="py-2 px-2.5 text-right font-mono font-bold text-slate-900 dark:text-slate-100">{r.total}</td>
                          <td className="py-2 px-2.5 text-right font-mono text-slate-600 dark:text-slate-300">
                            {r.live} / {r.billed}
                          </td>
                          <td className="py-2 px-2.5 text-right font-mono">
                            <span className="text-emerald-700 dark:text-emerald-400 font-semibold">{r.inTat}</span> /{' '}
                            <span className="text-rose-600 dark:text-rose-400 font-semibold">{r.outTat}</span>
                          </td>
                          <td className="py-2 px-2.5 text-right font-mono text-violet-700 dark:text-violet-400 font-semibold">
                            {r.completed}
                          </td>
                          <td className="py-2 px-2.5 text-right font-mono text-slate-700 dark:text-slate-300">
                            {formatINR(r.invoiced)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>

          {/* Job Status Distribution */}
          <section
            id="export-status-distribution"
            aria-label="Job Status Distribution"
            className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs p-4 sm:p-5 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Export Job Status Distribution</h2>
              {statusFilter !== 'All' && (
                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter('All');
                    setPage(1);
                  }}
                  className="text-xs font-semibold text-blue-600 hover:underline"
                >
                  Show All Statuses
                </button>
              )}
            </div>
            <StatusDistributionDonut
              items={statusDonutData}
              activeStatus={statusFilter}
              onSelectStatus={(s) => {
                setStatusFilter(statusFilter === s ? 'All' : s);
                setPage(1);
              }}
            />
          </section>

          {/* Out of TAT Exception Bar */}
          {outOfTatJobs.length > 0 && (
            <section
              id="export-out-of-tat-priority"
              className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/40 dark:bg-rose-950/20 p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <div>
                  <h2 className="text-sm font-semibold text-rose-900 dark:text-rose-200">
                    Out of TAT Export Jobs ({summary.outOfTat} Jobs Exceeding SLA Target)
                  </h2>
                  <p className="text-xs text-rose-700/80 dark:text-rose-300/80">
                    Click any Export job below to update handover/dispatch dates or remarks.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEffectiveTatCardFilter('Delayed');
                    setPage(1);
                  }}
                  className="px-2.5 py-1 text-xs font-medium rounded-md border border-rose-300 dark:border-rose-700 text-rose-800 dark:text-rose-200 bg-white dark:bg-slate-900 hover:bg-rose-50"
                >
                  Filter Register to Out of TAT ({summary.outOfTat})
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {outOfTatJobs.map((j) => (
                  <button
                    key={j.id}
                    type="button"
                    onClick={() => setSelectedJobModal(j)}
                    className="text-left px-3 py-1.5 rounded-lg border border-rose-200 dark:border-rose-800 bg-white dark:bg-slate-900 text-xs hover:border-rose-400"
                  >
                    <span className="font-semibold text-rose-700 dark:text-rose-400">{j.jobNo}</span>{' '}
                    <span className="text-slate-600 dark:text-slate-400">· {j.customerName?.slice(0, 22)} ·</span>{' '}
                    <span className="font-mono font-semibold text-rose-700">
                      {j.overallTatDays ?? j.exportTatDays ?? '—'}d
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Register Table */}
          <div id="export-register-table" className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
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
        </>
      )}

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
