import React from 'react';
import {
  Briefcase,
  Building2,
  Calculator,
  CheckCircle2,
  ChevronDown,
  Compass,
  FileSpreadsheet,
  FileText,
  Globe,
  Landmark,
  LayoutDashboard,
  LogOut,
  MessageSquareMore,
  Monitor,
  Receipt,
  Search,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { NavTab, useApp } from '../context/AppContext';
import { t } from '../utils/i18n';
import { CommandPalette } from './CommandPalette';
import { WelcomeTourModal } from './WelcomeTourModal';

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    db,
    currentUser,
    signOut,
    mode,
    setMode,
    lang,
    setLang,
    setShowTour,
    activeClient,
    activeClientId,
    setActiveClientId,
    activeTab,
    setActiveTab,
    setCommandOpen,
    toasts,
    snapshot,
  } = useApp();

  const unreconciledCount = activeClient
    ? db.bankTransactions.filter((t) => t.clientId === activeClient.id && t.status === 'UNRECONCILED').length
    : 0;

  const queryCount = activeClient
    ? db.bankTransactions.filter(
        (t) =>
          t.clientId === activeClient.id &&
          t.status === 'QUERIED' &&
          (mode === 'CLIENT' ? !t.clientReply : true)
      ).length
    : 0;

  const navItems: Array<{
    id: NavTab;
    label: string;
    icon: React.ReactNode;
    badge?: number;
    badgeTone?: 'amber' | 'rose';
  }> =
    mode === 'PRACTICE'
      ? [
          { id: 'practice', label: t(lang, 'practiceHQ'), icon: <Briefcase className="w-4 h-4" /> },
          { id: 'dashboard', label: t(lang, 'dashboard'), icon: <LayoutDashboard className="w-4 h-4" /> },
          {
            id: 'bank',
            label: t(lang, 'bankFeeds'),
            icon: <Landmark className="w-4 h-4" />,
            badge: unreconciledCount,
            badgeTone: 'amber',
          },
          { id: 'invoices', label: t(lang, 'invoices'), icon: <FileText className="w-4 h-4" /> },
          { id: 'bills', label: t(lang, 'bills'), icon: <Receipt className="w-4 h-4" /> },
          { id: 'tax', label: activeClient?.country === 'CD' ? 'DGI TVA & Taxes' : t(lang, 'taxCenter'), icon: <Calculator className="w-4 h-4" /> },
          { id: 'reports', label: t(lang, 'reports'), icon: <FileSpreadsheet className="w-4 h-4" /> },
          {
            id: 'queries',
            label: t(lang, 'queries'),
            icon: <MessageSquareMore className="w-4 h-4" />,
            badge: queryCount,
            badgeTone: 'rose',
          },
        ]
      : [
          { id: 'dashboard', label: t(lang, 'clientDashboard'), icon: <LayoutDashboard className="w-4 h-4" /> },
          { id: 'invoices', label: t(lang, 'moneyIn'), icon: <FileText className="w-4 h-4" /> },
          { id: 'bills', label: t(lang, 'moneyOut'), icon: <Receipt className="w-4 h-4" /> },
          { id: 'tax', label: t(lang, 'taxVault'), icon: <Calculator className="w-4 h-4" /> },
          {
            id: 'queries',
            label: t(lang, 'askAccountant'),
            icon: <MessageSquareMore className="w-4 h-4" />,
            badge: queryCount,
            badgeTone: 'rose',
          },
        ];

  const isDesktop = typeof window !== 'undefined' && Boolean(window.electronAPI?.isDesktop);

  return (
    <div className="min-h-screen flex bg-[#F4F7FA] text-[#1E293B]">
      <CommandPalette />
      <WelcomeTourModal />

      {/* Deep Accounting Navy Sidebar Rail */}
      <aside className="w-64 shrink-0 bg-[#0F2942] text-slate-100 flex flex-col border-r border-[#173A5E] no-print">
        {/* Brand Header */}
        <div className="px-5 py-5 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[#1D4ED8]/30 border border-blue-400/40 flex items-center justify-center text-blue-200 font-display font-bold text-lg">
              M
            </div>
            <div>
              <div className="font-display font-bold text-base tracking-tight text-white leading-none">
                MPowerBooks
              </div>
              <div className="text-[11px] text-blue-200/80 mt-1 flex items-center gap-1">
                <ShieldCheck className="w-3 h-3" />
                {mode === 'PRACTICE' ? 'Practice OS · CA(SA)' : 'SME Cloud Edition'}
              </div>
            </div>
          </div>
        </div>

        {/* Active Entity Pill */}
        <div className="px-4 py-3 border-b border-white/10 bg-black/15">
          <div className="text-[10px] uppercase tracking-wider text-blue-200/75 font-semibold mb-1.5">
            {activeClient
              ? mode === 'CLIENT'
                ? lang === 'fr'
                  ? 'Votre Entreprise'
                  : 'Your Business'
                : `Active Entity (${activeClient.country === 'CD' ? 'DRC · SYSCOHADA' : 'ZA · IFRS SME'})`
              : 'Workspace Entities'}
          </div>
          {db.clients.length > 0 && activeClient ? (
            <>
              <div className="relative">
                <select
                  value={activeClientId}
                  onChange={(e) => setActiveClientId(e.target.value)}
                  className="w-full appearance-none bg-white/10 hover:bg-white/15 text-white text-xs font-medium rounded-lg pl-2.5 pr-7 py-2 border border-white/15 focus:outline-none focus:border-blue-400 cursor-pointer"
                >
                  {db.clients.map((c) => (
                    <option key={c.id} value={c.id} className="text-slate-900 bg-white">
                      {c.tradingName} ({c.currency})
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-blue-200 absolute right-2.5 top-2.5 pointer-events-none" />
              </div>
              <div className="mt-2 flex items-center justify-between text-[11px] text-slate-300">
                <span>
                  {activeClient.vatRegistered ? `VAT: ${activeClient.vatNumber || 'Registered'}` : 'Non-VAT (<R2.3M)'}
                </span>
                {mode === 'PRACTICE' && snapshot ? (
                  <span
                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold whitespace-nowrap ${
                      snapshot.isBalanced ? 'bg-emerald-500/20 text-emerald-200' : 'bg-rose-500/20 text-rose-200'
                    }`}
                  >
                    {snapshot.isBalanced ? 'GL Balanced' : 'Out of Bal'}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/20 text-emerald-200 whitespace-nowrap">
                    Books Synced
                  </span>
                )}
              </div>
            </>
          ) : (
            <div className="text-xs text-blue-100/80 py-1">No business added yet</div>
          )}
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                  active
                    ? 'bg-white text-[#0F2942] shadow-sm font-semibold'
                    : 'text-slate-200/85 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  {item.icon}
                  <span>{item.label}</span>
                </span>
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span
                    className={`text-[11px] font-bold px-1.5 py-0.5 rounded-full tabular-nums ${
                      active
                        ? 'bg-[#0F2942]/10 text-[#0F2942]'
                        : item.badgeTone === 'rose'
                        ? 'bg-rose-500/25 text-rose-200'
                        : 'bg-amber-400/25 text-amber-200'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom Firm Profile, Tour & Sign Out */}
        <div className="p-4 border-t border-white/10 space-y-2 bg-black/20">
          <div className="flex items-center gap-2.5 pb-1">
            <div className="w-8 h-8 rounded-full bg-blue-400/20 border border-blue-400/30 flex items-center justify-center text-xs font-bold text-blue-200 uppercase">
              {(currentUser?.fullName || 'MP')
                .split(' ')
                .slice(0, 2)
                .map((s) => s[0])
                .join('')}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-white truncate">{db.accountantName}</div>
              <div className="text-[11px] text-slate-400 truncate">{db.firmName}</div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              onClick={() => setShowTour(true)}
              className="flex items-center justify-center gap-1 text-[11px] font-medium text-blue-200 hover:text-white py-1.5 px-2 rounded bg-white/8 hover:bg-white/15 transition-colors"
            >
              <Compass className="w-3 h-3" />
              {t(lang, 'guidedTour')}
            </button>
            <button
              onClick={signOut}
              className="flex items-center justify-center gap-1 text-[11px] font-medium text-slate-300 hover:text-white py-1.5 px-2 rounded bg-white/8 hover:bg-white/15 transition-colors"
            >
              <LogOut className="w-3 h-3" />
              {lang === 'fr' ? 'Déconnexion' : 'Sign Out'}
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Utility Header */}
        <header className="h-14 bg-white border-b border-slate-200 px-6 flex items-center justify-between gap-4 sticky top-0 z-30 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <Building2 className="w-4 h-4 text-[#0F2942] shrink-0" />
            <span className="font-semibold text-sm text-slate-900 truncate">
              {activeClient ? activeClient.name : db.firmName}
            </span>
            {activeClient && (
              <span className="hidden xl:inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-600 whitespace-nowrap shrink-0">
                {activeClient.registrationNumber}
              </span>
            )}
            {mode === 'PRACTICE' && activeClient && (
              <span className="hidden 2xl:inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-blue-50 text-[#0F2942] border border-blue-200 whitespace-nowrap shrink-0">
                {activeClient.currency} · {activeClient.framework === 'SYSCOHADA' ? 'SYSCOHADA' : 'IFRS for SMEs'}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {/* Command Bar Trigger */}
            <button
              onClick={() => setCommandOpen(true)}
              className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs text-slate-500 transition-colors whitespace-nowrap"
            >
              <Search className="w-3.5 h-3.5" />
              <span>{lang === 'fr' ? 'Accès rapide...' : 'Quick Jump...'}</span>
              <kbd className="px-1.5 py-0.5 text-[10px] font-semibold bg-white border border-slate-200 rounded text-slate-500">
                Ctrl K
              </kbd>
            </button>

            {/* EN / FR Language Switcher */}
            <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 border border-slate-200 shrink-0" title="Switch interface language (English / French for DRC)">
              <Globe className="w-3.5 h-3.5 text-slate-500 mx-1.5" />
              {(['en', 'fr'] as const).map((code) => (
                <button
                  key={code}
                  onClick={() => setLang(code)}
                  className={`px-2 py-1 rounded-md text-[11px] font-bold uppercase transition-all ${
                    lang === code ? 'bg-[#0F2942] text-white' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {code}
                </button>
              ))}
            </div>

            {/* Dual-Prong Mode Switcher */}
            <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 border border-slate-200 shrink-0">
              <button
                onClick={() => setMode('PRACTICE')}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold transition-all whitespace-nowrap ${
                  mode === 'PRACTICE'
                    ? 'bg-[#0F2942] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Briefcase className="w-3.5 h-3.5" />
                {t(lang, 'practiceMode')}
              </button>
              <button
                onClick={() => setMode('CLIENT')}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold transition-all whitespace-nowrap ${
                  mode === 'CLIENT'
                    ? 'bg-[#1D4ED8] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <UserCheck className="w-3.5 h-3.5" />
                {t(lang, 'clientMode')}
              </button>
            </div>

            {isDesktop ? (
              <span className="hidden xl:inline-flex items-center gap-1 text-[11px] font-medium text-[#0F2942] bg-blue-50 border border-blue-200 px-2 py-1 rounded-md whitespace-nowrap">
                <Monitor className="w-3 h-3" /> Desktop
              </span>
            ) : (
              <span className="hidden xl:inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 bg-slate-100 px-2 py-1 rounded-md whitespace-nowrap">
                <Sparkles className="w-3 h-3" /> Prototype
              </span>
            )}
          </div>
        </header>

        {/* Client Mode Banner */}
        {mode === 'CLIENT' && activeClient && (
          <div className="bg-blue-50 border-b border-blue-200 px-6 py-2 flex items-center justify-between text-xs text-[#0F2942] no-print">
            <div className="flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-[#1D4ED8]" />
              <span>
                <strong>Client SaaS Preview ({activeClient.contactName}):</strong> Double-entry jargon, GL codes &amp; manual journals are hidden. Plain-English cash &amp; tax view active.
              </span>
            </div>
            <button
              onClick={() => setMode('PRACTICE')}
              className="font-semibold text-[#1D4ED8] underline hover:text-[#0F2942]"
            >
              Return to Accountant View
            </button>
          </div>
        )}

        {/* Active Page Canvas */}
        <main className="flex-1 p-6 max-w-[1440px] w-full mx-auto">{children}</main>
      </div>

      {/* Live Toast Stack */}
      <div className="fixed bottom-5 right-5 z-50 space-y-2 max-w-sm no-print">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className="bg-[#0F2942] text-white px-4 py-3 rounded-xl shadow-lg border border-blue-900 flex items-start gap-2.5"
          >
            <CheckCircle2
              className={`w-4 h-4 mt-0.5 shrink-0 ${
                toast.tone === 'warning'
                  ? 'text-amber-400'
                  : toast.tone === 'info'
                  ? 'text-blue-300'
                  : 'text-emerald-400'
              }`}
            />
            <div>
              <div className="text-xs font-semibold">{toast.title}</div>
              {toast.detail && <div className="text-[11px] text-slate-300 mt-0.5">{toast.detail}</div>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
