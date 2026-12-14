import React from 'react';
import { Building2, Plus } from 'lucide-react';
import { AppProvider, useApp } from './context/AppContext';
import { AppShell } from './components/AppShell';
import { AuthPage } from './pages/AuthPage';
import { PracticeHQ } from './pages/PracticeHQ';
import { Dashboard } from './pages/Dashboard';
import { BankFeeds } from './pages/BankFeeds';
import { Invoices } from './pages/Invoices';
import { Bills } from './pages/Bills';
import { TaxCenter } from './pages/TaxCenter';
import { Reports } from './pages/Reports';
import { ClientQueries } from './pages/ClientQueries';

const ActiveView: React.FC = () => {
  const { activeTab, activeClient, snapshot, setActiveTab } = useApp();

  if (activeTab === 'practice') {
    return <PracticeHQ />;
  }

  if (!activeClient || !snapshot) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center max-w-lg mx-auto mt-12 space-y-4">
        <div className="w-12 h-12 rounded-xl bg-blue-50 text-[#0F2942] flex items-center justify-center mx-auto">
          <Building2 className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-display font-bold text-slate-900">No Business Entity Added Yet</h2>
        <p className="text-sm text-slate-500">
          Add your first client or business entity in Practice HQ to unlock the Dashboard, Bank Reconciliation, Invoicing, and Tax Center.
        </p>
        <button
          onClick={() => setActiveTab('practice')}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0F2942] hover:bg-[#173A5E] text-white text-xs font-semibold"
        >
          <Plus className="w-4 h-4" /> Go to Practice HQ &amp; Onboard Client
        </button>
      </div>
    );
  }

  switch (activeTab) {
    case 'dashboard':
      return <Dashboard />;
    case 'bank':
      return <BankFeeds />;
    case 'invoices':
      return <Invoices />;
    case 'bills':
      return <Bills />;
    case 'tax':
      return <TaxCenter />;
    case 'reports':
      return <Reports />;
    case 'queries':
      return <ClientQueries />;
    default:
      return <PracticeHQ />;
  }
};

const RootRouter: React.FC = () => {
  const { dbReady, currentUser } = useApp();

  if (!dbReady) {
    return (
      <div className="min-h-screen bg-[#F4F7FA] flex items-center justify-center text-sm font-medium text-slate-600">
        Loading local MPowerBooks database...
      </div>
    );
  }

  if (!currentUser) {
    return <AuthPage />;
  }

  return (
    <AppShell>
      <ActiveView />
    </AppShell>
  );
};

export function App() {
  return (
    <AppProvider>
      <RootRouter />
    </AppProvider>
  );
}

export default App;
