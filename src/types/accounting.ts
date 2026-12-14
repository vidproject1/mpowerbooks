export type CountryCode = 'ZA' | 'CD'; // South Africa | DR Congo
export type AccountingFramework = 'IFRS_SME' | 'SYSCOHADA';
export type CurrencyCode = 'ZAR' | 'USD' | 'CDF';
export type AppMode = 'PRACTICE' | 'CLIENT';

export interface LocalUser {
  id: string;
  fullName: string;
  title: string;
  email: string;
  password: string; // Lightweight local prototype credential
  firmName: string;
  defaultCountry: CountryCode;
  createdAt: string;
}

export type AccountType = 'ASSET' | 'LIABILITY' | 'EQUITY' | 'INCOME' | 'EXPENSE';

export type TaxCode =
  | 'STANDARD_15'     // ZA 15% Standard VAT (Box 1 / Box 14)
  | 'ZERO_RATED'      // ZA 0% Zero-rated (fuel, exports, basic foodstuffs)
  | 'EXEMPT'          // ZA Exempt (interest, bank charges exempt portion, residential rent)
  | 'DENIED_INPUT'    // ZA Input VAT Denied under s17(2) (entertainment, passenger vehicles)
  | 'OUT_OF_SCOPE'    // Non-VAT / Payroll / Owner drawings
  | 'DRC_TVA_16'      // DRC 16% TVA (DGI)
  | 'DRC_EXEMPT';     // DRC Exempt

export interface Account {
  id: string;
  code: string;
  name: string;
  type: AccountType;
  subType: string;
  defaultTaxCode: TaxCode;
  isBank?: boolean;
  isSystem?: boolean; // Control accounts: AR, AP, VAT Control, Retained Earnings
  description?: string;
}

export interface BankAccount {
  id: string;
  accountId: string; // Links to COA asset account (e.g., 1100)
  bankName: string;  // FNB, Standard Bank, Nedbank, Absa, Rawbank
  accountNumberMasked: string;
  accountType: string;
  currency: CurrencyCode;
  lastSynced: string;
}

export interface JournalLine {
  id: string;
  accountId: string;
  description?: string;
  debit: number;
  credit: number;
  taxCode?: TaxCode;
  taxAmount?: number; // Output (+) or Input (-) VAT portion for audit drill-down
}

export type JournalSource =
  | 'OPENING'
  | 'INVOICE'
  | 'PAYMENT_IN'
  | 'BILL'
  | 'PAYMENT_OUT'
  | 'BANK_FEED'
  | 'MANUAL';

export interface JournalEntry {
  id: string;
  clientId: string;
  date: string; // YYYY-MM-DD
  reference: string;
  memo: string;
  source: JournalSource;
  sourceId?: string;
  lines: JournalLine[];
  postedAt: string;
}

export interface LineItem {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number; // Exclusive of VAT
  accountId: string;
  taxCode: TaxCode;
}

export type InvoiceStatus = 'DRAFT' | 'SENT' | 'PARTIAL' | 'PAID' | 'OVERDUE';
export type DocumentKind = 'INVOICE' | 'QUOTE';

export interface Customer {
  id: string;
  name: string;
  email: string;
  phone: string;
  vatNumber?: string;
  address: string;
  city: string;
}

export interface Invoice {
  id: string;
  clientId: string;
  kind: DocumentKind;
  number: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  customerVatNumber?: string;
  customerAddress: string;
  issueDate: string;
  dueDate: string;
  status: InvoiceStatus;
  lines: LineItem[];
  notes?: string;
  amountPaid: number;
  paidDate?: string;
  bankAccountId?: string;
}

export type BillStatus = 'UNPAID' | 'PAID' | 'OVERDUE';

export interface Bill {
  id: string;
  clientId: string;
  number: string;
  supplierName: string;
  supplierVatNumber?: string;
  issueDate: string;
  dueDate: string;
  status: BillStatus;
  lines: LineItem[];
  notes?: string;
  receiptAttached?: boolean;
  receiptFileName?: string;
  paidDate?: string;
  bankAccountId?: string;
}

export type BankTxStatus = 'UNRECONCILED' | 'MATCHED' | 'CATEGORIZED' | 'QUERIED';

