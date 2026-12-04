// Dedicated Calculation & Validation Engine for KPS-FF-Master Sheet.xlsx
// Strict adherence to Excel formulas, consolidation, GST 3-step precedence, SLA thresholds, and 5-band incentives.

export const FY_MONTHS = [
  { key: '2026-04', label: 'Apr-26', fullLabel: 'Apr 2026', quarter: 'Q1' },
  { key: '2026-05', label: 'May-26', fullLabel: 'May 2026', quarter: 'Q1' },
  { key: '2026-06', label: 'Jun-26', fullLabel: 'Jun 2026', quarter: 'Q1' },
  { key: '2026-07', label: 'Jul-26', fullLabel: 'Jul 2026', quarter: 'Q2' },
  { key: '2026-08', label: 'Aug-26', fullLabel: 'Aug 2026', quarter: 'Q2' },
  { key: '2026-09', label: 'Sep-26', fullLabel: 'Sep 2026', quarter: 'Q2' },
  { key: '2026-10', label: 'Oct-26', fullLabel: 'Oct 2026', quarter: 'Q3' },
  { key: '2026-11', label: 'Nov-26', fullLabel: 'Nov 2026', quarter: 'Q3' },
  { key: '2026-12', label: 'Dec-26', fullLabel: 'Dec 2026', quarter: 'Q3' },
  { key: '2027-01', label: 'Jan-27', fullLabel: 'Jan 2027', quarter: 'Q4' },
  { key: '2027-02', label: 'Feb-27', fullLabel: 'Feb 2027', quarter: 'Q4' },
  { key: '2027-03', label: 'Mar-27', fullLabel: 'Mar 2027', quarter: 'Q4' },
];

export const FF_PERIOD_OPTIONS = [
  { id: 'FY_TO_DATE', label: 'FY to date (01-Apr-26 to 30-Nov-26)' },
  { id: 'FULL_FY', label: 'Full FY 2026-27 (01-Apr-26 to 31-Mar-27)' },
  { id: 'Q1', label: 'Q1 (Apr–Jun 2026)' },
  { id: 'Q2', label: 'Q2 (Jul–Sep 2026)' },
  { id: 'Q3', label: 'Q3 (Oct–Dec 2026)' },
  { id: 'Q4', label: 'Q4 (Jan–Mar 2027)' },
  ...FY_MONTHS.map((m) => ({ id: m.key, label: m.fullLabel })),
];

export const DEFAULT_FF_TAT_LIMITS = {
  'Sea Export': 2,
  'Air Export': 1,
  'Sea Import': 5,
  'Air Import': 3,
};

export const FF_SHIPMENT_CATEGORIES = ['Sea Import', 'Sea Export', 'Air Import', 'Air Export'];

export const FF_CATEGORY_COLORS = {
  'Sea Import': {
    hex: '#2563EB',
    label: 'Blue',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800',
    dotClass: 'bg-[#2563EB]',
    textClass: 'text-[#2563EB] dark:text-blue-400',
  },
  'Sea Export': {
    hex: '#0D9488',
    label: 'Teal',
    badgeClass: 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-800',
    dotClass: 'bg-[#0D9488]',
    textClass: 'text-[#0D9488] dark:text-teal-400',
  },
  'Air Import': {
    hex: '#EA580C',
    label: 'Orange',
    badgeClass: 'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/50 dark:text-orange-300 dark:border-orange-800',
    dotClass: 'bg-[#EA580C]',
    textClass: 'text-[#EA580C] dark:text-orange-400',
  },
  'Air Export': {
    hex: '#7C3AED',
    label: 'Purple',
    badgeClass: 'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/50 dark:text-violet-300 dark:border-violet-800',
    dotClass: 'bg-[#7C3AED]',
    textClass: 'text-[#7C3AED] dark:text-violet-400',
  },
};

export const DEFAULT_FF_INCENTIVE_BANDS = [
  {
    scoreRange: '95% and above',
    performance: 'Excellent',
    payoutPct: 1.2,
    recommendation: 'Full incentive plus performance bonus',
    minScore: 0.95,
  },
  {
    scoreRange: '85% to 94.99%',
    performance: 'Good',
    payoutPct: 1.0,
    recommendation: 'Full incentive',
    minScore: 0.85,
  },
  {
    scoreRange: '70% to 84.99%',
    performance: 'Average',
    payoutPct: 0.8,
    recommendation: 'Partial incentive',
    minScore: 0.7,
  },
  {
    scoreRange: '60% to 69.99%',
    performance: 'Below Standard',
    payoutPct: 0.5,
    recommendation: 'Management review required',
    minScore: 0.6,
  },
  {
    scoreRange: 'Below 60%',
    performance: 'Needs Improvement',
    payoutPct: 0,
    recommendation: 'No incentive / corrective action',
    minScore: 0,
  },
];

