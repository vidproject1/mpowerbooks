import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileCheck,
  FileSpreadsheet,
  Plus,
  ScanLine,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { PartyStatementModal } from '../components/PartyStatementModal';
import { useApp, useRequiredClient } from '../context/AppContext';
import { computeDocumentTotals } from '../engine/ledgerEngine';
import { TaxCode } from '../types/accounting';
import { formatCurrency, formatDateZA, getTaxLabel, TODAY_ISO, uid } from '../utils/formatters';

interface SampleReceipt {
  id: string;
  label: string;
  supplierName: string;
  supplierVat: string;
  amountExcl: number;
  accountCode: string;
  taxCode: TaxCode;
  description: string;
  guardrailNote?: string;
}

const SAMPLE_RECEIPTS: SampleReceipt[] = [
  {
    id: 'sr_sasol',
    label: 'Sasol Fleet Diesel Slip (R 1,980.00)',
    supplierName: 'Sasol Oil (Pty) Ltd',
    supplierVat: '4420109281',
    amountExcl: 1980,
    accountCode: '6200',
    taxCode: 'ZERO_RATED',
    description: 'Diesel 50ppm — Delivery Van Reg CA 441-920',
    guardrailNote: 'South African petrol & diesel are 0% Zero-Rated — Input VAT correctly set to R 0.00.',
  },
  {
    id: 'sr_builders',
    label: 'Builders Warehouse Tax Invoice (R 4,600.00 incl)',
    supplierName: 'Builders Warehouse (Massmart)',
    supplierVat: '4120118923',
    amountExcl: 4000,
    accountCode: '6250',
    taxCode: 'STANDARD_15',
    description: 'Warehouse Shelving Brackets & Maintenance Hardware',
  },
  {
    id: 'sr_mugg',
    label: 'Mugg & Bean Client Lunch (R 1,495.00 incl)',
    supplierName: 'Mugg & Bean Waterfront',
    supplierVat: '4590112233',
    amountExcl: 1300,
    accountCode: '6500',
    taxCode: 'DENIED_INPUT',
    description: 'Client Hosting Lunch — Retail Buyer Meeting',
    guardrailNote: 'SARS s17(2) Guardrail: Entertainment Input VAT (R 195.00) is DENIED and absorbed into expense.',
  },
];

