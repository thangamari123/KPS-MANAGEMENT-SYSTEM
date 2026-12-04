// E-Royal & External Backend Compatible Data Adapter Layer
// Separates UI components from raw storage / API sources.
// Supports loading, ready, empty, and error states without exposing credentials or fabricating endpoints.
import {
  DEFAULT_FF_TAT_LIMITS,
  computeEnrichedFfJobs,
  computePurchaseSaleLinesWithValidation,
} from '../utils/ffCalculations.js';

export const INTEGRATION_CAPABILITY_MANIFEST = {
  adapterMode: 'local-browser-store',
  eroyalApi: {
    connected: false,
    statusLabel: 'Awaiting Configuration',
    configuredEndpoint: null, // Intentionally null until KPS provides verified E-Royal API specification
    note: 'E-Royal API base URL, authentication scheme, and payload schema must be supplied before enabling live HTTP sync.',
  },
  tallyBridge: {
    connected: false,
    statusLabel: 'Awaiting Configuration',
    note: 'Receivables, Payables, BRS, On-Account, TDS, and Cheque ledgers await Tally ERP / bank feed middleware.',
  },
  transportWorkbook: {
    connected: false,
    statusLabel: 'Source Missing (Using Labeled Demo Fleet)',
    note: 'KPS Transport KPI.xlsx was absent from uploaded files; Transport Dashboard runs on 15 clearly labeled sample vehicles.',
  },
  doDepositModule: {
    connected: false,
    statusLabel: 'Illustrative Sample Ledger',
    note: 'DO Deposit amounts/statuses require Shipping Line deposit tracking integration or dedicated register.',
  },
};

export function createAdapterEnvelope({ data, isDemoSample = false, sourceLabel = '', error = null }) {
  if (error) {
    return { status: 'error', data: null, isDemoSample, sourceLabel, error };
  }
  if (!data || (Array.isArray(data) && data.length === 0)) {
    return { status: 'empty', data: data ?? [], isDemoSample, sourceLabel, error: null };
  }
  return { status: 'ready', data, isDemoSample, sourceLabel, error: null };
}

export function getEgmErrorMeaning(code, isSampleRow = false, sampleMeaning = '') {
  if (isSampleRow && sampleMeaning) return sampleMeaning;
  if (!code) return 'No EGM status recorded';
  const upper = String(code).trim().toUpperCase();
  if (upper === 'EGM' || upper === 'HIST' || upper === 'SCROLL_IN') {
    return 'EGM filed / completed in register (No active error)';
  }
  return 'Source CSV contains code only — official ICEGATE error meaning pending business confirmation';
}


export const EROYAL_SYNC_RULES = [
  { id: 'ER-R1', rule: 'Duplicate Prevention', detail: 'Jobs deduplicate strictly on normalized Job Number + Segment / Department key; existing jobs update in place.' },
  { id: 'ER-R2', rule: 'Stable Source Identifiers', detail: 'Retain immutable sourceSystem ("E-Royal") and external sourceId alongside internal KPS job records.' },
  { id: 'ER-R3', rule: 'Source Reference Tracking', detail: 'Preserve original BOE No, SB No, BL/HBL/AWB No, and last modified timestamp per record.' },
  { id: 'ER-R4', rule: 'Incremental Synchronization', detail: 'Poll delta records using high-watermark updatedAt / E-Royal sync cursor once endpoint credentials are configured.' },
  { id: 'ER-R5', rule: 'Timestamp Audit Trail', detail: 'Persist Last Sync Attempt and Last Successful Sync timestamps separately from job event dates.' },
  { id: 'ER-R6', rule: 'Failed Record Quarantine', detail: 'Records missing Job Number, invalid dates, or schema mismatches enter the Unmatched/Error queue without halting batch sync.' },
];

