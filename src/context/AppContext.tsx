import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  Account,
  AppMode,
  BankRule,
  BankSplitLine,
  BankTransaction,
  Bill,
  ClientCompany,
  CountryCode,
  Invoice,
  JournalEntry,
  LedgerSnapshot,
  LocalUser,
  TaxCode,
} from '../types/accounting';
import { AppDatabase, createEmptyDatabase } from '../data/seedData';
import {
  buildBankFeedJournal,
  buildBillJournal,
  buildInvoiceJournal,
  buildPaymentInJournal,
  buildPaymentOutJournal,
  buildSplitBankFeedJournal,
  computeDocumentTotals,
  computeLedgerSnapshot,
} from '../engine/ledgerEngine';
import { createSouthAfricaCOA, createSyscohadaCOA } from '../engine/coaTemplates';
import { round2, TODAY_ISO, uid } from '../utils/formatters';
import { Lang } from '../utils/i18n';

const STORAGE_KEY = 'mpowerbooks_local_db_v2';
const TOUR_KEY = 'mpowerbooks_tour_seen_v1';

export type NavTab =
  | 'practice'
  | 'dashboard'
  | 'bank'
  | 'invoices'
  | 'bills'
  | 'tax'
  | 'reports'
  | 'queries';

export interface ToastMessage {
  id: string;
  title: string;
  detail?: string;
  tone?: 'success' | 'info' | 'warning';
}

export interface NewClientInput {
  name: string;
  tradingName: string;
  registrationNumber: string;
  country: CountryCode;
  industry: string;
  vatRegistered: boolean;
  vatNumber?: string;
  bankName: string;
  openingBalance: number;
  contactName: string;
  contactEmail: string;
}

export interface RegisterInput {
  fullName: string;
  title: string;
  email: string;
  password: string;
  firmName: string;
  defaultCountry: CountryCode;
  firstClient?: NewClientInput;
}

interface AppContextValue {
  db: AppDatabase;
  dbReady: boolean;
  dbPath: string | null;
  currentUser: LocalUser | null;
  mode: AppMode;
  setMode: (m: AppMode) => void;
  lang: Lang;
  setLang: (l: Lang) => void;
  showTour: boolean;
  setShowTour: (v: boolean) => void;
  dismissTour: () => void;
  activeClientId: string;
  setActiveClientId: (id: string) => void;
  activeClient: ClientCompany | null;
  activeTab: NavTab;
  setActiveTab: (t: NavTab) => void;
  snapshot: LedgerSnapshot | null;
  allSnapshots: Record<string, LedgerSnapshot>;
  commandOpen: boolean;
  setCommandOpen: (v: boolean) => void;
  toasts: ToastMessage[];
  pushToast: (title: string, detail?: string, tone?: ToastMessage['tone']) => void;

  // Auth & Local DB Actions
  registerAccount: (input: RegisterInput) => { ok: boolean; error?: string };
  signIn: (email: string, password: string) => { ok: boolean; error?: string };
  signOut: () => void;
  resetLocalDatabase: () => void;

  // Accounting & Practice Actions
  onboardClient: (input: NewClientInput) => void;
  createInvoice: (payload: Omit<Invoice, 'id' | 'clientId'>) => Invoice | null;
  convertQuoteToInvoice: (quoteId: string) => void;
  recordInvoicePayment: (invoiceId: string, amount: number, date: string, bankAccountId: string) => void;
  createBill: (payload: Omit<Bill, 'id' | 'clientId'>) => Bill | null;
  markBillPaid: (billId: string, date: string, bankAccountId: string) => void;

  // Bank Feed Actions
  categorizeBankTx: (
    txId: string,
    accountId: string,
    taxCode: TaxCode,
    createRule?: { name: string; matchText: string }
  ) => void;
  splitBankTx: (txId: string, splits: BankSplitLine[]) => void;
  matchBankTxToInvoice: (txId: string, invoiceId: string) => void;
  approveAllSuggestedMatches: (
    items: Array<
      | { txId: string; kind: 'INVOICE'; invoiceId: string }
      | { txId: string; kind: 'RULE'; accountId: string; taxCode: TaxCode; ruleId: string }
    >
  ) => void;
  askClientAboutTx: (txId: string, note: string) => void;
  replyToQueryAsClient: (txId: string, reply: string) => void;
  importBankCsvRows: (
    rows: Array<{ date: string; description: string; reference: string; amount: number }>,
    bankAccountId: string
  ) => number;
  addBankRule: (rule: Omit<BankRule, 'id' | 'clientId' | 'hitCount'>) => void;