export const FF_KRA_GUIDE = [
  {
    team: 'Pricing & Procurement Team',
    dept: 'Pricing',
    objective: 'Negotiate optimal ocean/air freight rates and secure space allocation with liners/airlines',
    focus: 'Margin optimization, space guarantee, contract compliance, quick quote turnaround time',
  },
  {
    team: 'Sales / Business Development (BD)',
    dept: 'Sales',
    objective: 'Acquire new clients and secure freight volume across sea and air routes',
    focus: 'Revenue/volume targets, gross profit per TEU/CBM, client acquisition, retention rate',
  },
  {
    team: 'Customer Service / Key Account Manager (KAM)',
    dept: 'Customer Service',
    objective: 'Act as single point of contact for clients; manage order booking and operational visibility',
    focus: '30-min response time, milestone tracking updates, issue resolution, customer CSAT',
  },
  {
    team: 'Documentation & Ocean/Air Operations Team',
    dept: 'Operations',
    objective: 'Issue House Bill of Lading (HBL) / Air Waybill (HAWB), file ISF/AMS, and submit SI to carrier',
    focus: 'Zero-error BL/AWB draft, on-time SI submission, pre-alert generation within 24h of sailing',
  },
];

export const FF_SHIPMENT_STAGES = [
  'Open – no milestones',
  'Inquiry',
  'Quoted',
  'Booking Received',
  'Booking Confirmed',
  'Gated-in',
  'Departed',
  'Arrived',
  'Delivered',
  'POD Received',
  'Closed / File Closed',
];

function diffCalendarDays(startIso, endIso) {
  if (!startIso || !endIso) return null;
  const s = String(startIso).slice(0, 10);
  const e = String(endIso).slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || !/^\d{4}-\d{2}-\d{2}$/.test(e)) return null;
  const t1 = Date.parse(`${s}T00:00:00Z`);
  const t2 = Date.parse(`${e}T00:00:00Z`);
  if (Number.isNaN(t1) || Number.isNaN(t2)) return null;
  return Math.round((t2 - t1) / 86400000);
}

function diffHours(startDt, endDt) {
  if (!startDt || !endDt) return null;
  const t1 = Date.parse(String(startDt).replace(' ', 'T'));
  const t2 = Date.parse(String(endDt).replace(' ', 'T'));
  if (Number.isNaN(t1) || Number.isNaN(t2)) return null;
  return (t2 - t1) / 3600000;
}

export function getMonthAndQuarter(dateStr) {
  if (!dateStr || !/^\d{4}-\d{2}/.test(String(dateStr))) {
    return { monthKey: '', monthLabel: '—', quarter: '—' };
  }
  const monthKey = String(dateStr).slice(0, 7);
  const match = FY_MONTHS.find((m) => m.key === monthKey);
  if (match) return { monthKey, monthLabel: match.label, quarter: match.quarter };
  const mNum = Number(monthKey.slice(5, 7));
  let quarter = 'Q4';
  if (mNum >= 4 && mNum <= 6) quarter = 'Q1';
  else if (mNum >= 7 && mNum <= 9) quarter = 'Q2';
  else if (mNum >= 10 && mNum <= 12) quarter = 'Q3';
  return { monthKey, monthLabel: monthKey, quarter };
}

export function getMonthsForPeriod(periodId = 'FY_TO_DATE') {
  if (periodId === 'ALL' || periodId === 'FULL_FY') return FY_MONTHS.map((m) => m.key);
  if (periodId === 'FY_TO_DATE') return FY_MONTHS.slice(0, 8).map((m) => m.key); // Apr-26 .. Nov-26
  if (periodId === 'Q1') return ['2026-04', '2026-05', '2026-06'];
  if (periodId === 'Q2') return ['2026-07', '2026-08', '2026-09'];
  if (periodId === 'Q3') return ['2026-10', '2026-11', '2026-12'];
  if (periodId === 'Q4') return ['2027-01', '2027-02', '2027-03'];
  return [periodId];
}

export function matchesFfPeriod(dateStr, periodId = 'FY_TO_DATE') {
  if (!periodId || periodId === 'ALL') return true;
  const mk = String(dateStr || '').slice(0, 7);
  if (!mk) return false;
  return getMonthsForPeriod(periodId).includes(mk);
}

export function computeJobDashboardRange(viewBy, anchorDate = '2026-11-30') {
  const clean = /^\d{4}-\d{2}-\d{2}$/.test(String(anchorDate || '')) ? anchorDate : '2026-11-30';
  const [y, m, d] = clean.split('-').map(Number);

  if (viewBy === 'Day') {
    return { from: clean, to: clean, label: `Day: ${clean}` };
  }
  if (viewBy === 'Week') {
    const dt = new Date(Date.UTC(y, m - 1, d));
    const dow = dt.getUTCDay();
    const diffMon = dow === 0 ? -6 : 1 - dow;
    const mon = new Date(dt);
    mon.setUTCDate(mon.getUTCDate() + diffMon);
    const sun = new Date(mon);
    sun.setUTCDate(sun.getUTCDate() + 6);
    const from = mon.toISOString().slice(0, 10);
    const to = sun.toISOString().slice(0, 10);
    return { from, to, label: `Week (Mon–Sun): ${from} to ${to}` };
  }
  if (viewBy === 'Month') {
    const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const ym = `${y}-${String(m).padStart(2, '0')}`;
    return { from: `${ym}-01`, to: `${ym}-${String(last).padStart(2, '0')}`, label: `Month: ${ym}` };
  }
  // Year (FY Apr-Mar)
  const fyStartYear = m >= 4 ? y : y - 1;
  return {
    from: `${fyStartYear}-04-01`,
    to: `${fyStartYear + 1}-03-31`,
    label: `Year (FY ${fyStartYear}-${String(fyStartYear + 1).slice(-2)}): ${fyStartYear}-04-01 to ${fyStartYear + 1}-03-31`,
  };
}

