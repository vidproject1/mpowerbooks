import React from 'react';
import {
  AlertCircle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Calculator,
  CalendarDays,
  CheckCircle2,
  Landmark,
  MessageSquareMore,
  ShieldAlert,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp, useRequiredClient } from '../context/AppContext';
import { computeDocumentTotals } from '../engine/ledgerEngine';
import { formatCurrency, formatDateZA, round2, TODAY_ISO } from '../utils/formatters';
import { t } from '../utils/i18n';

export const Dashboard: React.FC = () => {
  const { db, mode, lang, setActiveTab } = useApp();
  const { activeClient, snapshot } = useRequiredClient();

  const clientInvoices = db.invoices.filter(
    (i) => i.clientId === activeClient.id && i.kind === 'INVOICE'
  );
  const overdueInvoices = clientInvoices.filter((i) => i.status === 'OVERDUE');
  const overdueAmount = overdueInvoices.reduce((sum, inv) => {
    const tot = computeDocumentTotals(inv.lines, activeClient.vatRegistered, false).grandTotal;
    return sum + Math.max(0, tot - inv.amountPaid);
  }, 0);

  const unreconciledCount = db.bankTransactions.filter(
    (t) => t.clientId === activeClient.id && t.status === 'UNRECONCILED'
  ).length;
  const openQueries = db.bankTransactions.filter(
    (t) => t.clientId === activeClient.id && t.status === 'QUERIED'
  );

  // 2026 SARS R2.3M Compulsory VAT Threshold check
  const vatThreshold = 2_300_000;
  const thresholdPct = Math.min(100, Math.round((snapshot.rolling12MonthTurnover / vatThreshold) * 100));
  const showVatThresholdAlert = activeClient.country === 'ZA' && !activeClient.vatRegistered;

  const isClientMode = mode === 'CLIENT';
  const totalExpenses = round2(snapshot.cogsTotal + snapshot.expenseTotal);

  return (
    <div className="space-y-6">
      {/* Page Title + Date Stamp */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#0F2942] bg-blue-50 border border-blue-200 px-2.5 py-0.5 rounded-full mb-1.5">
            <CalendarDays className="w-3.5 h-3.5 text-[#1D4ED8]" />
            <span>
              {t(lang, 'financialSummaryAsOf')} {formatDateZA(TODAY_ISO)}
            </span>
          </div>
          <h1 className="text-2xl font-display font-bold text-slate-900 tracking-tight">
            {isClientMode
              ? lang === 'fr'
                ? `Bonjour, ${activeClient.contactName}`
                : `Good afternoon, ${activeClient.contactName}`
              : `${activeClient.tradingName} — Financial Cockpit`}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {isClientMode
              ? 'Your real-time business cash, invoices, and tax reserve at a glance.'
              : `${activeClient.framework === 'SYSCOHADA' ? 'SYSCOHADA' : 'IFRS for SMEs'} · Live General Ledger & Bank Position`}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab('invoices')}
            className="px-3.5 py-2 rounded-lg bg-[#0F2942] hover:bg-[#173A5E] text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-xs whitespace-nowrap"
          >
            + New {activeClient.vatRegistered ? 'Tax Invoice' : 'Invoice'}
          </button>
          {!isClientMode && (
            <button
              onClick={() => setActiveTab('bank')}
              className="px-3.5 py-2 rounded-lg bg-white hover:bg-slate-50 text-[#0F2942] border border-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              Reconcile Feed ({unreconciledCount})
            </button>
          )}
        </div>
      </div>

      {/* 2026 SARS R2.3M Compulsory VAT Threshold Watcher (for non-VAT ZA clients) */}
      {showVatThresholdAlert && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <div className="text-sm font-bold text-amber-950">
                SARS 2026 VAT Threshold Watcher: {thresholdPct}% of R 2,300,000 Compulsory Limit
              </div>
              <p className="text-xs text-amber-900 mt-0.5">
                Rolling 12-month taxable turnover is{' '}
                <strong className="font-mono-num">
                  {formatCurrency(snapshot.rolling12MonthTurnover, 'ZAR')}
                </strong>
                . Effective 1 April 2026, compulsory registration applies above R2.3M (up from R1M). Prepare client VAT101 onboarding before crossing threshold.
              </p>
            </div>
          </div>
          <div className="w-full md:w-56 shrink-0">
            <div className="flex justify-between text-[11px] font-semibold text-amber-900 mb-1">
              <span>{thresholdPct}%</span>
              <span>R 2,300,000</span>
            </div>
            <div className="h-2.5 rounded-full bg-amber-200 overflow-hidden">
              <div
                className="h-full bg-amber-600 rounded-full transition-all"
                style={{ width: `${thresholdPct}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Top 4 Primary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Available Liquidity */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 xl:p-5 min-w-0">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>{t(lang, 'availableLiquidity')}</span>
            <span className="w-7 h-7 rounded-lg bg-blue-50 text-[#0F2942] flex items-center justify-center shrink-0">
              <Wallet className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2 text-lg xl:text-2xl font-display font-bold text-slate-900 font-mono-num whitespace-nowrap">
            {formatCurrency(snapshot.cashTotal, activeClient.currency)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500">
            Across {activeClient.bankAccounts.length} connected account{activeClient.bankAccounts.length > 1 ? 's' : ''}
          </div>
        </div>

        {/* Net Operating Profit */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 xl:p-5 min-w-0">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>{t(lang, 'netProfit')}</span>
            <span className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <TrendingUp className="w-4 h-4" />
            </span>
          </div>
          <div
            className={`mt-2 text-lg xl:text-2xl font-display font-bold font-mono-num whitespace-nowrap ${
              snapshot.netProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {formatCurrency(snapshot.netProfit, activeClient.currency)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500">
            Margin {snapshot.incomeTotal > 0 ? Math.round((snapshot.netProfit / snapshot.incomeTotal) * 100) : 0}% of revenue
          </div>
        </div>

        {/* Outstanding Invoices / AR */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 xl:p-5 min-w-0">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>{isClientMode ? t(lang, 'outstandingInvoices') : lang === 'fr' ? 'Créances Clients (1200)' : 'Accounts Receivable (1200)'}</span>
            <span className="w-7 h-7 rounded-lg bg-blue-50 text-[#1D4ED8] flex items-center justify-center shrink-0">
              <ArrowUpRight className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2 text-lg xl:text-2xl font-display font-bold text-slate-900 font-mono-num whitespace-nowrap">
            {formatCurrency(snapshot.arControlBalance, activeClient.currency)}
          </div>
          <div className="mt-1.5 text-xs">
            {overdueInvoices.length > 0 ? (
              <span className="text-rose-600 font-semibold">
                {overdueInvoices.length} overdue ({formatCurrency(overdueAmount, activeClient.currency)})
              </span>
            ) : (
              <span className="text-emerald-700 font-medium">All receivables current</span>
            )}
          </div>
        </div>

        {/* Tax Due / Tax Vault (Navy Hero Card) */}
        <div className="bg-[#0F2942] text-white rounded-xl border border-[#173A5E] p-4 xl:p-5 min-w-0">
          <div className="flex items-center justify-between text-xs font-medium text-blue-200/85">
            <span>
              {isClientMode
                ? t(lang, 'taxDue')
                : activeClient.country === 'CD'
                ? 'DGI TVA Estimée (16%)'
                : lang === 'fr'
                ? 'TVA SARS VAT201 Due'
                : 'SARS VAT201 Tax Due'}
            </span>
            <span className="w-7 h-7 rounded-lg bg-white/10 text-blue-200 flex items-center justify-center shrink-0">
              <Calculator className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2 text-lg xl:text-2xl font-display font-bold font-mono-num whitespace-nowrap">
            {activeClient.vatRegistered
              ? formatCurrency(snapshot.vatSummary.netVatPayable, activeClient.currency)
              : formatCurrency(Math.max(0, snapshot.netProfit * 0.27), activeClient.currency)}
          </div>
          <div className="mt-1.5 flex items-center justify-between text-xs text-blue-200/85">
            <span>
              {activeClient.vatRegistered
                ? snapshot.vatSummary.netVatPayable >= 0
                  ? 'Estimated payable'
                  : 'Estimated refund'
                : 'Est. 27% Corp Prov. Tax'}
            </span>
            <button
              onClick={() => setActiveTab('tax')}
              className="text-white hover:text-blue-200 font-semibold inline-flex items-center gap-0.5 whitespace-nowrap"
            >
              Inspect <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        </div>
      </div>

      {/* Quick Income / Expenses / Payables Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <ArrowUpRight className="w-4 h-4" />
            </span>
            <span className="text-xs font-semibold text-slate-600">{t(lang, 'income')} (YTD)</span>
          </div>
          <span className="text-sm font-mono-num font-bold text-slate-900 whitespace-nowrap">
            {formatCurrency(snapshot.incomeTotal, activeClient.currency)}
          </span>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="w-7 h-7 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center">
              <ArrowDownRight className="w-4 h-4" />
            </span>
            <span className="text-xs font-semibold text-slate-600">{t(lang, 'expenses')} (YTD)</span>
          </div>
          <span className="text-sm font-mono-num font-bold text-slate-900 whitespace-nowrap">
            {formatCurrency(totalExpenses, activeClient.currency)}
          </span>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="w-7 h-7 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center">
              <AlertCircle className="w-4 h-4" />
            </span>
            <span className="text-xs font-semibold text-slate-600">
              {isClientMode
                ? lang === 'fr'
                  ? 'Factures Fournisseurs'
                  : 'Bills Due to Suppliers'
                : lang === 'fr'
                ? 'Dettes Fournisseurs (2100)'
                : 'Accounts Payable (2100)'}
            </span>
          </div>
          <span className="text-sm font-mono-num font-bold text-slate-900 whitespace-nowrap">
            {formatCurrency(snapshot.apControlBalance, activeClient.currency)}
          </span>
        </div>
      </div>

      {/* Main Chart + Action Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 6-Month Cash & Profit Chart */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-display font-bold text-slate-900">
                {isClientMode ? 'Money In vs. Money Out (6 Months)' : 'Monthly Revenue & Expense Performance'}
              </h2>
              <p className="text-xs text-slate-500">
                {isClientMode
                  ? 'Live cash flow updated automatically from your bank feeds & invoices'
                  : 'Derived directly from posted double-entry General Ledger journals'}
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs">
              <span className="flex items-center gap-1.5 text-slate-600">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#0F2942]" /> Income
              </span>
              <span className="flex items-center gap-1.5 text-slate-600">
                <span className="w-2.5 h-2.5 rounded-xs bg-slate-300" /> Expenses
              </span>
            </div>
          </div>

          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={snapshot.monthlySeries} barGap={6}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `${Math.round(v / 1000)}k`}
                />
                <Tooltip
                  formatter={(value) => formatCurrency(Number(value ?? 0), activeClient.currency)}
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #E2E8F0',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="income" name="Income" fill="#0F2942" radius={[5, 5, 0, 0]} />
                <Bar dataKey="expenses" name="Expenses" fill="#CBD5E1" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Right Column: Bank Accounts + Action Feed */}
        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-display font-bold text-slate-900">Connected Bank Accounts</h2>
              <Landmark className="w-4 h-4 text-[#0F2942]" />
            </div>
            <div className="space-y-3">
              {activeClient.bankAccounts.map((ba) => (
                <div
                  key={ba.id}
                  className="p-3 rounded-lg bg-[#F8FAFC] border border-slate-200 flex items-center justify-between"
                >
                  <div>
                    <div className="text-xs font-semibold text-slate-900">{ba.bankName}</div>
                    <div className="text-[11px] text-slate-500">
                      {ba.accountNumberMasked} · Synced {ba.lastSynced}
                    </div>
                  </div>
                  <div className="text-sm font-mono-num font-bold text-slate-900 whitespace-nowrap shrink-0 ml-2">
                    {formatCurrency(snapshot.bankBalances[ba.id] ?? 0, ba.currency)}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <h2 className="text-sm font-display font-bold text-slate-900 mb-3">
              {isClientMode ? 'Your To-Do List' : 'Accountant Action Queue'}
            </h2>
            <div className="space-y-2.5">
              {!isClientMode && unreconciledCount > 0 && (
                <button
                  onClick={() => setActiveTab('bank')}
                  className="w-full text-left p-3 rounded-lg bg-amber-50 hover:bg-amber-100/80 border border-amber-200 flex items-center justify-between transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    <Landmark className="w-4 h-4 text-amber-700 shrink-0" />
                    <div>
                      <div className="text-xs font-semibold text-amber-950">
                        {unreconciledCount} Bank Feed Items Ready
                      </div>
                      <div className="text-[11px] text-amber-800">Auto-match &amp; rule suggestions waiting</div>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-amber-700" />
                </button>
              )}

              {openQueries.length > 0 && (
                <button
                  onClick={() => setActiveTab('queries')}
                  className="w-full text-left p-3 rounded-lg bg-rose-50 hover:bg-rose-100/80 border border-rose-200 flex items-center justify-between transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    <MessageSquareMore className="w-4 h-4 text-rose-700 shrink-0" />
                    <div>
                      <div className="text-xs font-semibold text-rose-950">
                        {isClientMode
                          ? `${openQueries.filter((q) => !q.clientReply).length} Question(s) from Your Accountant`
                          : `${openQueries.length} Queried Bank Items`}
                      </div>
                      <div className="text-[11px] text-rose-800">
                        {isClientMode
                          ? 'Quick context needed to finalize your books'
                          : `${openQueries.filter((q) => q.clientReply).length} client reply received`}
                      </div>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-rose-700" />
                </button>
              )}

              {overdueInvoices.length > 0 && (
                <button
                  onClick={() => setActiveTab('invoices')}
                  className="w-full text-left p-3 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 flex items-center justify-between transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    <AlertCircle className="w-4 h-4 text-[#0F2942] shrink-0" />
                    <div>
                      <div className="text-xs font-semibold text-slate-900">
                        {overdueInvoices.length} Overdue Invoice{overdueInvoices.length > 1 ? 's' : ''}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {formatCurrency(overdueAmount, activeClient.currency)} awaiting collection
                      </div>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-500" />
                </button>
              )}

              {unreconciledCount === 0 && openQueries.length === 0 && overdueInvoices.length === 0 && (
                <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center gap-2.5 text-xs text-emerald-900">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                  <span>All bank feeds reconciled and queries cleared!</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
