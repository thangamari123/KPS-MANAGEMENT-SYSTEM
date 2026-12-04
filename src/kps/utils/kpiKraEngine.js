import { computeExecutiveKraRows } from './calculations.js';
import { groupRecordsByMonth } from './periodFilters.js';

export const DEFAULT_OPS_KPIS = [
  // Import KPIs
  {
    id: 'IMP-KPI-1',
    category: 'Import',
    name: 'Import Operational SLA Compliance',
    description: 'Percentage of evaluated Import jobs completing docs handover within operational TAT SLA.',
    measurementType: 'Higher is Better',
    metricKey: 'opsSlaPct',
    target: 90,
    unit: '%',
    weightage: 30,
    reportingFrequency: 'Monthly',
    department: 'Import Department',
    assignedEmployee: 'All',
    active: true,
    updatedAt: 'System Default',
    updatedBy: 'System',
  },
  {
    id: 'IMP-KPI-2',
    category: 'Import',
    name: 'Avg Import Operational TAT',
    description: 'Average turnaround days from BOE Date to Docs to Accounts handover.',
    measurementType: 'Lower is Better',
    metricKey: 'avgOpsTat',
    target: 1,
    unit: 'Days',
    weightage: 20,
    reportingFrequency: 'Monthly',
    department: 'Import Department',
    assignedEmployee: 'All',
    active: true,
    updatedAt: 'System Default',
    updatedBy: 'System',
  },
  {
    id: 'IMP-KPI-3',
    category: 'Import',
    name: 'Import Finance & Billing SLA Compliance',
    description: 'Percentage of evaluated Import jobs billed within Finance TAT SLA.',
    measurementType: 'Higher is Better',
    metricKey: 'finSlaPct',
    target: 90,
    unit: '%',
    weightage: 20,
    reportingFrequency: 'Monthly',
    department: 'Finance & Accounts',
    assignedEmployee: 'All',
    active: true,
    updatedAt: 'System Default',
    updatedBy: 'System',
  },
  {
    id: 'IMP-KPI-4',
    category: 'Import',
    name: 'Import Job Completion Rate',
    description: 'Percentage of unique Import jobs with all operational and billing milestones completed.',
    measurementType: 'Higher is Better',
    metricKey: 'completionPct',
    target: 85,
    unit: '%',
    weightage: 15,
    reportingFrequency: 'Monthly',
    department: 'Import Department',
    assignedEmployee: 'All',
    active: true,
    updatedAt: 'System Default',
    updatedBy: 'System',
  },
  {
    id: 'IMP-KPI-5',
    category: 'Import',
    name: 'Clean Record & Zero Amendment Rate',
    description: 'Percentage of Import jobs processed without date errors or remark amendments.',
    measurementType: 'Higher is Better',
    metricKey: 'cleanRatePct',
    target: 95,
    unit: '%',
    weightage: 15,
    reportingFrequency: 'Monthly',
    department: 'Import Department',
    assignedEmployee: 'All',
    active: true,
    updatedAt: 'System Default',
    updatedBy: 'System',
  },
  // Export KPIs
  {
    id: 'EXP-KPI-1',
    category: 'Export',
    name: 'Export Operational SLA Compliance',
    description: 'Percentage of evaluated Export jobs completing docs handover within operational TAT SLA.',
    measurementType: 'Higher is Better',
    metricKey: 'opsSlaPct',
    target: 90,
    unit: '%',
    weightage: 30,
    reportingFrequency: 'Monthly',
    department: 'Export Department',
    assignedEmployee: 'All',
    active: true,
    updatedAt: 'System Default',
    updatedBy: 'System',
  },
  {
    id: 'EXP-KPI-2',
    category: 'Export',
    name: 'Avg Export Operational TAT',
    description: 'Average turnaround days from LEO Date to Docs to Accounts handover.',
    measurementType: 'Lower is Better',
    metricKey: 'avgOpsTat',
    target: 1,
    unit: 'Days',
    weightage: 20,
    reportingFrequency: 'Monthly',
    department: 'Export Department',
    assignedEmployee: 'All',
    active: true,
    updatedAt: 'System Default',
    updatedBy: 'System',
  },
  {
    id: 'EXP-KPI-3',
    category: 'Export',
    name: 'Export Billing & Dispatch Completion Rate',
    description: 'Percentage of unique Export jobs with billing and document dispatch completed.',
    measurementType: 'Higher is Better',
    metricKey: 'completionPct',
    target: 85,
    unit: '%',
    weightage: 20,
    reportingFrequency: 'Monthly',
    department: 'Export Department',
    assignedEmployee: 'All',
    active: true,
    updatedAt: 'System Default',
    updatedBy: 'System',
  },
  {
    id: 'EXP-KPI-4',
    category: 'Export',
    name: 'Export Finance SLA Compliance',
    description: 'Percentage of evaluated Export jobs invoiced within Finance TAT SLA.',
    measurementType: 'Higher is Better',
    metricKey: 'finSlaPct',
    target: 90,
    unit: '%',
    weightage: 15,
    reportingFrequency: 'Monthly',
    department: 'Finance & Accounts',
    assignedEmployee: 'All',
    active: true,
    updatedAt: 'System Default',
    updatedBy: 'System',
  },
  {
    id: 'EXP-KPI-5',
    category: 'Export',
    name: 'Clean Record & Zero Amendment Rate',
    description: 'Percentage of Export jobs processed without date errors or remark amendments.',
    measurementType: 'Higher is Better',
    metricKey: 'cleanRatePct',
    target: 95,
    unit: '%',
    weightage: 15,
    reportingFrequency: 'Monthly',
    department: 'Export Department',
    assignedEmployee: 'All',
    active: true,
    updatedAt: 'System Default',
    updatedBy: 'System',
  },
];