function getSlaMap(slaParameters = []) {
  const map = {};
  slaParameters.forEach((s) => {
    if (s?.parameter) map[s.parameter] = Number(s.value);
  });
  return map;
}

export function computePurchaseSaleLinesWithValidation(ffJobs, purchaseSales, stdGstRate = 0.18) {
  const masterMap = new Map();
  (ffJobs || []).forEach((j) => {
    if (j.jobNo) masterMap.set(String(j.jobNo).trim(), j);
  });

  // Pre-compute duplicate bill+amount & same job+party+charge+amount maps matching Excel Check col R
  const billAmountCounts = new Map();
  const comboCounts = new Map();

  (purchaseSales || []).forEach((line) => {
    const net = Number(line.netAmount) || 0;
    const billClean = String(line.billNo || '').trim().toUpperCase();
    if (billClean && billClean !== 'TBA' && net > 0) {
      const k1 = `${line.type}|${billClean}|${net.toFixed(2)}`;
      billAmountCounts.set(k1, (billAmountCounts.get(k1) || 0) + 1);
    }
    if (net > 0) {
      const k2 = `${String(line.jobNo || '').trim()}|${line.type}|${String(line.vendorCustomer || '').trim().toUpperCase()}|${String(line.chargeHead || '').trim().toUpperCase()}|${net.toFixed(2)}`;
      comboCounts.set(k2, (comboCounts.get(k2) || 0) + 1);
    }
  });

  return (purchaseSales || []).map((line) => {
    const netAmount = Number(line.netAmount) || 0;
    const hasActualGst = line.gstActual !== null && line.gstActual !== undefined && line.gstActual !== '';
    const hasPctGst = line.gstPct !== null && line.gstPct !== undefined && line.gstPct !== '';
    const gstApplied = hasActualGst
      ? Number(line.gstActual) || 0
      : hasPctGst
      ? netAmount * (Number(line.gstPct) || 0)
      : netAmount * stdGstRate;
    const effectiveGstPct = netAmount > 0 ? gstApplied / netAmount : hasPctGst ? Number(line.gstPct) : stdGstRate;
    const total = netAmount + gstApplied;

    const jobKey = String(line.jobNo || '').trim();
    const matchedJob = masterMap.get(jobKey);
    const matchedInMaster = Boolean(matchedJob);
    const segment = matchedJob?.segment || line.segment || 'Unmatched';

    const billUpper = String(line.billNo || '').trim().toUpperCase();
    const isSale = line.type === 'Sale';
    const lineStatus = isSale
      ? !billUpper || billUpper === 'TBA' || !line.billDate
        ? 'Pending invoice'
        : 'Invoiced'
      : netAmount === 0 || !line.billDate
      ? 'Bill awaited'
      : 'Booked';

    const warnings = [];
    if (!matchedInMaster) warnings.push('Job No not in Master Data');
    if (billUpper && billUpper !== 'TBA' && netAmount > 0) {
      const k1 = `${line.type}|${billUpper}|${netAmount.toFixed(2)}`;
      const c1 = billAmountCounts.get(k1) || 0;
      if (c1 > 1) warnings.push(`Same bill no & amount on ${c1} lines`);
    }
    if (netAmount > 0 && warnings.length === 0) {
      const k2 = `${jobKey}|${line.type}|${String(line.vendorCustomer || '').trim().toUpperCase()}|${String(line.chargeHead || '').trim().toUpperCase()}|${netAmount.toFixed(2)}`;
      const c2 = comboCounts.get(k2) || 0;
      if (c2 > 1) warnings.push('Possible duplicate line');
    }

    return {
      ...line,
      netAmount,
      gstApplied,
      effectiveGstPct,
      total,
      matchedInMaster,
      segment,
      lineStatus,
      validationCheck: warnings.length ? `⚠ ${warnings.join(' · ')}` : '',
    };
  });
}

