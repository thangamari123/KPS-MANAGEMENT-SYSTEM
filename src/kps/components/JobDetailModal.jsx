import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext.jsx';
import { Modal, StatusLabel } from './CommonUI.jsx';
import { formatDate, formatINR, REFERENCE_TODAY } from '../utils/formatters.js';

function InfoRow({ label, value, mono = false }) {
  return (
    <div className="flex flex-col gap-0.5 py-1.5 border-b border-slate-100 dark:border-slate-800/80 last:border-b-0">
      <span className="text-[11px] text-slate-500 dark:text-slate-400">{label}</span>
      <span className={`text-xs font-medium text-slate-900 dark:text-slate-100 ${mono ? 'font-mono tabular-nums' : ''}`}>
        {value !== null && value !== undefined && value !== '' ? value : '—'}
      </span>
    </div>
  );
}

export default function JobDetailModal() {
  const { selectedJobModal, setSelectedJobModal, data, updateJob, deleteJob, requestConfirm } = useApp();
  const [editMode, setEditMode] = useState(false);
  const [draft, setDraft] = useState({});

  useEffect(() => {
    if (selectedJobModal) {
      setDraft({
        userName: selectedJobModal.userName || '',
        customerName: selectedJobModal.customerName || '',
        billingParty: selectedJobModal.billingParty || '',
        supplierName: selectedJobModal.supplierName || '',
        mode: selectedJobModal.mode || '',
        shipmentType: selectedJobModal.shipmentType || '',
        containerSize: selectedJobModal.containerSize || '',
        manualStatus: selectedJobModal.manualStatus || '',
        docRecDate: selectedJobModal.docRecDate || '',
        jobDate: selectedJobModal.jobDate || '',
        arrivalDate: selectedJobModal.arrivalDate || '',
        boeNo: selectedJobModal.boeNo || '',
        boeDate: selectedJobModal.boeDate || '',
        oocDate: selectedJobModal.oocDate || '',
        deliveryDate: selectedJobModal.deliveryDate || '',
        sbNo: selectedJobModal.sbNo || '',
        sbDate: selectedJobModal.sbDate || '',
        leoDate: selectedJobModal.leoDate || '',
        egmNo: selectedJobModal.egmNo || '',
        egmDate: selectedJobModal.egmDate || '',
        egmStatus: selectedJobModal.egmStatus || '',
        docsToAccountsDate: selectedJobModal.docsToAccountsDate || '',
        serviceInvoiceNo: selectedJobModal.serviceInvoiceNo || '',
        serviceInvoiceDate: selectedJobModal.serviceInvoiceDate || '',
        invoiceAmount: selectedJobModal.invoiceAmount ?? '',
        docDispatchDate: selectedJobModal.docDispatchDate || '',
        buy: selectedJobModal.buy ?? '',
        sell: selectedJobModal.sell ?? '',
        remarks: selectedJobModal.remarks || '',
      });
      setEditMode(false);
    }
  }, [selectedJobModal]);

  if (!selectedJobModal) return null;

  const job = selectedJobModal;
  const isImport = job.jobType === 'Import';
  const dateFmt = data.settings.reports.dateFormat;

  const mainTatTarget = isImport
    ? data.settings.tatConfig.importTargetDays
    : data.settings.tatConfig.exportTargetDays;
  const mainTatDays = isImport ? job.importTatDays : job.exportTatDays;
  const mainTatStatus = isImport ? job.importTatStatus : job.exportTatStatus;

  const handleSave = (e) => {
    e.preventDefault();
    const patch = {
      ...draft,
      isDemoSample: Boolean(job.isDemoSample),
      buy: draft.buy !== '' ? Number(draft.buy) : null,
      sell: draft.sell !== '' ? Number(draft.sell) : null,
      invoiceAmount: draft.invoiceAmount !== '' ? Number(draft.invoiceAmount) : null,
    };
    updateJob(job.jobType, job.id, patch);
    setEditMode(false);
  };

  const handleMarkCompleted = () => {
    const today = REFERENCE_TODAY;
    const baseDate = job.jobDate || job.docRecDate || today;
    const patch = {
      isDemoSample: Boolean(job.isDemoSample),
      manualStatus: 'Completed',
      ...(isImport
        ? {
            arrivalDate: job.arrivalDate && job.arrivalDate <= today ? job.arrivalDate : baseDate,
            oocDate: job.oocDate || baseDate,
            docsToAccountsDate: job.docsToAccountsDate || today,
            serviceInvoiceDate: job.serviceInvoiceDate || today,
            serviceInvoiceNo: job.serviceInvoiceNo || `COMP/${job.jobNo || job.id}`,
          }
        : {
            docsToAccountsDate: job.docsToAccountsDate || today,
            serviceInvoiceDate: job.serviceInvoiceDate || today,
            serviceInvoiceNo: job.serviceInvoiceNo || `COMP/${job.jobNo || job.id}`,
            docDispatchDate: job.docDispatchDate || today,
          }),
    };
    updateJob(job.jobType, job.id, patch);
    setEditMode(false);
  };

  const handleDelete = () => {
    requestConfirm({
      title: `Delete ${job.jobType} Job`,
      message: `Remove Job "${job.jobNo || job.id}" (${job.customerName || 'Unknown'}) from the ${job.jobType} register? All KPIs and DSR counts will recalculate immediately.`,
      confirmLabel: 'Delete Job',
      danger: true,
      onConfirm: () => deleteJob(job.jobType, job.id),
    });
  };

  return (
    <Modal
      open={Boolean(job)}
      onClose={() => setSelectedJobModal(null)}
      title={`${job.jobNo ? `Job #${job.jobNo}` : job.id} · ${job.jobType} Record`}
      subtitle={`Source: ${isImport ? 'Import_KPI_2.0.xlsx (Sheet1)' : 'Export_KPI_2.0.xlsx (Sheet1)'}${job.sourceRow ? ` · Row ${job.sourceRow}` : ''}`}
      maxWidth="max-w-4xl"
      footer={
        <div className="w-full flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleDelete}
            className="px-3 py-2 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-md transition-colors"
          >
            Delete Record
          </button>
          <div className="flex flex-wrap items-center gap-2">
            {!editMode && job.jobStatus !== 'Completed' && (
              <button
                type="button"
                onClick={handleMarkCompleted}
                className="px-3.5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-md transition-colors"
              >
                ✓ Mark Completed
              </button>
            )}
            {!editMode ? (
              <button
                type="button"
                onClick={() => setEditMode(true)}
                className="px-3.5 py-2 text-xs font-medium text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-800 bg-blue-50/60 dark:bg-blue-950/40 rounded-md hover:bg-blue-100/70 dark:hover:bg-blue-950 transition-colors"
              >
                Edit Dates & Billing
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setEditMode(false)}
                  className="px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-md"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  className="px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors"
                >
                  Save & Recalculate
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => setSelectedJobModal(null)}
              className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      }
    >
      {editMode ? (
        <form onSubmit={handleSave} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">Executive (User Name)</label>
              <input
                value={draft.userName}
                onChange={(e) => setDraft({ ...draft, userName: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">Doc Rec Date</label>
              <input
                type="date"
                value={draft.docRecDate}
                onChange={(e) => setDraft({ ...draft, docRecDate: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">Job Date</label>
              <input
                type="date"
                value={draft.jobDate}
                onChange={(e) => setDraft({ ...draft, jobDate: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
              />
            </div>

            {isImport ? (
              <>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">Supplier</label>
                  <input
                    value={draft.supplierName}
                    onChange={(e) => setDraft({ ...draft, supplierName: e.target.value })}
                    placeholder="e.g. Royal"
                    className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">Mode</label>
                  <select
                    value={draft.mode}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        mode: e.target.value,
                        shipmentType: e.target.value === 'Air' ? 'Air' : draft.shipmentType === 'Air' ? 'FCL' : draft.shipmentType,
                        containerSize: e.target.value === 'Air' ? 'Air' : draft.containerSize === 'Air' ? "20'" : draft.containerSize,
                      })
                    }
                    className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  >
                    <option value="">Not Set</option>
                    <option value="Ocean">Ocean</option>
                    <option value="Air">Air</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">Load / Size (FCL·LCL / 20&apos;·40&apos;)</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <select
                      value={draft.shipmentType}
                      onChange={(e) => setDraft({ ...draft, shipmentType: e.target.value })}
                      className="w-full px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    >
                      <option value="">Type</option>
                      <option value="FCL">FCL</option>
                      <option value="LCL">LCL</option>
                      <option value="Air">Air</option>
                    </select>
                    <select
                      value={draft.containerSize}
                      onChange={(e) => setDraft({ ...draft, containerSize: e.target.value })}
                      className="w-full px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    >
                      <option value="">Size</option>
                      <option value="20'">20&apos;</option>
                      <option value="40'">40&apos;</option>
                      <option value="Air">Air</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">Status Override</label>
                  <select
                    value={draft.manualStatus}
                    onChange={(e) => setDraft({ ...draft, manualStatus: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  >
                    <option value="">Auto from Dates</option>
                    <option value="Completed">Completed</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Customs Pending">Customs Pending</option>
                    <option value="Delayed">Delayed</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">Vessel / Flight Arrival</label>
                  <input
                    type="date"
                    value={draft.arrivalDate}
                    onChange={(e) => setDraft({ ...draft, arrivalDate: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">BOE NO</label>
                  <input
                    value={draft.boeNo}
                    onChange={(e) => setDraft({ ...draft, boeNo: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">BOE Date</label>
                  <input
                    type="date"
                    value={draft.boeDate}
                    onChange={(e) => setDraft({ ...draft, boeDate: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">OOC Date</label>
                  <input
                    type="date"
                    value={draft.oocDate}
                    onChange={(e) => setDraft({ ...draft, oocDate: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">Delivery / Empty Return</label>
                  <input
                    type="date"
                    value={draft.deliveryDate}
                    onChange={(e) => setDraft({ ...draft, deliveryDate: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                  />
                </div>
              </>
            ) : (
              <>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">SB NO</label>
                  <input
                    value={draft.sbNo}
                    onChange={(e) => setDraft({ ...draft, sbNo: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">SB Date</label>
                  <input
                    type="date"
                    value={draft.sbDate}
                    onChange={(e) => setDraft({ ...draft, sbDate: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">LEO Date</label>
                  <input
                    type="date"
                    value={draft.leoDate}
                    onChange={(e) => setDraft({ ...draft, leoDate: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">EGM No</label>
                  <input
                    value={draft.egmNo}
                    onChange={(e) => setDraft({ ...draft, egmNo: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">EGM Status</label>
                  <input
                    value={draft.egmStatus}
                    onChange={(e) => setDraft({ ...draft, egmStatus: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
              </>
            )}

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">Docs Handed to Accounts</label>
              <input
                type="date"
                value={draft.docsToAccountsDate}
                onChange={(e) => setDraft({ ...draft, docsToAccountsDate: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">Service Invoice No</label>
              <input
                value={draft.serviceInvoiceNo}
                onChange={(e) => setDraft({ ...draft, serviceInvoiceNo: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">Service Invoice Date</label>
              <input
                type="date"
                value={draft.serviceInvoiceDate}
                onChange={(e) => setDraft({ ...draft, serviceInvoiceDate: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">Invoice Amount (₹)</label>
              <input
                type="number"
                value={draft.invoiceAmount}
                onChange={(e) => setDraft({ ...draft, invoiceAmount: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">Doc Dispatch Date</label>
              <input
                type="date"
                value={draft.docDispatchDate}
                onChange={(e) => setDraft({ ...draft, docDispatchDate: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">Buy (₹)</label>
              <input
                type="number"
                value={draft.buy}
                onChange={(e) => setDraft({ ...draft, buy: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">Sell (₹)</label>
              <input
                type="number"
                value={draft.sell}
                onChange={(e) => setDraft({ ...draft, sell: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">Remarks</label>
              <input
                value={draft.remarks}
                onChange={(e) => setDraft({ ...draft, remarks: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
          </div>
        </form>
      ) : (
        <div className="space-y-6">
          {/* Top Summary Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Operational Status</div>
              <div className="mt-1 flex items-center gap-2">
                <StatusLabel status={job.jobStatus} />
                <span className="text-[11px] text-slate-400">({job.dsrGroup})</span>
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {isImport ? 'Import TAT (BOE → A/c)' : 'Export TAT (Doc Rec → A/c)'} · Target ≤ {mainTatTarget}d
              </div>
              <div className="mt-1 flex items-center gap-2">
                <span className="text-sm font-semibold font-mono tabular-nums">
                  {mainTatDays !== null ? `${mainTatDays}d` : '—'}
                </span>
                <StatusLabel status={mainTatStatus || 'Pending'} />
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Finance TAT ({isImport ? 'A/c → Inv' : 'Inv → Dispatch'})
              </div>
              <div className="mt-1 flex items-center gap-2">
                <span className="text-sm font-semibold font-mono tabular-nums">
                  {job.financeTatDays !== null ? `${job.financeTatDays}d` : '—'}
                </span>
                <StatusLabel status={job.financeTatStatus || 'Pending'} />
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Invoice Amount (₹)</div>
              <div className="mt-1 text-sm font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {job.invoiceAmount !== null ? formatINR(job.invoiceAmount) : '—'}
              </div>
            </div>
          </div>

          {job.dataIssues && job.dataIssues.length > 0 && (
            <div className="px-3.5 py-2.5 rounded-md bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300">
              <span className="font-semibold">Source Data Notes:</span> {job.dataIssues.join('; ')}
            </div>
          )}

          {/* Details Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100 mb-2">
                {isImport ? 'Import Department & Customs' : 'Export Department & Customs'}
              </h3>
              <div>
                <InfoRow label="Job No" value={job.jobNo || '(Blank)'} mono />
                {isImport && <InfoRow label="Supplier" value={job.supplierName || '—'} />}
                {isImport && (
                  <InfoRow
                    label="Mode / Load / Container"
                    value={
                      [job.mode, job.shipmentType, job.containerSize].filter(Boolean).join(' · ') || '—'
                    }
                  />
                )}
                <InfoRow label="Executive (User Name)" value={job.userName} />
                <InfoRow label="Customer Name" value={job.customerName} />
                {isImport && <InfoRow label="Billing Party" value={job.billingParty} />}
                <InfoRow label="Doc Rec Date" value={formatDate(job.docRecDate, dateFmt)} mono />
                <InfoRow label="Job Date" value={formatDate(job.jobDate, dateFmt)} mono />
                {isImport ? (
                  <>
                    <InfoRow label="Vessel / Flight Arrival Date" value={formatDate(job.arrivalDate, dateFmt)} mono />
                    <InfoRow label="Arrival Status" value={job.arrivalStatus} />
                    <InfoRow label="BOE NO" value={job.boeNo} mono />
                    <InfoRow
                      label="BOE Date"
                      value={job.boeDate ? formatDate(job.boeDate, dateFmt) : job.boeDateNote || '—'}
                      mono
                    />
                    <InfoRow label="OOC Date" value={formatDate(job.oocDate, dateFmt)} mono />
                    <InfoRow label="Delivery / Empty Return Date" value={formatDate(job.deliveryDate, dateFmt)} mono />
                  </>
                ) : (
                  <>
                    <InfoRow label="SB NO" value={job.sbNo} mono />
                    <InfoRow label="SB Date" value={formatDate(job.sbDate, dateFmt)} mono />
                    <InfoRow label="LEO Date" value={formatDate(job.leoDate, dateFmt)} mono />
                    <InfoRow label="EGM No & Date" value={`${job.egmNo || '—'} (${job.egmDate ? formatDate(job.egmDate, dateFmt) : job.egmDateNote || '—'})`} mono />
                    <InfoRow label="EGM Status" value={job.egmStatus} />
                  </>
                )}
              </div>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100 mb-2">
                Finance, Billing & TAT Breakdown
              </h3>
              <div>
                <InfoRow label="Docs Handed Over to Accounts" value={formatDate(job.docsToAccountsDate, dateFmt)} mono />
                <InfoRow label="Service Invoice No" value={job.serviceInvoiceNo} mono />
                <InfoRow label="Service Invoice Date" value={formatDate(job.serviceInvoiceDate, dateFmt)} mono />
                <InfoRow
                  label="Invoice Amount"
                  value={job.invoiceAmount !== null ? formatINR(job.invoiceAmount) : '—'}
                  mono
                />
                <InfoRow label="Doc Dispatch Date" value={formatDate(job.docDispatchDate, dateFmt)} mono />
                <InfoRow label="Buy / Sell / Profit" value={
                  job.buy !== null || job.sell !== null
                    ? `${formatINR(job.buy || 0)} / ${formatINR(job.sell || 0)} / ${formatINR(job.profit || 0)}`
                    : 'Not entered in source sheet'
                } mono />
                <InfoRow
                  label={isImport ? 'Clearance Days (BOE → OOC)' : 'Clearance Days (SB → LEO)'}
                  value={job.clearanceDays !== null ? `${job.clearanceDays} day(s)` : '—'}
                  mono
                />
                <InfoRow
                  label="Overall TAT (Days / Status)"
                  value={
                    job.overallTatDays !== null
                      ? `${job.overallTatDays} day(s) · ${job.overallTatStatus}`
                      : job.overallTatStatus || 'Pending'
                  }
                  mono
                />
                <InfoRow label="Remarks" value={job.remarks} />
              </div>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
