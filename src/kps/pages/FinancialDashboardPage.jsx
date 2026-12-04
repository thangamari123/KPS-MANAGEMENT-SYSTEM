import React, { useState, useMemo, useEffect } from 'react';
import { useApp } from '../context/AppContext.jsx';
import { PageHeader, EmptyState, PaginationBar } from '../components/CommonUI.jsx';
import { HorizontalBarList } from '../components/Charts.jsx';
import { IconDownload, IconChevronLeft, IconClose } from '../components/Icons.jsx';
import { formatINR, formatDate, getStatusTone, isDateInRange, exportToCsv } from '../utils/formatters.js';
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

const MEASURES = [
  { id: 'sales-purchase', label: '1. Sales / Purchase', sourceType: 'Verified Excel' },
  { id: 'receivables-payables', label: '2. Receivables / Payables', sourceType: 'Tally Required' },
  { id: 'on-account', label: '3. On Account Details', sourceType: 'Tally Required' },
  { id: 'brs', label: '4. BRS (Bank Recon)', sourceType: 'Bank Feed Required' },
  { id: 'unbilled', label: '5. Unbilled', sourceType: 'Verified Excel' },
  { id: 'gst-payables', label: '6. GST Payables', sourceType: 'Computed Estimate' },
  { id: 'tds-payables', label: '7. TDS Payables', sourceType: 'Tally Required' },
  { id: 'cheque-tracker', label: '8. Cheque Tracker', sourceType: 'Bank Feed Required' },
  { id: 'cash-flow', label: '9. Cash Flow', sourceType: 'Partial / Reference' },
];