export const EROYAL_FIELD_MAPPING = [
  { eroyalField: 'Job Number', kpsTarget: 'jobNo (Primary Key)', module: 'Import / Export / FF Master', rule: 'Unique source identifier; prevents duplicate jobs', status: 'Mapped (CSV Baseline)' },
  { eroyalField: 'Job Date', kpsTarget: 'jobDate / jobRefDate', module: 'Master Data / DSR', rule: 'ISO YYYY-MM-DD normalized date', status: 'Mapped (CSV Baseline)' },
  { eroyalField: 'Import / Export', kpsTarget: 'jobType / impExp', module: 'CHA & FF Registers', rule: 'Enumerated: Import | Export', status: 'Mapped (CSV Baseline)' },
  { eroyalField: 'Customer', kpsTarget: 'customerName', module: 'Customer-wise DSR', rule: 'Preserves exact entity (e.g., TVS, FWD)', status: 'Mapped (CSV Baseline)' },
  { eroyalField: 'Shipper', kpsTarget: 'shipper / customerName', module: 'Export & FF Master', rule: 'Exporter / Shipper dimension filter', status: 'Mapped (CSV Baseline)' },
  { eroyalField: 'Consignee', kpsTarget: 'consignee / consigneeSupplier', module: 'Import & FF Master', rule: 'Importer / Consignee dimension filter', status: 'Mapped (CSV Baseline)' },
  { eroyalField: 'Billing Party', kpsTarget: 'billingParty / effectiveBillingParty', module: 'Billing Party-wise DSR', rule: 'Defaults to Customer when blank; links multi-customer accounts', status: 'Mapped (CSV Baseline)' },
  { eroyalField: 'Shipment Mode', kpsTarget: 'mode (Ocean / Air)', module: 'Import / Export / FF', rule: 'Separates Sea (Ocean) vs Air volume', status: 'Mapped (CSV / Awaits Live)' },
  { eroyalField: 'Shipment Type', kpsTarget: 'shipmentType / segment', module: 'FF Master / CHA', rule: 'FCL / LCL / Air / Courier classification', status: 'Mapped (CSV Baseline)' },
  { eroyalField: 'BL / HBL / AWB Number', kpsTarget: 'blAwbNo / hblNo / mblNo / boeNo / sbNo', module: 'DSR & Job Register', rule: 'Transport document reference retained', status: 'Mapped (CSV Baseline)' },
  { eroyalField: 'Vessel / Flight', kpsTarget: 'vesselFlight / vesselVoyage', module: 'DSR & Import/Export', rule: 'Carrier / voyage identification', status: 'Mapped (CSV / Awaits Live)' },
  { eroyalField: 'ETD', kpsTarget: 'etd', module: 'FF & Export DSR', rule: 'Estimated Time of Departure', status: 'Mapped (FF CSV / Awaits CHA)' },
  { eroyalField: 'ETA', kpsTarget: 'eta / arrivalDate', module: 'FF & Import DSR', rule: 'Drives Arrived vs Yet to Arrive split', status: 'Mapped (CSV Baseline)' },
  { eroyalField: 'Arrival / Departure Status', kpsTarget: 'arrivalSailingStatus / arrived', module: 'Import & DSR', rule: 'Derived from ETA / Arrival Date', status: 'Mapped (CSV Baseline)' },
  { eroyalField: 'Job Status', kpsTarget: 'jobStatus / shipmentStage', module: 'Executive Dashboard & DSR', rule: 'Live / Completed / Operational Stage', status: 'Mapped (CSV Baseline)' },
  { eroyalField: 'TAT Status', kpsTarget: 'importTatStatus / exportTatStatus / tatStatus', module: 'KPI/KRA & Dashboards', rule: 'Calculated against configurable SLA limits', status: 'Mapped (Calculated)' },
  { eroyalField: 'Billing Status', kpsTarget: 'billingStatus / serviceInvoiceNo', module: 'Executive, Finance & DSR', rule: 'Not Billed / Partly Billed / Billed / Completed', status: 'Mapped (CSV + Tally Ready)' },
];