export const Bills: React.FC = () => {
  const { db, createBill, markBillPaid } = useApp();
  const { activeClient } = useRequiredClient();

  const [showAdd, setShowAdd] = useState(false);
  const [showScanner, setShowScanner] = useState(false);
  const [showSupplierStatement, setShowSupplierStatement] = useState(false);
  const [scanStage, setScanStage] = useState<'IDLE' | 'SCANNING' | 'DONE'>('IDLE');
  const [guardrailTip, setGuardrailTip] = useState<string | null>(null);

  const expenseAccounts = activeClient.accounts.filter((a) => a.type === 'EXPENSE' || a.type === 'ASSET');
  const [supplierName, setSupplierName] = useState('');
  const [supplierVat, setSupplierVat] = useState('');
  const [billNumber, setBillNumber] = useState('');
  const [description, setDescription] = useState('');
  const [amountExcl, setAmountExcl] = useState('2500');
  const [accountId, setAccountId] = useState(expenseAccounts[0]?.id || '6400');
  const [taxCode, setTaxCode] = useState<TaxCode>(
    activeClient.country === 'CD'
      ? 'DRC_TVA_16'
      : activeClient.vatRegistered
      ? 'STANDARD_15'
      : 'OUT_OF_SCOPE'
  );
  const [markAsPaid, setMarkAsPaid] = useState(false);
  const [receiptName, setReceiptName] = useState<string | undefined>();

  const clientBills = useMemo(
    () =>
      db.bills
        .filter((b) => b.clientId === activeClient.id)
        .sort((a, b) => b.issueDate.localeCompare(a.issueDate)),
    [db.bills, activeClient.id]
  );

  const runSampleScan = (sample: SampleReceipt) => {
    setScanStage('SCANNING');
    setTimeout(() => {
      const targetAcc = activeClient.accounts.find((a) => a.code === sample.accountCode) || expenseAccounts[0];
      setSupplierName(sample.supplierName);
      setSupplierVat(sample.supplierVat);
      setBillNumber(`OCR-${Math.floor(1000 + Math.random() * 8999)}`);
      setDescription(sample.description);
      setAmountExcl(String(sample.amountExcl));
      setAccountId(targetAcc?.id || accountId);
      setTaxCode(activeClient.vatRegistered ? sample.taxCode : 'OUT_OF_SCOPE');
      setReceiptName(`${sample.id}.jpg`);
      setMarkAsPaid(true);
      setGuardrailTip(sample.guardrailNote || null);
      setScanStage('DONE');
      setShowScanner(false);
      setShowAdd(true);
    }, 650);
  };

  const handleBillSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createBill({
      number: billNumber.trim() || `BILL-${Math.floor(100 + Math.random() * 899)}`,
      supplierName: supplierName.trim() || 'Supplier',
      supplierVatNumber: supplierVat.trim() || undefined,
      issueDate: TODAY_ISO,
      dueDate: '2026-12-28',
      status: markAsPaid ? 'PAID' : 'UNPAID',
      paidDate: markAsPaid ? TODAY_ISO : undefined,
      bankAccountId: markAsPaid ? activeClient.bankAccounts[0]?.id : undefined,
      receiptAttached: Boolean(receiptName),
      receiptFileName: receiptName,
      lines: [
        {
          id: uid('bl'),
          description: description.trim() || 'Supplier Expense',
          quantity: 1,
          unitPrice: parseFloat(amountExcl) || 0,
          accountId,
          taxCode,
        },
      ],
    });
    setShowAdd(false);
    setGuardrailTip(null);
    setReceiptName(undefined);
  };

  const availableTaxCodes: TaxCode[] =
    activeClient.country === 'CD'
      ? ['DRC_TVA_16', 'DRC_EXEMPT', 'OUT_OF_SCOPE']
      : activeClient.vatRegistered
      ? ['STANDARD_15', 'ZERO_RATED', 'EXEMPT', 'DENIED_INPUT', 'OUT_OF_SCOPE']
      : ['OUT_OF_SCOPE'];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-slate-900 tracking-tight">
            Expenses, Supplier Bills &amp; Receipt Scanner
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Capture supplier tax invoices with automated SARS s17(2) Input VAT &amp; zero-rated fuel checks.
          </p>
        </div>
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            onClick={() => setShowSupplierStatement(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-[#0F2942] text-xs font-semibold"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Supplier Statements
          </button>
          <button
            onClick={() => {
              setScanStage('IDLE');
              setShowScanner(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-200 text-[#0F2942] text-xs font-semibold"
          >
            <ScanLine className="w-4 h-4" />
            Smart Receipt Scanner
          </button>
          <button
            onClick={() => {
              setGuardrailTip(null);
              setShowAdd(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F2942] hover:bg-[#173A5E] text-white text-xs font-semibold shadow-xs"
          >
            <Plus className="w-4 h-4" />
            New Bill / Expense
          </button>
        </div>
      </div>

      {/* Bills Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Ref</th>
                <th className="py-3 px-3">Supplier &amp; Description</th>
                <th className="py-3 px-3">Date / Due</th>
                <th className="py-3 px-3">VAT Treatment</th>
                <th className="py-3 px-3 text-right">Total Incl.</th>
                <th className="py-3 px-3 text-center">Slip</th>
                <th className="py-3 px-3 text-center">Status</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {clientBills.map((bill) => {
                const totals = computeDocumentTotals(bill.lines, activeClient.vatRegistered, true);
                const firstLine = bill.lines[0];
                return (
                  <tr key={bill.id} className="hover:bg-slate-50">
                    <td className="py-3.5 px-4 font-mono-num font-semibold text-slate-900">{bill.number}</td>
                    <td className="py-3.5 px-3">
                      <div className="font-semibold text-slate-900">{bill.supplierName}</div>
                      <div className="text-[11px] text-slate-500">{firstLine?.description}</div>
                    </td>
                    <td className="py-3.5 px-3 text-slate-600">
                      <div>{formatDateZA(bill.issueDate)}</div>
                      <div className="text-[11px] text-slate-400">Due {formatDateZA(bill.dueDate)}</div>
                    </td>
                    <td className="py-3.5 px-3">
                      <span
                        className={`px-2 py-0.5 rounded text-[11px] font-medium ${
                          firstLine?.taxCode === 'DENIED_INPUT'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {firstLine ? getTaxLabel(firstLine.taxCode) : '—'}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono-num font-bold text-slate-900">
                      {formatCurrency(totals.grandTotal, activeClient.currency)}
                    </td>
                    <td className="py-3.5 px-3 text-center">
                      {bill.receiptAttached ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                          <FileCheck className="w-3.5 h-3.5" /> Attached
                        </span>
                      ) : (
                        <span className="text-slate-400">Missing</span>
                      )}
                    </td>
                    <td className="py-3.5 px-3 text-center">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                          bill.status === 'PAID'
                            ? 'bg-emerald-100 text-emerald-800'
                            : bill.status === 'OVERDUE'
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {bill.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {bill.status !== 'PAID' ? (
                        <button
                          onClick={() =>
                            markBillPaid(bill.id, TODAY_ISO, activeClient.bankAccounts[0]?.id || '')
                          }
                          className="px-2.5 py-1 rounded-lg bg-[#0F2942] hover:bg-[#173A5E] text-white text-[11px] font-semibold"
                        >
                          Mark Paid
                        </button>
                      ) : (
                        <span className="text-slate-400">Settled</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Smart Receipt Scanner Modal */}
      {showScanner && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ScanLine className="w-4 h-4 text-emerald-600" />
                <h3 className="text-base font-display font-bold text-slate-900">Smart Receipt OCR Scanner</h3>
              </div>
              <button onClick={() => setShowScanner(false)} className="p-1 rounded hover:bg-slate-100 text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              {scanStage === 'SCANNING' ? (
                <div className="py-10 text-center space-y-3">
                  <Sparkles className="w-8 h-8 text-emerald-600 animate-pulse mx-auto" />
                  <div className="font-display font-bold text-sm text-slate-900">
                    Extracting Supplier VAT No, Line Items &amp; SARS Rules...
                  </div>
                </div>
              ) : (
                <>
                  <label className="block border-2 border-dashed border-slate-300 hover:border-emerald-500 rounded-xl p-5 text-center cursor-pointer transition-colors">
                    <Upload className="w-6 h-6 text-slate-400 mx-auto mb-1.5" />
                    <span className="font-semibold text-slate-800 block">
                      Drop or select a supplier slip (JPG, PNG, PDF)
                    </span>
                    <input
                      type="file"
                      accept="image/*,.pdf"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        setReceiptName(f.name);
                        runSampleScan({
                          ...SAMPLE_RECEIPTS[1],
                          description: `Scanned from ${f.name}`,
                        });
                      }}
                    />
                  </label>

                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 pt-1">
                    Or click a South African receipt to test OCR + SARS Guardrails:
                  </div>
                  <div className="space-y-2">
                    {SAMPLE_RECEIPTS.map((sr) => (
                      <button
                        key={sr.id}
                        onClick={() => runSampleScan(sr)}
                        className="w-full text-left p-3 rounded-xl border border-slate-200 hover:border-emerald-500 hover:bg-emerald-50/50 transition-all flex items-center justify-between"
                      >
                        <div>
                          <div className="font-semibold text-slate-900">{sr.label}</div>
                          <div className="text-[11px] text-slate-500">{sr.description}</div>
                        </div>
                        <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Add / Review Bill Modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-display font-bold text-slate-900">
                {receiptName ? 'Review Scanned Receipt' : 'Capture Supplier Bill / Expense'}
              </h3>
              <button onClick={() => setShowAdd(false)} className="p-1 rounded hover:bg-slate-100 text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleBillSubmit} className="p-6 space-y-3.5 text-xs">
              {guardrailTip && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 flex items-start gap-2 text-amber-950">
                  <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <span>{guardrailTip}</span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Supplier Name *</label>
                  <input
                    required
                    value={supplierName}
                    onChange={(e) => setSupplierName(e.target.value)}
                    placeholder="e.g. Makro / Telkom"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Supplier VAT Number</label>
                  <input
                    value={supplierVat}
                    onChange={(e) => setSupplierVat(e.target.value)}
                    placeholder="4120..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Invoice / Slip No.</label>
                  <input
                    value={billNumber}
                    onChange={(e) => setBillNumber(e.target.value)}
                    placeholder="INV-8821"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Amount Excl. VAT</label>
                  <input
                    type="number"
                    step="0.01"
                    value={amountExcl}
                    onChange={(e) => setAmountExcl(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono-num"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Description</label>
                <input
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="What was purchased?"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Expense / Asset Account</label>
                  <select
                    value={accountId}
                    onChange={(e) => {
                      const acc = activeClient.accounts.find((a) => a.id === e.target.value);
                      setAccountId(e.target.value);
                      if (acc && activeClient.vatRegistered) setTaxCode(acc.defaultTaxCode);
                    }}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                  >
                    {expenseAccounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.code} · {a.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">VAT Treatment</label>
                  <select
                    value={taxCode}
                    onChange={(e) => setTaxCode(e.target.value as TaxCode)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                  >
                    {availableTaxCodes.map((tc) => (
                      <option key={tc} value={tc}>
                        {getTaxLabel(tc)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <label className="flex items-center gap-2 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={markAsPaid}
                  onChange={(e) => setMarkAsPaid(e.target.checked)}
                  className="accent-emerald-600"
                />
                <span className="font-medium text-slate-700">Already paid by card / EFT (post bank payment immediately)</span>
              </label>

              {receiptName && (
                <div className="flex items-center gap-1.5 text-emerald-700 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Receipt attached: {receiptName}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowAdd(false)}
                  className="px-4 py-2 rounded-lg font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg font-semibold bg-[#0F2942] hover:bg-[#173A5E] text-white"
                >
                  Post Expense to Ledger
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showSupplierStatement && (
        <PartyStatementModal kind="SUPPLIER" onClose={() => setShowSupplierStatement(false)} />
      )}
    </div>
  );
};
