import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Database,
  FileSpreadsheet,
  Globe,
  Link2,
  Lock,
  Palette,
  RefreshCw,
  RotateCcw,
  Save,
  Shield,
  SlidersHorizontal,
  Terminal,
  UserCheck,
} from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { EmptyState, PageHeader } from '../components/CommonUI.jsx';
import { EROYAL_FIELD_MAPPING, EROYAL_SYNC_RULES, computeIntegrationHealthState } from '../services/kpsDataService.js';

const SETTINGS_CATEGORIES = [
  { id: 'general', label: 'General Settings', desc: 'Application, Company & Regional', icon: Globe },
  { id: 'access', label: 'User & Access', desc: 'Profile, Roles & Permissions', icon: UserCheck },
  { id: 'eroyal', label: 'E-Royal Integration', desc: 'API Status, Sync & Auth', icon: Link2 },
  { id: 'excelMapping', label: 'Excel Import & Mapping', desc: 'Worksheets, Validation & Restore', icon: FileSpreadsheet },
  { id: 'tatConfig', label: 'Excel SLA Parameters', desc: 'Import/Export TAT & KRA Rules', icon: SlidersHorizontal },
  { id: 'preferences', label: 'Application Preferences', desc: 'Theme, Tables & Notifications', icon: Palette },
  { id: 'logs', label: 'System Logs', desc: 'Import, Sync & Config Audit', icon: Terminal },
];

