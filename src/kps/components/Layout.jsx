import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  LayoutDashboard,
  ArrowDownToLine,
  ArrowUpFromLine,
  Briefcase,
  Target,
  BarChart3,
  RefreshCw,
  Settings,
  Search,
  Bell,
  Menu,
  X,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Ship,
  User,
  RotateCcw,
} from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { formatDate } from '../utils/formatters.js';

export const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'import-jobs', label: 'Import', icon: ArrowDownToLine },
  { id: 'export-jobs', label: 'Export', icon: ArrowUpFromLine },
  { id: 'freight-forwarding', label: 'Freight Forwarding & P&L', icon: Briefcase },
  { id: 'kpi-kra', label: 'KPI / KRA', icon: Target },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
  { id: 'integration-sync', label: 'Data Import & Sync', icon: RefreshCw },
  { id: 'settings', label: 'Settings', icon: Settings },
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
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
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
    <div className="min-h-screen flex bg-[#F7F9FC] dark:bg-slate-950 text-[#172033] dark:text-slate-100">
      {/* Mobile Drawer Backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-[1px] lg:hidden no-print"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Left Sidebar (Desktop Fixed/Collapsible + Mobile Drawer) */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex flex-col bg-[#0B1733] text-slate-200 border-r border-white/[0.08] transition-all duration-200 no-print ${
          mobileOpen ? 'translate-x-0 w-[260px]' : '-translate-x-full lg:translate-x-0'
        } ${collapsed ? 'lg:w-[72px]' : 'lg:w-[260px]'}`}
      >
        {/* Brand Header */}
        <div className="h-16 flex items-center justify-between px-4 border-b border-white/[0.08] shrink-0">
          <button
            type="button"
            onClick={() => handleNavClick('dashboard')}
            className={`flex items-center gap-3 min-w-0 text-left group ${
              collapsed ? 'lg:mx-auto' : ''
            }`}
          >
            <div className="w-8 h-8 rounded-lg bg-[#2563EB] flex items-center justify-center text-white shadow-sm shrink-0">
              <Ship className="w-[18px] h-[18px]" strokeWidth={1.85} />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <span className="block text-[15px] font-semibold tracking-tight text-white whitespace-nowrap leading-tight">
                  KPS Logistics
                </span>
                <span className="block text-[11px] font-medium text-slate-400 whitespace-nowrap leading-tight mt-0.5">
                  Operations &amp; P&amp;L
                </span>
              </div>
            )}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation menu"
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#142448] transition-colors"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1" aria-label="Primary Navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                title={collapsed ? item.label : undefined}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-[13.5px] font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-[#1D4ED8] text-white shadow-sm'
                    : 'text-slate-300 hover:bg-[#142448] hover:text-white'
                } ${collapsed ? 'lg:justify-center lg:px-2' : ''}`}
              >
                <Icon
                  className={`w-[18px] h-[18px] shrink-0 ${
                    isActive ? 'text-white' : 'text-slate-400'
                  }`}
                  strokeWidth={1.75}
                />
                <span className={collapsed ? 'lg:hidden leading-snug' : 'leading-snug'}>
                  {item.label}
                </span>
              </button>
            );
          })}
        </nav>

        {/* Sidebar Collapse Footer */}
        <div className="p-3 border-t border-white/[0.08] hidden lg:block shrink-0">
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-400 hover:text-white hover:bg-[#142448] transition-colors"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? (
              <ChevronRight className="w-4 h-4" strokeWidth={1.75} />
            ) : (
              <>
                <ChevronLeft className="w-4 h-4" strokeWidth={1.75} />
                <span>Collapse sidebar</span>
              </>
            )}
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-all duration-200 ${
          collapsed ? 'lg:pl-[72px]' : 'lg:pl-[260px]'
        } print-full-width`}
      >
        {/* Top Navigation Bar */}
        <header className="sticky top-0 z-30 bg-white dark:bg-slate-900 border-b border-[#E2E8F0] dark:border-slate-800 no-print">
          <div className="h-16 px-4 sm:px-6 flex items-center justify-between gap-4">
            {/* Left: Mobile trigger + Breadcrumb */}
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open navigation menu"
                className="lg:hidden p-2 -ml-2 rounded-lg text-[#64748B] hover:text-[#172033] hover:bg-[#F7F9FC] dark:text-slate-300 dark:hover:bg-slate-800 transition-colors"
              >
                <Menu className="w-5 h-5" strokeWidth={1.75} />
              </button>
              <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs sm:text-sm min-w-0">
                <button
                  type="button"
                  onClick={() => navigateTo('dashboard')}
                  className="text-[#64748B] dark:text-slate-400 hover:text-[#172033] dark:hover:text-white font-medium whitespace-nowrap hidden sm:inline transition-colors"
                >
                  KPS Logistics
                </button>
                <ChevronRight className="w-3.5 h-3.5 text-slate-400 dark:text-slate-600 hidden sm:inline shrink-0" strokeWidth={1.75} />
                <span className="font-semibold text-[#172033] dark:text-slate-100 truncate">
                  {currentNavItem.label}
                </span>
              </nav>
            </div>

            {/* Right: Search + Notifications + User Profile */}
            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              {/* Mobile Search Toggle */}
              <button
                type="button"
                onClick={() => setMobileSearchOpen((o) => !o)}
                aria-label="Toggle global search"
                className="md:hidden p-2 rounded-lg text-[#64748B] hover:text-[#172033] hover:bg-[#F7F9FC] dark:text-slate-300 dark:hover:bg-slate-800 transition-colors"
              >
                <Search className="w-[18px] h-[18px]" strokeWidth={1.75} />
              </button>

              {/* Global Search (Desktop) */}
              <div ref={searchRef} className="relative hidden md:block w-64 lg:w-80">
                <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" strokeWidth={1.75} />
                <input
                  type="text"
                  value={globalQuery}
                  onFocus={() => setSearchFocused(true)}
                  onChange={(e) => setGlobalQuery(e.target.value)}
                  placeholder="Search Job No., Customer, SB/BE..."
                  aria-label="Global job search"
                  className="w-full pl-9 pr-8 py-2 text-xs rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-[#F7F9FC] dark:bg-slate-950 text-[#172033] dark:text-slate-100 placeholder:text-[#64748B] focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 focus:bg-white dark:focus:bg-slate-900 transition-all"
                />
                {globalQuery && (
                  <button
                    type="button"
                    onClick={() => setGlobalQuery('')}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#172033] dark:hover:text-white"
                  >
                    <X className="w-3.5 h-3.5" strokeWidth={1.75} />
                  </button>
                )}
                {searchFocused && globalQuery.trim() && (
                  <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 rounded-xl shadow-lg overflow-hidden z-50">
                    {searchResults.length === 0 ? (
                      <div className="p-4 text-xs text-[#64748B] dark:text-slate-400 text-center">
                        No matching jobs found for &ldquo;{globalQuery}&rdquo;.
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
                            className="w-full text-left px-4 py-2.5 hover:bg-[#F7F9FC] dark:hover:bg-slate-800/70 transition-colors"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold font-mono text-[#2563EB] dark:text-blue-400">
                                {job.jobNo || '(Blank Job No)'}
                              </span>
                              <span className="text-[11px] text-[#64748B] dark:text-slate-400">
                                {job.jobType} &middot; {formatDate(job.jobRefDate || job.jobDate)}
                              </span>
                            </div>
                            <div className="mt-0.5 text-xs text-[#172033] dark:text-slate-300 truncate">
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
                  className="relative p-2 rounded-lg text-[#64748B] hover:text-[#172033] hover:bg-[#F7F9FC] dark:text-slate-300 dark:hover:bg-slate-800 transition-colors"
                >
                  <Bell className="w-[18px] h-[18px]" strokeWidth={1.75} />
                  {notifications.length > 0 && (
                    <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#DC2626] text-white text-[10px] font-mono font-semibold flex items-center justify-center ring-2 ring-white dark:ring-slate-900">
                      {notifications.length}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 rounded-xl shadow-lg overflow-hidden z-50">
                    <div className="px-4 py-3 border-b border-[#E2E8F0] dark:border-slate-800 flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#172033] dark:text-slate-100">
                        Operational Alerts
                      </span>
                      <span className="text-[11px] font-mono font-medium px-2 py-0.5 rounded-full bg-[#F7F9FC] dark:bg-slate-800 text-[#64748B] dark:text-slate-300">
                        {notifications.length} active
                      </span>
                    </div>
                    {notifications.length === 0 ? (
                      <div className="p-4 text-xs text-[#64748B] text-center">
                        All operations and sync batches are nominal.
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-72 overflow-y-auto">
                        {notifications.map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={n.action}
                            className="w-full text-left px-4 py-3 hover:bg-[#F7F9FC] dark:hover:bg-slate-800/70 transition-colors"
                          >
                            <p className="text-xs font-medium text-[#172033] dark:text-slate-100">{n.title}</p>
                            <p className="mt-0.5 text-[11px] text-[#64748B] dark:text-slate-400">{n.meta}</p>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="h-6 w-px bg-[#E2E8F0] dark:bg-slate-800 hidden sm:block" aria-hidden="true" />

              {/* User Profile Dropdown */}
              <div ref={profileRef} className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen((o) => !o);
                    setNotifOpen(false);
                  }}
                  className="flex items-center gap-2.5 pl-1.5 pr-2 py-1.5 rounded-lg hover:bg-[#F7F9FC] dark:hover:bg-slate-800 transition-colors"
                >
                  <span className="w-8 h-8 rounded-lg bg-[#0B1733] dark:bg-[#1D4ED8] text-white text-xs font-semibold flex items-center justify-center shrink-0">
                    {initials}
                  </span>
                  <span className="hidden sm:block text-left">
                    <span className="block text-xs font-semibold text-[#172033] dark:text-slate-100 leading-tight whitespace-nowrap">
                      {userProfile.name}
                    </span>
                    <span className="block text-[11px] text-[#64748B] dark:text-slate-400 leading-tight whitespace-nowrap mt-0.5">
                      {userProfile.role}
                    </span>
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-[#64748B] hidden sm:block" strokeWidth={1.75} />
                </button>

                {profileOpen && (
                  <div className="absolute right-0 mt-2 w-60 bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 rounded-xl shadow-lg overflow-hidden z-50">
                    <div className="px-4 py-3 border-b border-[#E2E8F0] dark:border-slate-800 bg-[#F7F9FC]/60 dark:bg-slate-950/40">
                      <p className="text-xs font-semibold text-[#172033] dark:text-slate-100">{userProfile.name}</p>
                      <p className="text-[11px] text-[#64748B] dark:text-slate-400 truncate mt-0.5">{userProfile.email}</p>
                    </div>
                    <div className="py-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setProfileOpen(false);
                          navigateTo('settings');
                        }}
                        className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-[#172033] dark:text-slate-200 hover:bg-[#F7F9FC] dark:hover:bg-slate-800 transition-colors"
                      >
                        <User className="w-3.5 h-3.5 text-[#64748B]" strokeWidth={1.75} />
                        <span>Profile &amp; Preferences</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setProfileOpen(false);
                          navigateTo('integration-sync');
                        }}
                        className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-[#172033] dark:text-slate-200 hover:bg-[#F7F9FC] dark:hover:bg-slate-800 transition-colors"
                      >
                        <RefreshCw className="w-3.5 h-3.5 text-[#64748B]" strokeWidth={1.75} />
                        <span>Data Import &amp; Sync</span>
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
                        className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-[#D97706] dark:text-amber-400 hover:bg-amber-50/70 dark:hover:bg-slate-800 transition-colors"
                      >
                        <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
                        <span>Restore Excel Dataset</span>
                      </button>
                    </div>
                    <div className="border-t border-[#E2E8F0] dark:border-slate-800 py-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setProfileOpen(false);
                          logout();
                        }}
                        className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-[#DC2626] dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                      >
                        <LogOut className="w-3.5 h-3.5" strokeWidth={1.75} />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Mobile Search Bar */}
          {mobileSearchOpen && (
            <div className="md:hidden px-4 pb-3 border-t border-[#E2E8F0] dark:border-slate-800 pt-2.5 bg-white dark:bg-slate-900">
              <div className="relative">
                <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" strokeWidth={1.75} />
                <input
                  type="text"
                  value={globalQuery}
                  onFocus={() => setSearchFocused(true)}
                  onChange={(e) => setGlobalQuery(e.target.value)}
                  placeholder="Search Job No., Customer, SB/BE..."
                  aria-label="Global job search mobile"
                  className="w-full pl-9 pr-8 py-2 text-xs rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-[#F7F9FC] dark:bg-slate-950 text-[#172033] dark:text-slate-100 placeholder:text-[#64748B] focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 focus:bg-white dark:focus:bg-slate-900"
                />
                {globalQuery && (
                  <button
                    type="button"
                    onClick={() => setGlobalQuery('')}
                    aria-label="Clear mobile search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B]"
                  >
                    <X className="w-3.5 h-3.5" strokeWidth={1.75} />
                  </button>
                )}
              </div>
              {globalQuery.trim() && (
                <div className="mt-2 bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 rounded-xl shadow-md overflow-hidden">
                  {searchResults.length === 0 ? (
                    <div className="p-3 text-xs text-[#64748B] text-center">
                      No matching jobs found for &ldquo;{globalQuery}&rdquo;.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-60 overflow-y-auto">
                      {searchResults.map((job) => (
                        <button
                          key={job.id}
                          type="button"
                          onClick={() => {
                            setSelectedJobModal(job);
                            setMobileSearchOpen(false);
                            setGlobalQuery('');
                          }}
                          className="w-full text-left px-3.5 py-2.5 hover:bg-[#F7F9FC] dark:hover:bg-slate-800/70 transition-colors"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold font-mono text-[#2563EB]">
                              {job.jobNo || '(Blank Job No)'}
                            </span>
                            <span className="text-[11px] text-[#64748B]">
                              {job.jobType} &middot; {formatDate(job.jobRefDate || job.jobDate)}
                            </span>
                          </div>
                          <div className="mt-0.5 text-xs text-[#172033] dark:text-slate-300 truncate">
                            {job.customerName || '—'}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </header>

        {/* Main Content Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-7 max-w-[1600px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
