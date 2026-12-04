import React from 'react';
import { AppProvider, useApp } from './context/AppContext.jsx';
import LoginPage from './components/LoginPage.jsx';
import Layout from './components/Layout.jsx';
import JobDetailModal from './components/JobDetailModal.jsx';
import { ConfirmDialog, ToastStack } from './components/CommonUI.jsx';

import DashboardPage from './pages/DashboardPage.jsx';
import ImportJobsPage from './pages/ImportJobsPage.jsx';
import ExportJobsPage from './pages/ExportJobsPage.jsx';
// Excluded / Removed Dashboard Sections (preserved on disk, unlinked from active navigation):
// - './pages/DoDepositPage.jsx'
// - './pages/EgmTrackerPage.jsx'
// - './pages/TransportPage.jsx'
// - './pages/FinancialDashboardPage.jsx'
import FreightForwardingPage from './pages/FreightForwardingPage.jsx';
import DsrPage from './pages/DsrPage.jsx';
import KpiKraPage from './pages/KpiKraPage.jsx';
import ReportsPage from './pages/ReportsPage.jsx';
import IntegrationSyncPage from './pages/IntegrationSyncPage.jsx';
import SettingsPage from './pages/SettingsPage.jsx';

function AppContent() {
  const { auth, activeNav, toasts, dismissToast, confirmState, closeConfirm } = useApp();

  const renderPage = () => {
    switch (activeNav) {
      case 'dashboard':
        return <DashboardPage />;
      case 'import-jobs':
        return <ImportJobsPage />;
      case 'export-jobs':
        return <ExportJobsPage />;
      case 'freight-forwarding':
        return <FreightForwardingPage />;
      case 'dsr':
        return <DsrPage />;
      case 'kpi-kra':
        return <KpiKraPage />;
      case 'reports':
        return <ReportsPage />;
      case 'integration-sync':
        return <IntegrationSyncPage />;
      case 'settings':
        return <SettingsPage />;
      default:
        return <DashboardPage />;
    }
  };

  return (
    <>
      {!auth ? (
        <LoginPage />
      ) : (
        <Layout>
          {renderPage()}
        </Layout>
      )}
      <JobDetailModal />
      <ConfirmDialog state={confirmState} onClose={closeConfirm} />
      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}

export default function KpsApp() {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}
