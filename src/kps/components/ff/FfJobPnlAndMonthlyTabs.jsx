import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BriefcaseBusiness,
  CalendarRange,
  CheckCircle2,
  IndianRupee,
  ShoppingCart,
  TrendingUp,
} from 'lucide-react';
import { SortableTh, PaginationBar, EmptyState } from '../CommonUI.jsx';
import { HorizontalBarList } from '../Charts.jsx';
import KpiCard from '../KpiCard.jsx';
import FfStatusBadge from './FfStatusBadge.jsx';
import { IconSearch, IconClose } from '../Icons.jsx';
import { formatDate, formatINR } from '../../utils/formatters.js';
import { FF_CATEGORY_COLORS, FF_SHIPMENT_CATEGORIES } from '../../utils/ffCalculations.js';

export function FfJobPnlTab({
  jobPnlData,
  rowsPerPage,
  dateFmt,
}) {
  const { rows, totals, reconciliation } = jobPnlData;
  const [search, setSearch] = useState('');
  const [segmentFilter, setSegmentFilter] = useState('All');
  const [flagFilter, setFlagFilter] = useState('All');
  const [billingFilter, setBillingFilter] = useState('All');
  const [sort, setSort] = useState({ key: '', direction: 'asc' }); // default preserves Master Data cumulative order
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (segmentFilter !== 'All' && r.segment !== segmentFilter) return false;
      if (flagFilter !== 'All' && r.pnlFlag !== flagFilter) return false;
      if (billingFilter !== 'All' && r.billingStatus !== billingFilter) return false;
      if (!q) return true;
      return `${r.jobNo} ${r.customerName} ${r.effectiveBillingParty} ${r.oldDsrJobNo} ${r.leadJobNo} ${r.segment}`
        .toLowerCase()
        .includes(q);
    });
  }, [rows, search, segmentFilter, flagFilter, billingFilter]);

  const sorted = useMemo(() => {
    if (!sort.key) return filtered;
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

  const filteredTotals = useMemo(() => {
    const saleNet = filtered.reduce((s, r) => s + r.saleNet, 0);
    const purNet = filtered.reduce((s, r) => s + r.purNet, 0);
    const gp = saleNet - purNet;
    return {
      saleLines: filtered.reduce((s, r) => s + r.saleLines, 0),
      saleNet,
      saleGst: filtered.reduce((s, r) => s + r.saleGst, 0),
      saleTotal: filtered.reduce((s, r) => s + r.saleTotal, 0),
      purchaseLines: filtered.reduce((s, r) => s + r.purchaseLines, 0),
      purKpsWw: filtered.reduce((s, r) => s + r.purKpsWw, 0),
      purKpsCo: filtered.reduce((s, r) => s + r.purKpsCo, 0),
      purNet,
      purGst: filtered.reduce((s, r) => s + r.purGst, 0),
      purTotal: filtered.reduce((s, r) => s + r.purTotal, 0),
      grossProfit: gp,
    };
  }, [filtered]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / rowsPerPage));
  const safePage = Math.min(page, totalPages);
  const paged = sorted.slice((safePage - 1) * rowsPerPage, safePage * rowsPerPage);

  const toggleSort = (k) => {
    setSort((prev) =>
      prev.key === k
        ? prev.direction === 'asc'
          ? { key: k, direction: 'desc' }
          : { key: '', direction: 'asc' }
        : { key: k, direction: 'asc' }
    );
  };

  const hasFilter = search || segmentFilter !== 'All' || flagFilter !== 'All' || billingFilter !== 'All' || sort.key;
  const filteredGpPct = filteredTotals.saleNet > 0 ? (filteredTotals.grossProfit / filteredTotals.saleNet) * 100 : 0;
  const filteredCostRatio = filteredTotals.saleNet > 0 ? Math.min(100, (filteredTotals.purNet / filteredTotals.saleNet) * 100) : 0;

  return (
    <div className="space-y-5">
      {/* P&L Financial Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <KpiCard
          title="Filtered Jobs in P&L"
          value={filtered.length}
          subtitle={`of ${rows.length} total Master Data jobs`}
          icon={BriefcaseBusiness}
          theme="navy"
          pct={rows.length > 0 ? (filtered.length / rows.length) * 100 : 0}
          footerNote={`${filteredTotals.saleLines} Sale · ${filteredTotals.purchaseLines} Pur lines`}
        />
        <KpiCard
          title="Sales (Net)"
          value={formatINR(filteredTotals.saleNet, 2)}
          subtitle={`Sale GST: ${formatINR(filteredTotals.saleGst, 2)}`}
          icon={TrendingUp}
          theme="teal"
          badgeText={`Total ${formatINR(filteredTotals.saleTotal, 0)}`}
          footerNote="Billed customer revenue (excl. GST)"
        />
        <KpiCard
          title="Purchases (Net)"
          value={formatINR(filteredTotals.purNet, 2)}
          subtitle={`KPS WW ${formatINR(filteredTotals.purKpsWw, 0)} · KPS & Co ${formatINR(filteredTotals.purKpsCo, 0)}`}
          icon={ShoppingCart}
          theme="orange"
          pct={filteredCostRatio}
          badgeText={`${Math.round(filteredCostRatio)}% of Sell`}
          footerNote={`Pur GST: ${formatINR(filteredTotals.purGst, 2)}`}
        />
        <KpiCard
          title="Gross Profit"
          value={formatINR(filteredTotals.grossProfit, 2)}
          subtitle={`Margin Ratio: ${filteredTotals.purNet > 0 ? `${((filteredTotals.grossProfit / filteredTotals.purNet) * 100).toFixed(2)}%` : '—'}`}
          icon={IndianRupee}
          theme={filteredTotals.grossProfit >= 0 ? 'green' : 'red'}
          pct={Math.max(0, filteredGpPct)}
          showRadial
          footerNote={`GP Margin: ${filteredTotals.saleNet > 0 ? `${filteredGpPct.toFixed(2)}%` : '—'}`}
        />
      </div>

      {/* Reconciliation Banner */}
      <div className={`rounded-2xl border px-4 py-3 text-xs flex flex-wrap items-center justify-between gap-2 shadow-2xs ${
        reconciliation.allMatched
          ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-200'
          : 'border-rose-200 bg-rose-50/70 text-rose-900 dark:border-rose-800 dark:bg-rose-950/30 dark:text-rose-200'
      }`}>
        <div className="flex items-start gap-2">
          {reconciliation.allMatched ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
          )}
          <div>
            <span className="font-semibold">
              {reconciliation.allMatched ? '100% Ledger Reconciliation Verified:' : 'Reconciliation Exception:'}
            </span>{' '}
            All {reconciliation.totalRegisterLines} Purchase &amp; Sales lines mapped across {rows.length} Master Data jobs (Register Sale Net {formatINR(totals.saleNet, 2)} · Pur Net {formatINR(totals.purNet, 2)} · GP {formatINR(totals.grossProfit, 2)}).
            {!reconciliation.allMatched && (
              <span className="font-semibold ml-1">
                {reconciliation.unmatchedCount} unmatched line(s) (Sale Net {formatINR(reconciliation.unmatchedSaleNet, 2)} / Pur Net {formatINR(reconciliation.unmatchedPurNet, 2)}) excluded from job P&amp;L.
              </span>
            )}
          </div>
        </div>
        <span className="font-mono text-[11px] font-medium px-2 py-0.5 rounded-md bg-white/70 dark:bg-slate-900/60">
          Cumulative Totals follow Master Data Job Ordering
        </span>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 text-xs">
        <div className="sm:col-span-2 relative">
          <IconSearch className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="search"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search Job No, Customer, Old DSR, Lead Job..."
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
        <select value={flagFilter} onChange={(e) => { setFlagFilter(e.target.value); setPage(1); }} className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
          <option value="All">P&amp;L Flag: All</option>
          <option value="Profit">Profit</option>
          <option value="Low margin">Low margin</option>
          <option value="Loss">Loss</option>
          <option value="Buy not booked">Buy not booked</option>
          <option value="No sale – cost only">No sale – cost only</option>
          <option value="Not billed">Not billed</option>
        </select>
        <select value={billingFilter} onChange={(e) => { setBillingFilter(e.target.value); setPage(1); }} className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
          <option value="All">Billing Status: All</option>
          <option value="Billing Completed">Billing Completed</option>
          <option value="Partly Billed">Partly Billed</option>
          <option value="Not Billed">Not Billed</option>
        </select>
        <div className="flex items-center justify-end gap-2">
          <span className="font-mono text-slate-500">{sorted.length} rows</span>
          {hasFilter && (
            <button type="button" onClick={() => { setSearch(''); setSegmentFilter('All'); setFlagFilter('All'); setBillingFilter('All'); setSort({ key: '', direction: 'asc' }); setPage(1); }} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800">
              <IconClose className="w-3 h-3" /> Clear
            </button>
          )}
        </div>
      </div>

      {/* 25-Column Workbook Job P&L Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
        {paged.length === 0 ? (
          <EmptyState title="No Job P&L rows match" description="Adjust search or filters." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs min-w-[2100px]">
              <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <SortableTh label="Job No" sortKey="jobNo" sortConfig={sort} onSort={toggleSort} />
                  <SortableTh label="Segment" sortKey="segment" sortConfig={sort} onSort={toggleSort} />
                  <SortableTh label="Job Date" sortKey="jobDate" sortConfig={sort} onSort={toggleSort} />
                  <th className="px-2.5 py-2 font-semibold">Month</th>
                  <SortableTh label="Customer" sortKey="customerName" sortConfig={sort} onSort={toggleSort} />
                  <th className="px-2.5 py-2 font-semibold">Billing Party</th>
                  <th className="px-2.5 py-2 font-semibold">Old DSR</th>
                  <th className="px-2.5 py-2 font-semibold">Lead Job No</th>
                  <th className="px-2.5 py-2 font-semibold text-right">Sale #</th>
                  <SortableTh label="Sale Net" sortKey="saleNet" sortConfig={sort} onSort={toggleSort} align="right" />
                  <th className="px-2.5 py-2 font-semibold text-right">Sale GST</th>
                  <th className="px-2.5 py-2 font-semibold text-right">Sale Total</th>
                  <th className="px-2.5 py-2 font-semibold text-right">Pur #</th>
                  <th className="px-2.5 py-2 font-semibold text-right">Pur KPS WW</th>
                  <th className="px-2.5 py-2 font-semibold text-right">Pur KPS &amp; Co</th>
                  <SortableTh label="Pur Net" sortKey="purNet" sortConfig={sort} onSort={toggleSort} align="right" />
                  <th className="px-2.5 py-2 font-semibold text-right">Pur GST</th>
                  <th className="px-2.5 py-2 font-semibold text-right">Pur Total</th>
                  <SortableTh label="Gross Profit" sortKey="grossProfit" sortConfig={sort} onSort={toggleSort} align="right" />
                  <th className="px-2.5 py-2 font-semibold text-right">GP Margin %</th>
                  <th className="px-2.5 py-2 font-semibold text-right">Margin Ratio</th>
                  <th className="px-2.5 py-2 font-semibold">Billing Status</th>
                  <th className="px-2.5 py-2 font-semibold text-right">Cum. Sale Net</th>
                  <th className="px-2.5 py-2 font-semibold text-right">Cum. Pur Net</th>
                  <th className="px-2.5 py-2 font-semibold text-right">Cum. GP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {paged.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-2.5 py-2 font-mono font-semibold text-blue-700 dark:text-blue-400 whitespace-nowrap">{r.jobNo}</td>
                    <td className="px-2.5 py-2 whitespace-nowrap">{r.segment}</td>
                    <td className="px-2.5 py-2 font-mono whitespace-nowrap">{formatDate(r.jobDate, dateFmt)}</td>
                    <td className="px-2.5 py-2 font-mono whitespace-nowrap">{r.monthLabel}</td>
                    <td className="px-2.5 py-2 max-w-[170px] truncate" title={r.customerName}>{r.customerName}</td>
                    <td className="px-2.5 py-2 max-w-[150px] truncate" title={r.effectiveBillingParty}>{r.effectiveBillingParty}</td>
                    <td className="px-2.5 py-2 font-mono whitespace-nowrap text-slate-500">{r.oldDsrJobNo || '—'}</td>
                    <td className="px-2.5 py-2 font-mono whitespace-nowrap text-slate-500">{r.leadJobNo || '—'}</td>
                    <td className="px-2.5 py-2 text-right font-mono">{r.saleLines}</td>
                    <td className="px-2.5 py-2 text-right font-mono">{formatINR(r.saleNet, 2)}</td>
                    <td className="px-2.5 py-2 text-right font-mono text-slate-500">{formatINR(r.saleGst, 2)}</td>
                    <td className="px-2.5 py-2 text-right font-mono">{formatINR(r.saleTotal, 2)}</td>
                    <td className="px-2.5 py-2 text-right font-mono">{r.purchaseLines}</td>
                    <td className="px-2.5 py-2 text-right font-mono">{formatINR(r.purKpsWw, 2)}</td>
                    <td className="px-2.5 py-2 text-right font-mono">{formatINR(r.purKpsCo, 2)}</td>
                    <td className="px-2.5 py-2 text-right font-mono">{formatINR(r.purNet, 2)}</td>
                    <td className="px-2.5 py-2 text-right font-mono text-slate-500">{formatINR(r.purGst, 2)}</td>
                    <td className="px-2.5 py-2 text-right font-mono">{formatINR(r.purTotal, 2)}</td>
                    <td className={`px-2.5 py-2 text-right font-mono font-semibold ${r.grossProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>{formatINR(r.grossProfit, 2)}</td>
                    <td className="px-2.5 py-2 text-right font-mono">{r.gpMarginPct !== null ? `${(r.gpMarginPct * 100).toFixed(2)}%` : '—'}</td>
                    <td className="px-2.5 py-2 text-right font-mono">{r.marginRatio !== null ? `${(r.marginRatio * 100).toFixed(2)}%` : '—'}</td>
                    <td className="px-2.5 py-2 whitespace-nowrap"><FfStatusBadge status={r.billingStatus} /></td>
                    <td className="px-2.5 py-2 text-right font-mono text-blue-700 dark:text-blue-400">{formatINR(r.cumSaleNet, 2)}</td>
                    <td className="px-2.5 py-2 text-right font-mono">{formatINR(r.cumPurNet, 2)}</td>
                    <td className="px-2.5 py-2 text-right font-mono font-semibold text-emerald-700">{formatINR(r.cumGrossProfit, 2)}</td>
                  </tr>
                ))}
                <tr className="bg-slate-50 dark:bg-slate-950 font-semibold border-t border-slate-300 dark:border-slate-700">
                  <td colSpan={8} className="px-2.5 py-2.5">Filtered Register Totals ({filtered.length} jobs)</td>
                  <td className="px-2.5 py-2.5 text-right font-mono">{filteredTotals.saleLines}</td>
                  <td className="px-2.5 py-2.5 text-right font-mono">{formatINR(filteredTotals.saleNet, 2)}</td>
                  <td className="px-2.5 py-2.5 text-right font-mono">{formatINR(filteredTotals.saleGst, 2)}</td>
                  <td className="px-2.5 py-2.5 text-right font-mono">{formatINR(filteredTotals.saleTotal, 2)}</td>
                  <td className="px-2.5 py-2.5 text-right font-mono">{filteredTotals.purchaseLines}</td>
                  <td className="px-2.5 py-2.5 text-right font-mono">{formatINR(filteredTotals.purKpsWw, 2)}</td>
                  <td className="px-2.5 py-2.5 text-right font-mono">{formatINR(filteredTotals.purKpsCo, 2)}</td>
                  <td className="px-2.5 py-2.5 text-right font-mono">{formatINR(filteredTotals.purNet, 2)}</td>
                  <td className="px-2.5 py-2.5 text-right font-mono">{formatINR(filteredTotals.purGst, 2)}</td>
                  <td className="px-2.5 py-2.5 text-right font-mono">{formatINR(filteredTotals.purTotal, 2)}</td>
                  <td className="px-2.5 py-2.5 text-right font-mono text-emerald-700">{formatINR(filteredTotals.grossProfit, 2)}</td>
                  <td className="px-2.5 py-2.5 text-right font-mono">{filteredTotals.saleNet > 0 ? `${((filteredTotals.grossProfit / filteredTotals.saleNet) * 100).toFixed(2)}%` : '—'}</td>
                  <td className="px-2.5 py-2.5 text-right font-mono">{filteredTotals.purNet > 0 ? `${((filteredTotals.grossProfit / filteredTotals.purNet) * 100).toFixed(2)}%` : '—'}</td>
                  <td colSpan={4} />
                </tr>
              </tbody>
            </table>
          </div>
        )}
        <PaginationBar currentPage={safePage} totalItems={sorted.length} pageSize={rowsPerPage} onPageChange={setPage} />
      </div>
    </div>
  );
}

export function FfMonthlySummaryTab({ monthlySummary }) {
  const { rows, fyTotal } = monthlySummary;

  const activeMonths = rows.filter((r) => r.jobsCount > 0 || r.saleNet > 0 || r.purNet > 0);
  const fyMarginPct = fyTotal.marginPct !== null ? fyTotal.marginPct * 100 : 0;
  const fyCostPct = fyTotal.saleNet > 0 ? Math.min(100, (fyTotal.purNet / fyTotal.saleNet) * 100) : 0;

  return (
    <div className="space-y-5">
      {/* FY P&L Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <KpiCard
          title="FY Jobs Handled"
          value={fyTotal.jobsCount}
          subtitle={`${activeMonths.length} active month(s) in FY 2026-27`}
          icon={CalendarRange}
          theme="navy"
          sparkValues={activeMonths.map((m) => m.jobsCount)}
          footerNote="Aggregated from Master Data / DSR"
        />
        <KpiCard
          title="FY Sales (Net)"
          value={formatINR(fyTotal.saleNet, 2)}
          subtitle={`Sale GST: ${formatINR(fyTotal.saleGst, 2)}`}
          icon={TrendingUp}
          theme="teal"
          sparkValues={activeMonths.map((m) => Math.round(m.saleNet))}
          footerNote={`Sales Total: ${formatINR(fyTotal.saleTotal, 0)}`}
        />
        <KpiCard
          title="FY Purchases (Net)"
          value={formatINR(fyTotal.purNet, 2)}
          subtitle={`KPS WW ${formatINR(fyTotal.purKpsWw, 0)} · KPS & Co ${formatINR(fyTotal.purKpsCo, 0)}`}
          icon={ShoppingCart}
          theme="orange"
          pct={fyCostPct}
          badgeText={`${Math.round(fyCostPct)}% of Sell`}
          footerNote={`Pur GST: ${formatINR(fyTotal.purGst, 2)}`}
        />
        <KpiCard
          title="FY Gross Profit"
          value={formatINR(fyTotal.profit, 2)}
          subtitle={`Margin Ratio: ${fyTotal.marginRatio !== null ? `${(fyTotal.marginRatio * 100).toFixed(2)}%` : '—'}`}
          icon={IndianRupee}
          theme={fyTotal.profit >= 0 ? 'green' : 'red'}
          pct={Math.max(0, fyMarginPct)}
          showRadial
          footerNote={`Margin %: ${fyTotal.marginPct !== null ? `${fyMarginPct.toFixed(2)}%` : '—'}`}
        />
      </div>

      {/* Monthly Visual Comparison Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs p-5">
          <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Month-wise Sales Net (FY 2026-27)</h3>
              <p className="text-xs text-slate-500">Monthly revenue split by Shipment Category</p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[10.5px]">
              {FF_SHIPMENT_CATEGORIES.map((cat) => (
                <span key={cat} className="inline-flex items-center gap-1 font-medium text-slate-600 dark:text-slate-300">
                  <span className={`w-2 h-2 rounded-full ${FF_CATEGORY_COLORS[cat].dotClass}`} aria-hidden="true" />
                  {cat}
                </span>
              ))}
            </div>
          </div>
          <HorizontalBarList
            items={activeMonths.map((m) => ({
              label: m.fullLabel,
              value: Math.round(m.saleNet),
              displayValue: formatINR(m.saleNet, 0),
              sublabel: `${m.jobsCount} jobs · GP ${formatINR(m.profit, 0)}`,
              segments: FF_SHIPMENT_CATEGORIES.map((cat) => ({
                value: Math.max(0, Math.round(m.segments?.[cat]?.sell || 0)),
                color: FF_CATEGORY_COLORS[cat].hex,
              })),
            }))}
          />
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs p-5">
          <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Month-wise Gross Profit vs Purchases</h3>
              <p className="text-xs text-slate-500">Profit contribution by Shipment Category</p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[10.5px]">
              {FF_SHIPMENT_CATEGORIES.map((cat) => (
                <span key={cat} className="inline-flex items-center gap-1 font-medium text-slate-600 dark:text-slate-300">
                  <span className={`w-2 h-2 rounded-full ${FF_CATEGORY_COLORS[cat].dotClass}`} aria-hidden="true" />
                  {cat}
                </span>
              ))}
            </div>
          </div>
          <HorizontalBarList
            items={activeMonths.map((m) => ({
              label: m.fullLabel,
              value: Math.max(0, Math.round(m.profit)),
              displayValue: formatINR(m.profit, 0),
              sublabel: `Pur: ${formatINR(m.purNet, 0)} · Margin ${m.marginPct !== null ? `${(m.marginPct * 100).toFixed(1)}%` : '—'}`,
              segments: FF_SHIPMENT_CATEGORIES.map((cat) => ({
                value: Math.max(0, Math.round(m.segments?.[cat]?.gp || 0)),
                color: FF_CATEGORY_COLORS[cat].hex,
              })),
            }))}
          />
        </div>
      </div>

      {/* Exact Monthly Summary 12-Month Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Freight Forwarding – Month-wise Sales &amp; Purchase (FY Apr 2026 – Mar 2027)</h2>
            <p className="text-xs text-slate-500">All values aggregated directly from Master Data / DSR and Purchase &amp; Sales ledgers.</p>
          </div>
          <span className="text-[11px] font-mono font-semibold px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
            {activeMonths.length} Active Months · 12-Month FY Schedule
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs min-w-[1320px]">
            <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-3 py-2.5 font-semibold">Month</th>
                <th className="px-2.5 py-2.5 font-semibold text-right">Jobs</th>
                <th className="px-2.5 py-2.5 font-semibold text-right">Sales (Net)</th>
                <th className="px-2.5 py-2.5 font-semibold text-right">Pur – KPS WW</th>
                <th className="px-2.5 py-2.5 font-semibold text-right">Pur – KPS &amp; Co</th>
                <th className="px-2.5 py-2.5 font-semibold text-right">Total Pur (Net)</th>
                <th className="px-2.5 py-2.5 font-semibold text-right">Profit (₹)</th>
                <th className="px-2.5 py-2.5 font-semibold text-right">Margin %</th>
                <th className="px-2.5 py-2.5 font-semibold text-right">Margin Ratio</th>
                <th className="px-2.5 py-2.5 font-semibold text-right">Sales GST</th>
                <th className="px-2.5 py-2.5 font-semibold text-right">Sales Total</th>
                <th className="px-2.5 py-2.5 font-semibold text-right">Purchase GST</th>
                <th className="px-2.5 py-2.5 font-semibold text-right">Purchase Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {rows.map((m) => (
                <tr key={m.key} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="px-3 py-2 font-medium whitespace-nowrap">{m.label}</td>
                  <td className="px-2.5 py-2 text-right font-mono">{m.jobsCount}</td>
                  <td className="px-2.5 py-2 text-right font-mono">{formatINR(m.saleNet, 2)}</td>
                  <td className="px-2.5 py-2 text-right font-mono">{formatINR(m.purKpsWw, 2)}</td>
                  <td className="px-2.5 py-2 text-right font-mono">{formatINR(m.purKpsCo, 2)}</td>
                  <td className="px-2.5 py-2 text-right font-mono">{formatINR(m.purNet, 2)}</td>
                  <td className={`px-2.5 py-2 text-right font-mono font-semibold ${m.profit >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>{formatINR(m.profit, 2)}</td>
                  <td className="px-2.5 py-2 text-right font-mono">{m.marginPct !== null ? `${(m.marginPct * 100).toFixed(2)}%` : '—'}</td>
                  <td className="px-2.5 py-2 text-right font-mono">{m.marginRatio !== null ? `${(m.marginRatio * 100).toFixed(2)}%` : '—'}</td>
                  <td className="px-2.5 py-2 text-right font-mono text-slate-500">{formatINR(m.saleGst, 2)}</td>
                  <td className="px-2.5 py-2 text-right font-mono">{formatINR(m.saleTotal, 2)}</td>
                  <td className="px-2.5 py-2 text-right font-mono text-slate-500">{formatINR(m.purGst, 2)}</td>
                  <td className="px-2.5 py-2 text-right font-mono">{formatINR(m.purTotal, 2)}</td>
                </tr>
              ))}
              <tr className="bg-slate-50 dark:bg-slate-950 font-semibold border-t border-slate-300 dark:border-slate-700">
                <td className="px-3 py-2.5">FY Total</td>
                <td className="px-2.5 py-2.5 text-right font-mono">{fyTotal.jobsCount}</td>
                <td className="px-2.5 py-2.5 text-right font-mono">{formatINR(fyTotal.saleNet, 2)}</td>
                <td className="px-2.5 py-2.5 text-right font-mono">{formatINR(fyTotal.purKpsWw, 2)}</td>
                <td className="px-2.5 py-2.5 text-right font-mono">{formatINR(fyTotal.purKpsCo, 2)}</td>
                <td className="px-2.5 py-2.5 text-right font-mono">{formatINR(fyTotal.purNet, 2)}</td>
                <td className="px-2.5 py-2.5 text-right font-mono text-emerald-700">{formatINR(fyTotal.profit, 2)}</td>
                <td className="px-2.5 py-2.5 text-right font-mono">{fyTotal.marginPct !== null ? `${(fyTotal.marginPct * 100).toFixed(2)}%` : '—'}</td>
                <td className="px-2.5 py-2.5 text-right font-mono">{fyTotal.marginRatio !== null ? `${(fyTotal.marginRatio * 100).toFixed(2)}%` : '—'}</td>
                <td className="px-2.5 py-2.5 text-right font-mono">{formatINR(fyTotal.saleGst, 2)}</td>
                <td className="px-2.5 py-2.5 text-right font-mono">{formatINR(fyTotal.saleTotal, 2)}</td>
                <td className="px-2.5 py-2.5 text-right font-mono">{formatINR(fyTotal.purGst, 2)}</td>
                <td className="px-2.5 py-2.5 text-right font-mono">{formatINR(fyTotal.purTotal, 2)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