export function computeEnrichedFfJobs(
  ffJobs = [],
  validatedLines = [],
  jobIndirectExpenses = [],
  slaParameters = [],
  ffTatLimits = DEFAULT_FF_TAT_LIMITS,
  refToday = '2026-11-30'
) {
  const sla = getSlaMap(slaParameters);
  const bookingSlaHrs = sla['Booking confirmation SLA'] || 4;
  const querySlaHrs = sla['Query resolution SLA'] || 4;
  const hblSlaHrs = sla['Draft HBL / HAWB SLA after ATD'] || 24;
  const invSeaHrs = sla['Invoice SLA – Sea'] || 48;
  const invAirHrs = sla['Invoice SLA – Air'] || 24;
  const closeSeaDays = sla['File closure SLA – Sea'] || 7;
  const closeAirDays = sla['File closure SLA – Air'] || 5;

  // Duplicate Job No check in Master Data
  const jobNoCounts = new Map();
  ffJobs.forEach((j) => {
    const k = String(j.jobNo || '').trim().toUpperCase();
    if (k) jobNoCounts.set(k, (jobNoCounts.get(k) || 0) + 1);
  });

  return ffJobs.map((job) => {
    const { monthKey, monthLabel, quarter } = getMonthAndQuarter(job.jobDate);
    const billingJobNo = String(job.leadJobNo || '').trim() || job.jobNo;
    const isImport = String(job.segment || '').toLowerCase().includes('import');
    const isAir = String(job.segment || '').toLowerCase().includes('air');
    const impExp = isImport ? 'Import' : 'Export';

    const jobSalesLines = validatedLines.filter((l) => l.type === 'Sale' && l.jobNo === job.jobNo);
    const jobPurchaseLines = validatedLines.filter((l) => l.type === 'Purchase' && l.jobNo === job.jobNo);
    const billingScopeSales = validatedLines.filter((l) => l.type === 'Sale' && l.jobNo === billingJobNo);
    const billingInvoicedSales = billingScopeSales.filter((l) => l.lineStatus === 'Invoiced');

    const salesInvoicesCount = billingInvoicedSales.length;
    const lastSalesInvoiceDate =
      billingInvoicedSales
        .map((l) => l.billDate)
        .filter(Boolean)
        .sort()
        .pop() || '';

    const saleNet = jobSalesLines.reduce((s, l) => s + l.netAmount, 0);
    const saleGst = jobSalesLines.reduce((s, l) => s + l.gstApplied, 0);
    const saleTotal = saleNet + saleGst;

    const purKpsWw = jobPurchaseLines
      .filter((l) => l.book === 'KPS Worldwide')
      .reduce((s, l) => s + l.netAmount, 0);
    const purKpsCo = jobPurchaseLines
      .filter((l) => l.book === 'KPS & Co')
      .reduce((s, l) => s + l.netAmount, 0);
    const purNet = jobPurchaseLines.reduce((s, l) => s + l.netAmount, 0);
    const purGst = jobPurchaseLines.reduce((s, l) => s + l.gstApplied, 0);
    const purTotal = purNet + purGst;

    const indirectAmt = (jobIndirectExpenses || [])
      .filter((e) => e.jobNo === job.jobNo)
      .reduce((s, e) => s + (Number(e.amount) || 0), 0);

    const grossProfit = saleNet - purNet;
    const gpMarginPct = saleNet > 0 ? grossProfit / saleNet : null;
    const marginRatio = purNet > 0 ? grossProfit / purNet : null;
    const netBeforeOverheads = grossProfit - indirectAmt;

    let pnlFlag = 'Profit';
    if (saleNet === 0 && purNet === 0) pnlFlag = 'Not billed';
    else if (saleNet === 0) pnlFlag = 'No sale – cost only';
    else if (grossProfit < 0) pnlFlag = 'Loss';
    else if (purNet === 0) pnlFlag = 'Buy not booked';
    else if ((gpMarginPct || 0) < 0.1) pnlFlag = 'Low margin';

    const autoBillingRemarks =
      job.billingRemarks ||
      (job.leadJobNo && saleNet === 0 && purNet === 0
        ? `Billing on lead job ${job.leadJobNo}`
        : '');

    // Shipment Stage (11 stages per Master View Section B)
    let shipmentStage = 'Open – no milestones';
    if (job.jobStatus === 'Closed' || job.fileClosedDate) shipmentStage = 'Closed / File Closed';
    else if (job.podReceivedDate) shipmentStage = 'POD Received';
    else if (job.deliveryDate) shipmentStage = 'Delivered';
    else if (job.ata) shipmentStage = 'Arrived';
    else if (job.atd) shipmentStage = 'Departed';
    else if (job.actualGateInAt) shipmentStage = 'Gated-in';
    else if (job.bookingConfAt) shipmentStage = 'Booking Confirmed';
    else if (job.bookingRecAt) shipmentStage = 'Booking Received';

    // 8 Operational & CS KPIs (Automatic, read-only)
    const bookingHours = diffHours(job.bookingRecAt, job.bookingConfAt);
    const kpiBookingInSla = bookingHours !== null ? (bookingHours <= bookingSlaHrs ? 'Met' : 'Missed') : '—';

    const queryHours = diffHours(job.queryRaisedAt, job.queryResolvedAt);
    const kpiQueryInSla = queryHours !== null ? (queryHours <= querySlaHrs ? 'Met' : 'Missed') : '—';

    const hblHours = diffHours(job.atd, job.draftHblReleasedAt);
    const kpiDraftHblInSla = hblHours !== null ? (hblHours <= hblSlaHrs ? 'Met' : 'Missed') : '—';

    const hasHblErrField = job.hblErrors !== '' && job.hblErrors !== null && job.hblErrors !== undefined;
    const kpiZeroErrorHbl = hasHblErrField ? (Number(job.hblErrors) === 0 ? 'Met' : 'Missed') : '—';

    let kpiSiBeforeCutoff = '—';
    if (job.siSubmittedAt && job.cargoCutOffAt) {
      const siDiff = diffHours(job.cargoCutOffAt, job.siSubmittedAt);
      if (siDiff !== null) kpiSiBeforeCutoff = siDiff <= 0 ? 'Met' : 'Missed';
    }

    let kpiGateInOnTime = '—';
    if ((job.actualGateInAt && job.cargoCutOffAt) || job.rolledOver) {
      const rollover = String(job.rolledOver || '').trim().toUpperCase();
      if (rollover === 'Y' || rollover === 'YES') {
        kpiGateInOnTime = 'Missed';
      } else if (job.actualGateInAt && job.cargoCutOffAt) {
        const gDiff = diffHours(job.cargoCutOffAt, job.actualGateInAt);
        kpiGateInOnTime = gDiff !== null && gDiff <= 0 ? 'Met' : 'Missed';
      } else if (rollover === 'N' || rollover === 'NO') {
        kpiGateInOnTime = 'Met';
      }
    }

    const invStart = isImport ? job.deliveryDate || job.ata : job.atd;
    const invHours = diffHours(invStart, job.invoiceIssuedAt);
    const invLimit = isAir ? invAirHrs : invSeaHrs;
    const kpiInvoiceInSla = invHours !== null ? (invHours <= invLimit ? 'Met' : 'Missed') : '—';

    const closeDays = diffCalendarDays(job.deliveryDate, job.fileClosedDate);
    const closeLimit = isAir ? closeAirDays : closeSeaDays;
    const kpiFileClosedInSla = closeDays !== null ? (closeDays <= closeLimit ? 'Met' : 'Missed') : '—';

    const kpiList = [
      kpiBookingInSla,
      kpiQueryInSla,
      kpiDraftHblInSla,
      kpiZeroErrorHbl,
      kpiSiBeforeCutoff,
      kpiGateInOnTime,
      kpiInvoiceInSla,
      kpiFileClosedInSla,
    ];
    const kpiChecks = kpiList.filter((v) => v === 'Met' || v === 'Missed').length;
    const kpiMetCount = kpiList.filter((v) => v === 'Met').length;
    const kpiResult =
      kpiChecks === 0 ? 'Not tracked' : kpiMetCount === kpiChecks ? 'All Met' : `${kpiMetCount}/${kpiChecks} Met`;

    // Arrival / Sailing Status & TAT Engine (matching Master Data cols CG-CO & Job Dashboard)
    const arrivedSailedOn = isImport
      ? job.ata || (job.eta && job.eta <= refToday ? job.eta : '')
      : job.atd || (job.etd && job.etd <= refToday ? job.etd : '');
    const arrivalSailingStatus = isImport
      ? arrivedSailedOn
        ? 'Arrived'
        : 'Yet to arrive'
      : arrivedSailedOn
      ? 'Sailed'
      : 'Yet to sail';

    const billingStatus =
      billingScopeSales.length === 0
        ? job.leadJobNo && job.jobStatus === 'Closed'
          ? 'Billing Completed'
          : 'Not Billed'
        : billingInvoicedSales.length === 0
        ? 'Not Billed'
        : billingInvoicedSales.length < billingScopeSales.length
        ? 'Partly Billed'
        : 'Billing Completed';

    const billingCompletedDate = billingStatus === 'Billing Completed' ? lastSalesInvoiceDate : '';
    const tatLimitDays = Number(ffTatLimits?.[job.segment]) || DEFAULT_FF_TAT_LIMITS[job.segment] || 2;
    const rawTatDays = arrivedSailedOn
      ? diffCalendarDays(arrivedSailedOn, billingCompletedDate || refToday)
      : null;
    const tatDays = rawTatDays !== null ? Math.max(0, rawTatDays) : null;
    const tatStatus = !arrivedSailedOn ? 'Not started' : tatDays <= tatLimitDays ? 'In TAT' : 'Out of TAT';
    const effectiveBillingParty = String(job.billingParty || '').trim() || job.customerName || '—';

    const isDuplicateJobNo = (jobNoCounts.get(String(job.jobNo || '').trim().toUpperCase()) || 0) > 1;

    return {
      ...job,
      monthKey,
      monthLabel,
      quarter,
      billingJobNo,
      salesInvoicesCount,
      lastSalesInvoiceDate,
      saleLines: jobSalesLines.length,
      saleNet,
      saleGst,
      saleTotal,
      purchaseLines: jobPurchaseLines.length,
      purKpsWw,
      purKpsCo,
      purNet,
      purGst,
      purTotal,
      indirectAmt,
      grossProfit,
      gpMarginPct,
      marginRatio,
      netBeforeOverheads,
      pnlFlag,
      autoBillingRemarks,
      shipmentStage,
      kpiBookingInSla,
      kpiQueryInSla,
      kpiDraftHblInSla,
      kpiZeroErrorHbl,
      kpiSiBeforeCutoff,
      kpiGateInOnTime,
      kpiInvoiceInSla,
      kpiFileClosedInSla,
      kpiChecks,
      kpiMetCount,
      kpiResult,
      impExp,
      arrivedSailedOn,
      arrivalSailingStatus,
      billingStatus,
      billingCompletedDate,
      tatLimitDays,
      tatDays,
      tatStatus,
      effectiveBillingParty,
      isDuplicateJobNo,
    };
  });
}

