import {
  Account,
  BankSplitLine,
  BankTransaction,
  Bill,
  ClientCompany,
  Invoice,
  JournalEntry,
  JournalLine,
  LedgerSnapshot,
  LineItem,
  TaxCode,
} from '../types/accounting';
import { getTaxRate, round2, uid } from '../utils/formatters';

export interface LineComputation {
  net: number;      // Exclusive of VAT (or total absorbed if DENIED_INPUT)
  vatClaimable: number; // VAT tracked in VAT Control (0 if DENIED_INPUT)
  vatDenied: number;    // VAT charged by vendor that cannot be claimed (s17(2))
  gross: number;    // Total cash / AR / AP impact
}

/**
 * Calculates exact exclusive, VAT, and gross totals for an invoice or expense line.
 * For sales (isExpense = false): STANDARD_15 and DRC_TVA_16 add VAT to gross.
 * For expenses (isExpense = true): DENIED_INPUT keeps unitPrice as exclusive OR absorbs VAT into expense so expense = gross and VAT Control = 0.
 */
export function computeLineAmounts(
  quantity: number,
  unitPriceExcl: number,
  taxCode: TaxCode,
  vatRegistered: boolean,
  isExpense: boolean
): LineComputation {
  const base = round2(quantity * unitPriceExcl);
  if (!vatRegistered) {
    return { net: base, vatClaimable: 0, vatDenied: 0, gross: base };
  }

  const rate = getTaxRate(taxCode);
  if (taxCode === 'DENIED_INPUT' && isExpense) {
    const deniedVat = round2(base * rate);
    const gross = round2(base + deniedVat);
    return {
      net: gross, // Full amount absorbed as expense per SARS s17(2)
      vatClaimable: 0,
      vatDenied: deniedVat,
      gross,
    };
  }

  const vat = round2(base * rate);
  return {
    net: base,
    vatClaimable: vat,
    vatDenied: 0,
    gross: round2(base + vat),
  };
}

export function computeDocumentTotals(
  lines: LineItem[],
  vatRegistered: boolean,
  isExpense: boolean
): { subtotalExcl: number; vatTotal: number; deniedVatTotal: number; grandTotal: number } {
  let subtotalExcl = 0;
  let vatTotal = 0;
  let deniedVatTotal = 0;
  let grandTotal = 0;

  for (const line of lines) {
    const c = computeLineAmounts(line.quantity, line.unitPrice, line.taxCode, vatRegistered, isExpense);
    subtotalExcl = round2(subtotalExcl + round2(line.quantity * line.unitPrice));
    vatTotal = round2(vatTotal + c.vatClaimable);
    deniedVatTotal = round2(deniedVatTotal + c.vatDenied);
    grandTotal = round2(grandTotal + c.gross);
  }

  return { subtotalExcl, vatTotal, deniedVatTotal, grandTotal };
}

/**
 * Given a VAT-inclusive bank feed amount, extracts exclusive and VAT portions.
 */
export function splitInclusiveAmount(
  grossAbs: number,
  taxCode: TaxCode,
  vatRegistered: boolean
): { expenseOrIncomeAmount: number; vatClaimable: number; vatDenied: number } {
  if (!vatRegistered) {
    return { expenseOrIncomeAmount: round2(grossAbs), vatClaimable: 0, vatDenied: 0 };
  }
  const rate = getTaxRate(taxCode);
  if (rate === 0) {
    return { expenseOrIncomeAmount: round2(grossAbs), vatClaimable: 0, vatDenied: 0 };
  }
  const net = round2(grossAbs / (1 + rate));
  const vat = round2(grossAbs - net);

  if (taxCode === 'DENIED_INPUT') {
    return { expenseOrIncomeAmount: round2(grossAbs), vatClaimable: 0, vatDenied: vat };
  }

  return { expenseOrIncomeAmount: net, vatClaimable: vat, vatDenied: 0 };
}

