import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Anchor,
  Award,
  BarChart3,
  BriefcaseBusiness,
  Building2,
  CheckCircle2,
  Clock,
  FileCheck,
  FileDown,
  FileSpreadsheet,
  Filter,
  IndianRupee,
  PieChart,
  Plane,
  Receipt,
  ShieldCheck,
  Ship,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { PageHeader, PaginationBar, SortableTh, StatusLabel, EmptyState } from '../components/CommonUI.jsx';
import KpiCard from '../components/KpiCard.jsx';
import { HorizontalBarList, KpiDonutChart } from '../components/Charts.jsx';
import { KpiTrendLineChart } from '../components/KpiKraCharts.jsx';
import { IconDownload, IconSearch } from '../components/Icons.jsx';
import { computeExecutiveKraRows } from '../utils/calculations.js';
import { exportToCsv, formatDate, formatINR, isDateInRange, REFERENCE_TODAY } from '../utils/formatters.js';
import { buildPeriodOptions, matchesPeriodFilter, normalizePartyKey } from '../utils/periodFilters.js';
import { computeMetricSnapshot, deduplicateJobsByJobNo, buildMonthlyKpiTrends } from '../utils/kpiKraEngine.js';
import { generateReportPdf } from '../utils/reportPdfGenerator.js';
import {
  DEFAULT_FF_TAT_LIMITS,
  FF_CATEGORY_COLORS,
  FF_SHIPMENT_CATEGORIES,
  computeEnrichedFfJobs,
  computeJobPnlRegister,
  computePurchaseSaleLinesWithValidation,
} from '../utils/ffCalculations.js';

export const REPORT_TABS = [
  {
    id: 'import-ops',
    label: 'Import Operational & TAT',
    group: 'Import',
    pdfLabel: 'Download Import Report PDF',
    pdfFilename: 'Import_Operational_TAT_Report',
    icon: Ship,
  },
  {
    id: 'export-ops',
    label: 'Export Operational & TAT',
    group: 'Export',
    pdfLabel: 'Download Export Report PDF',
    pdfFilename: 'Export_Operational_TAT_Report',
    icon: Plane,
  },
  {
    id: 'customer',
    label: 'Customer-wise Summary',
    group: 'Business & Financial Reports',
    pdfLabel: 'Download Customer Summary PDF',
    pdfFilename: 'Customer_Wise_Summary',
    icon: Building2,
  },
  {
    id: 'billing-party',
    label: 'Billing Party Summary',
    group: 'Business & Financial Reports',
    pdfLabel: 'Download Billing Party PDF',
    pdfFilename: 'Billing_Party_Summary',
    icon: Receipt,
  },
  {
    id: 'job-status',
    label: 'Job Status Distribution',
    group: 'Business & Financial Reports',
    pdfLabel: 'Download Job Status PDF',
    pdfFilename: 'Job_Status_Distribution',
    icon: PieChart,
  },
  {
    id: 'ff-pnl',
    label: 'FF Job P&L & Finance',
    group: 'Business & Financial Reports',
    pdfLabel: 'Download P&L Report PDF',
    pdfFilename: 'FF_Job_PnL_Report',
    icon: IndianRupee,
  },
  {
    id: 'exec-kra',
    label: 'Executive KRA Performance',
    group: 'Performance Reports',
    pdfLabel: 'Download Executive Performance PDF',
    pdfFilename: 'Executive_KRA_Performance',
    icon: Award,
  },
];

const REPORT_GROUPS = ['Import', 'Export', 'Business & Financial Reports', 'Performance Reports'];