export function computeJobPnlRegister(enrichedJobs = [], validatedLines = []) {
  let cumSaleNet = 0;
  let cumPurNet = 0;
  let cumGrossProfit = 0;

  const rows = enrichedJobs.map((j) => {
    cumSaleNet += j.saleNet;
    cumPurNet += j.purNet;
    cumGrossProfit += j.grossProfit;
    return {
      ...j,
      cumSaleNet,
      cumPurNet,
      cumGrossProfit,
    };
  });

  const unmatchedLines = validatedLines.filter((l) => !l.matchedInMaster);
  const unmatchedSaleNet = unmatchedLines.filter((l) => l.type === 'Sale').reduce((s, l) => s + l.netAmount, 0);
  const unmatchedPurNet = unmatchedLines.filter((l) => l.type === 'Purchase').reduce((s, l) => s + l.netAmount, 0);

  return {
    rows,
    totals: {
      saleLines: rows.reduce((s, r) => s + r.saleLines, 0),
      saleNet: cumSaleNet,
      saleGst: rows.reduce((s, r) => s + r.saleGst, 0),
      saleTotal: rows.reduce((s, r) => s + r.saleTotal, 0),
      purchaseLines: rows.reduce((s, r) => s + r.purchaseLines, 0),
      purKpsWw: rows.reduce((s, r) => s + r.purKpsWw, 0),
      purKpsCo: rows.reduce((s, r) => s + r.purKpsCo, 0),
      purNet: cumPurNet,
      purGst: rows.reduce((s, r) => s + r.purGst, 0),
      purTotal: rows.reduce((s, r) => s + r.purTotal, 0),
      grossProfit: cumGrossProfit,
    },
    reconciliation: {
      allMatched: unmatchedLines.length === 0,
      unmatchedCount: unmatchedLines.length,
      unmatchedSaleNet,
      unmatchedPurNet,
      totalRegisterLines: validatedLines.length,
    },
  };
}

