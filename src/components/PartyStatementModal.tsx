import React, { useMemo, useState } from 'react';
import { Download, FileSpreadsheet, Printer, Users, X } from 'lucide-react';
import { useApp, useRequiredClient } from '../context/AppContext';
import { computeDocumentTotals } from '../engine/ledgerEngine';
import { exportOrPrintPDF, exportTextFile } from '../utils/exportHelpers';
import { formatCurrency, formatDateZA, round2, TODAY_ISO } from '../utils/formatters';

interface Props {
  kind: 'CUSTOMER' | 'SUPPLIER';
  initialPartyName?: string;
  onClose: () => void;
}

export const PartyStatementModal: React.FC<Props> = ({ kind, initialPartyName, onClose }) => {
  const { db, pushToast } = useApp();
  const { activeClient } = useRequiredClient();

  const partyNames = useMemo(() => {
    const set = new Set<string>();
    if (kind === 'CUSTOMER') {
      db.invoices
        .filter((i) => i.clientId === activeClient.id && i.kind === 'INVOICE')
        .forEach((i) => set.add(i.customerName));
    } else {
      db.bills
        .filter((b) => b.clientId === activeClient.id)
        .forEach((b) => set.add(b.supplierName));
    }
    return Array.from(set);
  }, [db.invoices, db.bills, activeClient.id, kind]);

  const [selectedParty, setSelectedParty] = useState<string>(initialPartyName || partyNames[0] || '');

  const rows = useMemo(() => {
    const events: Array<{
      date: string;
      ref: string;
      desc: string;
      debit: number;
      credit: number;
    }> = [];

    if (kind === 'CUSTOMER') {
      db.invoices
        .filter((i) => i.clientId === activeClient.id && i.kind === 'INVOICE' && i.customerName === selectedParty)
        .forEach((inv) => {
          const tot = computeDocumentTotals(inv.lines, activeClient.vatRegistered, false).grandTotal;
          events.push({
            date: inv.issueDate,
            ref: inv.number,
            desc: `Tax Invoice (Due ${formatDateZA(inv.dueDate)})`,
            debit: tot,
            credit: 0,
          });
          if (inv.amountPaid > 0) {
            events.push({
              date: inv.paidDate || inv.issueDate,
              ref: `RCPT-${inv.number}`,
              desc: 'Payment Received — Thank you',
              debit: 0,
              credit: inv.amountPaid,
            });
          }
        });
    } else {
      db.bills
        .filter((b) => b.clientId === activeClient.id && b.supplierName === selectedParty)
        .forEach((bill) => {
          const tot = computeDocumentTotals(bill.lines, activeClient.vatRegistered, true).grandTotal;
          events.push({
            date: bill.issueDate,
            ref: bill.number,
            desc: `Supplier Bill (${bill.lines[0]?.description || 'Purchase'})`,
            debit: 0,
            credit: tot,
          });
          if (bill.status === 'PAID') {
            events.push({
              date: bill.paidDate || bill.issueDate,
              ref: `PAY-${bill.number}`,
              desc: 'EFT Payment Made',
              debit: tot,
              credit: 0,
            });
          }
        });
    }

    events.sort((a, b) => a.date.localeCompare(b.date));

    let running = 0;
    return events.map((ev) => {
      // Customer: Debit increases balance owed; Supplier: Credit increases payable balance
      running =
        kind === 'CUSTOMER'
          ? round2(running + ev.debit - ev.credit)
          : round2(running + ev.credit - ev.debit);
      return { ...ev, balance: running };
    });
  }, [db.invoices, db.bills, activeClient.id, activeClient.vatRegistered, kind, selectedParty]);

  const closingBalance = rows.length > 0 ? rows[rows.length - 1].balance : 0;

  const handleCsvExport = async () => {
    const header = 'Date,Reference,Description,Debit,Credit,RunningBalance\n';
    const body = rows
      .map((r) => `"${r.date}","${r.ref}","${r.desc.replace(/"/g, '""')}",${r.debit},${r.credit},${r.balance}`)
      .join('\n');
    const ok = await exportTextFile(
      `${selectedParty.replace(/\s+/g, '-')}-Statement.csv`,
      header + body
    );
    if (ok) pushToast('Statement Exported', `Saved ${selectedParty} statement CSV.`);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl overflow-hidden print-area">
        {/* Top Action Bar */}
        <div className="px-6 py-3.5 bg-[#0F2942] text-white flex flex-wrap items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-2 text-xs font-semibold">
            <Users className="w-4 h-4 text-blue-300" />
            <span>{kind === 'CUSTOMER' ? 'Customer Statement of Account' : 'Supplier Account Statement'}</span>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={selectedParty}
              onChange={(e) => setSelectedParty(e.target.value)}
              className="rounded-lg bg-white/15 border border-white/20 text-white text-xs px-2.5 py-1.5 focus:outline-none"
            >
              {partyNames.map((n) => (
                <option key={n} value={n} className="text-slate-900 bg-white">
                  {n}
                </option>
              ))}
            </select>
            <button
              onClick={handleCsvExport}
              className="px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-semibold inline-flex items-center gap-1"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" /> CSV
            </button>
            <button
              onClick={() => exportOrPrintPDF(`${selectedParty || 'Statement'}-Account.pdf`)}
              className="px-3 py-1.5 rounded-lg bg-white hover:bg-blue-50 text-[#0F2942] text-xs font-bold inline-flex items-center gap-1"
            >
              <Download className="w-3.5 h-3.5" /> Save PDF
            </button>
            <button
              onClick={() => window.print()}
              className="px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-semibold inline-flex items-center gap-1"
            >
              <Printer className="w-3.5 h-3.5" /> Print
            </button>
            <button onClick={onClose} className="p-1.5 rounded hover:bg-white/15">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Statement Body */}
        <div className="p-8 space-y-6 text-slate-900">
          <div className="flex justify-between items-start border-b border-slate-200 pb-5">
            <div>
              <div className="text-lg font-display font-bold text-[#0F2942]">{activeClient.name}</div>
              <div className="text-xs text-slate-500 mt-0.5">{activeClient.address}</div>
              <div className="text-xs text-slate-500">
                Reg: {activeClient.registrationNumber}
                {activeClient.vatRegistered && ` · VAT: ${activeClient.vatNumber}`}
              </div>
            </div>
            <div className="text-right">
              <div className="text-xl font-display font-extrabold text-slate-900">
                {kind === 'CUSTOMER' ? 'CUSTOMER STATEMENT' : 'SUPPLIER STATEMENT'}
              </div>
              <div className="text-xs text-slate-500 mt-1">Statement Date: {formatDateZA(TODAY_ISO)}</div>
              <div className="text-xs font-semibold text-[#0F2942] mt-1">Account: {selectedParty || '—'}</div>
            </div>
          </div>

          {rows.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              No transactions recorded for this {kind.toLowerCase()} yet.
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-y border-slate-300 text-[11px] font-bold uppercase text-slate-600">
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 px-3">Reference</th>
                  <th className="py-2.5 px-3">Details</th>
                  <th className="py-2.5 px-3 text-right">Debit</th>
                  <th className="py-2.5 px-3 text-right">Credit</th>
                  <th className="py-2.5 px-3 text-right">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r, i) => (
                  <tr key={i}>
                    <td className="py-2.5 px-3 whitespace-nowrap text-slate-600">{formatDateZA(r.date)}</td>
                    <td className="py-2.5 px-3 font-mono-num font-semibold text-slate-900 whitespace-nowrap">{r.ref}</td>
                    <td className="py-2.5 px-3 text-slate-700">{r.desc}</td>
                    <td className="py-2.5 px-3 text-right font-mono-num whitespace-nowrap">
                      {r.debit > 0 ? formatCurrency(r.debit, activeClient.currency) : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-num whitespace-nowrap">
                      {r.credit > 0 ? formatCurrency(r.credit, activeClient.currency) : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-num font-bold whitespace-nowrap">
                      {formatCurrency(r.balance, activeClient.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          <div className="flex justify-between items-center pt-4 border-t border-slate-200">
            <div className="text-xs text-slate-500 max-w-md">
              <strong className="text-slate-800 block mb-0.5">Remittance &amp; EFT Details</strong>
              {activeClient.bankDetailsForInvoices}
            </div>
            <div className="text-right">
              <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                {kind === 'CUSTOMER' ? 'Total Amount Due' : 'Total Payable to Supplier'}
              </div>
              <div className="text-xl font-mono-num font-bold text-[#0F2942] mt-0.5">
                {formatCurrency(closingBalance, activeClient.currency)}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
