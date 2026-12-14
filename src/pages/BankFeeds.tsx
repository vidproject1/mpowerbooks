import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCheck,
  CheckCircle2,
  GitFork,
  HelpCircle,
  Landmark,
  Plus,
  Sparkles,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import { useApp, useRequiredClient } from '../context/AppContext';
import { computeDocumentTotals } from '../engine/ledgerEngine';
import { BankSplitLine, BankTransaction, TaxCode } from '../types/accounting';
import { formatCurrency, formatDateZA, getTaxLabel, round2, TODAY_ISO, uid } from '../utils/formatters';
import { t } from '../utils/i18n';

export const BankFeeds: React.FC = () => {
  const {
    db,
    lang,
    categorizeBankTx,
    splitBankTx,
    matchBankTxToInvoice,
    approveAllSuggestedMatches,
    askClientAboutTx,
    importBankCsvRows,
    setActiveTab,
  } = useApp();
  const { activeClient, snapshot } = useRequiredClient();

  const [selectedBankId, setSelectedBankId] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<'UNRECONCILED' | 'ALL' | 'RECONCILED'>('UNRECONCILED');
  const [fromDate, setFromDate] = useState<string>('');
  const [toDate, setToDate] = useState<string>('');
  const [focusedIdx, setFocusedIdx] = useState<number>(0);

  // Per-row quick-code drafts
  const [rowDrafts, setRowDrafts] = useState<
    Record<string, { accountId: string; taxCode: TaxCode; saveRule: boolean }>
  >({});

  // Modals
  const [splitTx, setSplitTx] = useState<BankTransaction | null>(null);
  const [splitLines, setSplitLines] = useState<BankSplitLine[]>([]);
  const [queryTx, setQueryTx] = useState<BankTransaction | null>(null);
  const [queryText, setQueryText] = useState('');
  const [showCsvModal, setShowCsvModal] = useState(false);

  const clientRules = useMemo(
    () => db.bankRules.filter((r) => r.clientId === activeClient.id),
    [db.bankRules, activeClient.id]
  );

  const openInvoices = useMemo(
    () =>
      db.invoices.filter(
        (i) =>
          i.clientId === activeClient.id &&
          i.kind === 'INVOICE' &&
          (i.status === 'SENT' || i.status === 'OVERDUE' || i.status === 'PARTIAL')
      ),
    [db.invoices, activeClient.id]
  );

  const codeableAccounts = useMemo(
    () =>
      activeClient.accounts.filter(
        (a) => !a.isBank && !a.isSystem && (a.type === 'INCOME' || a.type === 'EXPENSE' || a.type === 'ASSET')
      ),
    [activeClient.accounts]
  );

  const filteredTxs = useMemo(() => {
    return db.bankTransactions
      .filter((t) => t.clientId === activeClient.id)
      .filter((t) => selectedBankId === 'ALL' || t.bankAccountId === selectedBankId)
      .filter((t) => (!fromDate || t.date >= fromDate) && (!toDate || t.date <= toDate))
      .filter((t) => {
        if (statusFilter === 'UNRECONCILED') return t.status === 'UNRECONCILED';
        if (statusFilter === 'RECONCILED') return t.status === 'MATCHED' || t.status === 'CATEGORIZED';
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [db.bankTransactions, activeClient.id, selectedBankId, statusFilter, fromDate, toDate]);

  const getSuggestion = (tx: BankTransaction) => {
    // 1. Check exact / near open invoice match for money-in
    if (tx.amount > 0) {
      const matchInv = openInvoices.find((inv) => {
        const totals = computeDocumentTotals(inv.lines, activeClient.vatRegistered, false);
        const remaining = round2(totals.grandTotal - inv.amountPaid);
        return Math.abs(remaining - tx.amount) < 0.05;
      });
      if (matchInv) {
        return { kind: 'INVOICE_MATCH' as const, invoice: matchInv };
      }
    }

    // 2. Check saved bank rules
    const descUpper = tx.description.toUpperCase();
    const rule = clientRules.find((r) => {
      const dirOk =
        r.direction === 'ANY' ||
        (r.direction === 'IN' && tx.amount > 0) ||
        (r.direction === 'OUT' && tx.amount < 0);
      return dirOk && descUpper.includes(r.matchText.toUpperCase());
    });
    if (rule) {
      return { kind: 'RULE_MATCH' as const, rule };
    }

    // 3. Smart South African / DRC merchant defaults
    if (descUpper.includes('ENGEN') || descUpper.includes('SHELL') || descUpper.includes('TOTALENERGIES')) {
      const fuelAcc = activeClient.accounts.find((a) => a.code === '6200' || a.code === '6250');
      if (fuelAcc) {
        return {
          kind: 'AI_HINT' as const,
          accountId: fuelAcc.id,
          taxCode: fuelAcc.defaultTaxCode,
          reason: activeClient.country === 'ZA' ? 'SA Fuel is 0% Zero-Rated' : 'Transport Fuel',
        };
      }
    }
    if (descUpper.includes('BUILDERS') || descUpper.includes('MAKRO')) {
      const supAcc = activeClient.accounts.find((a) => a.code === '6400' || a.code === '6250');
      if (supAcc) {
        return {
          kind: 'AI_HINT' as const,
          accountId: supAcc.id,
          taxCode: activeClient.vatRegistered ? ('STANDARD_15' as TaxCode) : ('OUT_OF_SCOPE' as TaxCode),
          reason: 'Hardware / Wholesale Supplier (15% VAT)',
        };
      }
    }
    if (descUpper.includes('ADOBE') || descUpper.includes('MICROSOFT') || descUpper.includes('XERO')) {
      const swAcc = activeClient.accounts.find((a) => a.code === '6300');
      if (swAcc) {
        return {
          kind: 'AI_HINT' as const,
          accountId: swAcc.id,
          taxCode: activeClient.vatRegistered ? ('STANDARD_15' as TaxCode) : ('OUT_OF_SCOPE' as TaxCode),
          reason: 'Software Subscription',
        };
      }
    }
    return null;
  };

  // Summary counts across active client's bank feed
  const clientTxsAll = useMemo(
    () =>
      db.bankTransactions
        .filter((tx) => tx.clientId === activeClient.id)
        .filter((tx) => selectedBankId === 'ALL' || tx.bankAccountId === selectedBankId),
    [db.bankTransactions, activeClient.id, selectedBankId]
  );

  const matchedTxs = clientTxsAll.filter((tx) => tx.status === 'MATCHED' || tx.status === 'CATEGORIZED');
  const unmatchedTxs = clientTxsAll.filter((tx) => tx.status === 'UNRECONCILED');

  const batchApprovable = useMemo(() => {
    const items: Array<
      | { txId: string; kind: 'INVOICE'; invoiceId: string }
      | { txId: string; kind: 'RULE'; accountId: string; taxCode: TaxCode; ruleId: string }
    > = [];
    for (const tx of unmatchedTxs) {
      const s = getSuggestion(tx);
      if (s?.kind === 'INVOICE_MATCH') {
        items.push({ txId: tx.id, kind: 'INVOICE', invoiceId: s.invoice.id });
      } else if (s?.kind === 'RULE_MATCH') {
        items.push({
          txId: tx.id,
          kind: 'RULE',
          accountId: s.rule.accountId,
          taxCode: s.rule.taxCode,
          ruleId: s.rule.id,
        });
      }
    }
    return items;
  }, [unmatchedTxs, openInvoices, clientRules]);

  const getDraft = (tx: BankTransaction) => {
    if (rowDrafts[tx.id]) return rowDrafts[tx.id];
    const sugg = getSuggestion(tx);
    if (sugg?.kind === 'RULE_MATCH') {
      return { accountId: sugg.rule.accountId, taxCode: sugg.rule.taxCode, saveRule: false };
    }
    if (sugg?.kind === 'AI_HINT') {
      return { accountId: sugg.accountId, taxCode: sugg.taxCode, saveRule: false };
    }
    const defaultAcc =
      tx.amount > 0
        ? codeableAccounts.find((a) => a.type === 'INCOME') || codeableAccounts[0]
        : codeableAccounts.find((a) => a.code === '6400') || codeableAccounts.find((a) => a.type === 'EXPENSE') || codeableAccounts[0];
    return {
      accountId: defaultAcc?.id || '',
      taxCode: activeClient.vatRegistered ? defaultAcc?.defaultTaxCode || 'STANDARD_15' : ('OUT_OF_SCOPE' as TaxCode),
      saveRule: false,
    };
  };

  // Keyboard shortcuts J / K / Enter for rapid accountant coding
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      if (filteredTxs.length === 0) return;

      if (e.key.toLowerCase() === 'j') {
        e.preventDefault();
        setFocusedIdx((i) => Math.min(filteredTxs.length - 1, i + 1));
      } else if (e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setFocusedIdx((i) => Math.max(0, i - 1));
      } else if (e.key === 'Enter') {
        const tx = filteredTxs[focusedIdx];
        if (!tx || tx.status !== 'UNRECONCILED') return;
        e.preventDefault();
        const sugg = getSuggestion(tx);
        if (sugg?.kind === 'INVOICE_MATCH') {
          matchBankTxToInvoice(tx.id, sugg.invoice.id);
        } else {
          const d = getDraft(tx);
          categorizeBankTx(tx.id, d.accountId, d.taxCode);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const openSplitModal = (tx: BankTransaction) => {
    const abs = Math.abs(tx.amount);
    const halfA = round2(abs * 0.65);
    const halfB = round2(abs - halfA);
    const officeAcc = activeClient.accounts.find((a) => a.code === '6400') || codeableAccounts[0];
    const entAcc = activeClient.accounts.find((a) => a.code === '6500') || codeableAccounts[1] || codeableAccounts[0];

    setSplitTx(tx);
    setSplitLines([
      {
        id: uid('sp'),
        accountId: officeAcc?.id || '',
        taxCode: activeClient.vatRegistered ? 'STANDARD_15' : 'OUT_OF_SCOPE',
        amount: halfA,
        memo: 'Business / Office Supplies',
      },
      {
        id: uid('sp'),
        accountId: entAcc?.id || '',
        taxCode: activeClient.vatRegistered && activeClient.country === 'ZA' ? 'DENIED_INPUT' : 'OUT_OF_SCOPE',
        amount: halfB,
        memo: 'Refreshments / Entertainment (s17(2) Denied VAT)',
      },
    ]);
  };

  const handleSaveSplit = () => {
    if (!splitTx) return;
    splitBankTx(splitTx.id, splitLines);
    setSplitTx(null);
  };

  const handleCsvUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
      const parsed: Array<{ date: string; description: string; reference: string; amount: number }> = [];
      for (let i = 0; i < lines.length; i++) {
        const cols = lines[i].split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
        if (i === 0 && cols[0].toLowerCase().includes('date')) continue;
        const amount = parseFloat(cols[cols.length - 1]);
        if (Number.isNaN(amount)) continue;
        parsed.push({
          date: cols[0] || TODAY_ISO,
          description: cols[1] || 'Bank Statement Line',
          reference: cols[2] || `IMP-${i + 1}`,
          amount,
        });
      }
      if (parsed.length > 0) {
        importBankCsvRows(parsed, activeClient.bankAccounts[0].id);
        setShowCsvModal(false);
      }
    };
    reader.readAsText(file);
  };

  const loadSampleCsv = () => {
    importBankCsvRows(
      [
        {
          date: '2026-12-14',
          description: 'SASOL CENTURY CITY DIESEL FLEET',
          reference: 'FNB-991204',
          amount: -1890.0,
        },
        {
          date: '2026-12-14',
          description: 'EFT CR CHECKERS ARTISAN ADVANCE',
          reference: 'FNB-991209',
          amount: 42500.0,
        },
        {
          date: '2026-12-13',
          description: 'WOOLWORTHS CAFE CLIENT MEETING',
          reference: 'POS-991180',
          amount: -1150.0,
        },
      ],
      activeClient.bankAccounts[0].id
    );
    setShowCsvModal(false);
  };

  const availableTaxCodes: TaxCode[] =
    activeClient.country === 'CD'
      ? ['DRC_TVA_16', 'DRC_EXEMPT', 'OUT_OF_SCOPE']
      : activeClient.vatRegistered
      ? ['STANDARD_15', 'ZERO_RATED', 'EXEMPT', 'DENIED_INPUT', 'OUT_OF_SCOPE']
      : ['OUT_OF_SCOPE'];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-slate-900 tracking-tight">
            {t(lang, 'bankFeeds')}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Match open invoices, apply 1-click bank rules, split slips, or flag unknown spends for your client.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {batchApprovable.length > 0 && (
            <button
              onClick={() => approveAllSuggestedMatches(batchApprovable)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs"
            >
              <CheckCheck className="w-4 h-4" />
              {t(lang, 'approveAllSuggested')} ({batchApprovable.length})
            </button>
          )}
          <button
            onClick={() => setShowCsvModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F2942] hover:bg-[#173A5E] text-white text-xs font-semibold"
          >
            <Upload className="w-3.5 h-3.5" />
            {t(lang, 'importStatement')}
          </button>
          <button
            onClick={() => setActiveTab('queries')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700"
          >
            <HelpCircle className="w-3.5 h-3.5" />
            Queried ({db.bankTransactions.filter((t) => t.clientId === activeClient.id && t.status === 'QUERIED').length})
          </button>
        </div>
      </div>

      {/* Reconciliation Summary Strip (Matched / Unmatched / Suggested Matches) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-slate-500">{t(lang, 'matched')}</div>
            <div className="text-xl font-display font-bold text-emerald-700 mt-0.5 tabular-nums">
              {matchedTxs.length} {matchedTxs.length === 1 ? 'line' : 'lines'}
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800">
            Reconciled
          </span>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-slate-500">{t(lang, 'unmatched')}</div>
            <div className="text-xl font-display font-bold text-slate-900 mt-0.5 tabular-nums">
              {unmatchedTxs.length} {unmatchedTxs.length === 1 ? 'line' : 'lines'}
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800">
            To Review
          </span>
        </div>

        <div className="bg-blue-50/70 rounded-xl border border-blue-200 p-4 flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-[#0F2942]">{t(lang, 'suggestedMatches')}</div>
            <div className="text-xl font-display font-bold text-[#0F2942] mt-0.5 tabular-nums">
              {batchApprovable.length} ready
            </div>
          </div>
          {batchApprovable.length > 0 ? (
            <button
              onClick={() => approveAllSuggestedMatches(batchApprovable)}
              className="px-3 py-1.5 rounded-lg bg-[#0F2942] hover:bg-[#173A5E] text-white text-[11px] font-semibold whitespace-nowrap"
            >
              Approve All
            </button>
          ) : (
            <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-white text-slate-500 border border-slate-200 whitespace-nowrap">
              None pending
            </span>
          )}
        </div>
      </div>

      {/* Bank Account Cards & Filters */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {activeClient.bankAccounts.map((ba) => {
          const isSelected = selectedBankId === ba.id;
          return (
            <button
              key={ba.id}
              onClick={() => setSelectedBankId(isSelected ? 'ALL' : ba.id)}
              className={`text-left p-4 rounded-xl border transition-all ${
                isSelected
                  ? 'bg-emerald-50 border-emerald-500 ring-1 ring-emerald-500'
                  : 'bg-white border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-600">{ba.bankName}</span>
                <Landmark className="w-4 h-4 text-emerald-700" />
              </div>
              <div className="mt-1.5 text-xl font-mono-num font-bold text-slate-900">
                {formatCurrency(snapshot.bankBalances[ba.id] ?? 0, ba.currency)}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                {ba.accountNumberMasked} · {ba.accountType}
              </div>
            </button>
          );
        })}

        {/* Active Bank Rules Summary */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600">Active Auto-Coding Rules</span>
            <Wand2 className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-1 text-xl font-display font-bold text-slate-900">{clientRules.length} Rules</div>
          <div className="mt-1 text-[11px] text-slate-500 truncate">
            {clientRules.map((r) => r.matchText).join(' · ') || 'Tick "Save rule" while coding'}
          </div>
        </div>
      </div>

      {/* Filter Bar (Status + Date Range + Shortcuts) */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white px-4 py-3 rounded-xl border border-slate-200">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1">
            {(['UNRECONCILED', 'RECONCILED', 'ALL'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => {
                  setStatusFilter(tab);
                  setFocusedIdx(0);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  statusFilter === tab
                    ? 'bg-[#0F2942] text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {tab === 'UNRECONCILED' ? 'Unmatched' : tab === 'RECONCILED' ? 'Matched' : 'All Feed Lines'}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 pl-2 border-l border-slate-200 text-xs">
            <span className="text-slate-400 font-medium">Dates:</span>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="rounded-lg border border-slate-200 px-2 py-1 text-xs text-slate-700"
            />
            <span className="text-slate-400">–</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="rounded-lg border border-slate-200 px-2 py-1 text-xs text-slate-700"
            />
            {(fromDate || toDate) && (
              <button
                onClick={() => {
                  setFromDate('');
                  setToDate('');
                }}
                className="text-[11px] font-semibold text-[#1D4ED8] hover:underline ml-1"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        <div className="hidden xl:flex items-center gap-2 text-[11px] text-slate-500">
          <span>Shortcuts:</span>
          <kbd className="px-1.5 py-0.5 bg-slate-100 border border-slate-200 rounded font-semibold">J</kbd>
          <kbd className="px-1.5 py-0.5 bg-slate-100 border border-slate-200 rounded font-semibold">K</kbd>
          <span>Move</span>
          <kbd className="px-1.5 py-0.5 bg-slate-100 border border-slate-200 rounded font-semibold">Enter</kbd>
          <span>Post</span>
        </div>
      </div>

      {/* Reconciliation Queue */}
      <div className="space-y-3">
        {filteredTxs.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-10 text-center">
            <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto mb-2" />
            <div className="text-base font-display font-bold text-slate-900">Bank Queue Clear!</div>
            <p className="text-xs text-slate-500 mt-1">
              Every statement line in this view has been matched or posted to the General Ledger.
            </p>
          </div>
        ) : (
          filteredTxs.map((tx, idx) => {
            const isUnrec = tx.status === 'UNRECONCILED';
            const sugg = isUnrec ? getSuggestion(tx) : null;
            const draft = getDraft(tx);
            const isFocused = idx === focusedIdx;

            return (
              <div
                key={tx.id}
                onClick={() => setFocusedIdx(idx)}
                className={`bg-white rounded-xl border p-4 transition-all ${
                  isFocused && isUnrec
                    ? 'border-emerald-500 ring-1 ring-emerald-500/30 shadow-xs'
                    : 'border-slate-200'
                }`}
              >
                <div className="flex flex-col gap-3">
                  {/* Top Row: Bank Statement Line + Badges + Amount */}
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-medium text-slate-500 whitespace-nowrap">
                          {formatDateZA(tx.date)}
                        </span>
                        <span className="text-xs font-mono-num px-2 py-0.5 rounded bg-slate-100 text-slate-600 whitespace-nowrap">
                          {tx.reference}
                        </span>
                        {sugg?.kind === 'INVOICE_MATCH' && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 whitespace-nowrap">
                            <Sparkles className="w-3 h-3" /> Exact Invoice Match Found
                          </span>
                        )}
                        {sugg?.kind === 'RULE_MATCH' && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 whitespace-nowrap">
                            <Wand2 className="w-3 h-3" /> Rule: {sugg.rule.name}
                          </span>
                        )}
                        {sugg?.kind === 'AI_HINT' && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 whitespace-nowrap">
                            <Sparkles className="w-3 h-3" /> {sugg.reason}
                          </span>
                        )}
                        {!isUnrec && (
                          <span
                            className={`text-[11px] font-semibold px-2 py-0.5 rounded-full whitespace-nowrap ${
                              tx.status === 'QUERIED'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {tx.status}
                          </span>
                        )}
                      </div>
                      <div className="mt-1.5 text-sm font-semibold text-slate-900 truncate">
                        {tx.description}
                      </div>
                    </div>

                    <div
                      className={`text-base font-mono-num font-bold shrink-0 whitespace-nowrap ${
                        tx.amount >= 0 ? 'text-emerald-700' : 'text-slate-900'
                      }`}
                    >
                      {tx.amount >= 0 ? '+' : ''}
                      {formatCurrency(tx.amount, activeClient.currency)}
                    </div>
                  </div>

                  {/* Bottom Row: Coding / Matching Controls */}
                  {isUnrec ? (
                    sugg?.kind === 'INVOICE_MATCH' ? (
                      <div className="flex items-center justify-between gap-2 bg-emerald-50 border border-emerald-200 rounded-xl px-3.5 py-2.5">
                        <div className="text-xs">
                          <span className="font-bold text-emerald-950">{sugg.invoice.number}</span>
                          <span className="text-emerald-800 ml-2">{sugg.invoice.customerName}</span>
                        </div>
                        <button
                          onClick={() => matchBankTxToInvoice(tx.id, sugg.invoice.id)}
                          className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <Check className="w-3.5 h-3.5" /> Match &amp; Reconcile
                        </button>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-slate-100">
                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            value={draft.accountId}
                            onChange={(e) => {
                              const acc = activeClient.accounts.find((a) => a.id === e.target.value);
                              setRowDrafts((prev) => ({
                                ...prev,
                                [tx.id]: {
                                  ...draft,
                                  accountId: e.target.value,
                                  taxCode: activeClient.vatRegistered
                                    ? acc?.defaultTaxCode || draft.taxCode
                                    : 'OUT_OF_SCOPE',
                                },
                              }));
                            }}
                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 max-w-[240px] focus:outline-none focus:border-emerald-600"
                          >
                            {codeableAccounts.map((a) => (
                              <option key={a.id} value={a.id}>
                                {a.code} · {a.name}
                              </option>
                            ))}
                          </select>

                          <select
                            value={draft.taxCode}
                            onChange={(e) =>
                              setRowDrafts((prev) => ({
                                ...prev,
                                [tx.id]: { ...draft, taxCode: e.target.value as TaxCode },
                              }))
                            }
                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:outline-none focus:border-emerald-600"
                          >
                            {availableTaxCodes.map((tc) => (
                              <option key={tc} value={tc}>
                                {getTaxLabel(tc)}
                              </option>
                            ))}
                          </select>

                          <label className="inline-flex items-center gap-1 text-[11px] text-slate-600 px-1.5 cursor-pointer select-none whitespace-nowrap">
                            <input
                              type="checkbox"
                              checked={draft.saveRule}
                              onChange={(e) =>
                                setRowDrafts((prev) => ({
                                  ...prev,
                                  [tx.id]: { ...draft, saveRule: e.target.checked },
                                }))
                              }
                              className="accent-emerald-600"
                            />
                            Save Rule
                          </label>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => openSplitModal(tx)}
                            title="Split across multiple GL accounts / VAT rates"
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-slate-700 inline-flex items-center gap-1 whitespace-nowrap"
                          >
                            <GitFork className="w-3.5 h-3.5" /> Split
                          </button>

                          <button
                            onClick={() => {
                              setQueryTx(tx);
                              setQueryText(`Hi ${activeClient.contactName} — could you confirm what this spend was for?`);
                            }}
                            title="Flag for client clarification"
                            className="px-2.5 py-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-xs font-semibold text-rose-700 inline-flex items-center gap-1 whitespace-nowrap"
                          >
                            <HelpCircle className="w-3.5 h-3.5" /> Ask Client
                          </button>

                          <button
                            onClick={() => {
                              const keyword = tx.description.split(' ').slice(0, 2).join(' ');
                              categorizeBankTx(
                                tx.id,
                                draft.accountId,
                                draft.taxCode,
                                draft.saveRule ? { name: `Auto: ${keyword}`, matchText: keyword } : undefined
                              );
                            }}
                            className="px-3.5 py-1.5 rounded-lg bg-[#0F2942] hover:bg-[#173A5E] text-white text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                          >
                            <Check className="w-3.5 h-3.5" /> Post
                          </button>
                        </div>
                      </div>
                    )
                  ) : (
                    <div className="text-xs text-slate-500 pt-2 border-t border-slate-100">
                      {tx.matchedInvoiceId ? (
                        <span>Matched to Invoice</span>
                      ) : tx.splits ? (
                        <span>Split across {tx.splits.length} GL lines</span>
                      ) : tx.accountId ? (
                        <span>
                          Coded to {activeClient.accounts.find((a) => a.id === tx.accountId)?.code} ·{' '}
                          {tx.taxCode ? getTaxLabel(tx.taxCode) : ''}
                        </span>
                      ) : (
                        <span>Awaiting client reply</span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Split Transaction Modal */}
      {splitTx && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-display font-bold text-slate-900">Split Bank Transaction</h3>
                <p className="text-xs text-slate-500">
                  {splitTx.description} · Total:{' '}
                  <strong className="font-mono-num">
                    {formatCurrency(Math.abs(splitTx.amount), activeClient.currency)}
                  </strong>
                </p>
              </div>
              <button onClick={() => setSplitTx(null)} className="p-1.5 rounded hover:bg-slate-100 text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-3">
              {splitLines.map((line, i) => (
                <div key={line.id} className="grid grid-cols-12 gap-2 items-center">
                  <select
                    value={line.accountId}
                    onChange={(e) =>
                      setSplitLines((prev) =>
                        prev.map((l, idx) => (idx === i ? { ...l, accountId: e.target.value } : l))
                      )
                    }
                    className="col-span-4 rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                  >
                    {codeableAccounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.code} · {a.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={line.taxCode}
                    onChange={(e) =>
                      setSplitLines((prev) =>
                        prev.map((l, idx) => (idx === i ? { ...l, taxCode: e.target.value as TaxCode } : l))
                      )
                    }
                    className="col-span-3 rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                  >
                    {availableTaxCodes.map((tc) => (
                      <option key={tc} value={tc}>
                        {getTaxLabel(tc)}
                      </option>
                    ))}
                  </select>
                  <input
                    value={line.memo}
                    placeholder="Line note"
                    onChange={(e) =>
                      setSplitLines((prev) =>
                        prev.map((l, idx) => (idx === i ? { ...l, memo: e.target.value } : l))
                      )
                    }
                    className="col-span-3 rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                  />
                  <input
                    type="number"
                    step="0.01"
                    value={line.amount}
                    onChange={(e) =>
                      setSplitLines((prev) =>
                        prev.map((l, idx) => (idx === i ? { ...l, amount: parseFloat(e.target.value) || 0 } : l))
                      )
                    }
                    className="col-span-2 rounded-lg border border-slate-300 px-2 py-1.5 text-xs font-mono-num text-right"
                  />
                </div>
              ))}

              <div className="flex items-center justify-between pt-2">
                <button
                  onClick={() =>
                    setSplitLines((prev) => [
                      ...prev,
                      {
                        id: uid('sp'),
                        accountId: codeableAccounts[0]?.id || '',
                        taxCode: activeClient.vatRegistered ? 'STANDARD_15' : 'OUT_OF_SCOPE',
                        amount: 0,
                        memo: '',
                      },
                    ])
                  }
                  className="text-xs font-semibold text-emerald-700 hover:underline inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Split Line
                </button>

                {(() => {
                  const sum = round2(splitLines.reduce((s, l) => s + l.amount, 0));
                  const target = Math.abs(splitTx.amount);
                  const diff = round2(target - sum);
                  return (
                    <div className="text-xs font-mono-num">
                      Remaining:{' '}
                      <strong className={Math.abs(diff) < 0.01 ? 'text-emerald-700' : 'text-rose-600'}>
                        {formatCurrency(diff, activeClient.currency)}
                      </strong>
                    </div>
                  );
                })()}
              </div>
            </div>

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button
                onClick={() => setSplitTx(null)}
                className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-200"
              >
                Cancel
              </button>
              <button
                disabled={
                  Math.abs(
                    Math.abs(splitTx.amount) - round2(splitLines.reduce((s, l) => s + l.amount, 0))
                  ) > 0.01
                }
                onClick={handleSaveSplit}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#0B2B26] disabled:opacity-40 text-white"
              >
                Post Split to General Ledger
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Ask Client Query Modal */}
      {queryTx && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-display font-bold text-slate-900">Ask Client About Transaction</h3>
              <button onClick={() => setQueryTx(null)} className="p-1 rounded hover:bg-slate-100 text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                <div className="font-semibold text-slate-900">{queryTx.description}</div>
                <div className="text-slate-500 mt-0.5 font-mono-num">
                  {formatDateZA(queryTx.date)} · {formatCurrency(queryTx.amount, activeClient.currency)}
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Question for {activeClient.contactName}</label>
                <textarea
                  rows={3}
                  value={queryText}
                  onChange={(e) => setQueryText(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 p-2.5 text-xs focus:outline-none focus:border-emerald-600"
                />
              </div>
            </div>
            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button
                onClick={() => setQueryTx(null)}
                className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-200"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  askClientAboutTx(queryTx.id, queryText);
                  setQueryTx(null);
                }}
                className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white"
              >
                Send to Client Inbox
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CSV Import Modal */}
      {showCsvModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-display font-bold text-slate-900">Import Bank Statement CSV</h3>
              <button onClick={() => setShowCsvModal(false)} className="p-1 rounded hover:bg-slate-100 text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-xs text-slate-600">
              <p>
                Upload a bank CSV export (FNB, Standard Bank, Nedbank, Absa, Rawbank) formatted as{' '}
                <code className="bg-slate-100 px-1 py-0.5 rounded">date,description,reference,amount</code>.
              </p>
              <label className="block border-2 border-dashed border-slate-300 hover:border-emerald-500 rounded-xl p-6 text-center cursor-pointer transition-colors">
                <Upload className="w-6 h-6 text-slate-400 mx-auto mb-2" />
                <span className="font-semibold text-slate-800 block">Choose CSV file from computer</span>
                <input type="file" accept=".csv" onChange={handleCsvUpload} className="hidden" />
              </label>

              <div className="relative flex py-1 items-center">
                <div className="grow border-t border-slate-200" />
                <span className="shrink mx-3 text-[11px] text-slate-400 uppercase">Or test immediately</span>
                <div className="grow border-t border-slate-200" />
              </div>

              <button
                onClick={loadSampleCsv}
                className="w-full py-2.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 font-semibold"
              >
                Load 3 Sample FNB Statement Lines
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
