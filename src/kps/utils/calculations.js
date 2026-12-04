// Exact Excel Formula Equivalents for KPS Logistics Phase 1
// Separate business logic for Import (Import_KPI_2.0), Export (Export_KPI_2.0), and Freight Forwarding (KPS-FF-Master Sheet).

export const DEFAULT_TAT_CONFIG = {
  importTargetDays: 6,
  importFinanceTargetDays: 2,
  importOverallTargetDays: 8,
  exportTargetDays: 5,
  exportFinanceTargetDays: 2,
  exportOverallTargetDays: 7,
  ageingAlertDays: 15,
};

export function diffDays(startIso, endIso) {
  if (!startIso || !endIso) return null;
  const s = startIso.slice(0, 10);
  const e = endIso.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || !/^\d{4}-\d{2}-\d{2}$/.test(e)) return null;
  const [sy, sm, sd] = s.split('-').map(Number);
  const [ey, em, ed] = e.split('-').map(Number);
  const ms = Date.UTC(ey, em - 1, ed) - Date.UTC(sy, sm - 1, sd);
  return Math.round(ms / 86400000);
}

// Import_KPI_2.0/Sheet1 formula engine
export function computeImportMetrics(job, tatConfig = DEFAULT_TAT_CONFIG, refToday = '2026-11-30') {
  const impTarget = Number(tatConfig.importTargetDays) || 6;
  const finTarget = Number(tatConfig.importFinanceTargetDays) || 2;
  const ovrTarget = Number(tatConfig.importOverallTargetDays) || 8;

  const importTatDays = diffDays(job.boeDate, job.docsToAccountsDate);
  const financeTatDays = diffDays(job.docsToAccountsDate, job.serviceInvoiceDate);
  const overallTatDays =
    importTatDays !== null && financeTatDays !== null ? importTatDays + financeTatDays : null;

  // Formula Q3: =IF(I3="","",IF(L3="","Pending",IF(X3<0,"Check Dates",IF(X3<='KPI Dashboard'!$B$5,"Within TAT","Delayed"))))
  let importTatStatus = '';
  if (job.boeDate) {
    if (!job.docsToAccountsDate) importTatStatus = 'Pending';
    else if (importTatDays < 0) importTatStatus = 'Check Dates';
    else if (importTatDays <= impTarget) importTatStatus = 'Within TAT';
    else importTatStatus = 'Delayed';
  }

  // Formula V3: =IF(L3="","",IF(S3="","Pending",IF(Y3<0,"Check Dates",IF(Y3<='KPI Dashboard'!$B$6,"Within TAT","Delayed"))))
  let financeTatStatus = '';
  if (job.docsToAccountsDate) {
    if (!job.serviceInvoiceDate) financeTatStatus = 'Pending';
    else if (financeTatDays < 0) financeTatStatus = 'Check Dates';
    else if (financeTatDays <= finTarget) financeTatStatus = 'Within TAT';
    else financeTatStatus = 'Delayed';
  }

  // Formula W3: =IF(I3="","",IF(OR(L3="",S3=""),"Pending",IF(OR(X3<0,Y3<0,Z3<1),"Check Dates",IF(Z3<='KPI Dashboard'!$B$7,"Within TAT","Delayed"))))
  let overallTatStatus = '';
  if (job.boeDate) {
    if (!job.docsToAccountsDate || !job.serviceInvoiceDate) overallTatStatus = 'Pending';
    else if (importTatDays < 0 || financeTatDays < 0 || overallTatDays < 1) overallTatStatus = 'Check Dates';
    else if (overallTatDays <= ovrTarget) overallTatStatus = 'Within TAT';
    else overallTatStatus = 'Delayed';
  }

  const clearanceDays = diffDays(job.boeDate, job.oocDate);
  const deliveryDays = diffDays(job.oocDate, job.deliveryDate);
  const profit =
    job.buy !== null || job.sell !== null ? (Number(job.sell) || 0) - (Number(job.buy) || 0) : null;

  const jobRefDate = job.jobDate || job.docRecDate || job.boeDate || '';
  const arrived = Boolean(
    (job.arrivalDate && job.arrivalDate <= refToday) || job.oocDate || job.deliveryDate
  );
  const arrivalStatus = arrived ? 'Arrived' : 'Yet to Arrive';
  const operationalCompleted = Boolean(job.boeDate && arrived && job.docsToAccountsDate);
  const billingCompleted = Boolean(job.serviceInvoiceDate);
  const dsrGroup = billingCompleted ? 'Cleared' : 'Live';

  const hasTatDateError =
    importTatStatus === 'Check Dates' ||
    financeTatStatus === 'Check Dates' ||
    overallTatStatus === 'Check Dates';
  const hasDateError = hasTatDateError || (job.dataIssues && job.dataIssues.length > 0);

  const isCompleted = Boolean(operationalCompleted && billingCompleted && !hasTatDateError);

  // Mutually exclusive primary completion / SLA category:
  // Total Jobs = Completed + Out of TAT + In TAT + Pending / Check Dates
  let primaryCategory = 'Pending / Check Dates';
  if (isCompleted) {
    primaryCategory = 'Completed';
  } else if (hasTatDateError || !job.boeDate || !job.docsToAccountsDate) {
    primaryCategory = 'Pending / Check Dates';
  } else if (
    overallTatStatus === 'Delayed' ||
    importTatStatus === 'Delayed' ||
    financeTatStatus === 'Delayed'
  ) {
    primaryCategory = 'Out of TAT';
  } else if (overallTatStatus === 'Within TAT' || importTatStatus === 'Within TAT') {
    primaryCategory = 'In TAT';
  }

  // Operational status derived from primary classification & milestone dates unless explicitly overridden
  let jobStatus = job.manualStatus || '';
  if (!jobStatus) {
    if (isCompleted) jobStatus = 'Completed';
    else if (primaryCategory === 'Out of TAT') jobStatus = 'Delayed';
    else if (job.boeDate && !job.oocDate) jobStatus = 'Customs Pending';
    else jobStatus = 'In Progress';
  }

  const billingStatus = billingCompleted
    ? 'Billed'
    : job.serviceInvoiceNo && job.serviceInvoiceNo.toLowerCase().includes('month end')
    ? 'Pending Billing'
    : job.serviceInvoiceNo
    ? 'Partially Billed'
    : 'Pending Billing';

  const ageingDays = jobRefDate && !isCompleted ? Math.max(0, diffDays(jobRefDate, refToday) || 0) : 0;

  // Primary TAT status for active incomplete jobs (Completed jobs excluded from active In/Out TAT)
  const jobTatStart = job.arrivalDate || job.boeDate || job.oocDate || '';
  const jobTatEnd = job.serviceInvoiceDate || job.docsToAccountsDate || '';
  const jobTatDays = jobTatStart && jobTatEnd ? diffDays(jobTatStart, jobTatEnd) : null;
  const jobTatStatus = isCompleted
    ? 'Completed'
    : hasTatDateError
    ? 'Check Dates'
    : primaryCategory === 'Out of TAT'
    ? 'Out of TAT'
    : primaryCategory === 'In TAT'
    ? 'In TAT'
    : 'Pending';

  return {
    ...job,
    importTatDays,
    importTatStatus,
    financeTatDays,
    financeTatStatus,
    overallTatDays,
    overallTatStatus,
    jobTatStart,
    jobTatDays,
    jobTatStatus,
    clearanceDays,
    deliveryDays,
    profit,
    jobRefDate,
    arrived,
    arrivalStatus,
    operationalCompleted,
    billingCompleted,
    isCompleted,
    primaryCategory,
    dsrGroup,
    hasTatDateError,
    hasDateError,
    jobStatus,
    billingStatus,
    ageingDays,
  };
}

