import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Database,
  LogIn,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CountryCode } from '../types/accounting';

export const AuthPage: React.FC = () => {
  const { db, dbPath, registerAccount, signIn } = useApp();

  const [tab, setTab] = useState<'REGISTER' | 'SIGNIN'>(db.users.length > 0 ? 'SIGNIN' : 'REGISTER');
  const [error, setError] = useState<string | null>(null);

  // Registration state
  const [fullName, setFullName] = useState('');
  const [title, setTitle] = useState('Accountant / Director');
  const [firmName, setFirmName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [country, setCountry] = useState<CountryCode>('ZA');

  // Optional first client setup
  const [addFirstClient, setAddFirstClient] = useState(true);
  const [clientName, setClientName] = useState('');
  const [vatRegistered, setVatRegistered] = useState(true);
  const [bankName, setBankName] = useState('FNB Business Cheque');
  const [openingBalance, setOpeningBalance] = useState('0');

  // Sign-in state
  const [loginEmail, setLoginEmail] = useState(db.users[0]?.email || '');
  const [loginPass, setLoginPass] = useState('');

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = registerAccount({
      fullName,
      title,
      email,
      password,
      firmName,
      defaultCountry: country,
      firstClient:
        addFirstClient && clientName.trim()
          ? {
              name: clientName.trim(),
              tradingName: clientName.trim(),
              registrationNumber: '',
              country,
              industry: 'General Business',
              vatRegistered,
              bankName,
              openingBalance: parseFloat(openingBalance) || 0,
              contactName: fullName.trim(),
              contactEmail: email.trim(),
            }
          : undefined,
    });
    if (!res.ok) setError(res.error || 'Could not register account.');
  };

  const handleSignIn = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = signIn(loginEmail, loginPass);
    if (!res.ok) setError(res.error || 'Sign-in failed.');
  };

  return (
    <div className="min-h-screen bg-[#F4F7FA] flex items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-5xl bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* Left Navy Brand Panel */}
        <div className="lg:col-span-5 bg-[#0F2942] text-white p-8 flex flex-col justify-between">
          <div className="space-y-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#1D4ED8]/30 border border-blue-400/40 flex items-center justify-center text-blue-200 font-display font-bold text-xl">
                M
              </div>
              <div>
                <div className="font-display font-bold text-xl tracking-tight">MPowerBooks</div>
                <div className="text-xs text-blue-200/80">Accounting Practice &amp; SME Platform</div>
              </div>
            </div>

            <div>
              <h1 className="text-2xl font-display font-bold leading-snug">
                Set up your accounting workspace in 30 seconds.
              </h1>
              <p className="text-sm text-blue-100/80 mt-2 leading-relaxed">
                Built for South African &amp; regional accounting practices and growing SMEs. Everything runs locally on your computer with zero cloud setup required.
              </p>
            </div>

            <div className="space-y-3 pt-2 text-xs text-blue-100">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>Real double-entry general ledger, Trial Balance, P&amp;L &amp; Balance Sheet</span>
              </div>
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>SARS VAT201 (15%), R2.3M threshold watcher &amp; DRC SYSCOHADA TVA (16%)</span>
              </div>
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>CSV bank reconciliation, statements, and Client SaaS preview mode</span>
              </div>
            </div>
          </div>

          <div className="mt-8 pt-4 border-t border-white/10 flex items-start gap-2 text-[11px] text-blue-200/80">
            <Database className="w-4 h-4 shrink-0 mt-0.5 text-blue-300" />
            <div>
              <div className="font-semibold text-white">Local Desktop Database Active</div>
              <div className="truncate max-w-[260px] opacity-80">
                {dbPath || 'Saved locally in your computer profile'}
              </div>
            </div>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-center">
          {/* Tabs */}
          <div className="flex items-center gap-2 p-1 rounded-xl bg-slate-100 border border-slate-200 w-fit mb-6">
            <button
              type="button"
              onClick={() => {
                setTab('REGISTER');
                setError(null);
              }}
              className={`px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-all ${
                tab === 'REGISTER' ? 'bg-[#0F2942] text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" /> Create Account
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('SIGNIN');
                setError(null);
              }}
              className={`px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-all ${
                tab === 'SIGNIN' ? 'bg-[#0F2942] text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LogIn className="w-3.5 h-3.5" /> Sign In ({db.users.length})
            </button>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {tab === 'REGISTER' ? (
            <form onSubmit={handleRegister} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Your Full Name *</label>
                  <input
                    required
                    placeholder="e.g. Sarah Khumalo"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-[#0F2942]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Role / Designation</label>
                  <input
                    placeholder="e.g. CA(SA) / Managing Director"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-[#0F2942]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Practice or Firm Name *</label>
                  <input
                    required
                    placeholder="e.g. Khumalo Advisory (Pty) Ltd"
                    value={firmName}
                    onChange={(e) => setFirmName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-[#0F2942]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Default Jurisdiction</label>
                  <select
                    value={country}
                    onChange={(e) => {
                      const next = e.target.value as CountryCode;
                      setCountry(next);
                      setBankName(next === 'CD' ? 'Rawbank USD' : 'FNB Business Cheque');
                    }}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-[#0F2942]"
                  >
                    <option value="ZA">South Africa (ZAR · IFRS SME)</option>
                    <option value="CD">DR Congo (USD · SYSCOHADA)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Email Address *</label>
                  <input
                    required
                    type="email"
                    placeholder="you@yourfirm.co.za"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-[#0F2942]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Local Password / PIN</label>
                  <input
                    type="password"
                    placeholder="Optional for local unlock"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-[#0F2942]"
                  />
                </div>
              </div>

              {/* Optional First Client Setup */}
              <div className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200 space-y-3">
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="flex items-center gap-2 font-semibold text-slate-800">
                    <Building2 className="w-4 h-4 text-[#0F2942]" />
                    Also create my first client / business ledger now
                  </span>
                  <input
                    type="checkbox"
                    checked={addFirstClient}
                    onChange={(e) => setAddFirstClient(e.target.checked)}
                    className="w-4 h-4 accent-[#0F2942]"
                  />
                </label>

                {addFirstClient && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                    <input
                      placeholder="Business / Client Name"
                      value={clientName}
                      onChange={(e) => setClientName(e.target.value)}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-2"
                    />
                    <input
                      placeholder="Primary Bank Name"
                      value={bankName}
                      onChange={(e) => setBankName(e.target.value)}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-2"
                    />
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        placeholder="Opening Bal"
                        value={openingBalance}
                        onChange={(e) => setOpeningBalance(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 font-mono-num"
                      />
                      <label className="inline-flex items-center gap-1 whitespace-nowrap text-[11px] font-medium text-slate-700">
                        <input
                          type="checkbox"
                          checked={vatRegistered}
                          onChange={(e) => setVatRegistered(e.target.checked)}
                          className="accent-[#0F2942]"
                        />
                        VAT
                      </label>
                    </div>
                  </div>
                )}
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-[#0F2942] hover:bg-[#173A5E] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-sm transition-colors"
              >
                <ShieldCheck className="w-4 h-4" />
                Register &amp; Launch MPowerBooks
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          ) : (
            <form onSubmit={handleSignIn} className="space-y-4 text-xs">
              {db.users.length === 0 ? (
                <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 text-[#0F2942]">
                  No local accounts registered yet. Switch to <strong>Create Account</strong> to get started.
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Saved Local Accounts
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {db.users.map((u) => (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => {
                          setLoginEmail(u.email);
                          setLoginPass(u.password);
                        }}
                        className="text-left p-3 rounded-xl border border-slate-200 hover:border-[#0F2942] hover:bg-blue-50/40 transition-colors"
                      >
                        <div className="font-semibold text-slate-900">{u.fullName}</div>
                        <div className="text-[11px] text-slate-500 truncate">{u.firmName} · {u.email}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Email Address</label>
                <input
                  required
                  type="email"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="you@yourfirm.co.za"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-[#0F2942]"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Password / PIN</label>
                <input
                  type="password"
                  value={loginPass}
                  onChange={(e) => setLoginPass(e.target.value)}
                  placeholder="Enter password (leave blank if none set)"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-[#0F2942]"
                />
              </div>

              <button
                type="submit"
                disabled={db.users.length === 0}
                className="w-full py-3 rounded-xl bg-[#0F2942] disabled:opacity-40 hover:bg-[#173A5E] text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
              >
                <LogIn className="w-4 h-4" />
                Sign In to Workspace
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
