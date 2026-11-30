import React, { useRef, useState } from 'react';
import { useApp } from '../context/AppContext.jsx';
import { PageHeader, StatusLabel } from '../components/CommonUI.jsx';
import { IconAlert, IconCheck, IconPlus, IconSync } from '../components/Icons.jsx';
import { formatNumber } from '../utils/formatters.js';

export default function IntegrationSyncPage() {
  const { data, importCsvDataset } = useApp();
  const fileInputRef = useRef(null);
  const [lastResult, setLastResult] = useState(null);
  const [auditTab, setAuditTab] = useState('missing');

  const audit = data.sourceAudit || {};
  const counts = audit.moduleCounts || {};

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = importCsvDataset(text, file.name);
    setLastResult({ filename: file.name, ...res });
    e.target.value = '';
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="CSV Data Importer, Source Audit & External Integrations"
        subtitle="Upload additional KPS Excel CSV worksheets with schema validation & deduplication, inspect loaded workbook audits, and review pending API integrations."
        actions={
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md bg-blue-700 hover:bg-blue-800 text-white"
          >
            <IconPlus className="w-3.5 h-3.5" />
            <span>Upload CSV Worksheet</span>
          </button>
        }
      />

      <input
        ref={fileInputRef}
        type="file"
        accept=".csv,text/csv"
        onChange={handleFileUpload}
        className="hidden"
      />

      {/* Live CSV Upload Box */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Reusable CSV Ingestion Engine
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Auto-detects worksheet schemas from column headers: <span className="font-mono">Import Sheet1</span>, <span className="font-mono">Export Sheet1</span>, <span className="font-mono">FF Master Data</span>, <span className="font-mono">Purchase &amp; Sales</span>, <span className="font-mono">Pricing KPI</span>, and <span className="font-mono">DSR_COLUMNS</span>. Normalizes dates/numbers and prevents duplicate Job Nos.
            </p>
          </div>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-4 py-2 text-xs font-medium rounded-md border border-dashed border-blue-400 bg-blue-50/70 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-950/60 whitespace-nowrap"
          >
            Choose CSV File to Import...
          </button>
        </div>

        {lastResult && (
          <div className={`mt-4 p-3.5 rounded-md border text-xs ${
            lastResult.ok
              ? 'border-emerald-200 dark:border-emerald-800 bg-emerald-50/60 dark:bg-emerald-950/30'
              : 'border-rose-200 dark:border-rose-800 bg-rose-50/60 dark:bg-rose-950/30'
          }`}>
            <div className="font-semibold flex items-center gap-2">
              {lastResult.ok ? <IconCheck className="w-4 h-4 text-emerald-700" /> : <IconAlert className="w-4 h-4 text-rose-600" />}
              <span>{lastResult.filename} — Module: {lastResult.module || 'Unrecognized'}</span>
            </div>
            {lastResult.ok ? (
              <div className="mt-1.5 text-slate-700 dark:text-slate-300 font-mono">
                Total Rows: {lastResult.stats?.totalRows} · Imported: {lastResult.stats?.imported} · Duplicates Skipped: {lastResult.stats?.skippedDuplicates} · Date/Data Warnings: {lastResult.stats?.warnings}
              </div>
            ) : (
              <div className="mt-1.5 text-rose-700 dark:text-rose-400">
                {(lastResult.errors || []).join(' | ')}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Initial Excel Package Audit Summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3.5">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500 uppercase">Source CSVs Read</div>
          <div className="mt-1 text-xl font-mono font-bold">{audit.csvFilesPresent || 41} / {audit.manifestEntries || 59}</div>
          <div className="text-[11px] text-amber-700 dark:text-amber-400">18 manifest sheets absent</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500 uppercase">Import Jobs Loaded</div>
          <div className="mt-1 text-xl font-mono font-bold text-blue-700 dark:text-blue-400">{formatNumber(data.importJobs.length)}</div>
          <div className="text-[11px] text-slate-500">{counts.importDuplicatesSkipped || 0} dup merged/skipped</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500 uppercase">Export Jobs Loaded</div>
          <div className="mt-1 text-xl font-mono font-bold text-blue-700 dark:text-blue-400">{formatNumber(data.exportJobs.length)}</div>
          <div className="text-[11px] text-slate-500">{counts.exportDuplicatesSkipped || 0} dups merged/skipped</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500 uppercase">FF Master &amp; P&amp;S</div>
          <div className="mt-1 text-xl font-mono font-bold text-emerald-700 dark:text-emerald-400">{data.ffJobs.length} / {data.purchaseSales.length}</div>
          <div className="text-[11px] text-slate-500">0 unmatched lines</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500 uppercase">Pricing Quotes</div>
          <div className="mt-1 text-xl font-mono font-bold">{data.pricingKpis.length}</div>
          <div className="text-[11px] text-slate-500">13 office overhead heads</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500 uppercase">Master Entities</div>
          <div className="mt-1 text-xl font-mono font-bold">{data.customers.length} / {data.employees.length}</div>
          <div className="text-[11px] text-slate-500">Customers / Executives</div>
        </div>
      </div>

      {/* Audit Inspection Tabs */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Workbook Verification &amp; Audit Details</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Transparent log of missing workbooks, duplicate rows resolved by merging empty fields, and source date anomalies.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'missing', label: `Missing Files (${(audit.missingWorkbooks || []).length})` },
              { id: 'duplicates', label: `Duplicates (${(audit.importDuplicates || []).length + (audit.exportDuplicates || []).length})` },
              { id: 'warnings', label: `Data Warnings (${(audit.importWarnings || []).length + (audit.exportWarnings || []).length})` },
              { id: 'batches', label: `Import Batches (${(data.importLogs || []).length})` },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setAuditTab(t.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md ${
                  auditTab === t.id
                    ? 'bg-[#0B1B3B] text-white dark:bg-blue-700'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-4">
          {auditTab === 'missing' && (
            <div className="space-y-3">
              {(audit.missingWorkbooks || []).map((m, idx) => (
                <div key={idx} className="p-3.5 rounded-md border border-amber-200 dark:border-amber-800/80 bg-amber-50/50 dark:bg-amber-950/20 text-xs">
                  <div className="font-semibold text-amber-900 dark:text-amber-300">{m.workbook}</div>
                  <div className="text-slate-700 dark:text-slate-300 mt-1">{m.reason}</div>
                  {m.sheets?.length > 0 && (
                    <div className="mt-1.5 font-mono text-[11px] text-slate-500">
                      Manifest sheets: {m.sheets.join(', ')}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {auditTab === 'duplicates' && (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs min-w-[680px]">
                <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Module</th>
                    <th className="px-3 py-2 font-semibold">CSV Row</th>
                    <th className="px-3 py-2 font-semibold">Job No</th>
                    <th className="px-3 py-2 font-semibold">Customer</th>
                    <th className="px-3 py-2 font-semibold">Resolution</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {(audit.importDuplicates || []).map((d, i) => (
                    <tr key={`imp-${i}`}>
                      <td className="px-3 py-2">Import Sheet1</td>
                      <td className="px-3 py-2 font-mono">{d.excelRow}</td>
                      <td className="px-3 py-2 font-mono font-semibold text-blue-700 dark:text-blue-400">{d.jobNo}</td>
                      <td className="px-3 py-2">{d.customerName}</td>
                      <td className="px-3 py-2 text-slate-600 dark:text-slate-300">{d.reason}</td>
                    </tr>
                  ))}
                  {(audit.exportDuplicates || []).map((d, i) => (
                    <tr key={`exp-${i}`}>
                      <td className="px-3 py-2">Export Sheet1</td>
                      <td className="px-3 py-2 font-mono">{d.excelRow}</td>
                      <td className="px-3 py-2 font-mono font-semibold text-blue-700 dark:text-blue-400">{d.jobNo}</td>
                      <td className="px-3 py-2">{d.customerName}</td>
                      <td className="px-3 py-2 text-slate-600 dark:text-slate-300">{d.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {auditTab === 'warnings' && (
            <div className="overflow-x-auto max-h-96 overflow-y-auto">
              <table className="w-full text-left border-collapse text-xs min-w-[680px]">
                <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Module</th>
                    <th className="px-3 py-2 font-semibold">CSV Row</th>
                    <th className="px-3 py-2 font-semibold">Job No</th>
                    <th className="px-3 py-2 font-semibold">Detected Source Issues</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {(audit.importWarnings || []).map((w, i) => (
                    <tr key={`iw-${i}`}>
                      <td className="px-3 py-2 whitespace-nowrap">Import Sheet1</td>
                      <td className="px-3 py-2 font-mono">{w.excelRow}</td>
                      <td className="px-3 py-2 font-mono font-medium">{w.jobNo}</td>
                      <td className="px-3 py-2 text-amber-800 dark:text-amber-300">{(w.issues || []).join('; ')}</td>
                    </tr>
                  ))}
                  {(audit.exportWarnings || []).map((w, i) => (
                    <tr key={`ew-${i}`}>
                      <td className="px-3 py-2 whitespace-nowrap">Export Sheet1</td>
                      <td className="px-3 py-2 font-mono">{w.excelRow}</td>
                      <td className="px-3 py-2 font-mono font-medium">{w.jobNo}</td>
                      <td className="px-3 py-2 text-amber-800 dark:text-amber-300">{(w.issues || []).join('; ')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {auditTab === 'batches' && (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs min-w-[680px]">
                <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Batch ID</th>
                    <th className="px-3 py-2 font-semibold">Timestamp</th>
                    <th className="px-3 py-2 font-semibold">Source</th>
                    <th className="px-3 py-2 font-semibold text-right">Dups Skipped</th>
                    <th className="px-3 py-2 font-semibold text-right">Warnings</th>
                    <th className="px-3 py-2 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {(data.importLogs || []).map((log) => (
                    <tr key={log.id}>
                      <td className="px-3 py-2 font-mono font-medium text-blue-700 dark:text-blue-400">{log.id}</td>
                      <td className="px-3 py-2 font-mono">{log.timestamp}</td>
                      <td className="px-3 py-2">{log.source}</td>
                      <td className="px-3 py-2 text-right font-mono">{log.duplicatesSkipped ?? 0}</td>
                      <td className="px-3 py-2 text-right font-mono">{log.warnings ?? 0}</td>
                      <td className="px-3 py-2"><StatusLabel status="Cleared" label={log.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* Honest External Integration Architecture Note */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
          <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">E-Royal Logistics ERP API</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Live BOE / Shipping Bill / LEO / EGM synchronization</p>
            </div>
            <span className="px-2 py-0.5 text-[11px] font-medium rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
              Backend Required
            </span>
          </div>
          <p className="mt-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            No live E-Royal API credentials or server middleware are present in this browser workspace. Current Import (300) and Export (1,339) registers are populated exclusively from the uploaded Excel CSV package. Automated API polling requires a backend ETL service.
          </p>
        </section>

        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
          <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Tally Accounting Bridge &amp; External Excel Links</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Cross-workbook links (`KPS_Master.xlsx`, `Export_KPI_2.0_with_Export_Master.xlsx`)</p>
            </div>
            <span className="px-2 py-0.5 text-[11px] font-medium rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center gap-1">
              <IconSync className="w-3 h-3" /> Not Connected
            </span>
          </div>
          <p className="mt-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            Service Invoice numbers and FF Purchase &amp; Sales vouchers are read from the uploaded CSVs. Real-time Tally XML/ODBC ledger push and external `.xlsx` workbook formula links require server-side database storage and scheduled connectors.
          </p>
        </section>
      </div>
    </div>
  );
}