// Export_KPI_2.0 EGM Error / Completion classifier matching real Sheet1 col L values
export function classifyExportEgm(job) {
  if (job.egmCategory) {
    return {
      egmCategory: job.egmCategory,
      egmErrorCode: job.egmErrorCode || job.egmStatus || '',
    };
  }
  const raw = String(job.egmStatus || '').trim();
  const upper = raw.toUpperCase();
  if (!job.sbNo && !raw) {
    return { egmCategory: 'Not Filed', egmErrorCode: '' };
  }
  if (!raw) {
    return { egmCategory: 'Status Not Updated', egmErrorCode: '' };
  }
  if (upper === 'EGM' || upper === 'HIST' || upper === 'CLEARED' || upper === 'SCROLL_IN') {
    return { egmCategory: 'Cleared', egmErrorCode: raw };
  }
  if (
    upper === 'E ERROR' ||
    upper === 'EGM_ERR' ||
    /\/\s*E\b/.test(upper) ||
    /\/\s*EC\b/.test(upper) ||
    /\bEC$/.test(upper) ||
    /\bE$/.test(upper)
  ) {
    return { egmCategory: 'E Error', egmErrorCode: raw };
  }
  if (upper === 'S ERROR' || /\bS$/.test(upper) || /\/\s*S\b/.test(upper)) {
    return { egmCategory: 'S Error', egmErrorCode: raw };
  }
  return { egmCategory: 'Pending', egmErrorCode: raw };
}