export function getControlAccountIds(client: ClientCompany): {
  arId: string;
  apId: string;
  vatId: string;
} {
  if (client.framework === 'SYSCOHADA') {
    return { arId: '4110', apId: '4010', vatId: '4430' };
  }
  return { arId: '1200', apId: '2100', vatId: '2200' };
}

export function buildInvoiceJournal(client: ClientCompany, invoice: Invoice): JournalEntry {
  const { arId, vatId } = getControlAccountIds(client);
  const lines: JournalLine[] = [];
  let totalAr = 0;
  let totalVat = 0;

  for (const item of invoice.lines) {
    const comp = computeLineAmounts(item.quantity, item.unitPrice, item.taxCode, client.vatRegistered, false);
    totalAr = round2(totalAr + comp.gross);
    totalVat = round2(totalVat + comp.vatClaimable);
    lines.push({
      id: uid('jl'),
      accountId: item.accountId,
      description: `${invoice.number} · ${item.description}`,
      debit: 0,
      credit: comp.net,
      taxCode: item.taxCode,
      taxAmount: comp.vatClaimable,
    });
  }

  if (totalVat > 0) {
    lines.push({
      id: uid('jl'),
      accountId: vatId,
      description: `Output VAT on ${invoice.number}`,
      debit: 0,
      credit: totalVat,
    });
  }

  lines.unshift({
    id: uid('jl'),
    accountId: arId,
    description: `AR · ${invoice.customerName} (${invoice.number})`,
    debit: totalAr,
    credit: 0,
  });

  return {
    id: uid('je'),
    clientId: client.id,
    date: invoice.issueDate,
    reference: invoice.number,
    memo: `Tax Invoice to ${invoice.customerName}`,
    source: 'INVOICE',
    sourceId: invoice.id,
    lines,
    postedAt: new Date().toISOString(),
  };
}

export function buildPaymentInJournal(
  client: ClientCompany,
  invoice: Invoice,
  amount: number,
  date: string,
  bankAccountId: string
): JournalEntry {
  const { arId } = getControlAccountIds(client);
  const bankAcc = client.bankAccounts.find((b) => b.id === bankAccountId) || client.bankAccounts[0];

  return {
    id: uid('je'),
    clientId: client.id,
    date,
    reference: `RCPT-${invoice.number}`,
    memo: `Payment received from ${invoice.customerName} for ${invoice.number}`,
    source: 'PAYMENT_IN',
    sourceId: invoice.id,
    postedAt: new Date().toISOString(),
    lines: [
      {
        id: uid('jl'),
        accountId: bankAcc.accountId,
        description: `Deposit · ${invoice.customerName}`,
        debit: round2(amount),
        credit: 0,
      },
      {
        id: uid('jl'),
        accountId: arId,
        description: `Settle ${invoice.number}`,
        debit: 0,
        credit: round2(amount),
      },
    ],
  };
}

export function buildBillJournal(client: ClientCompany, bill: Bill): JournalEntry {
  const { apId, vatId } = getControlAccountIds(client);
  const lines: JournalLine[] = [];
  let totalAp = 0;
  let totalInputVat = 0;

  for (const item of bill.lines) {
    const comp = computeLineAmounts(item.quantity, item.unitPrice, item.taxCode, client.vatRegistered, true);
    totalAp = round2(totalAp + comp.gross);
    totalInputVat = round2(totalInputVat + comp.vatClaimable);
    lines.push({
      id: uid('jl'),
      accountId: item.accountId,
      description: `${bill.supplierName} · ${item.description}`,
      debit: comp.net,
      credit: 0,
      taxCode: item.taxCode,
      taxAmount: comp.vatDenied > 0 ? -comp.vatDenied : -comp.vatClaimable,
    });
  }

  if (totalInputVat > 0) {
    lines.push({
      id: uid('jl'),
      accountId: vatId,
      description: `Input VAT on ${bill.number}`,
      debit: totalInputVat,
      credit: 0,
    });
  }

  lines.push({
    id: uid('jl'),
    accountId: apId,
    description: `AP · ${bill.supplierName} (${bill.number})`,
    debit: 0,
    credit: totalAp,
  });

  return {
    id: uid('je'),
    clientId: client.id,
    date: bill.issueDate,
    reference: bill.number,
    memo: `Supplier Bill from ${bill.supplierName}`,
    source: 'BILL',
    sourceId: bill.id,
    lines,
    postedAt: new Date().toISOString(),
  };
}

