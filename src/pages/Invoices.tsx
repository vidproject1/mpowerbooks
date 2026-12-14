import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  FileText,
  MessageCircle,
  Plus,
  Printer,
  Users,
  X,
} from 'lucide-react';
import { PartyStatementModal } from '../components/PartyStatementModal';
import { useApp, useRequiredClient } from '../context/AppContext';
import { computeDocumentTotals } from '../engine/ledgerEngine';
import { DocumentKind, Invoice, LineItem, TaxCode } from '../types/accounting';
import { exportOrPrintPDF } from '../utils/exportHelpers';
import { daysBetween, formatCurrency, formatDateZA, getTaxLabel, round2, TODAY_ISO, uid } from '../utils/formatters';

export const Invoices: React.FC = () => {
  const { db, createInvoice, convertQuoteToInvoice, recordInvoicePayment, pushToast } = useApp();
  const { activeClient } = useRequiredClient();

  const [docFilter, setDocFilter] = useState<'INVOICE' | 'QUOTE'>('INVOICE');
  const [showCreate, setShowCreate] = useState(false);
  const [previewInv, setPreviewInv] = useState<Invoice | null>(null);
  const [payInv, setPayInv] = useState<Invoice | null>(null);
  const [whatsappInv, setWhatsappInv] = useState<Invoice | null>(null);
  const [statementCustomer, setStatementCustomer] = useState<string | null>(null);

  // Payment modal state
  const [payAmount, setPayAmount] = useState('');
  const [payBankId, setPayBankId] = useState(activeClient.bankAccounts[0]?.id || '');

  // Create invoice state
  const [kind, setKind] = useState<DocumentKind>('INVOICE');
  const [customerId, setCustomerId] = useState(activeClient.customers[0]?.id || 'CUSTOM');
  const [customName, setCustomName] = useState('');
  const [customVat, setCustomVat] = useState('');
  const [customAddr, setCustomAddr] = useState('');
  const [issueDate, setIssueDate] = useState(TODAY_ISO);
  const [dueDate, setDueDate] = useState('2026-12-28');
  const [notes, setNotes] = useState('');

  const incomeAccounts = activeClient.accounts.filter((a) => a.type === 'INCOME');
  const defaultTax: TaxCode =
    activeClient.country === 'CD'
      ? 'DRC_TVA_16'
      : activeClient.vatRegistered
      ? 'STANDARD_15'
      : 'OUT_OF_SCOPE';

  const [lines, setLines] = useState<LineItem[]>([
    {
      id: uid('li'),
      description: 'Consulting / Product Supply',
      quantity: 1,
      unitPrice: 12500,
      accountId: incomeAccounts[0]?.id || '4000',
      taxCode: defaultTax,
    },
  ]);

  const docs = useMemo(
    () =>
      db.invoices
        .filter((i) => i.clientId === activeClient.id && i.kind === docFilter)
        .sort((a, b) => b.issueDate.localeCompare(a.issueDate)),
    [db.invoices, activeClient.id, docFilter]
  );

  // AR Aging buckets
  const aging = useMemo(() => {
    const buckets = { current: 0, d30: 0, d60: 0, d90: 0 };
    db.invoices
      .filter((i) => i.clientId === activeClient.id && i.kind === 'INVOICE' && i.status !== 'PAID')
      .forEach((inv) => {
        const totals = computeDocumentTotals(inv.lines, activeClient.vatRegistered, false);
        const bal = Math.max(0, round2(totals.grandTotal - inv.amountPaid));
        const daysPast = daysBetween(inv.dueDate, TODAY_ISO);
        if (daysPast <= 0) buckets.current = round2(buckets.current + bal);
        else if (daysPast <= 30) buckets.d30 = round2(buckets.d30 + bal);
        else if (daysPast <= 60) buckets.d60 = round2(buckets.d60 + bal);
        else buckets.d90 = round2(buckets.d90 + bal);
      });
    return buckets;
  }, [db.invoices, activeClient.id, activeClient.vatRegistered]);

  const draftTotals = computeDocumentTotals(lines, activeClient.vatRegistered, false);
  const selectedCust = activeClient.customers.find((c) => c.id === customerId);
  const effectiveCustVat = customerId === 'CUSTOM' ? customVat : selectedCust?.vatNumber || '';
  const effectiveCustAddr = customerId === 'CUSTOM' ? customAddr : selectedCust?.address || '';
  const missingSarsFullDetails =
    activeClient.country === 'ZA' &&
    activeClient.vatRegistered &&
    kind === 'INVOICE' &&
    draftTotals.grandTotal > 5000 &&
    (!effectiveCustVat.trim() || !effectiveCustAddr.trim());

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const custName = customerId === 'CUSTOM' ? customName.trim() || 'Walk-in Customer' : selectedCust?.name || 'Client';
    const prefix = kind === 'QUOTE' ? 'QUO' : 'INV';
    const number = `${prefix}-2026-${Math.floor(1050 + Math.random() * 890)}`;

    createInvoice({
      kind,
      number,
      customerId: selectedCust?.id || 'CUSTOM',
      customerName: custName,
      customerEmail: selectedCust?.email || 'accounts@client.co.za',
      customerVatNumber: effectiveCustVat || undefined,
      customerAddress: effectiveCustAddr || 'South Africa',
      issueDate,
      dueDate,
      status: 'SENT',
      amountPaid: 0,
      lines,
      notes,
    });
    setShowCreate(false);
  };

  const availableTaxCodes: TaxCode[] =
    activeClient.country === 'CD'
      ? ['DRC_TVA_16', 'DRC_EXEMPT']
      : activeClient.vatRegistered
      ? ['STANDARD_15', 'ZERO_RATED', 'EXEMPT']
      : ['OUT_OF_SCOPE'];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
        <div>
          <h1 className="text-2xl font-display font-bold text-slate-900 tracking-tight">
            {activeClient.vatRegistered ? 'Tax Invoices, Quotes & Receivables' : 'Invoices, Quotes & Receivables'}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {activeClient.country === 'ZA'
              ? 'SARS s20 compliant Tax Invoices with automatic AR & VAT201 Output posting.'
              : 'Factures Normalisées (TVA 16% DGI) & SYSCOHADA Client Ledger.'}
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setStatementCustomer('')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-[#0F2942] text-xs font-semibold"
          >
            <Users className="w-3.5 h-3.5" />
            Customer Statements
          </button>
          <button
            onClick={() => {
              setKind(docFilter);
              setShowCreate(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0F2942] hover:bg-[#173A5E] text-white text-xs font-semibold shadow-xs"
          >
            <Plus className="w-4 h-4" />
            New {docFilter === 'QUOTE' ? 'Quote' : activeClient.vatRegistered ? 'Tax Invoice' : 'Invoice'}
          </button>
        </div>
      </div>

      {/* AR Aging Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 no-print">
        {[
          { label: 'Current (Not Due)', val: aging.current, tone: 'text-slate-900' },
          { label: '1–30 Days Overdue', val: aging.d30, tone: aging.d30 > 0 ? 'text-amber-700' : 'text-slate-900' },
          { label: '31–60 Days Overdue', val: aging.d60, tone: aging.d60 > 0 ? 'text-rose-700' : 'text-slate-900' },
          { label: '90+ Days Overdue', val: aging.d90, tone: aging.d90 > 0 ? 'text-rose-700' : 'text-slate-900' },
        ].map((b) => (
          <div key={b.label} className="bg-white rounded-xl border border-slate-200 p-4">
            <div className="text-xs font-medium text-slate-500">{b.label}</div>
            <div className={`mt-1.5 text-lg font-mono-num font-bold ${b.tone}`}>
              {formatCurrency(b.val, activeClient.currency)}
            </div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 no-print">
        {(['INVOICE', 'QUOTE'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setDocFilter(t)}
            className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors ${
              docFilter === t
                ? 'border-[#0F2942] text-[#0F2942]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            {t === 'INVOICE' ? 'Tax Invoices' : 'Quotes & Estimates'} (
            {db.invoices.filter((i) => i.clientId === activeClient.id && i.kind === t).length})
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden no-print">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Number</th>
                <th className="py-3 px-3">Customer</th>
                <th className="py-3 px-3">Issued / Due</th>
                <th className="py-3 px-3 text-right">Total Incl.</th>
                <th className="py-3 px-3 text-right">Balance Due</th>
                <th className="py-3 px-3 text-center">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {docs.map((inv) => {
                const totals = computeDocumentTotals(inv.lines, activeClient.vatRegistered, false);
                const balance = Math.max(0, round2(totals.grandTotal - inv.amountPaid));
                return (
                  <tr key={inv.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3.5 px-4 font-mono-num text-xs font-semibold text-slate-900">
                      {inv.number}
                    </td>
                    <td className="py-3.5 px-3">
                      <div className="font-medium text-slate-900 text-xs">{inv.customerName}</div>
                      {inv.customerVatNumber && (
                        <div className="text-[11px] text-slate-500">VAT: {inv.customerVatNumber}</div>
                      )}
                    </td>
                    <td className="py-3.5 px-3 text-xs text-slate-600">
                      <div>{formatDateZA(inv.issueDate)}</div>
                      <div className="text-[11px] text-slate-400">Due {formatDateZA(inv.dueDate)}</div>
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono-num text-xs font-semibold text-slate-900">
                      {formatCurrency(totals.grandTotal, activeClient.currency)}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono-num text-xs font-semibold text-slate-900">
                      {inv.kind === 'QUOTE' ? '—' : formatCurrency(balance, activeClient.currency)}
                    </td>
                    <td className="py-3.5 px-3 text-center">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                          inv.status === 'PAID'
                            ? 'bg-emerald-100 text-emerald-800'
                            : inv.status === 'OVERDUE'
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-sky-100 text-sky-800'
                        }`}
                      >
                        {inv.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => setPreviewInv(inv)}
                          title="Preview / Print PDF"
                          className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        {inv.kind === 'QUOTE' ? (
                          <button
                            onClick={() => convertQuoteToInvoice(inv.id)}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold inline-flex items-center gap-1"
                          >
                            <ArrowRightLeft className="w-3 h-3" /> Convert to Invoice
                          </button>
                        ) : (
                          inv.status !== 'PAID' && (
                            <>
                              <button
                                onClick={() => setWhatsappInv(inv)}
                                title="Send WhatsApp Reminder"
                                className="p-1.5 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => {
                                  setPayInv(inv);
                                  setPayAmount(String(balance));
                                  setPayBankId(activeClient.bankAccounts[0]?.id || '');
                                }}
                                className="px-2.5 py-1 rounded-lg bg-[#0F2942] hover:bg-[#173A5E] text-white text-[11px] font-semibold"
                              >
                                Record Payment
                              </button>
                            </>
                          )
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Invoice / Quote Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4 no-print">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between sticky top-0 bg-white">
              <h3 className="text-base font-display font-bold text-slate-900">
                Create {kind === 'QUOTE' ? 'Quote' : activeClient.vatRegistered ? 'SARS Tax Invoice' : 'Invoice'}
              </h3>
              <button onClick={() => setShowCreate(false)} className="p-1 rounded hover:bg-slate-100 text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Customer</label>
                  <select
                    value={customerId}
                    onChange={(e) => setCustomerId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                  >
                    {activeClient.customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                    <option value="CUSTOM">+ New / Ad-hoc Customer</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Issue Date</label>
                  <input
                    type="date"
                    value={issueDate}
                    onChange={(e) => setIssueDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Due Date</label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                  />
                </div>
              </div>

              {customerId === 'CUSTOM' && (
                <div className="grid grid-cols-3 gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <input
                    required
                    placeholder="Customer Legal Name *"
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    className="rounded-lg border border-slate-300 px-2.5 py-2"
                  />
                  <input
                    placeholder="Customer VAT Number (if > R5,000)"
                    value={customVat}
                    onChange={(e) => setCustomVat(e.target.value)}
                    className="rounded-lg border border-slate-300 px-2.5 py-2"
                  />
                  <input
                    placeholder="Physical Address"
                    value={customAddr}
                    onChange={(e) => setCustomAddr(e.target.value)}
                    className="rounded-lg border border-slate-300 px-2.5 py-2"
                  />
                </div>
              )}

              {/* SARS Full Tax Invoice (>R5,000) Guardrail */}
              {missingSarsFullDetails && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 flex items-center gap-2.5 text-amber-950">
                  <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                  <span>
                    <strong>SARS Full Tax Invoice Rule (&gt; R5,000):</strong> Invoices over R5,000 require the recipient&apos;s VAT number and physical address under s20(4) of the VAT Act so your customer can claim Input VAT.
                  </span>
                </div>
              )}

              {/* Line Items */}
              <div className="space-y-2">
                <div className="grid grid-cols-12 gap-2 text-[11px] font-semibold text-slate-500 px-1">
                  <div className="col-span-4">Description</div>
                  <div className="col-span-3">Revenue Account</div>
                  <div className="col-span-2">VAT Code</div>
                  <div className="col-span-1 text-right">Qty</div>
                  <div className="col-span-2 text-right">Unit Price (Excl)</div>
                </div>
                {lines.map((line, idx) => (
                  <div key={line.id} className="grid grid-cols-12 gap-2 items-center">
                    <input
                      required
                      value={line.description}
                      onChange={(e) =>
                        setLines((prev) =>
                          prev.map((l, i) => (i === idx ? { ...l, description: e.target.value } : l))
                        )
                      }
                      className="col-span-4 rounded-lg border border-slate-300 px-2.5 py-2"
                    />
                    <select
                      value={line.accountId}
                      onChange={(e) =>
                        setLines((prev) =>
                          prev.map((l, i) => (i === idx ? { ...l, accountId: e.target.value } : l))
                        )
                      }
                      className="col-span-3 rounded-lg border border-slate-300 px-2 py-2"
                    >
                      {incomeAccounts.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.code} · {a.name}
                        </option>
                      ))}
                    </select>
                    <select
                      value={line.taxCode}
                      onChange={(e) =>
                        setLines((prev) =>
                          prev.map((l, i) => (i === idx ? { ...l, taxCode: e.target.value as TaxCode } : l))
                        )
                      }
                      className="col-span-2 rounded-lg border border-slate-300 px-2 py-2"
                    >
                      {availableTaxCodes.map((tc) => (
                        <option key={tc} value={tc}>
                          {getTaxLabel(tc)}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={1}
                      value={line.quantity}
                      onChange={(e) =>
                        setLines((prev) =>
                          prev.map((l, i) => (i === idx ? { ...l, quantity: parseFloat(e.target.value) || 1 } : l))
                        )
                      }
                      className="col-span-1 rounded-lg border border-slate-300 px-2 py-2 text-right font-mono-num"
                    />
                    <input
                      type="number"
                      step="0.01"
                      value={line.unitPrice}
                      onChange={(e) =>
                        setLines((prev) =>
                          prev.map((l, i) => (i === idx ? { ...l, unitPrice: parseFloat(e.target.value) || 0 } : l))
                        )
                      }
                      className="col-span-2 rounded-lg border border-slate-300 px-2 py-2 text-right font-mono-num"
                    />
                  </div>
                ))}

                <button
                  type="button"
                  onClick={() =>
                    setLines((prev) => [
                      ...prev,
                      {
                        id: uid('li'),
                        description: 'Additional Line Item',
                        quantity: 1,
                        unitPrice: 0,
                        accountId: incomeAccounts[0]?.id || '4000',
                        taxCode: defaultTax,
                      },
                    ])
                  }
                  className="text-emerald-700 font-semibold hover:underline inline-flex items-center gap-1 mt-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Line
                </button>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-3 border-t border-slate-200">
                <div className="flex-1">
                  <label className="block font-semibold text-slate-700 mb-1">Invoice Notes / PO Ref</label>
                  <input
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="e.g. PO #4491 — EFT within 14 days"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
                <div className="w-60 space-y-1 text-right font-mono-num">
                  <div className="flex justify-between text-slate-500">
                    <span>Subtotal (Excl):</span>
                    <span>{formatCurrency(draftTotals.subtotalExcl, activeClient.currency)}</span>
                  </div>
                  <div className="flex justify-between text-slate-500">
                    <span>{activeClient.country === 'CD' ? 'TVA (16%):' : 'VAT (15%):'}</span>
                    <span>{formatCurrency(draftTotals.vatTotal, activeClient.currency)}</span>
                  </div>
                  <div className="flex justify-between text-sm font-bold text-slate-900 pt-1 border-t border-slate-200">
                    <span>Total Incl:</span>
                    <span>{formatCurrency(draftTotals.grandTotal, activeClient.currency)}</span>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="px-4 py-2 rounded-lg font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg font-semibold bg-[#0F2942] hover:bg-[#173A5E] text-white"
                >
                  Issue &amp; Post to Ledger
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Record Payment Modal */}
      {payInv && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4 no-print">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-display font-bold text-slate-900">Record Payment · {payInv.number}</h3>
              <button onClick={() => setPayInv(null)} className="p-1 rounded hover:bg-slate-100 text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Deposit Into Bank Account</label>
                <select
                  value={payBankId}
                  onChange={(e) => setPayBankId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                >
                  {activeClient.bankAccounts.map((ba) => (
                    <option key={ba.id} value={ba.id}>
                      {ba.bankName} ({ba.accountNumberMasked})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Amount Received ({activeClient.currency})</label>
                <input
                  type="number"
                  step="0.01"
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono-num text-sm font-bold"
                />
              </div>
            </div>
            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button
                onClick={() => setPayInv(null)}
                className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-200"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  recordInvoicePayment(payInv.id, parseFloat(payAmount) || 0, TODAY_ISO, payBankId);
                  setPayInv(null);
                }}
                className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white inline-flex items-center gap-1"
              >
                <CheckCircle2 className="w-3.5 h-3.5" /> Confirm Receipt
              </button>
            </div>
          </div>
        </div>
      )}

      {/* WhatsApp Payment Reminder Modal */}
      {whatsappInv && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4 no-print">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-display font-bold text-slate-900 flex items-center gap-2">
                <MessageCircle className="w-4 h-4 text-emerald-600" /> WhatsApp / Email Reminder
              </h3>
              <button onClick={() => setWhatsappInv(null)} className="p-1 rounded hover:bg-slate-100 text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            {(() => {
              const tot = computeDocumentTotals(whatsappInv.lines, activeClient.vatRegistered, false).grandTotal;
              const bal = round2(tot - whatsappInv.amountPaid);
              const msg = `Hi ${whatsappInv.customerName} team,\n\nFriendly reminder from ${activeClient.tradingName} regarding Tax Invoice ${whatsappInv.number} (due ${formatDateZA(whatsappInv.dueDate)}) for ${formatCurrency(bal, activeClient.currency)}.\n\nEFT Details:\n${activeClient.bankDetailsForInvoices}\n\nThank you!`;
              return (
                <div className="p-5 space-y-3 text-xs">
                  <textarea
                    readOnly
                    rows={7}
                    value={msg}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 font-sans text-slate-800"
                  />
                  <button
                    onClick={() => {
                      navigator.clipboard?.writeText(msg);
                      pushToast('Reminder copied', 'Ready to paste into WhatsApp Business or Email.');
                      setWhatsappInv(null);
                    }}
                    className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold inline-flex items-center justify-center gap-1.5"
                  >
                    <Copy className="w-3.5 h-3.5" /> Copy Message to Clipboard
                  </button>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* Printable SARS Tax Invoice Preview Modal */}
      {statementCustomer !== null && (
        <PartyStatementModal
          kind="CUSTOMER"
          initialPartyName={statementCustomer || undefined}
          onClose={() => setStatementCustomer(null)}
        />
      )}

      {previewInv && (
        <div className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl overflow-hidden print-area">
            <div className="px-6 py-3 bg-slate-900 text-white flex items-center justify-between no-print">
              <div className="flex items-center gap-2 text-xs font-semibold">
                <FileText className="w-4 h-4 text-emerald-400" />
                {previewInv.kind === 'QUOTE' ? 'Quotation Preview' : 'SARS-Compliant Tax Invoice'}
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => exportOrPrintPDF(`${previewInv.number}.pdf`)}
                  className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" /> Save PDF
                </button>
                <button
                  onClick={() => window.print()}
                  className="px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5" /> Print
                </button>
                <button onClick={() => setPreviewInv(null)} className="p-1.5 rounded hover:bg-white/15">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-8 space-y-6 text-slate-900">
              <div className="flex justify-between items-start border-b border-slate-200 pb-6">
                <div>
                  <div className="text-xl font-display font-bold text-[#0B2B26]">{activeClient.name}</div>
                  <div className="text-xs text-slate-500 mt-1">{activeClient.address}</div>
                  <div className="text-xs text-slate-500">
                    Reg: {activeClient.registrationNumber}
                    {activeClient.vatRegistered && ` · VAT No: ${activeClient.vatNumber}`}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-2xl font-display font-extrabold tracking-tight text-slate-900">
                    {previewInv.kind === 'QUOTE'
                      ? 'QUOTATION'
                      : activeClient.vatRegistered
                      ? 'TAX INVOICE'
                      : 'INVOICE'}
                  </div>
                  <div className="text-sm font-mono-num font-bold text-emerald-700 mt-1">{previewInv.number}</div>
                  <div className="text-xs text-slate-500 mt-1">
                    Date: {formatDateZA(previewInv.issueDate)} · Due: {formatDateZA(previewInv.dueDate)}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-6 text-xs">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Bill To</div>
                  <div className="font-bold text-sm text-slate-900">{previewInv.customerName}</div>
                  <div className="text-slate-600 mt-0.5">{previewInv.customerAddress}</div>
                  {previewInv.customerVatNumber && (
                    <div className="text-slate-600 mt-0.5">Customer VAT No: {previewInv.customerVatNumber}</div>
                  )}
                </div>
                <div className="text-right">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Status</div>
                  <div className="font-bold text-sm">{previewInv.status}</div>
                </div>
              </div>

              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-y border-slate-300 bg-slate-50 text-[11px] font-bold uppercase text-slate-600">
                    <th className="py-2.5 px-3">Description</th>
                    <th className="py-2.5 px-2 text-right">Qty</th>
                    <th className="py-2.5 px-2 text-right">Unit Excl.</th>
                    <th className="py-2.5 px-2 text-center">Tax</th>
                    <th className="py-2.5 px-3 text-right">Line Excl.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {previewInv.lines.map((l) => (
                    <tr key={l.id}>
                      <td className="py-3 px-3 font-medium">{l.description}</td>
                      <td className="py-3 px-2 text-right font-mono-num">{l.quantity}</td>
                      <td className="py-3 px-2 text-right font-mono-num">
                        {formatCurrency(l.unitPrice, activeClient.currency)}
                      </td>
                      <td className="py-3 px-2 text-center text-[11px] text-slate-500">
                        {getTaxLabel(l.taxCode)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono-num font-semibold">
                        {formatCurrency(l.quantity * l.unitPrice, activeClient.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {(() => {
                const t = computeDocumentTotals(previewInv.lines, activeClient.vatRegistered, false);
                return (
                  <div className="flex justify-between items-end pt-4 border-t border-slate-200">
                    <div className="max-w-sm text-xs">
                      <div className="font-bold text-slate-800 mb-1">EFT Banking Details</div>
                      <div className="text-slate-600">{activeClient.bankDetailsForInvoices}</div>
                      {previewInv.notes && <div className="text-slate-500 mt-2 italic">{previewInv.notes}</div>}
                    </div>
                    <div className="w-64 space-y-1.5 text-xs font-mono-num">
                      <div className="flex justify-between text-slate-600">
                        <span>Subtotal Excl. VAT</span>
                        <span>{formatCurrency(t.subtotalExcl, activeClient.currency)}</span>
                      </div>
                      <div className="flex justify-between text-slate-600">
                        <span>{activeClient.country === 'CD' ? 'TVA (16%)' : 'VAT (15%)'}</span>
                        <span>{formatCurrency(t.vatTotal, activeClient.currency)}</span>
                      </div>
                      <div className="flex justify-between text-base font-bold text-slate-900 pt-2 border-t border-slate-300">
                        <span>Total Due</span>
                        <span>{formatCurrency(t.grandTotal, activeClient.currency)}</span>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