// Export_KPI_2.0/Sheet1 formula engine
export function computeExportMetrics(job, tatConfig = DEFAULT_TAT_CONFIG, refToday = '2026-11-30') {
  const expTarget = Number(tatConfig.exportTargetDays) || 5;
  const finTarget = Number(tatConfig.exportFinanceTargetDays) || 2;
  const ovrTarget = Number(tatConfig.exportOverallTargetDays) || 7;

  // Export TAT = Doc Handed over To Accounts (I) - Doc Rec Date (C)
  const exportTatDays = diffDays(job.docRecDate, job.docsToAccountsDate);
  // Export Finance TAT = Doc Dispatch Date (U) - Service Invoice Date (S)
  const financeTatDays = diffDays(job.serviceInvoiceDate, job.docDispatchDate);
  const overallTatDays =
    exportTatDays !== null && financeTatDays !== null ? exportTatDays + financeTatDays : null;

  // Formula Q3: =IF(C3="","",IF(I3="","Pending",IF(X3<0,"Check Dates",IF(X3<='KPI Dashboard'!$B$5,"Within TAT","Delayed"))))
  let exportTatStatus = '';
  if (job.docRecDate) {
    if (!job.docsToAccountsDate) exportTatStatus = 'Pending';
    else if (exportTatDays < 0) exportTatStatus = 'Check Dates';
    else if (exportTatDays <= expTarget) exportTatStatus = 'Within TAT';
    else exportTatStatus = 'Delayed';
  }

  // Formula V3: =IF(S3="","",IF(U3="","Pending",IF(Y3<0,"Check Dates",IF(Y3<='KPI Dashboard'!$B$6,"Within TAT","Delayed"))))
  let financeTatStatus = '';
  if (job.serviceInvoiceDate) {
    if (!job.docDispatchDate) financeTatStatus = 'Pending';
    else if (financeTatDays < 0) financeTatStatus = 'Check Dates';
    else if (financeTatDays <= finTarget) financeTatStatus = 'Within TAT';
    else financeTatStatus = 'Delayed';
  }

  // Formula W3: =IF(C3="","",IF(OR(I3="",S3="",U3=""),"Pending",IF(OR(X3<0,Y3<0,Z3<1),"Check Dates",IF(Z3<='KPI Dashboard'!$B$7,"Within TAT","Delayed"))))
  let overallTatStatus = '';
  if (job.docRecDate) {
    if (!job.docsToAccountsDate || !job.serviceInvoiceDate || !job.docDispatchDate) {
      overallTatStatus = 'Pending';
    } else if (exportTatDays < 0 || financeTatDays < 0 || overallTatDays < 1) {
      overallTatStatus = 'Check Dates';
    } else if (overallTatDays <= ovrTarget) {
      overallTatStatus = 'Within TAT';
    } else {
      overallTatStatus = 'Delayed';
    }
  }

  const clearanceDays = diffDays(job.sbDate, job.leoDate);
  const profit =
    job.buy !== null || job.sell !== null ? (Number(job.sell) || 0) - (Number(job.buy) || 0) : null;

  // Operational billing lifecycle classification (separate from primary completion/TAT):
  // Live = not yet service-invoiced | Billed = invoiced, doc dispatch pending | Completed = invoiced & doc dispatched
  const isBilled = Boolean(job.serviceInvoiceDate);
  const isDispatched = Boolean(job.docDispatchDate);
  const lifecycleStatus = !isBilled
    ? 'Live'
    : !isDispatched
    ? 'Billed'
    : 'Completed';

  const jobRefDate = job.jobDate || job.docRecDate || job.sbDate || '';
  const dsrGroup = lifecycleStatus === 'Live' ? 'Live' : 'Cleared';

  const operationalCompleted = Boolean(
    job.docRecDate && job.sbDate && job.leoDate && job.docsToAccountsDate
  );

  const hasTatDateError =
    exportTatStatus === 'Check Dates' ||
    financeTatStatus === 'Check Dates' ||
    overallTatStatus === 'Check Dates';
  const hasDateError = hasTatDateError || (job.dataIssues && job.dataIssues.length > 0);

  // Completed requires ALL Export operational milestones + billing + required doc dispatch + clean dates
  const isCompleted = Boolean(operationalCompleted && isBilled && isDispatched && !hasTatDateError);

  const effectiveTat =
    overallTatStatus === 'Within TAT' || overallTatStatus === 'Delayed'
      ? overallTatStatus
      : exportTatStatus;

  // Mutually exclusive primary completion / SLA category:
  // Total Jobs = Completed + Out of TAT + In TAT + Pending / Check Dates
  let primaryCategory = 'Pending / Check Dates';
  if (isCompleted) {
    primaryCategory = 'Completed';
  } else if (hasTatDateError || !operationalCompleted) {
    primaryCategory = 'Pending / Check Dates';
  } else if (effectiveTat === 'Delayed' || financeTatStatus === 'Delayed') {
    primaryCategory = 'Out of TAT';
  } else if (effectiveTat === 'Within TAT') {
    primaryCategory = 'In TAT';
  }

  const jobTatStatus = isCompleted
    ? 'Completed'
    : hasTatDateError
    ? 'Check Dates'
    : primaryCategory === 'Out of TAT'
    ? 'Out of TAT'
    : primaryCategory === 'In TAT'
    ? 'In TAT'
    : 'Pending';

  let jobStatus = job.manualStatus || '';
  if (!jobStatus) {
    if (isCompleted) jobStatus = 'Completed';
    else if (primaryCategory === 'Out of TAT') jobStatus = 'Delayed';
    else if (job.sbDate && !job.leoDate) jobStatus = 'Customs Pending';
    else jobStatus = 'In Progress';
  }

  const billingStatus = isBilled ? 'Billed' : 'Pending Billing';

  const ageingDays = jobRefDate && !isCompleted ? Math.max(0, diffDays(jobRefDate, refToday) || 0) : 0;
  const egmInfo = classifyExportEgm(job);

  return {
    ...job,
    exportTatDays,
    exportTatStatus,
    financeTatDays,
    financeTatStatus,
    overallTatDays,
    overallTatStatus,
    clearanceDays,
    profit,
    isBilled,
    isDispatched,
    operationalCompleted,
    isCompleted,
    primaryCategory,
    jobTatStatus,
    lifecycleStatus,
    jobRefDate,
    dsrGroup,
    hasTatDateError,
    hasDateError,
    jobStatus,
    billingStatus,
    ageingDays,
    ...egmInfo,
  };
}

