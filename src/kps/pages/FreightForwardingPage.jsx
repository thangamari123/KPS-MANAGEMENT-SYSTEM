import React, { useMemo, useState, useEffect } from 'react';
import {
  Award,
  Calendar,
  CalendarRange,
  Database,
  FileSpreadsheet,
  Filter,
  LayoutDashboard,
  ReceiptText,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { PageHeader } from '../components/CommonUI.jsx';
import FfDashboardView from '../components/ff/FfDashboardView.jsx';
import FfMasterViewTab from '../components/ff/FfMasterViewTab.jsx';
import FfMasterDataTab from '../components/ff/FfMasterDataTab.jsx';
import FfPurchaseSalesTab from '../components/ff/FfPurchaseSalesTab.jsx';
import { FfJobPnlTab, FfMonthlySummaryTab } from '../components/ff/FfJobPnlAndMonthlyTabs.jsx';
// Phase 1 Excluded Future-Phase FF Modules (preserved on disk, unlinked from Phase 1 navigation):
// - '../components/ff/FfPricingKpiTab.jsx' (Pricing KPI)
// - FfKpiSettingsTab, FfIndirectExpensesTab & FfIncentiveTab in '../components/ff/FfKpiAndIncentiveTabs.jsx'
import { IconDownload } from '../components/Icons.jsx';
import { exportToCsv, REFERENCE_TODAY } from '../utils/formatters.js';
import {
  DEFAULT_FF_TAT_LIMITS,
  FF_CATEGORY_COLORS,
  FF_PERIOD_OPTIONS,
  FF_SHIPMENT_CATEGORIES,
  computeEnrichedFfJobs,
  computeJobPnlRegister,
  computeKpiSettingsAndIncentives,
  computeMonthlySummaryRows,
  computePricingKpiEnriched,
  computePurchaseSaleLinesWithValidation,
} from '../utils/ffCalculations.js';

const FF_SUB_SECTIONS = [
  { id: 'ffDashboard', label: '1. FF & Job Dashboard', shortDesc: 'P&L, Segment & Ops', icon: LayoutDashboard },
  { id: 'masterData', label: '2. Master Data / DSR', shortDesc: 'Shipment Register', icon: Database },
  { id: 'purchaseSales', label: '3. Purchase & Sales', shortDesc: 'Ledger & GST', icon: ReceiptText },
  { id: 'jobPnl', label: '4. Job P&L Register', shortDesc: 'Job Margins', icon: FileSpreadsheet },
  { id: 'monthlySummary', label: '5. Monthly Summary', shortDesc: 'FY Apr–Mar', icon: CalendarRange },
  { id: 'masterView', label: '6. KPI / KRA Master View', shortDesc: 'Scorecard & Stages', icon: Award },
];

export default function FreightForwardingPage() {
  const {
    data,
    auth,
    navParams,
    clearNavParams,
    updateFfJob,
    deleteFfJob,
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
    updateSettings,
    requestConfirm,
    notify,
  } = useApp();

  const [tab, setTab] = useState(
    () => navParams?.ffTab || (navParams?.tab === 'jobDashboard' ? 'ffDashboard' : navParams?.tab) || 'ffDashboard'
  );
  const [period, setPeriod] = useState('FY_TO_DATE');
  const [shipmentCategory, setShipmentCategory] = useState(() => navParams?.shipmentCategory || 'All');
  const [drillFilter, setDrillFilter] = useState(null);

  useEffect(() => {
    if (!navParams) return;
    const requestedTab = navParams.ffTab || (navParams.tab === 'jobDashboard' ? 'ffDashboard' : navParams.tab);
    if (requestedTab) setTab(requestedTab);
    if (
      navParams.customerName ||
      navParams.jobStatus ||
      navParams.impExp ||
      navParams.tatStatus ||
      navParams.arrivalSailingStatus ||
      navParams.segment
    ) {
      setDrillFilter({
        ...(navParams.customerName ? { customerName: navParams.customerName } : {}),
        ...(navParams.jobStatus ? { jobStatus: navParams.jobStatus } : {}),
        ...(navParams.impExp ? { impExp: navParams.impExp } : {}),
        ...(navParams.tatStatus ? { tatStatus: navParams.tatStatus } : {}),
        ...(navParams.arrivalSailingStatus ? { arrivalSailingStatus: navParams.arrivalSailingStatus } : {}),
        ...(navParams.segment ? { segment: navParams.segment } : {}),
      });
    }
    clearNavParams();
  }, [navParams, clearNavParams]);

  const rowsPerPage = Number(data.settings?.reports?.rowsPerPage) || 15;
  const dateFmt = data.settings?.reports?.dateFormat || 'DD-MMM-YYYY';
  const ffTatLimits = data.settings?.ffTatLimits || DEFAULT_FF_TAT_LIMITS;
  const canEdit = auth?.role !== 'viewer';

  // Core derived FF architecture — zero duplicated stored calculations
  const validatedLines = useMemo(
    () => computePurchaseSaleLinesWithValidation(data.ffJobs || [], data.purchaseSales || [], 0.18),
    [data.ffJobs, data.purchaseSales]
  );

  const enrichedJobs = useMemo(
    () =>
      computeEnrichedFfJobs(
        data.ffJobs || [],
        validatedLines,
        data.jobIndirectExpenses || [],
        data.slaParameters || [],
        ffTatLimits,
        REFERENCE_TODAY
      ),
    [data.ffJobs, validatedLines, data.jobIndirectExpenses, data.slaParameters, ffTatLimits]
  );

  const filteredValidatedLines = useMemo(() => {
    if (shipmentCategory === 'All') return validatedLines;
    return validatedLines.filter((l) => l.segment === shipmentCategory);
  }, [validatedLines, shipmentCategory]);

  const filteredEnrichedJobs = useMemo(() => {
    if (shipmentCategory === 'All') return enrichedJobs;
    return enrichedJobs.filter((j) => j.segment === shipmentCategory);
  }, [enrichedJobs, shipmentCategory]);

  const jobPnlData = useMemo(
    () => computeJobPnlRegister(filteredEnrichedJobs, filteredValidatedLines),
    [filteredEnrichedJobs, filteredValidatedLines]
  );

  const monthlySummary = useMemo(
    () => computeMonthlySummaryRows(filteredEnrichedJobs, data.officeOverheads || []),
    [filteredEnrichedJobs, data.officeOverheads]
  );

  const pricingEnriched = useMemo(
    () => computePricingKpiEnriched(data.pricingKpis || [], data.slaParameters || []),
    [data.pricingKpis, data.slaParameters]
  );

  const kpiEngine = useMemo(
    () =>
      computeKpiSettingsAndIncentives({
        ffKpis: data.ffKpis || [],
        incentiveBands: data.incentiveBands || [],
        ffIncentives: data.ffIncentives || [],
        pricingEnriched,
        enrichedJobs: filteredEnrichedJobs,
        period,
      }),
    [data.ffKpis, data.incentiveBands, data.ffIncentives, pricingEnriched, filteredEnrichedJobs, period]
  );

  const handleDrillDownJobs = (filterObj) => {
    setDrillFilter(filterObj);
    setTab('masterData');
  };

  const handleUpdateTatLimit = (segment, val) => {
    updateSettings('ffTatLimits', { [segment]: val });
  };

  const activePeriodLabel =
    FF_PERIOD_OPTIONS.find((p) => p.id === period)?.label || period;

  const handleExportActive = () => {
    if (tab === 'masterData') {
      exportToCsv(
        'KPS_FF_Master_Data_DSR.csv',
        ['Job No', 'Segment', 'Job Date', 'Month', 'Quarter', 'Job Status', 'Customer', 'Consignee/Supplier', 'Effective BP', 'POL', 'POD', 'HBL', 'MBL', 'Sell Net', 'Pur Net', 'Gross Profit', 'P&L Flag', 'Stage', 'Arrival/Sail', 'Billing Status', 'TAT Days', 'TAT Status', 'KPI Result'],
        filteredEnrichedJobs.map((j) => [
          j.jobNo, j.segment, j.jobDate, j.monthLabel, j.quarter, j.jobStatus,
          j.customerName, j.consigneeSupplier, j.effectiveBillingParty, j.pol, j.pod,
          j.hblNo, j.mblNo, j.saleNet, j.purNet, j.grossProfit, j.pnlFlag,
          j.shipmentStage, j.arrivalSailingStatus, j.billingStatus, j.tatDays ?? '', j.tatStatus, j.kpiResult,
        ])
      );
      notify('Exported FF Master Data / DSR register.', 'success', 'CSV Exported');
    } else if (tab === 'purchaseSales') {
      exportToCsv(
        'KPS_FF_Purchase_Sales.csv',
        ['Line No', 'Type', 'Job No', 'Matched', 'Segment', 'Bill No', 'Bill Date', 'Vendor/Customer', 'Book', 'Charge Head', 'Net', 'GST Applied', 'Total', 'Status', 'Validation'],
        filteredValidatedLines.map((l) => [
          l.lineNo, l.type, l.jobNo, l.matchedInMaster ? 'Matched' : 'Unmatched', l.segment,
          l.billNo, l.billDate, l.vendorCustomer, l.book, l.chargeHead, l.netAmount,
          l.gstApplied, l.total, l.lineStatus, l.validationCheck,
        ])
      );
      notify('Exported FF Purchase & Sales ledger.', 'success', 'CSV Exported');
    } else if (tab === 'jobPnl') {
      exportToCsv(
        'KPS_FF_Job_PnL_Register.csv',
        ['Job No', 'Segment', 'Job Date', 'Month', 'Customer', 'Billing Party', 'Sale Net', 'Sale GST', 'Pur KPS WW', 'Pur KPS & Co', 'Pur Net', 'Pur GST', 'Gross Profit', 'GP %', 'Billing Status', 'Cum Sale Net', 'Cum Pur Net', 'Cum GP'],
        jobPnlData.rows.map((r) => [
          r.jobNo, r.segment, r.jobDate, r.monthLabel, r.customerName, r.effectiveBillingParty,
          r.saleNet, r.saleGst, r.purKpsWw, r.purKpsCo, r.purNet, r.purGst, r.grossProfit,
          r.gpMarginPct !== null ? (r.gpMarginPct * 100).toFixed(2) : '', r.billingStatus,
          r.cumSaleNet, r.cumPurNet, r.cumGrossProfit,
        ])
      );
      notify('Exported FF Job P&L Register.', 'success', 'CSV Exported');
    } else if (tab === 'monthlySummary') {
      exportToCsv(
        'KPS_FF_Monthly_Summary.csv',
        ['Month', 'Jobs', 'Sales Net', 'Pur KPS WW', 'Pur KPS & Co', 'Total Pur Net', 'Profit', 'Margin %', 'Sales GST', 'Sales Total', 'Pur GST', 'Pur Total'],
        monthlySummary.rows.map((m) => [
          m.label, m.jobsCount, m.saleNet, m.purKpsWw, m.purKpsCo, m.purNet,
          m.profit, m.marginPct !== null ? (m.marginPct * 100).toFixed(2) : '',
          m.saleGst, m.saleTotal, m.purGst, m.purTotal,
        ])
      );
      notify('Exported Monthly Summary.', 'success', 'CSV Exported');
    }
  };

  const canExportTab = ['masterData', 'purchaseSales', 'jobPnl', 'monthlySummary'].includes(tab);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Freight Forwarding Master & P&L (KPS-FF-Master)"
        subtitle={`${filteredEnrichedJobs.length} DSR Jobs · ${filteredValidatedLines.length} Purchase & Sales lines · Review Period: ${activePeriodLabel}${shipmentCategory !== 'All' ? ` · Category: ${shipmentCategory}` : ''}`}
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 shadow-2xs">
              <Calendar className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
              <select
                aria-label="Select Review Period"
                value={period}
                onChange={(e) => setPeriod(e.target.value)}
                className="text-xs font-medium text-slate-800 dark:text-slate-100 bg-transparent focus:outline-none cursor-pointer"
              >
                {FF_PERIOD_OPTIONS.map((p) => (
                  <option key={p.id} value={p.id} className="bg-white dark:bg-slate-900">{p.label}</option>
                ))}
              </select>
            </div>
            {canExportTab && (
              <button
                type="button"
                onClick={handleExportActive}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 shadow-2xs transition-colors whitespace-nowrap"
              >
                <IconDownload className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>
            )}
          </div>
        }
      />

      {/* Filter Panel immediately below Page Heading and above KPI Cards & Graphs */}
      <section
        id="ff-filter-panel"
        aria-label="Freight Forwarding Filters"
        className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs"
      >
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center gap-2 text-xs font-bold text-[#0B1B3B] dark:text-slate-100">
              <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200/80 dark:border-blue-800">
                <Filter className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
              <span>Filters</span>
            </div>

            <div className="flex items-center gap-2">
              <label
                htmlFor="ff-shipment-category-select"
                className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 whitespace-nowrap"
              >
                Shipment Category
              </label>
              <select
                id="ff-shipment-category-select"
                aria-label="Shipment Category"
                value={shipmentCategory}
                onChange={(e) => setShipmentCategory(e.target.value)}
                className={`min-w-[175px] px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 ${
                  shipmentCategory !== 'All'
                    ? 'border-blue-500 bg-blue-50/70 text-[#0B1B3B] dark:bg-blue-950/40 dark:text-blue-200 dark:border-blue-600'
                    : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100'
                }`}
              >
                <option value="All">All Categories</option>
                {FF_SHIPMENT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>

            {shipmentCategory !== 'All' && (
              <button
                type="button"
                onClick={() => setShipmentCategory('All')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <X className="w-3 h-3" aria-hidden="true" />
                <span>Clear Filter</span>
              </button>
            )}
          </div>

          {/* Consistent 4-Category Color Legend */}
          <div className="flex flex-wrap items-center gap-2 text-[11px]" aria-label="Shipment Category Color Legend">
            <span className="text-slate-400 font-medium mr-0.5">Category Colors:</span>
            {FF_SHIPMENT_CATEGORIES.map((cat) => {
              const cfg = FF_CATEGORY_COLORS[cat];
              const isSelected = shipmentCategory === cat;
              const isDimmed = shipmentCategory !== 'All' && !isSelected;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setShipmentCategory((prev) => (prev === cat ? 'All' : cat))}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border font-semibold transition-all ${
                    isSelected
                      ? `${cfg.badgeClass} ring-2 ring-offset-1 ring-slate-300 dark:ring-slate-700`
                      : isDimmed
                      ? 'bg-slate-50 dark:bg-slate-950 text-slate-400 border-slate-200 dark:border-slate-800 opacity-60 hover:opacity-100'
                      : `${cfg.badgeClass} hover:shadow-2xs`
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full ${cfg.dotClass}`} aria-hidden="true" />
                  <span>{cat}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Card-Style Sub-Section Navigation */}
      <nav
        aria-label="Freight Forwarding Sub-Sections"
        className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-2 shadow-xs"
      >
        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2">
          {FF_SUB_SECTIONS.map((s) => {
            const Icon = s.icon;
            const active = tab === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setTab(s.id)}
                aria-current={active ? 'page' : undefined}
                className={`group flex items-center gap-2.5 text-left px-3 py-2.5 rounded-xl border transition-all duration-150 ${
                  active
                    ? 'bg-[#0B1B3B] text-white border-[#0B1B3B] shadow-sm dark:bg-blue-700 dark:border-blue-600'
                    : 'bg-slate-50/70 dark:bg-slate-950/60 text-slate-700 dark:text-slate-300 border-slate-200/80 dark:border-slate-800 hover:bg-white dark:hover:bg-slate-900 hover:border-blue-300 dark:hover:border-blue-700'
                }`}
              >
                <span
                  className={`inline-flex items-center justify-center w-8 h-8 rounded-lg shrink-0 transition-colors ${
                    active
                      ? 'bg-white/15 text-white'
                      : 'bg-white dark:bg-slate-900 text-[#0B1B3B] dark:text-blue-400 border border-slate-200 dark:border-slate-800 group-hover:border-blue-200'
                  }`}
                >
                  <Icon className="w-4 h-4" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[11.5px] font-semibold truncate">{s.label}</span>
                  <span
                    className={`block text-[10px] truncate ${
                      active ? 'text-blue-100/90' : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {s.shortDesc}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Active Sub-Section Content */}
      {tab === 'ffDashboard' && (
        <FfDashboardView
          enrichedJobs={filteredEnrichedJobs}
          monthlySummary={monthlySummary}
          officeOverheads={data.officeOverheads || []}
          period={period}
          shipmentCategory={shipmentCategory}
          ffTatLimits={ffTatLimits}
          onUpdateTatLimit={handleUpdateTatLimit}
          onDrillDownJobs={handleDrillDownJobs}
        />
      )}

      {tab === 'masterData' && (
        <FfMasterDataTab
          enrichedJobs={filteredEnrichedJobs}
          validatedLines={filteredValidatedLines}
          initialDrillFilter={drillFilter}
          onClearDrillFilter={() => setDrillFilter(null)}
          updateFfJob={updateFfJob}
          deleteFfJob={deleteFfJob}
          requestConfirm={requestConfirm}
          rowsPerPage={rowsPerPage}
          dateFmt={dateFmt}
          canEdit={canEdit}
        />
      )}

      {tab === 'purchaseSales' && (
        <FfPurchaseSalesTab
          ffJobs={data.ffJobs || []}
          validatedLines={filteredValidatedLines}
          updatePurchaseSaleLine={updatePurchaseSaleLine}
          deletePurchaseSaleLine={deletePurchaseSaleLine}
          requestConfirm={requestConfirm}
          rowsPerPage={rowsPerPage}
          dateFmt={dateFmt}
          canEdit={canEdit}
        />
      )}

      {tab === 'jobPnl' && (
        <FfJobPnlTab
          jobPnlData={jobPnlData}
          rowsPerPage={rowsPerPage}
          dateFmt={dateFmt}
        />
      )}

      {tab === 'monthlySummary' && (
        <FfMonthlySummaryTab monthlySummary={monthlySummary} />
      )}

      {tab === 'masterView' && (
        <FfMasterViewTab
          enrichedJobs={filteredEnrichedJobs}
          officeOverheads={data.officeOverheads || []}
          kpiEngine={kpiEngine}
          period={period}
          shipmentCategory={shipmentCategory}
          onDrillDownJobs={handleDrillDownJobs}
        />
      )}
    </div>
  );
}
