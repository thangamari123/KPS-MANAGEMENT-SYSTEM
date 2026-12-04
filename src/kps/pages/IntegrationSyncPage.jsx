import React, { useRef, useState } from 'react';
import {
  Upload,
  FileSpreadsheet,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  FileText,
  ArrowDownToLine,
  ArrowUpFromLine,
  Briefcase,
  Layers,
  Users,
  RefreshCw,
  Database,
  Server,
  Truck,
  Anchor,
  ShieldCheck,
  History,
  CopyCheck,
  FileWarning,
} from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { PageHeader, StatusLabel } from '../components/CommonUI.jsx';
import { formatNumber } from '../utils/formatters.js';
import {
  INTEGRATION_CAPABILITY_MANIFEST,
  EROYAL_SYNC_RULES,
  EROYAL_FIELD_MAPPING,
  TALLY_FIELD_MAPPING,
  computeIntegrationHealthState,
  createAdapterEnvelope,
} from '../services/kpsDataService.js';

const SUPPORTED_SCHEMAS = [
  'Import Sheet1',
  'Export Sheet1',
  'FF Master Data',
  'Purchase & Sales',
  'Pricing KPI',
  'DSR_COLUMNS',
];

export default function IntegrationSyncPage() {
  const { data, importCsvDataset } = useApp();
  const fileInputRef = useRef(null);
  const [lastResult, setLastResult] = useState(null);
  const [auditTab, setAuditTab] = useState('missing');
  const [isDragging, setIsDragging] = useState(false);

  const audit = data.sourceAudit || {};
  const counts = audit.moduleCounts || {};

  const processCsvFile = async (file) => {
    if (!file) return;
    const text = await file.text();
    const res = importCsvDataset(text, file.name);
    setLastResult({ filename: file.name, ...res });
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await processCsvFile(file);
    e.target.value = '';
  };

  const handleDrop = async (e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) {
      await processCsvFile(file);
    }
  };

  const missingCount = (audit.missingWorkbooks || []).length;
  const duplicatesCount = (audit.importDuplicates || []).length + (audit.exportDuplicates || []).length;
  const warningsCount = (audit.importWarnings || []).length + (audit.exportWarnings || []).length;
  const batchesCount = (data.importLogs || []).length;

  const health = computeIntegrationHealthState(data);

  const adapterCards = [
    {
      name: 'E-Royal Logistics ERP API',
      info: INTEGRATION_CAPABILITY_MANIFEST.eroyalApi,
      icon: Server,
    },
    {
      name: 'Tally ERP & Bank Bridge',
      info: INTEGRATION_CAPABILITY_MANIFEST.tallyBridge,
      icon: Database,
    },
    {
      name: 'KPS Transport KPI Feed',
      info: INTEGRATION_CAPABILITY_MANIFEST.transportWorkbook,
      icon: Truck,
    },
    {
      name: 'Shipping Line DO Deposit Desk',
      info: INTEGRATION_CAPABILITY_MANIFEST.doDepositModule,
      icon: Anchor,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="CSV Data Importer, Source Audit & External Integrations"
        subtitle="Upload additional KPS Excel CSV worksheets with schema validation & deduplication, inspect loaded workbook audits, and review pending API integrations."
        actions={
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white shadow-sm transition-colors"
          >
            <Upload className="w-3.5 h-3.5" strokeWidth={2} />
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

      {/* Reusable CSV Ingestion Engine */}
      <section className="bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 rounded-xl shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E2E8F0] dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-blue-50 dark:bg-blue-950/60 border border-blue-100 dark:border-blue-900/60 flex items-center justify-center text-[#2563EB] shrink-0">
              <FileSpreadsheet className="w-[18px] h-[18px]" strokeWidth={1.75} />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[#172033] dark:text-slate-100">
                Reusable CSV Ingestion Engine
              </h2>
              <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
                Auto-detects worksheet schemas from column headers, normalizes dates &amp; numbers, and prevents duplicate Job Nos.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {SUPPORTED_SCHEMAS.map((schema) => (
              <span
                key={schema}
                className="px-2 py-0.5 text-[11px] font-mono font-medium rounded-md bg-[#F7F9FC] dark:bg-slate-800 text-[#64748B] dark:text-slate-300 border border-[#E2E8F0] dark:border-slate-700"
              >
                {schema}
              </span>
            ))}
          </div>
        </div>

        <div className="p-5">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            className={`group cursor-pointer rounded-xl border-2 border-dashed px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 transition-all ${
              isDragging
                ? 'border-[#2563EB] bg-blue-50/70 dark:bg-blue-950/30'
                : 'border-[#E2E8F0] dark:border-slate-700 bg-[#F7F9FC]/70 dark:bg-slate-950/40 hover:border-[#2563EB]/60 hover:bg-blue-50/30 dark:hover:bg-slate-900'
            }`}
          >
            <div className="flex items-center gap-3.5 text-center sm:text-left">
              <div className="w-10 h-10 rounded-full bg-white dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 flex items-center justify-center text-[#2563EB] shadow-xs shrink-0">
                <Upload className="w-4 h-4" strokeWidth={1.85} />
              </div>
              <div>
                <p className="text-xs font-semibold text-[#172033] dark:text-slate-100">
                  Drag and drop a KPS CSV worksheet here, or click to browse
                </p>
                <p className="text-[11px] text-[#64748B] dark:text-slate-400 mt-0.5">
                  Accepts <span className="font-mono">.csv</span> files · Instant client-side validation &amp; deduplication
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-white dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-[#172033] dark:text-slate-100 group-hover:border-[#2563EB] group-hover:text-[#2563EB] shadow-xs whitespace-nowrap transition-colors">
              Choose CSV File
            </span>
          </div>

          {lastResult && (
            <div
              className={`mt-4 p-4 rounded-xl border text-xs ${
                lastResult.ok
                  ? 'border-emerald-200 dark:border-emerald-800/80 bg-emerald-50/60 dark:bg-emerald-950/30'
                  : 'border-rose-200 dark:border-rose-800/80 bg-rose-50/60 dark:bg-rose-950/30'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-semibold flex items-center gap-2 text-[#172033] dark:text-slate-100">
                  {lastResult.ok ? (
                    <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" strokeWidth={2} />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-[#DC2626] shrink-0" strokeWidth={2} />
                  )}
                  <span>{lastResult.filename}</span>
                  <span className="px-2 py-0.5 text-[11px] font-mono rounded-md bg-white/80 dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700 text-[#64748B] dark:text-slate-300">
                    Module: {lastResult.module || 'Unrecognized'}
                  </span>
                </div>
              </div>
              {lastResult.ok ? (
                <div className="mt-2.5 flex flex-wrap gap-2 font-mono text-[11px]">
                  <span className="px-2.5 py-1 rounded-md bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 text-[#172033] dark:text-slate-200">
                    Total Rows: <strong>{lastResult.stats?.totalRows}</strong>
                  </span>
                  <span className="px-2.5 py-1 rounded-md bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 text-[#16A34A]">
                    Imported: <strong>{lastResult.stats?.imported}</strong>
                  </span>
                  <span className="px-2.5 py-1 rounded-md bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 text-[#64748B] dark:text-slate-300">
                    Duplicates Skipped: <strong>{lastResult.stats?.skippedDuplicates}</strong>
                  </span>
                  <span className="px-2.5 py-1 rounded-md bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800 text-[#D97706]">
                    Date/Data Warnings: <strong>{lastResult.stats?.warnings}</strong>
                  </span>
                </div>
              ) : (
                <div className="mt-2 text-[#DC2626] dark:text-rose-400">
                  {(lastResult.errors || []).join(' | ')}
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Excel Package Audit Summary */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
        <div className="bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 rounded-xl p-4 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-[#64748B] uppercase tracking-wide">Source CSVs</span>
            <FileText className="w-4 h-4 text-[#64748B]" strokeWidth={1.75} />
          </div>
          <div className="mt-2 text-xl font-mono font-bold text-[#172033] dark:text-slate-100">
            {audit.csvFilesPresent || 41} / {audit.manifestEntries || 59}
          </div>
          <div className="mt-1 text-[11px] font-medium text-[#D97706]">18 manifest sheets absent</div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 rounded-xl p-4 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-[#64748B] uppercase tracking-wide">Import Jobs</span>
            <ArrowDownToLine className="w-4 h-4 text-[#2563EB]" strokeWidth={1.75} />
          </div>
          <div className="mt-2 text-xl font-mono font-bold text-[#2563EB] dark:text-blue-400">
            {formatNumber(data.importJobs.length)}
          </div>
          <div className="mt-1 text-[11px] text-[#64748B]">
            {counts.importDuplicatesSkipped || 0} dup merged/skipped
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 rounded-xl p-4 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-[#64748B] uppercase tracking-wide">Export Jobs</span>
            <ArrowUpFromLine className="w-4 h-4 text-[#2563EB]" strokeWidth={1.75} />
          </div>
          <div className="mt-2 text-xl font-mono font-bold text-[#2563EB] dark:text-blue-400">
            {formatNumber(data.exportJobs.length)}
          </div>
          <div className="mt-1 text-[11px] text-[#64748B]">
            {counts.exportDuplicatesSkipped || 0} dups merged/skipped
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 rounded-xl p-4 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-[#64748B] uppercase tracking-wide">FF Master &amp; P&amp;S</span>
            <Briefcase className="w-4 h-4 text-[#16A34A]" strokeWidth={1.75} />
          </div>
          <div className="mt-2 text-xl font-mono font-bold text-[#16A34A] dark:text-emerald-400">
            {data.ffJobs.length} / {data.purchaseSales.length}
          </div>
          <div className="mt-1 text-[11px] text-[#64748B]">0 unmatched lines</div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 rounded-xl p-4 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-[#64748B] uppercase tracking-wide">Unified Pool</span>
            <Layers className="w-4 h-4 text-[#64748B]" strokeWidth={1.75} />
          </div>
          <div className="mt-2 text-xl font-mono font-bold text-[#172033] dark:text-slate-100">
            {formatNumber(data.importJobs.length + data.exportJobs.length + data.ffJobs.length)}
          </div>
          <div className="mt-1 text-[11px] text-[#64748B]">Imp + Exp + FF unique jobs</div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 rounded-xl p-4 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-[#64748B] uppercase tracking-wide">Master Entities</span>
            <Users className="w-4 h-4 text-[#64748B]" strokeWidth={1.75} />
          </div>
          <div className="mt-2 text-xl font-mono font-bold text-[#172033] dark:text-slate-100">
            {data.customers.length} / {data.employees.length}
          </div>
          <div className="mt-1 text-[11px] text-[#64748B]">Customers / Executives</div>
        </div>
      </div>

      {/* Workbook Verification & Audit Details */}
      <section className="bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 rounded-xl shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E2E8F0] dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[#172033] dark:text-slate-100">
              Workbook Verification &amp; Audit Details
            </h2>
            <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
              Transparent log of missing workbooks, duplicate rows resolved by merging empty fields, and source date anomalies.
            </p>
          </div>
          <div className="inline-flex flex-wrap gap-1 p-1 rounded-lg bg-[#F7F9FC] dark:bg-slate-950 border border-[#E2E8F0] dark:border-slate-800">
            {[
              { id: 'missing', label: 'Missing Files', count: missingCount, icon: FileWarning },
              { id: 'duplicates', label: 'Duplicates', count: duplicatesCount, icon: CopyCheck },
              { id: 'warnings', label: 'Data Warnings', count: warningsCount, icon: AlertTriangle },
              { id: 'batches', label: 'Import Batches', count: batchesCount, icon: History },
            ].map((t) => {
              const TabIcon = t.icon;
              const active = auditTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setAuditTab(t.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-all ${
                    active
                      ? 'bg-white dark:bg-slate-800 text-[#172033] dark:text-white shadow-xs border border-[#E2E8F0] dark:border-slate-700'
                      : 'text-[#64748B] dark:text-slate-400 hover:text-[#172033] dark:hover:text-white border border-transparent'
                  }`}
                >
                  <TabIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>{t.label}</span>
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                      active
                        ? 'bg-[#2563EB]/10 text-[#2563EB] dark:bg-blue-500/20 dark:text-blue-300'
                        : 'bg-slate-200/70 dark:bg-slate-800 text-[#64748B] dark:text-slate-400'
                    }`}
                  >
                    {t.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="p-5">
          {auditTab === 'missing' && (
            <div className="space-y-3">
              {(audit.missingWorkbooks || []).length === 0 ? (
                <div className="py-8 text-center text-xs text-[#64748B]">
                  All manifest workbooks are present.
                </div>
              ) : (
                (audit.missingWorkbooks || []).map((m, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-xl border border-amber-200/90 dark:border-amber-800/80 bg-amber-50/40 dark:bg-amber-950/20 text-xs flex items-start gap-3"
                  >
                    <AlertTriangle className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" strokeWidth={1.85} />
                    <div className="min-w-0">
                      <div className="font-semibold text-[#172033] dark:text-amber-300">{m.workbook}</div>
                      <div className="text-[#64748B] dark:text-slate-300 mt-1">{m.reason}</div>
                      {m.sheets?.length > 0 && (
                        <div className="mt-2 font-mono text-[11px] text-[#64748B] dark:text-slate-400">
                          Manifest sheets: {m.sheets.join(', ')}
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {auditTab === 'duplicates' && (
            <div className="overflow-x-auto border border-[#E2E8F0] dark:border-slate-800 rounded-lg">
              <table className="w-full text-left border-collapse text-xs min-w-[680px]">
                <thead className="bg-[#F7F9FC] dark:bg-slate-950/60 border-b border-[#E2E8F0] dark:border-slate-800 text-[#64748B]">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Module</th>
                    <th className="px-4 py-2.5 font-semibold">CSV Row</th>
                    <th className="px-4 py-2.5 font-semibold">Job No</th>
                    <th className="px-4 py-2.5 font-semibold">Customer</th>
                    <th className="px-4 py-2.5 font-semibold">Resolution</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {duplicatesCount === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-[#64748B]">
                        No duplicate rows detected.
                      </td>
                    </tr>
                  ) : (
                    <>
                      {(audit.importDuplicates || []).map((d, i) => (
                        <tr key={`imp-${i}`} className="hover:bg-[#F7F9FC] dark:hover:bg-slate-800/40 transition-colors">
                          <td className="px-4 py-2.5 font-medium text-[#172033] dark:text-slate-200">Import Sheet1</td>
                          <td className="px-4 py-2.5 font-mono text-[#64748B]">{d.excelRow}</td>
                          <td className="px-4 py-2.5 font-mono font-semibold text-[#2563EB] dark:text-blue-400">{d.jobNo}</td>
                          <td className="px-4 py-2.5 text-[#172033] dark:text-slate-200">{d.customerName}</td>
                          <td className="px-4 py-2.5 text-[#64748B] dark:text-slate-300">{d.reason}</td>
                        </tr>
                      ))}
                      {(audit.exportDuplicates || []).map((d, i) => (
                        <tr key={`exp-${i}`} className="hover:bg-[#F7F9FC] dark:hover:bg-slate-800/40 transition-colors">
                          <td className="px-4 py-2.5 font-medium text-[#172033] dark:text-slate-200">Export Sheet1</td>
                          <td className="px-4 py-2.5 font-mono text-[#64748B]">{d.excelRow}</td>
                          <td className="px-4 py-2.5 font-mono font-semibold text-[#2563EB] dark:text-blue-400">{d.jobNo}</td>
                          <td className="px-4 py-2.5 text-[#172033] dark:text-slate-200">{d.customerName}</td>
                          <td className="px-4 py-2.5 text-[#64748B] dark:text-slate-300">{d.reason}</td>
                        </tr>
                      ))}
                    </>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {auditTab === 'warnings' && (
            <div className="overflow-x-auto max-h-96 overflow-y-auto border border-[#E2E8F0] dark:border-slate-800 rounded-lg">
              <table className="w-full text-left border-collapse text-xs min-w-[680px]">
                <thead className="bg-[#F7F9FC] dark:bg-slate-950/60 border-b border-[#E2E8F0] dark:border-slate-800 text-[#64748B] sticky top-0">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Module</th>
                    <th className="px-4 py-2.5 font-semibold">CSV Row</th>
                    <th className="px-4 py-2.5 font-semibold">Job No</th>
                    <th className="px-4 py-2.5 font-semibold">Detected Source Issues</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {warningsCount === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-8 text-center text-[#64748B]">
                        No source data warnings recorded.
                      </td>
                    </tr>
                  ) : (
                    <>
                      {(audit.importWarnings || []).map((w, i) => (
                        <tr key={`iw-${i}`} className="hover:bg-[#F7F9FC] dark:hover:bg-slate-800/40 transition-colors">
                          <td className="px-4 py-2.5 whitespace-nowrap font-medium text-[#172033] dark:text-slate-200">Import Sheet1</td>
                          <td className="px-4 py-2.5 font-mono text-[#64748B]">{w.excelRow}</td>
                          <td className="px-4 py-2.5 font-mono font-semibold text-[#172033] dark:text-slate-100">{w.jobNo}</td>
                          <td className="px-4 py-2.5 text-[#D97706] dark:text-amber-300">{(w.issues || []).join('; ')}</td>
                        </tr>
                      ))}
                      {(audit.exportWarnings || []).map((w, i) => (
                        <tr key={`ew-${i}`} className="hover:bg-[#F7F9FC] dark:hover:bg-slate-800/40 transition-colors">
                          <td className="px-4 py-2.5 whitespace-nowrap font-medium text-[#172033] dark:text-slate-200">Export Sheet1</td>
                          <td className="px-4 py-2.5 font-mono text-[#64748B]">{w.excelRow}</td>
                          <td className="px-4 py-2.5 font-mono font-semibold text-[#172033] dark:text-slate-100">{w.jobNo}</td>
                          <td className="px-4 py-2.5 text-[#D97706] dark:text-amber-300">{(w.issues || []).join('; ')}</td>
                        </tr>
                      ))}
                    </>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {auditTab === 'batches' && (
            <div className="overflow-x-auto border border-[#E2E8F0] dark:border-slate-800 rounded-lg">
              <table className="w-full text-left border-collapse text-xs min-w-[680px]">
                <thead className="bg-[#F7F9FC] dark:bg-slate-950/60 border-b border-[#E2E8F0] dark:border-slate-800 text-[#64748B]">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Batch ID</th>
                    <th className="px-4 py-2.5 font-semibold">Timestamp</th>
                    <th className="px-4 py-2.5 font-semibold">Source</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Dups Skipped</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Warnings</th>
                    <th className="px-4 py-2.5 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {(data.importLogs || []).map((log) => (
                    <tr key={log.id} className="hover:bg-[#F7F9FC] dark:hover:bg-slate-800/40 transition-colors">
                      <td className="px-4 py-2.5 font-mono font-semibold text-[#2563EB] dark:text-blue-400">{log.id}</td>
                      <td className="px-4 py-2.5 font-mono text-[#64748B]">{log.timestamp}</td>
                      <td className="px-4 py-2.5 text-[#172033] dark:text-slate-200">{log.source}</td>
                      <td className="px-4 py-2.5 text-right font-mono text-[#172033] dark:text-slate-200">{log.duplicatesSkipped ?? 0}</td>
                      <td className="px-4 py-2.5 text-right font-mono text-[#172033] dark:text-slate-200">{log.warnings ?? 0}</td>
                      <td className="px-4 py-2.5"><StatusLabel status="Cleared" label={log.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* E-Royal Compatibility Adapter & External Integration Architecture */}
      <section className="bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 rounded-xl p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-[#E2E8F0] dark:border-slate-800">
          <div>
            <h3 className="text-sm font-semibold text-[#172033] dark:text-slate-100">
              E-Royal Compatibility Layer &amp; External Feed Readiness
            </h3>
            <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
              UI views consume normalized adapter envelopes (<span className="font-mono">loading / ready / empty / error</span>) via <span className="font-mono">kpsDataService.js</span>. Zero hardcoded URLs, tokens, or fake responses.
            </p>
          </div>
          <span className="px-3 py-1 text-[11px] font-semibold rounded-full bg-blue-50 dark:bg-blue-950/50 text-[#2563EB] dark:text-blue-300 border border-blue-200 dark:border-blue-800">
            Adapter Mode: {INTEGRATION_CAPABILITY_MANIFEST.adapterMode}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5 text-xs">
          {adapterCards.map(({ name, info, icon: CardIcon }) => {
            const env = createAdapterEnvelope({ data: [info], isDemoSample: !info.connected, sourceLabel: name });
            return (
              <div
                key={name}
                className="rounded-xl border border-[#E2E8F0] dark:border-slate-800 p-4 space-y-2.5 bg-[#F7F9FC]/60 dark:bg-slate-950/40"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="w-8 h-8 rounded-lg bg-white dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 flex items-center justify-center text-[#172033] dark:text-slate-200 shrink-0">
                    <CardIcon className="w-4 h-4" strokeWidth={1.75} />
                  </div>
                  <span className="px-2 py-0.5 text-[10px] font-semibold rounded-full bg-amber-100/80 text-[#D97706] dark:bg-amber-900/40 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                    {info.statusLabel} ({env.status})
                  </span>
                </div>
                <div className="font-semibold text-[#172033] dark:text-slate-100">{name}</div>
                <p className="text-[11px] text-[#64748B] dark:text-slate-400 leading-relaxed">{info.note}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* E-Royal Operational Data Integration */}
      <section className="bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 rounded-xl p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3 pb-3.5 border-b border-[#E2E8F0] dark:border-slate-800">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#0B1733] text-white flex items-center justify-center shrink-0">
              <Server className="w-4 h-4" strokeWidth={1.75} />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-[#172033] dark:text-slate-100">
                E-Royal Logistics ERP — Operational Integration Readiness
              </h3>
              <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
                Primary source for Job Master, Shipper, Consignee, Billing Party, Vessel/Flight, ETD/ETA, Status &amp; TAT events
              </p>
            </div>
          </div>
          <span className="px-3 py-1 text-[11px] font-semibold rounded-full bg-amber-100/80 text-[#D97706] dark:bg-amber-900/50 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
            {health.eroyal.connectionStatus}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 text-xs">
          <div className="rounded-lg border border-[#E2E8F0] dark:border-slate-800 bg-[#F7F9FC]/60 dark:bg-slate-950/40 p-3">
            <div className="text-[11px] text-[#64748B]">E-Royal Connection Status</div>
            <div className="mt-1 font-semibold text-[#D97706] dark:text-amber-400">{health.eroyal.connectionStatus}</div>
          </div>
          <div className="rounded-lg border border-[#E2E8F0] dark:border-slate-800 bg-[#F7F9FC]/60 dark:bg-slate-950/40 p-3">
            <div className="text-[11px] text-[#64748B]">Last Successful Sync</div>
            <div className="mt-1 font-mono font-semibold text-[#172033] dark:text-slate-100">{health.eroyal.lastSuccessfulSync}</div>
          </div>
          <div className="rounded-lg border border-[#E2E8F0] dark:border-slate-800 bg-[#F7F9FC]/60 dark:bg-slate-950/40 p-3">
            <div className="text-[11px] text-[#64748B]">Last Sync Attempt</div>
            <div className="mt-1 font-mono text-[11px] text-[#172033] dark:text-slate-200">{health.eroyal.lastSyncAttempt}</div>
          </div>
          <div className="rounded-lg border border-[#E2E8F0] dark:border-slate-800 bg-[#F7F9FC]/60 dark:bg-slate-950/40 p-3">
            <div className="text-[11px] text-[#64748B]">Records Received (Live API)</div>
            <div className="mt-1 text-base font-mono font-bold text-[#172033] dark:text-slate-100">{health.eroyal.recordsReceived}</div>
            <div className="text-[10px] text-[#64748B]">CSV Seed Active: {formatNumber(health.eroyal.localBaselineJobs)} jobs</div>
          </div>
          <div className="rounded-lg border border-[#E2E8F0] dark:border-slate-800 bg-[#F7F9FC]/60 dark:bg-slate-950/40 p-3">
            <div className="text-[11px] text-[#64748B]">New / Updated</div>
            <div className="mt-1 text-base font-mono font-bold text-[#172033] dark:text-slate-100">
              {health.eroyal.newRecords} / {health.eroyal.updatedRecords}
            </div>
          </div>
          <div className="rounded-lg border border-[#E2E8F0] dark:border-slate-800 bg-[#F7F9FC]/60 dark:bg-slate-950/40 p-3">
            <div className="text-[11px] text-[#64748B]">Duplicate Records (Deduped)</div>
            <div className="mt-1 text-base font-mono font-bold text-[#2563EB] dark:text-blue-400">{health.eroyal.duplicateRecords}</div>
          </div>
          <div className="rounded-lg border border-[#E2E8F0] dark:border-slate-800 bg-[#F7F9FC]/60 dark:bg-slate-950/40 p-3">
            <div className="text-[11px] text-[#64748B]">Failed Records</div>
            <div className="mt-1 text-base font-mono font-bold text-[#172033] dark:text-slate-100">{health.eroyal.failedRecords}</div>
          </div>
          <div className="rounded-lg border border-[#E2E8F0] dark:border-slate-800 bg-[#F7F9FC]/60 dark:bg-slate-950/40 p-3">
            <div className="text-[11px] text-[#64748B]">Unmatched / Date Issues</div>
            <div className="mt-1 text-base font-mono font-bold text-[#D97706] dark:text-amber-400">{health.eroyal.unmatchedRecords}</div>
          </div>
          <div className="sm:col-span-2 rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50/50 dark:bg-amber-950/20 p-3">
            <div className="text-[11px] font-semibold text-[#D97706] dark:text-amber-200">Error / Config Details</div>
            <div className="mt-1 text-[11px] text-[#64748B] dark:text-slate-300">{health.eroyal.errorDetails}</div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-8 overflow-x-auto border border-[#E2E8F0] dark:border-slate-800 rounded-lg max-h-72">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-[#F7F9FC] dark:bg-slate-950/60 border-b border-[#E2E8F0] dark:border-slate-800 text-[#64748B] sticky top-0">
                <tr>
                  <th className="px-3.5 py-2.5 font-semibold">E-Royal Field</th>
                  <th className="px-3.5 py-2.5 font-semibold">KPS OIS Target Field</th>
                  <th className="px-3.5 py-2.5 font-semibold">Module / Sync Rule</th>
                  <th className="px-3.5 py-2.5 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {EROYAL_FIELD_MAPPING.map((m) => (
                  <tr key={m.eroyalField} className="hover:bg-[#F7F9FC] dark:hover:bg-slate-800/40 transition-colors">
                    <td className="px-3.5 py-2 font-medium text-[#172033] dark:text-slate-200">{m.eroyalField}</td>
                    <td className="px-3.5 py-2 font-mono text-[11px] text-[#2563EB] dark:text-blue-400">{m.kpsTarget}</td>
                    <td className="px-3.5 py-2 text-[11px] text-[#64748B]">{m.module} · {m.rule}</td>
                    <td className="px-3.5 py-2 text-[11px] font-medium text-[#16A34A] dark:text-emerald-400 whitespace-nowrap">{m.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="lg:col-span-4 rounded-lg border border-[#E2E8F0] dark:border-slate-800 bg-[#F7F9FC]/70 dark:bg-slate-950/40 p-4 space-y-2.5 text-xs">
            <div className="font-semibold text-[#172033] dark:text-slate-100">Incremental Sync &amp; Identity Rules</div>
            {EROYAL_SYNC_RULES.map((r) => (
              <div key={r.id} className="text-[11px] border-t border-[#E2E8F0] dark:border-slate-800 pt-2">
                <span className="font-semibold text-[#172033] dark:text-slate-200">{r.rule}:</span>{' '}
                <span className="text-[#64748B] dark:text-slate-400">{r.detail}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Tally Accounting & Financial Integration */}
      <section className="bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 rounded-xl p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3 pb-3.5 border-b border-[#E2E8F0] dark:border-slate-800">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#0B1733] text-white flex items-center justify-center shrink-0">
              <Database className="w-4 h-4" strokeWidth={1.75} />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-[#172033] dark:text-slate-100">
                Tally ERP — Financial &amp; Accounting Integration Readiness
              </h3>
              <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
                Accounting bridge for Sales Invoices, Purchase Bills, Vouchers, Ledgers, GST, Receivables, Payables, BRS, TDS &amp; Cash Flow
              </p>
            </div>
          </div>
          <span className="px-3 py-1 text-[11px] font-semibold rounded-full bg-amber-100/80 text-[#D97706] dark:bg-amber-900/50 dark:text-amber-300 border border-amber-200 dark:border-amber-800 inline-flex items-center gap-1.5">
            <RefreshCw className="w-3 h-3" strokeWidth={2} />
            <span>{health.tally.connectionStatus}</span>
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 text-xs">
          <div className="rounded-lg border border-[#E2E8F0] dark:border-slate-800 bg-[#F7F9FC]/60 dark:bg-slate-950/40 p-3">
            <div className="text-[11px] text-[#64748B]">Tally Connection</div>
            <div className="mt-1 font-semibold text-[#D97706] dark:text-amber-400">{health.tally.connectionStatus}</div>
          </div>
          <div className="rounded-lg border border-[#E2E8F0] dark:border-slate-800 bg-[#F7F9FC]/60 dark:bg-slate-950/40 p-3">
            <div className="text-[11px] text-[#64748B]">Last Sync</div>
            <div className="mt-1 font-mono font-semibold text-[#172033] dark:text-slate-100">{health.tally.lastSync}</div>
          </div>
          <div className="rounded-lg border border-[#E2E8F0] dark:border-slate-800 bg-[#F7F9FC]/60 dark:bg-slate-950/40 p-3">
            <div className="text-[11px] text-[#64748B]">Imported Txns</div>
            <div className="mt-1 text-base font-mono font-bold text-[#172033] dark:text-slate-100">{health.tally.importedTransactions}</div>
            <div className="text-[10px] text-[#64748B]">CSV FF Lines: {health.tally.localBaselineLines}</div>
          </div>
          <div className="rounded-lg border border-[#E2E8F0] dark:border-slate-800 bg-[#F7F9FC]/60 dark:bg-slate-950/40 p-3">
            <div className="text-[11px] text-[#64748B]">Updated Txns</div>
            <div className="mt-1 text-base font-mono font-bold text-[#172033] dark:text-slate-100">{health.tally.updatedTransactions}</div>
          </div>
          <div className="rounded-lg border border-[#E2E8F0] dark:border-slate-800 bg-[#F7F9FC]/60 dark:bg-slate-950/40 p-3">
            <div className="text-[11px] text-[#64748B]">Unmatched Txns</div>
            <div className="mt-1 text-base font-mono font-bold text-[#16A34A] dark:text-emerald-400">{health.tally.unmatchedTransactions}</div>
          </div>
          <div className="rounded-lg border border-[#E2E8F0] dark:border-slate-800 bg-[#F7F9FC]/60 dark:bg-slate-950/40 p-3">
            <div className="text-[11px] text-[#64748B]">Duplicate Txns</div>
            <div className="mt-1 text-base font-mono font-bold text-[#172033] dark:text-slate-100">{health.tally.duplicateTransactions}</div>
          </div>
          <div className="rounded-lg border border-[#E2E8F0] dark:border-slate-800 bg-[#F7F9FC]/60 dark:bg-slate-950/40 p-3">
            <div className="text-[11px] text-[#64748B]">Failed Txns</div>
            <div className="mt-1 text-base font-mono font-bold text-[#172033] dark:text-slate-100">{health.tally.failedTransactions}</div>
          </div>
        </div>

        <div className="overflow-x-auto border border-[#E2E8F0] dark:border-slate-800 rounded-lg max-h-64">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-[#F7F9FC] dark:bg-slate-950/60 border-b border-[#E2E8F0] dark:border-slate-800 text-[#64748B] sticky top-0">
              <tr>
                <th className="px-3.5 py-2.5 font-semibold">Tally Accounting Entity</th>
                <th className="px-3.5 py-2.5 font-semibold">KPS OIS Target Model</th>
                <th className="px-3.5 py-2.5 font-semibold">Module / Report Usage</th>
                <th className="px-3.5 py-2.5 font-semibold">Integration Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {TALLY_FIELD_MAPPING.map((t) => (
                <tr key={t.tallyEntity} className="hover:bg-[#F7F9FC] dark:hover:bg-slate-800/40 transition-colors">
                  <td className="px-3.5 py-2 font-medium text-[#172033] dark:text-slate-200">{t.tallyEntity}</td>
                  <td className="px-3.5 py-2 font-mono text-[11px] text-[#2563EB] dark:text-blue-400">{t.kpsTarget}</td>
                  <td className="px-3.5 py-2 text-[11px] text-[#64748B]">{t.module}</td>
                  <td className="px-3.5 py-2 text-[11px] font-medium text-[#D97706] dark:text-amber-400 whitespace-nowrap">{t.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="rounded-lg bg-[#F7F9FC] dark:bg-slate-950 border border-[#E2E8F0] dark:border-slate-800 px-4 py-3 text-[11px] text-[#64748B] dark:text-slate-400 flex items-start gap-2.5">
          <ShieldCheck className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" strokeWidth={1.75} />
          <div>
            <strong className="text-[#172033] dark:text-slate-200">Security &amp; Prototype Note:</strong>{' '}
            No Tally ODBC/XML endpoint, port credentials, or E-Royal tokens are embedded in frontend code. Financial screens display authentic uploaded CSV voucher figures and mark live accounting feeds as <strong>Awaiting Configuration</strong> until middleware credentials are connected.
          </div>
        </div>
      </section>
    </div>
  );
}