export const TALLY_FIELD_MAPPING = [
  { tallyEntity: 'Sales Invoices', kpsTarget: 'purchaseSales (type: Sale)', module: 'Sales Register & FF P&L', status: 'CSV Seed (FF) / Awaiting Configuration' },
  { tallyEntity: 'Purchase Bills', kpsTarget: 'purchaseSales (type: Purchase)', module: 'Purchase Register & FF P&L', status: 'CSV Seed (FF) / Awaiting Configuration' },
  { tallyEntity: 'Voucher Numbers', kpsTarget: 'billNo / serviceInvoiceNo', module: 'Purchase & Sales / Reports', status: 'CSV Seed / Awaiting Configuration' },
  { tallyEntity: 'Transaction Dates', kpsTarget: 'billDate / serviceInvoiceDate', module: 'Monthly Summary & Finance', status: 'CSV Seed / Awaiting Configuration' },
  { tallyEntity: 'Customer / Vendor', kpsTarget: 'vendorCustomer / customerName', module: 'Financial Dashboard & P&L', status: 'CSV Seed / Awaiting Configuration' },
  { tallyEntity: 'Billing Party', kpsTarget: 'effectiveBillingParty / billingParty', module: 'Billing Party DSR & AR', status: 'Mapped via Job No Join' },
  { tallyEntity: 'Ledger', kpsTarget: 'book / chargeHead', module: 'FF Purchase & Sales (KPS WW / KPS & Co)', status: 'CSV Seed (FF) / Awaiting Configuration' },
  { tallyEntity: 'Taxable Amount', kpsTarget: 'netAmount / saleNet / purNet', module: 'Job P&L & GST Report', status: 'CSV Seed (FF) / Awaiting Configuration' },
  { tallyEntity: 'GST', kpsTarget: 'gstApplied / saleGst / purGst', module: 'GST Payables & Job P&L', status: 'CSV Seed (FF) / Awaiting Configuration' },
  { tallyEntity: 'Total Amount', kpsTarget: 'total / saleTotal / purTotal', module: 'Sales & Purchase Registers', status: 'CSV Seed (FF) / Awaiting Configuration' },
  { tallyEntity: 'Receivables', kpsTarget: 'FinancialDashboard (Receivables)', module: 'Financial Dashboard & Aging Report', status: 'Awaiting Configuration' },
  { tallyEntity: 'Payables', kpsTarget: 'FinancialDashboard (Payables)', module: 'Financial Dashboard & Vendor Report', status: 'Awaiting Configuration' },
  { tallyEntity: 'Payment Status', kpsTarget: 'lineStatus / settlementStatus', module: 'Cheque Tracker / BRS / On-Account', status: 'Awaiting Configuration' },
  { tallyEntity: 'Outstanding Amount', kpsTarget: 'outstandingAmount', module: 'Receivables / Payables / Executive KPI', status: 'Awaiting Configuration' },
];

export function computeIntegrationHealthState(data) {
  const imp = data?.importJobs || [];
  const exp = data?.exportJobs || [];
  const ff = data?.ffJobs || [];
  const ps = data?.purchaseSales || [];
  const audit = data?.sourceAudit || {};

  const ffJobSet = new Set(ff.map((j) => String(j.jobNo || '').trim().toUpperCase()).filter(Boolean));
  const unmatchedPs = ps.filter((l) => !ffJobSet.has(String(l.jobNo || '').trim().toUpperCase())).length;

  const billKeys = new Map();
  let duplicatePs = 0;
  ps.forEach((l) => {
    const key = `${l.type || ''}|${String(l.billNo || '').trim().toUpperCase()}|${String(l.jobNo || '').trim().toUpperCase()}|${l.netAmount || 0}`;
    if (l.billNo && billKeys.has(key)) duplicatePs += 1;
    else billKeys.set(key, true);
  });

  const dateIssues = [...imp, ...exp].filter((j) => j.hasDateError).length;
  const dedupMerged = (audit.counts?.importDuplicatesSkipped || 0) + (audit.counts?.exportDuplicatesSkipped || 0);

  return {
    eroyal: {
      connectionStatus: 'Awaiting Configuration',
      lastSuccessfulSync: 'Not Connected',
      lastSyncAttempt: 'Not Attempted (API Credentials Pending)',
      recordsReceived: 0,
      newRecords: 0,
      updatedRecords: 0,
      duplicateRecords: dedupMerged,
      failedRecords: 0,
      unmatchedRecords: dateIssues,
      localBaselineJobs: imp.length + exp.length + ff.length,
      errorDetails: 'Official E-Royal ERP API endpoint URL, schema specification, and bearer/API credentials not yet provided.',
    },
    tally: {
      connectionStatus: 'Awaiting Configuration',
      lastSync: 'Not Connected',
      importedTransactions: 0,
      updatedTransactions: 0,
      unmatchedTransactions: unmatchedPs,
      duplicateTransactions: duplicatePs,
      failedTransactions: 0,
      localBaselineLines: ps.length,
      errorDetails: 'Official Tally XML / ODBC port host details and ledger mapping credentials awaited.',
    },
  };
}