export function computeMonthlySummaryRows(enrichedJobs = [], officeOverheads = []) {
  const rows = FY_MONTHS.map((m) => {
    const sub = enrichedJobs.filter((j) => j.monthKey === m.key);
    const saleNet = sub.reduce((s, j) => s + j.saleNet, 0);
    const saleGst = sub.reduce((s, j) => s + j.saleGst, 0);
    const saleTotal = sub.reduce((s, j) => s + j.saleTotal, 0);
    const purKpsWw = sub.reduce((s, j) => s + j.purKpsWw, 0);
    const purKpsCo = sub.reduce((s, j) => s + j.purKpsCo, 0);
    const purNet = sub.reduce((s, j) => s + j.purNet, 0);
    const purGst = sub.reduce((s, j) => s + j.purGst, 0);
    const purTotal = sub.reduce((s, j) => s + j.purTotal, 0);
    const profit = saleNet - purNet;
    const marginPct = saleNet > 0 ? profit / saleNet : null;
    const marginRatio = purNet > 0 ? profit / purNet : null;
    const jobIndirect = sub.reduce((s, j) => s + j.indirectAmt, 0);

    let salaryOh = 0;
    let rentOh = 0;
    let otherOh = 0;
    (officeOverheads || []).forEach((oh) => {
      const val = Number(oh.monthly?.[m.key]) || 0;
      if (oh.expenseHead === 'Salary') salaryOh += val;
      else if (oh.expenseHead === 'Rent') rentOh += val;
      else otherOh += val;
    });
    const officeOh = salaryOh + rentOh + otherOh;
    const totalIndirect = jobIndirect + officeOh;
    const netProfit = profit - totalIndirect;

    const segMap = {};
    ['Sea Export', 'Sea Import', 'Air Export', 'Air Import'].forEach((seg) => {
      const sJobs = sub.filter((j) => j.segment === seg);
      const sBuy = sJobs.reduce((s, j) => s + j.purNet, 0);
      const sSell = sJobs.reduce((s, j) => s + j.saleNet, 0);
      segMap[seg] = { jobs: sJobs.length, buy: sBuy, sell: sSell, gp: sSell - sBuy };
    });

    return {
      key: m.key,
      label: m.label,
      fullLabel: m.fullLabel,
      quarter: m.quarter,
      jobsCount: sub.length,
      saleNet,
      saleGst,
      saleTotal,
      purKpsWw,
      purKpsCo,
      purNet,
      purGst,
      purTotal,
      profit,
      marginPct,
      marginRatio,
      jobIndirect,
      salaryOh,
      rentOh,
      otherOh,
      officeOh,
      totalIndirect,
      netProfit,
      netMarginPct: saleNet > 0 ? netProfit / saleNet : null,
      segments: segMap,
    };
  });

  const fyTotal = rows.reduce(
    (acc, r) => ({
      jobsCount: acc.jobsCount + r.jobsCount,
      saleNet: acc.saleNet + r.saleNet,
      saleGst: acc.saleGst + r.saleGst,
      saleTotal: acc.saleTotal + r.saleTotal,
      purKpsWw: acc.purKpsWw + r.purKpsWw,
      purKpsCo: acc.purKpsCo + r.purKpsCo,
      purNet: acc.purNet + r.purNet,
      purGst: acc.purGst + r.purGst,
      purTotal: acc.purTotal + r.purTotal,
      profit: acc.profit + r.profit,
      jobIndirect: acc.jobIndirect + r.jobIndirect,
      officeOh: acc.officeOh + r.officeOh,
      totalIndirect: acc.totalIndirect + r.totalIndirect,
      netProfit: acc.netProfit + r.netProfit,
    }),
    {
      jobsCount: 0,
      saleNet: 0,
      saleGst: 0,
      saleTotal: 0,
      purKpsWw: 0,
      purKpsCo: 0,
      purNet: 0,
      purGst: 0,
      purTotal: 0,
      profit: 0,
      jobIndirect: 0,
      officeOh: 0,
      totalIndirect: 0,
      netProfit: 0,
    }
  );

  return {
    rows,
    fyTotal: {
      ...fyTotal,
      marginPct: fyTotal.saleNet > 0 ? fyTotal.profit / fyTotal.saleNet : null,
      marginRatio: fyTotal.purNet > 0 ? fyTotal.profit / fyTotal.purNet : null,
    },
  };
}