export function buildPaymentOutJournal(
  client: ClientCompany,
  bill: Bill,
  amount: number,
  date: string,
  bankAccountId: string
): JournalEntry {
  const { apId } = getControlAccountIds(client);
  const bankAcc = client.bankAccounts.find((b) => b.id === bankAccountId) || client.bankAccounts[0];

  return {
    id: uid('je'),
    clientId: client.id,
    date,
    reference: `PAY-${bill.number}`,
    memo: `Paid supplier ${bill.supplierName} (${bill.number})`,
    source: 'PAYMENT_OUT',
    sourceId: bill.id,
    postedAt: new Date().toISOString(),
    lines: [
      {
        id: uid('jl'),
        accountId: apId,
        description: `Settle ${bill.supplierName}`,
        debit: round2(amount),
        credit: 0,
      },
      {
        id: uid('jl'),
        accountId: bankAcc.accountId,
        description: `EFT to ${bill.supplierName}`,
        debit: 0,
        credit: round2(amount),
      },
    ],
  };
}

export function buildBankFeedJournal(
  client: ClientCompany,
  tx: BankTransaction,
  accountId: string,
  taxCode: TaxCode
): JournalEntry {
  const { vatId } = getControlAccountIds(client);
  const bankAcc = client.bankAccounts.find((b) => b.id === tx.bankAccountId) || client.bankAccounts[0];
  const gross = Math.abs(tx.amount);
  const { expenseOrIncomeAmount, vatClaimable, vatDenied } = splitInclusiveAmount(
    gross,
    taxCode,
    client.vatRegistered
  );
  const isMoneyIn = tx.amount > 0;
  const lines: JournalLine[] = [];

  if (isMoneyIn) {
    lines.push({
      id: uid('jl'),
      accountId: bankAcc.accountId,
      description: tx.description,
      debit: round2(gross),
      credit: 0,
    });
    lines.push({
      id: uid('jl'),
      accountId,
      description: tx.description,
      debit: 0,
      credit: expenseOrIncomeAmount,
      taxCode,
      taxAmount: vatClaimable,
    });
    if (vatClaimable > 0) {
      lines.push({
        id: uid('jl'),
        accountId: vatId,
        description: `Output VAT · ${tx.reference}`,
        debit: 0,
        credit: vatClaimable,
      });
    }
  } else {
    lines.push({
      id: uid('jl'),
      accountId,
      description: tx.description,
      debit: expenseOrIncomeAmount,
      credit: 0,
      taxCode,
      taxAmount: vatDenied > 0 ? -vatDenied : -vatClaimable,
    });
    if (vatClaimable > 0) {
      lines.push({
        id: uid('jl'),
        accountId: vatId,
        description: `Input VAT · ${tx.reference}`,
        debit: vatClaimable,
        credit: 0,
      });
    }
    lines.push({
      id: uid('jl'),
      accountId: bankAcc.accountId,
      description: tx.description,
      debit: 0,
      credit: round2(gross),
    });
  }

  return {
    id: uid('je'),
    clientId: client.id,
    date: tx.date,
    reference: tx.reference,
    memo: `Bank Feed · ${tx.description}`,
    source: 'BANK_FEED',
    sourceId: tx.id,
    lines,
    postedAt: new Date().toISOString(),
  };
}