export const DEFAULT_OPS_KRAS = [
  {
    id: 'IMP-KRA-1',
    category: 'Import',
    kraName: 'Timely Import Clearance & Handover',
    description: 'Ensure Import files move from BOE to Docs to Accounts within approved operational SLA.',
    assignedEmployee: 'All',
    department: 'Import Department',
    weightage: 40,
    target: 90,
    unit: '%',
    measurementType: 'Higher is Better',
    metricKey: 'opsSlaPct',
    reportingPeriod: 'FY 2026-27',
    active: true,
    updatedAt: 'System Default',
    updatedBy: 'System',
  },
  {
    id: 'IMP-KRA-2',
    category: 'Import',
    kraName: 'Import Billing & Dispatch Closure',
    description: 'Complete service invoicing and document dispatch for arrived Import shipments.',
    assignedEmployee: 'All',
    department: 'Finance & Accounts',
    weightage: 35,
    target: 85,
    unit: '%',
    measurementType: 'Higher is Better',
    metricKey: 'completionPct',
    reportingPeriod: 'FY 2026-27',
    active: true,
    updatedAt: 'System Default',
    updatedBy: 'System',
  },
  {
    id: 'IMP-KRA-3',
    category: 'Import',
    kraName: 'Import Documentation Quality',
    description: 'Maintain zero date errors and minimize billing/BOE amendments across Import jobs.',
    assignedEmployee: 'All',
    department: 'Import Department',
    weightage: 25,
    target: 95,
    unit: '%',
    measurementType: 'Higher is Better',
    metricKey: 'cleanRatePct',
    reportingPeriod: 'FY 2026-27',
    active: true,
    updatedAt: 'System Default',
    updatedBy: 'System',
  },
  {
    id: 'EXP-KRA-1',
    category: 'Export',
    kraName: 'Export LEO to Accounts SLA Adherence',
    description: 'Hand over Export job files to Accounts within target SLA after Let Export Order.',
    assignedEmployee: 'All',
    department: 'Export Department',
    weightage: 40,
    target: 90,
    unit: '%',
    measurementType: 'Higher is Better',
    metricKey: 'opsSlaPct',
    reportingPeriod: 'FY 2026-27',
    active: true,
    updatedAt: 'System Default',
    updatedBy: 'System',
  },
  {
    id: 'EXP-KRA-2',
    category: 'Export',
    kraName: 'Export Invoicing & Document Dispatch',
    description: 'Ensure timely service invoicing and document dispatch for all Export shipments.',
    assignedEmployee: 'All',
    department: 'Finance & Accounts',
    weightage: 35,
    target: 85,
    unit: '%',
    measurementType: 'Higher is Better',
    metricKey: 'completionPct',
    reportingPeriod: 'FY 2026-27',
    active: true,
    updatedAt: 'System Default',
    updatedBy: 'System',
  },
  {
    id: 'EXP-KRA-3',
    category: 'Export',
    kraName: 'Export Documentation & EGM Accuracy',
    description: 'Minimize amendments, date errors, and shipping delays across Export jobs.',
    assignedEmployee: 'All',
    department: 'Export Department',
    weightage: 25,
    target: 95,
    unit: '%',
    measurementType: 'Higher is Better',
    metricKey: 'cleanRatePct',
    reportingPeriod: 'FY 2026-27',
    active: true,
    updatedAt: 'System Default',
    updatedBy: 'System',
  },
];