export default function ReportsPage() {
  const {
    data,
    computedImportJobs,
    computedExportJobs,
    navParams,
    clearNavParams,
    setSelectedJobModal,
    notify,
  } = useApp();

  const [activeTab, setActiveTab] = useState(() =>
    REPORT_TABS.some((t) => t.id === navParams?.category) ? navParams.category : 'import-ops'
  );
  const [yearFilter, setYearFilter] = useState('All');
  const [monthFilter, setMonthFilter] = useState('All');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [shipmentCategory, setShipmentCategory] = useState('All');
  const [customerFilter, setCustomerFilter] = useState('All');
  const [billingPartyFilter, setBillingPartyFilter] = useState('All');
  const [executiveFilter, setExecutiveFilter] = useState('All');
  const [jobStatusFilter, setJobStatusFilter] = useState('All');
  const [tatFilter, setTatFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [sortConfig, setSortConfig] = useState({ key: '', direction: 'desc' });
  const [page, setPage] = useState(1);

  useEffect(() => {
    if (!navParams?.category) return;
    const req = navParams.category;
    if (REPORT_TABS.some((t) => t.id === req)) {
      setActiveTab(req);
    } else if (req === 'out-of-tat') {
      setActiveTab('import-ops');
      setTatFilter('Out of TAT');
    } else if (req === 'in-tat') {
      setActiveTab('import-ops');
      setTatFilter('In TAT');
    } else if (req === 'ff-register' || req === 'fin-monthly') {
      setActiveTab('ff-pnl');
    }
    setPage(1);
    clearNavParams();
  }, [navParams, clearNavParams]);

  const dateFmt = data.settings?.reports?.dateFormat || 'DD-MMM-YYYY';
  const pageSize = Number(data.settings?.reports?.rowsPerPage) || 15;
  const ffTatLimits = data.settings?.ffTatLimits || DEFAULT_FF_TAT_LIMITS;
  const kraWeights = data.settings?.kpiConfig?.kraWeights || { tat: 0.6, amendment: 0.2, clean: 0.2 };

  // Deduplicated CHA Import & Export Jobs
  const uniqueImportJobs = useMemo(() => deduplicateJobsByJobNo(computedImportJobs || []), [computedImportJobs]);
  const uniqueExportJobs = useMemo(() => deduplicateJobsByJobNo(computedExportJobs || []), [computedExportJobs]);

  // Enriched Freight Forwarding Jobs
  const validatedFfLines = useMemo(
    () => computePurchaseSaleLinesWithValidation(data.ffJobs || [], data.purchaseSales || [], 0.18),
    [data.ffJobs, data.purchaseSales]
  );

  const enrichedFfJobs = useMemo(
    () =>
      computeEnrichedFfJobs(
        data.ffJobs || [],
        validatedFfLines,
        data.jobIndirectExpenses || [],
        data.slaParameters || [],
        ffTatLimits,
        REFERENCE_TODAY
      ),
    [data.ffJobs, validatedFfLines, data.jobIndirectExpenses, data.slaParameters, ffTatLimits]
  );

  // Combined unique jobs across CHA Import, CHA Export, and FF (deduplicated by jobNo)
  const combinedUniqueJobs = useMemo(() => {
    const seen = new Set();
    const out = [];
    const pushJob = (j, src) => {
      const key = String(j.jobNo || '').trim().toUpperCase();
      if (!key || seen.has(key)) return;
      seen.add(key);
      out.push({ ...j, _src: src });
    };
    uniqueImportJobs.forEach((j) => pushJob({ ...j, _impExp: 'Import', _shipmentCat: String(j.mode || '').toLowerCase() === 'air' ? 'Air Import' : 'Sea Import' }, 'CHA'));
    uniqueExportJobs.forEach((j) => pushJob({ ...j, _impExp: 'Export', _shipmentCat: String(j.mode || '').toLowerCase() === 'air' ? 'Air Export' : 'Sea Export' }, 'CHA'));
    enrichedFfJobs.forEach((f) =>
      pushJob(
        {
          ...f,
          _impExp: f.impExp,
          _shipmentCat: f.segment,
          jobRefDate: f.jobDate,
          billingParty: f.effectiveBillingParty || f.billingParty || f.customerName,
          primaryCategory: f.tatStatus === 'Out of TAT' ? 'Out of TAT' : f.tatStatus === 'In TAT' ? 'In TAT' : f.billingStatus === 'Billing Completed' ? 'Completed' : 'Pending / Check Dates',
          isCompleted: f.billingStatus === 'Billing Completed',
          invoiceAmount: f.saleTotal,
        },
        'FF'
      )
    );
    return out;
  }, [uniqueImportJobs, uniqueExportJobs, enrichedFfJobs]);

  // Period options from all jobs
  const periodOptions = useMemo(
    () => buildPeriodOptions(combinedUniqueJobs, (j) => j.jobRefDate || j.jobDate || j.docRecDate),
    [combinedUniqueJobs]
  );

  const monthOptions = useMemo(
    () => periodOptions.months.filter((m) => yearFilter === 'All' || m.value.startsWith(`${yearFilter}-`)),
    [periodOptions.months, yearFilter]
  );

  // Dynamic filter dropdowns
  const customerOptions = useMemo(() => {
    const s = new Set();
    combinedUniqueJobs.forEach((j) => j.customerName && s.add(j.customerName.trim()));
    return Array.from(s).sort();
  }, [combinedUniqueJobs]);

  const billingPartyOptions = useMemo(() => {
    const s = new Set();
    combinedUniqueJobs.forEach((j) => (j.billingParty || j.customerName) && s.add((j.billingParty || j.customerName).trim()));
    return Array.from(s).sort();
  }, [combinedUniqueJobs]);

  const executiveOptions = useMemo(() => {
    const s = new Set();
    [...uniqueImportJobs, ...uniqueExportJobs].forEach((j) => j.userName && s.add(j.userName));
    return Array.from(s).sort();
  }, [uniqueImportJobs, uniqueExportJobs]);

  const jobStatusOptions = useMemo(() => {
    const s = new Set();
    combinedUniqueJobs.forEach((j) => {
      const st = j.jobStatus || j.lifecycleStatus;
      if (st) s.add(st);
    });
    return Array.from(s).sort();
  }, [combinedUniqueJobs]);

  const clearAllFilters = () => {
    setYearFilter('All');
    setMonthFilter('All');
    setFromDate('');
    setToDate('');
    setShipmentCategory('All');
    setCustomerFilter('All');
    setBillingPartyFilter('All');
    setExecutiveFilter('All');
    setJobStatusFilter('All');
    setTatFilter('All');
    setSearch('');
    setPage(1);
  };

  const hasFilters =
    yearFilter !== 'All' ||
    monthFilter !== 'All' ||
    fromDate !== '' ||
    toDate !== '' ||
    shipmentCategory !== 'All' ||
    customerFilter !== 'All' ||
    billingPartyFilter !== 'All' ||
    executiveFilter !== 'All' ||
    jobStatusFilter !== 'All' ||
    tatFilter !== 'All' ||
    search.trim() !== '';

  const applyCommonFilters = (list) => {
    const q = search.trim().toLowerCase();
    return list.filter((j) => {
      const refDate = j.jobRefDate || j.jobDate || j.docRecDate || '';
      if (!matchesPeriodFilter(refDate, { year: yearFilter, month: monthFilter })) return false;
      if ((fromDate || toDate) && !isDateInRange(refDate, fromDate, toDate)) return false;
      if (shipmentCategory !== 'All' && (j._shipmentCat || j.segment) !== shipmentCategory) return false;
      if (customerFilter !== 'All' && normalizePartyKey(j.customerName) !== normalizePartyKey(customerFilter)) return false;
      if (billingPartyFilter !== 'All' && normalizePartyKey(j.billingParty || j.customerName) !== normalizePartyKey(billingPartyFilter)) return false;
      if (executiveFilter !== 'All' && (j.userName || '(Unassigned)') !== executiveFilter) return false;
      const st = j.jobStatus || j.lifecycleStatus || '';
      if (jobStatusFilter !== 'All' && st !== jobStatusFilter) return false;
      if (tatFilter !== 'All' && j.primaryCategory !== tatFilter) return false;
      if (q) {
        const hay = `${j.jobNo || ''} ${j.customerName || ''} ${j.billingParty || ''} ${j.userName || ''} ${j.boeNo || ''} ${j.sbNo || ''} ${j.segment || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  };

  const filteredImport = useMemo(() => applyCommonFilters(uniqueImportJobs), [uniqueImportJobs, yearFilter, monthFilter, fromDate, toDate, customerFilter, billingPartyFilter, executiveFilter, jobStatusFilter, tatFilter, search]);
  const filteredExport = useMemo(() => applyCommonFilters(uniqueExportJobs), [uniqueExportJobs, yearFilter, monthFilter, fromDate, toDate, customerFilter, billingPartyFilter, executiveFilter, jobStatusFilter, tatFilter, search]);
  const filteredCombined = useMemo(() => applyCommonFilters(combinedUniqueJobs), [combinedUniqueJobs, yearFilter, monthFilter, fromDate, toDate, shipmentCategory, customerFilter, billingPartyFilter, executiveFilter, jobStatusFilter, tatFilter, search]);

  const filteredFfJobs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrichedFfJobs.filter((j) => {
      if (!matchesPeriodFilter(j.jobDate, { year: yearFilter, month: monthFilter })) return false;
      if ((fromDate || toDate) && !isDateInRange(j.jobDate, fromDate, toDate)) return false;
      if (shipmentCategory !== 'All' && j.segment !== shipmentCategory) return false;
      if (customerFilter !== 'All' && normalizePartyKey(j.customerName) !== normalizePartyKey(customerFilter)) return false;
      if (billingPartyFilter !== 'All' && normalizePartyKey(j.effectiveBillingParty) !== normalizePartyKey(billingPartyFilter)) return false;
      if (tatFilter !== 'All' && j.tatStatus !== tatFilter) return false;
      if (q) {
        const hay = `${j.jobNo || ''} ${j.customerName || ''} ${j.effectiveBillingParty || ''} ${j.segment || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [enrichedFfJobs, yearFilter, monthFilter, fromDate, toDate, shipmentCategory, customerFilter, billingPartyFilter, tatFilter, search]);

  const ffJobPnl = useMemo(() => {
    const allowedLines =
      shipmentCategory === 'All'
        ? validatedFfLines
        : validatedFfLines.filter((l) => l.segment === shipmentCategory);
    return computeJobPnlRegister(filteredFfJobs, allowedLines);
  }, [filteredFfJobs, validatedFfLines, shipmentCategory]);

  // Active Tab Spec Builder
  const activeTabMeta = REPORT_TABS.find((t) => t.id === activeTab) || REPORT_TABS[0];

  const reportingPeriodLabel = useMemo(() => {
    const parts = [];
    if (yearFilter !== 'All') parts.push(`Year ${yearFilter}`);
    if (monthFilter !== 'All') parts.push(`Month ${monthFilter}`);
    if (fromDate || toDate) parts.push(`${fromDate || '...'} to ${toDate || '...'}`);
    return parts.length > 0 ? parts.join(' · ') : 'All Available Periods';
  }, [yearFilter, monthFilter, fromDate, toDate]);

  const filtersSummaryText = useMemo(() => {
    const parts = [];
    if (shipmentCategory !== 'All') parts.push(`Category: ${shipmentCategory}`);
    if (customerFilter !== 'All') parts.push(`Customer: ${customerFilter}`);
    if (billingPartyFilter !== 'All') parts.push(`Billing Party: ${billingPartyFilter}`);
    if (executiveFilter !== 'All') parts.push(`Executive: ${executiveFilter}`);
    if (jobStatusFilter !== 'All') parts.push(`Job Status: ${jobStatusFilter}`);
    if (tatFilter !== 'All') parts.push(`TAT: ${tatFilter}`);
    if (search.trim()) parts.push(`Search: "${search.trim()}"`);
    return parts.length > 0 ? parts.join(' | ') : 'None (All Records)';
  }, [shipmentCategory, customerFilter, billingPartyFilter, executiveFilter, jobStatusFilter, tatFilter, search]);

  const reportData = useMemo(() => {
    // A. IMPORT OPERATIONAL & TAT
    if (activeTab === 'import-ops') {
      const snap = computeMetricSnapshot(filteredImport, true);
      const trends = buildMonthlyKpiTrends(filteredImport, [], true);
      const execRows = computeExecutiveKraRows(filteredImport, true, kraWeights);
      return {
        kpiCards: [
          { title: 'Total Import Jobs', value: snap.total, sub: 'Unique Import Job Nos', icon: BriefcaseBusiness, theme: 'navy', pct: 100, pdfColor: '#0B1B3B' },
          { title: 'Completed Jobs', value: snap.completed, sub: 'Ops & billing done', icon: FileCheck, theme: 'green', pct: snap.total ? (snap.completed / snap.total) * 100 : 0, pdfColor: '#16A34A' },
          { title: 'Live Jobs', value: snap.live, sub: 'Yet to arrive', icon: Ship, theme: 'orange', pct: snap.total ? (snap.live / snap.total) * 100 : 0, pdfColor: '#EA580C' },
          { title: 'In-TAT Jobs', value: snap.inTat, sub: 'Within SLA', icon: ShieldCheck, theme: 'teal', pct: snap.total ? (snap.inTat / snap.total) * 100 : 0, pdfColor: '#0D9488' },
          { title: 'Out-of-TAT Jobs', value: snap.outOfTat, sub: 'SLA breached', icon: AlertTriangle, theme: 'red', pct: snap.total ? (snap.outOfTat / snap.total) * 100 : 0, pdfColor: '#DC2626' },
          { title: 'Pending / Check Dates', value: snap.pending, sub: 'Missing milestone dates', icon: Clock, theme: 'orange', pct: snap.total ? (snap.pending / snap.total) * 100 : 0, pdfColor: '#D97706' },
        ],
        trends,
        trendColor: '#2563EB',
        donutTitle: 'Import TAT Performance Analysis',
        donutSegments: [
          { id: 'completed', label: 'Completed', value: snap.completed, color: '#16A34A' },
          { id: 'inTat', label: 'In TAT', value: snap.inTat, color: '#2563EB' },
          { id: 'outOfTat', label: 'Out of TAT', value: snap.outOfTat, color: '#DC2626' },
          { id: 'pending', label: 'Pending / Check Dates', value: snap.pending, color: '#D97706' },
        ],
        barTitle: 'Employee-wise Import Performance',
        barItems: execRows.map((e) => ({
          label: e.executive,
          value: e.jobs,
          displayValue: `${e.jobs} jobs`,
          sublabel: `SLA ${e.pctWithinTat !== null ? `${(e.pctWithinTat * 100).toFixed(1)}%` : '—'} · ${e.delayed} delayed`,
          color: '#2563EB',
        })),
        columns: [
          { key: 'jobNo', label: 'Job No' },
          { key: 'jobDate', label: 'Job Date', isDate: true },
          { key: 'customerName', label: 'Importer / Customer' },
          { key: 'userName', label: 'Executive' },
          { key: 'boeNo', label: 'BOE No' },
          { key: 'importTatDays', label: 'Ops TAT (d)', align: 'right' },
          { key: 'financeTatDays', label: 'Fin TAT (d)', align: 'right' },
          { key: 'primaryCategory', label: 'TAT Category', isStatus: true },
          { key: 'invoiceAmount', label: 'Invoice Amt', isCurrency: true, align: 'right' },
        ],
        rows: filteredImport,
        orientation: 'landscape',
      };
    }

    // B. EXPORT OPERATIONAL & TAT
    if (activeTab === 'export-ops') {
      const snap = computeMetricSnapshot(filteredExport, false);
      const trends = buildMonthlyKpiTrends(filteredExport, [], false);
      const execRows = computeExecutiveKraRows(filteredExport, false, kraWeights);
      return {
        kpiCards: [
          { title: 'Total Export Jobs', value: snap.total, sub: 'Unique Export Job Nos', icon: BriefcaseBusiness, theme: 'navy', pct: 100, pdfColor: '#0B1B3B' },
          { title: 'Completed Jobs', value: snap.completed, sub: 'Billed & dispatched', icon: FileCheck, theme: 'green', pct: snap.total ? (snap.completed / snap.total) * 100 : 0, pdfColor: '#16A34A' },
          { title: 'Live Jobs', value: snap.live, sub: 'Not yet invoiced', icon: Plane, theme: 'orange', pct: snap.total ? (snap.live / snap.total) * 100 : 0, pdfColor: '#EA580C' },
          { title: 'Jobs Billed', value: snap.billed, sub: 'Invoice completed', icon: Receipt, theme: 'teal', pct: snap.total ? (snap.billed / snap.total) * 100 : 0, pdfColor: '#0D9488' },
          { title: 'In-TAT Jobs', value: snap.inTat, sub: 'Within SLA', icon: ShieldCheck, theme: 'teal', pct: snap.total ? (snap.inTat / snap.total) * 100 : 0, pdfColor: '#0D9488' },
          { title: 'Out-of-TAT Jobs', value: snap.outOfTat, sub: 'SLA breached', icon: AlertTriangle, theme: 'red', pct: snap.total ? (snap.outOfTat / snap.total) * 100 : 0, pdfColor: '#DC2626' },
        ],
        trends,
        trendColor: '#0D9488',
        donutTitle: 'Export TAT Performance Analysis',
        donutSegments: [
          { id: 'completed', label: 'Completed', value: snap.completed, color: '#16A34A' },
          { id: 'inTat', label: 'In TAT', value: snap.inTat, color: '#0D9488' },
          { id: 'outOfTat', label: 'Out of TAT', value: snap.outOfTat, color: '#DC2626' },
          { id: 'pending', label: 'Pending / Check Dates', value: snap.pending, color: '#D97706' },
        ],
        barTitle: 'Employee-wise Export Performance',
        barItems: execRows.map((e) => ({
          label: e.executive,
          value: e.jobs,
          displayValue: `${e.jobs} jobs`,
          sublabel: `SLA ${e.pctWithinTat !== null ? `${(e.pctWithinTat * 100).toFixed(1)}%` : '—'} · ${e.delayed} delayed`,
          color: '#0D9488',
        })),
        columns: [
          { key: 'jobNo', label: 'Job No' },
          { key: 'jobDate', label: 'Job Date', isDate: true },
          { key: 'customerName', label: 'Shipper / Customer' },
          { key: 'userName', label: 'Executive' },
          { key: 'sbNo', label: 'SB No' },
          { key: 'exportTatDays', label: 'Ops TAT (d)', align: 'right' },
          { key: 'financeTatDays', label: 'Fin TAT (d)', align: 'right' },
          { key: 'primaryCategory', label: 'TAT Category', isStatus: true },
          { key: 'invoiceAmount', label: 'Invoice Amt', isCurrency: true, align: 'right' },
        ],
        rows: filteredExport,
        orientation: 'landscape',
      };
    }

    // C. CUSTOMER-WISE SUMMARY
    if (activeTab === 'customer') {
      const map = new Map();
      filteredCombined.forEach((j) => {
        const name = (j.customerName || '(Blank)').trim();
        const key = normalizePartyKey(name) || '(blank)';
        if (!map.has(key)) {
          map.set(key, {
            id: key,
            customerName: name,
            totalJobs: 0,
            importJobs: 0,
            exportJobs: 0,
            seaImport: 0,
            seaExport: 0,
            airImport: 0,
            airExport: 0,
            completedJobs: 0,
            pendingJobs: 0,
            billedJobs: 0,
            revenue: 0,
          });
        }
        const c = map.get(key);
        c.totalJobs += 1;
        if (j._impExp === 'Import') c.importJobs += 1;
        else c.exportJobs += 1;
        if (j._shipmentCat === 'Sea Import') c.seaImport += 1;
        else if (j._shipmentCat === 'Sea Export') c.seaExport += 1;
        else if (j._shipmentCat === 'Air Import') c.airImport += 1;
        else if (j._shipmentCat === 'Air Export') c.airExport += 1;
        if (j.isCompleted || j.primaryCategory === 'Completed') c.completedJobs += 1;
        else c.pendingJobs += 1;
        if (j.serviceInvoiceDate || j.billingStatus === 'Billing Completed') c.billedJobs += 1;
        c.revenue += Number(j.invoiceAmount ?? j.saleNet ?? 0) || 0;
      });
      const rows = Array.from(map.values()).sort((a, b) => b.totalJobs - a.totalJobs);
      const totalRev = rows.reduce((s, r) => s + r.revenue, 0);
      return {
        kpiCards: [
          { title: 'Active Customers', value: rows.length, sub: 'Unique customer entities', icon: Building2, theme: 'navy', pct: 100, pdfColor: '#0B1B3B' },
          { title: 'Total Jobs', value: filteredCombined.length, sub: 'Deduplicated across modules', icon: BriefcaseBusiness, theme: 'teal', pct: 100, pdfColor: '#0D9488' },
          { title: 'Completed Jobs', value: rows.reduce((s, r) => s + r.completedJobs, 0), sub: 'Closed & completed', icon: CheckCircle2, theme: 'green', pct: filteredCombined.length ? (rows.reduce((s, r) => s + r.completedJobs, 0) / filteredCombined.length) * 100 : 0, pdfColor: '#16A34A' },
          { title: 'Total Billed Revenue', value: formatINR(totalRev, 0), sub: 'Actual invoiced value', icon: IndianRupee, theme: 'purple', pct: 100, pdfColor: '#7C3AED' },
        ],
        donutTitle: 'Category Volume Split',
        donutSegments: [
          { id: 'Sea Import', label: 'Sea Import', value: rows.reduce((s, r) => s + r.seaImport, 0), color: FF_CATEGORY_COLORS['Sea Import'].hex },
          { id: 'Sea Export', label: 'Sea Export', value: rows.reduce((s, r) => s + r.seaExport, 0), color: FF_CATEGORY_COLORS['Sea Export'].hex },
          { id: 'Air Import', label: 'Air Import', value: rows.reduce((s, r) => s + r.airImport, 0), color: FF_CATEGORY_COLORS['Air Import'].hex },
          { id: 'Air Export', label: 'Air Export', value: rows.reduce((s, r) => s + r.airExport, 0), color: FF_CATEGORY_COLORS['Air Export'].hex },
        ],
        barTitle: 'Top Customers by Job Volume',
        barItems: rows.slice(0, 10).map((r) => ({
          label: r.customerName,
          value: r.totalJobs,
          displayValue: `${r.totalJobs} jobs`,
          sublabel: `Imp ${r.importJobs} · Exp ${r.exportJobs} · Rev ${formatINR(r.revenue, 0)}`,
          color: '#2563EB',
        })),
        columns: [
          { key: 'customerName', label: 'Customer Name' },
          { key: 'totalJobs', label: 'Total', align: 'right' },
          { key: 'importJobs', label: 'Import', align: 'right' },
          { key: 'exportJobs', label: 'Export', align: 'right' },
          { key: 'seaImport', label: 'Sea Imp', align: 'right' },
          { key: 'seaExport', label: 'Sea Exp', align: 'right' },
          { key: 'airImport', label: 'Air Imp', align: 'right' },
          { key: 'airExport', label: 'Air Exp', align: 'right' },
          { key: 'completedJobs', label: 'Completed', align: 'right' },
          { key: 'pendingJobs', label: 'Pending', align: 'right' },
          { key: 'billedJobs', label: 'Billed', align: 'right' },
          { key: 'revenue', label: 'Revenue', isCurrency: true, align: 'right' },
        ],
        rows,
        orientation: 'landscape',
      };
    }

    // D. BILLING PARTY SUMMARY
    if (activeTab === 'billing-party') {
      const map = new Map();
      filteredCombined.forEach((j) => {
        const bp = (j.billingParty || j.customerName || '(Blank)').trim();
        const key = normalizePartyKey(bp) || '(blank)';
        if (!map.has(key)) {
          map.set(key, {
            id: key,
            billingParty: bp,
            totalJobs: 0,
            importJobs: 0,
            exportJobs: 0,
            billedAmount: 0,
            pendingAmount: 0,
            completedBilling: 0,
            billingStatus: 'Pending',
          });
        }
        const b = map.get(key);
        b.totalJobs += 1;
        if (j._impExp === 'Import') b.importJobs += 1;
        else b.exportJobs += 1;
        const isBilled = Boolean(j.serviceInvoiceDate || j.billingStatus === 'Billing Completed');
        const amt = Number(j.invoiceAmount ?? j.saleNet ?? 0) || 0;
        if (isBilled) {
          b.completedBilling += 1;
          b.billedAmount += amt;
        } else {
          b.pendingAmount += Number(j.sell ?? 0) || 0;
        }
      });
      const rows = Array.from(map.values())
        .map((r) => ({
          ...r,
          billingStatus: r.completedBilling === r.totalJobs && r.totalJobs > 0 ? 'Completed' : r.completedBilling > 0 ? 'Partial' : 'Pending',
        }))
        .sort((a, b) => b.billedAmount - a.billedAmount || b.totalJobs - a.totalJobs);
      const totalBilled = rows.reduce((s, r) => s + r.billedAmount, 0);
      const totalPending = rows.reduce((s, r) => s + r.pendingAmount, 0);
      return {
        kpiCards: [
          { title: 'Billing Parties', value: rows.length, sub: 'Unique billing entities', icon: Receipt, theme: 'navy', pct: 100, pdfColor: '#0B1B3B' },
          { title: 'Total Billed Amount', value: formatINR(totalBilled, 0), sub: 'Actual invoiced value', icon: IndianRupee, theme: 'green', pct: 100, pdfColor: '#16A34A' },
          { title: 'Pending Billing Amt', value: formatINR(totalPending, 0), sub: 'Unbilled job sell value', icon: Clock, theme: 'orange', pct: totalBilled + totalPending > 0 ? (totalPending / (totalBilled + totalPending)) * 100 : 0, pdfColor: '#EA580C' },
          { title: 'Completed Billing Jobs', value: rows.reduce((s, r) => s + r.completedBilling, 0), sub: `of ${filteredCombined.length} total jobs`, icon: CheckCircle2, theme: 'teal', pct: filteredCombined.length ? (rows.reduce((s, r) => s + r.completedBilling, 0) / filteredCombined.length) * 100 : 0, pdfColor: '#0D9488' },
        ],
        donutTitle: 'Billing Completion Status',
        donutSegments: [
          { id: 'completed', label: 'Completed', value: rows.filter((r) => r.billingStatus === 'Completed').length, color: '#16A34A' },
          { id: 'partial', label: 'Partial', value: rows.filter((r) => r.billingStatus === 'Partial').length, color: '#2563EB' },
          { id: 'pending', label: 'Pending', value: rows.filter((r) => r.billingStatus === 'Pending').length, color: '#D97706' },
        ],
        barTitle: 'Top Billing Parties by Billed Value',
        barItems: rows.slice(0, 10).map((r) => ({
          label: r.billingParty,
          value: Math.round(r.billedAmount),
          displayValue: formatINR(r.billedAmount, 0),
          sublabel: `${r.totalJobs} jobs · ${r.completedBilling} billed (${r.billingStatus})`,
          color: '#0D9488',
        })),
        columns: [
          { key: 'billingParty', label: 'Billing Party Name' },
          { key: 'totalJobs', label: 'Total Jobs', align: 'right' },
          { key: 'importJobs', label: 'Import', align: 'right' },
          { key: 'exportJobs', label: 'Export', align: 'right' },
          { key: 'billedAmount', label: 'Total Billed Amt', isCurrency: true, align: 'right' },
          { key: 'pendingAmount', label: 'Pending Billing Amt', isCurrency: true, align: 'right' },
          { key: 'completedBilling', label: 'Completed Billing', align: 'right' },
          { key: 'billingStatus', label: 'Billing Status', isStatus: true },
        ],
        rows,
        orientation: 'landscape',
      };
    }

    // E. JOB STATUS DISTRIBUTION
    if (activeTab === 'job-status') {
      const statusMap = new Map();
      let completed = 0;
      let inProgress = 0;
      let pending = 0;
      let live = 0;
      let delayed = 0;
      let billed = 0;

      filteredCombined.forEach((j) => {
        const st = j.jobStatus || j.lifecycleStatus || (j.isCompleted ? 'Completed' : 'Pending');
        if (!statusMap.has(st)) statusMap.set(st, { id: st, status: st, total: 0, importCount: 0, exportCount: 0 });
        const row = statusMap.get(st);
        row.total += 1;
        if (j._impExp === 'Import') row.importCount += 1;
        else row.exportCount += 1;

        const lower = st.toLowerCase();
        if (lower === 'completed' || lower === 'closed') completed += 1;
        else if (lower === 'in progress' || lower === 'open') inProgress += 1;
        else if (lower === 'live') live += 1;
        else if (lower === 'billed') billed += 1;
        else pending += 1;
        if (j.primaryCategory === 'Out of TAT') delayed += 1;
      });

      const total = filteredCombined.length;
      const rows = Array.from(statusMap.values())
        .map((r) => ({ ...r, sharePct: total > 0 ? `${((r.total / total) * 100).toFixed(1)}%` : '0.0%' }))
        .sort((a, b) => b.total - a.total);
      const statusColors = { Completed: '#16A34A', Closed: '#16A34A', Live: '#EA580C', Billed: '#0D9488', 'In Progress': '#2563EB', Open: '#2563EB', Pending: '#D97706' };

      return {
        kpiCards: [
          { title: 'Total Unique Jobs', value: total, sub: 'Deduplicated Job Nos', icon: BriefcaseBusiness, theme: 'navy', pct: 100, pdfColor: '#0B1B3B' },
          { title: 'Completed', value: completed, sub: 'Finished lifecycle', icon: FileCheck, theme: 'green', pct: total ? (completed / total) * 100 : 0, pdfColor: '#16A34A' },
          { title: 'In Progress / Live', value: inProgress + live, sub: `${inProgress} In Prog · ${live} Live`, icon: Ship, theme: 'orange', pct: total ? ((inProgress + live) / total) * 100 : 0, pdfColor: '#EA580C' },
          { title: 'Pending', value: pending, sub: 'Awaiting milestones', icon: Clock, theme: 'orange', pct: total ? (pending / total) * 100 : 0, pdfColor: '#D97706' },
          { title: 'Delayed (Out of TAT)', value: delayed, sub: 'SLA breached', icon: AlertTriangle, theme: 'red', pct: total ? (delayed / total) * 100 : 0, pdfColor: '#DC2626' },
          { title: 'Billed (Disp Pending)', value: billed, sub: 'Invoiced awaiting dispatch', icon: Receipt, theme: 'teal', pct: total ? (billed / total) * 100 : 0, pdfColor: '#0D9488' },
        ],
        donutTitle: 'Job Status Distribution',
        donutSegments: rows.map((r) => ({
          id: r.status,
          label: r.status,
          value: r.total,
          color: statusColors[r.status] || '#64748B',
        })),
        barTitle: 'Import vs Export by Status',
        barItems: rows.map((r) => ({
          label: r.status,
          value: r.total,
          displayValue: `${r.total} (${r.sharePct})`,
          sublabel: `Import: ${r.importCount} · Export: ${r.exportCount}`,
          segments: [
            { value: r.importCount, color: '#2563EB' },
            { value: r.exportCount, color: '#0D9488' },
          ],
        })),
        columns: [
          { key: 'status', label: 'Job Status', isStatus: true },
          { key: 'total', label: 'Total Jobs', align: 'right' },
          { key: 'importCount', label: 'Import Jobs', align: 'right' },
          { key: 'exportCount', label: 'Export Jobs', align: 'right' },
          { key: 'sharePct', label: 'Share %', align: 'right' },
        ],
        rows,
        orientation: 'portrait',
      };
    }

    // F. FF JOB P&L & FINANCE
    if (activeTab === 'ff-pnl') {
      const segRows = FF_SHIPMENT_CATEGORIES.map((seg) => {
        const sub = filteredFfJobs.filter((j) => j.segment === seg);
        const sell = sub.reduce((s, j) => s + j.saleNet, 0);
        const buy = sub.reduce((s, j) => s + j.purNet, 0);
        const ind = sub.reduce((s, j) => s + j.indirectAmt, 0);
        const gp = sell - buy;
        return { segment: seg, jobs: sub.length, sell, buy, gp, ind, net: gp - ind };
      });
      const sell = ffJobPnl.totals.saleNet;
      const buy = ffJobPnl.totals.purNet;
      const gp = ffJobPnl.totals.grossProfit;
      const indirect = filteredFfJobs.reduce((s, j) => s + j.indirectAmt, 0);
      const netProfit = gp - indirect;
      const marginPct = sell > 0 ? (gp / sell) * 100 : 0;

      return {
        kpiCards: [
          { title: 'Total Revenue / Sell', value: formatINR(sell, 0), sub: `Sale GST: ${formatINR(ffJobPnl.totals.saleGst, 0)}`, icon: TrendingUp, theme: 'teal', pct: 100, pdfColor: '#0D9488' },
          { title: 'Total Purchase', value: formatINR(buy, 0), sub: `Pur GST: ${formatINR(ffJobPnl.totals.purGst, 0)}`, icon: BriefcaseBusiness, theme: 'orange', pct: sell > 0 ? (buy / sell) * 100 : 0, pdfColor: '#EA580C' },
          { title: 'Indirect Expenses', value: formatINR(indirect, 0), sub: 'Job-level indirect cost', icon: Receipt, theme: 'purple', pct: 100, pdfColor: '#7C3AED' },
          { title: 'Gross Profit', value: formatINR(gp, 0), sub: `Margin: ${marginPct.toFixed(1)}%`, icon: IndianRupee, theme: gp >= 0 ? 'green' : 'red', pct: Math.max(0, marginPct), pdfColor: gp >= 0 ? '#16A34A' : '#DC2626' },
          { title: 'Net Profit (Before OH)', value: formatINR(netProfit, 0), sub: `${ffJobPnl.rows.length} FF jobs`, icon: CheckCircle2, theme: netProfit >= 0 ? 'green' : 'red', pct: sell > 0 ? Math.max(0, (netProfit / sell) * 100) : 0, pdfColor: netProfit >= 0 ? '#16A34A' : '#DC2626' },
        ],
        donutTitle: 'Revenue by Shipment Category',
        donutSegments: segRows.map((s) => ({
          id: s.segment,
          label: s.segment,
          value: Math.max(0, Math.round(s.sell)),
          color: FF_CATEGORY_COLORS[s.segment]?.hex || '#2563EB',
        })),
        barTitle: 'Gross Profit by Shipment Category',
        barItems: segRows.map((s) => ({
          label: s.segment,
          value: Math.max(0, Math.round(s.gp)),
          displayValue: formatINR(s.gp, 0),
          sublabel: `${s.jobs} jobs · Sell ${formatINR(s.sell, 0)} · Buy ${formatINR(s.buy, 0)}`,
          color: FF_CATEGORY_COLORS[s.segment]?.hex || '#2563EB',
        })),
        columns: [
          { key: 'jobNo', label: 'Job No' },
          { key: 'segment', label: 'Category' },
          { key: 'jobDate', label: 'Job Date', isDate: true },
          { key: 'customerName', label: 'Customer' },
          { key: 'saleNet', label: 'Sell (Net)', isCurrency: true, align: 'right' },
          { key: 'purNet', label: 'Buy (Net)', isCurrency: true, align: 'right' },
          { key: 'grossProfit', label: 'Gross Profit', isCurrency: true, align: 'right' },
          { key: 'billingStatus', label: 'Billing Status', isStatus: true },
        ],
        rows: ffJobPnl.rows,
        orientation: 'landscape',
      };
    }

    // G. EXECUTIVE KRA PERFORMANCE
    const impExecs = computeExecutiveKraRows(filteredImport, true, kraWeights).map((r) => ({ ...r, dept: 'Import' }));
    const expExecs = computeExecutiveKraRows(filteredExport, false, kraWeights).map((r) => ({ ...r, dept: 'Export' }));
    const allExecs = [...impExecs, ...expExecs].map((r) => {
      const scopedJobs = (r.dept === 'Import' ? filteredImport : filteredExport).filter((j) => (j.userName || '(No Executive)') === r.executive);
      const snap = computeMetricSnapshot(scopedJobs, r.dept === 'Import');
      const compRate = r.jobs > 0 ? (snap.completed / r.jobs) * 100 : 0;
      const slaRate = snap.primarySlaPct;
      return {
        id: `${r.dept}-${r.executive}`,
        executive: `${r.executive} (${r.dept})`,
        assignedJobs: r.jobs,
        completedJobs: snap.completed,
        pendingJobs: snap.pending,
        delayedJobs: snap.outOfTat,
        inTatJobs: snap.inTat,
        completionRate: `${compRate.toFixed(1)}%`,
        slaAchievement: slaRate !== null ? `${slaRate.toFixed(1)}%` : '—',
        kraScore: r.kraScore !== null ? `${(r.kraScore * 100).toFixed(1)}%` : '—',
        rating: r.rating,
        _scoreNum: r.kraScore !== null ? Math.round(r.kraScore * 100) : 0,
        _deptColor: r.dept === 'Import' ? '#2563EB' : '#0D9488',
      };
    });

    const trends = buildMonthlyKpiTrends([...filteredImport, ...filteredExport], [], true);
    return {
      kpiCards: [
        { title: 'Active Executives', value: allExecs.length, sub: 'Import & Export teams', icon: Users, theme: 'navy', pct: 100, pdfColor: '#0B1B3B' },
        { title: 'Total Assigned Jobs', value: allExecs.reduce((s, r) => s + r.assignedJobs, 0), sub: 'Unique jobs across teams', icon: BriefcaseBusiness, theme: 'teal', pct: 100, pdfColor: '#0D9488' },
        { title: 'Total Completed', value: allExecs.reduce((s, r) => s + r.completedJobs, 0), sub: 'Completed milestones', icon: CheckCircle2, theme: 'green', pct: 100, pdfColor: '#16A34A' },
        { title: 'Total Delayed', value: allExecs.reduce((s, r) => s + r.delayedJobs, 0), sub: 'Out of TAT jobs', icon: AlertTriangle, theme: 'red', pct: 100, pdfColor: '#DC2626' },
      ],
      trends,
      trendColor: '#2563EB',
      barTitle: 'Employee-wise Performance Comparison (KRA Score %)',
      barItems: allExecs.map((e) => ({
        label: e.executive,
        value: e._scoreNum,
        displayValue: e.kraScore,
        sublabel: `${e.assignedJobs} jobs · SLA ${e.slaAchievement} · ${e.completedJobs} completed`,
        color: e._deptColor,
      })),
      columns: [
        { key: 'executive', label: 'Executive Name' },
        { key: 'assignedJobs', label: 'Assigned', align: 'right' },
        { key: 'completedJobs', label: 'Completed', align: 'right' },
        { key: 'pendingJobs', label: 'Pending', align: 'right' },
        { key: 'delayedJobs', label: 'Delayed', align: 'right' },
        { key: 'inTatJobs', label: 'In-TAT', align: 'right' },
        { key: 'completionRate', label: 'Completion %', align: 'right' },
        { key: 'slaAchievement', label: 'SLA %', align: 'right' },
        { key: 'kraScore', label: 'KRA Score', align: 'right' },
        { key: 'rating', label: 'Rating', isStatus: true },
      ],
      rows: allExecs,
      orientation: 'landscape',
    };
  }, [activeTab, filteredImport, filteredExport, filteredCombined, filteredFfJobs, ffJobPnl, kraWeights]);

  // Sorting & Pagination
  const sortedRows = useMemo(() => {
    const arr = [...(reportData.rows || [])];
    if (!sortConfig.key) return arr;
    const mul = sortConfig.direction === 'asc' ? 1 : -1;
    arr.sort((a, b) => {
      const av = a[sortConfig.key] ?? '';
      const bv = b[sortConfig.key] ?? '';
      if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * mul;
      return String(av).localeCompare(String(bv)) * mul;
    });
    return arr;
  }, [reportData.rows, sortConfig]);

  const totalPages = Math.max(1, Math.ceil(sortedRows.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedRows = sortedRows.slice((safePage - 1) * pageSize, safePage * pageSize);

  const handleSort = (key) => {
    setSortConfig((prev) => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc',
    }));
  };

  const formatCell = (col, row) => {
    const val = row[col.key];
    if (col.isDate) return val ? formatDate(val, dateFmt) : '—';
    if (col.isCurrency) return val !== null && val !== undefined && val !== '' ? formatINR(val, 0) : '—';
    return val !== null && val !== undefined && val !== '' ? val : '—';
  };

  const handleExportCsv = () => {
    exportToCsv(
      `${activeTabMeta.pdfFilename}_${new Date().toISOString().slice(0, 10)}.csv`,
      reportData.columns.map((c) => c.label),
      sortedRows.map((row) => reportData.columns.map((c) => formatCell(c, row)))
    );
    notify?.(`Exported ${activeTabMeta.label} CSV.`, 'success', 'CSV Exported');
  };

  const handleDownloadPdf = () => {
    const res = generateReportPdf({
      title: activeTabMeta.label,
      categoryLabel: activeTabMeta.group,
      filename: `${activeTabMeta.pdfFilename}_${new Date().toISOString().slice(0, 10)}.pdf`,
      reportingPeriod: reportingPeriodLabel,
      filtersSummary: filtersSummaryText,
      kpiCards: reportData.kpiCards.map((c) => ({
        label: c.title,
        value: c.value,
        sub: c.sub,
        color: c.pdfColor,
      })),
      chartTitle: reportData.barTitle || reportData.donutTitle,
      chartBars: reportData.barItems || [],
      tableHeaders: reportData.columns.map((c) => c.label),
      tableRows: sortedRows.map((row) => reportData.columns.map((c) => formatCell(c, row))),
      orientation: reportData.orientation,
    });
    if (!res.ok) {
      notify?.(res.error, 'warning', 'Empty Report');
    } else {
      notify?.(`Downloaded ${res.filename}`, 'success', 'PDF Generated');
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Analytical Reports & Summaries"
        subtitle={`${activeTabMeta.group} · ${activeTabMeta.label} · ${sortedRows.length} record(s)`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              <IconDownload className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#0B1B3B] hover:bg-[#132957] text-white shadow-xs transition-colors"
            >
              <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{activeTabMeta.pdfLabel}</span>
            </button>
          </div>
        }
      />

      {/* Category-Based Report Navigation */}
      <nav
        aria-label="Analytical Report Categories"
        className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,2fr)_minmax(0,1fr)] gap-3.5 items-stretch">
          {REPORT_GROUPS.map((grp) => {
            const items = REPORT_TABS.filter((t) => t.group === grp);
            const isBiz = grp === 'Business & Financial Reports';
            return (
              <div
                key={grp}
                className={`rounded-xl border border-slate-200/85 dark:border-slate-800 bg-slate-50/55 dark:bg-slate-950/40 p-3 flex flex-col ${
                  isBiz ? 'md:col-span-2 xl:col-span-1' : ''
                }`}
              >
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5 px-0.5">
                  {grp}
                </div>
                <div
                  className={`grid gap-2 flex-1 content-start ${
                    isBiz ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'
                  }`}
                >
                  {items.map((t) => {
                    const Icon = t.icon;
                    const active = activeTab === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          setActiveTab(t.id);
                          setSortConfig({ key: '', direction: 'desc' });
                          setPage(1);
                        }}
                        aria-current={active ? 'page' : undefined}
                        className={`w-full min-h-[44px] flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border text-left text-xs font-semibold leading-snug transition-all duration-150 ${
                          active
                            ? 'bg-[#0B1B3B] text-white border-[#0B1B3B] shadow-sm dark:bg-blue-700 dark:border-blue-600'
                            : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-800 hover:bg-blue-50/50 dark:hover:bg-slate-800 hover:border-blue-300 dark:hover:border-blue-700'
                        }`}
                      >
                        <span
                          className={`inline-flex items-center justify-center w-7 h-7 rounded-lg shrink-0 ${
                            active
                              ? 'bg-white/15 text-white'
                              : 'bg-slate-100 dark:bg-slate-800 text-[#0B1B3B] dark:text-blue-400'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1 break-words">{t.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </nav>

      {/* Global & Individual Filters Panel */}
      <section
        id="reports-filter-panel"
        aria-label="Report Filters"
        className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2 text-xs font-bold text-[#0B1B3B] dark:text-slate-100">
            <Filter className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
            <span>Report Filters</span>
            <span className="text-[11px] font-normal text-slate-500">({reportingPeriodLabel})</span>
          </div>
          {hasFilters && (
            <button
              type="button"
              onClick={clearAllFilters}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-3 h-3" aria-hidden="true" />
              <span>Clear All Filters</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
          <div className="lg:col-span-2 relative">
            <IconSearch className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="search"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Search Job No, Customer, Billing Party, Executive..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>
          <select aria-label="Year" value={yearFilter} onChange={(e) => { setYearFilter(e.target.value); setMonthFilter('All'); setPage(1); }} className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
            <option value="All">Year: All</option>
            {periodOptions.years.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
          <select aria-label="Month" value={monthFilter} onChange={(e) => { setMonthFilter(e.target.value); setPage(1); }} className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
            <option value="All">Month: All</option>
            {monthOptions.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
          </select>
          <select aria-label="Shipment Category" value={shipmentCategory} onChange={(e) => { setShipmentCategory(e.target.value); setPage(1); }} className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
            <option value="All">Shipment Category: All Categories</option>
            {FF_SHIPMENT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-slate-500">From</span>
            <input type="date" aria-label="From Date" value={fromDate} onChange={(e) => { setFromDate(e.target.value); setPage(1); }} className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono" />
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-slate-500">To</span>
            <input type="date" aria-label="To Date" value={toDate} onChange={(e) => { setToDate(e.target.value); setPage(1); }} className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono" />
          </div>
          <select aria-label="Customer" value={customerFilter} onChange={(e) => { setCustomerFilter(e.target.value); setPage(1); }} className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
            <option value="All">Customer: All ({customerOptions.length})</option>
            {customerOptions.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select aria-label="Billing Party" value={billingPartyFilter} onChange={(e) => { setBillingPartyFilter(e.target.value); setPage(1); }} className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
            <option value="All">Billing Party: All ({billingPartyOptions.length})</option>
            {billingPartyOptions.map((b) => <option key={b} value={b}>{b}</option>)}
          </select>
          <select aria-label="Executive" value={executiveFilter} onChange={(e) => { setExecutiveFilter(e.target.value); setPage(1); }} className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
            <option value="All">Executive: All ({executiveOptions.length})</option>
            {executiveOptions.map((e) => <option key={e} value={e}>{e}</option>)}
          </select>
          <select aria-label="TAT Status" value={tatFilter} onChange={(e) => { setTatFilter(e.target.value); setPage(1); }} className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
            <option value="All">TAT Status: All</option>
            <option value="In TAT">In TAT</option>
            <option value="Out of TAT">Out of TAT</option>
            <option value="Completed">Completed</option>
            <option value="Pending / Check Dates">Pending / Check Dates</option>
          </select>
        </div>
      </section>

      {/* Report KPI Summary Cards */}
      <section aria-label={`${activeTabMeta.label} KPI Cards`} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3.5">
        {reportData.kpiCards.map((c) => (
          <KpiCard
            key={c.title}
            title={c.title}
            value={c.value}
            subtitle={c.sub}
            icon={c.icon}
            theme={c.theme}
            pct={c.pct}
          />
        ))}
      </section>

      {/* Graphical Analysis Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {reportData.donutSegments && (
          <div className={`${reportData.trends ? 'lg:col-span-4' : 'lg:col-span-5'} bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs`}>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-3">{reportData.donutTitle}</h3>
            <KpiDonutChart
              centerLabel="Total"
              totalValue={reportData.donutSegments.reduce((s, d) => s + d.value, 0)}
              segments={reportData.donutSegments}
            />
          </div>
        )}

        {reportData.trends && (
          <div className={`${reportData.donutSegments ? 'lg:col-span-4' : 'lg:col-span-6'} bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs`}>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-3">Monthly Job Volume Trend</h3>
            <KpiTrendLineChart
              data={reportData.trends}
              valueKey="total"
              color={reportData.trendColor || '#2563EB'}
              label="Monthly Jobs"
              unit=""
              area
            />
          </div>
        )}

        {reportData.barItems && (
          <div className={`${reportData.trends && reportData.donutSegments ? 'lg:col-span-4' : reportData.trends || reportData.donutSegments ? 'lg:col-span-6' : 'lg:col-span-12'} bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs`}>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-3">{reportData.barTitle}</h3>
            <HorizontalBarList items={reportData.barItems} defaultVisibleCount={6} />
          </div>
        )}
      </div>

      {/* Detailed Report Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">{activeTabMeta.label} — Detailed Report</h2>
            <p className="text-xs text-slate-500">Period: {reportingPeriodLabel} · Filters: {filtersSummaryText}</p>
          </div>
          <button
            type="button"
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#0B1B3B] hover:bg-[#132957] text-white"
          >
            <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{activeTabMeta.pdfLabel}</span>
          </button>
        </div>

        {paginatedRows.length === 0 ? (
          <EmptyState
            title={`No data for ${activeTabMeta.label}`}
            description="Adjust filters or date range to view matching records."
            actionLabel={hasFilters ? 'Clear All Filters' : undefined}
            onAction={hasFilters ? clearAllFilters : undefined}
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs min-w-[880px]">
                <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    {reportData.columns.map((c) => (
                      <SortableTh
                        key={c.key}
                        label={c.label}
                        sortKey={c.key}
                        sortConfig={sortConfig}
                        onSort={handleSort}
                        align={c.align}
                      />
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {paginatedRows.map((row, idx) => (
                    <tr
                      key={row.id || row.jobNo || idx}
                      onClick={() => (row.jobNo && (activeTab === 'import-ops' || activeTab === 'export-ops') ? setSelectedJobModal?.(row) : null)}
                      className={`hover:bg-slate-50 dark:hover:bg-slate-800/40 ${activeTab === 'import-ops' || activeTab === 'export-ops' ? 'cursor-pointer' : ''}`}
                    >
                      {reportData.columns.map((c) => (
                        <td
                          key={c.key}
                          className={`px-3.5 py-2.5 whitespace-nowrap ${
                            c.align === 'right' ? 'text-right font-mono tabular-nums' : ''
                          } ${c.key === 'jobNo' ? 'font-mono font-semibold text-blue-700 dark:text-blue-400' : ''}`}
                        >
                          {c.isStatus ? <StatusLabel status={row[c.key] || '—'} /> : formatCell(c, row)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <PaginationBar
              currentPage={safePage}
              totalItems={sortedRows.length}
              pageSize={pageSize}
              onPageChange={setPage}
            />
          </>
        )}
      </div>
    </div>
  );
}
