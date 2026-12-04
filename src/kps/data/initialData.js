// Actual Excel-backed initial dataset for KPS Logistics Phase 1
// Loaded from parsed worksheets in public/assets/aistudio/*.csv via excelSeedData.json

import excelSeed from './excelSeedData.json';
import { DEFAULT_TAT_CONFIG } from '../utils/calculations.js';
import { DEFAULT_FF_INCENTIVE_BANDS, DEFAULT_FF_TAT_LIMITS } from '../utils/ffCalculations.js';
import { DEFAULT_OPS_KPIS, DEFAULT_OPS_KRAS } from '../utils/kpiKraEngine.js';
import { createSampleDoDeposits, createSampleTransportFleet } from './managementSampleData.js';

export const STORAGE_KEY = 'kps_logistics_phase1_excel_v2';
export const AUTH_STORAGE_KEY = 'kps_logistics_phase1_auth_v1';

const DEFAULT_SETTINGS = {
  company: {
    name: 'KPS Worldwide / KPS Logistics',
    shortName: 'KPS Worldwide',
    financialYear: 'FY 2026-27',
    gstin: '33AABCK0000A1Z0',
    pan: 'AABCK0000A',
    address: 'Chennai Operations & Corporate Desk, Tamil Nadu, India',
    email: 'ops@kpsworldwide.in',
    phone: '+91 44 0000 0000',
  },
  profile: {
    name: 'KPS Operations Admin',
    role: 'Operations & Logistics Controller',
    email: 'admin@kpsworldwide.in',
    branch: 'Chennai HQ',
  },
  theme: {
    mode: 'light',
    density: 'comfortable',
    sidebarCollapsedDefault: false,
  },
  reports: {
    defaultPageSize: 15,
    rowsPerPage: 15,
    dateFormat: 'DD-MMM-YYYY',
    includeLetterheadOnPrint: true,
    defaultDsrFormat: 'Customer DSR',
  },
  kpiConfig: {
    targetMetThreshold: 90,
    warningThreshold: 75,
    kraWeights: { tat: 0.6, amendment: 0.2, clean: 0.2 },
    goalWithinTatPct: 95,
  },
  tatConfig: { ...DEFAULT_TAT_CONFIG },
  ffTatLimits: { ...DEFAULT_FF_TAT_LIMITS },
};

export function createInitialData() {
  const clone = (obj) => JSON.parse(JSON.stringify(obj));

  return {
    importJobs: clone(excelSeed.importJobs),
    exportJobs: clone(excelSeed.exportJobs),
    ffJobs: clone(excelSeed.ffJobs),
    purchaseSales: clone(excelSeed.purchaseSales),
    pricingKpis: clone(excelSeed.pricingKpis),
    officeOverheads: clone(excelSeed.officeOverheads),
    jobIndirectExpenses: clone(excelSeed.jobIndirectExpenses),
    ffKpis: clone(excelSeed.ffKpis),
    opsKpis: clone(DEFAULT_OPS_KPIS),
    opsKras: clone(DEFAULT_OPS_KRAS),
    incentiveBands:
      Array.isArray(excelSeed.incentiveBands) &&
      excelSeed.incentiveBands.some((b) => b.performance === 'Excellent')
        ? clone(excelSeed.incentiveBands)
        : clone(DEFAULT_FF_INCENTIVE_BANDS),
    slaParameters: clone(excelSeed.slaParameters),
    ffIncentives: clone(excelSeed.ffIncentives),
    dsrColumnsImport: clone(excelSeed.dsrColumnsImport),
    dsrColumnsExport: clone(excelSeed.dsrColumnsExport),
    customers: clone(excelSeed.customers),
    billingParties: clone(excelSeed.billingParties),
    employees: clone(excelSeed.employees),
    departments: clone(excelSeed.departments),
    doDeposits: createSampleDoDeposits(),
    transportFleet: createSampleTransportFleet(),
    sourceAudit: clone(excelSeed.sourceAudit),
    importLogs: [
      {
        id: 'IMP-BATCH-INITIAL',
        timestamp: excelSeed.sourceAudit.generatedAt.slice(0, 16).replace('T', ' '),
        source: 'Uploaded KPS Excel CSV Package (public/assets/aistudio/)',
        filesRead: excelSeed.sourceAudit.csvFilesPresent,
        manifestTotal: excelSeed.sourceAudit.manifestEntries,
        counts: clone(excelSeed.sourceAudit.moduleCounts),
        duplicatesSkipped:
          excelSeed.sourceAudit.moduleCounts.importDuplicatesSkipped +
          excelSeed.sourceAudit.moduleCounts.exportDuplicatesSkipped,
        warnings:
          excelSeed.sourceAudit.moduleCounts.importWarnings +
          excelSeed.sourceAudit.moduleCounts.exportWarnings,
        status: 'Loaded (with missing workbook notices)',
      },
    ],
    settings: clone(DEFAULT_SETTINGS),
    meta: {
      datasetMode: 'Actual Excel Data (CSV Package)',
      lastImportedAt: excelSeed.sourceAudit.generatedAt.slice(0, 16).replace('T', ' '),
    },
  };
}