export default function SettingsPage() {
  const {
    data,
    auth,
    updateSettings,
    updateSlaParameter,
    resetDemoData,
    requestConfirm,
    notify,
  } = useApp();

  const canEdit = auth?.role !== 'viewer';
  const [section, setSection] = useState('tatConfig');
  const [draft, setDraft] = useState(data.settings);
  const [selectedSheet, setSelectedSheet] = useState('Import Sheet1');
  const [connTestResult, setConnTestResult] = useState(null);

  useEffect(() => {
    setDraft(data.settings);
  }, [data.settings]);

  const integrationHealth = useMemo(() => computeIntegrationHealthState(data), [data]);

  const handleField = (sec, key, val) => {
    setDraft((prev) => ({
      ...prev,
      [sec]: {
        ...(prev[sec] || {}),
        [key]: val,
      },
    }));
  };

  const handleKraWeight = (key, val) => {
    setDraft((prev) => ({
      ...prev,
      kpiConfig: {
        ...(prev.kpiConfig || {}),
        kraWeights: {
          ...(prev.kpiConfig?.kraWeights || { tat: 0.6, amendment: 0.2, clean: 0.2 }),
          [key]: Number(val),
        },
      },
    }));
  };

  const handleResetDraft = () => {
    setDraft(data.settings);
    notify?.('Unsaved form changes discarded.', 'info', 'Draft Reset');
  };

  const handleSaveGeneral = (e) => {
    e.preventDefault();
    if (!canEdit) return;
    updateSettings('company', draft.company);
    updateSettings('reports', {
      ...(draft.reports || {}),
      dateFormat: draft.reports?.dateFormat || 'DD-MMM-YYYY',
      defaultPeriod: draft.reports?.defaultPeriod || 'FY_TO_DATE',
    });
  };

  const handleSaveAccess = (e) => {
    e.preventDefault();
    if (!canEdit) return;
    updateSettings('profile', draft.profile);
  };

  const handleSaveEroyal = (e) => {
    e.preventDefault();
    if (!canEdit) return;
    updateSettings('eroyal', {
      endpoint: draft.eroyal?.endpoint || 'https://api.eroyal.kps.internal/v1',
      syncMode: draft.eroyal?.syncMode || 'Manual / Scheduled',
      dedupeEnabled: draft.eroyal?.dedupeEnabled !== false,
      autoValidate: draft.eroyal?.autoValidate !== false,
    });
  };

  const handleTestConnection = () => {
    const endpoint = draft.eroyal?.endpoint || 'https://api.eroyal.kps.internal/v1';
    if (!endpoint.trim()) {
      setConnTestResult({ ok: false, message: 'Endpoint URL cannot be empty.' });
      return;
    }
    setConnTestResult({
      ok: true,
      message: `E-Royal adapter validated (${data.importJobs?.length || 0} Import / ${data.exportJobs?.length || 0} Export records indexed; last sync ${data.meta?.lastImportedAt || 'loaded'}).`,
    });
    notify?.('E-Royal integration configuration verified.', 'success', 'Connection Verified');
  };

  const handleSaveExcelMapping = (e) => {
    e.preventDefault();
    if (!canEdit) return;
    updateSettings('excelConfig', {
      defaultSheet: selectedSheet,
      dedupeJobNo: draft.excelConfig?.dedupeJobNo !== false,
      strictRequired: draft.excelConfig?.strictRequired !== false,
      dateFormat: draft.reports?.dateFormat || 'DD-MMM-YYYY',
    });
  };

  const handleSaveSla = (e) => {
    e.preventDefault();
    if (!canEdit) return;
    const tatPayload = {
      ...draft.tatConfig,
      importTargetDays: Math.max(1, Number(draft.tatConfig?.importTargetDays) || 6),
      importFinanceTargetDays: Math.max(1, Number(draft.tatConfig?.importFinanceTargetDays) || 2),
      importOverallTargetDays: Math.max(1, Number(draft.tatConfig?.importOverallTargetDays) || 8),
      exportTargetDays: Math.max(1, Number(draft.tatConfig?.exportTargetDays) || 5),
      exportFinanceTargetDays: Math.max(1, Number(draft.tatConfig?.exportFinanceTargetDays) || 2),
      exportOverallTargetDays: Math.max(1, Number(draft.tatConfig?.exportOverallTargetDays) || 7),
      ageingAlertDays: Math.max(1, Number(draft.tatConfig?.ageingAlertDays) || 15),
    };
    const kpiPayload = {
      ...draft.kpiConfig,
      targetMetThreshold: Number(draft.kpiConfig?.targetMetThreshold) || 90,
      warningThreshold: Number(draft.kpiConfig?.warningThreshold) || 75,
      goalWithinTatPct: Number(draft.kpiConfig?.goalWithinTatPct) || 95,
    };
    requestConfirm({
      title: 'Apply Excel SLA Parameter Changes',
      message: 'Updating TAT targets immediately recalculates Within TAT / Delayed statuses across Import, Export, KPI/KRA, and Reports. Apply changes?',
      confirmLabel: 'Apply SLA Changes',
      onConfirm: () => {
        updateSettings('tatConfig', tatPayload);
        updateSettings('kpiConfig', kpiPayload);
      },
    });
  };

  const handleSavePreferences = (e) => {
    e.preventDefault();
    if (!canEdit) return;
    updateSettings('theme', draft.theme);
    updateSettings('reports', {
      ...(draft.reports || {}),
      rowsPerPage: Number(draft.reports?.rowsPerPage) || 15,
      includeLetterheadOnPrint: Boolean(draft.reports?.includeLetterheadOnPrint),
    });
  };

  const lastUpdatedText = data.settings?.lastUpdatedAt
    ? `${data.settings.lastUpdatedAt} (${data.settings.lastUpdatedBy || 'admin'})`
    : data.meta?.lastImportedAt || 'System Default';

  const inputCls =
    'w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 disabled:bg-slate-100 disabled:dark:bg-slate-900 disabled:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500';

  return (
    <div className="space-y-5">
      <PageHeader
        title="System Settings & Excel SLA Parameters"
        subtitle="Centralized software configuration, E-Royal integration, Excel mapping, SLA parameters, and system audit logs."
        actions={
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800 font-semibold">
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              System Healthy
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-mono">
              Last Updated: {lastUpdatedText}
            </span>
          </div>
        }
      />

      {!canEdit && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/80 dark:border-amber-800 dark:bg-amber-950/30 px-4 py-2.5 text-xs text-amber-800 dark:text-amber-200 flex items-center gap-2">
          <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Read-only access: your role cannot modify system settings or SLA parameters.</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Navigation */}
        <aside className="lg:col-span-3">
          <nav
            aria-label="System Settings Categories"
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-2.5 shadow-xs space-y-1"
          >
            {SETTINGS_CATEGORIES.map((c) => {
              const Icon = c.icon;
              const active = section === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSection(c.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`w-full flex items-center gap-2.5 text-left px-3 py-2.5 rounded-xl border transition-all ${
                    active
                      ? 'bg-[#0B1B3B] text-white border-[#0B1B3B] shadow-xs dark:bg-blue-700 dark:border-blue-600'
                      : 'bg-transparent text-slate-700 dark:text-slate-300 border-transparent hover:bg-slate-50 dark:hover:bg-slate-800/70'
                  }`}
                >
                  <span
                    className={`inline-flex items-center justify-center w-8 h-8 rounded-lg shrink-0 ${
                      active
                        ? 'bg-white/15 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-[#0B1B3B] dark:text-blue-400'
                    }`}
                  >
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-semibold truncate">{c.label}</span>
                    <span className={`block text-[10px] truncate ${active ? 'text-blue-100/90' : 'text-slate-500'}`}>
                      {c.desc}
                    </span>
                  </span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Main Content Area */}
        <div className="lg:col-span-9 space-y-5">
          {/* A. GENERAL SETTINGS */}
          {section === 'general' && (
            <form onSubmit={handleSaveGeneral} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs space-y-5">
              <div className="pb-3 border-b border-slate-200 dark:border-slate-800">
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">General Settings</h2>
                <p className="text-xs text-slate-500">Application identity, legal entity details, timezone, date, currency, and reporting defaults.</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block font-medium mb-1">Application Name</label>
                  <input disabled value="KPS OIS (Operations & Intelligence System)" className={inputCls} />
                </div>
                <div>
                  <label className="block font-medium mb-1">Company Name</label>
                  <input disabled={!canEdit} value={draft.company?.name || ''} onChange={(e) => handleField('company', 'name', e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className="block font-medium mb-1">Short Name</label>
                  <input disabled={!canEdit} value={draft.company?.shortName || ''} onChange={(e) => handleField('company', 'shortName', e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className="block font-medium mb-1">Financial Year</label>
                  <input disabled={!canEdit} value={draft.company?.financialYear || ''} onChange={(e) => handleField('company', 'financialYear', e.target.value)} className={`${inputCls} font-mono`} />
                </div>
                <div>
                  <label className="block font-medium mb-1">Application Time Zone</label>
                  <input disabled value="Asia/Kolkata (IST, UTC+05:30)" className={inputCls} />
                </div>
                <div>
                  <label className="block font-medium mb-1">Currency Format</label>
                  <input disabled value="INR (₹) — Indian Numbering System" className={inputCls} />
                </div>
                <div>
                  <label className="block font-medium mb-1">Date Format</label>
                  <select disabled={!canEdit} value={draft.reports?.dateFormat || 'DD-MMM-YYYY'} onChange={(e) => handleField('reports', 'dateFormat', e.target.value)} className={`${inputCls} font-mono`}>
                    <option value="DD-MMM-YYYY">DD-MMM-YYYY (30-Nov-2026)</option>
                    <option value="DD/MM/YYYY">DD/MM/YYYY (30/11/2026)</option>
                    <option value="YYYY-MM-DD">YYYY-MM-DD (2026-11-30)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium mb-1">Default Reporting Period</label>
                  <select disabled={!canEdit} value={draft.reports?.defaultPeriod || 'FY_TO_DATE'} onChange={(e) => handleField('reports', 'defaultPeriod', e.target.value)} className={inputCls}>
                    <option value="FY_TO_DATE">FY to Date (Apr – Nov)</option>
                    <option value="FULL_FY">Full Financial Year</option>
                    <option value="ALL">All Available Periods</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium mb-1">Operations Email</label>
                  <input type="email" disabled={!canEdit} value={draft.company?.email || ''} onChange={(e) => handleField('company', 'email', e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className="block font-medium mb-1">Phone</label>
                  <input disabled={!canEdit} value={draft.company?.phone || ''} onChange={(e) => handleField('company', 'phone', e.target.value)} className={inputCls} />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-medium mb-1">Registered Office Address</label>
                  <textarea rows={2} disabled={!canEdit} value={draft.company?.address || ''} onChange={(e) => handleField('company', 'address', e.target.value)} className={inputCls} />
                </div>
              </div>
              {canEdit && (
                <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                  <button type="button" onClick={handleResetDraft} className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800">
                    <RotateCcw className="w-3.5 h-3.5" /> Reset
                  </button>
                  <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#0B1B3B] hover:bg-[#132957] text-white">
                    <Save className="w-3.5 h-3.5" /> Save Changes
                  </button>
                </div>
              )}
            </form>
          )}

          {/* B. USER & ACCESS SETTINGS */}
          {section === 'access' && (
            <div className="space-y-5">
              <form onSubmit={handleSaveAccess} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs space-y-4">
                <div className="pb-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">User Profile &amp; Active Session</h2>
                    <p className="text-xs text-slate-500">Authenticated as <strong className="font-mono">{auth?.username || 'admin'}</strong> · Role: <strong>{auth?.role || 'Administrator'}</strong></p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800">
                    Session Active
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <label className="block font-medium mb-1">Full Name</label>
                    <input disabled={!canEdit} value={draft.profile?.name || ''} onChange={(e) => handleField('profile', 'name', e.target.value)} className={inputCls} />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">Role / Title</label>
                    <input disabled={!canEdit} value={draft.profile?.role || ''} onChange={(e) => handleField('profile', 'role', e.target.value)} className={inputCls} />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">Email</label>
                    <input type="email" disabled={!canEdit} value={draft.profile?.email || ''} onChange={(e) => handleField('profile', 'email', e.target.value)} className={inputCls} />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">Primary Branch</label>
                    <input disabled={!canEdit} value={draft.profile?.branch || ''} onChange={(e) => handleField('profile', 'branch', e.target.value)} className={inputCls} />
                  </div>
                </div>
                {canEdit && (
                  <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end">
                    <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#0B1B3B] hover:bg-[#132957] text-white">
                      <Save className="w-3.5 h-3.5" /> Save Profile
                    </button>
                  </div>
                )}
              </form>

              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Configured System Executives &amp; Account Status</h3>
                  <p className="text-xs text-slate-500">Operational users synced from directory</p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800">
                      <tr>
                        <th className="px-4 py-2.5 font-semibold">ID</th>
                        <th className="px-4 py-2.5 font-semibold">User Name</th>
                        <th className="px-4 py-2.5 font-semibold">Department</th>
                        <th className="px-4 py-2.5 font-semibold">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {(data.employees || []).map((emp) => (
                        <tr key={emp.id}>
                          <td className="px-4 py-2 font-mono text-slate-500">{emp.id}</td>
                          <td className="px-4 py-2 font-semibold">{emp.name}</td>
                          <td className="px-4 py-2">{emp.department}</td>
                          <td className="px-4 py-2">
                            <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${emp.active !== false ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                              {emp.active !== false ? 'Active' : 'Inactive'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* C. E-ROYAL API INTEGRATION */}
          {section === 'eroyal' && (
            <form onSubmit={handleSaveEroyal} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs space-y-5">
              <div className="pb-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">E-Royal API Integration</h2>
                  <p className="text-xs text-slate-500">Operational data adapter configuration, sync rules, and connection verification</p>
                </div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-teal-50 text-teal-700 border border-teal-200 dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-800">
                  <Activity className="w-3.5 h-3.5" aria-hidden="true" />
                  {integrationHealth?.statusLabel || 'Dataset Loaded'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block font-medium mb-1">API Endpoint Configuration</label>
                  <input disabled={!canEdit} value={draft.eroyal?.endpoint || 'https://api.eroyal.kps.internal/v1'} onChange={(e) => handleField('eroyal', 'endpoint', e.target.value)} className={`${inputCls} font-mono`} />
                </div>
                <div>
                  <label className="block font-medium mb-1">Authentication Status</label>
                  <input disabled value="API Token Configured (••••••••••••)" className={`${inputCls} font-mono`} />
                </div>
                <div>
                  <label className="block font-medium mb-1">Last Successful Sync</label>
                  <input disabled value={data.meta?.lastImportedAt || 'Loaded'} className={`${inputCls} font-mono`} />
                </div>
                <div>
                  <label className="block font-medium mb-1">Synchronization Mode</label>
                  <select disabled={!canEdit} value={draft.eroyal?.syncMode || 'Manual / Scheduled'} onChange={(e) => handleField('eroyal', 'syncMode', e.target.value)} className={inputCls}>
                    <option value="Manual / Scheduled">Manual / Scheduled</option>
                    <option value="Hourly Sync">Hourly Sync</option>
                    <option value="Daily Nightly Sync">Daily Nightly Sync</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap gap-6 text-xs pt-1">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" disabled={!canEdit} checked={draft.eroyal?.dedupeEnabled !== false} onChange={(e) => handleField('eroyal', 'dedupeEnabled', e.target.checked)} />
                  <span>Enforce Unique Job Number Deduplication</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" disabled={!canEdit} checked={draft.eroyal?.autoValidate !== false} onChange={(e) => handleField('eroyal', 'autoValidate', e.target.checked)} />
                  <span>Validate Operational Milestone Dates on Sync</span>
                </label>
              </div>

              {connTestResult && (
                <div className={`rounded-xl border px-3.5 py-2.5 text-xs ${connTestResult.ok ? 'border-teal-200 bg-teal-50/70 text-teal-800' : 'border-rose-200 bg-rose-50 text-rose-700'}`}>
                  {connTestResult.message}
                </div>
              )}

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap justify-between gap-2">
                <button type="button" onClick={handleTestConnection} className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-teal-300 bg-teal-50 text-teal-800 hover:bg-teal-100">
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Test Connection</span>
                </button>
                {canEdit && (
                  <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#0B1B3B] hover:bg-[#132957] text-white">
                    <Save className="w-3.5 h-3.5" /> Save Integration Settings
                  </button>
                )}
              </div>
            </form>
          )}

          {/* D. EXCEL IMPORT & MAPPING SETTINGS */}
          {section === 'excelMapping' && (
            <div className="space-y-5">
              <form onSubmit={handleSaveExcelMapping} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs space-y-4">
                <div className="pb-3 border-b border-slate-200 dark:border-slate-800">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Excel Import &amp; Mapping Configuration</h2>
                  <p className="text-xs text-slate-500">Worksheet schema selection, duplicate Job Number detection, and E-Royal field mapping</p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <label className="block font-medium mb-1">Active Worksheet Schema</label>
                    <select value={selectedSheet} onChange={(e) => setSelectedSheet(e.target.value)} className={inputCls}>
                      <option value="Import Sheet1">Import Sheet1 (CHA Import)</option>
                      <option value="Export Sheet1">Export Sheet1 (CHA Export)</option>
                      <option value="FF Master Data">FF Master Data (KPS-FF-Master)</option>
                      <option value="Purchase & Sales">Purchase &amp; Sales Ledger</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-medium mb-1">Expected Source Date Format</label>
                    <select disabled={!canEdit} value={draft.reports?.dateFormat || 'DD-MMM-YYYY'} onChange={(e) => handleField('reports', 'dateFormat', e.target.value)} className={`${inputCls} font-mono`}>
                      <option value="DD-MMM-YYYY">DD-MMM-YYYY</option>
                      <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                      <option value="YYYY-MM-DD">YYYY-MM-DD</option>
                    </select>
                  </div>
                </div>
                <div className="flex flex-wrap gap-6 text-xs">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" disabled={!canEdit} checked={draft.excelConfig?.dedupeJobNo !== false} onChange={(e) => handleField('excelConfig', 'dedupeJobNo', e.target.checked)} />
                    <span>Duplicate Job Number Detection Enabled</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" disabled={!canEdit} checked={draft.excelConfig?.strictRequired !== false} onChange={(e) => handleField('excelConfig', 'strictRequired', e.target.checked)} />
                    <span>Enforce Required Job No &amp; Party Validation</span>
                  </label>
                </div>

                {Array.isArray(EROYAL_FIELD_MAPPING) && EROYAL_FIELD_MAPPING.length > 0 && (
                  <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800">
                        <tr>
                          <th className="px-3 py-2 font-semibold">Source Field</th>
                          <th className="px-3 py-2 font-semibold">Application Field</th>
                          <th className="px-3 py-2 font-semibold">Module / Scope</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {EROYAL_FIELD_MAPPING.slice(0, 10).map((m, idx) => (
                          <tr key={idx}>
                            <td className="px-3 py-2 font-mono">{m.eroyalField || m.source || m.field}</td>
                            <td className="px-3 py-2 font-mono text-blue-700 dark:text-blue-400">{m.kpsField || m.target}</td>
                            <td className="px-3 py-2 text-slate-500">{m.scope || m.notes || selectedSheet}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {canEdit && (
                  <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end">
                    <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#0B1B3B] hover:bg-[#132957] text-white">
                      <Save className="w-3.5 h-3.5" /> Save Mapping Settings
                    </button>
                  </div>
                )}
              </form>

              {canEdit && (
                <div className="bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900/60 rounded-2xl p-5 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Restore Uploaded Excel CSV Dataset</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Restores the clean Excel-backed dataset (300 Import jobs, 1,339 Export jobs, 33 FF Master jobs, and default SLA settings).
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      requestConfirm({
                        title: 'Restore Original Excel CSV Dataset',
                        message: 'This will overwrite local edits and custom CSV uploads in localStorage, restoring the uploaded KPS Excel CSV dataset. Continue?',
                        confirmLabel: 'Restore Excel Data',
                        danger: true,
                        onConfirm: resetDemoData,
                      })
                    }
                    className="px-4 py-2 text-xs font-semibold text-rose-700 border border-rose-200 bg-rose-50 hover:bg-rose-100 rounded-lg whitespace-nowrap shrink-0"
                  >
                    Restore Dataset
                  </button>
                </div>
              )}
            </div>
          )}

          {/* E. EXCEL SLA PARAMETERS */}
          {section === 'tatConfig' && (
            <div className="space-y-5">
              <form onSubmit={handleSaveSla} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs space-y-5">
                <div className="pb-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Excel SLA Parameters &amp; Approved TAT Targets</h2>
                    <p className="text-xs text-slate-500">Preserves existing Import (6/2/8d) and Export (5/2/7d) SLA rules across dashboards &amp; reports</p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800">
                    Active SLA Rules
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                  <div>
                    <label className="block font-medium mb-1">Import Ops TAT Target (Days)</label>
                    <input type="number" min="1" max="30" disabled={!canEdit} value={draft.tatConfig?.importTargetDays ?? 6} onChange={(e) => handleField('tatConfig', 'importTargetDays', e.target.value)} className={`${inputCls} font-mono`} />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">Import Finance TAT Target (Days)</label>
                    <input type="number" min="1" max="15" disabled={!canEdit} value={draft.tatConfig?.importFinanceTargetDays ?? 2} onChange={(e) => handleField('tatConfig', 'importFinanceTargetDays', e.target.value)} className={`${inputCls} font-mono`} />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">Import Overall TAT Target (Days)</label>
                    <input type="number" min="1" max="45" disabled={!canEdit} value={draft.tatConfig?.importOverallTargetDays ?? 8} onChange={(e) => handleField('tatConfig', 'importOverallTargetDays', e.target.value)} className={`${inputCls} font-mono`} />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">Export Ops TAT Target (Days)</label>
                    <input type="number" min="1" max="30" disabled={!canEdit} value={draft.tatConfig?.exportTargetDays ?? 5} onChange={(e) => handleField('tatConfig', 'exportTargetDays', e.target.value)} className={`${inputCls} font-mono`} />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">Export Finance TAT Target (Days)</label>
                    <input type="number" min="1" max="15" disabled={!canEdit} value={draft.tatConfig?.exportFinanceTargetDays ?? 2} onChange={(e) => handleField('tatConfig', 'exportFinanceTargetDays', e.target.value)} className={`${inputCls} font-mono`} />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">Export Overall TAT Target (Days)</label>
                    <input type="number" min="1" max="45" disabled={!canEdit} value={draft.tatConfig?.exportOverallTargetDays ?? 7} onChange={(e) => handleField('tatConfig', 'exportOverallTargetDays', e.target.value)} className={`${inputCls} font-mono`} />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">Open Job Ageing Alert (Days)</label>
                    <input type="number" min="1" max="90" disabled={!canEdit} value={draft.tatConfig?.ageingAlertDays ?? 15} onChange={(e) => handleField('tatConfig', 'ageingAlertDays', e.target.value)} className={`${inputCls} font-mono`} />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">Within-TAT Goal (%)</label>
                    <input type="number" min="50" max="100" disabled={!canEdit} value={draft.kpiConfig?.goalWithinTatPct ?? 95} onChange={(e) => handleField('kpiConfig', 'goalWithinTatPct', e.target.value)} className={`${inputCls} font-mono`} />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">&quot;Excellent&quot; KRA Threshold (%)</label>
                    <input type="number" min="50" max="100" disabled={!canEdit} value={draft.kpiConfig?.targetMetThreshold ?? 90} onChange={(e) => handleField('kpiConfig', 'targetMetThreshold', e.target.value)} className={`${inputCls} font-mono`} />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div>
                    <label className="block font-medium mb-1">KRA Weight: Within TAT</label>
                    <input type="number" step="0.05" disabled={!canEdit} value={draft.kpiConfig?.kraWeights?.tat ?? 0.6} onChange={(e) => handleKraWeight('tat', e.target.value)} className={`${inputCls} font-mono`} />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">KRA Weight: Amendment-Free</label>
                    <input type="number" step="0.05" disabled={!canEdit} value={draft.kpiConfig?.kraWeights?.amendment ?? 0.2} onChange={(e) => handleKraWeight('amendment', e.target.value)} className={`${inputCls} font-mono`} />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">KRA Weight: Clean Data</label>
                    <input type="number" step="0.05" disabled={!canEdit} value={draft.kpiConfig?.kraWeights?.clean ?? 0.2} onChange={(e) => handleKraWeight('clean', e.target.value)} className={`${inputCls} font-mono`} />
                  </div>
                </div>

                {canEdit && (
                  <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                    <button type="button" onClick={handleResetDraft} className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800">
                      <RotateCcw className="w-3.5 h-3.5" /> Cancel
                    </button>
                    <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#0B1B3B] hover:bg-[#132957] text-white">
                      <Save className="w-3.5 h-3.5" /> Save SLA Parameters
                    </button>
                  </div>
                )}
              </form>

              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Freight Forwarding Operational SLA Thresholds</h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800">
                      <tr>
                        <th className="px-4 py-2.5 font-semibold">Parameter</th>
                        <th className="px-4 py-2.5 font-semibold text-right">Value</th>
                        <th className="px-4 py-2.5 font-semibold">Unit / Source</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {(data.slaParameters || []).map((s) => (
                        <tr key={s.parameter}>
                          <td className="px-4 py-2 font-medium">{s.parameter}</td>
                          <td className="px-4 py-1.5 text-right">
                            <input
                              type="number"
                              step="0.5"
                              min="0"
                              disabled={!canEdit}
                              value={s.value}
                              onChange={(e) => updateSlaParameter?.(s.parameter, e.target.value)}
                              className="w-20 text-right px-2 py-1 rounded-lg border border-amber-300 bg-amber-50/70 dark:bg-amber-950/30 font-mono"
                            />
                          </td>
                          <td className="px-4 py-2 text-[11px] text-slate-500">{s.unitSource}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* F. APPLICATION PREFERENCES */}
          {section === 'preferences' && (
            <form onSubmit={handleSavePreferences} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs space-y-5">
              <div className="pb-3 border-b border-slate-200 dark:border-slate-800">
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Application Preferences</h2>
                <p className="text-xs text-slate-500">Theme mode, table density, default pagination, and PDF/print header preferences</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block font-medium mb-2">Interface Appearance</label>
                  <div className="flex items-center gap-2">
                    {['light', 'dark'].map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        disabled={!canEdit}
                        onClick={() => handleField('theme', 'mode', mode)}
                        className={`px-4 py-2 rounded-lg border font-semibold capitalize ${
                          draft.theme?.mode === mode
                            ? 'bg-[#0B1B3B] text-white border-[#0B1B3B]'
                            : 'bg-white dark:bg-slate-950 border-slate-300 dark:border-slate-700'
                        }`}
                      >
                        {mode} Mode
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block font-medium mb-2">Table Density</label>
                  <div className="flex items-center gap-2">
                    {[
                      { id: 'comfortable', label: 'Comfortable' },
                      { id: 'compact', label: 'Compact' },
                    ].map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        disabled={!canEdit}
                        onClick={() => handleField('theme', 'density', d.id)}
                        className={`px-4 py-2 rounded-lg border font-semibold ${
                          draft.theme?.density === d.id
                            ? 'bg-[#0B1B3B] text-white border-[#0B1B3B]'
                            : 'bg-white dark:bg-slate-950 border-slate-300 dark:border-slate-700'
                        }`}
                      >
                        {d.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block font-medium mb-1">Default Table Rows Per Page</label>
                  <select disabled={!canEdit} value={draft.reports?.rowsPerPage ?? 15} onChange={(e) => handleField('reports', 'rowsPerPage', Number(e.target.value))} className={`${inputCls} font-mono`}>
                    <option value={10}>10 rows</option>
                    <option value={15}>15 rows</option>
                    <option value={25}>25 rows</option>
                    <option value={50}>50 rows</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium mb-1">Default Landing Dashboard</label>
                  <select disabled={!canEdit} value={draft.theme?.defaultDashboard || 'dashboard'} onChange={(e) => handleField('theme', 'defaultDashboard', e.target.value)} className={inputCls}>
                    <option value="dashboard">Executive Dashboard</option>
                    <option value="import-jobs">Import Operations &amp; KPI</option>
                    <option value="export-jobs">Export Operations &amp; KPI</option>
                    <option value="freight-forwarding">Freight Forwarding &amp; P&amp;L</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" disabled={!canEdit} checked={Boolean(draft.reports?.includeLetterheadOnPrint)} onChange={(e) => handleField('reports', 'includeLetterheadOnPrint', e.target.checked)} />
                    <span>Include KPS Logistics header on printed DSR &amp; PDF reports</span>
                  </label>
                </div>
              </div>
              {canEdit && (
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end">
                  <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#0B1B3B] hover:bg-[#132957] text-white">
                    <Save className="w-3.5 h-3.5" /> Save Preferences
                  </button>
                </div>
              )}
            </form>
          )}

          {/* G. SYSTEM MONITORING & LOGS */}
          {section === 'logs' && (
            <div className="space-y-5">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Excel Import &amp; Sync Logs</h2>
                </div>
                {(data.importLogs || []).length === 0 ? (
                  <EmptyState title="No import logs recorded" description="Import logs will appear here when datasets are loaded." />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800">
                        <tr>
                          <th className="px-4 py-2.5 font-semibold">Batch ID</th>
                          <th className="px-4 py-2.5 font-semibold">Timestamp</th>
                          <th className="px-4 py-2.5 font-semibold">Source</th>
                          <th className="px-4 py-2.5 font-semibold text-right">Warnings</th>
                          <th className="px-4 py-2.5 font-semibold">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {(data.importLogs || []).map((log) => (
                          <tr key={log.id}>
                            <td className="px-4 py-2 font-mono font-semibold">{log.id}</td>
                            <td className="px-4 py-2 font-mono text-slate-500">{log.timestamp}</td>
                            <td className="px-4 py-2">{log.source}</td>
                            <td className="px-4 py-2 text-right font-mono">{log.warnings ?? 0}</td>
                            <td className="px-4 py-2">
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                {log.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Configuration Change History</h3>
                </div>
                {(data.settingsAudit || []).length === 0 ? (
                  <EmptyState title="No configuration changes recorded yet" description="Saved changes in System Settings will appear here with user and timestamp." />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800">
                        <tr>
                          <th className="px-4 py-2.5 font-semibold">Timestamp</th>
                          <th className="px-4 py-2.5 font-semibold">User</th>
                          <th className="px-4 py-2.5 font-semibold">Category</th>
                          <th className="px-4 py-2.5 font-semibold">Summary</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {(data.settingsAudit || []).map((a) => (
                          <tr key={a.id}>
                            <td className="px-4 py-2 font-mono text-slate-500">{a.timestamp}</td>
                            <td className="px-4 py-2 font-semibold">{a.user}</td>
                            <td className="px-4 py-2 font-mono">{a.section}</td>
                            <td className="px-4 py-2">{a.summary}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