// KRA Score formula from KPI_KRA_IMPORT & KPI_KRA_EXPORT row 35
export function computeExecutiveKraRows(enrichedJobs, isImport, weights = { tat: 0.6, amendment: 0.2, clean: 0.2 }) {
  const byExec = new Map();

  for (const j of enrichedJobs) {
    const exec = j.userName || '(No Executive)';
    if (!byExec.has(exec)) {
      byExec.set(exec, {
        executive: exec,
        jobs: 0,
        tatSum: 0,
        tatCount: 0,
        withinTat: 0,
        delayed: 0,
        pendingHandover: 0,
        amendments: 0,
        dataIssues: 0,
        gp: 0,
        sell: 0,
        buy: 0,
        invoiceAmount: 0,
        invoicesRaised: 0,
      });
    }
    const acc = byExec.get(exec);
    acc.jobs += 1;

    const mainTatDays = isImport ? j.importTatDays : j.exportTatDays;
    const mainTatStatus = isImport ? j.importTatStatus : j.exportTatStatus;

    if (mainTatDays !== null && mainTatDays >= 0) {
      acc.tatSum += mainTatDays;
      acc.tatCount += 1;
    }
    if (mainTatStatus === 'Within TAT') acc.withinTat += 1;
    else if (mainTatStatus === 'Delayed') acc.delayed += 1;
    else if (mainTatStatus === 'Pending') acc.pendingHandover += 1;

    if (String(j.remarks || '').toLowerCase().includes('amendment')) acc.amendments += 1;
    if (j.hasDateError || (j.dataIssues && j.dataIssues.length > 0)) acc.dataIssues += 1;

    if (j.buy !== null) acc.buy += Number(j.buy) || 0;
    if (j.sell !== null) acc.sell += Number(j.sell) || 0;
    if (j.profit !== null) acc.gp += Number(j.profit) || 0;
    if (j.invoiceAmount !== null) acc.invoiceAmount += Number(j.invoiceAmount) || 0;
    if (j.serviceInvoiceNo) acc.invoicesRaised += 1;
  }

  return Array.from(byExec.values())
    .map((row) => {
      const avgTat = row.tatCount > 0 ? row.tatSum / row.tatCount : null;
      const evaluated = row.withinTat + row.delayed;
      const pctWithinTat = evaluated > 0 ? row.withinTat / evaluated : null;
      const kraScore =
        row.jobs > 0
          ? (pctWithinTat ?? 0) * weights.tat +
            (1 - row.amendments / row.jobs) * weights.amendment +
            (1 - row.dataIssues / row.jobs) * weights.clean
          : null;

      let rating = '—';
      if (kraScore !== null) {
        if (kraScore >= 0.9) rating = 'Excellent';
        else if (kraScore >= 0.75) rating = 'Good';
        else if (kraScore >= 0.6) rating = 'Needs Improvement';
        else rating = 'Critical';
      }

      return {
        ...row,
        avgTat,
        pctWithinTat,
        kraScore,
        rating,
      };
    })
    .sort((a, b) => b.jobs - a.jobs);
}

