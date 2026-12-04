import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, ReceiptText, ShoppingCart, TrendingUp } from 'lucide-react';
import { SortableTh, PaginationBar, EmptyState, Modal } from '../CommonUI.jsx';
import KpiCard from '../KpiCard.jsx';
import FfStatusBadge from './FfStatusBadge.jsx';
import { IconEdit, IconSearch, IconTrash, IconClose } from '../Icons.jsx';
import { formatDate, formatINR } from '../../utils/formatters.js';

const EMPTY_PS = {
  type: 'Sale',
  jobNo: '',
  billNo: '',
  billDate: '2026-11-30',
  vendorCustomer: '',
  book: 'KPS Worldwide',
  chargeHead: 'OCEAN FREIGHT',
  netAmount: '',
  gstPct: '',
  gstActual: '',
  remarks: '',
  oldDsrJobNo: '',
};

export default function FfPurchaseSalesTab({
  ffJobs,
  validatedLines,
  updatePurchaseSaleLine,
  deletePurchaseSaleLine,
  requestConfirm,
  rowsPerPage,
  dateFmt,
  canEdit = true,
}) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('All');
  const [bookFilter, setBookFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [checkFilter, setCheckFilter] = useState('All'); // 'All' | 'Warnings' | 'Unmatched'
  const [sort, setSort] = useState({ key: 'lineNo', direction: 'desc' });
  const [page, setPage] = useState(1);

  const [modal, setModal] = useState({ open: false, isEdit: false, id: null, form: EMPTY_PS });

  const masterSet = useMemo(() => new Map(ffJobs.map((j) => [j.jobNo, j])), [ffJobs]);

  const counts = useMemo(() => {
    const unmatched = validatedLines.filter((l) => !l.matchedInMaster).length;
    const warnings = validatedLines.filter((l) => Boolean(l.validationCheck)).length;
    return { unmatched, warnings };
  }, [validatedLines]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return validatedLines.filter((l) => {
      if (typeFilter !== 'All' && l.type !== typeFilter) return false;
      if (bookFilter !== 'All' && l.book !== bookFilter) return false;
      if (statusFilter !== 'All' && l.lineStatus !== statusFilter) return false;
      if (checkFilter === 'Unmatched' && l.matchedInMaster) return false;
      if (checkFilter === 'Warnings' && !l.validationCheck) return false;
      if (!q) return true;
      return `${l.jobNo} ${l.billNo} ${l.vendorCustomer} ${l.chargeHead} ${l.oldDsrJobNo} ${l.validationCheck}`
        .toLowerCase()
        .includes(q);
    });
  }, [validatedLines, search, typeFilter, bookFilter, statusFilter, checkFilter]);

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

  // Live GST Preview inside Modal verifying 3-step precedence (no double calculation!)
  const gstPreview = useMemo(() => {
    const net = Number(modal.form.netAmount) || 0;
    const hasActual = modal.form.gstActual !== '' && modal.form.gstActual !== null && modal.form.gstActual !== undefined;
    const hasPct = modal.form.gstPct !== '' && modal.form.gstPct !== null && modal.form.gstPct !== undefined;
    const applied = hasActual
      ? Number(modal.form.gstActual) || 0
      : hasPct
      ? net * (Number(modal.form.gstPct) || 0)
      : net * 0.18;
    const rule = hasActual
      ? 'Rule 1: Using Actual GST ₹ entered'
      : hasPct
      ? `Rule 2: Using entered GST % (${((Number(modal.form.gstPct) || 0) * 100).toFixed(1)}%)`
      : 'Rule 3: Blank GST % & Actual → Using Standard 18%';
    return { applied, total: net + applied, rule };
  }, [modal.form.netAmount, modal.form.gstPct, modal.form.gstActual]);

  const matchedPreviewJob = masterSet.get(String(modal.form.jobNo || '').trim());

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!modal.form.jobNo || !modal.form.vendorCustomer) return;
    if (modal.isEdit) {
      updatePurchaseSaleLine(modal.id, modal.form);
    }
    setModal({ open: false, isEdit: false, id: null, form: EMPTY_PS });
  };

  const hasFilter = search || typeFilter !== 'All' || bookFilter !== 'All' || statusFilter !== 'All' || checkFilter !== 'All';

  const ledgerStats = useMemo(() => {
    const saleNet = filtered.filter((l) => l.type === 'Sale').reduce((s, l) => s + (Number(l.netAmount) || 0), 0);
    const purNet = filtered.filter((l) => l.type === 'Purchase').reduce((s, l) => s + (Number(l.netAmount) || 0), 0);
    const saleCount = filtered.filter((l) => l.type === 'Sale').length;
    const purCount = filtered.filter((l) => l.type === 'Purchase').length;
    return { saleNet, purNet, saleCount, purCount };
  }, [filtered]);

  return (
    <div className="space-y-4">
      {/* Purchase & Sales Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <KpiCard
          title="Filtered Ledger Lines"
          value={filtered.length}
          subtitle={`of ${validatedLines.length} total lines`}
          icon={ReceiptText}
          theme="navy"
          pct={validatedLines.length > 0 ? (filtered.length / validatedLines.length) * 100 : 0}
          footerNote={`${ledgerStats.saleCount} Sale · ${ledgerStats.purCount} Purchase`}
        />
        <KpiCard
          title="Sales Net (Filtered)"
          value={formatINR(ledgerStats.saleNet, 0)}
          subtitle={`${ledgerStats.saleCount} customer billing line(s)`}
          icon={TrendingUp}
          theme="teal"
          footerNote="Excl. GST"
        />
        <KpiCard
          title="Purchase Net (Filtered)"
          value={formatINR(ledgerStats.purNet, 0)}
          subtitle={`${ledgerStats.purCount} vendor cost line(s)`}
          icon={ShoppingCart}
          theme="orange"
          footerNote="Excl. GST"
        />
        <KpiCard
          title="Validation Alerts"
          value={counts.unmatched + counts.warnings}
          subtitle={`${counts.unmatched} unmatched · ${counts.warnings} warning(s)`}
          icon={counts.unmatched + counts.warnings > 0 ? AlertTriangle : CheckCircle2}
          theme={counts.unmatched + counts.warnings > 0 ? 'red' : 'green'}
          onClick={() => {
            if (counts.unmatched > 0) setCheckFilter(checkFilter === 'Unmatched' ? 'All' : 'Unmatched');
            else if (counts.warnings > 0) setCheckFilter(checkFilter === 'Warnings' ? 'All' : 'Warnings');
            setPage(1);
          }}
          footerNote={counts.unmatched + counts.warnings > 0 ? 'Click to inspect exceptions' : 'All lines validated'}
        />
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 text-xs">
        <div className="sm:col-span-2 relative">
          <IconSearch className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="search"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search Job No, Bill No, Vendor/Customer, Charge Head..."
            className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
          />
        </div>
        <select value={typeFilter} onChange={(e) => { setTypeFilter(e.target.value); setPage(1); }} className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
          <option value="All">Type: All</option>
          <option value="Sale">Sale</option>
          <option value="Purchase">Purchase</option>
        </select>
        <select value={bookFilter} onChange={(e) => { setBookFilter(e.target.value); setPage(1); }} className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
          <option value="All">Book: All</option>
          <option value="KPS Worldwide">KPS Worldwide</option>
          <option value="KPS & Co">KPS &amp; Co</option>
        </select>
        <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }} className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
          <option value="All">Line Status: All</option>
          <option value="Invoiced">Invoiced</option>
          <option value="Pending invoice">Pending invoice</option>
          <option value="Booked">Booked</option>
          <option value="Bill awaited">Bill awaited</option>
        </select>
        <div className="flex items-center justify-end gap-2">
          <span className="font-mono text-slate-500">{sorted.length} lines</span>
          {hasFilter && (
            <button type="button" onClick={() => { setSearch(''); setTypeFilter('All'); setBookFilter('All'); setStatusFilter('All'); setCheckFilter('All'); setPage(1); }} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800">
              <IconClose className="w-3 h-3" /> Clear
            </button>
          )}
        </div>
      </div>

      {/* Ledger Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
        {paged.length === 0 ? (
          <EmptyState title="No Purchase/Sales lines match" description="Adjust filters to inspect billing and cost lines." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs min-w-[1250px]">
              <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <SortableTh label="#" sortKey="lineNo" sortConfig={sort} onSort={(k) => setSort((p) => ({ key: k, direction: p.key === k && p.direction === 'asc' ? 'desc' : 'asc' }))} />
                  <SortableTh label="Type" sortKey="type" sortConfig={sort} onSort={(k) => setSort((p) => ({ key: k, direction: p.key === k && p.direction === 'asc' ? 'desc' : 'asc' }))} />
                  <SortableTh label="Job No" sortKey="jobNo" sortConfig={sort} onSort={(k) => setSort((p) => ({ key: k, direction: p.key === k && p.direction === 'asc' ? 'desc' : 'asc' }))} />
                  <th className="px-3 py-2 font-semibold">Master / Segment</th>
                  <th className="px-3 py-2 font-semibold">Bill / Inv No &amp; Date</th>
                  <th className="px-3 py-2 font-semibold">Vendor / Customer &amp; Book</th>
                  <th className="px-3 py-2 font-semibold">Charge Head</th>
                  <SortableTh label="Net Amt" sortKey="netAmount" sortConfig={sort} onSort={(k) => setSort((p) => ({ key: k, direction: p.key === k && p.direction === 'asc' ? 'desc' : 'asc' }))} align="right" />
                  <th className="px-3 py-2 font-semibold text-right">GST % / Bill</th>
                  <th className="px-3 py-2 font-semibold text-right">GST Applied</th>
                  <SortableTh label="Total" sortKey="total" sortConfig={sort} onSort={(k) => setSort((p) => ({ key: k, direction: p.key === k && p.direction === 'asc' ? 'desc' : 'asc' }))} align="right" />
                  <th className="px-3 py-2 font-semibold">Status &amp; Validation Check</th>
                  {canEdit && <th className="px-3 py-2 font-semibold text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {paged.map((l) => (
                  <tr key={l.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-3 py-2 font-mono">{l.lineNo}</td>
                    <td className="px-3 py-2 font-semibold">
                      <span className={l.type === 'Sale' ? 'text-blue-700 dark:text-blue-400' : 'text-amber-700 dark:text-amber-400'}>
                        {l.type}
                      </span>
                    </td>
                    <td className="px-3 py-2 font-mono font-semibold">{l.jobNo}</td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      {l.matchedInMaster ? (
                        <span className="text-emerald-700 dark:text-emerald-400">{l.segment}</span>
                      ) : (
                        <span className="text-rose-600 font-semibold">Unmatched</span>
                      )}
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      <div className="font-mono">{l.billNo || '—'}</div>
                      <div className="text-[10px] text-slate-400 font-mono">{formatDate(l.billDate, dateFmt)}</div>
                    </td>
                    <td className="px-3 py-2 max-w-[180px]">
                      <div className="truncate font-medium" title={l.vendorCustomer}>{l.vendorCustomer}</div>
                      <div className="text-[10px] text-slate-500">{l.book}</div>
                    </td>
                    <td className="px-3 py-2 max-w-[140px] truncate" title={l.chargeHead}>{l.chargeHead}</td>
                    <td className="px-3 py-2 text-right font-mono">{formatINR(l.netAmount, 2)}</td>
                    <td className="px-3 py-2 text-right font-mono text-slate-500">
                      {l.gstActual !== null && l.gstActual !== undefined && l.gstActual !== ''
                        ? `Act: ${formatINR(l.gstActual, 2)}`
                        : l.gstPct !== null && l.gstPct !== undefined
                        ? `${(Number(l.gstPct) * 100).toFixed(0)}%`
                        : '18% std'}
                    </td>
                    <td className="px-3 py-2 text-right font-mono">{formatINR(l.gstApplied, 2)}</td>
                    <td className="px-3 py-2 text-right font-mono font-semibold">{formatINR(l.total, 2)}</td>
                    <td className="px-3 py-2">
                      <FfStatusBadge status={l.lineStatus} />
                      {l.validationCheck && (
                        <div className="text-[10px] text-amber-700 dark:text-amber-400 mt-0.5 font-medium">{l.validationCheck}</div>
                      )}
                    </td>
                    {canEdit && (
                      <td className="px-3 py-2 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setModal({
                                open: true,
                                isEdit: true,
                                id: l.id,
                                form: {
                                  ...EMPTY_PS,
                                  ...l,
                                  netAmount: l.netAmount ?? '',
                                  gstPct: l.gstPct ?? '',
                                  gstActual: l.gstActual ?? '',
                                },
                              })
                            }
                            className="p-1 text-slate-500 hover:text-blue-700"
                            title="Edit line"
                          >
                            <IconEdit className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              requestConfirm({
                                title: 'Delete Ledger Line',
                                message: `Remove ${l.type} line (${l.billNo || l.chargeHead}) from Job ${l.jobNo}?`,
                                confirmLabel: 'Delete Line',
                                danger: true,
                                onConfirm: () => deletePurchaseSaleLine(l.id),
                              })
                            }
                            className="p-1 text-slate-500 hover:text-rose-600"
                            title="Delete line"
                          >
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

      {/* Add / Edit Purchase & Sales Line Modal */}
      <Modal
        open={modal.open}
        onClose={() => setModal({ open: false, isEdit: false, id: null, form: EMPTY_PS })}
        title={modal.isEdit ? `Edit ${modal.form.type} Line (${modal.form.jobNo})` : 'Add Purchase / Sale Ledger Line'}
        subtitle="Automatically validates Master Data Job No and computes GST via exact workbook rules."
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-medium mb-1">Type *</label>
              <select value={modal.form.type} onChange={(e) => setModal((m) => ({ ...m, form: { ...m.form, type: e.target.value } }))} className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
                <option value="Sale">Sale</option>
                <option value="Purchase">Purchase</option>
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">Job No *</label>
              <input
                required
                list="ff-job-datalist"
                value={modal.form.jobNo}
                onChange={(e) => setModal((m) => ({ ...m, form: { ...m.form, jobNo: e.target.value } }))}
                placeholder="Type exact Master Data Job No"
                className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
              />
              <datalist id="ff-job-datalist">
                {ffJobs.map((j) => <option key={j.id} value={j.jobNo}>{j.customerName}</option>)}
              </datalist>
              {modal.form.jobNo && (
                <div className={`mt-1 text-[10px] font-medium ${matchedPreviewJob ? 'text-emerald-700' : 'text-rose-600'}`}>
                  {matchedPreviewJob ? `✓ Matched: ${matchedPreviewJob.segment}` : '⚠ Job No not found in Master Data (will flag Unmatched)'}
                </div>
              )}
            </div>
            <div>
              <label className="block font-medium mb-1">Book</label>
              <select value={modal.form.book} onChange={(e) => setModal((m) => ({ ...m, form: { ...m.form, book: e.target.value } }))} className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
                <option value="KPS Worldwide">KPS Worldwide</option>
                <option value="KPS & Co">KPS &amp; Co</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-medium mb-1">Bill / Invoice No</label>
              <input value={modal.form.billNo} onChange={(e) => setModal((m) => ({ ...m, form: { ...m.form, billNo: e.target.value } }))} placeholder="TBA if pending" className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono" />
            </div>
            <div>
              <label className="block font-medium mb-1">Bill Date</label>
              <input type="date" value={modal.form.billDate} onChange={(e) => setModal((m) => ({ ...m, form: { ...m.form, billDate: e.target.value } }))} className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono" />
            </div>
            <div>
              <label className="block font-medium mb-1">Charge Head</label>
              <input value={modal.form.chargeHead} onChange={(e) => setModal((m) => ({ ...m, form: { ...m.form, chargeHead: e.target.value } }))} className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block font-medium mb-1">Vendor / Customer *</label>
              <input required value={modal.form.vendorCustomer} onChange={(e) => setModal((m) => ({ ...m, form: { ...m.form, vendorCustomer: e.target.value } }))} className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
            </div>
            <div>
              <label className="block font-medium mb-1">Net Amount (₹, before GST) *</label>
              <input type="number" step="0.01" min="0" required value={modal.form.netAmount} onChange={(e) => setModal((m) => ({ ...m, form: { ...m.form, netAmount: e.target.value } }))} className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-medium mb-1">GST % (Decimal e.g. 0.18; blank=18%)</label>
              <input type="number" step="0.01" min="0" value={modal.form.gstPct} onChange={(e) => setModal((m) => ({ ...m, form: { ...m.form, gstPct: e.target.value } }))} className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono" />
            </div>
            <div>
              <label className="block font-medium mb-1">GST ₹ as per bill (Overrides %)</label>
              <input type="number" step="0.01" min="0" value={modal.form.gstActual} onChange={(e) => setModal((m) => ({ ...m, form: { ...m.form, gstActual: e.target.value } }))} className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono" />
            </div>
            <div>
              <label className="block font-medium mb-1">Old DSR Job No (Reference)</label>
              <input value={modal.form.oldDsrJobNo} onChange={(e) => setModal((m) => ({ ...m, form: { ...m.form, oldDsrJobNo: e.target.value } }))} className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono" />
            </div>
          </div>

          <div className="rounded border border-blue-200 dark:border-blue-800 bg-blue-50/60 dark:bg-blue-950/30 p-2.5 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-blue-800 dark:text-blue-200">{gstPreview.rule}</span>
            <span className="font-mono font-semibold text-blue-900 dark:text-blue-100">
              GST Applied: {formatINR(gstPreview.applied, 2)} · Line Total: {formatINR(gstPreview.total, 2)}
            </span>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button type="button" onClick={() => setModal({ open: false, isEdit: false, id: null, form: EMPTY_PS })} className="px-3.5 py-1.5 rounded border border-slate-300 dark:border-slate-700">
              Cancel
            </button>
            <button type="submit" className="px-4 py-1.5 rounded bg-blue-700 hover:bg-blue-800 text-white font-medium">
              {modal.isEdit ? 'Save Line' : 'Add Line'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