export const KPI_METRIC_OPTIONS = [
  { key: 'opsSlaPct', label: 'Operational SLA Compliance (%)', defaultUnit: '%', defaultDir: 'Higher is Better' },
  { key: 'finSlaPct', label: 'Finance SLA Compliance (%)', defaultUnit: '%', defaultDir: 'Higher is Better' },
  { key: 'primarySlaPct', label: 'Primary SLA Achievement (%)', defaultUnit: '%', defaultDir: 'Higher is Better' },
  { key: 'completionPct', label: 'Job Completion Rate (%)', defaultUnit: '%', defaultDir: 'Higher is Better' },
  { key: 'billedPct', label: 'Jobs Billed Rate (%)', defaultUnit: '%', defaultDir: 'Higher is Better' },
  { key: 'cleanRatePct', label: 'Clean Record / Zero Amendment Rate (%)', defaultUnit: '%', defaultDir: 'Higher is Better' },
  { key: 'avgOpsTat', label: 'Average Operational TAT (Days)', defaultUnit: 'Days', defaultDir: 'Lower is Better' },
  { key: 'avgFinTat', label: 'Average Finance TAT (Days)', defaultUnit: 'Days', defaultDir: 'Lower is Better' },
  { key: 'avgOvrTat', label: 'Average Overall TAT (Days)', defaultUnit: 'Days', defaultDir: 'Lower is Better' },
];

export function deduplicateJobsByJobNo(jobs = []) {
  const seen = new Set();
  const out = [];
  for (const j of jobs) {
    const key = String(j?.jobNo || '').trim().toUpperCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(j);
  }
  return out;
}

