import React, { createContext, useContext, useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { createInitialData, STORAGE_KEY, AUTH_STORAGE_KEY } from '../data/initialData.js';
import { DEFAULT_FF_INCENTIVE_BANDS, DEFAULT_FF_TAT_LIMITS } from '../utils/ffCalculations.js';
import { DEFAULT_OPS_KPIS, DEFAULT_OPS_KRAS } from '../utils/kpiKraEngine.js';
import { createSampleDoDeposits, createSampleTransportFleet } from '../data/managementSampleData.js';
import { REFERENCE_TODAY } from '../utils/formatters.js';
import {
  computeImportMetrics,
  computeExportMetrics,
  computeFfJobPnL,
} from '../utils/calculations.js';
import { importGenericCsvForRuntime, cleanText } from '../utils/csvImporter.js';
import { buildUnifiedDsrJobs } from '../services/kpsDataService.js';

const VALID_NAV_PAGES = new Set([
  'dashboard',
  'import-jobs',
  'export-jobs',
  'freight-forwarding',
  'dsr',
  'kpi-kra',
  'reports',
  'integration-sync',
  'settings',
]);

const VALID_DSR_TABS = new Set(['CustomerDSR', 'BillingPartyDSR', 'Import', 'Export', 'Columns']);

export function normalizeDsrSegment(raw) {
  const val = String(raw || '').trim().toLowerCase();
  if (val === 'import' || val === 'import cha') return 'Import';
  if (val === 'export' || val === 'export cha') return 'Export';
  return 'All';
}

export function parseNavFromSearch(searchStr = '') {
  if (!searchStr) return null;
  const sp = new URLSearchParams(searchStr);
  const rawPage = sp.get('page');
  const segmentParam = normalizeDsrSegment(sp.get('segment'));
  const resolvedPage =
    rawPage && VALID_NAV_PAGES.has(rawPage)
      ? rawPage
      : segmentParam !== 'All'
      ? 'dsr'
      : null;

  if (!resolvedPage) return null;
  if (resolvedPage !== 'dsr') {
    return { page: resolvedPage, params: null };
  }

  const rawTab = sp.get('tab');
  let tab = rawTab && VALID_DSR_TABS.has(rawTab) ? rawTab : null;
  if (!tab) {
    if (segmentParam === 'Import') tab = 'Import';
    else if (segmentParam === 'Export') tab = 'Export';
    else tab = 'CustomerDSR';
  }

  const params = {
    segment: segmentParam,
    tab,
    _fromUrl: true,
  };

  const origin = sp.get('origin');
  if (origin === 'import-jobs' || origin === 'export-jobs') {
    params.origin = origin;
  } else if (segmentParam === 'Import') {
    params.origin = 'import-jobs';
  } else if (segmentParam === 'Export') {
    params.origin = 'export-jobs';
  }

  const view = sp.get('view');
  if (view === 'Internal' || view === 'Customer DSR') params.viewMode = view;

  const dateMode = sp.get('dateMode');
  if (dateMode === 'single' || dateMode === 'range' || dateMode === 'all') {
    params.dateMode = dateMode;
  }
  const reportDate = sp.get('reportDate');
  if (reportDate) params.reportDate = reportDate;
  const fromDate = sp.get('from');
  if (fromDate) params.fromDate = fromDate;
  const toDate = sp.get('to');
  if (toDate) params.toDate = toDate;
  const customerName = sp.get('customer');
  if (customerName) params.customerName = customerName;
  const billingParty = sp.get('bp');
  if (billingParty) params.billingParty = billingParty;
  const execName = sp.get('exec');
  if (execName) params.execName = execName;
  const dsrGroup = sp.get('status');
  if (dsrGroup) params.dsrGroup = dsrGroup;
  const sourceScope = sp.get('scope');
  if (sourceScope) params.sourceScope = sourceScope;
  const q = sp.get('q');
  if (q) params.search = q;

  if (segmentParam === 'All' && !sp.get('tab') && !fromDate && !toDate && !customerName && !billingParty && !sourceScope) {
    params._resetGeneral = true;
  }

  return { page: 'dsr', params };
}

export function buildSearchFromNav(page, params = null) {
  if (!page || page === 'dashboard') return '';
  const sp = new URLSearchParams();
  sp.set('page', page);

  if (page === 'dsr' && params) {
    const seg = normalizeDsrSegment(params.segment);
    if (seg === 'Import' || seg === 'Export') {
      sp.set('segment', seg.toLowerCase());
    }
    const defaultTab = seg === 'Import' ? 'Import' : seg === 'Export' ? 'Export' : 'CustomerDSR';
    if (params.tab && VALID_DSR_TABS.has(params.tab) && params.tab !== defaultTab) {
      sp.set('tab', params.tab);
    }
    if (params.origin && (params.origin === 'import-jobs' || params.origin === 'export-jobs')) {
      sp.set('origin', params.origin);
    }
    if (params.viewMode === 'Internal') sp.set('view', 'Internal');
    if (params.dateMode && params.dateMode !== 'all') sp.set('dateMode', params.dateMode);
    if (params.dateMode === 'single' && params.reportDate) sp.set('reportDate', params.reportDate);
    if (params.fromDate && params.dateMode !== 'single') sp.set('from', params.fromDate);
    if (params.toDate && params.dateMode !== 'single') sp.set('to', params.toDate);
    if (params.customerName && params.customerName !== 'All') sp.set('customer', params.customerName);
    if (params.billingParty && params.billingParty !== 'All') sp.set('bp', params.billingParty);
    if (params.execName && params.execName !== 'All') sp.set('exec', params.execName);
    if (params.dsrGroup && params.dsrGroup !== 'All') sp.set('status', params.dsrGroup);
    if (params.sourceScope && params.sourceScope !== 'All') sp.set('scope', params.sourceScope);
    if (params.search && String(params.search).trim()) sp.set('q', String(params.search).trim());
  }

  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}

function syncBrowserUrl(page, params = null, { replace = true } = {}) {
  if (typeof window === 'undefined' || !window.history) return;
  const nextSearch = buildSearchFromNav(page, params);
  const nextUrl = `${window.location.pathname}${nextSearch}`;
  const currentUrl = `${window.location.pathname}${window.location.search}`;
  if (nextUrl === currentUrl) return;
  try {
    if (replace) window.history.replaceState({ page }, '', nextUrl);
    else window.history.pushState({ page }, '', nextUrl);
  } catch {
    // Ignore restricted history API calls
  }
}

const AppContext = createContext(null);

function loadStoredData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialData();
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.importJobs) || !Array.isArray(parsed.exportJobs)) {
      return createInitialData();
    }
    return {
      ...parsed,
      incentiveBands:
        Array.isArray(parsed.incentiveBands) &&
        parsed.incentiveBands.some((b) => b.performance === 'Excellent')
          ? parsed.incentiveBands
          : JSON.parse(JSON.stringify(DEFAULT_FF_INCENTIVE_BANDS)),
      jobIndirectExpenses: Array.isArray(parsed.jobIndirectExpenses) ? parsed.jobIndirectExpenses : [],
      opsKpis: Array.isArray(parsed.opsKpis) && parsed.opsKpis.length > 0 ? parsed.opsKpis : JSON.parse(JSON.stringify(DEFAULT_OPS_KPIS)),
      opsKras: Array.isArray(parsed.opsKras) && parsed.opsKras.length > 0 ? parsed.opsKras : JSON.parse(JSON.stringify(DEFAULT_OPS_KRAS)),
      settings: {
        ...parsed.settings,
        ffTatLimits: parsed.settings?.ffTatLimits || { ...DEFAULT_FF_TAT_LIMITS },
      },
      doDeposits:
        Array.isArray(parsed.doDeposits) && parsed.doDeposits.length > 0
          ? parsed.doDeposits
          : createSampleDoDeposits(),
      transportFleet:
        Array.isArray(parsed.transportFleet) && parsed.transportFleet.length > 0
          ? parsed.transportFleet
          : createSampleTransportFleet(),
    };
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

