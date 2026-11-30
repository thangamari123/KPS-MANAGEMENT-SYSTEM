import React, { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext.jsx';
import { PageHeader, PaginationBar, SortableTh, StatusLabel, EmptyState } from '../components/CommonUI.jsx';
import { IconDownload, IconPrint, IconSearch } from '../components/Icons.jsx';
import { computeExecutiveKraRows } from '../utils/calculations.js';
import { exportToCsv, formatDate, formatINR, formatNumber } from '../utils/formatters.js';

const REPORT_CATEGORIES = [
  { id: 'import-ops', label: 'Import Operational & TAT' },
  { id: 'export-ops', label: 'Export Operational & TAT' },
  { id: 'customer', label: 'Customer-wise Summary' },
  { id: 'billing-party', label: 'Billing Party Summary' },
  { id: 'status', label: 'Job Status Distribution' },
  { id: 'ff-pnl', label: 'FF Job P&L & Finance' },
  { id: 'employee', label: 'Executive KRA Performance' },
];

export default function ReportsPage() {
  const {
    data,
    computedImportJobs,
    computedExportJobs,
    allJobs,
    ffFinancials,
    setSelectedJobModal,
    notify,
  } = useApp();

  const [category, setCategory] = useState('import-ops');
  const [search, setSearch] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortConfig, setSortConfig] = useState({ key: 'jobDate', direction: 'desc' });
  const [page, setPage] = useState(1);

  const dateFmt = data.settings.reports.dateFormat;
  const pageSize = Number(data.settings.reports.rowsPerPage) || 15;
  const kraWeights = data.settings.kpiConfig.kraWeights || { tat: 0.6, amendment: 0.2, clean: 0.2 };

  const filterOpsByDateAndSearch = (list) => {
    const q = search.trim().toLowerCase();
    return list.filter((j) => {
      const refDate = j.jobDate || j.docRecDate || j.boeDate || '';
      if (dateFrom && (!refDate || refDate < dateFrom)) return false;
      if (dateTo && (!refDate || refDate > dateTo)) return false;
      if (!q) return true;
      return (
        (j.jobNo || '').toLowerCase().includes(q) ||
        (j.customerName || '').toLowerCase().includes(q) ||
        (j.billingParty || '').toLowerCase().includes(q) ||
        (j.userName || '').toLowerCase().includes(q) ||
        (j.boeNo || '').toLowerCase().includes(q) ||
        (j.sbNo || '').toLowerCase().includes(q)
      );
    });
  };

  const reportSpec = useMemo(() => {
    const q = search.trim().toLowerCase();

    if (category === 'import-ops') {
      const rows = filterOpsByDateAndSearch(computedImportJobs).map((j) => ({
        id: j.id,
        rawJob: j,
        jobNo: j.jobNo,
        jobDate: j.jobDate || j.docRecDate || '',
        customerName: j.customerName,
        billingParty: j.billingParty || '—',
        userName: j.userName || 'Unassigned',
        boeNo: j.boeNo || '—',
        importTatDays: j.importTatDays,
        importTatStatus: j.importTatStatus || 'Pending',
        financeTatDays: j.financeTatDays,
        financeTatStatus: j.financeTatStatus || 'Pending',
        overallTatStatus: j.overallTatStatus || 'Pending',
        jobStatus: j.jobStatus,
      }));
      return {
        title: 'Import Operational & TAT Report (Import_KPI_2.0)',
        subtitle: 'Import TAT = Docs to Accounts - BOE Date (6d target); Finance TAT = Service Invoice Date - Docs to Accounts (2d target).',
        columns: [
          { key: 'jobNo', label: 'Job No', isLink: true },
          { key: 'jobDate', label: 'Job Date', isDate: true },
          { key: 'customerName', label: 'Customer Name' },
          { key: 'billingParty', label: 'Billing Party' },
          { key: 'userName', label: 'Executive' },
          { key: 'importTatDays', label: 'Import TAT (d)', align: 'right' },
          { key: 'importTatStatus', label: 'Import TAT Status', isStatus: true },
          { key: 'financeTatDays', label: 'Finance TAT (d)', align: 'right' },
          { key: 'overallTatStatus', label: 'Overall TAT', isStatus: true },
          { key: 'jobStatus', label: 'Job Status', isStatus: true },
        ],
        rows,
      };
    }

    if (category === 'export-ops') {
      const rows = filterOpsByDateAndSearch(computedExportJobs).map((j) => ({
        id: j.id,
        rawJob: j,
        jobNo: j.jobNo,
        jobDate: j.jobDate || j.docRecDate || '',
        customerName: j.customerName,
        userName: j.userName || 'Unassigned',
        sbNo: j.sbNo || '—',
        exportTatDays: j.exportTatDays,
        exportTatStatus: j.exportTatStatus || 'Pending',
        financeTatDays: j.financeTatDays,
        financeTatStatus: j.financeTatStatus || 'Pending',
        overallTatStatus: j.overallTatStatus || 'Pending',
        invoiceAmount: j.invoiceAmount || 0,
        jobStatus: j.jobStatus,
      }));
      return {
        title: 'Export Operational & TAT Report (Export_KPI_2.0)',
        subtitle: 'Export TAT = Docs to Accounts - Doc Rec Date (5d target); Finance TAT = Doc Dispatch Date - Service Invoice Date (2d target).',
        columns: [
          { key: 'jobNo', label: 'Job No', isLink: true },
          { key: 'jobDate', label: 'Job Date', isDate: true },
          { key: 'customerName', label: 'Customer Name' },
          { key: 'userName', label: 'Executive' },
          { key: 'sbNo', label: 'SB No' },
          { key: 'exportTatDays', label: 'Export TAT (d)', align: 'right' },
          { key: 'exportTatStatus', label: 'Export TAT Status', isStatus: true },
          { key: 'financeTatDays', label: 'Finance TAT (d)', align: 'right' },
          { key: 'overallTatStatus', label: 'Overall TAT', isStatus: true },
          { key: 'invoiceAmount', label: 'Invoice Amt', align: 'right', isMoney: true },
          { key: 'jobStatus', label: 'Job Status', isStatus: true },
        ],
        rows,
      };
    }

    if (category === 'customer') {
      const map = new Map();
      const ensure = (name) => {
        const key = (name || 'Unknown Customer').trim();
        if (!map.has(key)) {
          map.set(key, {
            id: key,
            customerName: key,
            importCount: 0,
            exportCount: 0,
            ffCount: 0,
            completed: 0,
            delayed: 0,
            exportInvoiceAmt: 0,
          });
        }
        return map.get(key);
      };

      filterOpsByDateAndSearch(allJobs).forEach((j) => {
        const rec = ensure(j.customerName);
        if (j.jobType === 'Import') rec.importCount += 1;
        else rec.exportCount += 1;
        if (j.jobStatus === 'Completed') rec.completed += 1;
        if (j.jobStatus === 'Delayed') rec.delayed += 1;
        if (j.invoiceAmount) rec.exportInvoiceAmt += Number(j.invoiceAmount) || 0;
      });

      ffFinancials.pnlRows.forEach((f) => {
        if (dateFrom && (!f.jobDate || f.jobDate < dateFrom)) return;
        if (dateTo && (!f.jobDate || f.jobDate > dateTo)) return;
        if (q && !(f.customerName || '').toLowerCase().includes(q)) return;
        ensure(f.customerName).ffCount += 1;
      });

      const rows = Array.from(map.values())
        .filter((r) => !q || r.customerName.toLowerCase().includes(q))
        .map((r) => ({ ...r, totalJobs: r.importCount + r.exportCount + r.ffCount }));

      return {
        title: 'Customer-wise Volume & Operations Report',
        subtitle: 'Import, Export, and Freight Forwarding volumes kept itemized per customer.',
        columns: [
          { key: 'customerName', label: 'Customer Name' },
          { key: 'importCount', label: 'Imports', align: 'right' },
          { key: 'exportCount', label: 'Exports', align: 'right' },
          { key: 'ffCount', label: 'FF Jobs', align: 'right' },
          { key: 'totalJobs', label: 'Total Jobs', align: 'right' },
          { key: 'completed', label: 'CHA Completed', align: 'right' },
          { key: 'delayed', label: 'CHA Delayed', align: 'right' },
          { key: 'exportInvoiceAmt', label: 'Export Invoice Amt', align: 'right', isMoney: true },
        ],
        rows,
      };
    }

    if (category === 'billing-party') {
      const map = new Map();
      filterOpsByDateAndSearch(allJobs).forEach((j) => {
        const bp = (j.billingParty || j.customerName || 'Unknown').trim();
        if (!map.has(bp)) {
          map.set(bp, {
            id: bp,
            billingParty: bp,
            importCount: 0,
            exportCount: 0,
            billedCount: 0,
            pendingCount: 0,
            exportInvoiceAmt: 0,
          });
        }
        const rec = map.get(bp);
        if (j.jobType === 'Import') rec.importCount += 1;
        else rec.exportCount += 1;
        if (j.billingCompleted) rec.billedCount += 1;
        else rec.pendingCount += 1;
        if (j.invoiceAmount) rec.exportInvoiceAmt += Number(j.invoiceAmount) || 0;
      });
      return {
        title: 'Billing Party Summary Report',
        subtitle: 'Note: Import records include an explicit Billing Party column; Export Sheet1 has no separate Billing Party column so Export jobs map to Customer Name.',
        columns: [
          { key: 'billingParty', label: 'Billing Party' },
          { key: 'importCount', label: 'Imports', align: 'right' },
          { key: 'exportCount', label: 'Exports', align: 'right' },
          { key: 'billedCount', label: 'Billed Jobs', align: 'right' },
          { key: 'pendingCount', label: 'Pending Billing', align: 'right' },
          { key: 'exportInvoiceAmt', label: 'Export Invoice Amt', align: 'right', isMoney: true },
        ],
        rows: Array.from(map.values()).filter((r) => !q || r.billingParty.toLowerCase().includes(q)),
      };
    }

    if (category === 'status') {
      const filteredOps = filterOpsByDateAndSearch(allJobs);
      const statuses = Array.from(new Set(filteredOps.map((j) => j.jobStatus)));
      const rows = statuses.map((st) => {
        const sub = filteredOps.filter((j) => j.jobStatus === st);
        const share = filteredOps.length ? ((sub.length / filteredOps.length) * 100).toFixed(1) : '0.0';
        return {
          id: st,
          jobStatus: st,
          importCount: sub.filter((j) => j.jobType === 'Import').length,
          exportCount: sub.filter((j) => j.jobType === 'Export').length,
          totalJobs: sub.length,
          sharePct: `${share}%`,
          billedCount: sub.filter((j) => j.billingCompleted).length,
        };
      });
      return {
        title: 'Job Status Distribution Report',
        subtitle: 'Live operational breakdown derived from Import and Export milestone dates.',
        columns: [
          { key: 'jobStatus', label: 'Job Status', isStatus: true },
          { key: 'importCount', label: 'Import Jobs', align: 'right' },
          { key: 'exportCount', label: 'Export Jobs', align: 'right' },
          { key: 'totalJobs', label: 'Total Jobs', align: 'right' },
          { key: 'sharePct', label: 'Share %', align: 'right' },
          { key: 'billedCount', label: 'Billed Completed', align: 'right' },
        ],
        rows,
      };
    }

    if (category === 'ff-pnl') {
      const rows = ffFinancials.pnlRows
        .filter((f) => {
          if (dateFrom && (!f.jobDate || f.jobDate < dateFrom)) return false;
          if (dateTo && (!f.jobDate || f.jobDate > dateTo)) return false;
          if (!q) return true;
          return (
            f.jobNo.toLowerCase().includes(q) ||
            (f.customerName || '').toLowerCase().includes(q) ||
            (f.segment || '').toLowerCase().includes(q)
          );
        })
        .map((f) => ({
          id: f.id,
          jobNo: f.jobNo,
          segment: f.segment,
          jobDate: f.jobDate,
          customerName: f.customerName,
          saleNet: f.saleNet,
          saleGst: f.saleGst,
          purNet: f.purNet,
          grossProfit: f.grossProfit,
          pnlFlag: f.pnlFlag,
          billingStatus: f.billingStatus,
        }));
      return {
        title: 'Freight Forwarding Job P&L Report (KPS-FF-Master Sheet)',
        subtitle: 'Financial sales, purchases, GST, and gross margin report kept isolated from CHA operational KPIs.',
        columns: [
          { key: 'jobNo', label: 'FF Job No' },
          { key: 'segment', label: 'Segment' },
          { key: 'jobDate', label: 'Job Date', isDate: true },
          { key: 'customerName', label: 'Customer' },
          { key: 'saleNet', label: 'Sale Net', align: 'right', isMoney: true },
          { key: 'saleGst', label: 'Sale GST', align: 'right', isMoney: true },
          { key: 'purNet', label: 'Purchase Net', align: 'right', isMoney: true },
          { key: 'grossProfit', label: 'Gross Profit', align: 'right', isMoney: true },
          { key: 'pnlFlag', label: 'P&L Flag', isStatus: true },
          { key: 'billingStatus', label: 'Billing', isStatus: true },
        ],
        rows,
      };
    }

    // Executive KRA Performance (Import + Export separated)
    const impExecs = computeExecutiveKraRows(filterOpsByDateAndSearch(computedImportJobs), true, kraWeights).map((e) => ({
      ...e,
      id: `IMP-${e.executive}`,
      name: e.executive,
      dept: 'Import',
      avgTatDisp: e.avgTat !== null ? e.avgTat.toFixed(1) : '—',
      pctWithinDisp: e.pctWithinTat !== null ? `${(e.pctWithinTat * 100).toFixed(1)}%` : '—',
      kraDisp: e.kraScore !== null ? `${(e.kraScore * 100).toFixed(1)}%` : '—',
    }));
    const expExecs = computeExecutiveKraRows(filterOpsByDateAndSearch(computedExportJobs), false, kraWeights).map((e) => ({
      ...e,
      id: `EXP-${e.executive}`,
      name: e.executive,
      dept: 'Export',
      avgTatDisp: e.avgTat !== null ? e.avgTat.toFixed(1) : '—',
      pctWithinDisp: e.pctWithinTat !== null ? `${(e.pctWithinTat * 100).toFixed(1)}%` : '—',
      kraDisp: e.kraScore !== null ? `${(e.kraScore * 100).toFixed(1)}%` : '—',
    }));
    const rows = [...impExecs, ...expExecs].filter((r) => !q || r.name.toLowerCase().includes(q));

    return {
      title: 'Executive KPI/KRA Summary Report (Import & Export)',
      subtitle: 'Weighted KRA = (60% Within-TAT Rate) + (20% Amendment-Free) + (20% Clean Data). Calculated independently per department.',
      columns: [
        { key: 'dept', label: 'Department' },
        { key: 'name', label: 'Executive' },
        { key: 'jobs', label: 'Total Jobs', align: 'right' },
        { key: 'withinTat', label: 'Within TAT', align: 'right' },
        { key: 'delayed', label: 'Delayed', align: 'right' },
        { key: 'pendingHandover', label: 'Pending Docs', align: 'right' },
        { key: 'avgTatDisp', label: 'Avg TAT (d)', align: 'right' },
        { key: 'pctWithinDisp', label: '% Within TAT', align: 'right' },
        { key: 'kraDisp', label: 'KRA Score', align: 'right' },
        { key: 'rating', label: 'Rating', isStatus: true },
      ],
      rows,
    };
  }, [category, search, dateFrom, dateTo, computedImportJobs, computedExportJobs, allJobs, ffFinancials, kraWeights]);

  const sortedRows = useMemo(() => {
    const list = [...reportSpec.rows];
    const validKey = reportSpec.columns.some((c) => c.key === sortConfig.key)
      ? sortConfig.key
      : reportSpec.columns[0]?.key;
    const mul = sortConfig.direction === 'asc' ? 1 : -1;
    list.sort((a, b) => {
      const av = a[validKey] ?? '';
      const bv = b[validKey] ?? '';
      if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * mul;
      return String(av).localeCompare(String(bv)) * mul;
    });
    return list;
  }, [reportSpec, sortConfig]);

  const pagedRows = sortedRows.slice((page - 1) * pageSize, page * pageSize);

  const handleExportCsv = () => {
    exportToCsv(
      `KPS_Report_${category}`,
      reportSpec.columns.map((c) => c.label),
      sortedRows.map((row) =>
        reportSpec.columns.map((col) => {
          const val = row[col.key];
          if (col.isDate) return formatDate(val, dateFmt);
          if (val === null || val === undefined) return '';
          return val;
        })
      )
    );
    notify(`Exported ${sortedRows.length} rows (${reportSpec.title}) to CSV.`, 'success', 'Report Exported');
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Analytical Reports & Summaries"
        subtitle="Real-time operational, customer, billing party, Executive KRA, and Freight Forwarding P&L reports."
        actions={
          <div className="flex items-center gap-2 no-print">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50"
            >
              <IconPrint className="w-3.5 h-3.5" />
              <span>Print</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md bg-blue-700 hover:bg-blue-800 text-white"
            >
              <IconDownload className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          </div>
        }
      />

      {/* Category Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-slate-200 dark:border-slate-800 pb-2 no-print">
        {REPORT_CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => { setCategory(c.id); setPage(1); }}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
              category === c.id
                ? 'bg-[#0B1B3B] text-white dark:bg-blue-700'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 grid grid-cols-1 md:grid-cols-12 gap-3 no-print">
        <div className="md:col-span-5 relative">
          <IconSearch className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Filter report rows by Job No, Customer, Executive..."
            className="w-full pl-9 pr-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
        </div>
        <div className="md:col-span-3 flex items-center gap-1.5">
          <span className="text-[11px] text-slate-500 whitespace-nowrap">From</span>
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => { setDateFrom(e.target.value); setPage(1); }}
            className="w-full px-2 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
          />
        </div>
        <div className="md:col-span-3 flex items-center gap-1.5">
          <span className="text-[11px] text-slate-500 whitespace-nowrap">To</span>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => { setDateTo(e.target.value); setPage(1); }}
            className="w-full px-2 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
          />
        </div>
        <div className="md:col-span-1 flex items-center justify-end text-xs text-slate-500 font-mono">
          {formatNumber(sortedRows.length)}
        </div>
      </div>

      {/* Report Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{reportSpec.title}</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{reportSpec.subtitle}</p>
        </div>

        {pagedRows.length === 0 ? (
          <EmptyState title="No matching records" description="Adjust your search or date range filter." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[960px] text-xs">
              <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300">
                <tr>
                  {reportSpec.columns.map((col) => (
                    <SortableTh
                      key={col.key}
                      label={col.label}
                      sortKey={col.key}
                      sortConfig={sortConfig}
                      align={col.align}
                      onSort={(k) =>
                        setSortConfig((prev) =>
                          prev.key === k
                            ? { key: k, direction: prev.direction === 'asc' ? 'desc' : 'asc' }
                            : { key: k, direction: 'asc' }
                        )
                      }
                    />
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {pagedRows.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    {reportSpec.columns.map((col) => {
                      const val = row[col.key];
                      if (col.isLink && row.rawJob) {
                        return (
                          <td key={col.key} className="px-3.5 py-2.5 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setSelectedJobModal(row.rawJob)}
                              className="font-mono font-semibold text-blue-700 dark:text-blue-400 hover:underline"
                            >
                              {val || '(Blank)'}
                            </button>
                          </td>
                        );
                      }
                      if (col.isStatus) {
                        return (
                          <td key={col.key} className="px-3.5 py-2.5 whitespace-nowrap">
                            <StatusLabel status={val} />
                          </td>
                        );
                      }
                      if (col.isDate) {
                        return (
                          <td key={col.key} className="px-3.5 py-2.5 font-mono tabular-nums whitespace-nowrap">
                            {formatDate(val, dateFmt)}
                          </td>
                        );
                      }
                      if (col.isMoney) {
                        return (
                          <td key={col.key} className="px-3.5 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                            {formatINR(val, 2)}
                          </td>
                        );
                      }
                      return (
                        <td
                          key={col.key}
                          className={`px-3.5 py-2.5 ${col.align === 'right' ? 'text-right font-mono tabular-nums' : 'max-w-[210px] truncate'}`}
                          title={typeof val === 'string' ? val : undefined}
                        >
                          {val === null || val === undefined || val === '' ? '—' : String(val)}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <PaginationBar currentPage={page} totalItems={sortedRows.length} pageSize={pageSize} onPageChange={setPage} />
      </div>
    </div>
  );
}