export function computeMetricSnapshot(jobs = [], isImport = true) {
  const uniqueJobs = deduplicateJobsByJobNo(jobs);
  const total = uniqueJobs.length;

  let completed = 0;
  let inTat = 0;
  let outOfTat = 0;
  let pending = 0;
  let live = 0;
  let billed = 0;

  let opsWithin = 0;
  let opsDelayed = 0;
  let opsTatSum = 0;
  let opsTatCnt = 0;

  let finWithin = 0;
  let finDelayed = 0;
  let finTatSum = 0;
  let finTatCnt = 0;

  let ovrTatSum = 0;
  let ovrTatCnt = 0;

  let cleanCount = 0;

  for (const j of uniqueJobs) {
    if (j.primaryCategory === 'Completed' || j.isCompleted) completed += 1;
    else if (j.primaryCategory === 'Out of TAT') outOfTat += 1;
    else if (j.primaryCategory === 'In TAT') inTat += 1;
    else pending += 1;

    if (isImport) {
      if (!j.arrived) live += 1;
    } else {
      if (j.lifecycleStatus === 'Live') live += 1;
      if (j.lifecycleStatus === 'Billed' || j.lifecycleStatus === 'Completed' || j.serviceInvoiceDate) billed += 1;
    }

    const opsStatus = isImport ? j.importTatStatus : j.exportTatStatus;
    const opsDays = isImport ? j.importTatDays : j.exportTatDays;
    if (opsStatus === 'Within TAT') opsWithin += 1;
    else if (opsStatus === 'Delayed') opsDelayed += 1;
    if (opsDays !== null && opsDays !== undefined && opsDays >= 0) {
      opsTatSum += opsDays;
      opsTatCnt += 1;
    }

    if (j.financeTatStatus === 'Within TAT') finWithin += 1;
    else if (j.financeTatStatus === 'Delayed') finDelayed += 1;
    if (j.financeTatDays !== null && j.financeTatDays !== undefined && j.financeTatDays >= 0) {
      finTatSum += j.financeTatDays;
      finTatCnt += 1;
    }

    if (j.overallTatDays !== null && j.overallTatDays !== undefined && j.overallTatDays >= 0 && j.overallTatStatus !== 'Check Dates') {
      ovrTatSum += j.overallTatDays;
      ovrTatCnt += 1;
    }

    const hasAmendment = String(j.remarks || '').toLowerCase().includes('amendment');
    if (!j.hasDateError && !hasAmendment) cleanCount += 1;
  }

  const primaryEval = inTat + outOfTat;
  const opsEval = opsWithin + opsDelayed;
  const finEval = finWithin + finDelayed;

  return {
    total,
    completed,
    live,
    billed,
    inTat,
    outOfTat,
    pending,
    primarySlaPct: primaryEval > 0 ? (inTat / primaryEval) * 100 : null,
    opsSlaPct: opsEval > 0 ? (opsWithin / opsEval) * 100 : null,
    finSlaPct: finEval > 0 ? (finWithin / finEval) * 100 : null,
    completionPct: total > 0 ? (completed / total) * 100 : null,
    billedPct: total > 0 ? (billed / total) * 100 : null,
    cleanRatePct: total > 0 ? (cleanCount / total) * 100 : null,
    avgOpsTat: opsTatCnt > 0 ? opsTatSum / opsTatCnt : null,
    avgFinTat: finTatCnt > 0 ? finTatSum / finTatCnt : null,
    avgOvrTat: ovrTatCnt > 0 ? ovrTatSum / ovrTatCnt : null,
    opsWithin,
    opsDelayed,
    finWithin,
    finDelayed,
  };
}

export function evaluateAchievement(actual, target, measurementType = 'Higher is Better') {
  if (actual === null || actual === undefined || Number.isNaN(Number(actual))) {
    return { achievementPct: null, status: 'No Data' };
  }
  const numTarget = Number(target);
  if (!numTarget || numTarget <= 0 || Number.isNaN(numTarget)) {
    return { achievementPct: null, status: 'Not Configured' };
  }
  const numActual = Number(actual);
  let pct;
  if (measurementType === 'Lower is Better') {
    if (numActual <= 0) pct = 100;
    else pct = (numTarget / numActual) * 100;
  } else {
    pct = (numActual / numTarget) * 100;
  }
  const clamped = Math.max(0, Math.min(150, pct));
  let status = 'Critical';
  if (clamped >= 95) status = 'On Target';
  else if (clamped >= 80) status = 'Near Target';
  else if (clamped >= 60) status = 'Needs Attention';
  return { achievementPct: clamped, status };
}

