import React, { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext.jsx';
import { PageHeader, PaginationBar, StatusLabel, Modal, EmptyState } from '../components/CommonUI.jsx';
import { IconDownload, IconEdit, IconEye, IconPlus, IconSearch } from '../components/Icons.jsx';
import { exportToCsv, formatNumber } from '../utils/formatters.js';

const TABS = [
  { id: 'customers', label: 'Customers' },
  { id: 'billingParties', label: 'Billing Parties' },
  { id: 'employees', label: 'Employees' },
  { id: 'departments', label: 'Departments & Workbooks' },
];

export default function MastersPage() {
  const { data, upsertMaster, toggleMasterActive } = useApp();
  const [tab, setTab] = useState('customers');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [page, setPage] = useState(1);
  const [viewItem, setViewItem] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [isEdit, setIsEdit] = useState(false);
  const [form, setForm] = useState({});

  const pageSize = Number(data.settings.reports.rowsPerPage) || 15;
  const rawList = data[tab] || [];

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rawList.filter((item) => {
      if (statusFilter === 'Active' && !item.active) return false;
      if (statusFilter === 'Inactive' && item.active) return false;
      if (!q) return true;
      return Object.values(item).some((v) => String(v ?? '').toLowerCase().includes(q));
    });
  }, [rawList, search, statusFilter]);

  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const openAdd = () => {
    setIsEdit(false);
    if (tab === 'customers') {
      setForm({ name: '', segment: 'Both', importJobs: 0, exportJobs: 0, ffJobs: 0, active: true });
    } else if (tab === 'billingParties') {
      setForm({ name: '', linkedCustomer: '', segment: 'Import', jobCount: 0, active: true });
    } else if (tab === 'employees') {
      setForm({ name: '', department: 'Both', importJobs: 0, exportJobs: 0, active: true });
    } else {
      setForm({ name: '', sourceWorkbook: 'Manual Entry', active: true });
    }
    setFormOpen(true);
  };

  const openEdit = (item) => {
    setIsEdit(true);
    setForm({ ...item });
    setFormOpen(true);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    upsertMaster(tab, form, isEdit);
    setFormOpen(false);
  };

  const handleExport = () => {
    if (tab === 'customers') {
      exportToCsv(
        'KPS_Customers_Master',
        ['ID', 'Customer Name', 'Segment', 'Import Jobs', 'Export Jobs', 'FF Jobs', 'Status'],
        filtered.map((c) => [c.id, c.name, c.segment, c.importJobs ?? 0, c.exportJobs ?? 0, c.ffJobs ?? 0, c.active ? 'Active' : 'Inactive'])
      );
    } else if (tab === 'billingParties') {
      exportToCsv(
        'KPS_Billing_Parties_Master',
        ['ID', 'Billing Party', 'Linked Customer', 'Segment', 'Job Count', 'Status'],
        filtered.map((b) => [b.id, b.name, b.linkedCustomer, b.segment, b.jobCount ?? 0, b.active ? 'Active' : 'Inactive'])
      );
    } else if (tab === 'employees') {
      exportToCsv(
        'KPS_Employees_Master',
        ['ID', 'Executive Name', 'Department', 'Import Jobs', 'Export Jobs', 'Status'],
        filtered.map((e) => [e.id, e.name, e.department, e.importJobs ?? 0, e.exportJobs ?? 0, e.active ? 'Active' : 'Inactive'])
      );
    } else {
      exportToCsv(
        'KPS_Departments_Master',
        ['ID', 'Department Name', 'Source Workbook', 'Status'],
        filtered.map((d) => [d.id, d.name, d.sourceWorkbook, d.active ? 'Active' : 'Inactive'])
      );
    }
  };

  const tabLabel = TABS.find((t) => t.id === tab)?.label || 'Records';

  return (
    <div className="space-y-5">
      <PageHeader
        title="Master Data Management"
        subtitle="Customers (208), Billing Parties (207), Executives (8), and Departments derived directly from uploaded KPS Excel registers."
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200"
            >
              <IconDownload className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={openAdd}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md bg-blue-700 hover:bg-blue-800 text-white"
            >
              <IconPlus className="w-3.5 h-3.5" />
              <span>Add Record</span>
            </button>
          </div>
        }
      />

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-slate-200 dark:border-slate-800 pb-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => { setTab(t.id); setPage(1); }}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
              tab === t.id
                ? 'bg-[#0B1B3B] text-white dark:bg-blue-700'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {t.label} ({(data[t.id] || []).length})
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="md:col-span-7 relative">
          <IconSearch className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder={`Search ${tabLabel.toLowerCase()} by ID, name, segment...`}
            className="w-full pl-9 pr-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
        </div>
        <div className="md:col-span-3">
          <select
            value={statusFilter}
            onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
            className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
          >
            <option value="All">Status: All</option>
            <option value="Active">Active Only</option>
            <option value="Inactive">Inactive Only</option>
          </select>
        </div>
        <div className="md:col-span-2 flex items-center justify-end text-xs text-slate-500 font-mono">
          {formatNumber(filtered.length)} rows
        </div>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        {paged.length === 0 ? (
          <EmptyState
            title={`No ${tabLabel.toLowerCase()} found`}
            description="Adjust search filters or add a new master record."
            actionLabel="Add Record"
            onAction={openAdd}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[780px] text-xs">
              <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300">
                {tab === 'customers' && (
                  <tr>
                    <th className="px-3.5 py-2.5 font-semibold">ID</th>
                    <th className="px-3.5 py-2.5 font-semibold">Customer Name</th>
                    <th className="px-3.5 py-2.5 font-semibold">Segment</th>
                    <th className="px-3.5 py-2.5 font-semibold text-right">Import Jobs</th>
                    <th className="px-3.5 py-2.5 font-semibold text-right">Export Jobs</th>
                    <th className="px-3.5 py-2.5 font-semibold text-right">FF Jobs</th>
                    <th className="px-3.5 py-2.5 font-semibold">Status</th>
                    <th className="px-3.5 py-2.5 font-semibold text-right">Actions</th>
                  </tr>
                )}
                {tab === 'billingParties' && (
                  <tr>
                    <th className="px-3.5 py-2.5 font-semibold">ID</th>
                    <th className="px-3.5 py-2.5 font-semibold">Billing Party Name</th>
                    <th className="px-3.5 py-2.5 font-semibold">Linked Customer</th>
                    <th className="px-3.5 py-2.5 font-semibold">Segment</th>
                    <th className="px-3.5 py-2.5 font-semibold text-right">Jobs</th>
                    <th className="px-3.5 py-2.5 font-semibold">Status</th>
                    <th className="px-3.5 py-2.5 font-semibold text-right">Actions</th>
                  </tr>
                )}
                {tab === 'employees' && (
                  <tr>
                    <th className="px-3.5 py-2.5 font-semibold">Emp ID</th>
                    <th className="px-3.5 py-2.5 font-semibold">Executive Name</th>
                    <th className="px-3.5 py-2.5 font-semibold">Department Scope</th>
                    <th className="px-3.5 py-2.5 font-semibold text-right">Import Jobs</th>
                    <th className="px-3.5 py-2.5 font-semibold text-right">Export Jobs</th>
                    <th className="px-3.5 py-2.5 font-semibold">Status</th>
                    <th className="px-3.5 py-2.5 font-semibold text-right">Actions</th>
                  </tr>
                )}
                {tab === 'departments' && (
                  <tr>
                    <th className="px-3.5 py-2.5 font-semibold">Dept ID</th>
                    <th className="px-3.5 py-2.5 font-semibold">Department Name</th>
                    <th className="px-3.5 py-2.5 font-semibold">Source Workbook Reference</th>
                    <th className="px-3.5 py-2.5 font-semibold">Status</th>
                    <th className="px-3.5 py-2.5 font-semibold text-right">Actions</th>
                  </tr>
                )}
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {paged.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    {tab === 'customers' && (
                      <>
                        <td className="px-3.5 py-2.5 font-mono text-blue-700 dark:text-blue-400 whitespace-nowrap">{item.id}</td>
                        <td className="px-3.5 py-2.5 font-medium text-slate-900 dark:text-slate-100">{item.name}</td>
                        <td className="px-3.5 py-2.5">{item.segment}</td>
                        <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">{item.importJobs ?? 0}</td>
                        <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">{item.exportJobs ?? 0}</td>
                        <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">{item.ffJobs ?? 0}</td>
                      </>
                    )}
                    {tab === 'billingParties' && (
                      <>
                        <td className="px-3.5 py-2.5 font-mono text-blue-700 dark:text-blue-400 whitespace-nowrap">{item.id}</td>
                        <td className="px-3.5 py-2.5 font-medium text-slate-900 dark:text-slate-100">{item.name}</td>
                        <td className="px-3.5 py-2.5 text-slate-600 dark:text-slate-300">{item.linkedCustomer || '—'}</td>
                        <td className="px-3.5 py-2.5">{item.segment || '—'}</td>
                        <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">{item.jobCount ?? 0}</td>
                      </>
                    )}
                    {tab === 'employees' && (
                      <>
                        <td className="px-3.5 py-2.5 font-mono text-blue-700 dark:text-blue-400 whitespace-nowrap">{item.id}</td>
                        <td className="px-3.5 py-2.5 font-medium text-slate-900 dark:text-slate-100">{item.name}</td>
                        <td className="px-3.5 py-2.5">{item.department}</td>
                        <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">{item.importJobs ?? 0}</td>
                        <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">{item.exportJobs ?? 0}</td>
                      </>
                    )}
                    {tab === 'departments' && (
                      <>
                        <td className="px-3.5 py-2.5 font-mono text-blue-700 dark:text-blue-400 whitespace-nowrap">{item.id}</td>
                        <td className="px-3.5 py-2.5 font-medium text-slate-900 dark:text-slate-100">{item.name}</td>
                        <td className="px-3.5 py-2.5 font-mono text-slate-600 dark:text-slate-300">{item.sourceWorkbook}</td>
                      </>
                    )}
                    <td className="px-3.5 py-2.5 whitespace-nowrap">
                      <StatusLabel status={item.active ? 'Active' : 'Inactive'} />
                    </td>
                    <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2.5">
                        <button type="button" onClick={() => setViewItem(item)} className="text-slate-500 hover:text-blue-700" title="View">
                          <IconEye className="w-3.5 h-3.5" />
                        </button>
                        <button type="button" onClick={() => openEdit(item)} className="text-slate-500 hover:text-blue-700" title="Edit">
                          <IconEdit className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleMasterActive(tab, item.id)}
                          className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-blue-700"
                        >
                          {item.active ? 'Deactivate' : 'Activate'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <PaginationBar currentPage={page} totalItems={filtered.length} pageSize={pageSize} onPageChange={setPage} />
      </div>

      {/* View Modal */}
      <Modal
        open={Boolean(viewItem)}
        onClose={() => setViewItem(null)}
        title={viewItem ? `${viewItem.name} (${viewItem.id})` : ''}
        subtitle={`${tabLabel} Master Record`}
        maxWidth="max-w-md"
        footer={
          <button type="button" onClick={() => setViewItem(null)} className="px-4 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700">
            Close
          </button>
        }
      >
        {viewItem && (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {Object.entries(viewItem).map(([k, v]) => (
              <div key={k} className="py-2 flex items-center justify-between gap-4">
                <span className="text-slate-500 capitalize">{k.replace(/([A-Z])/g, ' $1')}</span>
                <span className="font-medium text-right">{k === 'active' ? (v ? 'Active' : 'Inactive') : String(v ?? '—')}</span>
              </div>
            ))}
          </div>
        )}
      </Modal>

      {/* Add/Edit Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={`${isEdit ? 'Edit' : 'Add'} ${tabLabel.slice(0, -1)}`}
        subtitle="Updates master dropdowns immediately and persists in localStorage."
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div>
            <label className="block font-medium mb-1">Name *</label>
            <input
              required
              value={form.name || ''}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </div>

          {(tab === 'customers' || tab === 'billingParties') && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-medium mb-1">Segment</label>
                <select
                  value={form.segment || 'Both'}
                  onChange={(e) => setForm({ ...form, segment: e.target.value })}
                  className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  <option value="Both">Both (Import &amp; Export)</option>
                  <option value="Import">Import</option>
                  <option value="Export">Export</option>
                  <option value="Freight Forwarding">Freight Forwarding</option>
                </select>
              </div>
              {tab === 'billingParties' && (
                <div>
                  <label className="block font-medium mb-1">Linked Customer</label>
                  <input
                    value={form.linkedCustomer || ''}
                    onChange={(e) => setForm({ ...form, linkedCustomer: e.target.value })}
                    className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
              )}
            </div>
          )}

          {tab === 'employees' && (
            <div>
              <label className="block font-medium mb-1">Department Scope</label>
              <select
                value={form.department || 'Both'}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
                className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="Import">Import</option>
                <option value="Export">Export</option>
                <option value="Import / Export">Import / Export</option>
                <option value="Freight Forwarding">Freight Forwarding</option>
              </select>
            </div>
          )}

          {tab === 'departments' && (
            <div>
              <label className="block font-medium mb-1">Source Workbook Reference</label>
              <input
                value={form.sourceWorkbook || ''}
                onChange={(e) => setForm({ ...form, sourceWorkbook: e.target.value })}
                className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
          )}

          <div className="flex items-center justify-between pt-3 border-t border-slate-200 dark:border-slate-800">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(form.active)}
                onChange={(e) => setForm({ ...form, active: e.target.checked })}
              />
              <span>Active Record</span>
            </label>
            <div className="flex gap-2">
              <button type="button" onClick={() => setFormOpen(false)} className="px-4 py-1.5 rounded border border-slate-300 dark:border-slate-700">
                Cancel
              </button>
              <button type="submit" className="px-4 py-1.5 rounded bg-blue-700 hover:bg-blue-800 text-white font-medium">
                {isEdit ? 'Save Changes' : 'Create Record'}
              </button>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}
