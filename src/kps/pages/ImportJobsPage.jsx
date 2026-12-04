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
import { formatDate, formatINR, isDateInRange, exportToCsv, REFERENCE_TODAY } from '../utils/formatters.js';
import { IconDownload, IconSearch, IconPlus, IconEye, IconChevronLeft, IconClose } from '../components/Icons.jsx';
import {
  FileSpreadsheet,
  Filter,
  SlidersHorizontal,
  RotateCcw,
  BriefcaseBusiness,
  Ship,
  Anchor,
  AlertTriangle,
  ShieldCheck,
  FileCheck,
  Clock,
  Users,
  Building2,
  Factory,
  Layers,
  X,
} from 'lucide-react';
import { HorizontalBarList, MonthlyJobTrendsChart, StatusDistributionDonut, KpiDonutChart } from '../components/Charts.jsx';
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

const getImportRefDate = (j) => j?.jobRefDate || j?.jobDate || j?.docRecDate || j?.boeDate || '';

function KpiRadialGauge({ pct = 0, color = '#0D9488' }) {
  const safePct = Math.max(0, Math.min(100, Math.round(Number(pct) || 0)));
  const r = 15;
  const circ = 2 * Math.PI * r;
  const dash = (safePct / 100) * circ;
  return (
    <div className="relative w-10 h-10 shrink-0 flex items-center justify-center" aria-hidden="true">
      <svg viewBox="0 0 38 38" className="w-10 h-10 -rotate-90">
        <circle cx="19" cy="19" r={r} fill="none" stroke="currentColor" strokeWidth="3.5" className="text-slate-200/80 dark:text-slate-800" />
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

function KpiMiniVolumeBars({ values = [], color = '#2563EB' }) {
  if (!values || values.length === 0) return null;
  const max = Math.max(...values, 1);
  return (
    <svg viewBox={`0 0 ${values.length * 10} 20`} className="w-full h-5 overflow-visible" aria-hidden="true">
      {values.map((v, i) => {
        const h = Math.max(3, Math.round(((Number(v) || 0) / max) * 18));
        return (
          <rect
            key={i}
            x={i * 10 + 1}
            y={20 - h}
            width="7"
            height={h}
            rx="2"
            fill={color}
            opacity={0.45 + ((i + 1) / values.length) * 0.55}
          />
        );
      })}
    </svg>
  );
}

const JOB_STATUSES = ['Completed', 'In Progress', 'Customs Pending', 'Delayed'];
const TAT_STATUSES = ['Within TAT', 'Delayed', 'Pending', 'Check Dates'];

const EMPTY_IMPORT_FORM = {
  jobNo: '',
  jobDate: '2026-11-30',
  docRecDate: '2026-11-30',
  userName: '',
  customerName: '',
  billingParty: '',
  supplierName: '',
  mode: 'Ocean',
  shipmentType: 'FCL',
  containerSize: "20'",
  arrivalDate: '',
  boeNo: '',
  boeDate: '',
  oocDate: '',
  deliveryDate: '',
  docsToAccountsDate: '',
  serviceInvoiceNo: '',
  serviceInvoiceDate: '',
  invoiceAmount: '',
  docDispatchDate: '',
  buy: '',
  sell: '',
  manualStatus: '',
  remarks: '',
};

export default function ImportJobsPage({ initialTab = 'overview' }) {
  const {
    data,
    computedImportJobs,
    unifiedDsrJobs,
    navParams,
    clearNavParams,
    navHistory,
    goBack,
    getSavedPageFilters,
    savePageFilters,
    setSelectedJobModal,
    addJob,
    updateJob,
    notify,
  } = useApp();

  const np = navParams && !navParams.restoreFilters ? navParams : null;
  const initialSaved = !navParams || navParams.restoreFilters ? getSavedPageFilters('import-jobs') : null;
  const [activeTab, setActiveTab] = useState(
    navParams?.tab === 'dsrTracking' ? 'dsrTracking' : initialSaved?.activeTab || initialTab
  );
  const [hwTab, setHwTab] = useState(initialSaved?.hwTab || 'all'); // 'all' | 'consignee' | 'billingParty' | 'supplier' | 'kri'
  const [trendGranularity, setTrendGranularity] = useState(
    np?.trendGranularity || initialSaved?.trendGranularity || 'monthly'
  ); // 'monthly' | 'weekly' | 'daily'
  const [showAllConsignees, setShowAllConsignees] = useState(false);
  const [showAllBillingParties, setShowAllBillingParties] = useState(false);
  const [search, setSearch] = useState(np?.search || initialSaved?.search || '');
  const [statusFilter, setStatusFilter] = useState(np?.jobStatus || initialSaved?.statusFilter || 'All');
  const [stageFilter, setStageFilter] = useState(
    np?.stageFilter || np?.arrivedFilter || initialSaved?.stageFilter || 'All'
  );
  const [tatFilter, setTatFilter] = useState(np?.tatStatus || np?.tatFilter || initialSaved?.tatFilter || 'All');
  const [execFilter, setExecFilter] = useState(np?.execFilter || initialSaved?.execFilter || 'All');
  const [customerFilter, setCustomerFilter] = useState(np?.customerName || initialSaved?.customerFilter || 'All');
  const [billingPartyFilter, setBillingPartyFilter] = useState(
    np?.billingParty || initialSaved?.billingPartyFilter || 'All'
  );
  const [supplierFilter, setSupplierFilter] = useState(np?.supplierName || initialSaved?.supplierFilter || 'All');
  const [modeFilter, setModeFilter] = useState(np?.modeFilter || initialSaved?.modeFilter || 'All');
  const [shipmentTypeFilter, setShipmentTypeFilter] = useState(
    np?.shipmentTypeFilter || initialSaved?.shipmentTypeFilter || 'All'
  );
  const [containerFilter, setContainerFilter] = useState(
    np?.containerFilter || initialSaved?.containerFilter || 'All'
  );
  const [yearFilter, setYearFilter] = useState(np?.yearFilter || np?.year || initialSaved?.yearFilter || 'All');
  const [monthFilter, setMonthFilter] = useState(np?.monthFilter || np?.month || initialSaved?.monthFilter || 'All');
  const [weekFilter, setWeekFilter] = useState(np?.weekFilter || np?.week || initialSaved?.weekFilter || 'All');
  const [dayFilter, setDayFilter] = useState(np?.dayFilter || np?.day || initialSaved?.dayFilter || 'All');
  const [fromDate, setFromDate] = useState(np?.fromDate !== undefined ? np.fromDate : initialSaved?.fromDate || '');
  const [toDate, setToDate] = useState(np?.toDate !== undefined ? np.toDate : initialSaved?.toDate || '');
  const [sortConfig, setSortConfig] = useState(initialSaved?.sortConfig || { key: 'jobRefDate', direction: 'desc' });
  const [page, setPage] = useState(initialSaved?.page || 1);

  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_IMPORT_FORM);
  const [formError, setFormError] = useState('');
  const [dsrJumpTick, setDsrJumpTick] = useState(0);

  useEffect(() => {
    savePageFilters('import-jobs', {
      activeTab,
      hwTab,
      trendGranularity,
      search,
      statusFilter,
      stageFilter,
      tatFilter,
      execFilter,
      customerFilter,
      billingPartyFilter,
      supplierFilter,
      modeFilter,
      shipmentTypeFilter,
      containerFilter,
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
    hwTab,
    trendGranularity,
    search,
    statusFilter,
    stageFilter,
    tatFilter,
    execFilter,
    customerFilter,
    billingPartyFilter,
    supplierFilter,
    modeFilter,
    shipmentTypeFilter,
    containerFilter,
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
        setStageFilter(navParams.stageFilter || navParams.arrivedFilter || 'All');
        setTatFilter(navParams.tatStatus || navParams.tatFilter || 'All');
        setExecFilter(navParams.execFilter || 'All');
        setCustomerFilter(navParams.customerName || 'All');
        setBillingPartyFilter(navParams.billingParty || 'All');
        setSupplierFilter(navParams.supplierName || 'All');
        setModeFilter(navParams.modeFilter || 'All');
        setShipmentTypeFilter(navParams.shipmentTypeFilter || 'All');
        setContainerFilter(navParams.containerFilter || 'All');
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

  const importDsrCount = useMemo(
    () => (unifiedDsrJobs || []).filter((u) => String(u.impExp || '').trim() === 'Import').length,
    [unifiedDsrJobs]
  );

  const handleScrollToImportDsr = () => {
    setActiveTab('dsrTracking');
    setDsrJumpTick((n) => n + 1);
  };

  const dateFmt = data.settings.reports.dateFormat;
  const pageSize = Number(data.settings.reports.rowsPerPage) || 15;
  const compact = data.settings.theme.density === 'compact';
  const cellPad = compact ? 'px-3 py-2' : 'px-3.5 py-2.5';
  const tatConfig = data.settings?.tatConfig;

  const { distinctJobs: activeJobs, blankJobNoRecords, duplicateCount } = useMemo(
    () => partitionDistinctJobs(computedImportJobs),
    [computedImportJobs]
  );

  const periodOptions = useMemo(
    () => buildPeriodOptions(activeJobs, getImportRefDate),
    [activeJobs]
  );

  // Cascading period option lists so parent period narrows child selectors cleanly
  const availableMonthOptions = useMemo(() => {
    if (yearFilter === 'All') return periodOptions.months;
    const sub = activeJobs.filter((j) => matchesPeriodFilter(getImportRefDate(j), { year: yearFilter }));
    return buildPeriodOptions(sub, getImportRefDate).months;
  }, [activeJobs, periodOptions.months, yearFilter]);

  const availableWeekOptions = useMemo(() => {
    if (yearFilter === 'All' && monthFilter === 'All') return periodOptions.weeks;
    const sub = activeJobs.filter((j) => matchesPeriodFilter(getImportRefDate(j), { year: yearFilter, month: monthFilter }));
    return buildPeriodOptions(sub, getImportRefDate).weeks;
  }, [activeJobs, periodOptions.weeks, yearFilter, monthFilter]);

  const availableDayOptions = useMemo(() => {
    if (yearFilter === 'All' && monthFilter === 'All' && weekFilter === 'All') return periodOptions.days;
    const sub = activeJobs.filter((j) =>
      matchesPeriodFilter(getImportRefDate(j), { year: yearFilter, month: monthFilter, week: weekFilter })
    );
    return buildPeriodOptions(sub, getImportRefDate).days;
  }, [activeJobs, periodOptions.days, yearFilter, monthFilter, weekFilter]);

  // Clear invalid child period selectors automatically when a parent period narrows them out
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

  const unassignedSupplierTotal = useMemo(
    () => activeJobs.filter((j) => !j.supplierName || String(j.supplierName).trim() === '').length,
    [activeJobs]
  );

  const baseFiltered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeJobs.filter((j) => {
      const refDate = getImportRefDate(j);
      if (!matchesPeriodFilter(refDate, { year: yearFilter, month: monthFilter, week: weekFilter, day: dayFilter })) {
        return false;
      }
      if (q) {
        const hit =
          (j.jobNo && j.jobNo.toLowerCase().includes(q)) ||
          (j.customerName && j.customerName.toLowerCase().includes(q)) ||
          (j.consignee && j.consignee.toLowerCase().includes(q)) ||
          (j.billingParty && j.billingParty.toLowerCase().includes(q)) ||
          (j.supplierName && j.supplierName.toLowerCase().includes(q)) ||
          (j.mode && j.mode.toLowerCase().includes(q)) ||
          (j.shipmentType && j.shipmentType.toLowerCase().includes(q)) ||
          (j.containerSize && j.containerSize.toLowerCase().includes(q)) ||
          (j.containerNo && j.containerNo.toLowerCase().includes(q)) ||
          (j.containerNumber && j.containerNumber.toLowerCase().includes(q)) ||
          (j.hblNo && j.hblNo.toLowerCase().includes(q)) ||
          (j.blNo && j.blNo.toLowerCase().includes(q)) ||
          (j.blAwbNo && j.blAwbNo.toLowerCase().includes(q)) ||
          (j.mblNo && j.mblNo.toLowerCase().includes(q)) ||
          (j.mawbNo && j.mawbNo.toLowerCase().includes(q)) ||
          (j.boeNo && j.boeNo.toLowerCase().includes(q)) ||
          (j.serviceInvoiceNo && j.serviceInvoiceNo.toLowerCase().includes(q)) ||
          (j.userName && j.userName.toLowerCase().includes(q)) ||
          (j.pol && j.pol.toLowerCase().includes(q)) ||
          (j.pod && j.pod.toLowerCase().includes(q)) ||
          (j.linerAirline && j.linerAirline.toLowerCase().includes(q)) ||
          (j.vesselFlight && j.vesselFlight.toLowerCase().includes(q));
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
      if (supplierFilter !== 'All') {
        if (supplierFilter === '(Unassigned)') {
          if (j.supplierName && String(j.supplierName).trim() !== '') return false;
        } else if (normalizePartyKey(j.supplierName) !== normalizePartyKey(supplierFilter)) {
          return false;
        }
      }
      if (modeFilter !== 'All') {
        const m = String(j.mode || '').toLowerCase();
        if (modeFilter === 'Ocean' && m !== 'ocean' && m !== 'sea') return false;
        if (modeFilter === 'Air' && m !== 'air') return false;
        if (modeFilter === 'Unclassified' && (m === 'ocean' || m === 'sea' || m === 'air')) return false;
      }
      if (shipmentTypeFilter !== 'All' && String(j.shipmentType || '').toUpperCase() !== shipmentTypeFilter.toUpperCase()) {
        return false;
      }
      if (containerFilter !== 'All' && String(j.containerSize || '') !== containerFilter) {
        return false;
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
    shipmentTypeFilter,
    containerFilter,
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
      if (tatFilter !== 'All' && j.importTatStatus !== tatFilter) return false;
      if (stageFilter === 'Yet to Arrive' && j.arrived) return false;
      if (stageFilter === 'Arrived' && !j.arrived) return false;
      if (stageFilter === 'Job Out of TAT' && j.primaryCategory !== 'Out of TAT') return false;
      if (stageFilter === 'Job In TAT' && j.primaryCategory !== 'In TAT') return false;
      if (stageFilter === 'Completed Billing' && j.primaryCategory !== 'Completed') return false;
      if (stageFilter === 'Pending Check Dates' && j.primaryCategory !== 'Pending / Check Dates') return false;
      if (stageFilter === 'Live Jobs' && j.arrived) return false;
      if (stageFilter === 'On Arrival Jobs' && (!j.arrived || j.isCompleted)) return false;
      return true;
    });
  }, [baseFiltered, statusFilter, tatFilter, stageFilter]);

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
    setStageFilter('All');
    setTatFilter('All');
    setExecFilter('All');
    setCustomerFilter('All');
    setBillingPartyFilter('All');
    setSupplierFilter('All');
    setModeFilter('All');
    setShipmentTypeFilter('All');
    setContainerFilter('All');
    setYearFilter('All');
    setMonthFilter('All');
    setWeekFilter('All');
    setDayFilter('All');
    setFromDate('');
    setToDate('');
    setPage(1);
  };

  const handleMarkJobCompleted = (j, e) => {
    if (e) e.stopPropagation();
    const today = REFERENCE_TODAY;
    const baseDate = j.jobDate || j.docRecDate || today;
    updateJob('Import', j.id, {
      manualStatus: 'Completed',
      arrivalDate: j.arrivalDate && j.arrivalDate <= today ? j.arrivalDate : baseDate,
      boeDate: j.boeDate || baseDate,
      oocDate: j.oocDate || baseDate,
      docsToAccountsDate: j.docsToAccountsDate || today,
      serviceInvoiceDate: j.serviceInvoiceDate || today,
      serviceInvoiceNo: j.serviceInvoiceNo || `COMP/${j.jobNo || j.id}`,
    });
  };

  const handleExportCsv = () => {
    const headers = [
      'User Name',
      'Doc Rec Date',
      'Customer Name (Consignee)',
      'Billing Party',
      'Supplier Name',
      'Mode',
      'Shipment Type',
      'Container Size',
      'Job No',
      'Job Date',
      'Vessel / Flight Arrival Date',
      'BOE NO',
      'BOE Date',
      'OOC Date',
      'Delivery Completed Date',
      'Doc Handed over To Accounts',
      'Import TAT (Days)',
      'Import TAT',
      'Service Invoice no',
      'Service Invoice Date',
      'Invoice Amount',
      'Finance TAT (Days)',
      'Finance TAT',
      'Overall TAT (Days)',
      'Overall TAT',
      'Status',
      'Remarks',
    ];
    const rows = sorted.map((j) => [
      j.userName,
      j.docRecDate,
      j.customerName,
      j.billingParty,
      j.supplierName || '',
      j.mode || '',
      j.shipmentType || '',
      j.containerSize || '',
      j.jobNo,
      j.jobDate,
      j.arrivalDate,
      j.boeNo,
      j.boeDate,
      j.oocDate,
      j.deliveryDate,
      j.docsToAccountsDate,
      j.importTatDays ?? '',
      j.importTatStatus,
      j.serviceInvoiceNo,
      j.serviceInvoiceDate,
      j.invoiceAmount ?? '',
      j.financeTatDays ?? '',
      j.financeTatStatus,
      j.overallTatDays ?? '',
      j.overallTatStatus,
      j.jobStatus,
      j.remarks,
    ]);
    exportToCsv('KPS_Import_Jobs_Register.csv', headers, rows);
    notify(`Exported ${rows.length} Import job record(s) to CSV.`, 'success', 'CSV Exported');
  };

  const handleAddSubmit = (e) => {
    e.preventDefault();
    setFormError('');
    const cleanPayload = {
      ...form,
      shipmentType: form.mode === 'Air' ? 'Air' : form.shipmentType,
      containerSize: form.mode === 'Air' ? 'Air' : form.containerSize,
    };
    const res = addJob('Import', cleanPayload);
    if (!res.ok) {
      setFormError(res.error);
      return;
    }
    setAddOpen(false);
    setForm(EMPTY_IMPORT_FORM);
  };

  // All KPI cards, Arrival Analysis, TAT Analysis, Charts, Operational Breakdowns & DSR Sync read strictly from unified `filtered`
  const summary = useMemo(() => {
    const total = filtered.length;
    const arrived = filtered.filter((j) => j.arrived).length;
    const yetToArrive = total - arrived;
    const completed = filtered.filter((j) => j.primaryCategory === 'Completed').length;
    const outOfTat = filtered.filter((j) => j.primaryCategory === 'Out of TAT').length;
    const inTat = filtered.filter((j) => j.primaryCategory === 'In TAT').length;
    const pendingCheckDates = filtered.filter((j) => j.primaryCategory === 'Pending / Check Dates').length;

    const oceanCount = filtered.filter((j) => ['ocean', 'sea'].includes(String(j.mode || '').toLowerCase())).length;
    const airCount = filtered.filter((j) => String(j.mode || '').toLowerCase() === 'air').length;
    const unclassifiedMode = total - oceanCount - airCount;

    const fclCount = filtered.filter((j) => String(j.shipmentType || '').toUpperCase() === 'FCL').length;
    const lclCount = filtered.filter((j) => String(j.shipmentType || '').toUpperCase() === 'LCL').length;
    const airLoadCount = filtered.filter((j) => String(j.shipmentType || '').toUpperCase() === 'AIR').length;
    const size20Count = filtered.filter((j) => String(j.containerSize || '').startsWith('20')).length;
    const size40Count = filtered.filter((j) => String(j.containerSize || '').startsWith('40')).length;

    const liveNotArrived = yetToArrive;
    const onArrivalUnbilled = filtered.filter((j) => j.arrived && !j.isCompleted).length;

    const within = filtered.filter((j) => j.importTatStatus === 'Within TAT').length;
    const delayed = filtered.filter((j) => j.importTatStatus === 'Delayed').length;
    const pending = filtered.filter((j) => j.importTatStatus === 'Pending').length;
    const checkDates = filtered.filter((j) => j.importTatStatus === 'Check Dates').length;
    const tatNums = filtered.map((j) => j.importTatDays).filter((n) => typeof n === 'number' && !Number.isNaN(n));
    const avgImportTatDays = tatNums.length > 0 ? (tatNums.reduce((s, v) => s + v, 0) / tatNums.length).toFixed(1) : null;
    const evaluatedJobSla = inTat + outOfTat;
    const jobSlaCompliancePct = evaluatedJobSla > 0 ? Math.round((inTat / evaluatedJobSla) * 100) : 0;
    const invTotal = filtered.reduce((s, j) => s + (j.invoiceAmount || 0), 0);

    return {
      total,
      arrived,
      yetToArrive,
      outOfTat,
      inTat,
      completed,
      pendingCheckDates,
      oceanCount,
      airCount,
      unclassifiedMode,
      fclCount,
      lclCount,
      airLoadCount,
      size20Count,
      size40Count,
      liveNotArrived,
      onArrivalUnbilled,
      within,
      delayed,
      pending,
      checkDates,
      avgImportTatDays,
      evaluatedJobSla,
      jobSlaCompliancePct,
      invTotal,
    };
  }, [filtered]);

  // Operational Matrix Reports (Consignee, Billing Party, Supplier, Executive, KPI/KRI) computed live from `filtered`
  const operationalMatrix = useMemo(() => {
    const consigneeMap = new Map();
    const bpMap = new Map();
    const supplierMap = new Map();
    const assignedSupplierMap = new Map();
    const execMap = new Map();
    const kriMap = new Map();
    let assignedSupplierJobs = 0;

    filtered.forEach((j) => {
      const custRaw = String(j.customerName || '').trim().replace(/\s+/g, ' ') || '(Blank)';
      const custKey = normalizePartyKey(custRaw) || '__BLANK__';
      const bpRaw = String(j.billingParty || custRaw).trim().replace(/\s+/g, ' ') || '(Blank)';
      const bpKeyOnly = normalizePartyKey(bpRaw) || '__BLANK__';
      const hasSup = Boolean(j.supplierName && String(j.supplierName).trim() !== '');
      const supRaw = hasSup ? String(j.supplierName).trim().replace(/\s+/g, ' ') : '(Unassigned)';
      const supKeyOnly = normalizePartyKey(supRaw) || '__UNASSIGNED__';
      const execRaw = String(j.userName || '').trim().replace(/\s+/g, ' ') || '(Unassigned)';
      const execKey = normalizePartyKey(execRaw) || '__UNASSIGNED__';

      const modeLower = String(j.mode || '').toLowerCase();
      const isOcean = modeLower === 'ocean' || modeLower === 'sea';
      const isAir = modeLower === 'air';
      const stUpper = String(j.shipmentType || '').toUpperCase();
      const isFcl = stUpper === 'FCL';
      const isLcl = stUpper === 'LCL';
      const sizeStr = String(j.containerSize || '');
      const is20 = sizeStr.startsWith('20');
      const is40 = sizeStr.startsWith('40');
      const isDone = j.jobStatus === 'Completed' || j.billingStatus === 'Billed';
      const isInTat = j.importTatStatus === 'Within TAT' || j.jobTatStatus === 'In TAT';
      const isOutTat = j.importTatStatus === 'Delayed' || j.jobTatStatus === 'Out of TAT';

      // 1. Consignee-Wise Report
      if (!consigneeMap.has(custKey)) {
        consigneeMap.set(custKey, {
          key: custKey,
          name: custRaw,
          total: 0,
          ocean: 0,
          air: 0,
          fcl: 0,
          lcl: 0,
          size20: 0,
          size40: 0,
          live: 0,
          onArrival: 0,
          completed: 0,
          inTat: 0,
          outTat: 0,
          invoiced: 0,
        });
      }
      const c = consigneeMap.get(custKey);
      c.total += 1;
      if (isOcean) c.ocean += 1;
      if (isAir) c.air += 1;
      if (isFcl) c.fcl += 1;
      if (isLcl) c.lcl += 1;
      if (is20) c.size20 += 1;
      if (is40) c.size40 += 1;
      if (j.arrived) c.onArrival += 1;
      else c.live += 1;
      if (isDone) c.completed += 1;
      if (isInTat) c.inTat += 1;
      if (isOutTat) c.outTat += 1;
      c.invoiced += j.invoiceAmount || 0;

      // 2. Billing Party-Wise Report (Consignee -> Billing Party)
      const bpPairKey = `${custKey}|||${bpKeyOnly}`;
      if (!bpMap.has(bpPairKey)) {
        bpMap.set(bpPairKey, {
          custKey,
          bpKey: bpKeyOnly,
          consignee: custRaw,
          billingParty: bpRaw,
          total: 0,
          ocean: 0,
          air: 0,
          completed: 0,
          pending: 0,
          invoiced: 0,
        });
      }
      const b = bpMap.get(bpPairKey);
      b.total += 1;
      if (isOcean) b.ocean += 1;
      if (isAir) b.air += 1;
      if (isDone) b.completed += 1;
      else b.pending += 1;
      b.invoiced += j.invoiceAmount || 0;

      // 3. Supplier-Wise Report
      if (hasSup) {
        assignedSupplierJobs += 1;
        const supPairKey = `${custKey}|||${supKeyOnly}`;
        if (!assignedSupplierMap.has(supPairKey)) {
          assignedSupplierMap.set(supPairKey, {
            custKey,
            supKey: supKeyOnly,
            consignee: custRaw,
            supplier: supRaw,
            total: 0,
            ocean: 0,
            air: 0,
            completed: 0,
            hasSupplier: true,
          });
        }
        const s = assignedSupplierMap.get(supPairKey);
        s.total += 1;
        if (isOcean) s.ocean += 1;
        if (isAir) s.air += 1;
        if (isDone) s.completed += 1;
      }
      const allSupKey = `${custKey}|||${supKeyOnly}`;
      if (!supplierMap.has(allSupKey)) {
        supplierMap.set(allSupKey, {
          custKey,
          supKey: supKeyOnly,
          consignee: custRaw,
          supplier: hasSup ? supRaw : '(Unassigned in CSV)',
          total: 0,
          ocean: 0,
          air: 0,
          completed: 0,
          hasSupplier: hasSup,
        });
      }
      const sAll = supplierMap.get(allSupKey);
      sAll.total += 1;
      if (isOcean) sAll.ocean += 1;
      if (isAir) sAll.air += 1;
      if (isDone) sAll.completed += 1;

      // 4. Executive-Wise Report
      if (!execMap.has(execKey)) {
        execMap.set(execKey, {
          key: execKey,
          name: execRaw,
          total: 0,
          ocean: 0,
          air: 0,
          arrived: 0,
          live: 0,
          inTat: 0,
          outTat: 0,
          completed: 0,
          invoiced: 0,
        });
      }
      const ex = execMap.get(execKey);
      ex.total += 1;
      if (isOcean) ex.ocean += 1;
      if (isAir) ex.air += 1;
      if (j.arrived) ex.arrived += 1;
      else ex.live += 1;
      if (isInTat) ex.inTat += 1;
      if (isOutTat) ex.outTat += 1;
      if (isDone) ex.completed += 1;
      ex.invoiced += j.invoiceAmount || 0;

      // 5. KPI / KRI (FCL · LCL · Air + In TAT / Out TAT)
      if (!kriMap.has(custKey)) {
        kriMap.set(custKey, { key: custKey, customer: custRaw, total: 0, fcl: 0, lcl: 0, air: 0, other: 0, inTat: 0, outTat: 0, completed: 0 });
      }
      const k = kriMap.get(custKey);
      k.total += 1;
      if (isFcl) k.fcl += 1;
      else if (isLcl) k.lcl += 1;
      else if (isAir) k.air += 1;
      else k.other += 1;
      if (isInTat) k.inTat += 1;
      else if (isOutTat) k.outTat += 1;
      if (isDone) k.completed += 1;
    });

    return {
      consigneeRows: Array.from(consigneeMap.values()).sort((a, b) => b.total - a.total),
      bpRows: Array.from(bpMap.values()).sort((a, b) => b.total - a.total),
      assignedSupplierRows: Array.from(assignedSupplierMap.values()).sort((a, b) => b.total - a.total),
      supplierRows: Array.from(supplierMap.values()).sort((a, b) => b.total - a.total),
      assignedSupplierJobs,
      executiveRows: Array.from(execMap.values()).sort((a, b) => b.total - a.total),
      kriActiveRows: Array.from(kriMap.values()).sort((a, b) => b.total - a.total),
    };
  }, [filtered]);

  const outOfTatJobs = useMemo(
    () => filtered.filter((j) => j.primaryCategory === 'Out of TAT').slice(0, 8),
    [filtered]
  );

  const monthlySparkValues = useMemo(
    () => groupRecordsByMonth(filtered, getImportRefDate).map((g) => g.items.length),
    [filtered]
  );

  const trendData = useMemo(() => {
    const groups =
      trendGranularity === 'weekly'
        ? groupRecordsByWeek(filtered, getImportRefDate)
        : trendGranularity === 'daily'
          ? groupRecordsByDay(filtered, getImportRefDate)
          : groupRecordsByMonth(filtered, getImportRefDate);
    return groups.map((g) => ({
      key: g.key,
      label: g.label,
      imports: g.items.length,
      exports: 0,
      total: g.items.length,
    }));
  }, [filtered, trendGranularity]);

  const statusDonutData = useMemo(() => {
    const map = new Map();
    filtered.forEach((j) => {
      const k = j.jobStatus || 'In Progress';
      map.set(k, (map.get(k) || 0) + 1);
    });
    return ['Completed', 'In Progress', 'Customs Pending', 'Delayed']
      .map((s) => ({ status: s, count: map.get(s) || 0 }))
      .filter((x) => x.count > 0);
  }, [filtered]);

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
      chips.push({ key: 'customer', label: `Consignee: ${lbl}`, onClear: () => { setCustomerFilter('All'); setPage(1); } });
    }
    if (billingPartyFilter !== 'All') {
      const lbl = billingParties.find((b) => b.value === normalizePartyKey(billingPartyFilter))?.label || billingPartyFilter;
      chips.push({ key: 'bp', label: `Billing Party: ${lbl}`, onClear: () => { setBillingPartyFilter('All'); setPage(1); } });
    }
    if (supplierFilter !== 'All') {
      const lbl = supplierFilter === '(Unassigned)' ? 'Unassigned in CSV' : (suppliers.find((s) => s.value === normalizePartyKey(supplierFilter))?.label || supplierFilter);
      chips.push({ key: 'supplier', label: `Supplier: ${lbl}`, onClear: () => { setSupplierFilter('All'); setPage(1); } });
    }
    if (execFilter !== 'All') {
      const lbl = executives.find((e) => e.value === normalizePartyKey(execFilter))?.label || execFilter;
      chips.push({ key: 'exec', label: `Executive: ${lbl}`, onClear: () => { setExecFilter('All'); setPage(1); } });
    }
    if (stageFilter !== 'All') chips.push({ key: 'stage', label: `Stage: ${stageFilter}`, onClear: () => { setStageFilter('All'); setPage(1); } });
    if (modeFilter !== 'All') chips.push({ key: 'mode', label: `Mode: ${modeFilter}`, onClear: () => { setModeFilter('All'); setPage(1); } });
    if (shipmentTypeFilter !== 'All') chips.push({ key: 'shipType', label: `Load: ${shipmentTypeFilter}`, onClear: () => { setShipmentTypeFilter('All'); setPage(1); } });
    if (containerFilter !== 'All') chips.push({ key: 'container', label: `Container: ${containerFilter}`, onClear: () => { setContainerFilter('All'); setPage(1); } });
    if (tatFilter !== 'All') chips.push({ key: 'tat', label: `Import TAT: ${tatFilter}`, onClear: () => { setTatFilter('All'); setPage(1); } });
    if (statusFilter !== 'All') chips.push({ key: 'status', label: `Status: ${statusFilter === 'PendingOnly' ? 'All Pending / Live' : statusFilter}`, onClear: () => { setStatusFilter('All'); setPage(1); } });
    if (search.trim() !== '') chips.push({ key: 'search', label: `Search: "${search.trim()}"`, onClear: () => { setSearch(''); setPage(1); } });
    return chips;
  }, [
    yearFilter, monthFilter, weekFilter, dayFilter, fromDate, toDate,
    customerFilter, billingPartyFilter, supplierFilter, execFilter,
    stageFilter, modeFilter, shipmentTypeFilter, containerFilter, tatFilter, statusFilter, search,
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
      arrivalStage: stageFilter,
      mode: modeFilter,
      load: shipmentTypeFilter !== 'All' || containerFilter !== 'All' ? 'active' : 'All',
      tat: tatFilter === 'Delayed' ? 'OUT_OF_TAT' : tatFilter === 'Within TAT' ? 'IN_TAT' : tatFilter === 'Pending' ? 'PENDING' : 'All',
      status: statusFilter === 'PendingOnly' ? 'Pending' : statusFilter,
      search,
    }),
    [
      yearFilter, monthFilter, weekFilter, dayFilter, fromDate, toDate,
      customerFilter, billingPartyFilter, supplierFilter, execFilter,
      stageFilter, modeFilter, shipmentTypeFilter, containerFilter, tatFilter, statusFilter, search,
    ]
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Import Operations & KPI Dashboard"
        description={`Track vessel/flight arrival, Out-of-TAT alerts, Ocean vs Air split, Consignee/BP/Supplier breakdown, and real-time billing completion across ${activeJobs.length} distinct Import jobs (SLA ≤ ${tatConfig?.overallImportTargetDays || 8}d).`}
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
              onClick={handleScrollToImportDsr}
              title="Open Import DSR Tracking in separate tab"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 active:from-blue-800 active:to-indigo-800 rounded-lg shadow-sm transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-1 dark:focus-visible:ring-offset-slate-900 whitespace-nowrap"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Import DSR Tracking</span>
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
                setForm({ ...EMPTY_IMPORT_FORM, userName: executives[0]?.label || '' });
                setFormError('');
                setAddOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0B1B3B] hover:bg-[#142b5c] dark:bg-blue-600 dark:hover:bg-blue-700 rounded-lg shadow-sm transition-all whitespace-nowrap"
            >
              <IconPlus className="w-3.5 h-3.5" />
              <span>Add Import Job</span>
            </button>
          </div>
        }
      />

      {/* 2. COMPLETE IMPORT FILTERS PANEL — FIRST POSITION RIGHT BELOW PAGE HEADER IN OVERVIEW TAB */}
      {activeTab === 'overview' && (
        <section
          id="import-filter-panel"
        aria-label="Import Dashboard Filters"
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
                <h2 className="text-sm font-bold tracking-tight text-[#0B1B3B] dark:text-slate-100">Import Filters</h2>
                {hasActiveFilter ? (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-600 text-white shadow-2xs">
                    {activeFilterChips.length} active
                  </span>
                ) : (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-white/90 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200/90 dark:border-slate-700">
                    All Import Records
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Reference Date: Job Date → Doc Rec Date → BOE Date · Updates KPIs, charts, DSR &amp; breakdowns live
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
                <label htmlFor="import-filter-year" className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Year Wise
                </label>
                <select
                  id="import-filter-year"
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
                <label htmlFor="import-filter-month" className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Month Wise
                </label>
                <select
                  id="import-filter-month"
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
                <label htmlFor="import-filter-week" className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Week Wise
                </label>
                <select
                  id="import-filter-week"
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
                <label htmlFor="import-filter-day" className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Day Wise
                </label>
                <select
                  id="import-filter-day"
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
                    id="import-filter-from"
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
                    id="import-filter-to"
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

          {/* Row 2 — Customer & Team Filters */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label htmlFor="import-filter-consignee" className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                Consignee
              </label>
              <SearchableSelect
                id="import-filter-consignee"
                label="Consignee"
                value={customerFilter}
                onChange={(v) => {
                  setCustomerFilter(v);
                  setPage(1);
                }}
                options={customers}
                allLabel={`All Consignees (${customers.length})`}
                placeholder="Search consignee..."
                emptyText="No matching consignees"
              />
            </div>

            <div>
              <label htmlFor="import-filter-billing-party" className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                Billing Party
              </label>
              <SearchableSelect
                id="import-filter-billing-party"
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

            <div>
              <label htmlFor="import-filter-supplier" className="flex items-center justify-between text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                <span>Supplier</span>
                {suppliers.length === 0 && <span className="text-[10px] font-semibold text-amber-600 dark:text-amber-400">0 assigned in CSV</span>}
              </label>
              <SearchableSelect
                id="import-filter-supplier"
                label="Supplier"
                value={supplierFilter}
                onChange={(v) => {
                  setSupplierFilter(v);
                  setPage(1);
                }}
                options={[
                  ...suppliers,
                  ...(unassignedSupplierTotal > 0
                    ? [{ value: '(Unassigned)', label: 'Unassigned in CSV', count: unassignedSupplierTotal }]
                    : []),
                ]}
                allLabel={`All Suppliers (${suppliers.length})`}
                placeholder="Search supplier..."
                emptyText="No matching suppliers"
              />
            </div>

            <div>
              <label htmlFor="import-filter-executive" className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                Executive
              </label>
              <select
                id="import-filter-executive"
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
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div>
              <label htmlFor="import-filter-stage" className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                Arrival / SLA Stage
              </label>
              <select
                id="import-filter-stage"
                value={stageFilter}
                onChange={(e) => {
                  setStageFilter(e.target.value);
                  setPage(1);
                }}
                className={`w-full h-9 px-2.5 text-xs rounded-lg border shadow-2xs transition-all focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                  stageFilter !== 'All'
                    ? 'border-blue-500 bg-blue-50/80 dark:bg-blue-950/40 text-blue-950 dark:text-blue-100 font-medium'
                    : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 hover:border-blue-400'
                }`}
              >
                <option value="All">All Stages</option>
                <option value="Yet to Arrive">Live Jobs</option>
                <option value="Arrived">Vessel/Flight Already Arrived</option>
                <option value="On Arrival Jobs">On Arrival (Unbilled)</option>
                <option value="Job Out of TAT">Out of TAT (Active SLA Breached)</option>
                <option value="Job In TAT">In TAT (Active Within SLA)</option>
                <option value="Pending Check Dates">Pending / Check Dates</option>
                <option value="Completed Billing">Completed (Ops &amp; Billing Done)</option>
              </select>
            </div>

            <div>
              <label htmlFor="import-filter-mode" className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                Mode
              </label>
              <select
                id="import-filter-mode"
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
              <label htmlFor="import-filter-load" className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                Load / Container
              </label>
              <select
                id="import-filter-load"
                value={
                  shipmentTypeFilter !== 'All'
                    ? `TYPE:${shipmentTypeFilter}`
                    : containerFilter !== 'All'
                      ? `SIZE:${containerFilter}`
                      : 'All'
                }
                onChange={(e) => {
                  const v = e.target.value;
                  if (v === 'All') {
                    setShipmentTypeFilter('All');
                    setContainerFilter('All');
                  } else if (v.startsWith('TYPE:')) {
                    setShipmentTypeFilter(v.slice(5));
                    setContainerFilter('All');
                  } else if (v.startsWith('SIZE:')) {
                    setContainerFilter(v.slice(5));
                    setShipmentTypeFilter('All');
                  }
                  setPage(1);
                }}
                className={`w-full h-9 px-2.5 text-xs rounded-lg border shadow-2xs transition-all focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                  shipmentTypeFilter !== 'All' || containerFilter !== 'All'
                    ? 'border-blue-500 bg-blue-50/80 dark:bg-blue-950/40 text-blue-950 dark:text-blue-100 font-medium'
                    : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 hover:border-blue-400'
                }`}
              >
                <option value="All">All Loads &amp; Sizes</option>
                <option value="TYPE:FCL">FCL</option>
                <option value="TYPE:LCL">LCL</option>
                <option value="TYPE:Air">Air</option>
                <option value="SIZE:20'">Container 20&apos;</option>
                <option value="SIZE:40'">Container 40&apos;</option>
              </select>
            </div>

            <div>
              <label htmlFor="import-filter-tat" className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                Import TAT Status
              </label>
              <select
                id="import-filter-tat"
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
              <label htmlFor="import-filter-status" className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                Job Status
              </label>
              <select
                id="import-filter-status"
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
                <option value="PendingOnly">All Pending / Live</option>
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
                <label htmlFor="import-filter-search" className="sr-only">
                  Search Import Jobs
                </label>
                <IconSearch className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="import-filter-search"
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search Job No, Consignee, Billing Party, Supplier, HBL/BL/AWB, MBL/MAWB, Container No, BOE, Invoice..."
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
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5" aria-label="Active Import Filter Chips">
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

      {/* Separate Section Tabs: Import Operations & Register vs Import DSR Tracking */}
      <nav aria-label="Import Section Tabs" className="flex flex-wrap items-center justify-between gap-2">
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
            <span>Import Operations &amp; Register ({activeJobs.length})</span>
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
            <span>Import DSR Tracking ({importDsrCount})</span>
          </button>
        </div>
      </nav>

      {activeTab === 'dsrTracking' ? (
        <DsrTrackingSection
          segment="Import"
          id="import-dsr-tracking"
          initialCustomer={customerFilter}
          initialBillingParty={billingPartyFilter}
          initialFromDate={resolvedDsrRange.fromDate}
          initialToDate={resolvedDsrRange.toDate}
          forceExpanded={dsrJumpTick}
          externalFilterActive={hasActiveFilter}
          externalAllowedIds={filteredIdSet}
          externalAllowedJobNos={filteredJobNoSet}
          externalFilterCriteria={dsrExternalCriteria}
          externalFilterBadge={hasActiveFilter ? `Synced with Import Filters · ${filtered.length} matching` : ''}
        />
      ) : (
        <>
          {/* 3. IMPORT KPI SUMMARY CARDS — PREMIUM REDESIGN */}
          <section
            id="import-kpis"
            className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3.5 items-stretch"
            aria-label="Import KPIs"
          >
            {/* 1. Total No. of Jobs (Navy / Blue) */}
            <button
              type="button"
              onClick={() => {
                setStageFilter('All');
                setPage(1);
              }}
              className={`h-full flex flex-col justify-between text-left rounded-2xl border p-4 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md bg-gradient-to-br from-[#F4F7FC] via-white to-blue-50/70 dark:from-slate-900 dark:via-slate-900 dark:to-blue-950/30 ${
                stageFilter === 'All'
                  ? 'border-[#2563EB] ring-2 ring-[#2563EB]/25'
                  : 'border-blue-200/80 dark:border-slate-800 hover:border-[#2563EB]'
              }`}
            >
              <div className="space-y-2.5 w-full">
                <div className="flex items-start justify-between gap-2">
                  <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-[#10254A] text-white shadow-xs shrink-0">
                    <BriefcaseBusiness className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10.5px] font-mono font-semibold bg-blue-100/80 text-[#10254A] dark:bg-blue-950/60 dark:text-blue-300">
                    100% Scope
                  </span>
                </div>
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Total No. of Jobs
                  </div>
                  <div className="mt-1 text-2xl font-extrabold font-mono tabular-nums text-[#10254A] dark:text-slate-100">
                    {summary.total}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                    Total matching Import jobs
                  </div>
                </div>
              </div>
              <div className="pt-3 mt-3 border-t border-blue-100/80 dark:border-slate-800 w-full">
                {monthlySparkValues.length > 0 ? (
                  <KpiMiniVolumeBars values={monthlySparkValues} color="#2563EB" />
                ) : (
                  <div className="h-1.5 w-full rounded-full bg-blue-100 dark:bg-slate-800 overflow-hidden">
                    <div className="h-full rounded-full bg-[#2563EB]" style={{ width: summary.total > 0 ? '100%' : '0%' }} />
                  </div>
                )}
              </div>
            </button>

            {/* 2. Live Jobs (Orange) */}
            <button
              type="button"
              onClick={() => {
                setStageFilter(stageFilter === 'Yet to Arrive' ? 'All' : 'Yet to Arrive');
                setPage(1);
              }}
              className={`h-full flex flex-col justify-between text-left rounded-2xl border p-4 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md bg-gradient-to-br from-orange-50/80 via-white to-amber-50/40 dark:from-slate-900 dark:via-slate-900 dark:to-orange-950/25 ${
                stageFilter === 'Yet to Arrive'
                  ? 'border-[#EA580C] ring-2 ring-[#EA580C]/25'
                  : 'border-orange-200/80 dark:border-slate-800 hover:border-[#EA580C]'
              }`}
            >
              <div className="space-y-2.5 w-full">
                <div className="flex items-start justify-between gap-2">
                  <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-orange-100 text-[#EA580C] dark:bg-orange-950/60 dark:text-orange-400 shrink-0">
                    <Ship className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10.5px] font-mono font-bold bg-orange-100 text-[#EA580C] dark:bg-orange-950/60 dark:text-orange-300">
                    {summary.total > 0 ? Math.round((summary.yetToArrive / summary.total) * 100) : 0}%
                  </span>
                </div>
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Live Jobs
                  </div>
                  <div className="mt-1 text-2xl font-extrabold font-mono tabular-nums text-[#EA580C] dark:text-orange-400">
                    {summary.yetToArrive}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                    Vessel / Flight yet to arrive
                  </div>
                </div>
              </div>
              <div className="pt-3 mt-3 border-t border-orange-100/80 dark:border-slate-800 w-full">
                <div className="h-1.5 w-full rounded-full bg-orange-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#EA580C] transition-all"
                    style={{ width: `${summary.total > 0 ? Math.round((summary.yetToArrive / summary.total) * 100) : 0}%` }}
                  />
                </div>
              </div>
            </button>

            {/* 3. Vessel / Flight Already Arrived (Teal / Cyan) */}
            <button
              type="button"
              onClick={() => {
                setStageFilter(stageFilter === 'Arrived' ? 'All' : 'Arrived');
                setPage(1);
              }}
              className={`h-full flex flex-col justify-between text-left rounded-2xl border p-4 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md bg-gradient-to-br from-teal-50/80 via-white to-cyan-50/40 dark:from-slate-900 dark:via-slate-900 dark:to-teal-950/25 ${
                stageFilter === 'Arrived'
                  ? 'border-[#0D9488] ring-2 ring-[#0D9488]/25'
                  : 'border-teal-200/80 dark:border-slate-800 hover:border-[#0D9488]'
              }`}
            >
              <div className="space-y-2.5 w-full">
                <div className="flex items-start justify-between gap-2">
                  <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-teal-100 text-[#0D9488] dark:bg-teal-950/60 dark:text-teal-400 shrink-0">
                    <Anchor className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <KpiRadialGauge
                    pct={summary.total > 0 ? Math.round((summary.arrived / summary.total) * 100) : 0}
                    color="#0D9488"
                  />
                </div>
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Vessel / Flight Already Arrived
                  </div>
                  <div className="mt-1 text-2xl font-extrabold font-mono tabular-nums text-[#0D9488] dark:text-teal-400">
                    {summary.arrived}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                    Arrival completed
                  </div>
                </div>
              </div>
              <div className="pt-3 mt-3 border-t border-teal-100/80 dark:border-slate-800 w-full">
                <div className="h-1.5 w-full rounded-full bg-teal-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#0D9488] transition-all"
                    style={{ width: `${summary.total > 0 ? Math.round((summary.arrived / summary.total) * 100) : 0}%` }}
                  />
                </div>
              </div>
            </button>

            {/* 4. Out of TAT (Red) */}
            <button
              type="button"
              onClick={() => {
                setStageFilter(stageFilter === 'Job Out of TAT' ? 'All' : 'Job Out of TAT');
                setPage(1);
              }}
              className={`h-full flex flex-col justify-between text-left rounded-2xl border p-4 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md bg-gradient-to-br from-rose-50/85 via-white to-red-50/40 dark:from-slate-900 dark:via-slate-900 dark:to-rose-950/25 ${
                stageFilter === 'Job Out of TAT'
                  ? 'border-[#DC2626] ring-2 ring-[#DC2626]/25'
                  : 'border-rose-200/80 dark:border-slate-800 hover:border-[#DC2626]'
              }`}
            >
              <div className="space-y-2.5 w-full">
                <div className="flex items-start justify-between gap-2">
                  <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-rose-100 text-[#DC2626] dark:bg-rose-950/60 dark:text-rose-400 shrink-0">
                    <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10.5px] font-mono font-bold bg-rose-100 text-[#DC2626] dark:bg-rose-950/60 dark:text-rose-300">
                    {summary.total > 0 ? Math.round((summary.outOfTat / summary.total) * 100) : 0}%
                  </span>
                </div>
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Out of TAT
                  </div>
                  <div className="mt-1 text-2xl font-extrabold font-mono tabular-nums text-[#DC2626] dark:text-rose-400">
                    {summary.outOfTat}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                    Jobs requiring immediate attention
                  </div>
                </div>
              </div>
              <div className="pt-3 mt-3 border-t border-rose-100/80 dark:border-slate-800 w-full">
                <div className="h-1.5 w-full rounded-full bg-rose-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#DC2626] transition-all"
                    style={{ width: `${summary.total > 0 ? Math.round((summary.outOfTat / summary.total) * 100) : 0}%` }}
                  />
                </div>
              </div>
            </button>

            {/* 5. In TAT (Green) */}
            <button
              type="button"
              onClick={() => {
                setStageFilter(stageFilter === 'Job In TAT' ? 'All' : 'Job In TAT');
                setPage(1);
              }}
              className={`h-full flex flex-col justify-between text-left rounded-2xl border p-4 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md bg-gradient-to-br from-emerald-50/80 via-white to-green-50/40 dark:from-slate-900 dark:via-slate-900 dark:to-emerald-950/25 ${
                stageFilter === 'Job In TAT'
                  ? 'border-[#16A34A] ring-2 ring-[#16A34A]/25'
                  : 'border-emerald-200/80 dark:border-slate-800 hover:border-[#16A34A]'
              }`}
            >
              <div className="space-y-2.5 w-full">
                <div className="flex items-start justify-between gap-2">
                  <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-emerald-100 text-[#16A34A] dark:bg-emerald-950/60 dark:text-emerald-400 shrink-0">
                    <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10.5px] font-mono font-bold bg-emerald-100 text-[#16A34A] dark:bg-emerald-950/60 dark:text-emerald-300">
                    {summary.total > 0 ? Math.round((summary.inTat / summary.total) * 100) : 0}%
                  </span>
                </div>
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    In TAT
                  </div>
                  <div className="mt-1 text-2xl font-extrabold font-mono tabular-nums text-[#16A34A] dark:text-emerald-400">
                    {summary.inTat}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                    Jobs within target SLA
                  </div>
                </div>
              </div>
              <div className="pt-3 mt-3 border-t border-emerald-100/80 dark:border-slate-800 w-full">
                <div className="h-1.5 w-full rounded-full bg-emerald-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#16A34A] transition-all"
                    style={{ width: `${summary.total > 0 ? Math.round((summary.inTat / summary.total) * 100) : 0}%` }}
                  />
                </div>
              </div>
            </button>

            {/* 6. Completed (Billing Done) (Purple) */}
            <button
              type="button"
              onClick={() => {
                setStageFilter(stageFilter === 'Completed Billing' ? 'All' : 'Completed Billing');
                setPage(1);
              }}
              className={`h-full flex flex-col justify-between text-left rounded-2xl border p-4 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md bg-gradient-to-br from-violet-50/80 via-white to-purple-50/40 dark:from-slate-900 dark:via-slate-900 dark:to-violet-950/25 ${
                stageFilter === 'Completed Billing'
                  ? 'border-[#7C3AED] ring-2 ring-[#7C3AED]/25'
                  : 'border-violet-200/80 dark:border-slate-800 hover:border-[#7C3AED]'
              }`}
            >
              <div className="space-y-2.5 w-full">
                <div className="flex items-start justify-between gap-2">
                  <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-violet-100 text-[#7C3AED] dark:bg-violet-950/60 dark:text-violet-400 shrink-0">
                    <FileCheck className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <KpiRadialGauge
                    pct={summary.total > 0 ? Math.round((summary.completed / summary.total) * 100) : 0}
                    color="#7C3AED"
                  />
                </div>
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Completed (Billing Done)
                  </div>
                  <div className="mt-1 text-2xl font-extrabold font-mono tabular-nums text-[#7C3AED] dark:text-violet-400">
                    {summary.completed}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                    Operational activities and billing completed
                  </div>
                </div>
              </div>
              <div className="pt-3 mt-3 border-t border-violet-100/80 dark:border-slate-800 w-full space-y-1.5">
                <div className="text-[10.5px] font-mono font-semibold text-violet-700 dark:text-violet-300 truncate">
                  {formatINR(summary.invTotal)} invoiced
                </div>
                <div className="h-1.5 w-full rounded-full bg-violet-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#7C3AED] transition-all"
                    style={{ width: `${summary.total > 0 ? Math.round((summary.completed / summary.total) * 100) : 0}%` }}
                  />
                </div>
              </div>
            </button>
          </section>

          {/* Import Primary & Operational Reconciliation Strip */}
          <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60 px-3.5 py-2 text-[11px] text-slate-600 dark:text-slate-400 flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="font-semibold text-slate-800 dark:text-slate-200">Import KPI Reconciliation:</span>{' '}
              <strong>Total ({summary.total})</strong> = <strong className="text-[#7C3AED] dark:text-violet-400">Completed ({summary.completed})</strong> +{' '}
              <strong className="text-[#DC2626] dark:text-rose-400">Out of TAT ({summary.outOfTat})</strong> +{' '}
              <strong className="text-[#16A34A] dark:text-emerald-400">In TAT ({summary.inTat})</strong> +{' '}
              <button
                type="button"
                onClick={() => {
                  setStageFilter(stageFilter === 'Pending Check Dates' ? 'All' : 'Pending Check Dates');
                  setPage(1);
                }}
                className={`font-semibold underline-offset-2 hover:underline ${
                  stageFilter === 'Pending Check Dates' ? 'text-blue-700 dark:text-blue-400 underline' : 'text-amber-700 dark:text-amber-400'
                }`}
              >
                Pending / Check Dates ({summary.pendingCheckDates})
              </button>
              <span className="mx-1.5 text-slate-400">|</span>
              <span>
                Arrival Split: <strong className="text-[#EA580C] dark:text-orange-400">Live Jobs ({summary.yetToArrive})</strong> +{' '}
                <strong className="text-[#0D9488] dark:text-teal-400">Arrived ({summary.arrived})</strong> = {summary.total}
              </span>
            </div>
            {(blankJobNoRecords.length > 0 || duplicateCount > 0) && (
              <span className="text-[10.5px] font-mono text-amber-700 dark:text-amber-400">
                Excludes {blankJobNoRecords.length} blank-Job-No{duplicateCount > 0 ? ` & ${duplicateCount} duplicate` : ''} row(s)
              </span>
            )}
          </div>

          {/* IMPORT KPI GRAPHS SECTION: GRAPH 1 (ARRIVAL) & GRAPH 2 (TAT PERFORMANCE) */}
          <section
            id="import-kpi-graphs"
            aria-label="Import KPI Graphs"
            className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-stretch"
          >
            {/* Graph 1 – Import Arrival Analysis */}
            <div
              id="import-kpi-arrival-graph"
              className="min-w-0 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs p-4 sm:p-5 flex flex-col justify-between gap-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-[#10254A] dark:text-slate-100">
                    Graph 1 · Import Arrival Analysis
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Live Jobs vs Arrived Jobs across {summary.total} matching Import jobs
                  </p>
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-teal-50 text-[#0D9488] border border-teal-200/80 dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-800">
                  {summary.total > 0 ? Math.round((summary.arrived / summary.total) * 100) : 0}% Arrived
                </span>
              </div>
              <KpiDonutChart
                centerLabel="Total Import Jobs"
                totalValue={summary.total}
                activeId={stageFilter === 'Yet to Arrive' || stageFilter === 'Arrived' ? stageFilter : null}
                onSelect={(id) => {
                  setStageFilter((prev) => (prev === id ? 'All' : id));
                  setPage(1);
                }}
                ariaLabel="Import Arrival Analysis Donut Chart"
                segments={[
                  { id: 'Yet to Arrive', label: 'Live Jobs', count: summary.yetToArrive, color: '#2563EB' },
                  { id: 'Arrived', label: 'Arrived Jobs', count: summary.arrived, color: '#0D9488' },
                ]}
              />
            </div>

            {/* Graph 2 – Import TAT Performance */}
            <div
              id="import-kpi-tat-graph"
              className="min-w-0 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs p-4 sm:p-5 flex flex-col justify-between gap-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-[#10254A] dark:text-slate-100">
                    Graph 2 · Import TAT Performance
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Reconciled primary classification ({summary.completed + summary.outOfTat + summary.inTat + summary.pendingCheckDates} of {summary.total} Total Jobs)
                  </p>
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-emerald-50 text-[#16A34A] border border-emerald-200/80 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800">
                  SLA Compliance: {summary.jobSlaCompliancePct}%
                </span>
              </div>
              <KpiDonutChart
                centerLabel="Total Jobs"
                totalValue={summary.total}
                activeId={
                  stageFilter === 'Job Out of TAT' ||
                  stageFilter === 'Job In TAT' ||
                  stageFilter === 'Completed Billing' ||
                  stageFilter === 'Pending Check Dates'
                    ? stageFilter
                    : null
                }
                onSelect={(id) => {
                  setStageFilter((prev) => (prev === id ? 'All' : id));
                  setPage(1);
                }}
                ariaLabel="Import TAT Performance Donut Chart"
                segments={[
                  { id: 'Job Out of TAT', label: 'Out of TAT', count: summary.outOfTat, color: '#DC2626' },
                  { id: 'Job In TAT', label: 'In TAT', count: summary.inTat, color: '#16A34A' },
                  { id: 'Completed Billing', label: 'Completed', count: summary.completed, color: '#7C3AED' },
                  { id: 'Pending Check Dates', label: 'Pending / Check Dates', count: summary.pendingCheckDates, color: '#64748B' },
                ]}
              />
            </div>
          </section>

          {/* 4. MONTHLY / WEEKLY / DAILY JOB TRENDS GRAPH */}
          <section
            id="import-trends"
            aria-label="Monthly Weekly Daily Import Job Trends"
            className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs p-4 sm:p-5 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Import Volume Trends ({trendGranularity === 'monthly' ? 'Monthly' : trendGranularity === 'weekly' ? 'Weekly' : 'Daily'})
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {filtered.length} matching Import job(s) across {trendData.length} {trendGranularity === 'monthly' ? 'month(s)' : trendGranularity === 'weekly' ? 'ISO week(s)' : 'day(s)'}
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
            <MonthlyJobTrendsChart data={trendData} lockedSeries="import" />
          </section>

          {/* 5 & 6. DESKTOP BALANCED ROW: VESSEL / FLIGHT ARRIVAL ANALYSIS + IMPORT TAT ANALYSIS */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
            {/* 5. VESSEL / FLIGHT ARRIVAL ANALYSIS */}
            <section
              id="import-arrival-analysis"
              aria-label="Vessel / Flight Arrival Analysis"
              className="xl:col-span-5 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs p-4 sm:p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-400">
                      <Ship className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <div>
                      <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Vessel / Flight Arrival Analysis</h2>
                      <p className="text-[11px] text-slate-500">Click any arrival milestone card to filter jobs</p>
                    </div>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200/80 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800">
                    Arrival: {summary.total > 0 ? Math.round((summary.arrived / summary.total) * 100) : 0}%
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  {[
                    {
                      key: 'Yet to Arrive',
                      title: 'Live Jobs',
                      count: summary.yetToArrive,
                      pct: summary.total > 0 ? Math.round((summary.yetToArrive / summary.total) * 100) : 0,
                      sub: 'Pre-arrival / in transit',
                      accent: 'text-blue-700 dark:text-blue-400',
                      borderActive: 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40 ring-1 ring-blue-500/40',
                    },
                    {
                      key: 'Arrived',
                      title: 'Already Arrived',
                      count: summary.arrived,
                      pct: summary.total > 0 ? Math.round((summary.arrived / summary.total) * 100) : 0,
                      sub: 'Arrival / BOE / OOC / Delv',
                      accent: 'text-indigo-700 dark:text-indigo-400',
                      borderActive: 'border-indigo-600 bg-indigo-50/70 dark:bg-indigo-950/40 ring-1 ring-indigo-500/40',
                    },
                    {
                      key: 'On Arrival Jobs',
                      title: 'Arrived · Unbilled',
                      count: summary.onArrivalUnbilled,
                      pct: summary.total > 0 ? Math.round((summary.onArrivalUnbilled / summary.total) * 100) : 0,
                      sub: 'Awaiting billing closure',
                      accent: 'text-amber-700 dark:text-amber-400',
                      borderActive: 'border-amber-600 bg-amber-50/70 dark:bg-amber-950/40 ring-1 ring-amber-500/40',
                    },
                    {
                      key: 'Completed Billing',
                      title: 'Completed & Billed',
                      count: summary.completed,
                      pct: summary.total > 0 ? Math.round((summary.completed / summary.total) * 100) : 0,
                      sub: formatINR(summary.invTotal),
                      accent: 'text-emerald-700 dark:text-emerald-400',
                      borderActive: 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/40 ring-1 ring-emerald-500/40',
                    },
                  ].map((card) => (
                    <button
                      key={card.key}
                      type="button"
                      onClick={() => {
                        setStageFilter(stageFilter === card.key ? 'All' : card.key);
                        setPage(1);
                      }}
                      className={`p-3 rounded-xl border text-left transition-all ${
                        stageFilter === card.key
                          ? card.borderActive
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 hover:border-blue-400 hover:bg-white dark:hover:bg-slate-900'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="truncate font-medium">{card.title}</span>
                        <span className="font-mono font-semibold">{card.pct}%</span>
                      </div>
                      <div className={`mt-1 text-xl font-bold font-mono tabular-nums ${card.accent}`}>{card.count}</div>
                      <div className="mt-0.5 text-[11px] text-slate-500 truncate">{card.sub}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center justify-between text-[11px] text-slate-500 mb-1.5">
                  <span>Live Jobs ({summary.yetToArrive}) vs Arrived ({summary.arrived})</span>
                  <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">{summary.total} Total</span>
                </div>
                <div className="h-2 w-full rounded-full bg-blue-100 dark:bg-slate-800 overflow-hidden flex">
                  <div
                    className="h-full bg-indigo-600 transition-all"
                    style={{ width: `${summary.total > 0 ? Math.round((summary.arrived / summary.total) * 100) : 0}%` }}
                  />
                </div>
              </div>
            </section>

            {/* 6. IMPORT TAT ANALYSIS */}
            <section
              id="import-tat-analysis"
              aria-label="Import TAT Analysis"
              className="xl:col-span-7 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs p-4 sm:p-5 flex flex-col justify-between gap-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400">
                    <Clock className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Import TAT Analysis (Target SLA ≤ {tatConfig?.overallImportTargetDays || 8} Days)
                    </h2>
                    <p className="text-[11px] text-slate-500">
                      On-time clearance &amp; handoff compliance across {summary.total} matching jobs
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800 font-semibold">
                    SLA Compliance: {summary.jobSlaCompliancePct}%
                  </span>
                  {summary.avgImportTatDays !== null && (
                    <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700">
                      Avg TAT: {summary.avgImportTatDays}d
                    </span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">Import Clearance TAT Breakdown</div>
                  <HorizontalBarList
                    items={[
                      { id: 'Within TAT', label: 'Within TAT', value: summary.within, displayValue: `${summary.within} jobs`, color: '#10B981' },
                      { id: 'Delayed', label: 'Delayed (Out of TAT)', value: summary.delayed, displayValue: `${summary.delayed} jobs`, color: '#EF4444' },
                      { id: 'Pending', label: 'Pending Evaluation', value: summary.pending, displayValue: `${summary.pending} jobs`, color: '#F59E0B' },
                      ...(summary.checkDates > 0
                        ? [{ id: 'Check Dates', label: 'Check Dates', value: summary.checkDates, displayValue: `${summary.checkDates} jobs`, color: '#64748B' }]
                        : []),
                    ]}
                    activeId={tatFilter !== 'All' ? tatFilter : null}
                    onSelectItem={(item) => {
                      setTatFilter((prev) => (prev === item.id ? 'All' : item.id));
                      setPage(1);
                    }}
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  {[
                    {
                      label: 'Job SLA · In TAT',
                      val: summary.inTat,
                      active: stageFilter === 'Job In TAT',
                      onClick: () => {
                        setStageFilter(stageFilter === 'Job In TAT' ? 'All' : 'Job In TAT');
                        setPage(1);
                      },
                      tone: 'text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/20',
                    },
                    {
                      label: 'Job SLA · Out of TAT',
                      val: summary.outOfTat,
                      active: stageFilter === 'Job Out of TAT',
                      onClick: () => {
                        setStageFilter(stageFilter === 'Job Out of TAT' ? 'All' : 'Job Out of TAT');
                        setPage(1);
                      },
                      tone: 'text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-900/60 bg-rose-50/40 dark:bg-rose-950/20',
                    },
                    {
                      label: 'Import TAT · Within',
                      val: summary.within,
                      active: tatFilter === 'Within TAT',
                      onClick: () => {
                        setTatFilter(tatFilter === 'Within TAT' ? 'All' : 'Within TAT');
                        setPage(1);
                      },
                      tone: 'text-emerald-700 dark:text-emerald-400 border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40',
                    },
                    {
                      label: 'Import TAT · Delayed',
                      val: summary.delayed,
                      active: tatFilter === 'Delayed',
                      onClick: () => {
                        setTatFilter(tatFilter === 'Delayed' ? 'All' : 'Delayed');
                        setPage(1);
                      },
                      tone: 'text-rose-600 dark:text-rose-400 border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40',
                    },
                  ].map((t) => (
                    <button
                      key={t.label}
                      type="button"
                      onClick={t.onClick}
                      className={`p-3 rounded-xl border text-left transition-all ${
                        t.active ? 'ring-2 ring-blue-500 bg-blue-50/60 dark:bg-blue-950/30' : 'hover:border-blue-400'
                      } ${t.tone}`}
                    >
                      <div className="text-[11px] font-medium text-slate-600 dark:text-slate-400">{t.label}</div>
                      <div className="mt-1 text-xl font-bold font-mono tabular-nums">{t.val}</div>
                    </button>
                  ))}
                </div>
              </div>
            </section>
          </div>

          {/* 7. ARRIVAL / SLA STAGE DISTRIBUTION */}
          <section
            id="import-sla-stages"
            aria-label="Arrival / SLA Stage Distribution"
            className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs p-4 sm:p-5 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Arrival / SLA Stage Distribution</h2>
                  <p className="text-[11px] text-slate-500">Click any stage bar below to isolate those Import jobs</p>
                </div>
              </div>
              {stageFilter !== 'All' && (
                <button
                  type="button"
                  onClick={() => {
                    setStageFilter('All');
                    setPage(1);
                  }}
                  className="text-xs font-medium text-blue-600 hover:underline"
                >
                  Show All Stages
                </button>
              )}
            </div>
            <HorizontalBarList
              items={[
                { id: 'Yet to Arrive', label: 'Live Jobs', value: summary.yetToArrive, displayValue: `${summary.yetToArrive} jobs`, color: '#2563EB' },
                { id: 'Arrived', label: 'Vessel / Flight Already Arrived', value: summary.arrived, displayValue: `${summary.arrived} jobs`, color: '#4F46E5' },
                { id: 'On Arrival Jobs', label: 'On Arrival (Incomplete)', value: summary.onArrivalUnbilled, displayValue: `${summary.onArrivalUnbilled} jobs`, color: '#F59E0B' },
                { id: 'Job In TAT', label: 'In TAT (Active Within SLA)', value: summary.inTat, displayValue: `${summary.inTat} jobs`, color: '#10B981' },
                { id: 'Job Out of TAT', label: 'Out of TAT (Active SLA Breached)', value: summary.outOfTat, displayValue: `${summary.outOfTat} jobs`, color: '#EF4444' },
                { id: 'Pending Check Dates', label: 'Pending / Check Dates', value: summary.pendingCheckDates, displayValue: `${summary.pendingCheckDates} jobs`, color: '#64748B' },
                { id: 'Completed Billing', label: 'Completed (Ops & Billing Done)', value: summary.completed, displayValue: `${summary.completed} jobs`, color: '#059669' },
              ]}
              activeId={stageFilter !== 'All' ? stageFilter : null}
              onSelectItem={(item) => {
                setStageFilter((prev) => (prev === item.id ? 'All' : item.id));
                setPage(1);
              }}
            />
          </section>

          {/* 8. ARRIVAL / SLA & OPERATIONAL ANALYSIS CONTINUES (Import DSR Tracking lives strictly in separate DSR tab) */}

          {/* 9 & 10. DESKTOP 2-COLUMN ROW: CONSIGNEE-WISE + BILLING PARTY-WISE ANALYSIS */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-stretch">
            {/* 9. CONSIGNEE-WISE JOB ANALYSIS */}
            <section
              id="import-consignee-analysis"
              aria-label="Consignee-wise Job Analysis"
              className="min-w-0 rounded-2xl border border-blue-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs p-4 sm:p-5 flex flex-col gap-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-400">
                    <Users className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Consignee-wise Job Analysis</h2>
                    <p className="text-[11px] text-slate-500">Customer → Ocean/Air · FCL/LCL · 20&apos;/40&apos; · Live/Arr/Done</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
                    {operationalMatrix.consigneeRows.length} consignees
                  </span>
                  {operationalMatrix.consigneeRows.length > 10 && (
                    <button
                      type="button"
                      onClick={() => setShowAllConsignees((v) => !v)}
                      className="px-2.5 py-1 rounded-md text-xs font-semibold bg-blue-50 text-blue-700 hover:bg-blue-100 dark:bg-blue-950/50 dark:text-blue-300 transition-colors"
                    >
                      {showAllConsignees ? 'Show Top 10' : `Show All (${operationalMatrix.consigneeRows.length})`}
                    </button>
                  )}
                </div>
              </div>
              {operationalMatrix.consigneeRows.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 text-center">No Consignee data matches active filters.</p>
              ) : (
                <div className="max-h-72 overflow-y-auto overflow-x-auto flex-1">
                  <table className="w-full text-left border-collapse text-xs min-w-[540px]">
                    <thead className="bg-slate-50 dark:bg-slate-950/60 text-[10.5px] text-slate-500 uppercase sticky top-0">
                      <tr>
                        <th className="py-2 px-2">Consignee</th>
                        <th className="py-2 px-2 text-right">Jobs</th>
                        <th className="py-2 px-2 text-right">Ocean / Air</th>
                        <th className="py-2 px-2 text-right">FCL / LCL</th>
                        <th className="py-2 px-2 text-right">20&apos; / 40&apos;</th>
                        <th className="py-2 px-2 text-right">Live / Arr · Done</th>
                        <th className="py-2 px-2 text-right">Invoiced</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {(showAllConsignees ? operationalMatrix.consigneeRows : operationalMatrix.consigneeRows.slice(0, 10)).map((r) => (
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
                            {r.ocean}O / {r.air}A
                          </td>
                          <td className="py-1.5 px-2 text-right font-mono text-slate-600 dark:text-slate-300">
                            {r.fcl}F / {r.lcl}L
                          </td>
                          <td className="py-1.5 px-2 text-right font-mono text-slate-600 dark:text-slate-300">
                            {r.size20} / {r.size40}
                          </td>
                          <td className="py-1.5 px-2 text-right font-mono">
                            <span className="text-blue-700 dark:text-blue-400">{r.live}</span>/
                            <span className="text-amber-700 dark:text-amber-400">{r.onArrival}</span> ·{' '}
                            <span className="text-emerald-700 dark:text-emerald-400 font-bold">{r.completed}</span>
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

            {/* 10. BILLING PARTY-WISE JOB ANALYSIS */}
            <section
              id="import-billing-party-analysis"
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
                    <p className="text-[11px] text-slate-500">Consignee → Billing Party distribution from active filtered jobs</p>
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
                        <th className="py-2 px-2">Consignee</th>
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
                          <td className="py-1.5 px-2 max-w-[160px] truncate text-slate-800 dark:text-slate-200" title={r.consignee}>
                            {r.consignee}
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

          {/* 11 & 12. DESKTOP BALANCED ROW: SUPPLIER-WISE + MODE AND LOAD / CONTAINER ANALYSIS */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
            {/* 11. SUPPLIER-WISE ANALYSIS */}
            <section
              id="import-supplier-analysis"
              aria-label="Supplier-wise Analysis"
              className="xl:col-span-5 min-w-0 rounded-2xl border border-cyan-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs p-4 sm:p-5 flex flex-col justify-between gap-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-cyan-50 text-cyan-700 dark:bg-cyan-950/60 dark:text-cyan-400">
                    <Factory className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Supplier-wise Analysis</h2>
                    <p className="text-[11px] text-slate-500">Assigned overseas Supplier → Consignee breakdown</p>
                  </div>
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-cyan-50 text-cyan-700 dark:bg-cyan-950/60 dark:text-cyan-300">
                  {operationalMatrix.assignedSupplierRows.length} assigned · {filtered.length - operationalMatrix.assignedSupplierJobs} unassigned
                </span>
              </div>
              {operationalMatrix.assignedSupplierRows.length === 0 ? (
                <div className="rounded-xl border border-dashed border-cyan-200 dark:border-slate-700 bg-cyan-50/40 dark:bg-slate-950/40 p-4 text-xs text-slate-600 dark:text-slate-300 flex-1 flex flex-col justify-center gap-3">
                  <p className="leading-relaxed">
                    No assigned Supplier values exist in the <strong>{filtered.length}</strong> matching Import job(s) (Supplier column is unassigned in the source CSV).
                  </p>
                  {supplierFilter !== '(Unassigned)' && filtered.length > 0 && (
                    <div>
                      <button
                        type="button"
                        onClick={() => {
                          setSupplierFilter('(Unassigned)');
                          setPage(1);
                        }}
                        className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-cyan-300 dark:border-cyan-800 bg-white dark:bg-slate-900 text-cyan-800 dark:text-cyan-300 hover:bg-cyan-50 shadow-2xs transition-colors"
                      >
                        Filter Unassigned in CSV
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="max-h-64 overflow-y-auto overflow-x-auto flex-1">
                  <table className="w-full text-left border-collapse text-xs min-w-[400px]">
                    <thead className="bg-slate-50 dark:bg-slate-950/60 text-[10.5px] text-slate-500 uppercase sticky top-0">
                      <tr>
                        <th className="py-2 px-2">Supplier</th>
                        <th className="py-2 px-2">Consignee</th>
                        <th className="py-2 px-2 text-right">Jobs</th>
                        <th className="py-2 px-2 text-right">Ocean / Air</th>
                        <th className="py-2 px-2 text-right">Done</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {operationalMatrix.assignedSupplierRows.map((r) => (
                        <tr
                          key={`${r.supKey}-${r.custKey}`}
                          onClick={() => {
                            setSupplierFilter((p) => (normalizePartyKey(p) === r.supKey ? 'All' : r.supKey));
                            setPage(1);
                          }}
                          className={`cursor-pointer transition-colors hover:bg-cyan-50/50 dark:hover:bg-slate-800/60 ${
                            normalizePartyKey(supplierFilter) === r.supKey
                              ? 'bg-cyan-50/70 dark:bg-cyan-950/30 font-semibold'
                              : ''
                          }`}
                        >
                          <td className="py-1.5 px-2 max-w-[150px] truncate text-cyan-700 dark:text-cyan-300 font-medium" title={r.supplier}>
                            {r.supplier}
                          </td>
                          <td className="py-1.5 px-2 max-w-[150px] truncate text-slate-800 dark:text-slate-200" title={r.consignee}>
                            → {r.consignee}
                          </td>
                          <td className="py-1.5 px-2 text-right font-mono font-bold text-slate-900 dark:text-slate-100">{r.total}</td>
                          <td className="py-1.5 px-2 text-right font-mono text-slate-600 dark:text-slate-300">
                            {r.ocean}O / {r.air}A
                          </td>
                          <td className="py-1.5 px-2 text-right font-mono text-emerald-700 dark:text-emerald-400 font-semibold">
                            {r.completed}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* 12. MODE AND LOAD / CONTAINER ANALYSIS */}
            <section
              id="import-mode-load-analysis"
              aria-label="Mode and Load / Container Analysis"
              className="xl:col-span-7 min-w-0 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs p-4 sm:p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Mode and Load / Container Analysis</h2>
                <p className="text-[11px] text-slate-500">
                  {summary.unclassifiedMode > 0
                    ? `${summary.unclassifiedMode} CSV rows omit Ocean/Air mode; click any mode bar or FCL / LCL / Air / 20' / 40' badge to filter live.`
                    : 'Click any mode bar or load/container badge to filter live.'}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                <HorizontalBarList
                  items={[
                    { id: 'Ocean', label: 'Ocean', value: summary.oceanCount, displayValue: `${summary.oceanCount} jobs`, color: '#0F295C' },
                    { id: 'Air', label: 'Air', value: summary.airCount, displayValue: `${summary.airCount} jobs`, color: '#2563EB' },
                    ...(summary.unclassifiedMode > 0
                      ? [{ id: 'Unclassified', label: 'Mode Not Captured in CSV', value: summary.unclassifiedMode, displayValue: `${summary.unclassifiedMode} jobs`, color: '#94A3B8' }]
                      : []),
                  ]}
                  activeId={modeFilter !== 'All' ? modeFilter : null}
                  onSelectItem={(item) => {
                    setModeFilter((prev) => (prev === item.id ? 'All' : item.id));
                    setPage(1);
                  }}
                />

                <div className="space-y-2.5">
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">Load &amp; Container Split</div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {[
                      { key: 'FCL', label: 'FCL', val: summary.fclCount, active: shipmentTypeFilter === 'FCL', onClick: () => setShipmentTypeFilter((p) => (p === 'FCL' ? 'All' : 'FCL')) },
                      { key: 'LCL', label: 'LCL', val: summary.lclCount, active: shipmentTypeFilter === 'LCL', onClick: () => setShipmentTypeFilter((p) => (p === 'LCL' ? 'All' : 'LCL')) },
                      { key: 'Air', label: 'Air', val: summary.airLoadCount, active: shipmentTypeFilter === 'Air', onClick: () => setShipmentTypeFilter((p) => (p === 'Air' ? 'All' : 'Air')) },
                      { key: "20'", label: "20'", val: summary.size20Count, active: containerFilter === "20'", onClick: () => setContainerFilter((p) => (p === "20'" ? 'All' : "20'")) },
                      { key: "40'", label: "40'", val: summary.size40Count, active: containerFilter === "40'", onClick: () => setContainerFilter((p) => (p === "40'" ? 'All' : "40'")) },
                    ].map((chip) => (
                      <button
                        key={chip.key}
                        type="button"
                        onClick={() => {
                          chip.onClick();
                          setPage(1);
                        }}
                        className={`p-2.5 rounded-xl border text-left transition-all ${
                          chip.active
                            ? 'bg-blue-700 text-white border-blue-700 shadow-xs'
                            : 'bg-slate-50/70 dark:bg-slate-950 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-blue-400 hover:bg-white dark:hover:bg-slate-900'
                        }`}
                      >
                        <div className={`text-[11px] font-medium ${chip.active ? 'text-blue-100' : 'text-slate-500 dark:text-slate-400'}`}>
                          {chip.label}
                        </div>
                        <div className="text-lg font-bold font-mono tabular-nums">{chip.val}</div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </section>
          </div>

          {/* 13 & 14. DESKTOP BALANCED ROW: EXECUTIVE-WISE JOB ANALYSIS + JOB STATUS DISTRIBUTION */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
            {/* 13. EXECUTIVE-WISE JOB ANALYSIS */}
            <section
              id="import-executive-analysis"
              aria-label="Executive-wise Job Analysis"
              className="xl:col-span-7 min-w-0 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs p-4 sm:p-5 flex flex-col gap-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Executive-wise Job Analysis</h2>
                  <p className="text-[11px] text-slate-500">Click any Executive row to filter all Import KPIs, charts &amp; registers</p>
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
                        <th className="py-2 px-2.5 text-right">Ocean / Air</th>
                        <th className="py-2 px-2.5 text-right">Live / Arrived</th>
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
                            {r.ocean}O / {r.air}A
                          </td>
                          <td className="py-2 px-2.5 text-right font-mono text-slate-600 dark:text-slate-300">
                            {r.live} / {r.arrived}
                          </td>
                          <td className="py-2 px-2.5 text-right font-mono">
                            <span className="text-emerald-700 dark:text-emerald-400 font-semibold">{r.inTat}</span> /{' '}
                            <span className="text-rose-600 dark:text-rose-400 font-semibold">{r.outTat}</span>
                          </td>
                          <td className="py-2 px-2.5 text-right font-mono text-emerald-700 dark:text-emerald-400 font-semibold">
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

            {/* 14. JOB STATUS DISTRIBUTION */}
            <section
              id="import-status-distribution"
              aria-label="Job Status Distribution"
              className="xl:col-span-5 min-w-0 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs p-4 sm:p-5 flex flex-col justify-between gap-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Import Job Status Distribution</h2>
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
          </div>

          {/* 15. REMAINING EXISTING IMPORT REPORTS & VISUALIZATIONS */}
          {/* 15A. Consignee KPI / KRI Shipment Mix & TAT Matrix + Operational Breakdown Summary */}
          <section
            id="import-kri-matrix"
            aria-label="Import Operational Reports"
            className="rounded-2xl border border-indigo-200/80 dark:border-slate-800 bg-gradient-to-br from-white via-slate-50/60 to-blue-50/30 dark:from-slate-900 dark:via-slate-900 dark:to-indigo-950/10 shadow-xs p-4 sm:p-5 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Import Operational Breakdown · Consignee KPI / KRI (Shipments · FCL · LCL · Air · TAT)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Live matrix computed from active {filtered.length} filtered Import jobs — click any account to drill down.
                </p>
              </div>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                {operationalMatrix.kriActiveRows.length} accounts
              </span>
            </div>
            {operationalMatrix.kriActiveRows.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">No KPI/KRI rows match active filters.</p>
            ) : (
              <div className="max-h-72 overflow-y-auto overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                <table className="w-full text-left border-collapse text-xs min-w-[520px]">
                  <thead className="bg-slate-50 dark:bg-slate-950/60 text-[10.5px] text-slate-500 uppercase sticky top-0">
                    <tr>
                      <th className="py-2 px-2.5">Consignee</th>
                      <th className="py-2 px-2.5 text-right">Shipments</th>
                      <th className="py-2 px-2.5 text-right">FCL</th>
                      <th className="py-2 px-2.5 text-right">LCL</th>
                      <th className="py-2 px-2.5 text-right">Air</th>
                      <th className="py-2 px-2.5 text-right">In / Out TAT</th>
                      <th className="py-2 px-2.5 text-right">Done</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {operationalMatrix.kriActiveRows.slice(0, 30).map((r) => (
                      <tr
                        key={r.key}
                        onClick={() => {
                          setCustomerFilter((p) => (normalizePartyKey(p) === r.key ? 'All' : r.key));
                          setPage(1);
                        }}
                        className="cursor-pointer hover:bg-emerald-50/50 dark:hover:bg-slate-800/60"
                      >
                        <td className="py-1.5 px-2.5 max-w-[200px] truncate font-medium text-slate-900 dark:text-slate-100" title={r.customer}>
                          {r.customer}
                        </td>
                        <td className="py-1.5 px-2.5 text-right font-mono font-bold text-slate-900 dark:text-slate-100">{r.total}</td>
                        <td className="py-1.5 px-2.5 text-right font-mono text-slate-600 dark:text-slate-300">{r.fcl}</td>
                        <td className="py-1.5 px-2.5 text-right font-mono text-slate-600 dark:text-slate-300">{r.lcl}</td>
                        <td className="py-1.5 px-2.5 text-right font-mono text-slate-600 dark:text-slate-300">{r.air}</td>
                        <td className="py-1.5 px-2.5 text-right font-mono">
                          <span className="text-emerald-700 dark:text-emerald-400 font-bold">{r.inTat}</span> /{' '}
                          <span className="text-rose-600 dark:text-rose-400 font-bold">{r.outTat}</span>
                        </td>
                        <td className="py-1.5 px-2.5 text-right font-mono text-emerald-700 dark:text-emerald-400 font-semibold">{r.completed}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* 15B. Out of TAT Priority Drill-Down */}
          {outOfTatJobs.length > 0 && (
            <section
              id="import-out-of-tat-priority"
              className="rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50/40 dark:bg-rose-950/20 p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <div>
                  <h2 className="text-sm font-semibold text-rose-900 dark:text-rose-200">
                    Out of TAT Immediate Attention ({summary.outOfTat} Import Jobs Exceeding {tatConfig?.overallImportTargetDays || 8}d SLA)
                  </h2>
                  <p className="text-xs text-rose-700/80 dark:text-rose-300/80">
                    Showing earliest/top breached arrivals awaiting billing or closure. Click any row to edit dates or remarks.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setStageFilter('Job Out of TAT');
                    setPage(1);
                  }}
                  className="px-2.5 py-1 text-xs font-medium rounded border border-rose-300 dark:border-rose-700 text-rose-800 dark:text-rose-200 bg-white dark:bg-slate-900 hover:bg-rose-50"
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
                    className="text-left px-3 py-1.5 rounded border border-rose-200 dark:border-rose-800 bg-white dark:bg-slate-900 text-xs hover:border-rose-400"
                  >
                    <span className="font-semibold text-rose-700 dark:text-rose-400">{j.jobNo}</span>{' '}
                    <span className="text-slate-600 dark:text-slate-400">· {j.customerName?.slice(0, 22)} ·</span>{' '}
                    <span className="font-mono font-semibold text-rose-700">{j.jobTatDays}d</span>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* 15C. Import Jobs Register Table */}
          <div id="import-register-table" className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
            {paginated.length === 0 ? (
              <EmptyState
                title="No Import jobs match your filters"
                description="Adjust search terms or date/status filters."
                actionLabel="Reset Filters"
                onAction={resetFilters}
              />
            ) : (
              <>
                {/* Mobile Card List (< 768px) */}
                <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
                  {paginated.map((j) => (
                    <div
                      key={j.id}
                      onClick={() => setSelectedJobModal(j)}
                      className="p-3.5 space-y-2 hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-xs font-mono font-bold text-blue-700 dark:text-blue-400">
                            {j.jobNo || '(Blank)'} · <span className="text-slate-500 font-normal">{formatDate(j.jobRefDate || j.jobDate, dateFmt)}</span>
                          </div>
                          <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                            {j.customerName || '—'}
                          </div>
                        </div>
                        <StatusLabel status={j.jobStatus} />
                      </div>
                      <div className="flex flex-wrap gap-1.5 text-[11px] text-slate-600 dark:text-slate-400">
                        {j.mode && (
                          <span className="px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 font-mono">
                            {[j.mode, j.shipmentType, j.containerSize].filter(Boolean).join(' · ')}
                          </span>
                        )}
                        {j.billingParty && j.billingParty !== j.customerName && (
                          <span>BP: {j.billingParty}</span>
                        )}
                        {j.supplierName && <span>Supplier: {j.supplierName}</span>}
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-1 text-xs">
                        <div className="flex items-center gap-2 font-mono text-[11px] text-slate-500">
                          <span>BOE: {j.boeNo || '—'}</span>
                          <span>TAT: {j.importTatDays !== null ? `${j.importTatDays}d` : '—'}</span>
                        </div>
                        <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                          {j.jobStatus !== 'Completed' && (
                            <button
                              type="button"
                              onClick={(e) => handleMarkJobCompleted(j, e)}
                              className="px-2 py-1 text-[11px] font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded"
                            >
                              ✓ Complete
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setSelectedJobModal(j)}
                            className="px-2 py-1 text-[11px] font-medium text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-800 rounded"
                          >
                            Inspect
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Desktop Register Table (>= 768px) */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[1260px]">
                    <thead className="bg-slate-50 dark:bg-slate-950/60">
                      <tr>
                        <SortableTh label="Job No" sortKey="jobNo" sortConfig={sortConfig} onSort={handleSort} />
                        <SortableTh label="Job Date" sortKey="jobRefDate" sortConfig={sortConfig} onSort={handleSort} />
                        <SortableTh label="Executive" sortKey="userName" sortConfig={sortConfig} onSort={handleSort} />
                        <SortableTh label="Customer (Consignee)" sortKey="customerName" sortConfig={sortConfig} onSort={handleSort} />
                        <SortableTh label="Mode / Load" sortKey="mode" sortConfig={sortConfig} onSort={handleSort} />
                        <SortableTh label="BOE NO / Date" sortKey="boeDate" sortConfig={sortConfig} onSort={handleSort} />
                        <SortableTh label="OOC Date" sortKey="oocDate" sortConfig={sortConfig} onSort={handleSort} />
                        <SortableTh label="Docs to A/c" sortKey="docsToAccountsDate" sortConfig={sortConfig} onSort={handleSort} />
                        <SortableTh label="Imp TAT" sortKey="importTatDays" sortConfig={sortConfig} onSort={handleSort} align="right" />
                        <SortableTh label="Import TAT Status" sortKey="importTatStatus" sortConfig={sortConfig} onSort={handleSort} />
                        <SortableTh label="Invoice / Status" sortKey="serviceInvoiceDate" sortConfig={sortConfig} onSort={handleSort} />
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
                            {formatDate(j.jobRefDate || j.jobDate, dateFmt)}
                          </td>
                          <td className={`${cellPad} whitespace-nowrap font-medium`}>{j.userName || '—'}</td>
                          <td className={`${cellPad} max-w-[220px] truncate`} title={j.customerName}>
                            <div className="font-medium text-slate-900 dark:text-slate-100 truncate">{j.customerName || '—'}</div>
                            {(j.billingParty && j.billingParty !== j.customerName) || j.supplierName ? (
                              <div className="text-[11px] text-slate-500 truncate">
                                {j.billingParty && j.billingParty !== j.customerName ? `BP: ${j.billingParty}` : ''}
                                {j.billingParty && j.billingParty !== j.customerName && j.supplierName ? ' · ' : ''}
                                {j.supplierName ? `Sup: ${j.supplierName}` : ''}
                              </div>
                            ) : null}
                          </td>
                          <td className={`${cellPad} whitespace-nowrap font-mono text-[11px]`}>
                            {j.mode ? (
                              <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                                {[j.mode, j.shipmentType, j.containerSize].filter(Boolean).join(' · ')}
                              </span>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                          <td className={`${cellPad} font-mono tabular-nums whitespace-nowrap`}>
                            <div>{j.boeNo || '—'}</div>
                            <div className="text-[11px] text-slate-500">
                              {j.boeDate ? formatDate(j.boeDate, dateFmt) : j.boeDateNote || '—'}
                            </div>
                          </td>
                          <td className={`${cellPad} font-mono tabular-nums whitespace-nowrap`}>
                            {formatDate(j.oocDate, dateFmt)}
                          </td>
                          <td className={`${cellPad} font-mono tabular-nums whitespace-nowrap`}>
                            {formatDate(j.docsToAccountsDate, dateFmt)}
                          </td>
                          <td className={`${cellPad} text-right font-mono tabular-nums whitespace-nowrap`}>
                            {j.importTatDays !== null ? `${j.importTatDays}d` : '—'}
                          </td>
                          <td className={`${cellPad} whitespace-nowrap`}>
                            <StatusLabel status={j.importTatStatus || 'Pending'} />
                          </td>
                          <td className={`${cellPad} whitespace-nowrap`}>
                            <StatusLabel status={j.jobStatus} />
                            {j.serviceInvoiceNo && (
                              <div className="text-[11px] font-mono text-slate-500 truncate max-w-[130px]">{j.serviceInvoiceNo}</div>
                            )}
                          </td>
                          <td className={`${cellPad} text-right font-mono tabular-nums whitespace-nowrap`}>
                            {j.invoiceAmount !== null ? formatINR(j.invoiceAmount) : '—'}
                          </td>
                          <td className={`${cellPad} text-right whitespace-nowrap`} onClick={(e) => e.stopPropagation()}>
                            <div className="inline-flex items-center gap-1">
                              {j.jobStatus !== 'Completed' && (
                                <button
                                  type="button"
                                  onClick={(e) => handleMarkJobCompleted(j, e)}
                                  className="inline-flex items-center px-2 py-1 text-[11px] font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded"
                                >
                                  ✓ Complete
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => setSelectedJobModal(j)}
                                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-blue-700 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 rounded"
                              >
                                <IconEye className="w-3.5 h-3.5" />
                                <span>Inspect</span>
                              </button>
                            </div>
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

      {/* Add Import Job Modal */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add Import Job"
        subtitle="Creates a new Import_KPI_2.0 record with duplicate Job No prevention."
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
                placeholder="e.g. 1650"
                className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Executive (User Name) *</label>
              <input
                required
                value={form.userName}
                onChange={(e) => setForm({ ...form, userName: e.target.value })}
                placeholder="e.g. Lokesh"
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
            <div className="sm:col-span-2">
              <label className="block font-medium mb-1">Customer Name (Consignee) *</label>
              <input
                required
                value={form.customerName}
                onChange={(e) => setForm({ ...form, customerName: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Billing Party</label>
              <input
                value={form.billingParty}
                onChange={(e) => setForm({ ...form, billingParty: e.target.value })}
                placeholder="Blank = same as Consignee"
                className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Supplier</label>
              <input
                value={form.supplierName}
                onChange={(e) => setForm({ ...form, supplierName: e.target.value })}
                placeholder="e.g. Royal"
                className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Mode</label>
              <select
                value={form.mode}
                onChange={(e) =>
                  setForm({
                    ...form,
                    mode: e.target.value,
                    shipmentType: e.target.value === 'Air' ? 'Air' : form.shipmentType === 'Air' ? 'FCL' : form.shipmentType,
                    containerSize: e.target.value === 'Air' ? 'Air' : form.containerSize === 'Air' ? "20'" : form.containerSize,
                  })
                }
                className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="Ocean">Ocean</option>
                <option value="Air">Air</option>
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">Load / Size</label>
              <div className="grid grid-cols-2 gap-1.5">
                <select
                  value={form.shipmentType}
                  onChange={(e) => setForm({ ...form, shipmentType: e.target.value })}
                  className="w-full px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  <option value="FCL">FCL</option>
                  <option value="LCL">LCL</option>
                  <option value="Air">Air</option>
                </select>
                <select
                  value={form.containerSize}
                  onChange={(e) => setForm({ ...form, containerSize: e.target.value })}
                  className="w-full px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  <option value="20'">20&apos;</option>
                  <option value="40'">40&apos;</option>
                  <option value="Air">Air</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block font-medium mb-1">Arrival Date</label>
              <input
                type="date"
                value={form.arrivalDate}
                onChange={(e) => setForm({ ...form, arrivalDate: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Doc Rec Date</label>
              <input
                type="date"
                value={form.docRecDate}
                onChange={(e) => setForm({ ...form, docRecDate: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">BOE NO</label>
              <input
                value={form.boeNo}
                onChange={(e) => setForm({ ...form, boeNo: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">BOE Date</label>
              <input
                type="date"
                value={form.boeDate}
                onChange={(e) => setForm({ ...form, boeDate: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">OOC Date</label>
              <input
                type="date"
                value={form.oocDate}
                onChange={(e) => setForm({ ...form, oocDate: e.target.value })}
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
              <label className="block font-medium mb-1">Service Invoice No</label>
              <input
                value={form.serviceInvoiceNo}
                onChange={(e) => setForm({ ...form, serviceInvoiceNo: e.target.value })}
                placeholder="Optional"
                className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Service Invoice Date</label>
              <input
                type="date"
                value={form.serviceInvoiceDate}
                onChange={(e) => setForm({ ...form, serviceInvoiceDate: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Status Override</label>
              <select
                value={form.manualStatus}
                onChange={(e) => setForm({ ...form, manualStatus: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="">Auto from Dates</option>
                <option value="Completed">Completed</option>
                <option value="In Progress">In Progress</option>
                <option value="Customs Pending">Customs Pending</option>
                <option value="Delayed">Delayed</option>
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">Remarks</label>
              <input
                value={form.remarks}
                onChange={(e) => setForm({ ...form, remarks: e.target.value })}
                placeholder="e.g. Inbond / Exbond / Amendment"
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
              Create Import Job
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