  // Ledger & Tax Actions
  postManualJournal: (payload: {
    date: string;
    reference: string;
    memo: string;
    lines: Array<{ accountId: string; description: string; debit: number; credit: number }>;
  }) => { ok: boolean; error?: string };
  addAccountToCoa: (acc: Omit<Account, 'id'>) => void;
  fileVatReturn: (filingId: string) => void;
  markComplianceFiled: (taskId: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function loadFromLocalStorage(): AppDatabase {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppDatabase;
      if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.clients)) {
        return parsed;
      }
    }
  } catch {
    // ignore corrupted storage
  }
  return createEmptyDatabase();
}

function buildClientEntityPayload(input: NewClientInput): {
  client: ClientCompany;
  openingJournal: JournalEntry | null;
  complianceTaskId: string;
  vatFiling: {
    id: string;
    clientId: string;
    periodLabel: string;
    startDate: string;
    endDate: string;
    dueDate: string;
    status: 'OPEN';
  } | null;
} {
  const isDrc = input.country === 'CD';
  const clientId = uid('cli');
  const bankAccId = uid('ba');
  const accounts = isDrc
    ? createSyscohadaCOA()
    : createSouthAfricaCOA('1100', input.bankName || 'Business Cheque Account');
  const bankLedgerAccountId = isDrc ? '5210' : '1100';
  const eqId = isDrc ? '1010' : '3000';

  const client: ClientCompany = {
    id: clientId,
    name: input.name,
    tradingName: input.tradingName || input.name,
    registrationNumber: input.registrationNumber || (isDrc ? 'RCCM-PENDING' : 'CIPC-PENDING'),
    country: input.country,
    framework: isDrc ? 'SYSCOHADA' : 'IFRS_SME',
    currency: isDrc ? 'USD' : 'ZAR',
    industry: input.industry || 'General Business',
    vatRegistered: input.vatRegistered,
    vatNumber: input.vatRegistered ? input.vatNumber || undefined : undefined,
    vatCategory: input.vatRegistered ? (isDrc ? 'DRC_MONTHLY' : 'B') : undefined,
    financialYearEndMonth: isDrc ? 12 : 2,
    contactName: input.contactName || 'Director',
    contactEmail: input.contactEmail || '',
    contactPhone: '',
    address: isDrc ? 'DR Congo' : 'South Africa',
    bankDetailsForInvoices: `${input.bankName || 'Business Bank'} · Ref: Invoice No.`,
    accounts,
    bankAccounts: [
      {
        id: bankAccId,
        accountId: bankLedgerAccountId,
        bankName: input.bankName || (isDrc ? 'Primary Bank (USD)' : 'Primary Business Cheque'),
        accountNumberMasked: '•••• 0001',
        accountType: 'Business Current',
        currency: isDrc ? 'USD' : 'ZAR',
        lastSynced: 'Local ledger ready',
      },
    ],
    customers: [],
  };

  let openingJournal: JournalEntry | null = null;
  if (input.openingBalance > 0) {
    openingJournal = {
      id: uid('je'),
      clientId,
      date: TODAY_ISO,
      reference: 'OPEN-INIT',
      memo: 'Opening Bank Capital Balance',
      source: 'OPENING',
      postedAt: new Date().toISOString(),
      lines: [
        { id: uid('jl'), accountId: bankLedgerAccountId, description: 'Opening Bank', debit: round2(input.openingBalance), credit: 0 },
        { id: uid('jl'), accountId: eqId, description: 'Initial Capital', debit: 0, credit: round2(input.openingBalance) },
      ],
    };
  }

  const vatFiling = input.vatRegistered
    ? {
        id: uid('vf'),
        clientId,
        periodLabel: isDrc ? 'Current Month (DGI TVA)' : 'Current VAT201 Period',
        startDate: '2026-12-01',
        endDate: '2026-12-31',
        dueDate: '2027-01-25',
        status: 'OPEN' as const,
      }
    : null;

  return {
    client,
    openingJournal,
    complianceTaskId: uid('cmp'),
    vatFiling,
  };
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [db, setDb] = useState<AppDatabase>(loadFromLocalStorage);
  const [dbReady, setDbReady] = useState<boolean>(() => !window.electronAPI?.dbLoad);
  const [dbPath, setDbPath] = useState<string | null>(null);
  const [mode, setModeState] = useState<AppMode>('PRACTICE');
  const [lang, setLang] = useState<Lang>('en');
  const [showTour, setShowTour] = useState<boolean>(false);
  const [activeClientId, setActiveClientId] = useState<string>(() => loadFromLocalStorage().clients[0]?.id || '');
  const [activeTab, setActiveTab] = useState<NavTab>('practice');
  const [commandOpen, setCommandOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Hydrate from Electron local file DB on startup
  useEffect(() => {
    let mounted = true;
    async function initElectronDb() {
      if (!window.electronAPI?.dbLoad) {
        setDbReady(true);
        return;
      }
      const res = await window.electronAPI.dbLoad();
      if (!mounted) return;
      if (res.dbPath) setDbPath(res.dbPath);
      if (res.ok && res.data && typeof res.data === 'object') {
        const loaded = res.data as AppDatabase;
        if (Array.isArray(loaded.users) && Array.isArray(loaded.clients)) {
          setDb(loaded);
          setActiveClientId(loaded.clients[0]?.id || '');
        }
      }
      setDbReady(true);
    }
    initElectronDb();
    return () => {
      mounted = false;
    };
  }, []);

  // Persist to localStorage & Electron local file DB whenever db changes
  useEffect(() => {
    if (!dbReady) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch {
      // ignore
    }
    if (window.electronAPI?.dbSave) {
      window.electronAPI.dbSave(db).then((r) => {
        if (r?.dbPath) setDbPath(r.dbPath);
      });
    }
  }, [db, dbReady]);

  // Global Ctrl+K shortcut for Command Palette
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const currentUser = useMemo(
    () => db.users.find((u) => u.id === db.currentUserId) || null,
    [db.users, db.currentUserId]
  );

  const dismissTour = () => {
    setShowTour(false);
    try {
      localStorage.setItem(TOUR_KEY, '1');
    } catch {
      // ignore
    }
  };

  const pushToast = (title: string, detail?: string, tone: ToastMessage['tone'] = 'success') => {
    const id = uid('toast');
    setToasts((prev) => [...prev, { id, title, detail, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  };

  const setMode = (nextMode: AppMode) => {
    setModeState(nextMode);
    if (nextMode === 'CLIENT' && (activeTab === 'practice' || activeTab === 'bank' || activeTab === 'reports')) {
      setActiveTab('dashboard');
    }
  };

  const activeClient = useMemo(() => {
    if (db.clients.length === 0) return null;
    return db.clients.find((c) => c.id === activeClientId) || db.clients[0];
  }, [db.clients, activeClientId]);

  const allSnapshots = useMemo(() => {
    const map: Record<string, LedgerSnapshot> = {};
    for (const c of db.clients) {
      map[c.id] = computeLedgerSnapshot(c, db.journals);
    }
    return map;
  }, [db.clients, db.journals]);

  const snapshot = activeClient ? allSnapshots[activeClient.id] || null : null;

  const registerAccount = (input: RegisterInput) => {
    const emailClean = input.email.trim().toLowerCase();
    if (!input.fullName.trim() || !emailClean || !input.firmName.trim()) {
      return { ok: false, error: 'Please complete your name, firm/company name, and email.' };
    }
    const existing = db.users.find((u) => u.email.toLowerCase() === emailClean);
    if (existing) {
      return { ok: false, error: 'An account with this email already exists in the local database. Sign in instead.' };
    }

    const newUser: LocalUser = {
      id: uid('usr'),
      fullName: input.fullName.trim(),
      title: input.title.trim() || 'Accountant',
      email: emailClean,
      password: input.password,
      firmName: input.firmName.trim(),
      defaultCountry: input.defaultCountry,
      createdAt: new Date().toISOString(),
    };

    const newClients: ClientCompany[] = [];
    const newJournals: JournalEntry[] = [];
    const newCompliance = [...db.complianceTasks];
    const newVatFilings = [...db.vatFilings];

    if (input.firstClient && input.firstClient.name.trim()) {
      const built = buildClientEntityPayload(input.firstClient);
      newClients.push(built.client);
      if (built.openingJournal) newJournals.push(built.openingJournal);
      if (built.vatFiling) newVatFilings.push(built.vatFiling);
      const isDrc = built.client.country === 'CD';
      newCompliance.push({
        id: built.complianceTaskId,
        clientId: built.client.id,
        authority: isDrc ? 'DGI' : 'SARS',
        formCode: built.client.vatRegistered ? (isDrc ? 'TVA-16' : 'VAT201') : 'IRP6',
        title: built.client.vatRegistered
          ? isDrc
            ? 'Déclaration TVA Mensuelle (16%)'
            : 'VAT201 Return Filing'
          : 'Provisional Tax & R2.3M VAT Threshold Tracking',
        periodLabel: 'Current',
        dueDate: '2027-01-25',
        status: 'UPCOMING',
      });
    }

    setDb((prev) => ({
      ...prev,
      users: [...prev.users, newUser],
      currentUserId: newUser.id,
      firmName: newUser.firmName,
      accountantName: `${newUser.fullName}${newUser.title ? `, ${newUser.title}` : ''}`,
      clients: [...prev.clients, ...newClients],
      journals: [...prev.journals, ...newJournals],
      complianceTasks: newCompliance,
      vatFilings: newVatFilings,
    }));

    if (newClients[0]) {
      setActiveClientId(newClients[0].id);
      setActiveTab('dashboard');
    } else {
      setActiveTab('practice');
    }

    try {
      if (!localStorage.getItem(TOUR_KEY)) setShowTour(true);
    } catch {
      // ignore
    }

    pushToast('Account Created', `Welcome to MPowerBooks, ${newUser.fullName}! Saved to local database.`);
    return { ok: true };
  };

  const signIn = (email: string, password: string) => {
    const emailClean = email.trim().toLowerCase();
    const user = db.users.find((u) => u.email.toLowerCase() === emailClean);
    if (!user) {
      return { ok: false, error: 'No local account found for that email.' };
    }
    if (user.password && user.password !== password) {
      return { ok: false, error: 'Incorrect password.' };
    }
    setDb((prev) => ({
      ...prev,
      currentUserId: user.id,
      firmName: user.firmName,
      accountantName: `${user.fullName}${user.title ? `, ${user.title}` : ''}`,
    }));
    setActiveTab(db.clients.length > 0 ? 'practice' : 'practice');
    pushToast('Signed In', `Welcome back, ${user.fullName}.`);
    return { ok: true };
  };

  const signOut = () => {
    setDb((prev) => ({ ...prev, currentUserId: null }));
    pushToast('Signed Out', 'Your data remains safely stored in your local database.', 'info');
  };

  const resetLocalDatabase = () => {
    const empty = createEmptyDatabase();
    setDb(empty);
    setActiveClientId('');
    setModeState('PRACTICE');
    setActiveTab('practice');
    try {
      localStorage.removeItem(TOUR_KEY);
    } catch {
      // ignore
    }
    pushToast('Local Database Cleared', 'All local accounts and records have been reset.', 'info');
  };

  const onboardClient = (input: NewClientInput) => {
    const built = buildClientEntityPayload(input);
    const isDrc = built.client.country === 'CD';

    setDb((prev) => ({
      ...prev,
      clients: [...prev.clients, built.client],
      journals: built.openingJournal ? [...prev.journals, built.openingJournal] : prev.journals,
      vatFilings: built.vatFiling ? [...prev.vatFilings, built.vatFiling] : prev.vatFilings,
      complianceTasks: [
        ...prev.complianceTasks,
        {
          id: built.complianceTaskId,
          clientId: built.client.id,
          authority: isDrc ? 'DGI' : 'SARS',
          formCode: built.client.vatRegistered ? (isDrc ? 'TVA-16' : 'VAT201') : 'IRP6',
          title: built.client.vatRegistered
            ? isDrc
              ? 'Déclaration TVA Mensuelle (16%)'
              : 'VAT201 Return Filing'
            : 'Provisional Tax & R2.3M VAT Threshold Tracking',
          periodLabel: 'Current',
          dueDate: '2027-01-25',
          status: 'UPCOMING',
        },
      ],
    }));

    setActiveClientId(built.client.id);
    setActiveTab('dashboard');
    pushToast('Client Entity Added', `${built.client.tradingName} saved to local database.`);
  };

  const createInvoice = (payload: Omit<Invoice, 'id' | 'clientId'>): Invoice | null => {
    if (!activeClient) return null;
    const newInv: Invoice = { ...payload, id: uid('inv'), clientId: activeClient.id };
    const extraJournals: JournalEntry[] = [];
    if (newInv.kind === 'INVOICE' && newInv.status !== 'DRAFT') {
      extraJournals.push(buildInvoiceJournal(activeClient, newInv));
    }

    setDb((prev) => ({
      ...prev,
      invoices: [newInv, ...prev.invoices],
      journals: [...prev.journals, ...extraJournals],
    }));
    pushToast(
      newInv.kind === 'QUOTE' ? 'Quote created' : 'Tax Invoice issued & posted',
      `${newInv.number} for ${newInv.customerName}`
    );
    return newInv;
  };

  const convertQuoteToInvoice = (quoteId: string) => {
    if (!activeClient) return;
    const quote = db.invoices.find((i) => i.id === quoteId);
    if (!quote) return;
    const invNumber = `INV-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 8999)}`;
    const newInv: Invoice = {
      ...quote,
      id: uid('inv'),
      kind: 'INVOICE',
      number: invNumber,
      issueDate: TODAY_ISO,
      dueDate: '2026-12-28',
      status: 'SENT',
      amountPaid: 0,
    };
    const je = buildInvoiceJournal(activeClient, newInv);
    setDb((prev) => ({
      ...prev,
      invoices: [newInv, ...prev.invoices.filter((i) => i.id !== quoteId)],
      journals: [...prev.journals, je],
    }));
    pushToast('Quote converted to Tax Invoice', `${quote.number} → ${invNumber} posted to AR & VAT.`);
  };

  const recordInvoicePayment = (invoiceId: string, amount: number, date: string, bankAccountId: string) => {
    if (!activeClient) return;
    const inv = db.invoices.find((i) => i.id === invoiceId);
    if (!inv) return;
    const totals = computeDocumentTotals(inv.lines, activeClient.vatRegistered, false);
    const newPaid = round2(inv.amountPaid + amount);
    const nextStatus = newPaid >= totals.grandTotal - 0.01 ? 'PAID' : 'PARTIAL';
    const je = buildPaymentInJournal(activeClient, inv, amount, date, bankAccountId);

    setDb((prev) => ({
      ...prev,
      invoices: prev.invoices.map((i) =>
        i.id === invoiceId ? { ...i, amountPaid: newPaid, status: nextStatus, paidDate: date, bankAccountId } : i
      ),
      journals: [...prev.journals, je],
    }));
    pushToast('Payment recorded', `Settled ${inv.number} in ledger & updated bank balance.`);
  };

  const createBill = (payload: Omit<Bill, 'id' | 'clientId'>): Bill | null => {
    if (!activeClient) return null;
    const newBill: Bill = { ...payload, id: uid('bill'), clientId: activeClient.id };
    const je = buildBillJournal(activeClient, newBill);
    const extra: JournalEntry[] = [je];
    if (newBill.status === 'PAID') {
      const totals = computeDocumentTotals(newBill.lines, activeClient.vatRegistered, true);
      extra.push(
        buildPaymentOutJournal(
          activeClient,
          newBill,
          totals.grandTotal,
          newBill.paidDate || newBill.issueDate,
          newBill.bankAccountId || activeClient.bankAccounts[0].id
        )
      );
    }

    setDb((prev) => ({
      ...prev,
      bills: [newBill, ...prev.bills],
      journals: [...prev.journals, ...extra],
    }));
    pushToast('Supplier bill posted', `${newBill.supplierName} (${newBill.number}) added to AP & VAT Input.`);
    return newBill;
  };

  const markBillPaid = (billId: string, date: string, bankAccountId: string) => {
    if (!activeClient) return;
    const bill = db.bills.find((b) => b.id === billId);
    if (!bill || bill.status === 'PAID') return;
    const totals = computeDocumentTotals(bill.lines, activeClient.vatRegistered, true);
    const je = buildPaymentOutJournal(activeClient, bill, totals.grandTotal, date, bankAccountId);

    setDb((prev) => ({
      ...prev,
      bills: prev.bills.map((b) => (b.id === billId ? { ...b, status: 'PAID', paidDate: date, bankAccountId } : b)),
      journals: [...prev.journals, je],
    }));
    pushToast('Bill paid', `${bill.supplierName} settled from bank.`);
  };

  const categorizeBankTx = (
    txId: string,
    accountId: string,
    taxCode: TaxCode,
    createRule?: { name: string; matchText: string }
  ) => {
    if (!activeClient) return;
    const tx = db.bankTransactions.find((t) => t.id === txId);
    if (!tx) return;
    const client = db.clients.find((c) => c.id === tx.clientId) || activeClient;
    const je = buildBankFeedJournal(client, tx, accountId, taxCode);

    const newRules: BankRule[] = [];
    let appliedRuleId: string | undefined;
    if (createRule && createRule.matchText.trim()) {
      const ruleId = uid('rule');
      appliedRuleId = ruleId;
      newRules.push({
        id: ruleId,
        clientId: client.id,
        name: createRule.name || `Auto-code "${createRule.matchText}"`,
        matchText: createRule.matchText.trim(),
        direction: tx.amount > 0 ? 'IN' : 'OUT',
        accountId,
        taxCode,
        autoApply: true,
        hitCount: 1,
      });
    }

    setDb((prev) => ({
      ...prev,
      bankTransactions: prev.bankTransactions.map((t) =>
        t.id === txId
          ? { ...t, status: 'CATEGORIZED', accountId, taxCode, journalId: je.id, ruleAppliedId: appliedRuleId }
          : t
      ),
      bankRules: [...prev.bankRules, ...newRules],
      journals: [...prev.journals, je],
    }));
    pushToast(
      createRule ? 'Reconciled & Rule Created' : 'Transaction Reconciled',
      `${tx.description} posted to General Ledger.`
    );
  };

  const splitBankTx = (txId: string, splits: BankSplitLine[]) => {
    if (!activeClient) return;
    const tx = db.bankTransactions.find((t) => t.id === txId);
    if (!tx) return;
    const client = db.clients.find((c) => c.id === tx.clientId) || activeClient;
    const je = buildSplitBankFeedJournal(client, tx, splits);

    setDb((prev) => ({
      ...prev,
      bankTransactions: prev.bankTransactions.map((t) =>
        t.id === txId ? { ...t, status: 'CATEGORIZED', splits, journalId: je.id } : t
      ),
      journals: [...prev.journals, je],
    }));
    pushToast('Split transaction posted', `${splits.length} lines posted with per-line VAT treatment.`);
  };

  const matchBankTxToInvoice = (txId: string, invoiceId: string) => {
    if (!activeClient) return;
    const tx = db.bankTransactions.find((t) => t.id === txId);
    const inv = db.invoices.find((i) => i.id === invoiceId);
    if (!tx || !inv) return;
    const client = db.clients.find((c) => c.id === tx.clientId) || activeClient;
    const totals = computeDocumentTotals(inv.lines, client.vatRegistered, false);
    const paidAmount = Math.abs(tx.amount);
    const newPaid = round2(inv.amountPaid + paidAmount);
    const nextStatus = newPaid >= totals.grandTotal - 0.05 ? 'PAID' : 'PARTIAL';
    const je = buildPaymentInJournal(client, inv, paidAmount, tx.date, tx.bankAccountId);

    setDb((prev) => ({
      ...prev,
      bankTransactions: prev.bankTransactions.map((t) =>
        t.id === txId ? { ...t, status: 'MATCHED', matchedInvoiceId: inv.id, journalId: je.id } : t
      ),
      invoices: prev.invoices.map((i) =>
        i.id === inv.id
          ? { ...i, amountPaid: newPaid, status: nextStatus, paidDate: tx.date, bankAccountId: tx.bankAccountId }
          : i
      ),
      journals: [...prev.journals, je],
    }));
    pushToast('Matched to Invoice', `${tx.description} matched to ${inv.number}. AR & Bank updated.`);
  };

  const approveAllSuggestedMatches = (
    items: Array<
      | { txId: string; kind: 'INVOICE'; invoiceId: string }
      | { txId: string; kind: 'RULE'; accountId: string; taxCode: TaxCode; ruleId: string }
    >
  ) => {
    if (!activeClient || items.length === 0) return;

    setDb((prev) => {
      let nextTxs = [...prev.bankTransactions];
      let nextInvoices = [...prev.invoices];
      const nextJournals = [...prev.journals];
      const ruleHits: Record<string, number> = {};

      for (const item of items) {
        const tx = nextTxs.find((t) => t.id === item.txId);
        if (!tx || tx.status !== 'UNRECONCILED') continue;
        const client = prev.clients.find((c) => c.id === tx.clientId) || activeClient;

        if (item.kind === 'INVOICE') {
          const inv = nextInvoices.find((i) => i.id === item.invoiceId);
          if (!inv) continue;
          const totals = computeDocumentTotals(inv.lines, client.vatRegistered, false);
          const paidAmount = Math.abs(tx.amount);
          const newPaid = round2(inv.amountPaid + paidAmount);
          const nextStatus = newPaid >= totals.grandTotal - 0.05 ? 'PAID' : 'PARTIAL';
          const je = buildPaymentInJournal(client, inv, paidAmount, tx.date, tx.bankAccountId);
          nextJournals.push(je);
          nextTxs = nextTxs.map((t) =>
            t.id === tx.id ? { ...t, status: 'MATCHED', matchedInvoiceId: inv.id, journalId: je.id } : t
          );
          nextInvoices = nextInvoices.map((i) =>
            i.id === inv.id
              ? { ...i, amountPaid: newPaid, status: nextStatus, paidDate: tx.date, bankAccountId: tx.bankAccountId }
              : i
          );
        } else {
          const je = buildBankFeedJournal(client, tx, item.accountId, item.taxCode);
          nextJournals.push(je);
          ruleHits[item.ruleId] = (ruleHits[item.ruleId] || 0) + 1;
          nextTxs = nextTxs.map((t) =>
            t.id === tx.id
              ? {
                  ...t,
                  status: 'CATEGORIZED',
                  accountId: item.accountId,
                  taxCode: item.taxCode,
                  ruleAppliedId: item.ruleId,
                  journalId: je.id,
                }
              : t
          );
        }
      }

      return {
        ...prev,
        bankTransactions: nextTxs,
        invoices: nextInvoices,
        journals: nextJournals,
        bankRules: prev.bankRules.map((r) =>
          ruleHits[r.id] ? { ...r, hitCount: r.hitCount + ruleHits[r.id] } : r
        ),
      };
    });

    pushToast(
      'Batch Reconciliation Complete',
      `Approved and posted ${items.length} suggested match(es) to the General Ledger.`
    );
  };

  const askClientAboutTx = (txId: string, note: string) => {
    setDb((prev) => ({
      ...prev,
      bankTransactions: prev.bankTransactions.map((t) =>
        t.id === txId ? { ...t, status: 'QUERIED', queryNote: note, clientReply: undefined } : t
      ),
    }));
    pushToast('Sent to Client Inbox', 'Client can now answer this directly in Client Mode.', 'info');
  };

  const replyToQueryAsClient = (txId: string, reply: string) => {
    setDb((prev) => ({
      ...prev,
      bankTransactions: prev.bankTransactions.map((t) =>
        t.id === txId ? { ...t, clientReply: reply, clientReplyAt: 'Just now' } : t
      ),
    }));
    pushToast('Reply sent to Accountant', 'Your accountant can now finalize & code this transaction.');
  };

  const importBankCsvRows = (
    rows: Array<{ date: string; description: string; reference: string; amount: number }>,
    bankAccountId: string
  ) => {
    if (!activeClient) return 0;
    const newTxs: BankTransaction[] = rows.map((r) => ({
      id: uid('btx'),
      clientId: activeClient.id,
      bankAccountId,
      date: r.date || TODAY_ISO,
      description: r.description,
      reference: r.reference || `CSV-${Math.floor(1000 + Math.random() * 9000)}`,
      amount: round2(r.amount),
      status: 'UNRECONCILED',
    }));
    setDb((prev) => ({
      ...prev,
      bankTransactions: [...newTxs, ...prev.bankTransactions],
    }));
    pushToast('Bank CSV Imported', `${newTxs.length} statement lines added to reconciliation feed.`);
    return newTxs.length;
  };

  const addBankRule = (rule: Omit<BankRule, 'id' | 'clientId' | 'hitCount'>) => {
    if (!activeClient) return;
    setDb((prev) => ({
      ...prev,
      bankRules: [...prev.bankRules, { ...rule, id: uid('rule'), clientId: activeClient.id, hitCount: 0 }],
    }));
    pushToast('Bank Rule saved', `Future transactions matching "${rule.matchText}" will auto-suggest.`);
  };

  const postManualJournal = (payload: {
    date: string;
    reference: string;
    memo: string;
    lines: Array<{ accountId: string; description: string; debit: number; credit: number }>;
  }) => {
    if (!activeClient) return { ok: false, error: 'Select or onboard a client entity first.' };
    const totalD = round2(payload.lines.reduce((s, l) => s + (l.debit || 0), 0));
    const totalC = round2(payload.lines.reduce((s, l) => s + (l.credit || 0), 0));
    if (totalD <= 0) {
      return { ok: false, error: 'Journal must have non-zero amounts.' };
    }
    if (Math.abs(totalD - totalC) > 0.01) {
      return {
        ok: false,
        error: `Out of balance by ${Math.abs(totalD - totalC).toFixed(2)}. Debits must equal Credits.`,
      };
    }

    const je: JournalEntry = {
      id: uid('je'),
      clientId: activeClient.id,
      date: payload.date,
      reference: payload.reference || `JNL-${Math.floor(100 + Math.random() * 900)}`,
      memo: payload.memo || 'Manual Accountant Journal',
      source: 'MANUAL',
      postedAt: new Date().toISOString(),
      lines: payload.lines.map((l) => ({
        id: uid('jl'),
        accountId: l.accountId,
        description: l.description,
        debit: round2(l.debit || 0),
        credit: round2(l.credit || 0),
      })),
    };

    setDb((prev) => ({
      ...prev,
      journals: [...prev.journals, je],
    }));
    pushToast('Manual Journal Posted', `${je.reference} balanced at ${totalD.toFixed(2)}.`);
    return { ok: true };
  };

  const addAccountToCoa = (acc: Omit<Account, 'id'>) => {
    if (!activeClient) return;
    const newAcc: Account = { ...acc, id: acc.code };
    setDb((prev) => ({
      ...prev,
      clients: prev.clients.map((c) =>
        c.id === activeClient.id ? { ...c, accounts: [...c.accounts, newAcc] } : c
      ),
    }));
    pushToast('GL Account Added', `${acc.code} · ${acc.name}`);
  };

  const fileVatReturn = (filingId: string) => {
    if (!activeClient) return;
    const filing = db.vatFilings.find((f) => f.id === filingId);
    if (!filing) return;
    const snap = allSnapshots[filing.clientId];
    setDb((prev) => ({
      ...prev,
      vatFilings: prev.vatFilings.map((f) =>
        f.id === filingId
          ? {
              ...f,
              status: 'FILED',
              filedAt: TODAY_ISO,
              netPayableAtFiling: snap?.vatSummary.netVatPayable ?? 0,
            }
          : f
      ),
      complianceTasks: prev.complianceTasks.map((t) =>
        t.clientId === filing.clientId && (t.formCode === 'VAT201' || t.formCode === 'TVA-16')
          ? { ...t, status: 'FILED', filedAt: TODAY_ISO }
          : t
      ),
    }));
    pushToast(
      activeClient.country === 'CD' ? 'Déclaration TVA Marquée Déposée' : 'SARS VAT201 Marked as Filed',
      'Period locked and compliance radar updated.'
    );
  };

  const markComplianceFiled = (taskId: string) => {
    setDb((prev) => ({
      ...prev,
      complianceTasks: prev.complianceTasks.map((t) =>
        t.id === taskId ? { ...t, status: 'FILED', filedAt: TODAY_ISO } : t
      ),
    }));
    pushToast('Compliance filing recorded', 'Marked as filed with authority.');
  };

  return (
    <AppContext.Provider
      value={{
        db,
        dbReady,
        dbPath,
        currentUser,
        mode,
        setMode,
        lang,
        setLang,
        showTour,
        setShowTour,
        dismissTour,
        activeClientId,
        setActiveClientId,
        activeClient,
        activeTab,
        setActiveTab,
        snapshot,
        allSnapshots,
        commandOpen,
        setCommandOpen,
        toasts,
        pushToast,
        registerAccount,
        signIn,
        signOut,
        resetLocalDatabase,
        onboardClient,
        createInvoice,
        convertQuoteToInvoice,
        recordInvoicePayment,
        createBill,
        markBillPaid,
        categorizeBankTx,
        splitBankTx,
        matchBankTxToInvoice,
        approveAllSuggestedMatches,
        askClientAboutTx,
        replyToQueryAsClient,
        importBankCsvRows,
        addBankRule,
        postManualJournal,
        addAccountToCoa,
        fileVatReturn,
        markComplianceFiled,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}

export function useRequiredClient(): { activeClient: ClientCompany; snapshot: LedgerSnapshot } {
  const { activeClient, snapshot } = useApp();
  if (!activeClient || !snapshot) {
    throw new Error('No active client selected');
  }
  return { activeClient, snapshot };
}
