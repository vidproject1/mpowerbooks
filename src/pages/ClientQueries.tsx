import React, { useState } from 'react';
import { Check, CheckCircle2, MessageSquareMore, Send, UserCheck } from 'lucide-react';
import { useApp, useRequiredClient } from '../context/AppContext';
import { TaxCode } from '../types/accounting';
import { formatCurrency, formatDateZA, getTaxLabel } from '../utils/formatters';

export const ClientQueries: React.FC = () => {
  const { db, mode, setMode, replyToQueryAsClient, categorizeBankTx } = useApp();
  const { activeClient } = useRequiredClient();
  const [replies, setReplies] = useState<Record<string, string>>({});
  const [codingDrafts, setCodingDrafts] = useState<Record<string, { accountId: string; taxCode: TaxCode }>>({});

  const queriedTxs = db.bankTransactions.filter(
    (t) => t.clientId === activeClient.id && t.status === 'QUERIED'
  );

  const codeableAccounts = activeClient.accounts.filter(
    (a) => !a.isBank && !a.isSystem && (a.type === 'INCOME' || a.type === 'EXPENSE' || a.type === 'ASSET')
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-slate-900 tracking-tight">
            {mode === 'CLIENT' ? 'Questions from Your Accountant' : 'Client Clarification Inbox'}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {mode === 'CLIENT'
              ? 'Answer quick questions on card or EFT transactions — no WhatsApp screenshots needed.'
              : 'Replaces chasing clients on WhatsApp: flag unknown lines, collect context, and post straight to the GL.'}
          </p>
        </div>

        <button
          onClick={() => setMode(mode === 'CLIENT' ? 'PRACTICE' : 'CLIENT')}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold hover:bg-emerald-100"
        >
          <UserCheck className="w-4 h-4" />
          {mode === 'CLIENT' ? 'Switch to Accountant View to Code' : 'Preview as Client'}
        </button>
      </div>

      {queriedTxs.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center">
          <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto mb-2" />
          <div className="text-base font-display font-bold text-slate-900">No Open Queries</div>
          <p className="text-xs text-slate-500 mt-1">
            All flagged transactions for {activeClient.tradingName} have been resolved.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {queriedTxs.map((tx) => {
            const draft = codingDrafts[tx.id] || {
              accountId: codeableAccounts.find((a) => a.code === '6000')?.id || codeableAccounts[0]?.id || '',
              taxCode: activeClient.vatRegistered ? ('OUT_OF_SCOPE' as TaxCode) : ('OUT_OF_SCOPE' as TaxCode),
            };

            return (
              <div key={tx.id} className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium text-slate-500">{formatDateZA(tx.date)}</span>
                      <span className="text-xs font-mono-num px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                        {tx.reference}
                      </span>
                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                          tx.clientReply
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {tx.clientReply ? 'Client Replied' : 'Awaiting Client'}
                      </span>
                    </div>
                    <div className="text-base font-semibold text-slate-900 mt-1">{tx.description}</div>
                  </div>
                  <div className="text-lg font-mono-num font-bold text-slate-900">
                    {formatCurrency(tx.amount, activeClient.currency)}
                  </div>
                </div>

                {/* Accountant Prompt */}
                <div className="flex items-start gap-3 bg-slate-50 rounded-xl p-3.5 border border-slate-200">
                  <MessageSquareMore className="w-4 h-4 text-emerald-700 mt-0.5 shrink-0" />
                  <div className="text-xs">
                    <div className="font-semibold text-slate-900">{db.accountantName} asked:</div>
                    <div className="text-slate-700 mt-0.5">{tx.queryNote}</div>
                  </div>
                </div>

                {/* Client Reply or Input */}
                {tx.clientReply ? (
                  <div className="flex items-start gap-3 bg-emerald-50 rounded-xl p-3.5 border border-emerald-200">
                    <UserCheck className="w-4 h-4 text-emerald-700 mt-0.5 shrink-0" />
                    <div className="text-xs flex-1">
                      <div className="font-semibold text-emerald-950">
                        {activeClient.contactName} replied ({tx.clientReplyAt}):
                      </div>
                      <div className="text-emerald-900 mt-0.5">{tx.clientReply}</div>
                    </div>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <input
                      value={replies[tx.id] || ''}
                      onChange={(e) => setReplies((prev) => ({ ...prev, [tx.id]: e.target.value }))}
                      placeholder={
                        mode === 'CLIENT'
                          ? 'Type your reply (e.g., Packaging boxes for online orders, slip attached)...'
                          : 'Simulate client reply or switch to Client Mode...'
                      }
                      className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs focus:outline-none focus:border-emerald-600"
                    />
                    <button
                      disabled={!replies[tx.id]?.trim()}
                      onClick={() => {
                        replyToQueryAsClient(tx.id, replies[tx.id].trim());
                        setReplies((prev) => ({ ...prev, [tx.id]: '' }));
                      }}
                      className="px-4 py-2 rounded-lg bg-emerald-600 disabled:opacity-40 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <Send className="w-3.5 h-3.5" /> Send Reply
                    </button>
                  </div>
                )}

                {/* Accountant Finalize Action */}
                {mode === 'PRACTICE' && (
                  <div className="pt-2 flex flex-wrap items-center justify-end gap-2 border-t border-slate-100">
                    <span className="text-xs text-slate-500 mr-auto">Resolve &amp; Post to Ledger:</span>
                    <select
                      value={draft.accountId}
                      onChange={(e) =>
                        setCodingDrafts((prev) => ({
                          ...prev,
                          [tx.id]: { ...draft, accountId: e.target.value },
                        }))
                      }
                      className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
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
                        setCodingDrafts((prev) => ({
                          ...prev,
                          [tx.id]: { ...draft, taxCode: e.target.value as TaxCode },
                        }))
                      }
                      className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                    >
                      {(['STANDARD_15', 'ZERO_RATED', 'EXEMPT', 'DENIED_INPUT', 'OUT_OF_SCOPE', 'DRC_TVA_16'] as TaxCode[]).map(
                        (tc) => (
                          <option key={tc} value={tc}>
                            {getTaxLabel(tc)}
                          </option>
                        )
                      )}
                    </select>
                    <button
                      onClick={() => categorizeBankTx(tx.id, draft.accountId, draft.taxCode)}
                      className="px-3.5 py-1.5 rounded-lg bg-[#0F2942] hover:bg-[#173A5E] text-white text-xs font-semibold inline-flex items-center gap-1"
                    >
                      <Check className="w-3.5 h-3.5" /> Approve &amp; Reconcile
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
