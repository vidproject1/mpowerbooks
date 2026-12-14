import {
  BankRule,
  BankTransaction,
  Bill,
  ClientCompany,
  ComplianceTask,
  Invoice,
  JournalEntry,
  LocalUser,
  VatReturnFiling,
} from '../types/accounting';

export interface AppDatabase {
  users: LocalUser[];
  currentUserId: string | null;
  firmName: string;
  accountantName: string;
  clients: ClientCompany[];
  invoices: Invoice[];
  bills: Bill[];
  bankTransactions: BankTransaction[];
  bankRules: BankRule[];
  complianceTasks: ComplianceTask[];
  vatFilings: VatReturnFiling[];
  journals: JournalEntry[];
}

/**
 * Clean, zero-placeholder local database schema.
 * Populated only from user registration and user-created entities/transactions.
 */
export function createEmptyDatabase(): AppDatabase {
  return {
    users: [],
    currentUserId: null,
    firmName: 'MPowerBooks Practice',
    accountantName: '',
    clients: [],
    invoices: [],
    bills: [],
    bankTransactions: [],
    bankRules: [],
    complianceTasks: [],
    vatFilings: [],
    journals: [],
  };
}