export function buildSplitBankFeedJournal(
  client: ClientCompany,
  tx: BankTransaction,
  splits: BankSplitLine[]
): JournalEntry {
  const { vatId } = getControlAccountIds(client);
  const bankAcc = client.bankAccounts.find((b) => b.id === tx.bankAccountId) || client.bankAccounts[0];
  const gross = Math.abs(tx.amount);
  const isMoneyIn = tx.amount > 0;
  const lines: JournalLine[] = [];
  let totalVat = 0;

  for (const s of splits) {
    const { expenseOrIncomeAmount, vatClaimable, vatDenied } = splitInclusiveAmount(
      s.amount,
      s.taxCode,
      client.vatRegistered
    );
    totalVat = round2(totalVat + vatClaimable);

    if (isMoneyIn) {
      lines.push({
        id: uid('jl'),
        accountId: s.accountId,
        description: s.memo || tx.description,
        debit: 0,
        credit: expenseOrIncomeAmount,
        taxCode: s.taxCode,
        taxAmount: vatClaimable,
      });
    } else {
      lines.push({
        id: uid('jl'),
        accountId: s.accountId,
        description: s.memo || tx.description,
        debit: expenseOrIncomeAmount,
        credit: 0,
        taxCode: s.taxCode,
        taxAmount: vatDenied > 0 ? -vatDenied : -vatClaimable,
      });
    }
  }

  if (totalVat > 0) {
    lines.push({
      id: uid('jl'),
      accountId: vatId,
      description: `${isMoneyIn ? 'Output' : 'Input'} VAT (Split) · ${tx.reference}`,
      debit: isMoneyIn ? 0 : totalVat,
      credit: isMoneyIn ? totalVat : 0,
    });
  }

  lines.push({
    id: uid('jl'),
    accountId: bankAcc.accountId,
    description: tx.description,
    debit: isMoneyIn ? round2(gross) : 0,
    credit: isMoneyIn ? 0 : round2(gross),
  });

  return {
    id: uid('je'),
    clientId: client.id,
    date: tx.date,
    reference: tx.reference,
    memo: `Split Bank Feed · ${tx.description}`,
    source: 'BANK_FEED',
    sourceId: tx.id,
    lines,
    postedAt: new Date().toISOString(),
  };
}

/**
 * Pure Double-Entry Accounting Snapshot Calculator.
 * Derives Trial Balance, P&L, Balance Sheet, Bank Balances, Monthly Series, and Live VAT201/TVA Return
 * directly from posted JournalEntries.
 */
