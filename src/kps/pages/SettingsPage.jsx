import React, { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext.jsx';
import { PageHeader } from '../components/CommonUI.jsx';

const SECTIONS = [
  { id: 'company', label: 'Company Details' },
  { id: 'profile', label: 'User Profile' },
  { id: 'theme', label: 'Appearance & Theme' },
  { id: 'reports', label: 'Report & Table Defaults' },
  { id: 'kpiConfig', label: 'KRA Thresholds & Weights' },
  { id: 'tatConfig', label: 'Excel TAT & SLA Targets' },
];

export default function SettingsPage() {
  const { data, updateSettings, resetDemoData, requestConfirm } = useApp();
  const [section, setSection] = useState('tatConfig');
  const [draft, setDraft] = useState(data.settings);

  useEffect(() => {
    setDraft(data.settings);
  }, [data.settings]);

  const handleField = (sec, key, val) => {
    setDraft((prev) => ({
      ...prev,
      [sec]: {
        ...prev[sec],
        [key]: val,
      },
    }));
  };

  const handleKraWeight = (key, val) => {
    setDraft((prev) => ({
      ...prev,
      kpiConfig: {
        ...prev.kpiConfig,
        kraWeights: {
          ...(prev.kpiConfig.kraWeights || { tat: 0.6, amendment: 0.2, clean: 0.2 }),
          [key]: Number(val),
        },
      },
    }));
  };

  const handleSave = (e) => {
    e.preventDefault();
    const payload = { ...draft[section] };
    if (section === 'kpiConfig') {
      payload.targetMetThreshold = Number(payload.targetMetThreshold) || 90;
      payload.warningThreshold = Number(payload.warningThreshold) || 75;
      payload.goalWithinTatPct = Number(payload.goalWithinTatPct) || 95;
    }
    if (section === 'tatConfig') {
      payload.importTargetDays = Number(payload.importTargetDays) || 6;
      payload.importFinanceTargetDays = Number(payload.importFinanceTargetDays) || 2;
      payload.importOverallTargetDays = Number(payload.importOverallTargetDays) || 8;
      payload.exportTargetDays = Number(payload.exportTargetDays) || 5;
      payload.exportFinanceTargetDays = Number(payload.exportFinanceTargetDays) || 2;
      payload.exportOverallTargetDays = Number(payload.exportOverallTargetDays) || 7;
      payload.ageingAlertDays = Number(payload.ageingAlertDays) || 15;
    }
    updateSettings(section, payload);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="System Settings & Excel SLA Parameters"
        subtitle="Configure Import/Export TAT targets (Import 6/2/8d, Export 5/2/7d), KRA weights, display preferences, or restore the source CSV dataset."
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <aside className="lg:col-span-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2 h-fit">
          <nav className="space-y-0.5">
            {SECTIONS.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSection(s.id)}
                className={`w-full text-left px-3 py-2 text-xs font-medium rounded-md transition-colors ${
                  section === s.id
                    ? 'bg-[#0B1B3B] text-white dark:bg-blue-700'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {s.label}
              </button>
            ))}
          </nav>
        </aside>

        <div className="lg:col-span-9 space-y-5">
          <form
            onSubmit={handleSave}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4"
          >
            <div className="pb-3 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {SECTIONS.find((s) => s.id === section)?.label}
              </h2>
            </div>

            {section === 'company' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block font-medium mb-1">Legal Entity Name</label>
                  <input
                    value={draft.company.name}
                    onChange={(e) => handleField('company', 'name', e.target.value)}
                    className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Financial Year</label>
                  <input
                    value={draft.company.financialYear}
                    onChange={(e) => handleField('company', 'financialYear', e.target.value)}
                    className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">GSTIN</label>
                  <input
                    value={draft.company.gstin}
                    onChange={(e) => handleField('company', 'gstin', e.target.value)}
                    className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">PAN</label>
                  <input
                    value={draft.company.pan}
                    onChange={(e) => handleField('company', 'pan', e.target.value)}
                    className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Operations Email</label>
                  <input
                    type="email"
                    value={draft.company.email}
                    onChange={(e) => handleField('company', 'email', e.target.value)}
                    className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Phone</label>
                  <input
                    value={draft.company.phone}
                    onChange={(e) => handleField('company', 'phone', e.target.value)}
                    className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-medium mb-1">Registered Office Address</label>
                  <textarea
                    rows={2}
                    value={draft.company.address}
                    onChange={(e) => handleField('company', 'address', e.target.value)}
                    className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
              </div>
            )}

            {section === 'profile' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block font-medium mb-1">Full Name</label>
                  <input
                    value={draft.profile.name}
                    onChange={(e) => handleField('profile', 'name', e.target.value)}
                    className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Role / Title</label>
                  <input
                    value={draft.profile.role}
                    onChange={(e) => handleField('profile', 'role', e.target.value)}
                    className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Email</label>
                  <input
                    type="email"
                    value={draft.profile.email}
                    onChange={(e) => handleField('profile', 'email', e.target.value)}
                    className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Primary Branch</label>
                  <input
                    value={draft.profile.branch}
                    onChange={(e) => handleField('profile', 'branch', e.target.value)}
                    className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
              </div>
            )}

            {section === 'theme' && (
              <div className="space-y-4 text-xs">
                <div>
                  <label className="block font-medium mb-2">Interface Appearance</label>
                  <div className="flex items-center gap-2">
                    {['light', 'dark'].map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => handleField('theme', 'mode', mode)}
                        className={`px-4 py-2 rounded-md border font-medium capitalize ${
                          draft.theme.mode === mode
                            ? 'bg-blue-700 text-white border-blue-700'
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
                      { id: 'compact', label: 'Compact (High Density)' },
                    ].map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => handleField('theme', 'density', d.id)}
                        className={`px-4 py-2 rounded-md border font-medium ${
                          draft.theme.density === d.id
                            ? 'bg-blue-700 text-white border-blue-700'
                            : 'bg-white dark:bg-slate-950 border-slate-300 dark:border-slate-700'
                        }`}
                      >
                        {d.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {section === 'reports' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block font-medium mb-1">Date Format</label>
                  <select
                    value={draft.reports.dateFormat}
                    onChange={(e) => handleField('reports', 'dateFormat', e.target.value)}
                    className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                  >
                    <option value="DD-MMM-YYYY">DD-MMM-YYYY (30-Nov-2026)</option>
                    <option value="DD/MM/YYYY">DD/MM/YYYY (30/11/2026)</option>
                    <option value="YYYY-MM-DD">YYYY-MM-DD (2026-11-30)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium mb-1">Default Table Rows Per Page</label>
                  <select
                    value={draft.reports.rowsPerPage}
                    onChange={(e) => handleField('reports', 'rowsPerPage', Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                  >
                    <option value={10}>10 rows</option>
                    <option value={15}>15 rows</option>
                    <option value={25}>25 rows</option>
                    <option value={50}>50 rows</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(draft.reports.includeLetterheadOnPrint)}
                      onChange={(e) => handleField('reports', 'includeLetterheadOnPrint', e.target.checked)}
                    />
                    <span>Include KPS Logistics header on printed DSR &amp; PDF reports</span>
                  </label>
                </div>
              </div>
            )}

            {section === 'kpiConfig' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <div>
                  <label className="block font-medium mb-1">Within-TAT Goal (%)</label>
                  <input
                    type="number"
                    min="50"
                    max="100"
                    value={draft.kpiConfig.goalWithinTatPct ?? 95}
                    onChange={(e) => handleField('kpiConfig', 'goalWithinTatPct', e.target.value)}
                    className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">&quot;Excellent&quot; KRA Threshold (%)</label>
                  <input
                    type="number"
                    min="50"
                    max="100"
                    value={draft.kpiConfig.targetMetThreshold}
                    onChange={(e) => handleField('kpiConfig', 'targetMetThreshold', e.target.value)}
                    className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">&quot;Good&quot; Minimum (%)</label>
                  <input
                    type="number"
                    min="30"
                    max="95"
                    value={draft.kpiConfig.warningThreshold}
                    onChange={(e) => handleField('kpiConfig', 'warningThreshold', e.target.value)}
                    className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Weight: Within TAT (Default 0.60)</label>
                  <input
                    type="number"
                    step="0.05"
                    value={draft.kpiConfig.kraWeights?.tat ?? 0.6}
                    onChange={(e) => handleKraWeight('tat', e.target.value)}
                    className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Weight: Amendment-Free (0.20)</label>
                  <input
                    type="number"
                    step="0.05"
                    value={draft.kpiConfig.kraWeights?.amendment ?? 0.2}
                    onChange={(e) => handleKraWeight('amendment', e.target.value)}
                    className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Weight: Clean Data (0.20)</label>
                  <input
                    type="number"
                    step="0.05"
                    value={draft.kpiConfig.kraWeights?.clean ?? 0.2}
                    onChange={(e) => handleKraWeight('clean', e.target.value)}
                    className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                  />
                </div>
              </div>
            )}

            {section === 'tatConfig' && (
              <div className="space-y-4 text-xs">
                <p className="text-slate-500 dark:text-slate-400">
                  Values map directly to <span className="font-mono">KPI_Dashboard_077f902a.csv</span> (Import) and <span className="font-mono">KPI_Dashboard_a680a937.csv</span> (Export). Updating targets immediately recalculates Within TAT / Delayed statuses across all jobs.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block font-medium mb-1">Import Ops TAT Target (Days)</label>
                    <input
                      type="number"
                      min="1"
                      max="30"
                      value={draft.tatConfig.importTargetDays}
                      onChange={(e) => handleField('tatConfig', 'importTargetDays', e.target.value)}
                      className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">Import Finance TAT Target (Days)</label>
                    <input
                      type="number"
                      min="1"
                      max="15"
                      value={draft.tatConfig.importFinanceTargetDays}
                      onChange={(e) => handleField('tatConfig', 'importFinanceTargetDays', e.target.value)}
                      className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">Import Overall TAT Target (Days)</label>
                    <input
                      type="number"
                      min="1"
                      max="45"
                      value={draft.tatConfig.importOverallTargetDays}
                      onChange={(e) => handleField('tatConfig', 'importOverallTargetDays', e.target.value)}
                      className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">Export Ops TAT Target (Days)</label>
                    <input
                      type="number"
                      min="1"
                      max="30"
                      value={draft.tatConfig.exportTargetDays}
                      onChange={(e) => handleField('tatConfig', 'exportTargetDays', e.target.value)}
                      className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">Export Finance TAT Target (Days)</label>
                    <input
                      type="number"
                      min="1"
                      max="15"
                      value={draft.tatConfig.exportFinanceTargetDays}
                      onChange={(e) => handleField('tatConfig', 'exportFinanceTargetDays', e.target.value)}
                      className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">Export Overall TAT Target (Days)</label>
                    <input
                      type="number"
                      min="1"
                      max="45"
                      value={draft.tatConfig.exportOverallTargetDays}
                      onChange={(e) => handleField('tatConfig', 'exportOverallTargetDays', e.target.value)}
                      className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">Open Job Ageing Alert (Days)</label>
                    <input
                      type="number"
                      min="1"
                      max="90"
                      value={draft.tatConfig.ageingAlertDays}
                      onChange={(e) => handleField('tatConfig', 'ageingAlertDays', e.target.value)}
                      className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                    />
                  </div>
                </div>
              </div>
            )}

            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex justify-end">
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md"
              >
                Save Settings
              </button>
            </div>
          </form>

          {/* Restore Excel Source Dataset */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Restore Uploaded Excel CSV Dataset</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Restores the clean Excel-backed dataset: 300 Import jobs, 1,339 Export jobs, 33 FF Master jobs, 102 Purchase &amp; Sales lines, 293 Pricing inquiries, and default TAT/KRA settings.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                requestConfirm({
                  title: 'Restore Original Excel CSV Dataset',
                  message:
                    'This will overwrite local edits and custom CSV uploads in localStorage, restoring the uploaded KPS Excel CSV dataset. Continue?',
                  confirmLabel: 'Restore Excel Data',
                  danger: true,
                  onConfirm: resetDemoData,
                })
              }
              className="px-4 py-2 text-xs font-medium text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800 bg-rose-50/70 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-950 rounded-md whitespace-nowrap shrink-0"
            >
              Restore Dataset
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