export default function FinancialDashboardPage() {
  const {
    data,
    ffFinancials,
    computedImportJobs,
    computedExportJobs,
    navigateTo,
    navParams,
    clearNavParams,
    navHistory,
    goBack,
    setSelectedJobModal,
  } = useApp();

  const pageSize = data.settings?.reports?.rowsPerPage || 15;
  const [selectedMeasure, setSelectedMeasure] = useState('sales-purchase');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [partyFilter, setPartyFilter] = useState('All');
  const [page, setPage] = useState(1);

  useEffect(() => {
    if (navParams) {
      if (navParams.measure) setSelectedMeasure(navParams.measure);
      if (navParams.party) setPartyFilter(navParams.party);
      if (navParams.fromDate) setFromDate(navParams.fromDate);
      if (navParams.toDate) setToDate(navParams.toDate);
      setPage(1);
      clearNavParams();
    }
  }, [navParams, clearNavParams]);

  const partyOptions = useMemo(() => {
    const set = new Set();
    (ffFinancials.linesWithMatch || []).forEach((l) => {
      if (l.vendorCustomer) set.add(l.vendorCustomer);
    });
    (ffFinancials.pnlRows || []).forEach((r) => {
      if (r.customerName) set.add(r.customerName);
      if (r.billingParty) set.add(r.billingParty);
    });
    return Array.from(set).sort();
  }, [ffFinancials]);

  const filteredLines = useMemo(() => {
    return (ffFinancials.linesWithMatch || []).filter((l) => {
      if ((fromDate || toDate) && !isDateInRange(l.billDate, fromDate, toDate)) return false;
      if (partyFilter !== 'All' && l.vendorCustomer !== partyFilter) return false;
      return true;
    });
  }, [ffFinancials.linesWithMatch, fromDate, toDate, partyFilter]);

  const filteredPnlRows = useMemo(() => {
    return (ffFinancials.pnlRows || []).filter((r) => {
      if ((fromDate || toDate) && !isDateInRange(r.jobDate, fromDate, toDate)) return false;
      if (partyFilter !== 'All' && r.customerName !== partyFilter && r.billingParty !== partyFilter) return false;
      return true;
    });
  }, [ffFinancials.pnlRows, fromDate, toDate, partyFilter]);

  const unbilledChaJobs = useMemo(() => {
    const imp = computedImportJobs
      .filter((j) => (j.arrived || j.boeDate || j.oocDate) && !j.serviceInvoiceDate)
      .filter((j) => (!fromDate && !toDate) || isDateInRange(j.jobRefDate, fromDate, toDate))
      .filter((j) => partyFilter === 'All' || j.customerName === partyFilter || j.billingParty === partyFilter);
    const exp = computedExportJobs
      .filter((j) => (j.sbDate || j.leoDate) && !j.serviceInvoiceDate)
      .filter((j) => (!fromDate && !toDate) || isDateInRange(j.jobRefDate, fromDate, toDate))
      .filter((j) => partyFilter === 'All' || j.customerName === partyFilter || j.billingParty === partyFilter);
    return [...imp, ...exp];
  }, [computedImportJobs, computedExportJobs, fromDate, toDate, partyFilter]);

  const unbilledFfJobs = useMemo(() => {
    return filteredPnlRows.filter(
      (r) => r.billingStatus === 'Not Billed' || r.billingStatus === 'Partly Billed' || r.pnlFlag === 'No sale – cost only'
    );
  }, [filteredPnlRows]);

  const totals = useMemo(() => {
    let ffSalesNet = 0;
    let ffSalesGst = 0;
    let ffPurNet = 0;
    let ffPurGst = 0;

    filteredLines.forEach((l) => {
      if (l.type === 'Sale') {
        ffSalesNet += Number(l.netAmount) || 0;
        ffSalesGst += Number(l.gstApplied) || 0;
      } else if (l.type === 'Purchase') {
        ffPurNet += Number(l.netAmount) || 0;
        ffPurGst += Number(l.gstApplied) || 0;
      }
    });

    const chaImportInvoiced = computedImportJobs
      .filter((j) => (!fromDate && !toDate) || isDateInRange(j.serviceInvoiceDate || j.jobRefDate, fromDate, toDate))
      .filter((j) => partyFilter === 'All' || j.customerName === partyFilter || j.billingParty === partyFilter)
      .reduce((s, j) => s + (Number(j.invoiceAmount) || 0), 0);

    const chaExportInvoiced = computedExportJobs
      .filter((j) => (!fromDate && !toDate) || isDateInRange(j.serviceInvoiceDate || j.jobRefDate, fromDate, toDate))
      .filter((j) => partyFilter === 'All' || j.customerName === partyFilter || j.billingParty === partyFilter)
      .reduce((s, j) => s + (Number(j.invoiceAmount) || 0), 0);

    const overheadsTotal = (data.officeOverheads || []).reduce((sum, oh) => {
      const mSum = Object.values(oh.monthly || {}).reduce((ms, v) => ms + (Number(v) || 0), 0);
      return sum + mSum;
    }, 0);

    const unbilledFfCostExposure = unbilledFfJobs.reduce((s, r) => s + (Number(r.purNet) || 0), 0);
    const estNetGstPayable = ffSalesGst - ffPurGst;
    const netOperatingMargin = ffSalesNet - ffPurNet - overheadsTotal;

    const doLockedSample = (data.doDeposits || []).reduce((s, d) => {
      const credited = d.refundStatus === 'Refund Credited' || d.statusBadge === 'Refund Credited';
      return credited ? s : s + Math.max(0, (Number(d.depositAmount) || 0) - (Number(d.refundAmount) || 0));
    }, 0);

    return {
      ffSalesNet,
      ffSalesGst,
      ffPurNet,
      ffPurGst,
      chaImportInvoiced,
      chaExportInvoiced,
      overheadsTotal,
      unbilledFfCostExposure,
      estNetGstPayable,
      netOperatingMargin,
      doLockedSample,
    };
  }, [filteredLines, computedImportJobs, computedExportJobs, data.officeOverheads, data.doDeposits, unbilledFfJobs, fromDate, toDate, partyFilter]);

  const hasActiveFilter = fromDate !== '' || toDate !== '' || partyFilter !== 'All';

  const clearFilters = () => {
    setFromDate('');
    setToDate('');
    setPartyFilter('All');
    setPage(1);
  };

  const activeMeasureMeta = MEASURES.find((m) => m.id === selectedMeasure) || MEASURES[0];

  const handleExport = () => {
    exportToCsv(
      'kps-financial-purchase-sales-lines',
      ['Type', 'Job No', 'Bill No', 'Bill Date', 'Vendor / Customer', 'Book', 'Charge Head', 'Net Amount', 'GST', 'Total', 'Status'],
      filteredLines.map((l) => [
        l.type,
        l.jobNo,
        l.billNo,
        l.billDate,
        l.vendorCustomer,
        l.book,
        l.chargeHead,
        l.netAmount,
        l.gstApplied,
        l.totalAmount,
        l.lineStatus,
      ])
    );
  };

  // Pagination for active table
  const activeRows = useMemo(() => {
    if (selectedMeasure === 'unbilled') return unbilledFfJobs;
    return filteredLines;
  }, [selectedMeasure, unbilledFfJobs, filteredLines]);

  const totalPages = Math.max(1, Math.ceil(activeRows.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedRows = useMemo(
    () => activeRows.slice((safePage - 1) * pageSize, safePage * pageSize),
    [activeRows, safePage, pageSize]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Financial Control & Cash Flow Dashboard"
        description="Unified management financial view covering Sales/Purchase, Unbilled exposure, GST estimates, Overheads, and ERP ledger readiness."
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
              onClick={() => navigateTo('freight-forwarding')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 whitespace-nowrap"
            >
              Open Full FF P&amp;L Module
            </button>
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap"
            >
              <IconDownload className="w-3.5 h-3.5" />
              <span>Export Ledger CSV</span>
            </button>
          </>
        }
      />

      {/* Accounting Source Boundary Notice */}
      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/70 px-4 py-3 text-xs text-slate-700 dark:text-slate-300">
        <span className="font-semibold">Data Boundary Transparency:</span>{' '}
        <strong>Sales/Purchase</strong>, <strong>Unbilled Cost Exposure</strong>, <strong>Office Overheads</strong>, and <strong>Estimated Output-vs-Input GST</strong> are calculated live from uploaded Freight Forwarding &amp; CHA registers. Ledgers exclusive to accounting software (<strong>Receivables/Payables Ageing, On-Account Receipts, BRS, TDS Payables, Cheque Tracker</strong>) display honest Tally/Bank connection states rather than fabricated numbers.
      </div>

      {/* Filters */}
      <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-end gap-3">
        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">From Date</label>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => { setFromDate(e.target.value); setPage(1); }}
            className="px-2.5 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
          />
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">To Date</label>
          <input
            type="date"
            value={toDate}
            onChange={(e) => { setToDate(e.target.value); setPage(1); }}
            className="px-2.5 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
          />
        </div>
        <div className="min-w-[220px] flex-1 max-w-xs">
          <label className="block text-[11px] font-medium text-slate-500 mb-1">Customer / Vendor / Billing Party</label>
          <select
            value={partyFilter}
            onChange={(e) => { setPartyFilter(e.target.value); setPage(1); }}
            className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
          >
            <option value="All">All Parties</option>
            {partyOptions.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </div>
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
      </section>

      {/* 9 Financial Measures Grid */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3" aria-label="9 Financial Measures">
        {[
          {
            id: 'sales-purchase',
            title: 'Sales / Purchase',
            primary: `${formatINR(totals.ffSalesNet)} / ${formatINR(totals.ffPurNet)}`,
            sub: `FF Net GP: ${formatINR(totals.ffSalesNet - totals.ffPurNet)} · CHA Billed: ${formatINR(totals.chaImportInvoiced + totals.chaExportInvoiced)}`,
            badge: 'Verified Excel',
          },
          {
            id: 'receivables-payables',
            title: 'Receivables / Payables',
            primary: 'Tally Sync Required',
            sub: `Invoiced Sales Ref: ${formatINR(totals.ffSalesNet + totals.ffSalesGst)} (Collection ageing in Tally)`,
            badge: 'Pending Backend',
          },
          {
            id: 'on-account',
            title: 'On Account Details',
            primary: 'Not Available (0 Ledger Sync)',
            sub: 'Unadjusted customer advances & vendor on-account balances await Tally bridge',
            badge: 'Pending Backend',
          },
          {
            id: 'brs',
            title: 'BRS (Bank Reconciliation)',
            primary: 'Awaiting Configuration',
            sub: 'Uncleared deposits & cheques require Bank Feed / Tally BRS integration',
            badge: 'Pending Backend',
          },
          {
            id: 'unbilled',
            title: 'Unbilled Exposure',
            primary: `${unbilledFfJobs.length} FF + ${unbilledChaJobs.length} CHA Jobs`,
            sub: `FF Cost Booked Unbilled: ${formatINR(totals.unbilledFfCostExposure)}`,
            badge: 'Needs Attention',
          },
          {
            id: 'gst-payables',
            title: 'GST Payables (Estimated)',
            primary: formatINR(totals.estNetGstPayable),
            sub: `Output GST ${formatINR(totals.ffSalesGst)} − Input ITC ${formatINR(totals.ffPurGst)}`,
            badge: 'Good',
          },
          {
            id: 'tds-payables',
            title: 'TDS Payables',
            primary: 'Tally Ledger Required',
            sub: '194C / 194J contractor & vendor TDS challan liability not in ops CSVs',
            badge: 'Pending Backend',
          },
          {
            id: 'cheque-tracker',
            title: 'Cheque Tracker',
            primary: 'Register Pending',
            sub: 'Issued / PDC / uncleared cheques await Finance cheque register source',
            badge: 'Pending Backend',
          },
          {
            id: 'cash-flow',
            title: 'Cash Flow Overview',
            primary: formatINR(totals.netOperatingMargin),
            sub: `Ops Margin after ${formatINR(totals.overheadsTotal)} Overheads (Bank balance pending)`,
            badge: 'In Progress',
          },
        ].map((card) => {
          const active = selectedMeasure === card.id;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => {
                setSelectedMeasure(card.id);
                setPage(1);
              }}
              className={`text-left rounded-lg border p-4 transition-colors ${
                active
                  ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-blue-400'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">{card.title}</span>
                <StatusBadge status={card.badge} />
              </div>
              <div className="mt-2 text-lg font-bold tabular-nums text-slate-900 dark:text-slate-100">{card.primary}</div>
              <div className="mt-1 text-[11px] text-slate-500 line-clamp-2">{card.sub}</div>
            </button>
          );
        })}
      </section>

      {/* Active Measure Drill-Down Area */}
      {selectedMeasure === 'unbilled' ? (
        <div className="space-y-4">
          <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  FF Unbilled &amp; Cost-Only Jobs ({unbilledFfJobs.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Jobs with purchase cost booked or awaiting complete customer sales billing ({formatINR(totals.unbilledFfCostExposure)} cost exposure)
                </p>
              </div>
            </div>
            {paginatedRows.length === 0 ? (
              <EmptyState title="No unbilled FF jobs match filters" description="Adjust date or party filters." />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/60">
                    <tr>
                      <th className="px-3.5 py-2.5 font-semibold text-slate-600 dark:text-slate-300">Job No</th>
                      <th className="px-3.5 py-2.5 font-semibold text-slate-600 dark:text-slate-300">Date</th>
                      <th className="px-3.5 py-2.5 font-semibold text-slate-600 dark:text-slate-300">Customer</th>
                      <th className="px-3.5 py-2.5 font-semibold text-slate-600 dark:text-slate-300">Billing Status</th>
                      <th className="px-3.5 py-2.5 font-semibold text-slate-600 dark:text-slate-300">P&amp;L Flag</th>
                      <th className="px-3.5 py-2.5 font-semibold text-slate-600 dark:text-slate-300 text-right">Purchase Net</th>
                      <th className="px-3.5 py-2.5 font-semibold text-slate-600 dark:text-slate-300 text-right">Sale Net</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {paginatedRows.map((r) => (
                      <tr key={r.jobNo} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="px-3.5 py-2.5 font-medium text-slate-900 dark:text-slate-100">{r.jobNo}</td>
                        <td className="px-3.5 py-2.5 text-slate-600 dark:text-slate-400">{formatDate(r.jobDate)}</td>
                        <td className="px-3.5 py-2.5 max-w-[200px] truncate">{r.customerName}</td>
                        <td className="px-3.5 py-2.5"><StatusBadge status={r.billingStatus} /></td>
                        <td className="px-3.5 py-2.5"><StatusBadge status={r.pnlFlag} /></td>
                        <td className="px-3.5 py-2.5 text-right tabular-nums text-rose-700 dark:text-rose-400">{formatINR(r.purNet)}</td>
                        <td className="px-3.5 py-2.5 text-right tabular-nums">{formatINR(r.saleNet)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <PaginationBar page={safePage} totalPages={totalPages} totalItems={activeRows.length} pageSize={pageSize} onPageChange={setPage} />
          </section>

          <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Unbilled CHA Clearance Jobs — Arrived/SB Filed Without Service Invoice ({unbilledChaJobs.length})
                </h2>
                <p className="text-xs text-slate-500">Click any row to open full milestone details and enter Service Invoice No/Date.</p>
              </div>
            </div>
            <div className="overflow-x-auto max-h-80">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/60 sticky top-0">
                  <tr>
                    <th className="px-3.5 py-2 font-semibold text-slate-600 dark:text-slate-300">Type</th>
                    <th className="px-3.5 py-2 font-semibold text-slate-600 dark:text-slate-300">Job No</th>
                    <th className="px-3.5 py-2 font-semibold text-slate-600 dark:text-slate-300">Customer</th>
                    <th className="px-3.5 py-2 font-semibold text-slate-600 dark:text-slate-300">Executive</th>
                    <th className="px-3.5 py-2 font-semibold text-slate-600 dark:text-slate-300">Ref Date</th>
                    <th className="px-3.5 py-2 font-semibold text-slate-600 dark:text-slate-300">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {unbilledChaJobs.slice(0, 40).map((j) => (
                    <tr
                      key={j.id}
                      onClick={() => setSelectedJobModal(j)}
                      className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50"
                    >
                      <td className="px-3.5 py-2">{j.jobType}</td>
                      <td className="px-3.5 py-2 font-medium text-blue-700 dark:text-blue-400">{j.jobNo}</td>
                      <td className="px-3.5 py-2 max-w-[200px] truncate">{j.customerName}</td>
                      <td className="px-3.5 py-2">{j.userName || '—'}</td>
                      <td className="px-3.5 py-2">{formatDate(j.jobRefDate)}</td>
                      <td className="px-3.5 py-2"><StatusBadge status={j.billingStatus} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      ) : selectedMeasure === 'gst-payables' ? (
        <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">GST Output vs Input Tax Credit Summary</h2>
              <p className="text-xs text-slate-500">Derived strictly from GST amounts booked inside KPS-FF-Master Sheet Purchase &amp; Sales lines.</p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-md border border-slate-200 dark:border-slate-800 p-4">
              <div className="text-xs text-slate-500">Output GST on Sales</div>
              <div className="mt-1 text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">{formatINR(totals.ffSalesGst)}</div>
            </div>
            <div className="rounded-md border border-slate-200 dark:border-slate-800 p-4">
              <div className="text-xs text-slate-500">Eligible Input GST on Purchases</div>
              <div className="mt-1 text-xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">{formatINR(totals.ffPurGst)}</div>
            </div>
            <div className="rounded-md border border-slate-200 dark:border-slate-800 p-4">
              <div className="text-xs text-slate-500">Estimated Net GST Payable</div>
              <div className="mt-1 text-xl font-bold tabular-nums text-blue-700 dark:text-blue-400">{formatINR(totals.estNetGstPayable)}</div>
            </div>
          </div>
          <HorizontalBarList
            items={[
              { label: 'Output GST (Sales)', value: Math.round(totals.ffSalesGst), sublabel: formatINR(totals.ffSalesGst), color: '#2563eb' },
              { label: 'Input ITC (Purchases)', value: Math.round(totals.ffPurGst), sublabel: formatINR(totals.ffPurGst), color: '#059669' },
              { label: 'Net GST Liability Est.', value: Math.max(0, Math.round(totals.estNetGstPayable)), sublabel: formatINR(totals.estNetGstPayable), color: '#d97706' },
            ]}
          />
        </section>
      ) : selectedMeasure === 'cash-flow' ? (
        <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Cash Flow &amp; Operating Working Capital Drivers</h2>
            <p className="text-xs text-slate-500">Shows Phase 1 operational FF billing/purchase cash drivers. Opening/closing bank balances require live Tally integration (Awaiting Configuration).</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-md border border-slate-200 dark:border-slate-800 p-3">
              <div className="text-xs text-slate-500">FF Billed Revenue (Net)</div>
              <div className="mt-1 text-lg font-bold tabular-nums">{formatINR(totals.ffSalesNet)}</div>
            </div>
            <div className="rounded-md border border-slate-200 dark:border-slate-800 p-3">
              <div className="text-xs text-slate-500">FF Vendor Costs (Net)</div>
              <div className="mt-1 text-lg font-bold tabular-nums text-rose-700 dark:text-rose-400">{formatINR(totals.ffPurNet)}</div>
            </div>
            <div className="rounded-md border border-slate-200 dark:border-slate-800 p-3">
              <div className="text-xs text-slate-500">Live Tally Cash &amp; Bank Balance</div>
              <div className="mt-1 text-base font-bold text-slate-700 dark:text-slate-200">Awaiting Configuration</div>
            </div>
          </div>
        </section>
      ) : selectedMeasure !== 'sales-purchase' ? (
        <section className="rounded-lg border border-amber-200 dark:border-amber-800/70 bg-amber-50/60 dark:bg-amber-950/20 p-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-200 mb-2">
                {activeMeasureMeta.sourceType}
              </span>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">{activeMeasureMeta.label}</h2>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 max-w-2xl">
                {INTEGRATION_CAPABILITY_MANIFEST.tallyBridge.note} This prototype intentionally avoids fabricating balances, bank statements, TDS challans, or cheque statuses.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigateTo('integration-sync')}
              className="px-3.5 py-2 text-xs font-medium rounded-md bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 whitespace-nowrap"
            >
              Inspect Data &amp; API Readiness
            </button>
          </div>
        </section>
      ) : (
        <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Purchase &amp; Sales Accounting Lines ({filteredLines.length})
              </h2>
              <p className="text-xs text-slate-500">Live records extracted from KPS-FF-Master Sheet Purchase &amp; Sales register</p>
            </div>
          </div>
          {paginatedRows.length === 0 ? (
            <EmptyState
              title="No purchase or sales lines match filters"
              description="Reset date or party filters to view ledger lines."
              actionLabel="Clear Filters"
              onAction={clearFilters}
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/60">
                  <tr>
                    <th className="px-3.5 py-2.5 font-semibold text-slate-600 dark:text-slate-300">Type</th>
                    <th className="px-3.5 py-2.5 font-semibold text-slate-600 dark:text-slate-300">Job No</th>
                    <th className="px-3.5 py-2.5 font-semibold text-slate-600 dark:text-slate-300">Bill No / Date</th>
                    <th className="px-3.5 py-2.5 font-semibold text-slate-600 dark:text-slate-300">Vendor / Customer</th>
                    <th className="px-3.5 py-2.5 font-semibold text-slate-600 dark:text-slate-300">Book</th>
                    <th className="px-3.5 py-2.5 font-semibold text-slate-600 dark:text-slate-300 text-right">Net Amount</th>
                    <th className="px-3.5 py-2.5 font-semibold text-slate-600 dark:text-slate-300 text-right">GST</th>
                    <th className="px-3.5 py-2.5 font-semibold text-slate-600 dark:text-slate-300 text-right">Total</th>
                    <th className="px-3.5 py-2.5 font-semibold text-slate-600 dark:text-slate-300">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {paginatedRows.map((l, idx) => (
                    <tr key={`${l.jobNo}-${l.billNo}-${idx}`} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-3.5 py-2.5 font-medium">
                        <span className={l.type === 'Sale' ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}>
                          {l.type}
                        </span>
                      </td>
                      <td className="px-3.5 py-2.5 font-medium text-slate-900 dark:text-slate-100">{l.jobNo}</td>
                      <td className="px-3.5 py-2.5 whitespace-nowrap">
                        <div>{l.billNo || '—'}</div>
                        <div className="text-[11px] text-slate-500">{formatDate(l.billDate)}</div>
                      </td>
                      <td className="px-3.5 py-2.5 max-w-[200px] truncate" title={l.vendorCustomer}>{l.vendorCustomer}</td>
                      <td className="px-3.5 py-2.5 text-slate-600 dark:text-slate-400 whitespace-nowrap">{l.book}</td>
                      <td className="px-3.5 py-2.5 text-right tabular-nums">{formatINR(l.netAmount)}</td>
                      <td className="px-3.5 py-2.5 text-right tabular-nums text-slate-600 dark:text-slate-400">{formatINR(l.gstApplied)}</td>
                      <td className="px-3.5 py-2.5 text-right tabular-nums font-semibold">{formatINR(l.totalAmount)}</td>
                      <td className="px-3.5 py-2.5"><StatusBadge status={l.lineStatus || 'Booked'} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <PaginationBar page={safePage} totalPages={totalPages} totalItems={activeRows.length} pageSize={pageSize} onPageChange={setPage} />
        </section>
      )}
    </div>
  );
}
