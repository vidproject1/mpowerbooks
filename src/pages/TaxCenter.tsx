import React, { useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Info,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { useApp, useRequiredClient } from '../context/AppContext';
import { ComplianceTask } from '../types/accounting';
import { exportOrPrintPDF, exportTextFile } from '../utils/exportHelpers';
import { daysBetween, formatCurrency, formatDateZA, getTaxLabel, TODAY_ISO } from '../utils/formatters';

function getFriendlyComplianceBadge(task: ComplianceTask): {
  label: 'Completed' | 'Due Soon' | 'Submitted' | 'Upcoming';
  cls: string;
} {
  if (task.status === 'FILED') {
    return { label: 'Completed', cls: 'bg-emerald-100 text-emerald-800' };
  }
  const daysUntilDue = daysBetween(TODAY_ISO, task.dueDate);
  if (daysUntilDue <= 21 || task.status === 'READY') {
    return { label: 'Due Soon', cls: 'bg-amber-100 text-amber-800' };
  }
  return { label: 'Upcoming', cls: 'bg-blue-100 text-[#0F2942]' };
}

export const TaxCenter: React.FC = () => {
  const { db, mode, lang, fileVatReturn, markComplianceFiled, setActiveTab, pushToast } = useApp();
  const { activeClient, snapshot } = useRequiredClient();
  const [auditFilter, setAuditFilter] = useState<'ALL' | 'OUTPUT' | 'INPUT' | 'DENIED'>('ALL');
  const isClientMode = mode === 'CLIENT';
  const isFr = lang === 'fr';

  const clientFilings = db.vatFilings.filter((f) => f.clientId === activeClient.id);
  const currentFiling = clientFilings.find((f) => f.status === 'OPEN') || clientFilings[0];
  const clientCompliance = db.complianceTasks.filter((t) => t.clientId === activeClient.id);
  const nextPendingTask = clientCompliance.find((t) => t.status !== 'FILED');

  const isDrc = activeClient.country === 'CD';
  const vat = snapshot.vatSummary;

  const filteredAudit = vat.auditLines.filter(
    (l) => auditFilter === 'ALL' || l.direction === auditFilter
  );

  const handleExportVatCsv = async () => {
    const header = 'Date,Reference,Description,TaxCode,Direction,NetAmount,VATAmount\n';
    const rows = vat.auditLines
      .map(
        (l) =>
          `"${l.date}","${l.reference}","${l.description.replace(/"/g, '""')}","${l.taxCode}","${l.direction}",${l.netAmount},${l.vatAmount}`
      )
      .join('\n');
    const ok = await exportTextFile(
      `${activeClient.tradingName.replace(/\s+/g, '-')}-VAT-WorkingPaper.csv`,
      header + rows
    );
    if (ok) pushToast('VAT Working Paper Exported', 'Saved audit schedule CSV.');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
        <div>
          <h1 className="text-2xl font-display font-bold text-slate-900 tracking-tight">
            {isClientMode
              ? isFr
                ? 'Réserve Fiscale & Estimation d’Impôts'
                : 'Tax Vault & Estimated Tax Savings'
              : isDrc
              ? 'DGI Tax Center · TVA (16%) & Déclarations'
              : isFr
              ? 'Centre Fiscal SARS · VAT201, EMP201 & IRP6'
              : 'SARS Tax Center · VAT201, EMP201 & IRP6'}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {isClientMode
              ? 'Live tax estimate calculated automatically from your invoices and receipts so you never get caught short.'
              : isDrc
              ? 'Calcul en temps réel de la TVA collectée et déductible selon les journaux SYSCOHADA.'
              : 'Live SARS VAT201 boxes computed directly from posted General Ledger lines with s17(2) guardrails.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleExportVatCsv}
            className="px-3.5 py-2 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" /> Export Audit CSV
          </button>
          <button
            onClick={() => exportOrPrintPDF(`${activeClient.tradingName}-Tax-Return.pdf`)}
            className="px-3.5 py-2 rounded-lg bg-[#0F2942] hover:bg-[#173A5E] text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> Save PDF
          </button>
        </div>
      </div>

      {/* Visually Prominent Tax Deadline Banner */}
      {nextPendingTask && (
        <div className="rounded-xl border border-blue-200 bg-blue-50/80 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#0F2942] text-white flex items-center justify-center shrink-0">
              <CalendarClock className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-[#0F2942]">
                  {isFr ? 'Prochaine Échéance Fiscale' : 'Next Statutory Deadline'} · {nextPendingTask.authority} {nextPendingTask.formCode}
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                  {getFriendlyComplianceBadge(nextPendingTask).label}
                </span>
              </div>
              <div className="text-sm font-semibold text-slate-900 mt-0.5">
                {nextPendingTask.title} — Due {formatDateZA(nextPendingTask.dueDate)}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setActiveTab('invoices')}
              className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-[#0F2942] hover:bg-slate-50"
            >
              Review Invoices
            </button>
            {!isClientMode && (
              <button
                onClick={() => markComplianceFiled(nextPendingTask.id)}
                className="px-3 py-1.5 rounded-lg bg-[#0F2942] hover:bg-[#173A5E] text-white text-xs font-semibold"
              >
                Mark Submitted
              </button>
            )}
          </div>
        </div>
      )}

      {/* Non-VAT Client View */}
      {!activeClient.vatRegistered ? (
        <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-6 h-6 text-[#0F2942] shrink-0 mt-0.5" />
            <div>
              <h2 className="text-base font-display font-bold text-slate-900">
                Non-VAT Registered Entity — 2026 SARS R2.3M Threshold Monitor
              </h2>
              <p className="text-xs text-slate-600 mt-1">
                Effective <strong>1 April 2026</strong>, SARS raised the compulsory VAT registration threshold from R1,000,000 to{' '}
                <strong>R2,300,000</strong> (voluntary threshold R120,000).{' '}
                {activeClient.tradingName} is currently tracking at{' '}
                <strong className="font-mono-num">
                  {formatCurrency(snapshot.rolling12MonthTurnover, activeClient.currency)}
                </strong>{' '}
                ({Math.round((snapshot.rolling12MonthTurnover / 2_300_000) * 100)}% of limit).
              </p>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950">
            <strong>Plain-English Guide:</strong> You do not charge 15% VAT on invoices while under R2.3M annual turnover. Once your 12-month sales cross R2.3M, we help you register on SARS eFiling within 21 business days.
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Official VAT201 / TVA Return Card */}
          <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 overflow-hidden print-area">
            <div className="px-6 py-4 bg-[#0F2942] text-white flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-[11px] uppercase tracking-wider text-blue-200 font-semibold">
                  {isDrc ? 'République Démocratique du Congo · DGI' : 'South African Revenue Service · eFiling Ready'}
                </div>
                <div className="text-lg font-display font-bold mt-0.5">
                  {isDrc ? 'Déclaration Mensuelle TVA (16%)' : 'SARS VAT201 Return'} —{' '}
                  {currentFiling?.periodLabel || 'Current Period'}
                </div>
              </div>

              {currentFiling && !isClientMode && (
                <div className="flex items-center gap-2 no-print">
                  {currentFiling.status === 'FILED' ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-xs font-semibold">
                      <Lock className="w-3.5 h-3.5" /> Completed {currentFiling.filedAt}
                    </span>
                  ) : (
                    <button
                      onClick={() => fileVatReturn(currentFiling.id)}
                      className="px-3.5 py-2 rounded-lg bg-white hover:bg-blue-50 text-[#0F2942] text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <CheckCircle2 className="w-4 h-4" /> Mark Return Submitted &amp; Lock
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="p-6 space-y-5">
              {/* Output Section */}
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                  {isDrc ? 'A. TVA Collectée (Ventes)' : 'Part A — Output Tax (VAT Collected on Sales)'}
                </div>
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden text-xs">
                  <button
                    onClick={() => setAuditFilter('OUTPUT')}
                    className="w-full flex items-center justify-between px-4 py-3 hover:bg-slate-50 text-left"
                  >
                    <div>
                      <span className="font-mono-num font-bold text-slate-500 mr-2">
                        {isDrc ? 'L01' : 'Box 1'}
                      </span>
                      <span className="font-medium text-slate-900">
                        {isDrc ? 'Chiffre d’affaires imposable (16% TTC)' : 'Standard-Rated Supplies (Incl. 15% VAT)'}
                      </span>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Total sales invoices including VAT charged to your customers.
                      </div>
                    </div>
                    <span className="font-mono-num font-semibold text-slate-900 whitespace-nowrap ml-3">
                      {formatCurrency(vat.standardRatedSalesIncl, activeClient.currency)}
                    </span>
                  </button>

                  <div className="flex items-center justify-between px-4 py-3 bg-white">
                    <div>
                      <span className="font-mono-num font-bold text-slate-500 mr-2">
                        {isDrc ? 'L02' : 'Box 2'}
                      </span>
                      <span className="font-medium text-slate-900">
                        {isDrc ? 'Exportations Exonérées' : 'Zero-Rated Supplies (Exports / 0%)'}
                      </span>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Direct exports and 0% goods — legally taxed at 0%.
                      </div>
                    </div>
                    <span className="font-mono-num font-semibold text-slate-900 whitespace-nowrap ml-3">
                      {formatCurrency(vat.zeroRatedSales, activeClient.currency)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between px-4 py-3 bg-blue-50/70 font-semibold">
                    <div>
                      <span className="font-mono-num font-bold text-[#0F2942] mr-2">
                        {isDrc ? 'L04' : 'Box 13'}
                      </span>
                      <span className="text-[#0F2942]">Total Output Tax</span>
                      <div className="text-[11px] font-normal text-slate-600 mt-0.5">
                        The VAT portion collected from customers that belongs to {isDrc ? 'DGI' : 'SARS'}.
                      </div>
                    </div>
                    <span className="font-mono-num text-[#0F2942] whitespace-nowrap ml-3">
                      {formatCurrency(vat.outputVat, activeClient.currency)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Input Section */}
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                  {isDrc ? 'B. TVA Déductible (Achats)' : 'Part B — Input Tax (VAT Claimable on Expenses)'}
                </div>
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden text-xs">
                  <button
                    onClick={() => setAuditFilter('INPUT')}
                    className="w-full flex items-center justify-between px-4 py-3 hover:bg-slate-50 text-left"
                  >
                    <div>
                      <span className="font-mono-num font-bold text-slate-500 mr-2">
                        {isDrc ? 'L05' : 'Box 14'}
                      </span>
                      <span className="font-medium text-slate-900">
                        Allowable Input Tax on Business Purchases &amp; Expenses
                      </span>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        VAT you already paid on qualifying supplier invoices — deducted from what you owe.
                      </div>
                    </div>
                    <span className="font-mono-num font-semibold text-slate-900 whitespace-nowrap ml-3">
                      {formatCurrency(vat.inputVat, activeClient.currency)}
                    </span>
                  </button>

                  {vat.deniedInputVatCount > 0 && (
                    <button
                      onClick={() => setAuditFilter('DENIED')}
                      className="w-full flex items-center justify-between px-4 py-3 bg-amber-50 hover:bg-amber-100/70 text-left"
                    >
                      <div className="flex items-start gap-2 text-amber-950">
                        <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                        <div>
                          <span>
                            <strong>SARS s17(2) Auto-Excluded:</strong> {vat.deniedInputVatCount} entertainment / denied line(s)
                          </span>
                          <div className="text-[11px] text-amber-900 mt-0.5">
                            Plain-English rule: Client meals &amp; entertainment VAT cannot be claimed back under SA tax law.
                          </div>
                        </div>
                      </div>
                      <span className="font-mono-num font-semibold text-amber-900 whitespace-nowrap ml-3">
                        {formatCurrency(vat.deniedInputVatAmount, activeClient.currency)} blocked
                      </span>
                    </button>
                  )}
                </div>
              </div>

              {/* Box 20 Net Payable */}
              <div className="p-4 rounded-xl bg-[#0F2942] text-white flex items-center justify-between gap-4">
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-blue-200 font-semibold">
                    {isDrc ? 'TVA Nette à Payer / (Crédit)' : 'Box 20 · Net VAT Payable / (Refundable)'}
                  </div>
                  <div className="text-xs text-blue-100/80 mt-0.5 inline-flex items-center gap-1">
                    <Info className="w-3.5 h-3.5 shrink-0" />
                    Output Tax minus Input Tax — due {currentFiling ? formatDateZA(currentFiling.dueDate) : '25th of next month'}
                  </div>
                </div>
                <div className="text-2xl font-mono-num font-bold text-white whitespace-nowrap">
                  {formatCurrency(vat.netVatPayable, activeClient.currency)}
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Statutory Trackers */}
          <div className="space-y-4 no-print">
            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-display font-bold text-slate-900">
                  {isDrc ? 'Obligations Fiscales & Sociales' : 'Tax Deadlines & Tasks'}
                </h2>
                <CalendarClock className="w-4 h-4 text-[#0F2942]" />
              </div>

              {clientCompliance.length === 0 ? (
                <div className="text-xs text-slate-500 py-4">No additional tasks scheduled.</div>
              ) : (
                clientCompliance.map((task) => {
                  const badge = getFriendlyComplianceBadge(task);
                  return (
                    <div
                      key={task.id}
                      className="p-3.5 rounded-xl bg-[#F8FAFC] border border-slate-200 space-y-1.5 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-900">
                          {task.authority} · {task.formCode}
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${badge.cls}`}>
                          {badge.label}
                        </span>
                      </div>
                      <div className="text-slate-600">{task.title}</div>
                      <div className="flex items-center justify-between pt-1">
                        <span className="text-[11px] text-slate-500">Due: {formatDateZA(task.dueDate)}</span>
                        {task.status !== 'FILED' && !isClientMode && (
                          <button
                            onClick={() => markComplianceFiled(task.id)}
                            className="text-[11px] font-semibold text-[#1D4ED8] hover:underline"
                          >
                            Mark Completed
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {!isDrc && (
              <div className="bg-white rounded-xl border border-slate-200 p-5 text-xs space-y-2">
                <div className="font-display font-bold text-sm text-slate-900">Plain-English SA Tax Guide</div>
                <ul className="space-y-1.5 text-slate-600 list-disc pl-4">
                  <li>
                    <strong>VAT201 (15%):</strong> Submitted bi-monthly or monthly by the 25th (last business day on eFiling).
                  </li>
                  <li>
                    <strong>2026 Registration Limit:</strong> Compulsory above <strong>R2.3M</strong> turnover (voluntary R120k).
                  </li>
                  <li>
                    <strong>EMP201:</strong> Employee PAYE, UIF &amp; SDL due by the <strong>7th</strong> of next month.
                  </li>
                  <li>
                    <strong>Section 17(2):</strong> Entertainment &amp; passenger vehicle VAT cannot be claimed back.
                  </li>
                </ul>
              </div>
            )}
          </div>
        </div>
      )}

      {/* VAT Audit Trail Drill-Down Table */}
      {activeClient.vatRegistered && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden no-print">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-display font-bold text-slate-900">Tax Transaction Breakdown</h2>
              <p className="text-xs text-slate-500">
                Every invoice, bill, and bank transaction included in the tax figures above.
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              {(['ALL', 'OUTPUT', 'INPUT', 'DENIED'] as const).map((f) => (
                <button
                  key={f}
                  onClick={() => setAuditFilter(f)}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold ${
                    auditFilter === f ? 'bg-[#0F2942] text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {f === 'ALL' ? 'All Lines' : f === 'OUTPUT' ? 'Output VAT' : f === 'INPUT' ? 'Input VAT' : 's17(2) Denied'}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto max-h-80 overflow-y-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase text-slate-500">
                <tr>
                  <th className="py-2.5 px-4">Date</th>
                  <th className="py-2.5 px-3">Ref</th>
                  <th className="py-2.5 px-3">Description</th>
                  <th className="py-2.5 px-3">Tax Code</th>
                  <th className="py-2.5 px-3 text-right">Net Amount</th>
                  <th className="py-2.5 px-4 text-right">VAT Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredAudit.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50">
                    <td className="py-2.5 px-4 text-slate-600 whitespace-nowrap">{formatDateZA(row.date)}</td>
                    <td className="py-2.5 px-3 font-mono-num font-medium text-slate-900 whitespace-nowrap">{row.reference}</td>
                    <td className="py-2.5 px-3 text-slate-800">{row.description}</td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`px-2 py-0.5 rounded text-[11px] font-medium whitespace-nowrap ${
                          row.direction === 'DENIED'
                            ? 'bg-amber-100 text-amber-800'
                            : row.direction === 'OUTPUT'
                            ? 'bg-blue-100 text-[#0F2942]'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {getTaxLabel(row.taxCode)}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-num whitespace-nowrap">
                      {formatCurrency(row.netAmount, activeClient.currency)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono-num font-bold whitespace-nowrap">
                      {row.direction === 'DENIED'
                        ? `${formatCurrency(row.vatAmount, activeClient.currency)} (Blocked)`
                        : formatCurrency(row.vatAmount, activeClient.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