export function evaluateKpiOrKraList(items = [], allUniqueJobs = [], isImport = true) {
  const globalSnap = computeMetricSnapshot(allUniqueJobs, isImport);

  const evaluated = items.map((item) => {
    const emp = item.assignedEmployee && item.assignedEmployee !== 'All' ? item.assignedEmployee : null;
    const scopedJobs = emp ? allUniqueJobs.filter((j) => j.userName === emp) : allUniqueJobs;
    const snap = emp ? computeMetricSnapshot(scopedJobs, isImport) : globalSnap;
    const actual = item.metricKey ? snap[item.metricKey] ?? null : null;
    const { achievementPct, status } = evaluateAchievement(actual, item.target, item.measurementType);
    const weight = Number(item.weightage) || 0;
    const weightedScore =
      item.active !== false && achievementPct !== null && weight > 0
        ? (achievementPct / 100) * weight
        : null;

    return {
      ...item,
      actual,
      achievementPct,
      status: item.active === false ? 'Inactive' : status,
      weightedScore,
      jobSampleCount: scopedJobs.length,
    };
  });

  const validWeighted = evaluated.filter((r) => r.active !== false && r.weightedScore !== null && Number(r.weightage) > 0);
  const totalApplicableWeight = validWeighted.reduce((s, r) => s + Number(r.weightage), 0);
  const totalWeightedPoints = validWeighted.reduce((s, r) => s + r.weightedScore, 0);
  const overallAchievementPct =
    totalApplicableWeight > 0 ? (totalWeightedPoints / totalApplicableWeight) * 100 : null;

  return {
    rows: evaluated,
    totalApplicableWeight,
    totalWeightedPoints,
    overallAchievementPct,
  };
}

export function buildMonthlyKpiTrends(uniqueJobs = [], kpis = [], isImport = true) {
  const months = groupRecordsByMonth(uniqueJobs, (j) => j.jobRefDate || j.jobDate || '');
  return months.map((m) => {
    const snap = computeMetricSnapshot(m.items, isImport);
    const kpiEval = evaluateKpiOrKraList(kpis, m.items, isImport);
    return {
      key: m.key,
      label: m.label,
      total: snap.total,
      completed: snap.completed,
      inTat: snap.inTat,
      outOfTat: snap.outOfTat,
      slaPct: snap.primarySlaPct !== null ? Math.round(snap.primarySlaPct * 10) / 10 : null,
      kpiAchievementPct:
        kpiEval.overallAchievementPct !== null ? Math.round(kpiEval.overallAchievementPct * 10) / 10 : null,
    };
  });
}

export function buildEmployeePerformanceRows(uniqueJobs = [], kpis = [], kras = [], isImport = true, kraWeights) {
  const baseRows = computeExecutiveKraRows(uniqueJobs, isImport, kraWeights);
  return baseRows.map((row) => {
    const empJobs = uniqueJobs.filter((j) => (j.userName || '(No Executive)') === row.executive);
    const snap = computeMetricSnapshot(empJobs, isImport);
    const empKpis = kpis.filter((k) => k.active !== false && (!k.assignedEmployee || k.assignedEmployee === 'All' || k.assignedEmployee === row.executive));
    const empKras = kras.filter((k) => k.active !== false && (!k.assignedEmployee || k.assignedEmployee === 'All' || k.assignedEmployee === row.executive));
    const kpiEval = evaluateKpiOrKraList(empKpis, empJobs, isImport);
    return {
      ...row,
      completedJobs: snap.completed,
      inTatJobs: snap.inTat,
      outOfTatJobs: snap.outOfTat,
      pendingJobs: snap.pending,
      primarySlaPct: snap.primarySlaPct,
      assignedKpiCount: empKpis.length,
      assignedKraCount: empKras.length,
      kpiAchievementPct: kpiEval.overallAchievementPct,
      overallScorePct: row.kraScore !== null ? row.kraScore * 100 : null,
    };
  });
}

export function computeImportActivityBreakdown(uniqueJobs = []) {
  const total = uniqueJobs.length;
  const activities = [
    { key: 'arrived', label: 'Vessel / Flight Arrived', count: uniqueJobs.filter((j) => Boolean(j.arrived || j.arrivalDate)).length },
    { key: 'boe', label: 'BOE Filed', count: uniqueJobs.filter((j) => Boolean(j.boeDate || j.boeNo)).length },
    { key: 'ooc', label: 'OOC Cleared', count: uniqueJobs.filter((j) => Boolean(j.oocDate)).length },
    { key: 'delivery', label: 'Delivery Completed', count: uniqueJobs.filter((j) => Boolean(j.deliveryDate)).length },
    { key: 'accounts', label: 'Docs to Accounts', count: uniqueJobs.filter((j) => Boolean(j.docsToAccountsDate)).length },
    { key: 'invoiced', label: 'Service Invoiced', count: uniqueJobs.filter((j) => Boolean(j.serviceInvoiceDate || j.serviceInvoiceNo)).length },
    { key: 'dispatched', label: 'Docs Dispatched', count: uniqueJobs.filter((j) => Boolean(j.docDispatchDate)).length },
  ];
  return activities.map((a) => ({
    ...a,
    pending: Math.max(0, total - a.count),
    pct: total > 0 ? (a.count / total) * 100 : null,
  }));
}

