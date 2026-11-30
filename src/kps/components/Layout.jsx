import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useApp } from '../context/AppContext.jsx';
import {
  IconDashboard,
  IconImport,
  IconExport,
  IconDsr,
  IconKpi,
  IconReports,
  IconSync,
  IconMasters,
  IconSettings,
  IconSearch,
  IconBell,
  IconMenu,
  IconClose,
  IconChevronDown,
  IconChevronLeft,
  IconChevronRight,
  IconLogout,
  IconShip,
} from './Icons.jsx';
import { formatDate } from '../utils/formatters.js';

export const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: IconDashboard },
  { id: 'import-jobs', label: 'Import Jobs', icon: IconImport },
  { id: 'export-jobs', label: 'Export Jobs', icon: IconExport },
  { id: 'freight-forwarding', label: 'Freight Forwarding & P&L', icon: IconShip },
  { id: 'dsr', label: 'DSR', icon: IconDsr },
  { id: 'kpi-kra', label: 'KPI / KRA', icon: IconKpi },
  { id: 'reports', label: 'Reports', icon: IconReports },
  { id: 'integration-sync', label: 'Data Import & Sync', icon: IconSync },
  { id: 'masters', label: 'Masters', icon: IconMasters },
  { id: 'settings', label: 'Settings', icon: IconSettings },
];