export function computePricingKpiEnriched(pricingKpis = [], slaParameters = []) {
  const sla = getSlaMap(slaParameters);
  const stdSeaHrs = sla['Quote SLA – Standard, Sea'] ?? 2;
  const stdAirHrs = sla['Quote SLA – Standard, Air'] ?? 0.5;
  const complexHrs = sla['Quote SLA – Complex / Special'] ?? 72;
  const minGpPerUnit = sla['Min GP per TEU / shipment'] ?? 100;

  return pricingKpis.map((p) => {
    const isComplex = /complex|special/i.test(String(p.quoteType || ''));
    const isAir = String(p.mode || '').toLowerCase() === 'air' || String(p.segment || '').toLowerCase().includes('air');
    const slaLimitHrs = isComplex ? complexHrs : isAir ? stdAirHrs : stdSeaHrs;

    const tatHrs = diffHours(p.inquiryRecAt, p.quoteSentAt);
    const quoteTatHrs = tatHrs !== null && tatHrs >= 0 ? tatHrs : null;
    const quoteSlaStatus = quoteTatHrs === null ? '—' : quoteTatHrs <= slaLimitHrs ? 'In SLA' : 'Out of SLA';
    const kpiQuoteInSla = quoteSlaStatus === 'In SLA' ? 'Met' : quoteSlaStatus === 'Out of SLA' ? 'Missed' : '—';

    const hasRates =
      p.buyRate !== null && p.buyRate !== undefined && p.buyRate !== '' &&
      p.sellRate !== null && p.sellRate !== undefined && p.sellRate !== '';
    const rateGp = hasRates ? Number(p.sellRate) - Number(p.buyRate) : null;
    const units = p.teuUnits !== null && p.teuUnits !== undefined && Number(p.teuUnits) > 0 ? Number(p.teuUnits) : 1;
    const gpPerTeu = rateGp !== null ? rateGp / units : null;

    const isWon = String(p.quoteStatus || '').trim().toLowerCase() === 'won';
    // Workbook rule: Only Won quotations with valid GP data qualify for the GP / TEU KPI
    const kpiGpMeetsMin = isWon && gpPerTeu !== null ? (gpPerTeu >= minGpPerUnit ? 'Met' : 'Missed') : '—';

    return {
      ...p,
      slaLimitHrs,
      quoteTatHrs,
      quoteSlaStatus,
      kpiQuoteInSla,
      rateGp,
      gpPerTeu,
      minGpPerUnit,
      kpiGpMeetsMin,
    };
  });
}

export function matchIncentiveBand(scorePct, incentiveBands = DEFAULT_FF_INCENTIVE_BANDS) {
  if (scorePct === null || scorePct === undefined || Number.isNaN(scorePct)) {
    return { performance: 'Pending', payoutPct: null, recommendation: '' };
  }
  const cleanBands = (incentiveBands || [])
    .filter((b) => b.performance && b.minScore !== undefined)
    .sort((a, b) => Number(b.minScore) - Number(a.minScore));
  for (const band of cleanBands) {
    if (scorePct >= Number(band.minScore)) {
      return {
        performance: band.performance,
        payoutPct: Number(band.payoutPct) || 0,
        recommendation: band.recommendation || '',
      };
    }
  }
  return { performance: 'Needs Improvement', payoutPct: 0, recommendation: '' };
}