export function AppProvider({
  children,
  initialDashboardFilters = null,
  initialNav = undefined,
  initialNavParams = null,
}) {
  const [bootState] = useState(() => {
    const parsedUrl =
      initialNav === undefined && typeof window !== 'undefined'
        ? parseNavFromSearch(window.location.search)
        : null;
    return {
      page: parsedUrl?.page || initialNav || 'dashboard',
      params: initialNavParams ?? parsedUrl?.params ?? null,
    };
  });
  const [data, setData] = useState(loadStoredData);
  const [auth, setAuth] = useState(loadStoredAuth);
  const [activeNav, setActiveNav] = useState(bootState.page);
  const activeNavRef = useRef(bootState.page);
  const [navParams, setNavParams] = useState(bootState.params);
  const [navHistory, setNavHistory] = useState([]);
  const navHistoryRef = useRef([]);
  const savedPageFiltersRef = useRef({});
  const [dashboardFilters, setDashboardFilters] = useState(() => ({
    datePreset: 'all',
    calendarYear: '2026',
    calendarMonth: 'all',
    customFrom: '2026-07-01',
    customTo: '2026-11-30',
    department: 'All',
    customer: 'All',
    status: 'All',
    ...(initialDashboardFilters || {}),
  }));
  const [selectedJobModal, setSelectedJobModal] = useState(null);
  const [toasts, setToasts] = useState([]);
  const [confirmState, setConfirmState] = useState(null);
  const [sampleJobOverrides, setSampleJobOverrides] = useState({});
  const [deletedSampleIds, setDeletedSampleIds] = useState([]);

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
    activeNavRef.current = 'dashboard';
    setActiveNav('dashboard');
    setNavParams(null);
    syncBrowserUrl('dashboard', null, { replace: true });
    notify('You have been signed out.', 'info', 'Signed Out');
  }, [notify]);

  const getSavedPageFilters = useCallback((pageId) => {
    return savedPageFiltersRef.current[pageId] || null;
  }, []);

  const savePageFilters = useCallback((pageId, filterState) => {
    if (!pageId) return;
    savedPageFiltersRef.current[pageId] = filterState;
  }, []);

  const navigateTo = useCallback((page, params = null) => {
    const effectiveParams =
      page === 'dsr' && params === null
        ? { tab: 'CustomerDSR', segment: 'All', _resetGeneral: true }
        : params;
    const prevPage = activeNavRef.current;
    if (prevPage && prevPage !== page) {
      const nextHist = [...navHistoryRef.current.slice(-9), { page: prevPage }];
      navHistoryRef.current = nextHist;
      setNavHistory(nextHist);
    }
    activeNavRef.current = page;
    setActiveNav(page);
    setNavParams(effectiveParams);
    syncBrowserUrl(page, effectiveParams, { replace: prevPage === page });
  }, []);

  const syncDsrUrlParams = useCallback((dsrState) => {
    if (activeNavRef.current === 'dsr') {
      syncBrowserUrl('dsr', dsrState, { replace: true });
    }
  }, []);

  const goBack = useCallback(() => {
    const hist = navHistoryRef.current;
    if (hist.length === 0) {
      activeNavRef.current = 'dashboard';
      setActiveNav('dashboard');
      setNavParams(null);
      syncBrowserUrl('dashboard', null, { replace: false });
      return;
    }
    const prev = hist[hist.length - 1];
    const nextHist = hist.slice(0, -1);
    navHistoryRef.current = nextHist;
    setNavHistory(nextHist);

    const targetPage = prev.page || 'dashboard';
    activeNavRef.current = targetPage;
    setActiveNav(targetPage);
    setNavParams({ restoreFilters: true });

    const saved = savedPageFiltersRef.current[targetPage];
    const urlParams =
      targetPage === 'dsr' && saved
        ? {
            segment: saved.segmentContext,
            tab: saved.tab,
            origin: saved.originPage,
            viewMode: saved.viewMode,
            dateMode: saved.dateMode,
            reportDate: saved.reportDate,
            fromDate: saved.fromDate,
            toDate: saved.toDate,
            customerName: saved.customerFilter,
            billingParty: saved.billingPartyFilter,
            execName: saved.execFilter,
            dsrGroup: saved.dsrGroupFilter,
            sourceScope: saved.sourceScopeFilter,
            search: saved.search,
          }
        : null;
    syncBrowserUrl(targetPage, urlParams, { replace: false });
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onPopState = () => {
      const parsed = parseNavFromSearch(window.location.search);
      if (parsed?.page) {
        activeNavRef.current = parsed.page;
        setActiveNav(parsed.page);
        setNavParams(parsed.params || { restoreFilters: true });
      } else {
        activeNavRef.current = 'dashboard';
        setActiveNav('dashboard');
        setNavParams(null);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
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

  const unifiedDsrJobs = useMemo(
    () =>
      buildUnifiedDsrJobs({
        computedImportJobs,
        computedExportJobs,
        ffJobs: data.ffJobs || [],
        purchaseSales: data.purchaseSales || [],
        jobIndirectExpenses: data.jobIndirectExpenses || [],
        slaParameters: data.slaParameters || [],
        ffTatLimits: data.settings?.ffTatLimits || DEFAULT_FF_TAT_LIMITS,
        refToday: REFERENCE_TODAY,
      }),
    [
      computedImportJobs,
      computedExportJobs,
      data.ffJobs,
      data.purchaseSales,
      data.jobIndirectExpenses,
      data.slaParameters,
      data.settings?.ffTatLimits,
    ]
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
    const isSampleId =
      String(jobId || '').startsWith('SMP-') ||
      String(jobId || '').startsWith('HW-') ||
      Boolean(patch?.isDemoSample);

    if (isSampleId) {
      setSampleJobOverrides((prev) => ({
        ...prev,
        [jobId]: { ...(prev[jobId] || {}), ...patch },
      }));
    } else {
      setData((prev) => ({
        ...prev,
        [key]: prev[key].map((j) => (j.id === jobId ? { ...j, ...patch } : j)),
      }));
    }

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
    const isSampleId =
      String(jobId || '').startsWith('SMP-') || String(jobId || '').startsWith('HW-');
    if (isSampleId) {
      setDeletedSampleIds((prev) => (prev.includes(jobId) ? prev : [...prev, jobId]));
    } else {
      setData((prev) => ({
        ...prev,
        [key]: prev[key].filter((j) => j.id !== jobId),
      }));
    }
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
    const cleanNo = patch.jobNo !== undefined ? cleanText(patch.jobNo) : undefined;
    if (patch.jobNo !== undefined && !cleanNo) {
      const msg = 'FF Job No is required.';
      notify(msg, 'error', 'Validation Error');
      return { ok: false, error: msg };
    }
    if (
      cleanNo &&
      (data.ffJobs || []).some((j) => j.id !== id && j.jobNo && j.jobNo.toLowerCase() === cleanNo.toLowerCase())
    ) {
      const msg = `Duplicate FF Job No "${cleanNo}" already exists.`;
      notify(msg, 'error', 'Duplicate Prevented');
      return { ok: false, error: msg };
    }
    setData((prev) => ({
      ...prev,
      ffJobs: prev.ffJobs.map((j) => (j.id === id ? { ...j, ...patch, ...(cleanNo ? { jobNo: cleanNo } : {}) } : j)),
    }));
    notify('FF Master job updated.', 'success', 'FF Job Saved');
    return { ok: true };
  }, [data.ffJobs, notify]);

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
      gstPct: payload.gstPct !== '' && payload.gstPct !== null && payload.gstPct !== undefined ? Number(payload.gstPct) : null,
      gstActual: payload.gstActual !== '' && payload.gstActual !== null && payload.gstActual !== undefined ? Number(payload.gstActual) : null,
    };
    setData((prev) => ({
      ...prev,
      purchaseSales: [line, ...prev.purchaseSales],
    }));
    notify(`${line.type} line added for Job ${line.jobNo}. Job P&L recalculated.`, 'success', 'Ledger Updated');
  }, [notify]);

  const updatePurchaseSaleLine = useCallback((id, patch) => {
    setData((prev) => ({
      ...prev,
      purchaseSales: prev.purchaseSales.map((l) =>
        l.id === id
          ? {
              ...l,
              ...patch,
              netAmount: patch.netAmount !== undefined ? Number(patch.netAmount) || 0 : l.netAmount,
              gstPct:
                patch.gstPct !== undefined
                  ? patch.gstPct !== '' && patch.gstPct !== null
                    ? Number(patch.gstPct)
                    : null
                  : l.gstPct,
              gstActual:
                patch.gstActual !== undefined
                  ? patch.gstActual !== '' && patch.gstActual !== null
                    ? Number(patch.gstActual)
                    : null
                  : l.gstActual,
            }
          : l
      ),
    }));
    notify('Purchase/Sale line updated. Job P&L recalculated.', 'success', 'Ledger Updated');
  }, [notify]);

  const deletePurchaseSaleLine = useCallback((id) => {
    setData((prev) => ({
      ...prev,
      purchaseSales: prev.purchaseSales.filter((l) => l.id !== id),
    }));
    notify('Purchase/Sale line removed.', 'info', 'Line Deleted');
  }, [notify]);

  // Indirect Expenses (Office Overheads + Job-level Indirect Expenses)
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

  const addJobIndirectExpense = useCallback((payload) => {
    const cleanJobNo = cleanText(payload.jobNo);
    if (!cleanJobNo) {
      notify('DSR Job No is required for job-level indirect expense.', 'error', 'Validation Error');
      return { ok: false };
    }
    const rec = {
      ...payload,
      id: `JIE-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      jobNo: cleanJobNo,
      amount: Number(payload.amount) || 0,
    };
    setData((prev) => ({
      ...prev,
      jobIndirectExpenses: [rec, ...(prev.jobIndirectExpenses || [])],
    }));
    notify(`Added indirect expense (${rec.expenseHead}) to ${rec.jobNo}.`, 'success', 'Indirect Expense Saved');
    return { ok: true };
  }, [notify]);

  const deleteJobIndirectExpense = useCallback((id) => {
    setData((prev) => ({
      ...prev,
      jobIndirectExpenses: (prev.jobIndirectExpenses || []).filter((e) => e.id !== id),
    }));
    notify('Job indirect expense removed.', 'info', 'Expense Deleted');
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

  // FF KPI Settings, SLA Parameters, Incentive Bands & Incentives
  const updateFfKpiSetting = useCallback((id, patch) => {
    setData((prev) => ({
      ...prev,
      ffKpis: prev.ffKpis.map((k) => (k.id === id ? { ...k, ...patch } : k)),
    }));
    notify('FF KPI setting updated.', 'success', 'KPI Saved');
  }, [notify]);

  const addFfKpiSetting = useCallback((payload) => {
    const rec = {
      ...payload,
      id: `FFKPI-${Date.now()}`,
      target: Number(payload.target) || 1,
      weight: Number(payload.weight) || 5,
      manualActual: payload.manualActual !== '' && payload.manualActual !== null ? Number(payload.manualActual) : null,
    };
    setData((prev) => ({ ...prev, ffKpis: [...(prev.ffKpis || []), rec] }));
    notify(`Added KPI "${rec.kpi}" under ${rec.dept}.`, 'success', 'KPI Added');
  }, [notify]);

  const updateSlaParameter = useCallback((parameterName, value) => {
    const num = Number(value);
    setData((prev) => ({
      ...prev,
      slaParameters: (prev.slaParameters || []).map((s) =>
        s.parameter === parameterName ? { ...s, value: Number.isNaN(num) ? 0 : num } : s
      ),
    }));
    notify(`SLA parameter "${parameterName}" saved.`, 'success', 'SLA Saved');
  }, [notify]);

  const updateIncentiveBand = useCallback((index, patch) => {
    setData((prev) => ({
      ...prev,
      incentiveBands: (prev.incentiveBands || []).map((b, i) => (i === index ? { ...b, ...patch } : b)),
    }));
    notify('Incentive payout band updated.', 'success', 'Rule Saved');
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
    if (auth?.role === 'viewer') {
      notify('Read-only role cannot modify system settings.', 'warning', 'Permission Denied');
      return;
    }
    setData((prev) => {
      const auditEntry = {
        id: `CFG-${Date.now()}`,
        timestamp: getNowTimestamp(),
        user: auth?.username || 'admin',
        section,
        summary: `Updated ${section} configuration`,
      };
      return {
        ...prev,
        settings: {
          ...prev.settings,
          [section]: {
            ...(prev.settings?.[section] || {}),
            ...patch,
          },
          lastUpdatedAt: getNowTimestamp(),
          lastUpdatedBy: auth?.username || 'admin',
        },
        settingsAudit: [auditEntry, ...(prev.settingsAudit || [])].slice(0, 50),
      };
    });
    notify('Settings saved to localStorage.', 'success', 'Settings Saved');
  }, [auth, notify]);

  const saveOpsKpi = useCallback(
    (kpiInput) => {
      if (auth?.role === 'viewer') return { ok: false, error: 'Read-only role cannot modify KPI configurations.' };
      const name = String(kpiInput?.name || '').trim();
      const category = kpiInput?.category === 'Export' ? 'Export' : 'Import';
      const target = Number(kpiInput?.target);
      const weightage = Number(kpiInput?.weightage);
      if (!name) return { ok: false, error: 'KPI Name is required.' };
      if (!Number.isFinite(target) || target <= 0) return { ok: false, error: 'Target Value must be greater than 0.' };
      if (!Number.isFinite(weightage) || weightage < 0) return { ok: false, error: 'Weightage must be 0 or greater.' };

      const existing = data.opsKpis || [];
      const dup = existing.find(
        (k) => k.id !== kpiInput.id && k.category === category && String(k.name || '').trim().toLowerCase() === name.toLowerCase()
      );
      if (dup) return { ok: false, error: `A ${category} KPI named "${name}" already exists.` };

      const record = {
        ...kpiInput,
        id: kpiInput.id || `${category === 'Import' ? 'IMP' : 'EXP'}-KPI-${Date.now()}`,
        category,
        name,
        target,
        weightage,
        active: kpiInput.active !== false,
        updatedAt: getNowTimestamp(),
        updatedBy: auth?.username || 'admin',
      };

      setData((prev) => {
        const list = prev.opsKpis || [];
        const exists = list.some((k) => k.id === record.id);
        return {
          ...prev,
          opsKpis: exists ? list.map((k) => (k.id === record.id ? record : k)) : [...list, record],
        };
      });
      notify(`${category} KPI "${name}" saved.`, 'success', 'KPI Configuration Saved');
      return { ok: true, record };
    },
    [auth, data.opsKpis, notify]
  );

  const deleteOpsKpi = useCallback(
    (id) => {
      if (auth?.role === 'viewer') return;
      setData((prev) => ({
        ...prev,
        opsKpis: (prev.opsKpis || []).filter((k) => k.id !== id),
      }));
      notify('KPI configuration removed.', 'info', 'KPI Deleted');
    },
    [auth, notify]
  );

  const saveOpsKra = useCallback(
    (kraInput) => {
      if (auth?.role === 'viewer') return { ok: false, error: 'Read-only role cannot modify KRA records.' };
      const kraName = String(kraInput?.kraName || '').trim();
      const category = kraInput?.category === 'Export' ? 'Export' : 'Import';
      const target = Number(kraInput?.target);
      const weightage = Number(kraInput?.weightage);
      if (!kraName) return { ok: false, error: 'KRA Name is required.' };
      if (!Number.isFinite(target) || target <= 0) return { ok: false, error: 'Target must be greater than 0.' };
      if (!Number.isFinite(weightage) || weightage < 0) return { ok: false, error: 'Weightage must be 0 or greater.' };

      const existing = data.opsKras || [];
      const dup = existing.find(
        (k) => k.id !== kraInput.id && k.category === category && String(k.kraName || '').trim().toLowerCase() === kraName.toLowerCase()
      );
      if (dup) return { ok: false, error: `A ${category} KRA named "${kraName}" already exists.` };

      const record = {
        ...kraInput,
        id: kraInput.id || `${category === 'Import' ? 'IMP' : 'EXP'}-KRA-${Date.now()}`,
        category,
        kraName,
        target,
        weightage,
        active: kraInput.active !== false,
        updatedAt: getNowTimestamp(),
        updatedBy: auth?.username || 'admin',
      };

      setData((prev) => {
        const list = prev.opsKras || [];
        const exists = list.some((k) => k.id === record.id);
        return {
          ...prev,
          opsKras: exists ? list.map((k) => (k.id === record.id ? record : k)) : [...list, record],
        };
      });
      notify(`${category} KRA "${kraName}" saved.`, 'success', 'KRA Saved');
      return { ok: true, record };
    },
    [auth, data.opsKras, notify]
  );

  const deleteOpsKra = useCallback(
    (id) => {
      if (auth?.role === 'viewer') return;
      setData((prev) => ({
        ...prev,
        opsKras: (prev.opsKras || []).filter((k) => k.id !== id),
      }));
      notify('KRA record removed.', 'info', 'KRA Deleted');
    },
    [auth, notify]
  );

  const activeUserKey = String(auth?.username || 'default').trim().toLowerCase() || 'default';

  const getUserPreference = useCallback(
    (prefKey, fallbackValue = null) => {
      const prefs = data.settings?.userPreferences?.[activeUserKey];
      if (prefs && Object.prototype.hasOwnProperty.call(prefs, prefKey)) {
        return prefs[prefKey];
      }
      return fallbackValue;
    },
    [data.settings, activeUserKey]
  );

  const saveUserPreference = useCallback(
    (prefKey, value) => {
      setData((prev) => {
        const existingAll = prev.settings?.userPreferences || {};
        const existingUser = existingAll[activeUserKey] || {};
        return {
          ...prev,
          settings: {
            ...prev.settings,
            userPreferences: {
              ...existingAll,
              [activeUserKey]: {
                ...existingUser,
                [prefKey]: value,
              },
            },
          },
        };
      });
    },
    [activeUserKey]
  );

  // DO Deposit & Transport Fleet updates (persisted in localStorage)
  const updateDoDeposit = useCallback((id, patch) => {
    setData((prev) => ({
      ...prev,
      doDeposits: (prev.doDeposits || []).map((rec) =>
        rec.id === id ? { ...rec, ...patch, updatedAt: getNowTimestamp() } : rec
      ),
    }));
    notify('DO deposit record updated.', 'success', 'DO Deposit Updated');
  }, [notify]);

  const updateTransportVehicle = useCallback((id, patch) => {
    setData((prev) => ({
      ...prev,
      transportFleet: (prev.transportFleet || []).map((veh) =>
        veh.id === id ? { ...veh, ...patch, updatedAt: getNowTimestamp() } : veh
      ),
    }));
    notify('Transport vehicle status updated.', 'success', 'Fleet Updated');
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
    setSampleJobOverrides({});
    setDeletedSampleIds([]);
    notify('All modules restored to the uploaded Excel CSV dataset.', 'success', 'Dataset Restored');
  }, [notify]);

  const value = {
    data,
    sampleJobOverrides,
    deletedSampleIds,
    computedImportJobs,
    computedExportJobs,
    allJobs,
    unifiedDsrJobs,
    ffFinancials,
    lookups,
    auth,
    login,
    logout,
    activeNav,
    navParams,
    navHistory,
    dashboardFilters,
    setDashboardFilters,
    getSavedPageFilters,
    savePageFilters,
    syncDsrUrlParams,
    navigateTo,
    goBack,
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
    updatePurchaseSaleLine,
    deletePurchaseSaleLine,
    updateOfficeOverhead,
    addJobIndirectExpense,
    deleteJobIndirectExpense,
    addPricingQuote,
    updatePricingQuote,
    deletePricingQuote,
    updateFfKpiSetting,
    addFfKpiSetting,
    updateSlaParameter,
    updateIncentiveBand,
    updateFfIncentive,
    updateDsrColumn,
    importCsvDataset,
    upsertMaster,
    toggleMasterActive,
    updateDoDeposit,
    updateTransportVehicle,
    updateSettings,
    saveOpsKpi,
    deleteOpsKpi,
    saveOpsKra,
    deleteOpsKra,
    getUserPreference,
    saveUserPreference,
    resetDemoData,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