// KPS-FF-Master Sheet Purchase & Sales + Job P&L Register calculations
export function computePurchaseSaleLine(line, stdGstRate = 0.18) {
  const net = Number(line.netAmount) || 0;
  const gstApplied =
    line.gstActual !== null && line.gstActual !== undefined && line.gstActual !== ''
      ? Number(line.gstActual)
      : net * (line.gstPct !== null && line.gstPct !== undefined && line.gstPct !== '' ? Number(line.gstPct) : stdGstRate);
  const total = net + gstApplied;
  const isSale = line.type === 'Sale';
  const lineStatus = isSale
    ? !line.billNo || line.billNo === 'TBA' || !line.billDate
      ? 'Pending invoice'
      : 'Invoiced'
    : net === 0 || !line.billDate
    ? 'Bill awaited'
    : 'Booked';

  return {
    ...line,
    netAmount: net,
    gstApplied,
    total,
    lineStatus,
  };
}

export function computeFfJobPnL(ffJobs, purchaseSales, jobIndirect = []) {
  const computedLines = purchaseSales.map((l) => computePurchaseSaleLine(l));
  const masterJobSet = new Set(ffJobs.map((j) => j.jobNo));

  const linesWithMatch = computedLines.map((l) => ({
    ...l,
    matchedInMaster: masterJobSet.has(l.jobNo),
  }));

  const pnlRows = ffJobs.map((job) => {
    const jobSales = linesWithMatch.filter((l) => l.type === 'Sale' && l.jobNo === job.jobNo);
    const jobPurchases = linesWithMatch.filter((l) => l.type === 'Purchase' && l.jobNo === job.jobNo);
    const billingJobNo = job.leadJobNo || job.jobNo;
    const invoicedSales = linesWithMatch.filter(
      (l) => l.type === 'Sale' && l.jobNo === billingJobNo && l.lineStatus === 'Invoiced'
    );
    const allBillingJobSales = linesWithMatch.filter((l) => l.type === 'Sale' && l.jobNo === billingJobNo);

    const saleNet = jobSales.reduce((s, l) => s + l.netAmount, 0);
    const saleGst = jobSales.reduce((s, l) => s + l.gstApplied, 0);
    const saleTotal = saleNet + saleGst;

    const purKpsWw = jobPurchases
      .filter((l) => l.book === 'KPS Worldwide')
      .reduce((s, l) => s + l.netAmount, 0);
    const purKpsCo = jobPurchases
      .filter((l) => l.book === 'KPS & Co')
      .reduce((s, l) => s + l.netAmount, 0);
    const purNet = jobPurchases.reduce((s, l) => s + l.netAmount, 0);
    const purGst = jobPurchases.reduce((s, l) => s + l.gstApplied, 0);
    const purTotal = purNet + purGst;

    const indirectAmt = jobIndirect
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

    const billingStatus =
      invoicedSales.length === 0
        ? 'Not Billed'
        : invoicedSales.length < allBillingJobSales.length
        ? 'Partly Billed'
        : 'Billing Completed';

    const lastInvoiceDate = invoicedSales
      .map((l) => l.billDate)
      .filter(Boolean)
      .sort()
      .pop() || '';

    const monthKey = job.jobDate ? job.jobDate.slice(0, 7) : '';

    return {
      ...job,
      monthKey,
      saleLines: jobSales.length,
      saleNet,
      saleGst,
      saleTotal,
      purchaseLines: jobPurchases.length,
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
      billingStatus,
      lastInvoiceDate,
    };
  });

  return { linesWithMatch, pnlRows };
}

export function getFfIncentiveBand(scoreRatio, bands) {
  if (scoreRatio === null || scoreRatio === undefined || Number.isNaN(scoreRatio)) {
    return { performance: 'No Data', payoutPct: null };
  }
  const sorted = [...bands].sort((a, b) => b.minScore - a.minScore);
  for (const b of sorted) {
    if (scoreRatio >= b.minScore) {
      return { performance: b.performance, payoutPct: b.payoutPct };
    }
  }
  return { performance: 'Needs Improvement', payoutPct: 0 };
}
