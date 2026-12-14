import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Plus,
  Printer,
  X,
} from 'lucide-react';
import { useApp, useRequiredClient } from '../context/AppContext';
import { AccountType, TaxCode } from '../types/accounting';
import { exportOrPrintPDF, exportTextFile } from '../utils/exportHelpers';
import { formatCurrency, formatDateZA, round2, TODAY_ISO } from '../utils/formatters';

type ReportTab = 'PL' | 'BS' | 'TB' | 'COA' | 'JOURNALS';

export const Reports: React.FC = () => {
  const { db, postManualJournal, addAccountToCoa, pushToast } = useApp();
  const { activeClient, snapshot } = useRequiredClient();

  const [tab, setTab] = useState<ReportTab>('PL');
  const [showJournalModal, setShowJournalModal] = useState(false);
  const [showAddAccount, setShowAddAccount] = useState(false);

  // Manual Journal State
  const [jDate, setJDate] = useState(TODAY_ISO);
  const [jRef, setJRef] = useState('JNL-2026-01');
  const [jMemo, setJMemo] = useState('Month-end depreciation / accrual adjustment');
  const [jLines, setJLines] = useState<
    Array<{ accountId: string; description: string; debit: string; credit: string }>
  >([
    { accountId: activeClient.accounts[0]?.id || '', description: 'Debit leg', debit: '5000', credit: '0' },
    { accountId: activeClient.accounts[1]?.id || '', description: 'Credit leg', debit: '0', credit: '5000' },
  ]);
  const [jError, setJError] = useState<string | null>(null);

  // New Account State
  const [newAcc, setNewAcc] = useState({
    code: '',
    name: '',
    type: 'EXPENSE' as AccountType,
    subType: 'Operating Expense',
    defaultTaxCode: 'STANDARD_15' as TaxCode,
  });

  const clientJournals = useMemo(
    () =>
      db.journals
        .filter((j) => j.clientId === activeClient.id)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [db.journals, activeClient.id]
  );

  const incomeRows = snapshot.trialBalance.filter((r) => r.account.type === 'INCOME');
  const cogsRows = snapshot.trialBalance.filter(
    (r) =>
      r.account.type === 'EXPENSE' &&
      (r.account.subType.toLowerCase().includes('cost of sales') ||
        r.account.subType.toLowerCase().includes('achats'))
  );
  const opexRows = snapshot.trialBalance.filter(
    (r) =>
      r.account.type === 'EXPENSE' &&
      !r.account.subType.toLowerCase().includes('cost of sales') &&
      !r.account.subType.toLowerCase().includes('achats')
  );

  const assetRows = snapshot.trialBalance.filter((r) => r.account.type === 'ASSET');
  const liabilityRows = snapshot.trialBalance.filter((r) => r.account.type === 'LIABILITY');
  const equityRows = snapshot.trialBalance.filter((r) => r.account.type === 'EQUITY');

  const handleExportTrialBalance = async () => {
    const header = 'Code,Account,Type,TotalDebit,TotalCredit,DebitBalance,CreditBalance\n';
    const body = snapshot.trialBalance
      .map(
        (r) =>
          `"${r.account.code}","${r.account.name}","${r.account.type}",${r.totalDebit},${r.totalCredit},${r.debitBalance},${r.creditBalance}`
      )
      .join('\n');
    const ok = await exportTextFile(
      `${activeClient.tradingName.replace(/\s+/g, '-')}-TrialBalance.csv`,
      header + body
    );
    if (ok) pushToast('Trial Balance Exported', 'Saved CSV working paper.');
  };

  const handlePostJournal = (e: React.FormEvent) => {
    e.preventDefault();
    const res = postManualJournal({
      date: jDate,
      reference: jRef,
      memo: jMemo,
      lines: jLines.map((l) => ({
        accountId: l.accountId,
        description: l.description,
        debit: parseFloat(l.debit) || 0,
        credit: parseFloat(l.credit) || 0,
      })),
    });
    if (!res.ok) {
      setJError(res.error || 'Journal failed validation');
      return;
    }
    setJError(null);
    setShowJournalModal(false);
  };

  const handleAddAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAcc.code.trim() || !newAcc.name.trim()) return;
    addAccountToCoa({
      code: newAcc.code.trim(),
      name: newAcc.name.trim(),
      type: newAcc.type,
      subType: newAcc.subType,
      defaultTaxCode: newAcc.defaultTaxCode,
    });
    setShowAddAccount(false);
    setNewAcc({ code: '', name: '', type: 'EXPENSE', subType: 'Operating Expense', defaultTaxCode: 'STANDARD_15' });
  };

  const jTotalD = round2(jLines.reduce((s, l) => s + (parseFloat(l.debit) || 0), 0));
  const jTotalC = round2(jLines.reduce((s, l) => s + (parseFloat(l.credit) || 0), 0));
  const jBalanced = jTotalD > 0 && Math.abs(jTotalD - jTotalC) < 0.01;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
        <div>
          <h1 className="text-2xl font-display font-bold text-slate-900 tracking-tight">
            Financial Statements &amp; General Ledger
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {activeClient.framework === 'SYSCOHADA' ? 'États Financiers SYSCOHADA' : 'IFRS for SMEs Statements'} ·{' '}
            {snapshot.isBalanced ? (
              <span className="text-emerald-700 font-semibold">Trial Balance In Balance ✓</span>
            ) : (
              <span className="text-rose-600 font-semibold">Trial Balance Variance Detected</span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => {
              setJError(null);
              setShowJournalModal(true);
            }}
            className="px-3.5 py-2 rounded-lg bg-[#0F2942] hover:bg-[#173A5E] text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" /> Post Manual Journal
          </button>
          <button
            onClick={handleExportTrialBalance}
            className="px-3.5 py-2 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" /> Export TB CSV
          </button>
          <button
            onClick={() => exportOrPrintPDF(`${activeClient.tradingName}-Management-Pack.pdf`)}
            className="px-3.5 py-2 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> Save PDF
          </button>
          <button
            onClick={() => window.print()}
            className="px-3 py-2 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5"
          >
            <Printer className="w-3.5 h-3.5" /> Print
          </button>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 no-print">
        {(
          [
            { id: 'PL', label: 'Income Statement (P&L)' },
            { id: 'BS', label: 'Balance Sheet' },
            { id: 'TB', label: 'Trial Balance' },
            { id: 'COA', label: `Chart of Accounts (${activeClient.accounts.length})` },
            { id: 'JOURNALS', label: `GL Journals (${clientJournals.length})` },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors ${
              tab === t.id
                ? 'border-[#0F2942] text-[#0F2942]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Report Content */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden print-area">
        {/* Report Title Banner */}
        <div className="px-6 py-4 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold text-emerald-700 uppercase tracking-wider">
              {activeClient.name}
            </div>
            <div className="text-base font-display font-bold text-slate-900">
              {tab === 'PL' && 'Statement of Profit or Loss (Jul – Dec 2026)'}
              {tab === 'BS' && 'Statement of Financial Position (As at 14 Dec 2026)'}
              {tab === 'TB' && 'General Ledger Trial Balance (As at 14 Dec 2026)'}
              {tab === 'COA' &&
                `Chart of Accounts (${activeClient.framework === 'SYSCOHADA' ? 'SYSCOHADA' : 'SA IFRS for SMEs'})`}
              {tab === 'JOURNALS' && 'Posted General Ledger Journal Register'}
            </div>
          </div>
          {tab === 'COA' && (
            <button
              onClick={() => setShowAddAccount(true)}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1 no-print"
            >
              <Plus className="w-3.5 h-3.5" /> Add GL Account
            </button>
          )}
        </div>

        {/* 1. P&L */}
        {tab === 'PL' && (
          <div className="p-6 space-y-6 text-xs">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">Revenue</div>
              <div className="divide-y divide-slate-100">
                {incomeRows.map((r) => (
                  <div key={r.account.id} className="flex justify-between py-2">
                    <span className="text-slate-700">
                      <span className="font-mono-num text-slate-400 mr-2">{r.account.code}</span>
                      {r.account.name}
                    </span>
                    <span className="font-mono-num font-semibold text-slate-900">
                      {formatCurrency(r.netNormal, activeClient.currency)}
                    </span>
                  </div>
                ))}
                <div className="flex justify-between py-2.5 font-bold text-slate-900 border-t border-slate-300">
                  <span>Total Revenue</span>
                  <span className="font-mono-num">{formatCurrency(snapshot.incomeTotal, activeClient.currency)}</span>
                </div>
              </div>
            </div>

            {cogsRows.length > 0 && (
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                  Less: Cost of Sales
                </div>
                <div className="divide-y divide-slate-100">
                  {cogsRows.map((r) => (
                    <div key={r.account.id} className="flex justify-between py-2">
                      <span className="text-slate-700">
                        <span className="font-mono-num text-slate-400 mr-2">{r.account.code}</span>
                        {r.account.name}
                      </span>
                      <span className="font-mono-num font-semibold text-slate-900">
                        {formatCurrency(r.netNormal, activeClient.currency)}
                      </span>
                    </div>
                  ))}
                  <div className="flex justify-between py-2.5 font-bold text-emerald-900 bg-emerald-50/50 px-2 rounded">
                    <span>Gross Profit</span>
                    <span className="font-mono-num">{formatCurrency(snapshot.grossProfit, activeClient.currency)}</span>
                  </div>
                </div>
              </div>
            )}

            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                Less: Operating Expenses
              </div>
              <div className="divide-y divide-slate-100">
                {opexRows.map((r) => (
                  <div key={r.account.id} className="flex justify-between py-2">
                    <span className="text-slate-700">
                      <span className="font-mono-num text-slate-400 mr-2">{r.account.code}</span>
                      {r.account.name}
                    </span>
                    <span className="font-mono-num font-semibold text-slate-900">
                      {formatCurrency(r.netNormal, activeClient.currency)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-900 text-white flex items-center justify-between">
              <span className="text-sm font-display font-bold">Net Operating Profit</span>
              <span
                className={`text-xl font-mono-num font-bold ${
                  snapshot.netProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {formatCurrency(snapshot.netProfit, activeClient.currency)}
              </span>
            </div>
          </div>
        )}

        {/* 2. BALANCE SHEET */}
        {tab === 'BS' && (
          <div className="p-6 space-y-6 text-xs">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">Assets</div>
                <div className="divide-y divide-slate-100">
                  {assetRows.map((r) => (
                    <div key={r.account.id} className="flex justify-between py-2">
                      <span className="text-slate-700">
                        <span className="font-mono-num text-slate-400 mr-2">{r.account.code}</span>
                        {r.account.name}
                      </span>
                      <span className="font-mono-num font-semibold text-slate-900">
                        {formatCurrency(r.netNormal, activeClient.currency)}
                      </span>
                    </div>
                  ))}
                  <div className="flex justify-between py-3 font-bold text-sm text-slate-900 border-t-2 border-slate-300">
                    <span>Total Assets</span>
                    <span className="font-mono-num">{formatCurrency(snapshot.assetsTotal, activeClient.currency)}</span>
                  </div>
                </div>
              </div>

              <div className="space-y-6">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">Liabilities</div>
                  <div className="divide-y divide-slate-100">
                    {liabilityRows.map((r) => (
                      <div key={r.account.id} className="flex justify-between py-2">
                        <span className="text-slate-700">
                          <span className="font-mono-num text-slate-400 mr-2">{r.account.code}</span>
                          {r.account.name}
                        </span>
                        <span className="font-mono-num font-semibold text-slate-900">
                          {formatCurrency(r.netNormal, activeClient.currency)}
                        </span>
                      </div>
                    ))}
                    <div className="flex justify-between py-2 font-bold text-slate-900 border-t border-slate-200">
                      <span>Total Liabilities</span>
                      <span className="font-mono-num">
                        {formatCurrency(snapshot.liabilitiesTotal, activeClient.currency)}
                      </span>
                    </div>
                  </div>
                </div>

                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">Equity</div>
                  <div className="divide-y divide-slate-100">
                    {equityRows.map((r) => (
                      <div key={r.account.id} className="flex justify-between py-2">
                        <span className="text-slate-700">
                          <span className="font-mono-num text-slate-400 mr-2">{r.account.code}</span>
                          {r.account.name}
                        </span>
                        <span className="font-mono-num font-semibold text-slate-900">
                          {formatCurrency(r.netNormal, activeClient.currency)}
                        </span>
                      </div>
                    ))}
                    <div className="flex justify-between py-2">
                      <span className="text-emerald-800 font-medium">Current Period Earnings</span>
                      <span className="font-mono-num font-semibold text-emerald-800">
                        {formatCurrency(snapshot.netProfit, activeClient.currency)}
                      </span>
                    </div>
                    <div className="flex justify-between py-3 font-bold text-sm text-slate-900 border-t-2 border-slate-300">
                      <span>Total Liabilities &amp; Equity</span>
                      <span className="font-mono-num">
                        {formatCurrency(
                          round2(snapshot.liabilitiesTotal + snapshot.equityTotalWithProfit),
                          activeClient.currency
                        )}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 3. TRIAL BALANCE */}
        {tab === 'TB' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase text-slate-500">
                  <th className="py-3 px-4">Code</th>
                  <th className="py-3 px-3">Account</th>
                  <th className="py-3 px-3">Type</th>
                  <th className="py-3 px-3 text-right">Debit</th>
                  <th className="py-3 px-4 text-right">Credit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {snapshot.trialBalance.map((r) => (
                  <tr key={r.account.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-4 font-mono-num font-semibold text-slate-600">{r.account.code}</td>
                    <td className="py-2.5 px-3 font-medium text-slate-900">{r.account.name}</td>
                    <td className="py-2.5 px-3 text-slate-500">{r.account.type}</td>
                    <td className="py-2.5 px-3 text-right font-mono-num">
                      {r.debitBalance > 0 ? formatCurrency(r.debitBalance, activeClient.currency) : '—'}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono-num">
                      {r.creditBalance > 0 ? formatCurrency(r.creditBalance, activeClient.currency) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-slate-900 text-white font-bold">
                  <td colSpan={3} className="py-3 px-4">
                    Total Trial Balance ({snapshot.isBalanced ? 'Balanced ✓' : 'Out of Balance'})
                  </td>
                  <td className="py-3 px-3 text-right font-mono-num">
                    {formatCurrency(snapshot.totalDebits, activeClient.currency)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono-num">
                    {formatCurrency(snapshot.totalCredits, activeClient.currency)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}

        {/* 4. CHART OF ACCOUNTS */}
        {tab === 'COA' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase text-slate-500">
                  <th className="py-3 px-4">Code</th>
                  <th className="py-3 px-3">Account Name</th>
                  <th className="py-3 px-3">Class / Type</th>
                  <th className="py-3 px-3">Sub-Type</th>
                  <th className="py-3 px-4 text-right">Current Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeClient.accounts.map((acc) => (
                  <tr key={acc.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-4 font-mono-num font-bold text-slate-700">{acc.code}</td>
                    <td className="py-2.5 px-3 font-medium text-slate-900">
                      {acc.name}
                      {acc.isSystem && (
                        <span className="ml-2 px-1.5 py-0.5 rounded bg-slate-100 text-[10px] text-slate-500">
                          System Control
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600">{acc.type}</td>
                    <td className="py-2.5 px-3 text-slate-500">{acc.subType}</td>
                    <td className="py-2.5 px-4 text-right font-mono-num font-semibold">
                      {formatCurrency(snapshot.accountBalances[acc.id] ?? 0, activeClient.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* 5. GENERAL LEDGER JOURNALS */}
        {tab === 'JOURNALS' && (
          <div className="divide-y divide-slate-200 max-h-[600px] overflow-y-auto">
            {clientJournals.map((je) => (
              <div key={je.id} className="p-4 hover:bg-slate-50 text-xs">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <BookOpen className="w-3.5 h-3.5 text-emerald-700" />
                    <span className="font-mono-num font-bold text-slate-900">{je.reference}</span>
                    <span className="text-slate-500">{formatDateZA(je.date)}</span>
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-[10px] font-semibold text-slate-600">
                      {je.source}
                    </span>
                  </div>
                  <span className="text-slate-600 font-medium">{je.memo}</span>
                </div>
                <div className="pl-5 space-y-1">
                  {je.lines.map((l) => {
                    const acc = activeClient.accounts.find((a) => a.id === l.accountId);
                    return (
                      <div key={l.id} className="grid grid-cols-12 text-[11px] text-slate-600">
                        <div className="col-span-6">
                          {acc?.code} · {acc?.name}
                        </div>
                        <div className="col-span-3 text-right font-mono-num">
                          {l.debit > 0 ? `Dr ${formatCurrency(l.debit, activeClient.currency)}` : ''}
                        </div>
                        <div className="col-span-3 text-right font-mono-num">
                          {l.credit > 0 ? `Cr ${formatCurrency(l.credit, activeClient.currency)}` : ''}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Manual Journal Modal */}
      {showJournalModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4 no-print">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-display font-bold text-slate-900">Post Manual General Ledger Journal</h3>
              <button onClick={() => setShowJournalModal(false)} className="p-1 rounded hover:bg-slate-100 text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handlePostJournal} className="p-6 space-y-4 text-xs">
              {jError && (
                <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" /> {jError}
                </div>
              )}
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Date</label>
                  <input
                    type="date"
                    value={jDate}
                    onChange={(e) => setJDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Reference</label>
                  <input
                    value={jRef}
                    onChange={(e) => setJRef(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Narration / Memo</label>
                  <input
                    value={jMemo}
                    onChange={(e) => setJMemo(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                  />
                </div>
              </div>

              <div className="space-y-2">
                {jLines.map((line, i) => (
                  <div key={i} className="grid grid-cols-12 gap-2 items-center">
                    <select
                      value={line.accountId}
                      onChange={(e) =>
                        setJLines((prev) =>
                          prev.map((l, idx) => (idx === i ? { ...l, accountId: e.target.value } : l))
                        )
                      }
                      className="col-span-5 rounded-lg border border-slate-300 px-2 py-2"
                    >
                      {activeClient.accounts.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.code} · {a.name}
                        </option>
                      ))}
                    </select>
                    <input
                      placeholder="Line memo"
                      value={line.description}
                      onChange={(e) =>
                        setJLines((prev) =>
                          prev.map((l, idx) => (idx === i ? { ...l, description: e.target.value } : l))
                        )
                      }
                      className="col-span-3 rounded-lg border border-slate-300 px-2 py-2"
                    />
                    <input
                      type="number"
                      step="0.01"
                      placeholder="Debit"
                      value={line.debit}
                      onChange={(e) =>
                        setJLines((prev) =>
                          prev.map((l, idx) => (idx === i ? { ...l, debit: e.target.value } : l))
                        )
                      }
                      className="col-span-2 rounded-lg border border-slate-300 px-2 py-2 text-right font-mono-num"
                    />
                    <input
                      type="number"
                      step="0.01"
                      placeholder="Credit"
                      value={line.credit}
                      onChange={(e) =>
                        setJLines((prev) =>
                          prev.map((l, idx) => (idx === i ? { ...l, credit: e.target.value } : l))
                        )
                      }
                      className="col-span-2 rounded-lg border border-slate-300 px-2 py-2 text-right font-mono-num"
                    />
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    setJLines((prev) => [
                      ...prev,
                      { accountId: activeClient.accounts[0]?.id || '', description: '', debit: '0', credit: '0' },
                    ])
                  }
                  className="text-emerald-700 font-semibold hover:underline"
                >
                  + Add Journal Line
                </button>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-slate-200 font-mono-num">
                <span>
                  Debits: <strong>{formatCurrency(jTotalD, activeClient.currency)}</strong> · Credits:{' '}
                  <strong>{formatCurrency(jTotalC, activeClient.currency)}</strong>
                </span>
                <span className={jBalanced ? 'text-emerald-700 font-bold' : 'text-rose-600 font-bold'}>
                  {jBalanced ? 'Balanced ✓' : 'Debits must equal Credits'}
                </span>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowJournalModal(false)}
                  className="px-4 py-2 rounded-lg font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!jBalanced}
                  className="px-4 py-2 rounded-lg font-semibold bg-[#0F2942] disabled:opacity-40 text-white inline-flex items-center gap-1"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> Post Journal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add GL Account Modal */}
      {showAddAccount && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4 no-print">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-display font-bold text-slate-900">Add GL Account</h3>
              <button onClick={() => setShowAddAccount(false)} className="p-1 rounded hover:bg-slate-100 text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAddAccount} className="p-5 space-y-3 text-xs">
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Code *</label>
                  <input
                    required
                    placeholder="6950"
                    value={newAcc.code}
                    onChange={(e) => setNewAcc((a) => ({ ...a, code: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 font-mono-num"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">Account Name *</label>
                  <input
                    required
                    placeholder="e.g. Couriers & Freight"
                    value={newAcc.name}
                    onChange={(e) => setNewAcc((a) => ({ ...a, name: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Account Type</label>
                  <select
                    value={newAcc.type}
                    onChange={(e) => setNewAcc((a) => ({ ...a, type: e.target.value as AccountType }))}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                  >
                    <option value="ASSET">Asset</option>
                    <option value="LIABILITY">Liability</option>
                    <option value="EQUITY">Equity</option>
                    <option value="INCOME">Income</option>
                    <option value="EXPENSE">Expense</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Sub-Type</label>
                  <input
                    value={newAcc.subType}
                    onChange={(e) => setNewAcc((a) => ({ ...a, subType: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddAccount(false)}
                  className="px-3.5 py-1.5 rounded-lg font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3.5 py-1.5 rounded-lg font-semibold bg-emerald-600 text-white"
                >
                  Save Account
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