export default function Layout({ children }) {
  const {
    data,
    allJobs,
    activeNav,
    navigateTo,
    setSelectedJobModal,
    logout,
    requestConfirm,
    resetDemoData,
  } = useApp();

  const [collapsed, setCollapsed] = useState(Boolean(data.settings.theme.sidebarCollapsedDefault));
  const [mobileOpen, setMobileOpen] = useState(false);
  const [globalQuery, setGlobalQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const searchRef = useRef(null);
  const notifRef = useRef(null);
  const profileRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) setSearchFocused(false);
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(e.target)) setProfileOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const currentNavItem = NAV_ITEMS.find((n) => n.id === activeNav) || NAV_ITEMS[0];

  // Global quick search results across actual Import & Export jobs
  const searchResults = useMemo(() => {
    const q = globalQuery.trim().toLowerCase();
    if (!q) return [];
    return allJobs
      .filter((job) => {
        return (
          (job.jobNo && job.jobNo.toLowerCase().includes(q)) ||
          (job.customerName && job.customerName.toLowerCase().includes(q)) ||
          (job.billingParty && job.billingParty.toLowerCase().includes(q)) ||
          (job.boeNo && job.boeNo.toLowerCase().includes(q)) ||
          (job.sbNo && job.sbNo.toLowerCase().includes(q)) ||
          (job.serviceInvoiceNo && job.serviceInvoiceNo.toLowerCase().includes(q)) ||
          (job.userName && job.userName.toLowerCase().includes(q))
        );
      })
      .slice(0, 8);
  }, [globalQuery, allJobs]);

  // Live operational alerts derived from actual Excel data
  const notifications = useMemo(() => {
    const items = [];
    const dateIssues = allJobs.filter((j) => j.hasDateError);
    if (dateIssues.length > 0) {
      items.push({
        id: 'date-issues',
        title: `${dateIssues.length} job(s) have date or validation issues`,
        meta: 'Click to inspect Import/Export TAT date checks',
        action: () => {
          navigateTo('kpi-kra');
          setNotifOpen(false);
        },
      });
    }

    const delayed = allJobs.filter((j) => j.jobStatus === 'Delayed');
    delayed.slice(0, 3).forEach((j) => {
      items.push({
        id: `delay-${j.id}`,
        title: `${j.jobNo || j.id} (${j.jobType}) is Delayed`,
        meta: `${j.customerName || 'Customer'} · Exec: ${j.userName || '—'}`,
        action: () => {
          setSelectedJobModal(j);
          setNotifOpen(false);
        },
      });
    });

    const missingCount = data.sourceAudit?.missingWorkbooks?.length || 0;
    if (missingCount > 0) {
      items.push({
        id: 'missing-workbooks',
        title: `${missingCount} external/missing workbook notice(s)`,
        meta: 'HR Admin, Transport KPI & External Master links',
        action: () => {
          navigateTo('integration-sync');
          setNotifOpen(false);
        },
      });
    }
    return items;
  }, [allJobs, data.sourceAudit, navigateTo, setSelectedJobModal]);

  const handleNavClick = (id) => {
    navigateTo(id);
    setMobileOpen(false);
  };

  const userProfile = data.settings.profile;
  const initials = (userProfile.name || 'Admin')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Mobile Drawer Backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/50 lg:hidden no-print"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Left Sidebar (Desktop Fixed/Collapsible + Mobile Drawer) */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex flex-col bg-[#0B1B3B] text-slate-200 border-r border-slate-800/80 transition-all duration-200 no-print ${
          mobileOpen ? 'translate-x-0 w-[250px]' : '-translate-x-full lg:translate-x-0'
        } ${collapsed ? 'lg:w-[72px]' : 'lg:w-[250px]'}`}
      >
        {/* Brand Area */}
        <div className="h-14 flex items-center justify-between px-4 border-b border-white/10 shrink-0">
          <button
            type="button"
            onClick={() => handleNavClick('dashboard')}
            className="flex items-center gap-2.5 min-w-0 text-left"
          >
            <div className="w-8 h-8 rounded-md bg-blue-600/30 border border-blue-400/30 flex items-center justify-center text-blue-200 shrink-0">
              <IconShip className="w-4 h-4" />
            </div>
            {!collapsed && (
              <span className="text-sm font-semibold tracking-tight text-white truncate whitespace-nowrap">
                KPS Logistics
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation menu"
            className="lg:hidden p-1.5 rounded text-slate-300 hover:text-white hover:bg-white/10"
          >
            <IconClose className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto py-3 px-2.5 space-y-0.5" aria-label="Primary Navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                title={collapsed ? item.label : undefined}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-blue-700 text-white'
                    : 'text-slate-300 hover:bg-white/8 hover:text-white'
                } ${collapsed ? 'lg:justify-center lg:px-2' : ''}`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className={collapsed ? 'lg:hidden truncate' : 'truncate'}>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Sidebar Collapse Footer */}
        <div className="p-2.5 border-t border-white/10 hidden lg:block">
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-md text-xs text-slate-300 hover:text-white hover:bg-white/8 transition-colors"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? (
              <IconChevronRight className="w-4 h-4" />
            ) : (
              <>
                <IconChevronLeft className="w-4 h-4" />
                <span>Collapse Sidebar</span>
              </>
            )}
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-all duration-200 ${
          collapsed ? 'lg:pl-[72px]' : 'lg:pl-[250px]'
        } print-full-width`}
      >
        {/* Top Navigation Bar */}
        <header className="sticky top-0 z-30 h-14 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 flex items-center justify-between gap-4 no-print">
          {/* Left: Mobile trigger + Breadcrumb */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-1.5 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <IconMenu className="w-5 h-5" />
            </button>
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs sm:text-sm min-w-0">
              <button
                type="button"
                onClick={() => navigateTo('dashboard')}
                className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white whitespace-nowrap hidden sm:inline"
              >
                KPS Logistics
              </button>
              <span className="text-slate-300 dark:text-slate-600 hidden sm:inline">/</span>
              <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                {currentNavItem.label}
              </span>
            </nav>
          </div>

          {/* Right: Search + Notifications + User Profile */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Global Search */}
            <div ref={searchRef} className="relative hidden md:block w-60 lg:w-72">
              <IconSearch className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={globalQuery}
                onFocus={() => setSearchFocused(true)}
                onChange={(e) => setGlobalQuery(e.target.value)}
                placeholder="Search Job No., Customer, SB/BE..."
                aria-label="Global job search"
                className="w-full pl-9 pr-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white dark:focus:bg-slate-900"
              />
              {searchFocused && globalQuery.trim() && (
                <div className="absolute right-0 mt-1.5 w-80 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-lg overflow-hidden z-50">
                  {searchResults.length === 0 ? (
                    <div className="p-4 text-xs text-slate-500 dark:text-slate-400 text-center">
                      No matching jobs found for "{globalQuery}".
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                      {searchResults.map((job) => (
                        <button
                          key={job.id}
                          type="button"
                          onClick={() => {
                            setSelectedJobModal(job);
                            setSearchFocused(false);
                            setGlobalQuery('');
                          }}
                          className="w-full text-left px-3.5 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold font-mono text-blue-700 dark:text-blue-400">
                              {job.jobNo || '(Blank Job No)'}
                            </span>
                            <span className="text-[11px] text-slate-500 dark:text-slate-400">
                              {job.jobType} · {formatDate(job.jobRefDate || job.jobDate)}
                            </span>
                          </div>
                          <div className="mt-0.5 text-xs text-slate-700 dark:text-slate-300 truncate">
                            {job.customerName || '—'}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Notifications Dropdown */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((o) => !o);
                  setProfileOpen(false);
                }}
                aria-label="Operational notifications"
                className="relative p-2 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <IconBell className="w-4 h-4" />
                {notifications.length > 0 && (
                  <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white text-[10px] font-mono font-semibold flex items-center justify-center">
                    {notifications.length}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-1.5 w-80 max-w-[calc(100vw-2rem)] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-lg overflow-hidden z-50">
                  <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      Operational Alerts
                    </span>
                    <span className="text-[11px] font-mono text-slate-500">{notifications.length} active</span>
                  </div>
                  {notifications.length === 0 ? (
                    <div className="p-4 text-xs text-slate-500 text-center">
                      All operations and sync batches are nominal.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-72 overflow-y-auto">
                      {notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={n.action}
                          className="w-full text-left px-4 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors"
                        >
                          <p className="text-xs font-medium text-slate-900 dark:text-slate-100">{n.title}</p>
                          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{n.meta}</p>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* User Profile Dropdown */}
            <div ref={profileRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((o) => !o);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2 pl-1.5 pr-2 py-1 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <span className="w-7 h-7 rounded-md bg-[#0B1B3B] dark:bg-blue-700 text-white text-xs font-semibold flex items-center justify-center shrink-0">
                  {initials}
                </span>
                <span className="hidden sm:block text-left">
                  <span className="block text-xs font-semibold text-slate-900 dark:text-slate-100 leading-tight whitespace-nowrap">
                    {userProfile.name}
                  </span>
                  <span className="block text-[11px] text-slate-500 dark:text-slate-400 leading-tight whitespace-nowrap">
                    {userProfile.role}
                  </span>
                </span>
                <IconChevronDown className="w-3.5 h-3.5 text-slate-400 hidden sm:block" />
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-1.5 w-56 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-lg overflow-hidden z-50">
                  <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800">
                    <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">{userProfile.name}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{userProfile.email}</p>
                  </div>
                  <div className="py-1">
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        navigateTo('settings');
                      }}
                      className="w-full text-left px-4 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                    >
                      Profile & Preferences
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        navigateTo('integration-sync');
                      }}
                      className="w-full text-left px-4 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                    >
                      Data Import & Sync
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        requestConfirm({
                          title: 'Restore Original Excel Dataset',
                          message: 'This will restore all Import/Export jobs, FF Master, Purchase & Sales, Pricing KPI, Masters, and Settings back to the uploaded Excel CSV dataset. Continue?',
                          confirmLabel: 'Restore Dataset',
                          danger: true,
                          onConfirm: resetDemoData,
                        });
                      }}
                      className="w-full text-left px-4 py-2 text-xs text-amber-700 dark:text-amber-400 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                    >
                      Restore Excel Dataset
                    </button>
                  </div>
                  <div className="border-t border-slate-200 dark:border-slate-800 py-1">
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        logout();
                      }}
                      className="w-full flex items-center gap-2 px-4 py-2 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                    >
                      <IconLogout className="w-3.5 h-3.5" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Content Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-7 max-w-[1600px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