/**
 * Shared single source of truth for DSR tracking across Import, Export, and General DSR views.
 * Deduplicates normalized jobs by Job Number and preserves actual classification fields without fabricating data.
 */
export function buildUnifiedDsrJobs({
  computedImportJobs = [],
  computedExportJobs = [],
  ffJobs = [],
  purchaseSales = [],
  jobIndirectExpenses = [],
  slaParameters = [],
  ffTatLimits = DEFAULT_FF_TAT_LIMITS,
  refToday = '2026-11-30',
} = {}) {
  const validatedLines = computePurchaseSaleLinesWithValidation(ffJobs, purchaseSales, 0.18);
  const enrichedFf = computeEnrichedFfJobs(
    ffJobs,
    validatedLines,
    jobIndirectExpenses,
    slaParameters,
    ffTatLimits || DEFAULT_FF_TAT_LIMITS,
    refToday
  );

  const seenJobNos = new Set();
  const out = [];

  const pushUnique = (rec) => {
    const normKey = `${rec.sourceScope}|${String(rec.jobNo || rec.id).trim().toUpperCase()}`;
    const jobKey = String(rec.jobNo || '').trim().toUpperCase();
    if (jobKey && seenJobNos.has(jobKey)) return;
    if (jobKey) seenJobNos.add(jobKey);
    out.push({ ...rec, _uniqueKey: normKey });
  };

  computedImportJobs.forEach((j) => {
    const customerName = (j.customerName || '(Blank)').trim();
    const billingParty = (j.billingParty || customerName || '(Blank)').trim();
    const tatStatus =
      j.isCompleted
        ? 'Completed'
        : j.jobTatStatus && j.jobTatStatus !== '—'
        ? j.jobTatStatus
        : j.importTatStatus && j.importTatStatus !== '—'
        ? j.importTatStatus
        : 'Pending';
    const billingStatus = j.serviceInvoiceDate
      ? j.docDispatchDate
        ? 'Billing Completed'
        : 'Billed (Disp Pending)'
      : 'Not Billed';
    const arrivalDepartureStatus = j.arrived ? 'Arrived' : 'Yet to Arrive';
    const isOutOfTat = j.primaryCategory
      ? j.primaryCategory === 'Out of TAT'
      : !j.isCompleted && (tatStatus === 'Delayed' || tatStatus === 'Out of TAT');

    const pending = [];
    if (isOutOfTat) pending.push('TAT Breached');
    if (!j.arrived) pending.push('Yet to Arrive');
    if (!j.serviceInvoiceDate) pending.push('Unbilled');
    else if (!j.docDispatchDate) pending.push('Doc Dispatch Pending');

    pushUnique({
      id: j.id,
      rawRecord: j,
      ffRecord: null,
      sourceScope: 'Import CHA',
      jobNo: j.jobNo || '(Blank)',
      jobDate: j.jobDate || j.docRecDate || '',
      jobRefDate: j.jobRefDate || j.jobDate || j.docRecDate || '',
      impExp: String(j.jobType || '').trim() || 'Import',
      mode: j.mode || '',
      shipmentType: j.shipmentType || j.containerType || 'Import CHA',
      customerName,
      consignee: j.consignee || customerName,
      consigneeShipper: j.supplierName || j.consignee || customerName,
      billingParty,
      hblNo: j.hblNo || j.blNo || j.blAwbNo || '',
      mblNo: j.mblNo || j.mawbNo || '',
      boeNo: j.boeNo || '',
      boeDate: j.boeDate || '',
      sbNo: '',
      sbDate: '',
      egmStatus: '',
      pol: j.pol || '',
      pod: j.pod || '',
      linerAirline: j.linerAirline || j.shippingLine || '',
      vesselFlight: j.vesselVoyage || j.vesselFlight || '',
      etd: j.etd || '',
      eta: j.eta || j.arrivalDate || '',
      arrivalDate: j.arrivalDate || '',
      docRecDate: j.docRecDate || '',
      docsToAccountsDate: j.docsToAccountsDate || '',
      oocDate: j.oocDate || '',
      deliveryDate: j.deliveryDate || '',
      leoDate: '',
      shipmentDetails: j.boeNo ? `BOE ${j.boeNo}` : j.blNo || 'Import Clearance',
      currentStatus: j.jobStatus || 'In Progress',
      arrivalDepartureStatus,
      tatStatus,
      billingStatus,
      serviceInvoiceNo: j.serviceInvoiceNo || '',
      serviceInvoiceDate: j.serviceInvoiceDate || '',
      invoiceAmount: j.invoiceAmount ?? null,
      remarks: j.remarks || '',
      lastUpdated:
        j.docDispatchDate ||
        j.serviceInvoiceDate ||
        j.docsToAccountsDate ||
        j.oocDate ||
        j.arrivalDate ||
        j.jobRefDate ||
        j.jobDate ||
        '',
      pendingActions: pending.length ? pending.join(' · ') : 'Completed',
      isLive: j.dsrGroup === 'Live',
      isOutOfTat,
      isUnbilled: !j.serviceInvoiceDate,
    });
  });

  computedExportJobs.forEach((j) => {
    const customerName = (j.customerName || '(Blank)').trim();
    const billingParty = (j.billingParty || customerName || '(Blank)').trim();
    const tatStatus =
      j.isCompleted
        ? 'Completed'
        : j.jobTatStatus && j.jobTatStatus !== '—'
        ? j.jobTatStatus
        : j.overallTatStatus && j.overallTatStatus !== '—'
        ? j.overallTatStatus
        : j.exportTatStatus && j.exportTatStatus !== '—'
        ? j.exportTatStatus
        : 'Pending';
    const billingStatus = j.serviceInvoiceDate
      ? j.docDispatchDate
        ? 'Billing Completed'
        : 'Billed (Disp Pending)'
      : 'Not Billed';
    const arrivalDepartureStatus = j.leoDate ? 'LEO / Departed' : j.sbNo ? 'SB Filed / Gate-in' : 'Pre-Shipment';
    const isOutOfTat = j.primaryCategory
      ? j.primaryCategory === 'Out of TAT'
      : !j.isCompleted && (tatStatus === 'Delayed' || tatStatus === 'Out of TAT');

    const pending = [];
    if (isOutOfTat) pending.push('TAT Breached');
    if (!j.leoDate) pending.push('LEO Pending');
    if (!j.serviceInvoiceDate) pending.push('Unbilled');
    else if (!j.docDispatchDate) pending.push('Doc Dispatch Pending');

    pushUnique({
      id: j.id,
      rawRecord: j,
      ffRecord: null,
      sourceScope: 'Export CHA',
      jobNo: j.jobNo || '(Blank)',
      jobDate: j.jobDate || j.docRecDate || '',
      jobRefDate: j.jobRefDate || j.jobDate || j.docRecDate || '',
      impExp: String(j.jobType || '').trim() || 'Export',
      mode: j.mode || '',
      shipmentType: j.shipmentType || j.containerType || 'Export CHA',
      customerName,
      consignee: j.consignee || '',
      consigneeShipper: j.consignee || j.shipper || customerName,
      billingParty,
      hblNo: j.hblNo || j.blNo || j.blAwbNo || '',
      mblNo: j.mblNo || j.mawbNo || '',
      boeNo: '',
      boeDate: '',
      sbNo: j.sbNo || '',
      sbDate: j.sbDate || '',
      egmStatus: j.egmStatus || '',
      pol: j.pol || '',
      pod: j.pod || '',
      linerAirline: j.linerAirline || j.shippingLine || '',
      vesselFlight: j.vesselVoyage || j.vesselFlight || '',
      etd: j.etd || j.leoDate || j.sbDate || '',
      eta: j.eta || '',
      arrivalDate: '',
      oocDate: '',
      deliveryDate: '',
      leoDate: j.leoDate || '',
      docDispatchDate: j.docDispatchDate || '',
      docsToAccountsDate: j.docsToAccountsDate || '',
      shipmentDetails: j.sbNo ? `SB ${j.sbNo}` : 'Export Clearance',
      currentStatus: j.jobStatus || j.lifecycleStatus || 'Live',
      arrivalDepartureStatus,
      tatStatus,
      billingStatus,
      serviceInvoiceNo: j.serviceInvoiceNo || '',
      serviceInvoiceDate: j.serviceInvoiceDate || '',
      invoiceAmount: j.invoiceAmount ?? null,
      remarks: j.remarks || '',
      lastUpdated:
        j.docDispatchDate ||
        j.serviceInvoiceDate ||
        j.docsToAccountsDate ||
        j.leoDate ||
        j.sbDate ||
        j.jobRefDate ||
        '',
      pendingActions: pending.length ? pending.join(' · ') : 'Completed',
      isLive: j.dsrGroup === 'Live',
      isOutOfTat,
      isUnbilled: !j.serviceInvoiceNo,
    });
  });

  enrichedFf.forEach((f) => {
    const customerName = (f.customerName || '(Blank)').trim();
    const billingParty = (f.effectiveBillingParty || f.billingParty || customerName || '(Blank)').trim();
    const impExp = String(f.segment || '').toLowerCase().includes('import') ? 'Import' : 'Export';
    const mode = String(f.segment || '').toLowerCase().includes('air') ? 'Air' : 'Ocean';
    const pending = [];
    if (f.tatStatus === 'Out of TAT') pending.push('Out of TAT');
    if (f.jobStatus === 'Open') pending.push(f.shipmentStage || 'In Transit');
    if (f.billingStatus === 'Not Billed') pending.push('Unbilled');

    pushUnique({
      id: `ff-${f.id || f.jobNo}`,
      rawRecord: null,
      ffRecord: f,
      sourceScope: 'Freight Forwarding',
      jobNo: f.jobNo || '(Blank)',
      jobDate: f.jobDate || '',
      jobRefDate: f.jobDate || f.etd || f.eta || '',
      impExp,
      mode,
      shipmentType: f.containerType || f.segment || 'Freight Forwarding',
      customerName,
      consignee: f.consigneeSupplier || '',
      consigneeShipper: f.consigneeSupplier || customerName,
      billingParty,
      hblNo: f.hblNo || '',
      mblNo: f.mblNo || '',
      boeNo: '',
      boeDate: '',
      sbNo: '',
      sbDate: '',
      egmStatus: '',
      pol: f.pol || '',
      pod: f.pod || '',
      linerAirline: f.linerAirline || '',
      vesselFlight: f.vesselVoyage || '',
      etd: f.etd || '',
      eta: f.eta || '',
      arrivalDate: f.ata || f.eta || '',
      docRecDate: f.bookingRecAt ? String(f.bookingRecAt).slice(0, 10) : '',
      docsToAccountsDate: '',
      oocDate: '',
      deliveryDate: f.deliveryDate || '',
      leoDate: f.atd || '',
      docDispatchDate: f.fileClosedDate || '',
      shipmentDetails: [f.hblNo || f.mblNo, f.pol && f.pod ? `${f.pol}→${f.pod}` : ''].filter(Boolean).join(' · ') || f.segment,
      currentStatus: f.jobStatus || 'Open',
      arrivalDepartureStatus: f.arrivalSailingStatus || '—',
      tatStatus: f.tatStatus || 'Pending',
      billingStatus: f.billingStatus || 'Not Billed',
      serviceInvoiceNo: '',
      serviceInvoiceDate: f.invoiceIssuedAt || '',
      invoiceAmount: f.saleTotal ?? null,
      remarks: f.jobRemarks || f.billingRemarks || f.kpiRemarks || '',
      lastUpdated: f.eta || f.etd || f.jobDate || '',
      pendingActions: pending.length ? pending.join(' · ') : 'Completed',
      isLive: f.jobStatus === 'Open',
      isOutOfTat: f.tatStatus === 'Out of TAT',
      isUnbilled: f.billingStatus === 'Not Billed',
    });
  });

  return out;
}
