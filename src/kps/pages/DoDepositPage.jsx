import React, { useState, useMemo, useEffect } from 'react';
import { useApp } from '../context/AppContext.jsx';
import { PageHeader, SortableTh, PaginationBar, EmptyState, Modal } from '../components/CommonUI.jsx';
import { HorizontalBarList } from '../components/Charts.jsx';
import { IconDownload, IconChevronLeft, IconClose } from '../components/Icons.jsx';
import { formatDate, getStatusTone, exportToCsv } from '../utils/formatters.js';
import { buildPeriodOptions, matchesPeriodFilter } from '../utils/periodFilters.js';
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

export default function DoDepositPage() {
  const { data, navParams, clearNavParams, updateDoDeposit, navHistory, goBack } = useApp();
  const records = data.doDeposits || [];
  const pageSize = data.settings?.reports?.rowsPerPage || 15;

  const [yearFilter, setYearFilter] = useState('All');
  const [monthFilter, setMonthFilter] = useState('All');
  const [weekFilter, setWeekFilter] = useState('All');
  const [dayFilter, setDayFilter] = useState('All');
  const [shippingLineFilter, setShippingLineFilter] = useState('All');
  const [consigneeFilter, setConsigneeFilter] = useState('All');
  const [billingPartyFilter, setBillingPartyFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [sortConfig, setSortConfig] = useState({ key: 'pendingDays', direction: 'desc' });
  const [page, setPage] = useState(1);

  const [editingRow, setEditingRow] = useState(null);
  const [editForm, setEditForm] = useState({
    feedbackStatus: 'Pending',
    refundStatus: 'Feedback Pending',
    statusBadge: 'Feedback Pending',
    refundAmount: 0,
    remarks: '',
  });

  useEffect(() => {
    if (navParams) {
      if (navParams.statusFilter) setStatusFilter(navParams.statusFilter);
      if (navParams.shippingLine) setShippingLineFilter(navParams.shippingLine);
      if (navParams.consignee) setConsigneeFilter(navParams.consignee);
      if (navParams.billingParty) setBillingPartyFilter(navParams.billingParty);
      setPage(1);
      clearNavParams();
    }
  }, [navParams, clearNavParams]);

  const periodOptions = useMemo(
    () => buildPeriodOptions(records, (r) => r.depositDate),
    [records]
  );

  const partyOptions = useMemo(() => {
    const lines = new Set();
    const consignees = new Set();
    const billingParties = new Set();
    records.forEach((r) => {
      if (r.shippingLine) lines.add(r.shippingLine);
      if (r.consignee) consignees.add(r.consignee);
      if (r.billingParty) billingParties.add(r.billingParty);
    });
    return {
      lines: Array.from(lines).sort(),
      consignees: Array.from(consignees).sort(),
      billingParties: Array.from(billingParties).sort(),
    };
  }, [records]);

  const baseFiltered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records.filter((r) => {
      if (!matchesPeriodFilter(r.depositDate, { year: yearFilter, month: monthFilter, week: weekFilter, day: dayFilter })) {
        return false;
      }
      if (shippingLineFilter !== 'All' && r.shippingLine !== shippingLineFilter) return false;
      if (consigneeFilter !== 'All' && r.consignee !== consigneeFilter) return false;
      if (billingPartyFilter !== 'All' && r.billingParty !== billingPartyFilter) return false;
      if (q) {
        const hay = `${r.jobNo} ${r.shippingLine} ${r.consignee} ${r.billingParty} ${r.remarks}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [records, yearFilter, monthFilter, weekFilter, dayFilter, shippingLineFilter, consigneeFilter, billingPartyFilter, search]);

  const summary = useMemo(() => {
    let pendingDepositAmount = 0;
    let feedbackSubmittedRefundNotCredited = 0;
    let feedbackNotSubmitted = 0;
    let refundedAmount = 0;
    let pendingCount = 0;
    let refundAwaitedCount = 0;
    let feedbackNotSubmittedCount = 0;
    let refundedCount = 0;

    baseFiltered.forEach((r) => {
      const pendingAmt = Math.max(0, Number(r.depositAmount || 0) - Number(r.refundAmount || 0));
      const isCredited = r.refundStatus === 'Refund Credited' || r.statusBadge === 'Refund Credited';
      if (isCredited) {
        refundedAmount += Number(r.refundAmount || r.depositAmount || 0);
        refundedCount += 1;
      } else {
        pendingDepositAmount += pendingAmt;
        pendingCount += 1;
        if (r.feedbackStatus === 'Submitted') {
          feedbackSubmittedRefundNotCredited += pendingAmt;
          refundAwaitedCount += 1;
        } else {
          feedbackNotSubmitted += pendingAmt;
          feedbackNotSubmittedCount += 1;
        }
      }
    });

    return {
      pendingDepositAmount,
      feedbackSubmittedRefundNotCredited,
      feedbackNotSubmitted,
      refundedAmount,
      pendingCount,
      refundAwaitedCount,
      feedbackNotSubmittedCount,
      refundedCount,
    };
  }, [baseFiltered]);

  const filtered = useMemo(() => {
    if (statusFilter === 'All') return baseFiltered;
    return baseFiltered.filter((r) => {
      const isCredited = r.refundStatus === 'Refund Credited' || r.statusBadge === 'Refund Credited';
      if (statusFilter === 'Pending All') return !isCredited;
      if (statusFilter === 'Feedback Submitted – Refund Not Credited') {
        return !isCredited && r.feedbackStatus === 'Submitted';
      }
      if (statusFilter === 'Feedback Not Submitted') {
        return !isCredited && r.feedbackStatus !== 'Submitted';
      }
      return r.statusBadge === statusFilter || r.refundStatus === statusFilter;
    });
  }, [baseFiltered, statusFilter]);

  const sorted = useMemo(() => {
    const arr = [...filtered];
    arr.sort((a, b) => {
      const { key, direction } = sortConfig;
      const mult = direction === 'asc' ? 1 : -1;
      if (key === 'depositAmount' || key === 'refundAmount' || key === 'pendingDays') {
        return ((Number(a[key]) || 0) - (Number(b[key]) || 0)) * mult;
      }
      return String(a[key] || '').localeCompare(String(b[key] || '')) * mult;
    });
    return arr;
  }, [filtered, sortConfig]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = useMemo(
    () => sorted.slice((safePage - 1) * pageSize, safePage * pageSize),
    [sorted, safePage, pageSize]
  );

  const lineBreakdown = useMemo(() => {
    const map = new Map();
    baseFiltered.forEach((r) => {
      const isCredited = r.refundStatus === 'Refund Credited' || r.statusBadge === 'Refund Credited';
      if (isCredited) return;
      const amt = Math.max(0, Number(r.depositAmount || 0) - Number(r.refundAmount || 0));
      const cur = map.get(r.shippingLine) || { label: r.shippingLine, value: 0, count: 0 };
      cur.value += amt;
      cur.count += 1;
      map.set(r.shippingLine, cur);
    });
    return Array.from(map.values())
      .sort((a, b) => b.value - a.value)
      .map((item) => ({
        label: item.label,
        value: item.value,
        sublabel: `${item.count} deposit${item.count > 1 ? 's' : ''} · ${item.value} pending units`,
        color: '#b45309',
      }));
  }, [baseFiltered]);

  const statusBreakdown = useMemo(() => {
    const counts = new Map([
      ['Deposit Pending', { value: 0, amt: 0, color: '#e11d48' }],
      ['Feedback Pending', { value: 0, amt: 0, color: '#d97706' }],
      ['Refund Awaited', { value: 0, amt: 0, color: '#2563eb' }],
      ['Refund Credited', { value: 0, amt: 0, color: '#059669' }],
    ]);
    baseFiltered.forEach((r) => {
      const entry = counts.get(r.statusBadge) || { value: 0, amt: 0, color: '#64748b' };
      entry.value += 1;
      entry.amt += Number(r.depositAmount || 0);
      counts.set(r.statusBadge, entry);
    });
    return Array.from(counts.entries()).map(([label, d]) => ({
      label,
      value: d.amt,
      sublabel: `${d.value} records · ${d.amt} units`,
      color: d.color,
    }));
  }, [baseFiltered]);

  const hasActiveFilter =
    yearFilter !== 'All' ||
    monthFilter !== 'All' ||
    weekFilter !== 'All' ||
    dayFilter !== 'All' ||
    shippingLineFilter !== 'All' ||
    consigneeFilter !== 'All' ||
    billingPartyFilter !== 'All' ||
    statusFilter !== 'All' ||
    search.trim() !== '';

  const clearFilters = () => {
    setYearFilter('All');
    setMonthFilter('All');
    setWeekFilter('All');
    setDayFilter('All');
    setShippingLineFilter('All');
    setConsigneeFilter('All');
    setBillingPartyFilter('All');
    setStatusFilter('All');
    setSearch('');
    setPage(1);
  };

  const handleSort = (key) => {
    setSortConfig((prev) => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc',
    }));
  };

  const openEditModal = (row) => {
    setEditingRow(row);
    setEditForm({
      feedbackStatus: row.feedbackStatus || 'Pending',
      refundStatus: row.refundStatus || 'Feedback Pending',
      statusBadge: row.statusBadge || 'Feedback Pending',
      refundAmount: row.refundAmount || 0,
      remarks: row.remarks || '',
    });
  };

  const saveEdit = (e) => {
    e.preventDefault();
    if (!editingRow) return;
    updateDoDeposit(editingRow.id, {
      feedbackStatus: editForm.feedbackStatus,
      refundStatus: editForm.refundStatus,
      statusBadge: editForm.statusBadge,
      refundAmount: editForm.statusBadge === 'Refund Credited' ? Number(editingRow.depositAmount || 0) : Number(editForm.refundAmount || 0),
      pendingDays: editForm.statusBadge === 'Refund Credited' ? 0 : editingRow.pendingDays,
      remarks: editForm.remarks,
    });
    setEditingRow(null);
  };

  const handleExport = () => {
    exportToCsv(
      'kps-do-deposit-tracker',
      ['Job No', 'Shipping Line', 'Consignee', 'Billing Party', 'Deposit Units', 'Deposit Date', 'Feedback Status', 'Refund Status', 'Status Badge', 'Refunded', 'Pending Days', 'Remarks'],
      sorted.map((r) => [
        r.jobNo,
        r.shippingLine,
        r.consignee,
        r.billingParty,
        r.depositAmount,
        r.depositDate,
        r.feedbackStatus,
        r.refundStatus,
        r.statusBadge,
        r.refundAmount,
        r.pendingDays,
        r.remarks,
      ])
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="DO Deposit Tracker"
        description="Monitor Shipping Line security deposits, container return feedback submissions, and refund realization cycles."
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
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap"
            >
              <IconDownload className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          </>
        }
      />

      {/* Illustrative Sample Data Notice */}
      <div className="rounded-lg border border-amber-200 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/30 px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div className="text-xs text-amber-900 dark:text-amber-200">
          <span className="font-semibold">Illustrative Sample Data ({INTEGRATION_CAPABILITY_MANIFEST.doDepositModule.statusLabel}):</span>{' '}
          {INTEGRATION_CAPABILITY_MANIFEST.doDepositModule.note} Figures follow the management email walkthrough (100 pending units = 50 feedback submitted &amp; refund not credited + 50 feedback not submitted) and update dynamically when filtered or edited.
        </div>
        <span className="shrink-0 inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-200 border border-amber-300 dark:border-amber-700">
          Sample Cash-Flow Ledger
        </span>
      </div>

      {/* KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" aria-label="DO Deposit KPIs">
        <button
          type="button"
          onClick={() => {
            setStatusFilter(statusFilter === 'Pending All' ? 'All' : 'Pending All');
            setPage(1);
          }}
          className={`text-left rounded-lg border p-4 transition-colors ${
            statusFilter === 'Pending All'
              ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-blue-400'
          }`}
        >
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Pending Deposit Amount</div>
          <div className="mt-1.5 text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {summary.pendingDepositAmount}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {summary.pendingCount} open deposit{summary.pendingCount !== 1 ? 's' : ''} (Click to filter)
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            const target = 'Feedback Submitted – Refund Not Credited';
            setStatusFilter(statusFilter === target ? 'All' : target);
            setPage(1);
          }}
          className={`text-left rounded-lg border p-4 transition-colors ${
            statusFilter === 'Feedback Submitted – Refund Not Credited'
              ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-blue-400'
          }`}
        >
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Feedback Submitted – Refund Not Credited
          </div>
          <div className="mt-1.5 text-2xl font-bold tabular-nums text-blue-700 dark:text-blue-400">
            {summary.feedbackSubmittedRefundNotCredited}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {summary.refundAwaitedCount} shipping line refund{summary.refundAwaitedCount !== 1 ? 's' : ''} awaited
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            const target = 'Feedback Not Submitted';
            setStatusFilter(statusFilter === target ? 'All' : target);
            setPage(1);
          }}
          className={`text-left rounded-lg border p-4 transition-colors ${
            statusFilter === 'Feedback Not Submitted'
              ? 'border-amber-600 bg-amber-50/70 dark:bg-amber-950/40'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-amber-400'
          }`}
        >
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Feedback Not Submitted</div>
          <div className="mt-1.5 text-2xl font-bold tabular-nums text-amber-700 dark:text-amber-400">
            {summary.feedbackNotSubmitted}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {summary.feedbackNotSubmittedCount} pending ops / customer closure
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setStatusFilter(statusFilter === 'Refund Credited' ? 'All' : 'Refund Credited');
            setPage(1);
          }}
          className={`text-left rounded-lg border p-4 transition-colors ${
            statusFilter === 'Refund Credited'
              ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/40'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-emerald-400'
          }`}
        >
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Refund Credited (Historical)</div>
          <div className="mt-1.5 text-2xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
            {summary.refundedAmount}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {summary.refundedCount} settled record{summary.refundedCount !== 1 ? 's' : ''}
          </div>
        </button>
      </section>

      {/* Filter Bar */}
      <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Year Wise</label>
            <select
              value={yearFilter}
              onChange={(e) => {
                setYearFilter(e.target.value);
                setPage(1);
              }}
              className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            >
              <option value="All">All Years</option>
              {periodOptions.years.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Month Wise</label>
            <select
              value={monthFilter}
              onChange={(e) => {
                setMonthFilter(e.target.value);
                setPage(1);
              }}
              className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            >
              <option value="All">All Months</option>
              {periodOptions.months.map((m) => (
                <option key={m.value} value={m.value}>{m.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Week Wise</label>
            <select
              value={weekFilter}
              onChange={(e) => {
                setWeekFilter(e.target.value);
                setPage(1);
              }}
              className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            >
              <option value="All">All Weeks</option>
              {periodOptions.weeks.map((w) => (
                <option key={w.value} value={w.value}>{w.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Day Wise</label>
            <select
              value={dayFilter}
              onChange={(e) => {
                setDayFilter(e.target.value);
                setPage(1);
              }}
              className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            >
              <option value="All">All Days</option>
              {periodOptions.days.map((d) => (
                <option key={d} value={d}>{formatDate(d)}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Shipping Line</label>
            <select
              value={shippingLineFilter}
              onChange={(e) => {
                setShippingLineFilter(e.target.value);
                setPage(1);
              }}
              className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            >
              <option value="All">All Lines</option>
              {partyOptions.lines.map((l) => (
                <option key={l} value={l}>{l}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Consignee</label>
            <select
              value={consigneeFilter}
              onChange={(e) => {
                setConsigneeFilter(e.target.value);
                setPage(1);
              }}
              className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            >
              <option value="All">All Consignees</option>
              {partyOptions.consignees.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Billing Party</label>
            <select
              value={billingPartyFilter}
              onChange={(e) => {
                setBillingPartyFilter(e.target.value);
                setPage(1);
              }}
              className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            >
              <option value="All">All Billing Parties</option>
              {partyOptions.billingParties.map((b) => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">DO Status</label>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            >
              <option value="All">All Statuses</option>
              <option value="Pending All">All Uncredited Deposits</option>
              <option value="Feedback Submitted – Refund Not Credited">Feedback Submitted – Refund Awaited</option>
              <option value="Feedback Not Submitted">Feedback Not Submitted</option>
              <option value="Deposit Pending">Badge: Deposit Pending</option>
              <option value="Feedback Pending">Badge: Feedback Pending</option>
              <option value="Refund Awaited">Badge: Refund Awaited</option>
              <option value="Refund Credited">Badge: Refund Credited</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search Job No, Shipping Line, Consignee, Billing Party..."
            className="w-full sm:w-80 px-3 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
          />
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
        </div>
      </section>

      {/* Breakdown Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
            Pending Deposit by Shipping Line
          </h2>
          {lineBreakdown.length ? (
            <HorizontalBarList items={lineBreakdown} />
          ) : (
            <p className="text-xs text-slate-500">No pending deposits match current filters.</p>
          )}
        </div>
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
            Deposit Lifecycle Stage Breakdown
          </h2>
          <HorizontalBarList items={statusBreakdown} />
        </div>
      </div>

      {/* DO Deposit Register Table */}
      <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              DO Deposit Register ({sorted.length})
            </h2>
            <p className="text-xs text-slate-500">
              Update container feedback or refund credit status inline to verify live KPI recalculation.
            </p>
          </div>
        </div>

        {paginated.length === 0 ? (
          <EmptyState
            title="No DO deposit records match filters"
            description="Reset active period or party filters to view all illustrative DO deposit records."
            actionLabel="Clear Filters"
            onAction={clearFilters}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/60">
                <tr>
                  <SortableTh label="Job No" sortKey="jobNo" sortConfig={sortConfig} onSort={handleSort} />
                  <SortableTh label="Shipping Line" sortKey="shippingLine" sortConfig={sortConfig} onSort={handleSort} />
                  <SortableTh label="Consignee" sortKey="consignee" sortConfig={sortConfig} onSort={handleSort} />
                  <SortableTh label="Billing Party" sortKey="billingParty" sortConfig={sortConfig} onSort={handleSort} />
                  <SortableTh label="Deposit" sortKey="depositAmount" sortConfig={sortConfig} onSort={handleSort} align="right" />
                  <SortableTh label="Date" sortKey="depositDate" sortConfig={sortConfig} onSort={handleSort} />
                  <SortableTh label="Feedback" sortKey="feedbackStatus" sortConfig={sortConfig} onSort={handleSort} />
                  <SortableTh label="Status Badge" sortKey="statusBadge" sortConfig={sortConfig} onSort={handleSort} />
                  <SortableTh label="Pending Days" sortKey="pendingDays" sortConfig={sortConfig} onSort={handleSort} align="right" />
                  <th className="px-3.5 py-2.5 text-xs font-semibold text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                    Quick Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {paginated.map((r) => {
                  const isCredited = r.refundStatus === 'Refund Credited' || r.statusBadge === 'Refund Credited';
                  return (
                    <tr key={r.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-3.5 py-2.5 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {r.jobNo}
                      </td>
                      <td className="px-3.5 py-2.5 text-slate-700 dark:text-slate-300 whitespace-nowrap">{r.shippingLine}</td>
                      <td className="px-3.5 py-2.5 text-slate-700 dark:text-slate-300 max-w-[180px] truncate" title={r.consignee}>
                        {r.consignee}
                      </td>
                      <td className="px-3.5 py-2.5 text-slate-600 dark:text-slate-400 max-w-[170px] truncate" title={r.billingParty}>
                        {r.billingParty}
                      </td>
                      <td className="px-3.5 py-2.5 text-right tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                        {r.depositAmount}
                      </td>
                      <td className="px-3.5 py-2.5 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {formatDate(r.depositDate)}
                      </td>
                      <td className="px-3.5 py-2.5 whitespace-nowrap">
                        <StatusBadge status={r.feedbackStatus} />
                      </td>
                      <td className="px-3.5 py-2.5 whitespace-nowrap">
                        <StatusBadge status={r.statusBadge} />
                      </td>
                      <td className="px-3.5 py-2.5 text-right tabular-nums text-slate-700 dark:text-slate-300">
                        {isCredited ? '0d' : `${r.pendingDays}d`}
                      </td>
                      <td className="px-3.5 py-2.5 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          {r.feedbackStatus !== 'Submitted' && !isCredited && (
                            <button
                              type="button"
                              onClick={() =>
                                updateDoDeposit(r.id, {
                                  feedbackStatus: 'Submitted',
                                  refundStatus: 'Refund Awaited',
                                  statusBadge: 'Refund Awaited',
                                })
                              }
                              className="px-2 py-1 text-[11px] font-medium rounded border border-blue-200 text-blue-700 bg-blue-50 hover:bg-blue-100 dark:border-blue-800 dark:text-blue-300 dark:bg-blue-950/50"
                            >
                              Submit Feedback
                            </button>
                          )}
                          {!isCredited && (
                            <button
                              type="button"
                              onClick={() =>
                                updateDoDeposit(r.id, {
                                  feedbackStatus: 'Submitted',
                                  refundStatus: 'Refund Credited',
                                  statusBadge: 'Refund Credited',
                                  refundAmount: r.depositAmount,
                                  pendingDays: 0,
                                })
                              }
                              className="px-2 py-1 text-[11px] font-medium rounded border border-emerald-200 text-emerald-700 bg-emerald-50 hover:bg-emerald-100 dark:border-emerald-800 dark:text-emerald-300 dark:bg-emerald-950/50"
                            >
                              Mark Credited
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openEditModal(r)}
                            className="px-2 py-1 text-[11px] font-medium rounded border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            Edit
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <PaginationBar
          page={safePage}
          totalPages={totalPages}
          totalItems={sorted.length}
          pageSize={pageSize}
          onPageChange={setPage}
        />
      </section>

      <Modal
        open={Boolean(editingRow)}
        onClose={() => setEditingRow(null)}
        title={`Update DO Deposit — ${editingRow?.jobNo || ''}`}
        subtitle={`${editingRow?.shippingLine || ''} · ${editingRow?.consignee || ''}`}
        footer={
          <>
            <button
              type="button"
              onClick={() => setEditingRow(null)}
              className="px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="do-edit-form"
              className="px-3 py-1.5 text-xs font-medium rounded-md bg-blue-700 text-white hover:bg-blue-800"
            >
              Save Status
            </button>
          </>
        }
      >
        <form id="do-edit-form" onSubmit={saveEdit} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">Feedback Status</label>
              <select
                value={editForm.feedbackStatus}
                onChange={(e) => setEditForm((p) => ({ ...p, feedbackStatus: e.target.value }))}
                className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              >
                <option value="Pending">Pending</option>
                <option value="Submitted">Submitted</option>
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">Status Badge</label>
              <select
                value={editForm.statusBadge}
                onChange={(e) => {
                  const badge = e.target.value;
                  setEditForm((p) => ({
                    ...p,
                    statusBadge: badge,
                    refundStatus: badge === 'Refund Credited' ? 'Refund Credited' : badge === 'Refund Awaited' ? 'Refund Awaited' : 'Feedback Pending',
                  }));
                }}
                className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              >
                <option value="Deposit Pending">Deposit Pending</option>
                <option value="Feedback Pending">Feedback Pending</option>
                <option value="Refund Awaited">Refund Awaited</option>
                <option value="Refund Credited">Refund Credited</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">Remarks / Follow-up Note</label>
            <textarea
              rows={3}
              value={editForm.remarks}
              onChange={(e) => setEditForm((p) => ({ ...p, remarks: e.target.value }))}
              className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}
