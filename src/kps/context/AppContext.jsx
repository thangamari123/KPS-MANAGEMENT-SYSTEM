import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import { createInitialData, STORAGE_KEY, AUTH_STORAGE_KEY } from '../data/initialData.js';
import { REFERENCE_TODAY } from '../utils/formatters.js';
import {
  computeImportMetrics,
  computeExportMetrics,
  computeFfJobPnL,
} from '../utils/calculations.js';
import { importGenericCsvForRuntime, cleanText } from '../utils/csvImporter.js';

const AppContext = createContext(null);

function loadStoredData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialData();
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.importJobs) || !Array.isArray(parsed.exportJobs)) {
      return createInitialData();
    }
    return parsed;
  } catch {
    return createInitialData();
  }
}

function loadStoredAuth() {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && parsed.authenticated ? parsed : null;
  } catch {
    return null;
  }
}

function getNowTimestamp() {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${REFERENCE_TODAY} ${hh}:${mm}`;
}

export function AppProvider({ children }) {
  const [data, setData] = useState(loadStoredData);
  const [auth, setAuth] = useState(loadStoredAuth);
  const [activeNav, setActiveNav] = useState('dashboard');
  const [navParams, setNavParams] = useState(null);
  const [selectedJobModal, setSelectedJobModal] = useState(null);
  const [toasts, setToasts] = useState([]);
  const [confirmState, setConfirmState] = useState(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Ignore quota errors in restricted environments
    }
  }, [data]);

  useEffect(() => {
    const mode = data?.settings?.theme?.mode || 'light';
    const root = document.documentElement;
    if (mode === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
  }, [data?.settings?.theme?.mode]);

  const notify = useCallback((message, type = 'success', title = '') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, message, type, title }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const requestConfirm = useCallback(({ title, message, confirmLabel = 'Confirm', danger = false, onConfirm }) => {
    setConfirmState({ title, message, confirmLabel, danger, onConfirm });
  }, []);

  const closeConfirm = useCallback(() => {
    setConfirmState(null);
  }, []);

  const login = useCallback((username, password) => {
    if (username.trim() === 'admin' && password === 'admin123') {
      const session = {
        authenticated: true,
        username: 'admin',
        loginAt: getNowTimestamp(),
      };
      setAuth(session);
      try {
        localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session));
      } catch {
        // ignore
      }
      notify('Signed in to KPS Logistics Phase 1.', 'success', 'Welcome back');
      return { ok: true };
    }
    return { ok: false, error: 'Invalid credentials. Use admin / admin123.' };
  }, [notify]);

  const logout = useCallback(() => {
    setAuth(null);
    try {
      localStorage.removeItem(AUTH_STORAGE_KEY);
    } catch {
      // ignore
    }
    setActiveNav('dashboard');
    setNavParams(null);
    notify('You have been signed out.', 'info', 'Signed Out');
  }, [notify]);

  const navigateTo = useCallback((page, params = null) => {
    setActiveNav(page);
    setNavParams(params);
  }, []);

  const clearNavParams = useCallback(() => {
    setNavParams(null);
  }, []);

  // Computed operational datasets derived live from source fields & TAT settings
  const tatConfig = data.settings?.tatConfig;

  const computedImportJobs = useMemo(
    () => (data.importJobs || []).map((j) => computeImportMetrics(j, tatConfig, REFERENCE_TODAY)),
    [data.importJobs, tatConfig]
  );

  const computedExportJobs = useMemo(
    () => (data.exportJobs || []).map((j) => computeExportMetrics(j, tatConfig, REFERENCE_TODAY)),
    [data.exportJobs, tatConfig]
  );

  const allJobs = useMemo(
    () => [...computedImportJobs, ...computedExportJobs],
    [computedImportJobs, computedExportJobs]
  );

  const ffFinancials = useMemo(
    () => computeFfJobPnL(data.ffJobs || [], data.purchaseSales || [], data.jobIndirectExpenses || []),
    [data.ffJobs, data.purchaseSales, data.jobIndirectExpenses]
  );

  const lookups = useMemo(() => {
    const customers = {};
    (data.customers || []).forEach((c) => {
      customers[c.id] = c;
      if (c.name) customers[c.name.toUpperCase()] = c;
    });
    const billingParties = {};
    (data.billingParties || []).forEach((b) => {
      billingParties[b.id] = b;
      if (b.name) billingParties[b.name.toUpperCase()] = b;
    });
    const employees = {};
    (data.employees || []).forEach((e) => {
      employees[e.id] = e;
      if (e.name) employees[e.name.toUpperCase()] = e;
    });
    const departments = {};
    (data.departments || []).forEach((d) => {
      departments[d.id] = d;
    });
    return { customers, billingParties, employees, departments };
  }, [data.customers, data.billingParties, data.employees, data.departments]);

  // Add Import or Export job with duplicate Job No check & master sync
  const addJob = useCallback((jobType, payload) => {
    const cleanJobNo = cleanText(payload.jobNo);
    const cleanCustomer = cleanText(payload.customerName);
    if (!cleanJobNo) {
      notify('Job No is required.', 'error', 'Validation Error');
      return { ok: false, error: 'Job No is required.' };
    }
    if (!cleanCustomer) {
      notify('Customer Name is required.', 'error', 'Validation Error');
      return { ok: false, error: 'Customer Name is required.' };
    }

    const key = jobType === 'Import' ? 'importJobs' : 'exportJobs';
    const existingList = data[key] || [];
    if (existingList.some((j) => j.jobNo && j.jobNo.toLowerCase() === cleanJobNo.toLowerCase())) {
      const msg = `Duplicate ${jobType} Job No "${cleanJobNo}" already exists in the register.`;
      notify(msg, 'error', 'Duplicate Prevented');
      return { ok: false, error: msg };
    }

    const idPrefix = jobType === 'Import' ? 'IMP' : 'EXP';
    const newRec = {
      ...payload,
      id: `${idPrefix}-${cleanJobNo}-${Date.now().toString().slice(-4)}`,
      jobType,
      jobNo: cleanJobNo,
      customerName: cleanCustomer,
      billingParty: cleanText(payload.billingParty) || cleanCustomer,
      userName: cleanText(payload.userName),
      buy: payload.buy !== '' && payload.buy !== null && payload.buy !== undefined ? Number(payload.buy) : null,
      sell: payload.sell !== '' && payload.sell !== null && payload.sell !== undefined ? Number(payload.sell) : null,
      invoiceAmount:
        payload.invoiceAmount !== '' && payload.invoiceAmount !== null && payload.invoiceAmount !== undefined
          ? Number(payload.invoiceAmount)
          : null,
    };

    setData((prev) => {
      const nextCustomers = [...prev.customers];
      if (!nextCustomers.some((c) => c.name.toUpperCase() === cleanCustomer.toUpperCase())) {
        nextCustomers.unshift({
          id: `CUST-${String(nextCustomers.length + 1).padStart(3, '0')}`,
          name: cleanCustomer,
          segment: jobType,
          importJobs: jobType === 'Import' ? 1 : 0,
          exportJobs: jobType === 'Export' ? 1 : 0,
          ffJobs: 0,
          active: true,
        });
      }
      const nextBps = [...prev.billingParties];
      const bpName = newRec.billingParty;
      if (bpName && !nextBps.some((b) => b.name.toUpperCase() === bpName.toUpperCase())) {
        nextBps.unshift({
          id: `BP-${String(nextBps.length + 1).padStart(3, '0')}`,
          name: bpName,
          linkedCustomer: cleanCustomer,
          segment: jobType,
          jobCount: 1,
          active: true,
        });
      }
      const nextEmps = [...prev.employees];
      if (newRec.userName && !nextEmps.some((e) => e.name.toUpperCase() === newRec.userName.toUpperCase())) {
        nextEmps.push({
          id: `EMP-${String(nextEmps.length + 1).padStart(3, '0')}`,
          name: newRec.userName,
          department: jobType,
          importJobs: jobType === 'Import' ? 1 : 0,
          exportJobs: jobType === 'Export' ? 1 : 0,
          active: true,
        });
      }

      return {
        ...prev,
        [key]: [newRec, ...prev[key]],
        customers: nextCustomers,
        billingParties: nextBps,
        employees: nextEmps,
      };
    });

    notify(`Added ${jobType} Job ${cleanJobNo}. Dashboards & KPIs recalculated.`, 'success', 'Job Added');
    return { ok: true };
  }, [data, notify]);

  const updateJob = useCallback((jobType, jobId, patch) => {
    const key = jobType === 'Import' ? 'importJobs' : 'exportJobs';
    setData((prev) => ({
      ...prev,
      [key]: prev[key].map((j) => (j.id === jobId ? { ...j, ...patch } : j)),
    }));
    setSelectedJobModal((prev) => {
      if (!prev || prev.id !== jobId) return prev;
      const merged = { ...prev, ...patch };
      return jobType === 'Import'
        ? computeImportMetrics(merged, tatConfig, REFERENCE_TODAY)
        : computeExportMetrics(merged, tatConfig, REFERENCE_TODAY);
    });
    notify(`${jobType} job updated. KPIs, TATs & DSR refreshed.`, 'success', 'Record Updated');
  }, [notify, tatConfig]);

  const deleteJob = useCallback((jobType, jobId) => {
    const key = jobType === 'Import' ? 'importJobs' : 'exportJobs';
    setData((prev) => ({
      ...prev,
      [key]: prev[key].filter((j) => j.id !== jobId),
    }));
    setSelectedJobModal((prev) => (prev && prev.id === jobId ? null : prev));
    notify(`${jobType} job removed from register.`, 'info', 'Job Deleted');
  }, [notify]);

  // Freight Forwarding Master CRUD
  const addFfJob = useCallback((payload) => {
    const jobNo = cleanText(payload.jobNo);
    if (!jobNo) return { ok: false, error: 'FF Job No is required.' };
    if ((data.ffJobs || []).some((j) => j.jobNo.toLowerCase() === jobNo.toLowerCase())) {
      const msg = `Duplicate FF Job No "${jobNo}" already exists.`;
      notify(msg, 'error', 'Duplicate Prevented');
      return { ok: false, error: msg };
    }
    const newJob = {
      ...payload,
      id: `FF-${jobNo}-${Date.now().toString().slice(-3)}`,
      jobNo,
    };
    setData((prev) => ({ ...prev, ffJobs: [newJob, ...prev.ffJobs] }));
    notify(`Freight Forwarding job ${jobNo} created.`, 'success', 'FF Job Added');
    return { ok: true };
  }, [data.ffJobs, notify]);

  const updateFfJob = useCallback((id, patch) => {
    setData((prev) => ({
      ...prev,
      ffJobs: prev.ffJobs.map((j) => (j.id === id ? { ...j, ...patch } : j)),
    }));
    notify('FF Master job updated.', 'success', 'FF Job Saved');
  }, [notify]);

  const deleteFfJob = useCallback((id) => {
    setData((prev) => ({
      ...prev,
      ffJobs: prev.ffJobs.filter((j) => j.id !== id),
    }));
    notify('FF Master job deleted.', 'info', 'FF Job Deleted');
  }, [notify]);

  // Purchase & Sales CRUD
  const addPurchaseSaleLine = useCallback((payload) => {
    const line = {
      ...payload,
      id: `PS-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      netAmount: Number(payload.netAmount) || 0,
      gstPct: payload.gstPct !== '' && payload.gstPct !== null ? Number(payload.gstPct) : null,
      gstActual: payload.gstActual !== '' && payload.gstActual !== null ? Number(payload.gstActual) : null,
    };
    setData((prev) => ({
      ...prev,
      purchaseSales: [line, ...prev.purchaseSales],
    }));
    notify(`${line.type} line added for Job ${line.jobNo}. Job P&L recalculated.`, 'success', 'Ledger Updated');
  }, [notify]);

  const deletePurchaseSaleLine = useCallback((id) => {
    setData((prev) => ({
      ...prev,
      purchaseSales: prev.purchaseSales.filter((l) => l.id !== id),
    }));
    notify('Purchase/Sale line removed.', 'info', 'Line Deleted');
  }, [notify]);

  // Indirect Expenses
  const updateOfficeOverhead = useCallback((id, monthKey, value) => {
    const num = value === '' ? 0 : Number(value) || 0;
    setData((prev) => ({
      ...prev,
      officeOverheads: prev.officeOverheads.map((oh) =>
        oh.id === id ? { ...oh, monthly: { ...oh.monthly, [monthKey]: num } } : oh
      ),
    }));
    notify('Office overhead updated.', 'success', 'Overheads Saved');
  }, [notify]);

  // Pricing KPI CRUD
  const addPricingQuote = useCallback((payload) => {
    const ref = cleanText(payload.ref);
    if (ref && (data.pricingKpis || []).some((p) => p.ref === ref)) {
      notify(`Duplicate Inquiry/Quote Ref "${ref}".`, 'error', 'Duplicate Prevented');
      return { ok: false };
    }
    const rec = {
      ...payload,
      id: `PRQ-${Date.now()}`,
      buyRate: payload.buyRate !== '' && payload.buyRate !== null ? Number(payload.buyRate) : null,
      sellRate: payload.sellRate !== '' && payload.sellRate !== null ? Number(payload.sellRate) : null,
      teuUnits: payload.teuUnits !== '' && payload.teuUnits !== null ? Number(payload.teuUnits) : null,
    };
    setData((prev) => ({ ...prev, pricingKpis: [rec, ...prev.pricingKpis] }));
    notify('Pricing inquiry/quote added.', 'success', 'Pricing KPI Updated');
    return { ok: true };
  }, [data.pricingKpis, notify]);

  const updatePricingQuote = useCallback((id, patch) => {
    setData((prev) => ({
      ...prev,
      pricingKpis: prev.pricingKpis.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    }));
    notify('Pricing quote updated.', 'success', 'Quote Saved');
  }, [notify]);

  const deletePricingQuote = useCallback((id) => {
    setData((prev) => ({
      ...prev,
      pricingKpis: prev.pricingKpis.filter((p) => p.id !== id),
    }));
    notify('Pricing inquiry removed.', 'info', 'Quote Deleted');
  }, [notify]);

  // FF KPI Settings & Incentives
  const updateFfKpiSetting = useCallback((id, patch) => {
    setData((prev) => ({
      ...prev,
      ffKpis: prev.ffKpis.map((k) => (k.id === id ? { ...k, ...patch } : k)),
    }));
    notify('FF KPI setting updated.', 'success', 'KPI Saved');
  }, [notify]);

  const updateFfIncentive = useCallback((id, patch) => {
    setData((prev) => ({
      ...prev,
      ffIncentives: prev.ffIncentives.map((inc) => (inc.id === id ? { ...inc, ...patch } : inc)),
    }));
    notify('Incentive payout updated.', 'success', 'Incentive Saved');
  }, [notify]);

  // DSR_COLUMNS configurability
  const updateDsrColumn = useCallback((dsrType, masterColumn, patch) => {
    const key = dsrType === 'Export' ? 'dsrColumnsExport' : 'dsrColumnsImport';
    setData((prev) => ({
      ...prev,
      [key]: prev[key].map((c) => (c.masterColumn === masterColumn ? { ...c, ...patch } : c)),
    }));
  }, []);

  // Runtime CSV Importer
  const importCsvDataset = useCallback((csvText, filename) => {
    const result = importGenericCsvForRuntime(csvText, filename, data);
    if (!result.ok) {
      notify(result.errors?.[0] || 'CSV import failed.', 'error', 'Import Error');
      return result;
    }

    const ts = getNowTimestamp();
    setData((prev) => {
      const next = { ...prev };
      if (result.module === 'import_sheet1') {
        next.importJobs = [...result.records, ...prev.importJobs];
      } else if (result.module === 'export_sheet1') {
        next.exportJobs = [...result.records, ...prev.exportJobs];
      } else if (result.module === 'ff_master_data') {
        next.ffJobs = [...result.records, ...prev.ffJobs];
      } else if (result.module === 'ff_purchase_sales') {
        next.purchaseSales = [...result.records, ...prev.purchaseSales];
      } else if (result.module === 'ff_pricing_kpi') {
        next.pricingKpis = [...result.records, ...prev.pricingKpis];
      } else if (result.module === 'dsr_columns_import') {
        next.dsrColumnsImport = result.records;
      } else if (result.module === 'dsr_columns_export') {
        next.dsrColumnsExport = result.records;
      }

      // Auto-sync new customers/employees from imported Import/Export records
      if (result.module === 'import_sheet1' || result.module === 'export_sheet1') {
        const custMap = new Map(prev.customers.map((c) => [c.name.toUpperCase(), c]));
        const empMap = new Map(prev.employees.map((e) => [e.name.toUpperCase(), e]));
        const seg = result.module === 'import_sheet1' ? 'Import' : 'Export';
        result.records.forEach((r) => {
          if (r.customerName && !custMap.has(r.customerName.toUpperCase())) {
            custMap.set(r.customerName.toUpperCase(), {
              id: `CUST-${String(custMap.size + 1).padStart(3, '0')}`,
              name: r.customerName,
              segment: seg,
              importJobs: seg === 'Import' ? 1 : 0,
              exportJobs: seg === 'Export' ? 1 : 0,
              ffJobs: 0,
              active: true,
            });
          }
          if (r.userName && !empMap.has(r.userName.toUpperCase())) {
            empMap.set(r.userName.toUpperCase(), {
              id: `EMP-${String(empMap.size + 1).padStart(3, '0')}`,
              name: r.userName,
              department: seg,
              importJobs: seg === 'Import' ? 1 : 0,
              exportJobs: seg === 'Export' ? 1 : 0,
              active: true,
            });
          }
        });
        next.customers = Array.from(custMap.values());
        next.employees = Array.from(empMap.values());
      }

      const logEntry = {
        id: `IMP-CSV-${Date.now().toString().slice(-5)}`,
        timestamp: ts,
        source: filename,
        module: result.module,
        imported: result.stats.imported,
        duplicatesSkipped: result.stats.skippedDuplicates,
        warnings: result.stats.warnings,
        status: result.stats.imported > 0 ? 'Imported' : 'No New Rows',
      };
      next.importLogs = [logEntry, ...(prev.importLogs || [])];
      next.meta = { ...prev.meta, lastImportedAt: ts };
      return next;
    });

    notify(
      `Imported ${result.stats.imported} record(s) into ${result.module} (${result.stats.skippedDuplicates} duplicates skipped).`,
      result.stats.imported > 0 ? 'success' : 'info',
      'CSV Import Complete'
    );
    return result;
  }, [data, notify]);

  // Masters CRUD
  const upsertMaster = useCallback((collectionKey, record, isEdit) => {
    setData((prev) => {
      const list = prev[collectionKey] || [];
      if (isEdit) {
        return {
          ...prev,
          [collectionKey]: list.map((item) => (item.id === record.id ? { ...item, ...record } : item)),
        };
      }
      const prefixMap = { customers: 'CUST', billingParties: 'BP', employees: 'EMP', departments: 'DEPT' };
      const prefix = prefixMap[collectionKey] || 'REC';
      const newId = `${prefix}-${String(list.length + 1).padStart(3, '0')}`;
      return {
        ...prev,
        [collectionKey]: [{ ...record, id: newId, active: record.active ?? true }, ...list],
      };
    });
    notify(isEdit ? 'Master record updated.' : 'New master record added.', 'success', 'Masters Updated');
  }, [notify]);

  const toggleMasterActive = useCallback((collectionKey, id) => {
    setData((prev) => ({
      ...prev,
      [collectionKey]: (prev[collectionKey] || []).map((item) =>
        item.id === id ? { ...item, active: !item.active } : item
      ),
    }));
    notify('Master record status updated.', 'success', 'Status Changed');
  }, [notify]);

  const updateSettings = useCallback((section, patch) => {
    setData((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        [section]: {
          ...prev.settings[section],
          ...patch,
        },
      },
    }));
    notify('Settings saved to localStorage.', 'success', 'Settings Saved');
  }, [notify]);

  const resetDemoData = useCallback(() => {
    const fresh = createInitialData();
    setData(fresh);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // ignore
    }
    setSelectedJobModal(null);
    notify('All modules restored to the uploaded Excel CSV dataset.', 'success', 'Dataset Restored');
  }, [notify]);

  const value = {
    data,
    computedImportJobs,
    computedExportJobs,
    allJobs,
    ffFinancials,
    lookups,
    auth,
    login,
    logout,
    activeNav,
    navParams,
    navigateTo,
    clearNavParams,
    selectedJobModal,
    setSelectedJobModal,
    toasts,
    notify,
    dismissToast,
    confirmState,
    requestConfirm,
    closeConfirm,
    addJob,
    updateJob,
    deleteJob,
    updateJobPrototypeFields: updateJob,
    addFfJob,
    updateFfJob,
    deleteFfJob,
    addPurchaseSaleLine,
    deletePurchaseSaleLine,
    updateOfficeOverhead,
    addPricingQuote,
    updatePricingQuote,
    deletePricingQuote,
    updateFfKpiSetting,
    updateFfIncentive,
    updateDsrColumn,
    importCsvDataset,
    upsertMaster,
    toggleMasterActive,
    updateSettings,
    resetDemoData,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