export function buildImportAutoKraRows(uniqueJobs = [], tatConfig = {}) {
  const execs = Array.from(new Set(uniqueJobs.map((j) => j.userName || '(Unassigned)'))).sort();
  const importTarget = Number(tatConfig?.importTargetDays) > 0 ? Number(tatConfig.importTargetDays) : null;
  const financeTarget = Number(tatConfig?.financeTargetDays) > 0 ? Number(tatConfig.financeTargetDays) : null;

  const areas = [
    {
      area: 'Import Operational Handover (BOE → Docs to A/c)',
      targetDays: importTarget,
      getStatus: (j) => j.importTatStatus,
      getDays: (j) => j.importTatDays,
    },
    {
      area: 'Import Billing & Finance Turnaround (Accounts → Invoice)',
      targetDays: financeTarget,
      getStatus: (j) => j.financeTatStatus,
      getDays: (j) => j.financeTatDays,
    },
    {
      area: 'End-to-End Import Clearance & Closure',
      targetDays: null, // No single overall target day configured in tatConfig
      getStatus: (j) => (j.isCompleted ? 'Within TAT' : j.primaryCategory === 'Out of TAT' ? 'Delayed' : 'Pending'),
      getDays: () => null,
    },
  ];

  const rows = [];
  for (const emp of execs) {
    const empJobs = uniqueJobs.filter((j) => (j.userName || '(Unassigned)') === emp);
    for (const def of areas) {
      let completed = 0;
      let delayed = 0;
      let pending = 0;
      let daySum = 0;
      let dayCnt = 0;

      for (const j of empJobs) {
        const st = def.getStatus(j);
        const d = def.getDays(j);
        if (st === 'Within TAT') completed += 1;
        else if (st === 'Delayed') delayed += 1;
        else pending += 1;
        if (d !== null && d !== undefined && d >= 0) {
          daySum += d;
          dayCnt += 1;
        }
      }

      const evaluated = completed + delayed;
      const slaCompliancePct = evaluated > 0 ? (completed / evaluated) * 100 : null;
      const avgDays = dayCnt > 0 ? daySum / dayCnt : null;

      let targetVsActual = 'No Approved Target';
      let achievementPct = null;
      if (def.targetDays !== null) {
        targetVsActual = `≤ ${def.targetDays}d vs ${avgDays !== null ? `${avgDays.toFixed(1)}d` : 'No Data'}`;
        if (avgDays !== null) {
          achievementPct = avgDays <= 0 ? 100 : Math.min(150, (def.targetDays / avgDays) * 100);
        }
      } else if (slaCompliancePct !== null) {
        targetVsActual = `Actual: ${slaCompliancePct.toFixed(1)}%`;
      }

      let perfStatus = 'No Data';
      if (slaCompliancePct !== null) {
        if (slaCompliancePct >= 90) perfStatus = 'On Target';
        else if (slaCompliancePct >= 75) perfStatus = 'Near Target';
        else if (slaCompliancePct >= 60) perfStatus = 'Needs Attention';
        else perfStatus = 'Critical';
      } else if (pending > 0) {
        perfStatus = 'Pending';
      }

      rows.push({
        id: `${emp}__${def.area}`,
        kraArea: def.area,
        assignedEmployee: emp,
        totalJobs: empJobs.length,
        completedJobs: completed,
        pendingJobs: pending,
        delayedJobs: delayed,
        avgDays,
        slaCompliancePct,
        targetVsActual,
        achievementPct,
        status: perfStatus,
      });
    }
  }

  return rows;
}

