import React, { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext.jsx';
import { PageHeader, PaginationBar, SortableTh, StatusLabel, Modal, EmptyState } from '../components/CommonUI.jsx';
import { HorizontalBarList } from '../components/Charts.jsx';
import {
  IconDownload,
  IconEdit,
  IconPlus,
  IconSearch,
  IconTrash,
} from '../components/Icons.jsx';
import { exportToCsv, formatDate, formatINR, formatNumber } from '../utils/formatters.js';

const SUB_TABS = [
  { id: 'masterView', label: 'Master View & P&L' },
  { id: 'ffMaster', label: 'FF Master Data' },
  { id: 'purchaseSales', label: 'Purchase & Sales' },
  { id: 'jobPnl', label: 'Job P&L Register' },
  { id: 'monthlySummary', label: 'Monthly Overheads & Summary' },
  { id: 'pricingKpi', label: 'Pricing KPI' },
];

const OVERHEAD_MONTHS = [
  { key: '2026-07', label: 'Jul 2026' },
  { key: '2026-08', label: 'Aug 2026' },
  { key: '2026-09', label: 'Sep 2026' },
  { key: '2026-10', label: 'Oct 2026' },
  { key: '2026-11', label: 'Nov 2026' },
];

const PERIOD_OPTIONS = [
  { id: 'ALL', label: 'All Periods (FY 2026-27)' },
  { id: 'Q2', label: 'Q2 (Jul–Sep 2026)' },
  { id: 'Q3', label: 'Q3 (Oct–Dec 2026)' },
  { id: '2026-07', label: 'July 2026' },
  { id: '2026-08', label: 'August 2026' },
  { id: '2026-09', label: 'September 2026' },
  { id: '2026-10', label: 'October 2026' },
  { id: '2026-11', label: 'November 2026' },
];

function matchesPeriod(monthKey, period) {
  if (period === 'ALL') return true;
  if (period === 'Q2') return ['2026-07', '2026-08', '2026-09'].includes(monthKey);
  if (period === 'Q3') return ['2026-10', '2026-11', '2026-12'].includes(monthKey);
  return monthKey === period;
}

function getOverheadForPeriod(officeOverheads, period) {
  let months = OVERHEAD_MONTHS.map((m) => m.key);
  if (period === 'Q2') months = ['2026-07', '2026-08', '2026-09'];
  else if (period === 'Q3') months = ['2026-10', '2026-11'];
  else if (period !== 'ALL') months = [period];

  return officeOverheads.reduce(
    (sum, oh) => sum + months.reduce((ms, mk) => ms + (Number(oh.monthly?.[mk]) || 0), 0),
    0
  );
}

const EMPTY_FF_FORM = {
  jobNo: '',
  segment: 'Sea Export',
  jobDate: '2026-11-30',
  jobStatus: 'In Progress',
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
};

const EMPTY_PS_FORM = {
  type: 'Sale',
  jobNo: '',
  billNo: '',
  billDate: '2026-11-30',
  vendorCustomer: '',
  book: 'KPS Worldwide',
  chargeHead: 'Ocean Freight / Agency Charges',
  netAmount: '',
  gstPct: '0.18',
  gstActual: '',
  remarks: '',
};

const EMPTY_PRICING_FORM = {
  ref: '',
  linkedJobNo: '',
  inquiryDate: '2026-11-30',
  segment: 'Sea Export',
  customer: '',
  mode: 'Sea',
  role: 'Pricing',
  containerType: '',
  inquiryRecAt: '',
  quoteType: 'Standard',
  quoteSentAt: '',
  quoteStatus: 'Pending',
  buyRate: '',
  sellRate: '',
  teuUnits: '',
  remarks: '',
};

export default function FreightForwardingPage() {
  const {
    data,
    ffFinancials,
    addFfJob,
    updateFfJob,
    deleteFfJob,
    addPurchaseSaleLine,
    deletePurchaseSaleLine,
    updateOfficeOverhead,
    addPricingQuote,
    updatePricingQuote,
    deletePricingQuote,
    requestConfirm,
  } = useApp();

  const [tab, setTab] = useState('masterView');
  const [period, setPeriod] = useState('ALL');
  const rowsPerPage = Number(data.settings.reports.rowsPerPage) || 15;
  const dateFmt = data.settings.reports.dateFormat;

  const { linesWithMatch, pnlRows } = ffFinancials;

  // --- Shared Filters / Sorting / Pagination states ---
  const [ffSearch, setFfSearch] = useState('');
  const [ffSegmentFilter, setFfSegmentFilter] = useState('All');
  const [ffStatusFilter, setFfStatusFilter] = useState('All');
  const [ffSort, setFfSort] = useState({ key: 'jobDate', direction: 'desc' });
  const [ffPage, setFfPage] = useState(1);

  const [psSearch, setPsSearch] = useState('');
  const [psTypeFilter, setPsTypeFilter] = useState('All');
  const [psBookFilter, setPsBookFilter] = useState('All');
  const [psStatusFilter, setPsStatusFilter] = useState('All');
  const [psSort, setPsSort] = useState({ key: 'lineNo', direction: 'desc' });
  const [psPage, setPsPage] = useState(1);

  const [pnlSearch, setPnlSearch] = useState('');
  const [pnlFlagFilter, setPnlFlagFilter] = useState('All');
  const [pnlBillingFilter, setPnlBillingFilter] = useState('All');
  const [pnlSort, setPnlSort] = useState({ key: 'grossProfit', direction: 'desc' });
  const [pnlPage, setPnlPage] = useState(1);

  const [prSearch, setPrSearch] = useState('');
  const [prSegmentFilter, setPrSegmentFilter] = useState('All');
  const [prStatusFilter, setPrStatusFilter] = useState('All');
  const [prPage, setPrPage] = useState(1);

  // --- Modals ---
  const [ffModal, setFfModal] = useState({ open: false, isEdit: false, id: null, form: EMPTY_FF_FORM });
  const [psModalOpen, setPsModalOpen] = useState(false);
  const [psForm, setPsForm] = useState(EMPTY_PS_FORM);
  const [prModal, setPrModal] = useState({ open: false, isEdit: false, id: null, form: EMPTY_PRICING_FORM });

  // --- Master View Aggregations ---
  const masterViewStats = useMemo(() => {
    const scopedJobs = pnlRows.filter((r) => matchesPeriod(r.monthKey, period));
    const segments = ['Sea Export', 'Sea Import', 'Air Export', 'Air Import'];

    const segmentRows = segments.map((seg) => {
      const sub = scopedJobs.filter((j) => j.segment === seg);
      const billed = sub.filter((j) => j.billingStatus === 'Billing Completed').length;
      const saleNet = sub.reduce((s, j) => s + j.saleNet, 0);
      const saleGst = sub.reduce((s, j) => s + j.saleGst, 0);
      const purNet = sub.reduce((s, j) => s + j.purNet, 0);
      const purGst = sub.reduce((s, j) => s + j.purGst, 0);
      const gp = saleNet - purNet;
      const indirect = sub.reduce((s, j) => s + j.indirectAmt, 0);
      const netBeforeOh = gp - indirect;
      return {
        segment: seg,
        jobs: sub.length,
        billed,
        saleNet,
        saleGst,
        purNet,
        purGst,
        gp,
        gpPct: saleNet > 0 ? (gp / saleNet) * 100 : null,
        indirect,
        netBeforeOh,
      };
    });

    const totals = segmentRows.reduce(
      (acc, r) => ({
        jobs: acc.jobs + r.jobs,
        billed: acc.billed + r.billed,
        saleNet: acc.saleNet + r.saleNet,
        saleGst: acc.saleGst + r.saleGst,
        purNet: acc.purNet + r.purNet,
        purGst: acc.purGst + r.purGst,
        gp: acc.gp + r.gp,
        indirect: acc.indirect + r.indirect,
        netBeforeOh: acc.netBeforeOh + r.netBeforeOh,
      }),
      { jobs: 0, billed: 0, saleNet: 0, saleGst: 0, purNet: 0, purGst: 0, gp: 0, indirect: 0, netBeforeOh: 0 }
    );

    const overheads = getOverheadForPeriod(data.officeOverheads, period);
    const netAfterOverheads = totals.netBeforeOh - overheads;
    const unmatchedLines = linesWithMatch.filter((l) => !l.matchedInMaster).length;

    const pricingScoped = data.pricingKpis.filter((p) =>
      matchesPeriod(p.inquiryDate ? p.inquiryDate.slice(0, 7) : '', period)
    );
    const wonQuotes = pricingScoped.filter((p) => (p.quoteStatus || '').toLowerCase() === 'won').length;
    const lostQuotes = pricingScoped.filter((p) => (p.quoteStatus || '').toLowerCase() === 'lost').length;
    const pendingQuotes = pricingScoped.length - wonQuotes - lostQuotes;
    const winRate = pricingScoped.length > 0 ? (wonQuotes / pricingScoped.length) * 100 : null;

    return {
      scopedJobs,
      segmentRows,
      totals,
      overheads,
      netAfterOverheads,
      gpMarginPct: totals.saleNet > 0 ? (totals.gp / totals.saleNet) * 100 : null,
      unmatchedLines,
      pricingCount: pricingScoped.length,
      wonQuotes,
      lostQuotes,
      pendingQuotes,
      winRate,
    };
  }, [pnlRows, period, data.officeOverheads, linesWithMatch, data.pricingKpis]);

  // --- FF Master Filtered/Sorted ---
  const ffSegments = useMemo(
    () => Array.from(new Set(pnlRows.map((j) => j.segment).filter(Boolean))).sort(),
    [pnlRows]
  );
  const ffStatuses = useMemo(
    () => Array.from(new Set(pnlRows.map((j) => j.jobStatus).filter(Boolean))).sort(),
    [pnlRows]
  );

  const filteredFfJobs = useMemo(() => {
    const q = ffSearch.trim().toLowerCase();
    const list = pnlRows.filter((j) => {
      if (ffSegmentFilter !== 'All' && j.segment !== ffSegmentFilter) return false;
      if (ffStatusFilter !== 'All' && j.jobStatus !== ffStatusFilter) return false;
      if (!q) return true;
      return (
        j.jobNo.toLowerCase().includes(q) ||
        (j.customerName || '').toLowerCase().includes(q) ||
        (j.billingParty || '').toLowerCase().includes(q) ||
        (j.hblNo || '').toLowerCase().includes(q) ||
        (j.mblNo || '').toLowerCase().includes(q) ||
        (j.pol || '').toLowerCase().includes(q) ||
        (j.pod || '').toLowerCase().includes(q)
      );
    });
    const mul = ffSort.direction === 'asc' ? 1 : -1;
    list.sort((a, b) => {
      const av = a[ffSort.key] ?? '';
      const bv = b[ffSort.key] ?? '';
      if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * mul;
      return String(av).localeCompare(String(bv)) * mul;
    });
    return list;
  }, [pnlRows, ffSearch, ffSegmentFilter, ffStatusFilter, ffSort]);

  const pagedFfJobs = filteredFfJobs.slice((ffPage - 1) * rowsPerPage, ffPage * rowsPerPage);

  // --- Purchase & Sales Filtered/Sorted ---
  const filteredPsLines = useMemo(() => {
    const q = psSearch.trim().toLowerCase();
    const list = linesWithMatch.filter((l) => {
      if (psTypeFilter !== 'All' && l.type !== psTypeFilter) return false;
      if (psBookFilter !== 'All' && l.book !== psBookFilter) return false;
      if (psStatusFilter !== 'All' && l.lineStatus !== psStatusFilter) return false;
      if (!q) return true;
      return (
        (l.jobNo || '').toLowerCase().includes(q) ||
        (l.billNo || '').toLowerCase().includes(q) ||
        (l.vendorCustomer || '').toLowerCase().includes(q) ||
        (l.chargeHead || '').toLowerCase().includes(q)
      );
    });
    const mul = psSort.direction === 'asc' ? 1 : -1;
    list.sort((a, b) => {
      const av = a[psSort.key] ?? '';
      const bv = b[psSort.key] ?? '';
      if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * mul;
      return String(av).localeCompare(String(bv)) * mul;
    });
    return list;
  }, [linesWithMatch, psSearch, psTypeFilter, psBookFilter, psStatusFilter, psSort]);

  const psSummary = useMemo(() => {
    const sales = filteredPsLines.filter((l) => l.type === 'Sale');
    const purchases = filteredPsLines.filter((l) => l.type === 'Purchase');
    return {
      saleNet: sales.reduce((s, l) => s + l.netAmount, 0),
      saleGst: sales.reduce((s, l) => s + l.gstApplied, 0),
      saleTotal: sales.reduce((s, l) => s + l.total, 0),
      purNet: purchases.reduce((s, l) => s + l.netAmount, 0),
      purGst: purchases.reduce((s, l) => s + l.gstApplied, 0),
      purTotal: purchases.reduce((s, l) => s + l.total, 0),
      purKpsWw: purchases.filter((l) => l.book === 'KPS Worldwide').reduce((s, l) => s + l.netAmount, 0),
      purKpsCo: purchases.filter((l) => l.book === 'KPS & Co').reduce((s, l) => s + l.netAmount, 0),
      unmatched: filteredPsLines.filter((l) => !l.matchedInMaster).length,
    };
  }, [filteredPsLines]);

  const pagedPsLines = filteredPsLines.slice((psPage - 1) * rowsPerPage, psPage * rowsPerPage);

  // --- Job P&L Filtered/Sorted ---
  const filteredPnlRows = useMemo(() => {
    const q = pnlSearch.trim().toLowerCase();
    const list = pnlRows.filter((r) => {
      if (pnlFlagFilter !== 'All' && r.pnlFlag !== pnlFlagFilter) return false;
      if (pnlBillingFilter !== 'All' && r.billingStatus !== pnlBillingFilter) return false;
      if (!q) return true;
      return (
        r.jobNo.toLowerCase().includes(q) ||
        (r.customerName || '').toLowerCase().includes(q) ||
        (r.segment || '').toLowerCase().includes(q)
      );
    });
    const mul = pnlSort.direction === 'asc' ? 1 : -1;
    list.sort((a, b) => {
      const av = a[pnlSort.key] ?? -Infinity;
      const bv = b[pnlSort.key] ?? -Infinity;
      if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * mul;
      return String(av).localeCompare(String(bv)) * mul;
    });
    return list;
  }, [pnlRows, pnlSearch, pnlFlagFilter, pnlBillingFilter, pnlSort]);

  const pnlTotals = useMemo(
    () =>
      filteredPnlRows.reduce(
        (acc, r) => ({
          saleNet: acc.saleNet + r.saleNet,
          saleGst: acc.saleGst + r.saleGst,
          purKpsWw: acc.purKpsWw + r.purKpsWw,
          purKpsCo: acc.purKpsCo + r.purKpsCo,
          purNet: acc.purNet + r.purNet,
          indirectAmt: acc.indirectAmt + r.indirectAmt,
          grossProfit: acc.grossProfit + r.grossProfit,
        }),
        { saleNet: 0, saleGst: 0, purKpsWw: 0, purKpsCo: 0, purNet: 0, indirectAmt: 0, grossProfit: 0 }
      ),
    [filteredPnlRows]
  );

  const pagedPnlRows = filteredPnlRows.slice((pnlPage - 1) * rowsPerPage, pnlPage * rowsPerPage);

  // --- Monthly Summary Table ---
  const monthlyBreakdown = useMemo(() => {
    return OVERHEAD_MONTHS.map((m) => {
      const jobs = pnlRows.filter((r) => r.monthKey === m.key);
      const saleNet = jobs.reduce((s, r) => s + r.saleNet, 0);
      const purNet = jobs.reduce((s, r) => s + r.purNet, 0);
      const gp = saleNet - purNet;
      const jobIndirect = jobs.reduce((s, r) => s + r.indirectAmt, 0);
      const officeOh = data.officeOverheads.reduce(
        (s, oh) => s + (Number(oh.monthly?.[m.key]) || 0),
        0
      );
      const netProfit = gp - jobIndirect - officeOh;
      return {
        ...m,
        jobCount: jobs.length,
        saleNet,
        purNet,
        gp,
        jobIndirect,
        officeOh,
        netProfit,
      };
    });
  }, [pnlRows, data.officeOverheads]);

  // --- Pricing KPI Filtered & Metrics ---
  const pricingSummary = useMemo(() => {
    const all = data.pricingKpis;
    const withRecSent = all.filter((p) => p.inquiryRecAt && p.quoteSentAt);
    const withRates = all.filter((p) => p.buyRate !== null && p.sellRate !== null);
    const won = all.filter((p) => (p.quoteStatus || '').toLowerCase() === 'won').length;
    const lost = all.filter((p) => (p.quoteStatus || '').toLowerCase() === 'lost').length;
    const pending = all.length - won - lost;

    let avgTatHrs = null;
    if (withRecSent.length > 0) {
      const diffs = withRecSent
        .map((p) => {
          const t1 = Date.parse(p.inquiryRecAt);
          const t2 = Date.parse(p.quoteSentAt);
          return !Number.isNaN(t1) && !Number.isNaN(t2) ? (t2 - t1) / 3600000 : null;
        })
        .filter((v) => v !== null && v >= 0);
      if (diffs.length > 0) avgTatHrs = diffs.reduce((s, v) => s + v, 0) / diffs.length;
    }

    let avgGpPerTeu = null;
    if (withRates.length > 0) {
      const vals = withRates.map((p) => (Number(p.sellRate) - Number(p.buyRate)) / (Number(p.teuUnits) || 1));
      avgGpPerTeu = vals.reduce((s, v) => s + v, 0) / vals.length;
    }

    return {
      total: all.length,
      won,
      lost,
      pending,
      winRate: all.length > 0 ? (won / all.length) * 100 : null,
      withRecSentCount: withRecSent.length,
      withRatesCount: withRates.length,
      avgTatHrs,
      avgGpPerTeu,
    };
  }, [data.pricingKpis]);

  const filteredPricing = useMemo(() => {
    const q = prSearch.trim().toLowerCase();
    return data.pricingKpis.filter((p) => {
      if (prSegmentFilter !== 'All' && p.segment !== prSegmentFilter) return false;
      if (prStatusFilter !== 'All' && p.quoteStatus !== prStatusFilter) return false;
      if (!q) return true;
      return (
        (p.ref || '').toLowerCase().includes(q) ||
        (p.customer || '').toLowerCase().includes(q) ||
        (p.linkedJobNo || '').toLowerCase().includes(q) ||
        (p.remarks || '').toLowerCase().includes(q)
      );
    });
  }, [data.pricingKpis, prSearch, prSegmentFilter, prStatusFilter]);

  const pagedPricing = filteredPricing.slice((prPage - 1) * rowsPerPage, prPage * rowsPerPage);

  // --- Handlers ---
  const toggleSort = (setter, current, key) => {
    setter(
      current.key === key
        ? { key, direction: current.direction === 'asc' ? 'desc' : 'asc' }
        : { key, direction: 'asc' }
    );
  };

  const handleFfSubmit = (e) => {
    e.preventDefault();
    const payload = {
      ...ffModal.form,
      weightKg: ffModal.form.weightKg !== '' ? Number(ffModal.form.weightKg) : null,
    };
    if (ffModal.isEdit) {
      updateFfJob(ffModal.id, payload);
      setFfModal({ open: false, isEdit: false, id: null, form: EMPTY_FF_FORM });
    } else {
      const res = addFfJob(payload);
      if (res.ok) setFfModal({ open: false, isEdit: false, id: null, form: EMPTY_FF_FORM });
    }
  };

  const handlePsSubmit = (e) => {
    e.preventDefault();
    if (!psForm.jobNo || !psForm.vendorCustomer) return;
    addPurchaseSaleLine({
      ...psForm,
      lineNo: (data.purchaseSales?.length || 0) + 1,
      netAmount: Number(psForm.netAmount) || 0,
      gstPct: psForm.gstPct !== '' ? Number(psForm.gstPct) : null,
      gstActual: psForm.gstActual !== '' ? Number(psForm.gstActual) : null,
    });
    setPsForm(EMPTY_PS_FORM);
    setPsModalOpen(false);
  };

  const handlePricingSubmit = (e) => {
    e.preventDefault();
    if (prModal.isEdit) {
      updatePricingQuote(prModal.id, {
        ...prModal.form,
        buyRate: prModal.form.buyRate !== '' ? Number(prModal.form.buyRate) : null,
        sellRate: prModal.form.sellRate !== '' ? Number(prModal.form.sellRate) : null,
        teuUnits: prModal.form.teuUnits !== '' ? Number(prModal.form.teuUnits) : null,
      });
      setPrModal({ open: false, isEdit: false, id: null, form: EMPTY_PRICING_FORM });
    } else {
      const res = addPricingQuote(prModal.form);
      if (res.ok) setPrModal({ open: false, isEdit: false, id: null, form: EMPTY_PRICING_FORM });
    }
  };

  const handleExportCurrentTab = () => {
    if (tab === 'ffMaster') {
      exportToCsv(
        'KPS_FF_Master_Data',
        ['Job No', 'Segment', 'Job Date', 'Job Status', 'Customer Name', 'Billing Party', 'POL', 'POD', 'HBL No', 'MBL No', 'Liner / Airline', 'Gross Profit', 'Billing Status'],
        filteredFfJobs.map((j) => [
          j.jobNo, j.segment, j.jobDate, j.jobStatus, j.customerName, j.billingParty, j.pol, j.pod, j.hblNo, j.mblNo, j.linerAirline, j.grossProfit, j.billingStatus,
        ])
      );
    } else if (tab === 'purchaseSales') {
      exportToCsv(
        'KPS_FF_Purchase_Sales',
        ['Line #', 'Type', 'Job No', 'Bill / Inv No', 'Bill Date', 'Vendor / Customer', 'Book', 'Charge Head', 'Net Amount', 'GST', 'Total', 'Status', 'Matched In Master'],
        filteredPsLines.map((l) => [
          l.lineNo, l.type, l.jobNo, l.billNo, l.billDate, l.vendorCustomer, l.book, l.chargeHead, l.netAmount, l.gstApplied.toFixed(2), l.total.toFixed(2), l.lineStatus, l.matchedInMaster ? 'Yes' : 'No',
        ])
      );
    } else if (tab === 'jobPnl') {
      exportToCsv(
        'KPS_FF_Job_PnL_Register',
        ['Job No', 'Segment', 'Job Date', 'Customer', 'Sale Net', 'Sale GST', 'Pur KPS WW', 'Pur KPS & Co', 'Pur Net', 'Indirect Exp', 'Gross Profit', 'GP %', 'P&L Flag', 'Billing Status'],
        filteredPnlRows.map((r) => [
          r.jobNo, r.segment, r.jobDate, r.customerName, r.saleNet, r.saleGst.toFixed(2), r.purKpsWw, r.purKpsCo, r.purNet, r.indirectAmt, r.grossProfit, r.gpMarginPct !== null ? `${(r.gpMarginPct * 100).toFixed(1)}%` : '', r.pnlFlag, r.billingStatus,
        ])
      );
    } else if (tab === 'pricingKpi') {
      exportToCsv(
        'KPS_FF_Pricing_KPI',
        ['Ref #', 'Linked Job', 'Inquiry Date', 'Segment', 'Customer', 'Quote Status', 'Buy Rate', 'Sell Rate', 'TEU Units', 'Remarks'],
        filteredPricing.map((p) => [
          p.ref, p.linkedJobNo, p.inquiryDate || p.inquiryDateRaw, p.segment, p.customer, p.quoteStatus, p.buyRate ?? '', p.sellRate ?? '', p.teuUnits ?? '', p.remarks,
        ])
      );
    } else {
      exportToCsv(
        'KPS_FF_Monthly_Summary',
        ['Month', 'FF Jobs', 'Sale Net (INR)', 'Purchase Net (INR)', 'Gross Profit (INR)', 'Job Indirect (INR)', 'Office Overheads (INR)', 'Net Profit After Overheads (INR)'],
        monthlyBreakdown.map((m) => [
          m.label, m.jobCount, m.saleNet, m.purNet, m.gp, m.jobIndirect, m.officeOh, m.netProfit,
        ])
      );
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="KPS Freight Forwarding Master & P&L"
        subtitle="Source: KPS-FF-Master Sheet.xlsx — Financial ledger, Job P&L, Monthly Overheads, and Pricing KPIs kept strictly separate from CHA operational KPIs."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportCurrentTab}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
            >
              <IconDownload className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
            {tab === 'ffMaster' && (
              <button
                type="button"
                onClick={() => setFfModal({ open: true, isEdit: false, id: null, form: EMPTY_FF_FORM })}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md bg-blue-700 hover:bg-blue-800 text-white transition-colors"
              >
                <IconPlus className="w-3.5 h-3.5" />
                <span>Add FF Job</span>
              </button>
            )}
            {tab === 'purchaseSales' && (
              <button
                type="button"
                onClick={() => setPsModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md bg-blue-700 hover:bg-blue-800 text-white transition-colors"
              >
                <IconPlus className="w-3.5 h-3.5" />
                <span>Add Ledger Line</span>
              </button>
            )}
            {tab === 'pricingKpi' && (
              <button
                type="button"
                onClick={() => setPrModal({ open: true, isEdit: false, id: null, form: EMPTY_PRICING_FORM })}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md bg-blue-700 hover:bg-blue-800 text-white transition-colors"
              >
                <IconPlus className="w-3.5 h-3.5" />
                <span>Add Inquiry / Quote</span>
              </button>
            )}
          </div>
        }
      />

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 dark:border-slate-800 pb-2">
        {SUB_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
              tab === t.id
                ? 'bg-[#0B1B3B] text-white dark:bg-blue-700'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: MASTER VIEW & SEGMENT P&L */}
      {tab === 'masterView' && (
        <div className="space-y-5">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Freight Forwarding Executive Overview (Master View)
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Dynamic segment P&L and office overhead reconciliation computed directly from Master Data & Purchase/Sales ledgers.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <label className="text-xs font-medium text-slate-600 dark:text-slate-300">Select Period:</label>
              <select
                value={period}
                onChange={(e) => setPeriod(e.target.value)}
                className="px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                {PERIOD_OPTIONS.map((p) => (
                  <option key={p.id} value={p.id}>{p.label}</option>
                ))}
              </select>
            </div>
          </div>

          {/* KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-6 gap-3.5">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 uppercase">FF Jobs (Period)</div>
              <div className="mt-1 text-2xl font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100">
                {masterViewStats.totals.jobs}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">{masterViewStats.totals.billed} billed completed</div>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 uppercase">Total Sale Net</div>
              <div className="mt-1 text-lg font-mono tabular-nums font-bold text-blue-700 dark:text-blue-400">
                {formatINR(masterViewStats.totals.saleNet, 0)}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">GST: {formatINR(masterViewStats.totals.saleGst, 0)}</div>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 uppercase">Direct Purchases</div>
              <div className="mt-1 text-lg font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100">
                {formatINR(masterViewStats.totals.purNet, 0)}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">GST: {formatINR(masterViewStats.totals.purGst, 0)}</div>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 uppercase">Gross Profit & GP%</div>
              <div className="mt-1 text-lg font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400">
                {formatINR(masterViewStats.totals.gp, 0)}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                Margin: {masterViewStats.gpMarginPct !== null ? `${masterViewStats.gpMarginPct.toFixed(1)}%` : 'N/A'}
              </div>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 uppercase">Office Overheads</div>
              <div className="mt-1 text-lg font-mono tabular-nums font-bold text-amber-700 dark:text-amber-400">
                {formatINR(masterViewStats.overheads, 0)}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">13 indirect expense heads</div>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 uppercase">Net Profit (After OH)</div>
              <div className={`mt-1 text-lg font-mono tabular-nums font-bold ${
                masterViewStats.netAfterOverheads >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
              }`}>
                {formatINR(masterViewStats.netAfterOverheads, 0)}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                Quotes Won: {masterViewStats.wonQuotes}/{masterViewStats.pricingCount}
              </div>
            </div>
          </div>

          {/* Segment P&L Table */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Segment-wise Revenue, Cost & Gross Profit</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">Grouped across Sea Export, Sea Import, Air Export, and Air Import</p>
              </div>
              <span className="text-[11px] font-mono text-slate-500">
                Unmatched Purchase/Sale lines: {masterViewStats.unmatchedLines}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[820px] text-xs">
                <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Segment</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Jobs</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Billed</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Sale Net</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Sale GST</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Purchase Net</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Gross Profit</th>
                    <th className="px-4 py-2.5 font-semibold text-right">GP %</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Indirect Exp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {masterViewStats.segmentRows.map((r) => (
                    <tr key={r.segment} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-2.5 font-medium text-slate-900 dark:text-slate-100">{r.segment}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">{r.jobs}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">{r.billed}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-blue-700 dark:text-blue-400">{formatINR(r.saleNet, 2)}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-500">{formatINR(r.saleGst, 2)}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">{formatINR(r.purNet, 2)}</td>
                      <td className={`px-4 py-2.5 text-right font-mono tabular-nums font-semibold ${r.gp >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                        {formatINR(r.gp, 2)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                        {r.gpPct !== null ? `${r.gpPct.toFixed(1)}%` : '—'}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">{formatINR(r.indirect, 0)}</td>
                    </tr>
                  ))}
                  <tr className="bg-slate-50 dark:bg-slate-950 font-semibold border-t border-slate-300 dark:border-slate-700">
                    <td className="px-4 py-2.5 text-slate-900 dark:text-slate-100">Total ({period})</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">{masterViewStats.totals.jobs}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">{masterViewStats.totals.billed}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-blue-700 dark:text-blue-400">{formatINR(masterViewStats.totals.saleNet, 2)}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-500">{formatINR(masterViewStats.totals.saleGst, 2)}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">{formatINR(masterViewStats.totals.purNet, 2)}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">{formatINR(masterViewStats.totals.gp, 2)}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                      {masterViewStats.gpMarginPct !== null ? `${masterViewStats.gpMarginPct.toFixed(1)}%` : '—'}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">{formatINR(masterViewStats.totals.indirect, 0)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Segment Visual & Alerts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">Segment Revenue Share (Sale Net)</h3>
              <HorizontalBarList
                items={masterViewStats.segmentRows
                  .filter((r) => r.saleNet > 0)
                  .map((r) => ({
                    label: r.segment,
                    sublabel: `${r.jobs} jobs · GP ${formatINR(r.gp, 0)}`,
                    value: r.saleNet,
                    displayValue: formatINR(r.saleNet, 0),
                  }))}
                barColor="#1D4ED8"
              />
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">Exceptions & Unbilled Attention List</h3>
              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {masterViewStats.scopedJobs
                  .filter((j) => j.pnlFlag !== 'Profit' || j.billingStatus !== 'Billing Completed')
                  .slice(0, 8)
                  .map((j) => (
                    <div key={j.id} className="flex items-center justify-between gap-2 p-2.5 rounded-md border border-slate-200 dark:border-slate-800 text-xs">
                      <div className="min-w-0">
                        <div className="font-mono font-semibold text-blue-700 dark:text-blue-400">
                          {j.jobNo} <span className="font-sans font-normal text-slate-500">· {j.segment}</span>
                        </div>
                        <div className="text-slate-600 dark:text-slate-300 truncate">{j.customerName}</div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <StatusLabel status={j.pnlFlag} />
                        <StatusLabel status={j.billingStatus} />
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: FF MASTER DATA */}
      {tab === 'ffMaster' && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-5 relative">
              <IconSearch className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={ffSearch}
                onChange={(e) => { setFfSearch(e.target.value); setFfPage(1); }}
                placeholder="Search FF Job No, Customer, HBL, MBL, POL, POD..."
                className="w-full pl-9 pr-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div className="md:col-span-3">
              <select
                value={ffSegmentFilter}
                onChange={(e) => { setFfSegmentFilter(e.target.value); setFfPage(1); }}
                className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                <option value="All">All Segments ({pnlRows.length})</option>
                {ffSegments.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div className="md:col-span-2">
              <select
                value={ffStatusFilter}
                onChange={(e) => { setFfStatusFilter(e.target.value); setFfPage(1); }}
                className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                <option value="All">All Statuses</option>
                {ffStatuses.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div className="md:col-span-2 flex items-center justify-end text-xs text-slate-500">
              Showing {filteredFfJobs.length} / {pnlRows.length}
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
            {pagedFfJobs.length === 0 ? (
              <EmptyState title="No Freight Forwarding jobs found" description="Try clearing search filters." />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[1150px] text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300">
                    <tr>
                      <SortableTh label="FF Job No" sortKey="jobNo" sortConfig={ffSort} onSort={(k) => toggleSort(setFfSort, ffSort, k)} />
                      <SortableTh label="Segment" sortKey="segment" sortConfig={ffSort} onSort={(k) => toggleSort(setFfSort, ffSort, k)} />
                      <SortableTh label="Job Date" sortKey="jobDate" sortConfig={ffSort} onSort={(k) => toggleSort(setFfSort, ffSort, k)} />
                      <th className="px-3.5 py-2.5 font-semibold">Status</th>
                      <SortableTh label="Customer" sortKey="customerName" sortConfig={ffSort} onSort={(k) => toggleSort(setFfSort, ffSort, k)} />
                      <th className="px-3.5 py-2.5 font-semibold">POL / POD</th>
                      <th className="px-3.5 py-2.5 font-semibold">HBL / MBL</th>
                      <th className="px-3.5 py-2.5 font-semibold">Liner / Airline</th>
                      <SortableTh label="Sale Net" sortKey="saleNet" sortConfig={ffSort} onSort={(k) => toggleSort(setFfSort, ffSort, k)} align="right" />
                      <SortableTh label="Gross Profit" sortKey="grossProfit" sortConfig={ffSort} onSort={(k) => toggleSort(setFfSort, ffSort, k)} align="right" />
                      <th className="px-3.5 py-2.5 font-semibold">Billing</th>
                      <th className="px-3.5 py-2.5 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {pagedFfJobs.map((j) => (
                      <tr key={j.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="px-3.5 py-2.5 font-mono font-semibold text-blue-700 dark:text-blue-400 whitespace-nowrap">{j.jobNo}</td>
                        <td className="px-3.5 py-2.5 whitespace-nowrap">{j.segment}</td>
                        <td className="px-3.5 py-2.5 font-mono tabular-nums whitespace-nowrap">{formatDate(j.jobDate, dateFmt)}</td>
                        <td className="px-3.5 py-2.5 whitespace-nowrap"><StatusLabel status={j.jobStatus} /></td>
                        <td className="px-3.5 py-2.5 max-w-[200px] truncate" title={j.customerName}>{j.customerName}</td>
                        <td className="px-3.5 py-2.5 max-w-[160px] truncate text-slate-600 dark:text-slate-300">
                          {[j.pol, j.pod].filter(Boolean).join(' → ') || '—'}
                        </td>
                        <td className="px-3.5 py-2.5 font-mono text-[11px] text-slate-600 dark:text-slate-300">
                          <div>{j.hblNo || '—'}</div>
                          <div className="text-slate-400">{j.mblNo || ''}</div>
                        </td>
                        <td className="px-3.5 py-2.5 max-w-[140px] truncate">{j.linerAirline || '—'}</td>
                        <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">{formatINR(j.saleNet, 0)}</td>
                        <td className={`px-3.5 py-2.5 text-right font-mono tabular-nums font-semibold ${j.grossProfit >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600'}`}>
                          {formatINR(j.grossProfit, 0)}
                        </td>
                        <td className="px-3.5 py-2.5 whitespace-nowrap"><StatusLabel status={j.billingStatus} /></td>
                        <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setFfModal({ open: true, isEdit: true, id: j.id, form: { ...EMPTY_FF_FORM, ...j, weightKg: j.weightKg ?? '' } })}
                              className="text-slate-500 hover:text-blue-700 dark:hover:text-blue-400"
                              title="Edit FF job"
                            >
                              <IconEdit className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                requestConfirm({
                                  title: `Delete FF Job ${j.jobNo}`,
                                  message: 'Remove this FF Master record from localStorage? Associated Purchase/Sales lines will show as unmatched.',
                                  confirmLabel: 'Delete Job',
                                  danger: true,
                                  onConfirm: () => deleteFfJob(j.id),
                                })
                              }
                              className="text-slate-500 hover:text-rose-600"
                              title="Delete FF job"
                            >
                              <IconTrash className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <PaginationBar
              currentPage={ffPage}
              totalItems={filteredFfJobs.length}
              pageSize={rowsPerPage}
              onPageChange={setFfPage}
            />
          </div>
        </div>
      )}

      {/* TAB 3: PURCHASE & SALES LEDGER */}
      {tab === 'purchaseSales' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5">
              <div className="text-[11px] text-slate-500 uppercase">Filtered Sale Net / Total</div>
              <div className="mt-1 text-lg font-mono font-bold text-blue-700 dark:text-blue-400">{formatINR(psSummary.saleNet, 2)}</div>
              <div className="text-[11px] text-slate-500">Incl. GST: {formatINR(psSummary.saleTotal, 2)}</div>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5">
              <div className="text-[11px] text-slate-500 uppercase">Filtered Purchase Net / Total</div>
              <div className="mt-1 text-lg font-mono font-bold text-slate-900 dark:text-slate-100">{formatINR(psSummary.purNet, 2)}</div>
              <div className="text-[11px] text-slate-500">Incl. GST: {formatINR(psSummary.purTotal, 2)}</div>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5">
              <div className="text-[11px] text-slate-500 uppercase">Purchases by Entity Book</div>
              <div className="mt-1 text-xs font-mono text-slate-800 dark:text-slate-200">
                KPS WW: {formatINR(psSummary.purKpsWw, 0)}
              </div>
              <div className="text-xs font-mono text-slate-600 dark:text-slate-400">
                KPS &amp; Co: {formatINR(psSummary.purKpsCo, 0)}
              </div>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5">
              <div className="text-[11px] text-slate-500 uppercase">Master Cross-Check</div>
              <div className={`mt-1 text-lg font-mono font-bold ${psSummary.unmatched === 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600'}`}>
                {psSummary.unmatched === 0 ? '100% Matched' : `${psSummary.unmatched} Unmatched`}
              </div>
              <div className="text-[11px] text-slate-500">{filteredPsLines.length} lines displayed</div>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-5 relative">
              <IconSearch className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={psSearch}
                onChange={(e) => { setPsSearch(e.target.value); setPsPage(1); }}
                placeholder="Search Job No, Bill/Inv No, Vendor/Customer, Charge Head..."
                className="w-full pl-9 pr-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div className="md:col-span-2">
              <select
                value={psTypeFilter}
                onChange={(e) => { setPsTypeFilter(e.target.value); setPsPage(1); }}
                className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="All">Type: All</option>
                <option value="Sale">Sale</option>
                <option value="Purchase">Purchase</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <select
                value={psBookFilter}
                onChange={(e) => { setPsBookFilter(e.target.value); setPsPage(1); }}
                className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="All">Book: All</option>
                <option value="KPS Worldwide">KPS Worldwide</option>
                <option value="KPS & Co">KPS &amp; Co</option>
              </select>
            </div>
            <div className="md:col-span-3">
              <select
                value={psStatusFilter}
                onChange={(e) => { setPsStatusFilter(e.target.value); setPsPage(1); }}
                className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="All">Status: All</option>
                <option value="Invoiced">Invoiced</option>
                <option value="Pending invoice">Pending invoice</option>
                <option value="Booked">Booked</option>
                <option value="Bill awaited">Bill awaited</option>
              </select>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[1080px] text-xs">
                <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300">
                  <tr>
                    <SortableTh label="#" sortKey="lineNo" sortConfig={psSort} onSort={(k) => toggleSort(setPsSort, psSort, k)} />
                    <th className="px-3 py-2.5 font-semibold">Type</th>
                    <SortableTh label="Job No" sortKey="jobNo" sortConfig={psSort} onSort={(k) => toggleSort(setPsSort, psSort, k)} />
                    <th className="px-3 py-2.5 font-semibold">Bill / Inv No</th>
                    <SortableTh label="Bill Date" sortKey="billDate" sortConfig={psSort} onSort={(k) => toggleSort(setPsSort, psSort, k)} />
                    <th className="px-3 py-2.5 font-semibold">Vendor / Customer</th>
                    <th className="px-3 py-2.5 font-semibold">Book</th>
                    <th className="px-3 py-2.5 font-semibold">Charge Head</th>
                    <SortableTh label="Net Amount" sortKey="netAmount" sortConfig={psSort} onSort={(k) => toggleSort(setPsSort, psSort, k)} align="right" />
                    <th className="px-3 py-2.5 font-semibold text-right">GST Applied</th>
                    <SortableTh label="Total" sortKey="total" sortConfig={psSort} onSort={(k) => toggleSort(setPsSort, psSort, k)} align="right" />
                    <th className="px-3 py-2.5 font-semibold">Status</th>
                    <th className="px-3 py-2.5 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {pagedPsLines.map((l) => (
                    <tr key={l.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-3 py-2 font-mono text-slate-500">{l.lineNo}</td>
                      <td className="px-3 py-2">
                        <span className={`px-2 py-0.5 rounded text-[11px] font-medium ${
                          l.type === 'Sale' ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300' : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                        }`}>
                          {l.type}
                        </span>
                      </td>
                      <td className="px-3 py-2 font-mono font-medium text-blue-700 dark:text-blue-400 whitespace-nowrap">
                        {l.jobNo}
                        {!l.matchedInMaster && <span className="ml-1 text-[10px] text-rose-600">(Unmatched)</span>}
                      </td>
                      <td className="px-3 py-2 font-mono text-[11px]">{l.billNo || '—'}</td>
                      <td className="px-3 py-2 font-mono tabular-nums whitespace-nowrap">{formatDate(l.billDate, dateFmt)}</td>
                      <td className="px-3 py-2 max-w-[180px] truncate" title={l.vendorCustomer}>{l.vendorCustomer}</td>
                      <td className="px-3 py-2 whitespace-nowrap">{l.book}</td>
                      <td className="px-3 py-2 max-w-[160px] truncate">{l.chargeHead}</td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">{formatINR(l.netAmount, 2)}</td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-500">{formatINR(l.gstApplied, 2)}</td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums font-semibold">{formatINR(l.total, 2)}</td>
                      <td className="px-3 py-2 whitespace-nowrap"><StatusLabel status={l.lineStatus} /></td>
                      <td className="px-3 py-2 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            requestConfirm({
                              title: `Delete ${l.type} Line #${l.lineNo}`,
                              message: `Remove ${l.chargeHead} (${formatINR(l.netAmount, 2)}) for Job ${l.jobNo}?`,
                              confirmLabel: 'Delete Line',
                              danger: true,
                              onConfirm: () => deletePurchaseSaleLine(l.id),
                            })
                          }
                          className="text-slate-400 hover:text-rose-600"
                          title="Delete ledger line"
                        >
                          <IconTrash className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <PaginationBar currentPage={psPage} totalItems={filteredPsLines.length} pageSize={rowsPerPage} onPageChange={setPsPage} />
          </div>
        </div>
      )}

      {/* TAB 4: JOB P&L REGISTER */}
      {tab === 'jobPnl' && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-5 relative">
              <IconSearch className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={pnlSearch}
                onChange={(e) => { setPnlSearch(e.target.value); setPnlPage(1); }}
                placeholder="Search Job No, Customer, Segment..."
                className="w-full pl-9 pr-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div className="md:col-span-3">
              <select
                value={pnlFlagFilter}
                onChange={(e) => { setPnlFlagFilter(e.target.value); setPnlPage(1); }}
                className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="All">P&amp;L Flag: All</option>
                <option value="Profit">Profit</option>
                <option value="Low margin">Low margin (&lt;10%)</option>
                <option value="Loss">Loss</option>
                <option value="Buy not booked">Buy not booked</option>
                <option value="No sale – cost only">No sale – cost only</option>
                <option value="Not billed">Not billed</option>
              </select>
            </div>
            <div className="md:col-span-3">
              <select
                value={pnlBillingFilter}
                onChange={(e) => { setPnlBillingFilter(e.target.value); setPnlPage(1); }}
                className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="All">Billing Status: All</option>
                <option value="Billing Completed">Billing Completed</option>
                <option value="Partly Billed">Partly Billed</option>
                <option value="Not Billed">Not Billed</option>
              </select>
            </div>
            <div className="md:col-span-1 flex items-center justify-end text-xs text-slate-500">
              {filteredPnlRows.length} jobs
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[1120px] text-xs">
                <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300">
                  <tr>
                    <SortableTh label="Job No" sortKey="jobNo" sortConfig={pnlSort} onSort={(k) => toggleSort(setPnlSort, pnlSort, k)} />
                    <SortableTh label="Segment" sortKey="segment" sortConfig={pnlSort} onSort={(k) => toggleSort(setPnlSort, pnlSort, k)} />
                    <SortableTh label="Customer" sortKey="customerName" sortConfig={pnlSort} onSort={(k) => toggleSort(setPnlSort, pnlSort, k)} />
                    <SortableTh label="Sale Net" sortKey="saleNet" sortConfig={pnlSort} onSort={(k) => toggleSort(setPnlSort, pnlSort, k)} align="right" />
                    <th className="px-3 py-2.5 font-semibold text-right">Sale GST</th>
                    <th className="px-3 py-2.5 font-semibold text-right">Pur KPS WW</th>
                    <th className="px-3 py-2.5 font-semibold text-right">Pur KPS &amp; Co</th>
                    <SortableTh label="Total Pur Net" sortKey="purNet" sortConfig={pnlSort} onSort={(k) => toggleSort(setPnlSort, pnlSort, k)} align="right" />
                    <SortableTh label="Gross Profit" sortKey="grossProfit" sortConfig={pnlSort} onSort={(k) => toggleSort(setPnlSort, pnlSort, k)} align="right" />
                    <th className="px-3 py-2.5 font-semibold text-right">GP %</th>
                    <th className="px-3 py-2.5 font-semibold">P&amp;L Flag</th>
                    <th className="px-3 py-2.5 font-semibold">Billing</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {pagedPnlRows.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-3 py-2.5 font-mono font-semibold text-blue-700 dark:text-blue-400 whitespace-nowrap">{r.jobNo}</td>
                      <td className="px-3 py-2.5 whitespace-nowrap">{r.segment}</td>
                      <td className="px-3 py-2.5 max-w-[190px] truncate" title={r.customerName}>{r.customerName}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">{formatINR(r.saleNet, 2)}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-500">{formatINR(r.saleGst, 2)}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">{formatINR(r.purKpsWw, 2)}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">{formatINR(r.purKpsCo, 2)}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">{formatINR(r.purNet, 2)}</td>
                      <td className={`px-3 py-2.5 text-right font-mono tabular-nums font-semibold ${
                        r.grossProfit >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                      }`}>
                        {formatINR(r.grossProfit, 2)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                        {r.gpMarginPct !== null ? `${(r.gpMarginPct * 100).toFixed(1)}%` : '—'}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap"><StatusLabel status={r.pnlFlag} /></td>
                      <td className="px-3 py-2.5 whitespace-nowrap"><StatusLabel status={r.billingStatus} /></td>
                    </tr>
                  ))}
                  <tr className="bg-slate-50 dark:bg-slate-950 font-semibold border-t border-slate-300 dark:border-slate-700">
                    <td colSpan={3} className="px-3 py-2.5">Filtered Register Totals ({filteredPnlRows.length} jobs)</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">{formatINR(pnlTotals.saleNet, 2)}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-500">{formatINR(pnlTotals.saleGst, 2)}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">{formatINR(pnlTotals.purKpsWw, 2)}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">{formatINR(pnlTotals.purKpsCo, 2)}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">{formatINR(pnlTotals.purNet, 2)}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">{formatINR(pnlTotals.grossProfit, 2)}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                      {pnlTotals.saleNet > 0 ? `${((pnlTotals.grossProfit / pnlTotals.saleNet) * 100).toFixed(1)}%` : '—'}
                    </td>
                    <td colSpan={2} />
                  </tr>
                </tbody>
              </table>
            </div>
            <PaginationBar currentPage={pnlPage} totalItems={filteredPnlRows.length} pageSize={rowsPerPage} onPageChange={setPnlPage} />
          </div>
        </div>
      )}

      {/* TAB 5: MONTHLY SUMMARY & OFFICE OVERHEADS */}
      {tab === 'monthlySummary' && (
        <div className="space-y-5">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Monthly Freight Forwarding P&amp;L Rollup</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Net Profit = Gross Profit - Job Indirect Expenses - Monthly Office Overheads</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[780px] text-xs">
                <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Month</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Jobs</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Sale Net</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Direct Pur Net</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Gross Profit</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Office Overheads</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Net Profit After OH</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {monthlyBreakdown.map((m) => (
                    <tr key={m.key} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-2.5 font-medium text-slate-900 dark:text-slate-100">{m.label}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">{m.jobCount}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-blue-700 dark:text-blue-400">{formatINR(m.saleNet, 0)}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">{formatINR(m.purNet, 0)}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">{formatINR(m.gp, 0)}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-amber-700 dark:text-amber-400">{formatINR(m.officeOh, 0)}</td>
                      <td className={`px-4 py-2.5 text-right font-mono tabular-nums font-bold ${m.netProfit >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                        {formatINR(m.netProfit, 0)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Office Indirect Overheads (Editable Monthly Grid)</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">From Indirect_Expenses_0a3cbe4b.csv — Edit any monthly expense cell to recalculate Monthly Net Profit and Master View immediately.</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[820px] text-xs">
                <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Expense Head</th>
                    {OVERHEAD_MONTHS.map((m) => (
                      <th key={m.key} className="px-3 py-2.5 font-semibold text-right">{m.label}</th>
                    ))}
                    <th className="px-4 py-2.5 font-semibold text-right">FY Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {data.officeOverheads.map((oh) => {
                    const rowTotal = OVERHEAD_MONTHS.reduce((s, m) => s + (Number(oh.monthly?.[m.key]) || 0), 0);
                    return (
                      <tr key={oh.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="px-4 py-2 font-medium text-slate-900 dark:text-slate-100">{oh.expenseHead}</td>
                        {OVERHEAD_MONTHS.map((m) => (
                          <td key={m.key} className="px-3 py-1.5 text-right">
                            <input
                              type="number"
                              min="0"
                              value={oh.monthly?.[m.key] ?? 0}
                              onChange={(e) => updateOfficeOverhead(oh.id, m.key, e.target.value)}
                              className="w-24 text-right px-2 py-1 text-xs font-mono tabular-nums rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                            />
                          </td>
                        ))}
                        <td className="px-4 py-2 text-right font-mono tabular-nums font-semibold">{formatINR(rowTotal, 0)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: PRICING KPI */}
      {tab === 'pricingKpi' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5">
              <div className="text-[11px] text-slate-500 uppercase">Total Inquiries</div>
              <div className="mt-1 text-2xl font-mono font-bold text-slate-900 dark:text-slate-100">{pricingSummary.total}</div>
              <div className="text-[11px] text-slate-500">{pricingSummary.pending} pending</div>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5">
              <div className="text-[11px] text-slate-500 uppercase">Won Quotes &amp; Win Rate</div>
              <div className="mt-1 text-2xl font-mono font-bold text-emerald-700 dark:text-emerald-400">
                {pricingSummary.won}{' '}
                <span className="text-sm font-normal">
                  ({pricingSummary.winRate !== null ? `${pricingSummary.winRate.toFixed(1)}%` : '—'})
                </span>
              </div>
              <div className="text-[11px] text-slate-500">{pricingSummary.lost} lost</div>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5">
              <div className="text-[11px] text-slate-500 uppercase">Avg Quote TAT (Hours)</div>
              <div className="mt-1 text-lg font-mono font-bold text-slate-900 dark:text-slate-100">
                {pricingSummary.avgTatHrs !== null ? `${pricingSummary.avgTatHrs.toFixed(1)} hrs` : 'Unavailable'}
              </div>
              <div className="text-[11px] text-amber-700 dark:text-amber-400">
                {pricingSummary.withRecSentCount > 0
                  ? `${pricingSummary.withRecSentCount} quotes timed`
                  : 'Timestamps blank in CSV'}
              </div>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5">
              <div className="text-[11px] text-slate-500 uppercase">Avg GP / TEU (Rates)</div>
              <div className="mt-1 text-lg font-mono font-bold text-slate-900 dark:text-slate-100">
                {pricingSummary.avgGpPerTeu !== null ? formatINR(pricingSummary.avgGpPerTeu, 0) : 'Unavailable'}
              </div>
              <div className="text-[11px] text-amber-700 dark:text-amber-400">
                {pricingSummary.withRatesCount > 0
                  ? `${pricingSummary.withRatesCount} quotes with Buy/Sell`
                  : 'Buy/Sell rates blank in CSV'}
              </div>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5">
              <div className="text-[11px] text-slate-500 uppercase">SLA Benchmark</div>
              <div className="mt-1 text-lg font-mono font-bold text-blue-700 dark:text-blue-400">2 hrs / 24–72 hrs</div>
              <div className="text-[11px] text-slate-500">Std Sea vs Complex Air/ODC</div>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-5 relative">
              <IconSearch className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={prSearch}
                onChange={(e) => { setPrSearch(e.target.value); setPrPage(1); }}
                placeholder="Search Ref #, Customer, Linked Job No, Remarks..."
                className="w-full pl-9 pr-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div className="md:col-span-3">
              <select
                value={prSegmentFilter}
                onChange={(e) => { setPrSegmentFilter(e.target.value); setPrPage(1); }}
                className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="All">All Segments</option>
                <option value="Sea Export">Sea Export</option>
                <option value="Sea Import">Sea Import</option>
                <option value="Air Export">Air Export</option>
                <option value="Air Import">Air Import</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <select
                value={prStatusFilter}
                onChange={(e) => { setPrStatusFilter(e.target.value); setPrPage(1); }}
                className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="All">All Quote Statuses</option>
                <option value="Won">Won</option>
                <option value="Lost">Lost</option>
                <option value="Pending">Pending</option>
              </select>
            </div>
            <div className="md:col-span-2 flex items-center justify-end text-xs text-slate-500">
              {formatNumber(filteredPricing.length)} inquiries
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[960px] text-xs">
                <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300">
                  <tr>
                    <th className="px-3 py-2.5 font-semibold">Ref #</th>
                    <th className="px-3 py-2.5 font-semibold">Inquiry Date</th>
                    <th className="px-3 py-2.5 font-semibold">Segment</th>
                    <th className="px-3 py-2.5 font-semibold">Customer</th>
                    <th className="px-3 py-2.5 font-semibold">Linked Job</th>
                    <th className="px-3 py-2.5 font-semibold">Status</th>
                    <th className="px-3 py-2.5 font-semibold text-right">Buy Rate</th>
                    <th className="px-3 py-2.5 font-semibold text-right">Sell Rate</th>
                    <th className="px-3 py-2.5 font-semibold text-right">TEU</th>
                    <th className="px-3 py-2.5 font-semibold">Remarks</th>
                    <th className="px-3 py-2.5 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {pagedPricing.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-3 py-2 font-mono font-medium text-blue-700 dark:text-blue-400">{p.ref || '—'}</td>
                      <td className="px-3 py-2 font-mono tabular-nums whitespace-nowrap">{formatDate(p.inquiryDate || p.inquiryDateRaw, dateFmt)}</td>
                      <td className="px-3 py-2 whitespace-nowrap">{p.segment || '—'}</td>
                      <td className="px-3 py-2 max-w-[180px] truncate">{p.customer || '—'}</td>
                      <td className="px-3 py-2 font-mono">{p.linkedJobNo || '—'}</td>
                      <td className="px-3 py-2 whitespace-nowrap"><StatusLabel status={p.quoteStatus || 'Pending'} /></td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">{p.buyRate !== null ? formatINR(p.buyRate, 0) : '—'}</td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">{p.sellRate !== null ? formatINR(p.sellRate, 0) : '—'}</td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">{p.teuUnits ?? '—'}</td>
                      <td className="px-3 py-2 max-w-[180px] truncate text-slate-500">{p.remarks || '—'}</td>
                      <td className="px-3 py-2 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setPrModal({
                                open: true,
                                isEdit: true,
                                id: p.id,
                                form: { ...EMPTY_PRICING_FORM, ...p, buyRate: p.buyRate ?? '', sellRate: p.sellRate ?? '', teuUnits: p.teuUnits ?? '' },
                              })
                            }
                            className="text-slate-500 hover:text-blue-700"
                            title="Edit quote"
                          >
                            <IconEdit className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              requestConfirm({
                                title: `Delete Quote Ref ${p.ref}`,
                                message: 'Remove this inquiry/quote from Pricing KPI tracker?',
                                confirmLabel: 'Delete',
                                danger: true,
                                onConfirm: () => deletePricingQuote(p.id),
                              })
                            }
                            className="text-slate-500 hover:text-rose-600"
                            title="Delete quote"
                          >
                            <IconTrash className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <PaginationBar currentPage={prPage} totalItems={filteredPricing.length} pageSize={rowsPerPage} onPageChange={setPrPage} />
          </div>
        </div>
      )}

      {/* ADD / EDIT FF JOB MODAL */}
      <Modal
        open={ffModal.open}
        onClose={() => setFfModal({ open: false, isEdit: false, id: null, form: EMPTY_FF_FORM })}
        title={ffModal.isEdit ? `Edit FF Job ${ffModal.form.jobNo}` : 'Create Freight Forwarding Job'}
        subtitle="Creates or updates record in KPS FF Master Data and links automatically with Purchase & Sales P&L."
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleFfSubmit} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-medium mb-1">FF Job No *</label>
              <input
                required
                disabled={ffModal.isEdit}
                value={ffModal.form.jobNo}
                onChange={(e) => setFfModal((m) => ({ ...m, form: { ...m.form, jobNo: e.target.value } }))}
                className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                placeholder="e.g., MAA/0010/KPS"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Segment</label>
              <select
                value={ffModal.form.segment}
                onChange={(e) => setFfModal((m) => ({ ...m, form: { ...m.form, segment: e.target.value } }))}
                className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="Sea Export">Sea Export</option>
                <option value="Sea Import">Sea Import</option>
                <option value="Air Export">Air Export</option>
                <option value="Air Import">Air Import</option>
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">Job Date</label>
              <input
                type="date"
                value={ffModal.form.jobDate}
                onChange={(e) => setFfModal((m) => ({ ...m, form: { ...m.form, jobDate: e.target.value } }))}
                className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-medium mb-1">Customer Name *</label>
              <input
                required
                value={ffModal.form.customerName}
                onChange={(e) => setFfModal((m) => ({ ...m, form: { ...m.form, customerName: e.target.value } }))}
                className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Billing Party</label>
              <input
                value={ffModal.form.billingParty}
                onChange={(e) => setFfModal((m) => ({ ...m, form: { ...m.form, billingParty: e.target.value } }))}
                className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block font-medium mb-1">Job Status</label>
              <select
                value={ffModal.form.jobStatus}
                onChange={(e) => setFfModal((m) => ({ ...m, form: { ...m.form, jobStatus: e.target.value } }))}
                className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="In Progress">In Progress</option>
                <option value="Closed">Closed</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">POL</label>
              <input
                value={ffModal.form.pol}
                onChange={(e) => setFfModal((m) => ({ ...m, form: { ...m.form, pol: e.target.value } }))}
                className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">POD</label>
              <input
                value={ffModal.form.pod}
                onChange={(e) => setFfModal((m) => ({ ...m, form: { ...m.form, pod: e.target.value } }))}
                className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Liner / Airline</label>
              <input
                value={ffModal.form.linerAirline}
                onChange={(e) => setFfModal((m) => ({ ...m, form: { ...m.form, linerAirline: e.target.value } }))}
                className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-medium mb-1">HBL / HAWB No</label>
              <input
                value={ffModal.form.hblNo}
                onChange={(e) => setFfModal((m) => ({ ...m, form: { ...m.form, hblNo: e.target.value } }))}
                className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">MBL / MAWB No</label>
              <input
                value={ffModal.form.mblNo}
                onChange={(e) => setFfModal((m) => ({ ...m, form: { ...m.form, mblNo: e.target.value } }))}
                className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setFfModal({ open: false, isEdit: false, id: null, form: EMPTY_FF_FORM })}
              className="px-4 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200"
            >
              Cancel
            </button>
            <button type="submit" className="px-4 py-1.5 rounded bg-blue-700 hover:bg-blue-800 text-white font-medium">
              {ffModal.isEdit ? 'Save FF Job' : 'Create FF Job'}
            </button>
          </div>
        </form>
      </Modal>

      {/* ADD PURCHASE / SALE LINE MODAL */}
      <Modal
        open={psModalOpen}
        onClose={() => setPsModalOpen(false)}
        title="Add Purchase / Sales Ledger Line"
        subtitle="Appends to KPS-FF Purchase & Sales and immediately recalculates Job P&L & GST."
        maxWidth="max-w-xl"
      >
        <form onSubmit={handlePsSubmit} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-medium mb-1">Entry Type</label>
              <select
                value={psForm.type}
                onChange={(e) => setPsForm({ ...psForm, type: e.target.value })}
                className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="Sale">Sale</option>
                <option value="Purchase">Purchase</option>
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">FF Job No *</label>
              <select
                required
                value={psForm.jobNo}
                onChange={(e) => setPsForm({ ...psForm, jobNo: e.target.value })}
                className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
              >
                <option value="">Select FF Job...</option>
                {data.ffJobs.map((j) => (
                  <option key={j.id} value={j.jobNo}>{j.jobNo} — {j.customerName}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">Book</label>
              <select
                value={psForm.book}
                onChange={(e) => setPsForm({ ...psForm, book: e.target.value })}
                className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="KPS Worldwide">KPS Worldwide</option>
                <option value="KPS & Co">KPS &amp; Co</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-medium mb-1">Bill / Invoice No</label>
              <input
                value={psForm.billNo}
                onChange={(e) => setPsForm({ ...psForm, billNo: e.target.value })}
                className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                placeholder="e.g., INV-2627-099 or TBA"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Bill Date</label>
              <input
                type="date"
                value={psForm.billDate}
                onChange={(e) => setPsForm({ ...psForm, billDate: e.target.value })}
                className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Charge Head</label>
              <input
                value={psForm.chargeHead}
                onChange={(e) => setPsForm({ ...psForm, chargeHead: e.target.value })}
                className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block font-medium mb-1">Vendor / Customer *</label>
              <input
                required
                value={psForm.vendorCustomer}
                onChange={(e) => setPsForm({ ...psForm, vendorCustomer: e.target.value })}
                className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Net Amount (INR) *</label>
              <input
                type="number"
                required
                min="0"
                step="0.01"
                value={psForm.netAmount}
                onChange={(e) => setPsForm({ ...psForm, netAmount: e.target.value })}
                className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-medium mb-1">GST % (Decimal, e.g. 0.18)</label>
              <input
                type="number"
                step="0.01"
                value={psForm.gstPct}
                onChange={(e) => setPsForm({ ...psForm, gstPct: e.target.value })}
                className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Actual GST Override (optional)</label>
              <input
                type="number"
                step="0.01"
                value={psForm.gstActual}
                onChange={(e) => setPsForm({ ...psForm, gstActual: e.target.value })}
                className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                placeholder="Overrides % if entered"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button type="button" onClick={() => setPsModalOpen(false)} className="px-4 py-1.5 rounded border border-slate-300 dark:border-slate-700">
              Cancel
            </button>
            <button type="submit" className="px-4 py-1.5 rounded bg-blue-700 hover:bg-blue-800 text-white font-medium">
              Add Line
            </button>
          </div>
        </form>
      </Modal>

      {/* ADD / EDIT PRICING QUOTE MODAL */}
      <Modal
        open={prModal.open}
        onClose={() => setPrModal({ open: false, isEdit: false, id: null, form: EMPTY_PRICING_FORM })}
        title={prModal.isEdit ? `Edit Quote Ref ${prModal.form.ref}` : 'Add Pricing Inquiry / Quote'}
        subtitle="Tracks quote status, response timestamps, buy/sell rates, and TEUs."
        maxWidth="max-w-xl"
      >
        <form onSubmit={handlePricingSubmit} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-medium mb-1">Ref #</label>
              <input
                required
                value={prModal.form.ref}
                onChange={(e) => setPrModal((m) => ({ ...m, form: { ...m.form, ref: e.target.value } }))}
                className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Inquiry Date</label>
              <input
                type="date"
                value={prModal.form.inquiryDate}
                onChange={(e) => setPrModal((m) => ({ ...m, form: { ...m.form, inquiryDate: e.target.value } }))}
                className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Quote Status</label>
              <select
                value={prModal.form.quoteStatus}
                onChange={(e) => setPrModal((m) => ({ ...m, form: { ...m.form, quoteStatus: e.target.value } }))}
                className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="Pending">Pending</option>
                <option value="Won">Won</option>
                <option value="Lost">Lost</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-medium mb-1">Segment</label>
              <select
                value={prModal.form.segment}
                onChange={(e) => setPrModal((m) => ({ ...m, form: { ...m.form, segment: e.target.value } }))}
                className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="Sea Export">Sea Export</option>
                <option value="Sea Import">Sea Import</option>
                <option value="Air Export">Air Export</option>
                <option value="Air Import">Air Import</option>
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">Customer</label>
              <input
                value={prModal.form.customer}
                onChange={(e) => setPrModal((m) => ({ ...m, form: { ...m.form, customer: e.target.value } }))}
                className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-medium mb-1">Buy Rate (INR)</label>
              <input
                type="number"
                value={prModal.form.buyRate}
                onChange={(e) => setPrModal((m) => ({ ...m, form: { ...m.form, buyRate: e.target.value } }))}
                className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Sell Rate (INR)</label>
              <input
                type="number"
                value={prModal.form.sellRate}
                onChange={(e) => setPrModal((m) => ({ ...m, form: { ...m.form, sellRate: e.target.value } }))}
                className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">TEU Units</label>
              <input
                type="number"
                value={prModal.form.teuUnits}
                onChange={(e) => setPrModal((m) => ({ ...m, form: { ...m.form, teuUnits: e.target.value } }))}
                className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-medium mb-1">Inquiry Received At (ISO / Datetime)</label>
              <input
                type="datetime-local"
                value={prModal.form.inquiryRecAt}
                onChange={(e) => setPrModal((m) => ({ ...m, form: { ...m.form, inquiryRecAt: e.target.value } }))}
                className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Quote Sent At (ISO / Datetime)</label>
              <input
                type="datetime-local"
                value={prModal.form.quoteSentAt}
                onChange={(e) => setPrModal((m) => ({ ...m, form: { ...m.form, quoteSentAt: e.target.value } }))}
                className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setPrModal({ open: false, isEdit: false, id: null, form: EMPTY_PRICING_FORM })}
              className="px-4 py-1.5 rounded border border-slate-300 dark:border-slate-700"
            >
              Cancel
            </button>
            <button type="submit" className="px-4 py-1.5 rounded bg-blue-700 hover:bg-blue-800 text-white font-medium">
              {prModal.isEdit ? 'Save Quote' : 'Add Quote'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
