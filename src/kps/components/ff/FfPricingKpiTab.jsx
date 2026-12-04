import React, { useMemo, useState } from 'react';
import { SortableTh, PaginationBar, EmptyState, Modal } from '../CommonUI.jsx';
import FfStatusBadge from './FfStatusBadge.jsx';
import { IconEdit, IconPlus, IconSearch, IconTrash, IconClose } from '../Icons.jsx';
import { formatDate, formatINR } from '../../utils/formatters.js';

const EMPTY_QUOTE = {
  ref: '',
  linkedJobNo: '',
  inquiryDate: '2026-11-30',
  segment: 'Sea Export',
  customer: '',
  mode: 'FCL',
  role: 'Pricing',
  containerType: "20'GP",
  inquiryRecAt: '',
  quoteType: 'Standard',
  quoteSentAt: '',
  quoteStatus: 'Pending',
  buyRate: '',
  sellRate: '',
  teuUnits: '',
  remarks: '',
};

export default function FfPricingKpiTab({
  pricingEnriched,
  ffJobs,
  addPricingQuote,
  updatePricingQuote,
  deletePricingQuote,
  requestConfirm,
  rowsPerPage,
  dateFmt,
  canEdit = true,
}) {
  const [search, setSearch] = useState('');
  const [segmentFilter, setSegmentFilter] = useState('All');
  const [modeFilter, setModeFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [slaFilter, setSlaFilter] = useState('All');
  const [sort, setSort] = useState({ key: 'sourceRow', direction: 'desc' });
  const [page, setPage] = useState(1);

  const [modal, setModal] = useState({ open: false, isEdit: false, id: null, form: EMPTY_QUOTE });

  const stats = useMemo(() => {
    const total = pricingEnriched.length;
    const won = pricingEnriched.filter((p) => String(p.quoteStatus || '').toLowerCase() === 'won').length;
    const lost = pricingEnriched.filter((p) => String(p.quoteStatus || '').toLowerCase() === 'lost').length;
    const pending = total - won - lost;
    const winRate = total > 0 ? (won / total) * 100 : null;
    const slaEval = pricingEnriched.filter((p) => p.quoteSlaStatus === 'In SLA' || p.quoteSlaStatus === 'Out of SLA');
    const slaIn = slaEval.filter((p) => p.quoteSlaStatus === 'In SLA').length;
    const gpQual = pricingEnriched.filter((p) => p.kpiGpMeetsMin === 'Met' || p.kpiGpMeetsMin === 'Missed');
    const gpMet = gpQual.filter((p) => p.kpiGpMeetsMin === 'Met').length;
    return { total, won, lost, pending, winRate, slaEvalCount: slaEval.length, slaIn, gpQualCount: gpQual.length, gpMet };
  }, [pricingEnriched]);

  const modes = useMemo(
    () => Array.from(new Set(pricingEnriched.map((p) => p.mode).filter(Boolean))).sort(),
    [pricingEnriched]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return pricingEnriched.filter((p) => {
      if (segmentFilter !== 'All' && p.segment !== segmentFilter) return false;
      if (modeFilter !== 'All' && p.mode !== modeFilter) return false;
      if (statusFilter !== 'All' && p.quoteStatus !== statusFilter) return false;
      if (slaFilter !== 'All' && p.quoteSlaStatus !== slaFilter) return false;
      if (!q) return true;
      return `${p.ref} ${p.linkedJobNo} ${p.customer} ${p.containerType} ${p.remarks}`.toLowerCase().includes(q);
    });
  }, [pricingEnriched, search, segmentFilter, modeFilter, statusFilter, slaFilter]);

  const sorted = useMemo(() => {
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

  const totalPages = Math.max(1, Math.ceil(sorted.length / rowsPerPage));
  const safePage = Math.min(page, totalPages);
  const paged = sorted.slice((safePage - 1) * rowsPerPage, safePage * rowsPerPage);

  const handleSubmit = (e) => {
    e.preventDefault();
    const payload = {
      ...modal.form,
      buyRate: modal.form.buyRate !== '' && modal.form.buyRate !== null ? Number(modal.form.buyRate) : null,
      sellRate: modal.form.sellRate !== '' && modal.form.sellRate !== null ? Number(modal.form.sellRate) : null,
      teuUnits: modal.form.teuUnits !== '' && modal.form.teuUnits !== null ? Number(modal.form.teuUnits) : null,
    };
    if (modal.isEdit) {
      updatePricingQuote(modal.id, payload);
      setModal({ open: false, isEdit: false, id: null, form: EMPTY_QUOTE });
    } else {
      const res = addPricingQuote(payload);
      if (res?.ok) setModal({ open: false, isEdit: false, id: null, form: EMPTY_QUOTE });
    }
  };

  const hasFilter = search || segmentFilter !== 'All' || modeFilter !== 'All' || statusFilter !== 'All' || slaFilter !== 'All';

  return (
    <div className="space-y-4">
      {/* KPI Cards (Clickable Status Filters) */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
        <button type="button" onClick={() => { setStatusFilter('All'); setSlaFilter('All'); setPage(1); }} className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 hover:border-blue-500">
          <div className="text-[11px] text-slate-500 uppercase">Total Inquiries</div>
          <div className="mt-1 text-2xl font-bold font-mono">{stats.total}</div>
          <div className="text-[11px] text-amber-700">{stats.pending} Pending quotes</div>
        </button>

        <button type="button" onClick={() => { setStatusFilter(statusFilter === 'Won' ? 'All' : 'Won'); setPage(1); }} className={`text-left rounded-lg border p-3.5 ${statusFilter === 'Won' ? 'border-emerald-600 bg-emerald-50/60 dark:bg-emerald-950/30' : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'}`}>
          <div className="text-[11px] text-slate-500 uppercase">Won Quotes &amp; Win Rate</div>
          <div className="mt-1 text-2xl font-bold font-mono text-emerald-700 dark:text-emerald-400">
            {stats.won} <span className="text-sm font-normal">({stats.winRate !== null ? `${stats.winRate.toFixed(1)}%` : '—'})</span>
          </div>
          <div className="text-[11px] text-slate-500">Target ≥ 25% conversion</div>
        </button>

        <button type="button" onClick={() => { setStatusFilter(statusFilter === 'Lost' ? 'All' : 'Lost'); setPage(1); }} className={`text-left rounded-lg border p-3.5 ${statusFilter === 'Lost' ? 'border-rose-600 bg-rose-50/60 dark:bg-rose-950/30' : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'}`}>
          <div className="text-[11px] text-slate-500 uppercase">Lost Quotes</div>
          <div className="mt-1 text-2xl font-bold font-mono text-rose-600">{stats.lost}</div>
          <div className="text-[11px] text-slate-500">Rate / space feedback logged</div>
        </button>

        <button type="button" onClick={() => { setSlaFilter(slaFilter === 'In SLA' ? 'All' : 'In SLA'); setPage(1); }} className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 hover:border-blue-500">
          <div className="text-[11px] text-slate-500 uppercase">Quote Response in SLA</div>
          <div className="mt-1 text-2xl font-bold font-mono">{stats.slaIn} / {stats.slaEvalCount}</div>
          <div className="text-[11px] text-slate-500">Uses SLA Params (Sea 2h / Air 0.5h)</div>
        </button>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500 uppercase">Won GP/TEU ≥ Min</div>
          <div className="mt-1 text-2xl font-bold font-mono">{stats.gpMet} / {stats.gpQualCount}</div>
          <div className="text-[11px] text-slate-500">Evaluates Won quotes w/ Buy &amp; Sell</div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 flex flex-wrap items-center justify-between gap-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative min-w-[220px] flex-1 max-w-xs">
            <IconSearch className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
            <input type="search" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search Ref, Customer, Linked Job, Remarks..." className="w-full pl-8 pr-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
          </div>
          <select value={segmentFilter} onChange={(e) => { setSegmentFilter(e.target.value); setPage(1); }} className="px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950">
            <option value="All">Segment: All</option>
            <option value="Sea Export">Sea Export</option>
            <option value="Sea Import">Sea Import</option>
            <option value="Air Export">Air Export</option>
            <option value="Air Import">Air Import</option>
          </select>
          <select value={modeFilter} onChange={(e) => { setModeFilter(e.target.value); setPage(1); }} className="px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950">
            <option value="All">Mode: All</option>
            {modes.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
          <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }} className="px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950">
            <option value="All">Status: All</option>
            <option value="Won">Won</option>
            <option value="Pending">Pending</option>
            <option value="Lost">Lost</option>
          </select>
          {hasFilter && (
            <button type="button" onClick={() => { setSearch(''); setSegmentFilter('All'); setModeFilter('All'); setStatusFilter('All'); setSlaFilter('All'); setPage(1); }} className="inline-flex items-center gap-1 px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700">
              <IconClose className="w-3 h-3" /> Clear
            </button>
          )}
        </div>
        <div className="flex items-center gap-2">
          <span className="font-mono text-slate-500">{sorted.length} inquiries</span>
          {canEdit && (
            <button type="button" onClick={() => setModal({ open: true, isEdit: false, id: null, form: EMPTY_QUOTE })} className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-blue-700 hover:bg-blue-800 text-white font-medium">
              <IconPlus className="w-3.5 h-3.5" /> Add Quote
            </button>
          )}
        </div>
      </div>

      {/* 22-Column Pricing KPI Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        {paged.length === 0 ? (
          <EmptyState title="No pricing quotes match" description="Adjust filters to view quotes." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs min-w-[1550px]">
              <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <SortableTh label="Ref" sortKey="ref" sortConfig={sort} onSort={(k) => setSort((p) => ({ key: k, direction: p.key === k && p.direction === 'asc' ? 'desc' : 'asc' }))} />
                  <th className="px-2.5 py-2 font-semibold">Linked Job</th>
                  <SortableTh label="Inq Date" sortKey="inquiryDate" sortConfig={sort} onSort={(k) => setSort((p) => ({ key: k, direction: p.key === k && p.direction === 'asc' ? 'desc' : 'asc' }))} />
                  <th className="px-2.5 py-2 font-semibold">Segment / Mode / Cntr</th>
                  <SortableTh label="Customer" sortKey="customer" sortConfig={sort} onSort={(k) => setSort((p) => ({ key: k, direction: p.key === k && p.direction === 'asc' ? 'desc' : 'asc' }))} />
                  <th className="px-2.5 py-2 font-semibold">Quote Type / Timestamps</th>
                  <SortableTh label="Status" sortKey="quoteStatus" sortConfig={sort} onSort={(k) => setSort((p) => ({ key: k, direction: p.key === k && p.direction === 'asc' ? 'desc' : 'asc' }))} />
                  <th className="px-2.5 py-2 font-semibold text-right">TAT (hrs)</th>
                  <th className="px-2.5 py-2 font-semibold">Quote SLA</th>
                  <th className="px-2.5 py-2 font-semibold text-right">Buy / Sell / GP</th>
                  <th className="px-2.5 py-2 font-semibold text-right">TEU &amp; GP/TEU</th>
                  <th className="px-2.5 py-2 font-semibold">KPI SLA / GP≥Min</th>
                  <th className="px-2.5 py-2 font-semibold">Remarks</th>
                  {canEdit && <th className="px-2.5 py-2 font-semibold text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {paged.map((p, idx) => (
                  <tr key={p.id || p.ref || `pr-${idx}`} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-2.5 py-2 font-mono font-semibold">{p.ref}</td>
                    <td className="px-2.5 py-2 font-mono text-blue-700 dark:text-blue-400">{p.linkedJobNo || '—'}</td>
                    <td className="px-2.5 py-2 font-mono whitespace-nowrap">{formatDate(p.inquiryDate, dateFmt) || p.inquiryDateRaw || '—'}</td>
                    <td className="px-2.5 py-2 whitespace-nowrap">
                      <div>{p.segment}</div>
                      <div className="text-[10px] text-slate-500">{[p.mode, p.containerType, p.role].filter(Boolean).join(' · ') || '—'}</div>
                    </td>
                    <td className="px-2.5 py-2 max-w-[160px] truncate font-medium" title={p.customer}>{p.customer || '—'}</td>
                    <td className="px-2.5 py-2 text-[11px]">
                      <div>{p.quoteType || 'Standard'} (≤{p.slaLimitHrs}h)</div>
                      <div className="font-mono text-slate-400 text-[10px]">{p.inquiryRecAt ? `${p.inquiryRecAt} → ${p.quoteSentAt || 'pending'}` : 'Timestamps blank'}</div>
                    </td>
                    <td className="px-2.5 py-2"><FfStatusBadge status={p.quoteStatus} /></td>
                    <td className="px-2.5 py-2 text-right font-mono">{p.quoteTatHrs !== null ? `${p.quoteTatHrs.toFixed(1)}h` : '—'}</td>
                    <td className="px-2.5 py-2"><FfStatusBadge status={p.quoteSlaStatus} /></td>
                    <td className="px-2.5 py-2 text-right font-mono whitespace-nowrap">
                      {p.rateGp !== null ? (
                        <div>
                          <span className={p.rateGp >= 0 ? 'text-emerald-700 font-semibold' : 'text-rose-600'}>{formatINR(p.rateGp, 0)}</span>
                          <div className="text-[10px] text-slate-400">{p.buyRate} / {p.sellRate}</div>
                        </div>
                      ) : '—'}
                    </td>
                    <td className="px-2.5 py-2 text-right font-mono">
                      {p.gpPerTeu !== null ? `${formatINR(p.gpPerTeu, 0)} (${p.teuUnits || 1}u)` : '—'}
                    </td>
                    <td className="px-2.5 py-2 whitespace-nowrap">
                      <div className="flex gap-1">
                        <FfStatusBadge status={p.kpiQuoteInSla} />
                        <FfStatusBadge status={p.kpiGpMeetsMin} />
                      </div>
                    </td>
                    <td className="px-2.5 py-2 max-w-[240px] truncate text-slate-600 dark:text-slate-400" title={p.remarks}>{p.remarks}</td>
                    {canEdit && (
                      <td className="px-2.5 py-2 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button type="button" onClick={() => setModal({ open: true, isEdit: true, id: p.id, form: { ...EMPTY_QUOTE, ...p, buyRate: p.buyRate ?? '', sellRate: p.sellRate ?? '', teuUnits: p.teuUnits ?? '' } })} className="p-1 text-slate-500 hover:text-blue-700" title="Edit quote">
                            <IconEdit className="w-3.5 h-3.5" />
                          </button>
                          <button type="button" onClick={() => requestConfirm({ title: `Delete Quote Ref ${p.ref}`, message: 'Remove this inquiry/quote row?', confirmLabel: 'Delete', danger: true, onConfirm: () => deletePricingQuote(p.id) })} className="p-1 text-slate-500 hover:text-rose-600" title="Delete quote">
                            <IconTrash className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <PaginationBar currentPage={safePage} totalItems={sorted.length} pageSize={rowsPerPage} onPageChange={setPage} />
      </div>

      {/* Add / Edit Quote Modal */}
      <Modal
        open={modal.open}
        onClose={() => setModal({ open: false, isEdit: false, id: null, form: EMPTY_QUOTE })}
        title={modal.isEdit ? `Edit Inquiry / Quote Ref ${modal.form.ref}` : 'Add Pricing Inquiry / Quote'}
        subtitle="Uses KPI Settings SLA hours and Min GP per TEU targets automatically."
        maxWidth="max-w-3xl"
      >
        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div><label className="block font-medium mb-1">Inquiry / Quote Ref *</label><input required value={modal.form.ref} onChange={(e) => setModal((m) => ({ ...m, form: { ...m.form, ref: e.target.value } }))} className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono" /></div>
            <div>
              <label className="block font-medium mb-1">Linked Job No (if won)</label>
              <input list="pricing-ff-jobs" value={modal.form.linkedJobNo} onChange={(e) => setModal((m) => ({ ...m, form: { ...m.form, linkedJobNo: e.target.value } }))} className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono" />
              <datalist id="pricing-ff-jobs">{ffJobs.map((j) => <option key={j.id} value={j.jobNo} />)}</datalist>
            </div>
            <div><label className="block font-medium mb-1">Inquiry Date</label><input type="date" value={modal.form.inquiryDate} onChange={(e) => setModal((m) => ({ ...m, form: { ...m.form, inquiryDate: e.target.value } }))} className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono" /></div>
            <div>
              <label className="block font-medium mb-1">Quote Status</label>
              <select value={modal.form.quoteStatus} onChange={(e) => setModal((m) => ({ ...m, form: { ...m.form, quoteStatus: e.target.value } }))} className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
                <option value="Pending">Pending</option><option value="Won">Won</option><option value="Lost">Lost</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block font-medium mb-1">Segment</label>
              <select value={modal.form.segment} onChange={(e) => setModal((m) => ({ ...m, form: { ...m.form, segment: e.target.value } }))} className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
                <option value="Sea Export">Sea Export</option><option value="Sea Import">Sea Import</option><option value="Air Export">Air Export</option><option value="Air Import">Air Import</option>
              </select>
            </div>
            <div><label className="block font-medium mb-1">Customer</label><input value={modal.form.customer} onChange={(e) => setModal((m) => ({ ...m, form: { ...m.form, customer: e.target.value } }))} className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" /></div>
            <div><label className="block font-medium mb-1">Mode</label><input value={modal.form.mode} onChange={(e) => setModal((m) => ({ ...m, form: { ...m.form, mode: e.target.value } }))} placeholder="FCL / LCL / Air" className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" /></div>
            <div><label className="block font-medium mb-1">Container Type</label><input value={modal.form.containerType} onChange={(e) => setModal((m) => ({ ...m, form: { ...m.form, containerType: e.target.value } }))} className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" /></div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div><label className="block font-medium mb-1">Role</label><input value={modal.form.role} onChange={(e) => setModal((m) => ({ ...m, form: { ...m.form, role: e.target.value } }))} className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" /></div>
            <div>
              <label className="block font-medium mb-1">Quote Type</label>
              <select value={modal.form.quoteType} onChange={(e) => setModal((m) => ({ ...m, form: { ...m.form, quoteType: e.target.value } }))} className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
                <option value="Standard">Standard</option><option value="Complex / Special">Complex / Special</option>
              </select>
            </div>
            <div><label className="block font-medium mb-1">Inquiry Received At</label><input type="datetime-local" value={modal.form.inquiryRecAt} onChange={(e) => setModal((m) => ({ ...m, form: { ...m.form, inquiryRecAt: e.target.value } }))} className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono" /></div>
            <div><label className="block font-medium mb-1">Quote Sent At</label><input type="datetime-local" value={modal.form.quoteSentAt} onChange={(e) => setModal((m) => ({ ...m, form: { ...m.form, quoteSentAt: e.target.value } }))} className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono" /></div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div><label className="block font-medium mb-1">Buy Rate</label><input type="number" step="0.01" value={modal.form.buyRate} onChange={(e) => setModal((m) => ({ ...m, form: { ...m.form, buyRate: e.target.value } }))} className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono" /></div>
            <div><label className="block font-medium mb-1">Sell Rate</label><input type="number" step="0.01" value={modal.form.sellRate} onChange={(e) => setModal((m) => ({ ...m, form: { ...m.form, sellRate: e.target.value } }))} className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono" /></div>
            <div><label className="block font-medium mb-1">TEU / Shipment Units</label><input type="number" step="0.01" value={modal.form.teuUnits} onChange={(e) => setModal((m) => ({ ...m, form: { ...m.form, teuUnits: e.target.value } }))} className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono" /></div>
          </div>
          <div><label className="block font-medium mb-1">Remarks</label><input value={modal.form.remarks} onChange={(e) => setModal((m) => ({ ...m, form: { ...m.form, remarks: e.target.value } }))} className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" /></div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button type="button" onClick={() => setModal({ open: false, isEdit: false, id: null, form: EMPTY_QUOTE })} className="px-3.5 py-1.5 rounded border border-slate-300 dark:border-slate-700">Cancel</button>
            <button type="submit" className="px-4 py-1.5 rounded bg-blue-700 hover:bg-blue-800 text-white font-medium">{modal.isEdit ? 'Save Quote' : 'Add Quote'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