export function computeLedgerSnapshot(
  client: ClientCompany,
  journals: JournalEntry[]
): LedgerSnapshot {
  const clientJournals = journals.filter((j) => j.clientId === client.id);
  const debitTotals: Record<string, number> = {};
  const creditTotals: Record<string, number> = {};

  for (const acc of client.accounts) {
    debitTotals[acc.id] = 0;
    creditTotals[acc.id] = 0;
  }

  // VAT audit accumulators
  let standardRatedSalesIncl = 0;
  let standardRatedSalesExcl = 0;
  let zeroRatedSales = 0;
  let exemptSales = 0;
  let outputVat = 0;
  let standardPurchasesExcl = 0;
  let inputVat = 0;
  let deniedInputVatCount = 0;
  let deniedInputVatAmount = 0;
  const auditLines: LedgerSnapshot['vatSummary']['auditLines'] = [];

  // Monthly buckets (last 6 months of 2026: Jul..Dec)
  const monthKeys = ['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12'];
  const monthLabels: Record<string, string> = {
    '2026-07': 'Jul',
    '2026-08': 'Aug',
    '2026-09': 'Sep',
    '2026-10': 'Oct',
    '2026-11': 'Nov',
    '2026-12': 'Dec',
  };
  const monthlyAgg: Record<string, { income: number; expenses: number }> = {};
  for (const mk of monthKeys) monthlyAgg[mk] = { income: 0, expenses: 0 };

  const accMap: Record<string, Account> = {};
  for (const a of client.accounts) accMap[a.id] = a;

  let rolling12MonthTurnover = 0;

  for (const je of clientJournals) {
    const mk = je.date.slice(0, 7);

    for (const line of je.lines) {
      debitTotals[line.accountId] = round2((debitTotals[line.accountId] || 0) + line.debit);
      creditTotals[line.accountId] = round2((creditTotals[line.accountId] || 0) + line.credit);

      const acc = accMap[line.accountId];
      if (!acc) continue;

      if (acc.type === 'INCOME') {
        const netInc = round2(line.credit - line.debit);
        rolling12MonthTurnover = round2(rolling12MonthTurnover + netInc);
        if (monthlyAgg[mk]) {
          monthlyAgg[mk].income = round2(monthlyAgg[mk].income + netInc);
        }
      } else if (acc.type === 'EXPENSE') {
        const netExp = round2(line.debit - line.credit);
        if (monthlyAgg[mk]) {
          monthlyAgg[mk].expenses = round2(monthlyAgg[mk].expenses + netExp);
        }
      }

      // VAT audit tracking (on lines tagged with taxCode)
      if (line.taxCode && client.vatRegistered) {
        if (acc.type === 'INCOME' && line.credit > 0) {
          const vat = Math.max(0, line.taxAmount || 0);
          if (line.taxCode === 'STANDARD_15' || line.taxCode === 'DRC_TVA_16') {
            standardRatedSalesExcl = round2(standardRatedSalesExcl + line.credit);
            standardRatedSalesIncl = round2(standardRatedSalesIncl + line.credit + vat);
            outputVat = round2(outputVat + vat);
            auditLines.push({
              date: je.date,
              reference: je.reference,
              description: line.description || je.memo,
              taxCode: line.taxCode,
              netAmount: line.credit,
              vatAmount: vat,
              direction: 'OUTPUT',
            });
          } else if (line.taxCode === 'ZERO_RATED') {
            zeroRatedSales = round2(zeroRatedSales + line.credit);
            auditLines.push({
              date: je.date,
              reference: je.reference,
              description: line.description || je.memo,
              taxCode: line.taxCode,
              netAmount: line.credit,
              vatAmount: 0,
              direction: 'ZERO_EXEMPT',
            });
          } else if (line.taxCode === 'EXEMPT' || line.taxCode === 'DRC_EXEMPT') {
            exemptSales = round2(exemptSales + line.credit);
            auditLines.push({
              date: je.date,
              reference: je.reference,
              description: line.description || je.memo,
              taxCode: line.taxCode,
              netAmount: line.credit,
              vatAmount: 0,
              direction: 'ZERO_EXEMPT',
            });
          }
        } else if ((acc.type === 'EXPENSE' || acc.type === 'ASSET') && line.debit > 0) {
          if (line.taxCode === 'STANDARD_15' || line.taxCode === 'DRC_TVA_16') {
            const vat = Math.abs(line.taxAmount || 0);
            standardPurchasesExcl = round2(standardPurchasesExcl + line.debit);
            inputVat = round2(inputVat + vat);
            auditLines.push({
              date: je.date,
              reference: je.reference,
              description: line.description || je.memo,
              taxCode: line.taxCode,
              netAmount: line.debit,
              vatAmount: vat,
              direction: 'INPUT',
            });
          } else if (line.taxCode === 'DENIED_INPUT') {
            const denied = Math.abs(line.taxAmount || 0);
            deniedInputVatCount += 1;
            deniedInputVatAmount = round2(deniedInputVatAmount + denied);
            auditLines.push({
              date: je.date,
              reference: je.reference,
              description: line.description || je.memo,
              taxCode: line.taxCode,
              netAmount: line.debit,
              vatAmount: denied,
              direction: 'DENIED',
            });
          }
        }
      }
    }
  }

  const accountBalances: Record<string, number> = {};
  const trialBalance: LedgerSnapshot['trialBalance'] = [];
  let totalDebits = 0;
  let totalCredits = 0;

  let incomeTotal = 0;
  let cogsTotal = 0;
  let expenseTotal = 0;
  let assetsTotal = 0;
  let liabilitiesTotal = 0;
  let equityBaseTotal = 0;

  for (const acc of client.accounts) {
    const td = round2(debitTotals[acc.id] || 0);
    const tc = round2(creditTotals[acc.id] || 0);
    const diff = round2(td - tc);
    const debitBalance = diff > 0 ? diff : 0;
    const creditBalance = diff < 0 ? Math.abs(diff) : 0;

    // Normal balance: Assets & Expenses are positive on Debit; Liabilities, Equity, Income positive on Credit
    const isDebitNormal = acc.type === 'ASSET' || acc.type === 'EXPENSE';
    const netNormal = isDebitNormal ? diff : -diff;
    accountBalances[acc.id] = netNormal;

    totalDebits = round2(totalDebits + debitBalance);
    totalCredits = round2(totalCredits + creditBalance);

    if (td > 0 || tc > 0) {
      trialBalance.push({
        account: acc,
        totalDebit: td,
        totalCredit: tc,
        debitBalance,
        creditBalance,
        netNormal,
      });
    }

    if (acc.type === 'INCOME') incomeTotal = round2(incomeTotal + netNormal);
    if (acc.type === 'EXPENSE') {
      if (acc.subType.toLowerCase().includes('cost of sales') || acc.subType.toLowerCase().includes('achats')) {
        cogsTotal = round2(cogsTotal + netNormal);
      } else {
        expenseTotal = round2(expenseTotal + netNormal);
      }
    }
    if (acc.type === 'ASSET') assetsTotal = round2(assetsTotal + netNormal);
    if (acc.type === 'LIABILITY') liabilitiesTotal = round2(liabilitiesTotal + netNormal);
    if (acc.type === 'EQUITY') equityBaseTotal = round2(equityBaseTotal + netNormal);
  }

  const grossProfit = round2(incomeTotal - cogsTotal);
  const netProfit = round2(grossProfit - expenseTotal);
  const equityTotalWithProfit = round2(equityBaseTotal + netProfit);

  const bankBalances: Record<string, number> = {};
  let cashTotal = 0;
  for (const b of client.bankAccounts) {
    const bal = accountBalances[b.accountId] || 0;
    bankBalances[b.id] = bal;
    cashTotal = round2(cashTotal + bal);
  }

  const { arId, apId } = getControlAccountIds(client);
  const arControlBalance = accountBalances[arId] || 0;
  const apControlBalance = accountBalances[apId] || 0;

  const monthlySeries = monthKeys.map((mk) => ({
    month: monthLabels[mk],
    income: monthlyAgg[mk].income,
    expenses: monthlyAgg[mk].expenses,
    net: round2(monthlyAgg[mk].income - monthlyAgg[mk].expenses),
  }));

  return {
    accountBalances,
    trialBalance,
    totalDebits,
    totalCredits,
    isBalanced: Math.abs(totalDebits - totalCredits) < 0.02,
    incomeTotal,
    cogsTotal,
    expenseTotal,
    grossProfit,
    netProfit,
    assetsTotal,
    liabilitiesTotal,
    equityTotalWithProfit,
    bankBalances,
    cashTotal,
    arControlBalance,
    apControlBalance,
    vatSummary: {
      standardRatedSalesIncl,
      standardRatedSalesExcl,
      zeroRatedSales,
      exemptSales,
      outputVat,
      standardPurchasesExcl,
      inputVat,
      deniedInputVatCount,
      deniedInputVatAmount,
      netVatPayable: round2(outputVat - inputVat),
      auditLines: auditLines.sort((a, b) => b.date.localeCompare(a.date)),
    },
    rolling12MonthTurnover,
    monthlySeries,
  };
}