export interface BankSplitLine {
  id: string;
  accountId: string;
  taxCode: TaxCode;
  amount: number; // Positive magnitude matching total tx abs(amount)
  memo: string;
}

export interface BankTransaction {
  id: string;
  clientId: string;
  bankAccountId: string;
  date: string;
  description: string;
  reference: string;
  amount: number; // Positive = money in, Negative = money out
  status: BankTxStatus;
  matchedInvoiceId?: string;
  matchedBillId?: string;
  accountId?: string;
  taxCode?: TaxCode;
  splits?: BankSplitLine[];
  ruleAppliedId?: string;
  queryNote?: string;
  clientReply?: string;
  clientReplyAt?: string;
  journalId?: string;
}

export interface BankRule {
  id: string;
  clientId: string;
  name: string;
  matchText: string; // Case-insensitive substring on description
  direction: 'ANY' | 'IN' | 'OUT';
  accountId: string;
  taxCode: TaxCode;
  autoApply: boolean;
  hitCount: number;
}

export interface ComplianceTask {
  id: string;
  clientId: string;
  authority: 'SARS' | 'CIPC' | 'DGI' | 'CNSS';
  formCode: string; // e.g. VAT201, EMP201, IRP6, CIPC-AR, TVA-MENSUEL
  title: string;
  periodLabel: string;
  dueDate: string;
  status: 'UPCOMING' | 'READY' | 'FILED' | 'OVERDUE';
  estimatedAmount?: number;
  filedAt?: string;
}

export interface VatReturnFiling {
  id: string;
  clientId: string;
  periodLabel: string;
  startDate: string;
  endDate: string;
  dueDate: string;
  status: 'OPEN' | 'FILED';
  filedAt?: string;
  netPayableAtFiling?: number;
}

export interface ClientCompany {
  id: string;
  name: string;
  tradingName: string;
  registrationNumber: string; // CIPC e.g. 2021/482910/07 or RCCM
  country: CountryCode;
  framework: AccountingFramework;
  currency: CurrencyCode;
  industry: string;
  vatRegistered: boolean;
  vatNumber?: string;
  vatCategory?: 'A' | 'B' | 'C' | 'DRC_MONTHLY';
  payeNumber?: string;
  financialYearEndMonth: number; // e.g., 2 = February (standard SA)
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  address: string;
  bankDetailsForInvoices: string;
  accounts: Account[];
  bankAccounts: BankAccount[];
  customers: Customer[];
}

export interface LedgerSnapshot {
  accountBalances: Record<string, number>; // Normal-balance signed or raw debit-credit; we'll compute both cleanly
  trialBalance: Array<{
    account: Account;
    totalDebit: number;
    totalCredit: number;
    debitBalance: number;
    creditBalance: number;
    netNormal: number;
  }>;
  totalDebits: number;
  totalCredits: number;
  isBalanced: boolean;
  incomeTotal: number;
  cogsTotal: number;
  expenseTotal: number;
  grossProfit: number;
  netProfit: number;
  assetsTotal: number;
  liabilitiesTotal: number;
  equityTotalWithProfit: number;
  bankBalances: Record<string, number>; // bankAccountId -> current balance
  cashTotal: number;
  arControlBalance: number;
  apControlBalance: number;
  vatSummary: {
    standardRatedSalesIncl: number;
    standardRatedSalesExcl: number;
    zeroRatedSales: number;
    exemptSales: number;
    outputVat: number;
    standardPurchasesExcl: number;
    inputVat: number;
    deniedInputVatCount: number;
    deniedInputVatAmount: number;
    netVatPayable: number; // + = payable to SARS/DGI, - = refundable
    auditLines: Array<{
      date: string;
      reference: string;
      description: string;
      taxCode: TaxCode;
      netAmount: number;
      vatAmount: number;
      direction: 'OUTPUT' | 'INPUT' | 'DENIED' | 'ZERO_EXEMPT';
    }>;
  };
  rolling12MonthTurnover: number;
  monthlySeries: Array<{
    month: string;
    income: number;
    expenses: number;
    net: number;
  }>;
}
