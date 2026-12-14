import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CalendarClock,
  CheckCircle2,
  Globe2,
  Landmark,
  Plus,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CountryCode } from '../types/accounting';
import { formatCurrency, formatDateZA } from '../utils/formatters';

export const PracticeHQ: React.FC = () => {
  const {
    db,
    allSnapshots,
    setActiveClientId,
    setActiveTab,
    onboardClient,
    markComplianceFiled,
  } = useApp();

  const [showOnboard, setShowOnboard] = useState(false);
  const [countryFilter, setCountryFilter] = useState<'ALL' | CountryCode>('ALL');

  // Onboarding wizard state
  const [form, setForm] = useState({
    name: '',
    tradingName: '',
    registrationNumber: '',
    country: 'ZA' as CountryCode,
    industry: 'Wholesale & Retail',
    vatRegistered: true,
    vatNumber: '',
    bankName: 'FNB Business Cheque',
    openingBalance: '150000',
    contactName: '',
    contactEmail: '',
  });

  const filteredClients = db.clients.filter((c) => countryFilter === 'ALL' || c.country === countryFilter);

  const totalUnreconciled = db.bankTransactions.filter((t) => t.status === 'UNRECONCILED').length;
  const totalOpenQueries = db.bankTransactions.filter((t) => t.status === 'QUERIED').length;
  const pendingCompliance = db.complianceTasks.filter((t) => t.status !== 'FILED');

  const handleOnboardSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    onboardClient({
      name: form.name.trim(),
      tradingName: form.tradingName.trim() || form.name.trim(),
      registrationNumber: form.registrationNumber.trim(),
      country: form.country,
      industry: form.industry.trim(),
      vatRegistered: form.vatRegistered,
      vatNumber: form.vatNumber.trim(),
      bankName: form.bankName.trim(),
      openingBalance: parseFloat(form.openingBalance) || 0,
      contactName: form.contactName.trim(),
      contactEmail: form.contactEmail.trim(),
    });
    setShowOnboard(false);
    setForm({
      name: '',
      tradingName: '',
      registrationNumber: '',
      country: 'ZA',
      industry: 'Wholesale & Retail',
      vatRegistered: true,
      vatNumber: '',
      bankName: 'FNB Business Cheque',
      openingBalance: '150000',
      contactName: '',
      contactEmail: '',
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F2942] bg-blue-50 border border-blue-200 px-2.5 py-0.5 rounded-full mb-2">
            <Sparkles className="w-3.5 h-3.5 text-[#1D4ED8]" />
            Practice Management HQ · Multi-Client Workspace
          </div>
          <h1 className="text-2xl font-display font-bold text-slate-900 tracking-tight">
            {db.firmName}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Manage client ledgers, bank reconciliation queues, and SARS / CIPC / DGI deadlines from one cockpit.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
            {(['ALL', 'ZA', 'CD'] as const).map((code) => (
              <button
                key={code}
                onClick={() => setCountryFilter(code)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                  countryFilter === code
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {code === 'ALL' ? 'All Regions' : code === 'ZA' ? 'South Africa' : 'DR Congo'}
              </button>
            ))}
          </div>
          <button
            onClick={() => setShowOnboard(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0F2942] hover:bg-[#173A5E] text-white text-sm font-semibold shadow-xs transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Onboard Client
          </button>
        </div>
      </div>

      {/* Firm KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Managed Client Entities</span>
            <Building2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-display font-bold text-slate-900 tabular-nums">
            {db.clients.length}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {db.clients.filter((c) => c.country === 'ZA').length} South Africa ·{' '}
            {db.clients.filter((c) => c.country === 'CD').length} DR Congo
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Unreconciled Bank Lines</span>
            <Landmark className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-2 text-2xl font-display font-bold text-amber-700 tabular-nums">
            {totalUnreconciled}
          </div>
          <div className="mt-1 text-xs text-slate-500">Across all connected bank feeds</div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Open Client Queries</span>
            <AlertTriangle className="w-4 h-4 text-rose-600" />
          </div>
          <div className="mt-2 text-2xl font-display font-bold text-rose-700 tabular-nums">
            {totalOpenQueries}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {db.bankTransactions.filter((t) => t.status === 'QUERIED' && t.clientReply).length} replied &amp; ready to clear
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Active Statutory Filings</span>
            <CalendarClock className="w-4 h-4 text-sky-600" />
          </div>
          <div className="mt-2 text-2xl font-display font-bold text-slate-900 tabular-nums">
            {pendingCompliance.length}
          </div>
          <div className="mt-1 text-xs text-slate-500">SARS VAT201, EMP201, CIPC &amp; DGI</div>
        </div>
      </div>

      {/* Main Split Grid: Portfolio Table + Compliance Radar */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Client Portfolio Table */}
        <div className="xl:col-span-2 bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="text-base font-display font-bold text-slate-900">Client Portfolio</h2>
              <p className="text-xs text-slate-500">
                Click any client to enter their live ledger, bank feed, or VAT return.
              </p>
            </div>
            <span className="text-xs text-slate-400 font-medium">
              {filteredClients.length} entities shown
            </span>
          </div>

          <div className="overflow-x-auto">
            {filteredClients.length === 0 ? (
              <div className="p-10 text-center space-y-3">
                <Building2 className="w-10 h-10 text-slate-300 mx-auto" />
                <div className="text-sm font-display font-bold text-slate-900">No Client Entities Yet</div>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  Your local database is clean and ready. Click <strong>Onboard Client</strong> to create your first South African or DRC ledger.
                </p>
                <button
                  onClick={() => setShowOnboard(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F2942] hover:bg-[#173A5E] text-white text-xs font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" /> Onboard First Client
                </button>
              </div>
            ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-3">Entity</th>
                  <th className="py-3 px-2 text-right">Cash</th>
                  <th className="py-3 px-2 text-right">Net Profit</th>
                  <th className="py-3 px-2 text-center">Bank</th>
                  <th className="py-3 px-2">Tax</th>
                  <th className="py-3 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredClients.map((client) => {
                  const snap = allSnapshots[client.id];
                  const unrec = db.bankTransactions.filter(
                    (t) => t.clientId === client.id && t.status === 'UNRECONCILED'
                  ).length;
                  const queried = db.bankTransactions.filter(
                    (t) => t.clientId === client.id && t.status === 'QUERIED'
                  ).length;
                  const nearThreshold =
                    client.country === 'ZA' &&
                    !client.vatRegistered &&
                    snap.rolling12MonthTurnover >= 1_800_000;

                  return (
                    <tr
                      key={client.id}
                      className="hover:bg-blue-50/40 transition-colors cursor-pointer"
                      onClick={() => {
                        setActiveClientId(client.id);
                        setActiveTab('dashboard');
                      }}
                    >
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2.5">
                          <span
                            className={`w-7 h-7 rounded-lg flex items-center justify-center text-[11px] font-bold shrink-0 ${
                              client.country === 'CD'
                                ? 'bg-sky-100 text-sky-800'
                                : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {client.country}
                          </span>
                          <div>
                            <div className="font-semibold text-slate-900">{client.name}</div>
                            <div className="text-xs text-slate-500">
                              {client.framework === 'SYSCOHADA' ? 'SYSCOHADA' : 'IFRS for SMEs'} ·{' '}
                              {client.contactName}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono-num text-xs font-semibold text-slate-900 whitespace-nowrap">
                        {formatCurrency(snap.cashTotal, client.currency)}
                      </td>
                      <td
                        className={`py-3.5 px-3 text-right font-mono-num text-xs font-semibold whitespace-nowrap ${
                          snap.netProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {formatCurrency(snap.netProfit, client.currency)}
                      </td>
                      <td className="py-3.5 px-3 text-center">
                        <div className="inline-flex items-center gap-1.5">
                          {unrec > 0 ? (
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800 tabular-nums">
                              {unrec} to code
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-700">
                              Clear
                            </span>
                          )}
                          {queried > 0 && (
                            <span className="px-1.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-100 text-rose-700 tabular-nums">
                              {queried}Q
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-3">
                        {client.vatRegistered ? (
                          <div className="text-xs">
                            <span className="font-medium text-slate-800">
                              {client.country === 'CD' ? 'TVA 16%' : `VAT Cat ${client.vatCategory}`}
                            </span>
                            <div className="text-[11px] text-slate-500 font-mono-num">
                              Est: {formatCurrency(snap.vatSummary.netVatPayable, client.currency)}
                            </div>
                          </div>
                        ) : nearThreshold ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800 whitespace-nowrap">
                            <ShieldAlert className="w-3 h-3" /> Near R2.3M VAT
                          </span>
                        ) : (
                          <span className="text-xs text-slate-500">Non-VAT SME</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveClientId(client.id);
                            setActiveTab('dashboard');
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-[#0F2942] hover:text-white text-slate-700 text-xs font-semibold transition-colors whitespace-nowrap"
                        >
                          Open
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            )}
          </div>
        </div>

        {/* Statutory Compliance Radar */}
        <div className="bg-white rounded-xl border border-slate-200 flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="text-base font-display font-bold text-slate-900">Statutory Deadline Radar</h2>
              <p className="text-xs text-slate-500">SARS · CIPC · DGI (DRC) filings</p>
            </div>
            <Globe2 className="w-4 h-4 text-slate-400" />
          </div>
          <div className="divide-y divide-slate-100 flex-1 overflow-y-auto max-h-[420px]">
            {db.complianceTasks.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">
                Deadlines appear automatically once you onboard a client.
              </div>
            ) : (
              db.complianceTasks.map((task) => {
              const client = db.clients.find((c) => c.id === task.clientId);
              if (!client) return null;
              const isFiled = task.status === 'FILED';

              return (
                <div key={task.id} className="p-4 hover:bg-slate-50 transition-colors">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          task.authority === 'SARS'
                            ? 'bg-emerald-100 text-emerald-800'
                            : task.authority === 'DGI'
                            ? 'bg-sky-100 text-sky-800'
                            : 'bg-indigo-100 text-indigo-800'
                        }`}
                      >
                        {task.authority} · {task.formCode}
                      </span>
                      <span className="text-xs font-semibold text-slate-900">{client.tradingName}</span>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                        isFiled
                          ? 'bg-emerald-100 text-emerald-700'
                          : task.status === 'READY'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {task.status}
                    </span>
                  </div>
                  <div className="mt-1.5 text-xs text-slate-700 font-medium">{task.title}</div>
                  <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                    <span>Due: {formatDateZA(task.dueDate)}</span>
                    <div className="flex items-center gap-2">
                      {(task.formCode === 'VAT201' || task.formCode === 'TVA-16') && (
                        <button
                          onClick={() => {
                            setActiveClientId(client.id);
                            setActiveTab('tax');
                          }}
                          className="text-emerald-700 font-semibold hover:underline"
                        >
                          Open Return
                        </button>
                      )}
                      {!isFiled ? (
                        <button
                          onClick={() => markComplianceFiled(task.id)}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 hover:bg-emerald-600 hover:text-white font-semibold text-slate-700 transition-colors"
                        >
                          <CheckCircle2 className="w-3 h-3" /> Mark Filed
                        </button>
                      ) : (
                        <span className="text-emerald-700 font-medium">Filed {task.filedAt}</span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
            )}
          </div>
        </div>
      </div>

      {/* Onboard New Client Modal */}
      {showOnboard && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-display font-bold text-slate-900">Onboard New Client Entity</h3>
                <p className="text-xs text-slate-500">
                  Auto-provisions SA (IFRS for SMEs) or DRC (SYSCOHADA) Chart of Accounts &amp; tax rules.
                </p>
              </div>
              <button
                onClick={() => setShowOnboard(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleOnboardSubmit} className="p-6 space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Jurisdiction</label>
                  <select
                    value={form.country}
                    onChange={(e) => {
                      const country = e.target.value as CountryCode;
                      setForm((f) => ({
                        ...f,
                        country,
                        bankName: country === 'CD' ? 'Rawbank USD' : 'FNB Business Cheque',
                      }));
                    }}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-emerald-600"
                  >
                    <option value="ZA">South Africa (ZAR · IFRS SME)</option>
                    <option value="CD">DR Congo (USD · SYSCOHADA)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Industry</label>
                  <input
                    value={form.industry}
                    onChange={(e) => setForm((f) => ({ ...f, industry: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-emerald-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Legal Entity Name *</label>
                  <input
                    required
                    placeholder="e.g. Soweto Craft Bakery (Pty) Ltd"
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-emerald-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">CIPC / RCCM Reg No.</label>
                  <input
                    placeholder={form.country === 'CD' ? 'CD/KNG/RCCM/...' : '2026/192831/07'}
                    value={form.registrationNumber}
                    onChange={(e) => setForm((f) => ({ ...f, registrationNumber: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-emerald-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Primary Bank</label>
                  <input
                    value={form.bankName}
                    onChange={(e) => setForm((f) => ({ ...f, bankName: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-emerald-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Opening Bank Balance ({form.country === 'CD' ? 'USD' : 'ZAR'})
                  </label>
                  <input
                    type="number"
                    value={form.openingBalance}
                    onChange={(e) => setForm((f) => ({ ...f, openingBalance: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-num focus:outline-none focus:border-emerald-600"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div>
                  <div className="text-xs font-semibold text-slate-900">
                    {form.country === 'CD' ? 'TVA Registered (DGI 16%)' : 'SARS VAT Registered Vendor (15%)'}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {form.country === 'ZA'
                      ? 'Uncheck if turnover < R2.3M (2026 compulsory threshold)'
                      : 'Enable monthly DGI TVA calculation'}
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={form.vatRegistered}
                  onChange={(e) => setForm((f) => ({ ...f, vatRegistered: e.target.checked }))}
                  className="w-4 h-4 accent-emerald-600"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Director / Contact</label>
                  <input
                    placeholder="e.g. Sipho Mthembu"
                    value={form.contactName}
                    onChange={(e) => setForm((f) => ({ ...f, contactName: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-emerald-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
                  <input
                    type="email"
                    placeholder="sipho@company.co.za"
                    value={form.contactEmail}
                    onChange={(e) => setForm((f) => ({ ...f, contactEmail: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-emerald-600"
                  />
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowOnboard(false)}
                  className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#0F2942] hover:bg-[#173A5E] text-white"
                >
                  Provision Client &amp; Open Ledger
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