export function computeKpiSettingsAndIncentives({
  ffKpis = [],
  incentiveBands = DEFAULT_FF_INCENTIVE_BANDS,
  ffIncentives = [],
  pricingEnriched = [],
  enrichedJobs = [],
  period = 'FY_TO_DATE',
}) {
  const scopedPricing = pricingEnriched.filter((p) =>
    !p.inquiryDate ? period === 'FULL_FY' || period === 'FY_TO_DATE' : matchesFfPeriod(p.inquiryDate, period)
  );
  const scopedJobs = enrichedJobs.filter((j) => matchesFfPeriod(j.jobDate, period));

  // Compute live auto actuals for each KPI row
  const computeAutoStats = (kpiRow) => {
    const kpiText = String(kpiRow.kpi || '').toLowerCase();
    const calcRate = (arr) => {
      const ev = arr.filter((v) => v === 'Met' || v === 'Missed');
      if (ev.length === 0) return { autoActual: null, dataPoints: 0, missedCount: 0 };
      const met = ev.filter((v) => v === 'Met').length;
      return { autoActual: met / ev.length, dataPoints: ev.length, missedCount: ev.length - met };
    };

    if (kpiText.includes('rate provided') || kpiText.includes('quote response')) {
      return calcRate(scopedPricing.map((p) => p.kpiQuoteInSla));
    }
    if (kpiText.includes('win rate') || kpiText.includes('conversion')) {
      if (scopedPricing.length === 0) return { autoActual: null, dataPoints: 0, missedCount: 0 };
      const won = scopedPricing.filter((p) => String(p.quoteStatus || '').toLowerCase() === 'won').length;
      return { autoActual: won / scopedPricing.length, dataPoints: scopedPricing.length, missedCount: scopedPricing.length - won };
    }
    if (kpiText.includes('profit margin') || kpiText.includes('gp margin') || kpiText.includes('teu')) {
      return calcRate(scopedPricing.map((p) => p.kpiGpMeetsMin));
    }
    if (kpiText.includes('booking confirmation')) {
      return calcRate(scopedJobs.map((j) => j.kpiBookingInSla));
    }
    if (kpiText.includes('status update') || kpiText.includes('milestone tracking')) {
      const due = scopedJobs.reduce((s, j) => s + (Number(j.milestoneUpdatesDue) || 0), 0);
      const sent = scopedJobs.reduce((s, j) => s + (Number(j.updatesSentOnTime) || 0), 0);
      if (due === 0) return { autoActual: null, dataPoints: 0, missedCount: 0 };
      return { autoActual: Math.min(1, sent / due), dataPoints: due, missedCount: Math.max(0, due - sent) };
    }
    if (kpiText.includes('resolution') || kpiText.includes('query')) {
      return calcRate(scopedJobs.map((j) => j.kpiQueryInSla));
    }
    if (kpiText.includes('draft bill') || kpiText.includes('hbl) release')) {
      return calcRate(scopedJobs.map((j) => j.kpiDraftHblInSla));
    }
    if (kpiText.includes('zero-error')) {
      return calcRate(scopedJobs.map((j) => j.kpiZeroErrorHbl));
    }
    if (kpiText.includes('shipping instruction') || kpiText.includes('si) submission')) {
      return calcRate(scopedJobs.map((j) => j.kpiSiBeforeCutoff));
    }
    if (kpiText.includes('gate-in') || kpiText.includes('rollover')) {
      return calcRate(scopedJobs.map((j) => j.kpiGateInOnTime));
    }
    if (kpiText.includes('invoicing') || kpiText.includes('invoice')) {
      return calcRate(scopedJobs.map((j) => j.kpiInvoiceInSla));
    }
    if (kpiText.includes('file closure')) {
      return calcRate(scopedJobs.map((j) => j.kpiFileClosedInSla));
    }
    return { autoActual: null, dataPoints: 0, missedCount: 0 };
  };

  const kpiRows = ffKpis.map((row) => {
    const auto = computeAutoStats(row);
    const hasManual = row.manualActual !== null && row.manualActual !== undefined && row.manualActual !== '';
    const actual = hasManual ? Number(row.manualActual) : auto.autoActual;
    const target = Number(row.target) || 0;
    const weight = Number(row.weight) || 0;

    let score = null;
    if (actual !== null && !Number.isNaN(actual)) {
      if (row.direction === 'Lower is Better') {
        score = actual <= target ? weight : (target / Math.max(actual, 0.0001)) * weight;
      } else {
        score = target === 0 ? weight : actual >= target ? weight : (actual / target) * weight;
      }
    }

    const scoreRatio = score !== null && weight > 0 ? score / weight : null;
    const band = matchIncentiveBand(scoreRatio, incentiveBands);
    const status = scoreRatio === null ? 'Pending' : band.performance;
    const incentiveEligible =
      scoreRatio === null ? '—' : band.payoutPct > 0 ? 'Yes' : 'No';

    return {
      ...row,
      autoActual: auto.autoActual,
      dataPoints: auto.dataPoints,
      missedCount: auto.missedCount,
      actual,
      score,
      scoreRatio,
      performanceStatus: status,
      incentiveEligible,
    };
  });

  // Total Score % counts ONLY KPIs that have data in the period
  const scoredRows = kpiRows.filter((r) => r.score !== null);
  const scoredWeight = scoredRows.reduce((s, r) => s + (Number(r.weight) || 0), 0);
  const totalScore = scoredRows.reduce((s, r) => s + (Number(r.score) || 0), 0);
  const totalWeightAll = kpiRows.reduce((s, r) => s + (Number(r.weight) || 0), 0);
  const overallScorePct = scoredWeight > 0 ? totalScore / scoredWeight : null;
  const overallBand = matchIncentiveBand(overallScorePct, incentiveBands);

  const incentiveRows = ffIncentives.map((inc) => {
    const deptRows = kpiRows.filter((k) => k.dept === inc.dept && k.score !== null);
    const dWeight = deptRows.reduce((s, k) => s + (Number(k.weight) || 0), 0);
    const dScore = deptRows.reduce((s, k) => s + (Number(k.score) || 0), 0);
    const scorePct = dWeight > 0 ? dScore / dWeight : null;
    const band = matchIncentiveBand(scorePct, incentiveBands);
    const baseAmt = Number(inc.baseAmount) || 0;
    const finalIncentive = scorePct !== null && band.payoutPct !== null ? baseAmt * band.payoutPct : null;

    return {
      ...inc,
      scorePct,
      performanceLevel: band.performance,
      payoutPct: band.payoutPct,
      finalIncentive,
      baseAmt,
    };
  });

  return {
    kpiRows,
    totalWeightAll,
    scoredWeight,
    totalScore,
    overallScorePct,
    overallPerformance: overallBand.performance,
    incentiveRows,
  };
}
