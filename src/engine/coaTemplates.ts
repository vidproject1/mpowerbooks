import { Account } from '../types/accounting';

export function createSouthAfricaCOA(primaryBankCode = '1100', primaryBankName = 'FNB Business Cheque'): Account[] {
  return [
    // ASSETS
    { id: '1100', code: primaryBankCode, name: primaryBankName, type: 'ASSET', subType: 'Bank & Cash', defaultTaxCode: 'OUT_OF_SCOPE', isBank: true },
    { id: '1110', code: '1110', name: 'Call / Tax Reserve Account', type: 'ASSET', subType: 'Bank & Cash', defaultTaxCode: 'OUT_OF_SCOPE', isBank: true },
    { id: '1200', code: '1200', name: 'Accounts Receivable (Debtors Control)', type: 'ASSET', subType: 'Current Asset', defaultTaxCode: 'OUT_OF_SCOPE', isSystem: true },
    { id: '1300', code: '1300', name: 'Inventory / Stock on Hand', type: 'ASSET', subType: 'Current Asset', defaultTaxCode: 'STANDARD_15' },
    { id: '1400', code: '1400', name: 'Prepayments & Deposits', type: 'ASSET', subType: 'Current Asset', defaultTaxCode: 'OUT_OF_SCOPE' },
    { id: '1500', code: '1500', name: 'Computer & Office Equipment', type: 'ASSET', subType: 'Fixed Asset', defaultTaxCode: 'STANDARD_15' },
    { id: '1510', code: '1510', name: 'Motor Vehicles', type: 'ASSET', subType: 'Fixed Asset', defaultTaxCode: 'DENIED_INPUT' },

    // LIABILITIES
    { id: '2100', code: '2100', name: 'Accounts Payable (Creditors Control)', type: 'LIABILITY', subType: 'Current Liability', defaultTaxCode: 'OUT_OF_SCOPE', isSystem: true },
    { id: '2200', code: '2200', name: 'SARS VAT Control (Output / Input)', type: 'LIABILITY', subType: 'Tax Liability', defaultTaxCode: 'OUT_OF_SCOPE', isSystem: true },
    { id: '2210', code: '2210', name: 'SARS PAYE / UIF / SDL Payable', type: 'LIABILITY', subType: 'Tax Liability', defaultTaxCode: 'OUT_OF_SCOPE' },
    { id: '2220', code: '2220', name: 'SARS Income & Provisional Tax', type: 'LIABILITY', subType: 'Tax Liability', defaultTaxCode: 'OUT_OF_SCOPE' },
    { id: '2500', code: '2500', name: 'Shareholder / Director Loan', type: 'LIABILITY', subType: 'Non-Current Liability', defaultTaxCode: 'OUT_OF_SCOPE' },

    // EQUITY
    { id: '3000', code: '3000', name: 'Share Capital', type: 'EQUITY', subType: 'Equity', defaultTaxCode: 'OUT_OF_SCOPE' },
    { id: '3100', code: '3100', name: 'Retained Earnings', type: 'EQUITY', subType: 'Equity', defaultTaxCode: 'OUT_OF_SCOPE', isSystem: true },
    { id: '3200', code: '3200', name: 'Owner Drawings / Dividends', type: 'EQUITY', subType: 'Equity', defaultTaxCode: 'OUT_OF_SCOPE' },

    // INCOME
    { id: '4000', code: '4000', name: 'Sales & Consulting Revenue', type: 'INCOME', subType: 'Operating Revenue', defaultTaxCode: 'STANDARD_15' },
    { id: '4100', code: '4100', name: 'Retainer & Managed Services', type: 'INCOME', subType: 'Operating Revenue', defaultTaxCode: 'STANDARD_15' },
    { id: '4200', code: '4200', name: 'Export Revenue (Zero-Rated)', type: 'INCOME', subType: 'Zero-Rated Revenue', defaultTaxCode: 'ZERO_RATED' },
    { id: '4500', code: '4500', name: 'Interest Received', type: 'INCOME', subType: 'Other Income', defaultTaxCode: 'EXEMPT' },

    // EXPENSES
    { id: '5000', code: '5000', name: 'Cost of Sales & Subcontractors', type: 'EXPENSE', subType: 'Cost of Sales', defaultTaxCode: 'STANDARD_15' },
    { id: '6000', code: '6000', name: 'Salaries, Wages & Casual Labour', type: 'EXPENSE', subType: 'Payroll', defaultTaxCode: 'OUT_OF_SCOPE' },
    { id: '6100', code: '6100', name: 'Rent & Commercial Premises', type: 'EXPENSE', subType: 'Operating Expense', defaultTaxCode: 'STANDARD_15' },
    { id: '6150', code: '6150', name: 'Electricity, Water & Rates', type: 'EXPENSE', subType: 'Operating Expense', defaultTaxCode: 'STANDARD_15' },
    { id: '6200', code: '6200', name: 'Fuel & Fleet Travel (0% Zero-Rated)', type: 'EXPENSE', subType: 'Operating Expense', defaultTaxCode: 'ZERO_RATED', description: 'South African petrol & diesel are zero-rated (0% VAT)' },
    { id: '6250', code: '6250', name: 'Repairs & Maintenance', type: 'EXPENSE', subType: 'Operating Expense', defaultTaxCode: 'STANDARD_15' },
    { id: '6300', code: '6300', name: 'Software, Cloud & Subscriptions', type: 'EXPENSE', subType: 'Operating Expense', defaultTaxCode: 'STANDARD_15' },
    { id: '6350', code: '6350', name: 'Telecoms & Fibre Internet', type: 'EXPENSE', subType: 'Operating Expense', defaultTaxCode: 'STANDARD_15' },
    { id: '6400', code: '6400', name: 'Office Supplies & Stationery', type: 'EXPENSE', subType: 'Operating Expense', defaultTaxCode: 'STANDARD_15' },
    { id: '6500', code: '6500', name: 'Client Entertainment & Refreshments', type: 'EXPENSE', subType: 'Operating Expense', defaultTaxCode: 'DENIED_INPUT', description: 'SARS s17(2) denies Input VAT claims on entertainment' },
    { id: '6600', code: '6600', name: 'Accounting, Legal & CIPC Fees', type: 'EXPENSE', subType: 'Operating Expense', defaultTaxCode: 'STANDARD_15' },
    { id: '6700', code: '6700', name: 'Bank Charges & Card Merchant Fees', type: 'EXPENSE', subType: 'Operating Expense', defaultTaxCode: 'STANDARD_15' },
    { id: '6800', code: '6800', name: 'Marketing & Advertising', type: 'EXPENSE', subType: 'Operating Expense', defaultTaxCode: 'STANDARD_15' },
    { id: '6900', code: '6900', name: 'Insurance & Security', type: 'EXPENSE', subType: 'Operating Expense', defaultTaxCode: 'STANDARD_15' },
  ];
}

export function createSyscohadaCOA(): Account[] {
  return [
    // Class 5: Trésorerie & Class 4: Tiers (Assets)
    { id: '5210', code: '5210', name: 'Banques Locales (Rawbank USD)', type: 'ASSET', subType: 'Trésorerie', defaultTaxCode: 'OUT_OF_SCOPE', isBank: true },
    { id: '5710', code: '5710', name: 'Caisse Principale (Kinshasa)', type: 'ASSET', subType: 'Trésorerie', defaultTaxCode: 'OUT_OF_SCOPE', isBank: true },
    { id: '4110', code: '4110', name: 'Clients (Accounts Receivable)', type: 'ASSET', subType: 'Tiers', defaultTaxCode: 'OUT_OF_SCOPE', isSystem: true },
    { id: '2440', code: '2440', name: 'Matériel & Mobilier de Bureau', type: 'ASSET', subType: 'Immobilisations', defaultTaxCode: 'DRC_TVA_16' },

    // Class 4 & 1: Liabilities & Equity
    { id: '4010', code: '4010', name: 'Fournisseurs (Accounts Payable)', type: 'LIABILITY', subType: 'Tiers', defaultTaxCode: 'OUT_OF_SCOPE', isSystem: true },
    { id: '4430', code: '4430', name: 'État — TVA Facturée & Récupérable (16%)', type: 'LIABILITY', subType: 'État / DGI', defaultTaxCode: 'OUT_OF_SCOPE', isSystem: true },
    { id: '4470', code: '4470', name: 'État — IPR & Charges Sociales (CNSS)', type: 'LIABILITY', subType: 'État / DGI', defaultTaxCode: 'OUT_OF_SCOPE' },
    { id: '1010', code: '1010', name: 'Capital Social', type: 'EQUITY', subType: 'Capitaux Propres', defaultTaxCode: 'OUT_OF_SCOPE' },
    { id: '1210', code: '1210', name: 'Report à Nouveau (Retained Earnings)', type: 'EQUITY', subType: 'Capitaux Propres', defaultTaxCode: 'OUT_OF_SCOPE', isSystem: true },

    // Class 7: Produits (Income)
    { id: '7010', code: '7010', name: 'Ventes de Marchandises (TVA 16%)', type: 'INCOME', subType: 'Produits', defaultTaxCode: 'DRC_TVA_16' },
    { id: '7060', code: '7060', name: 'Prestations de Services & Logistique', type: 'INCOME', subType: 'Produits', defaultTaxCode: 'DRC_TVA_16' },
    { id: '7070', code: '7070', name: 'Exportations Exonérées (Exempt)', type: 'INCOME', subType: 'Produits', defaultTaxCode: 'DRC_EXEMPT' },

    // Class 6: Charges (Expenses)
    { id: '6010', code: '6010', name: 'Achats de Marchandises & Transit', type: 'EXPENSE', subType: 'Achats', defaultTaxCode: 'DRC_TVA_16' },
    { id: '6220', code: '6220', name: 'Locations & Charges Locatives', type: 'EXPENSE', subType: 'Services Extérieurs', defaultTaxCode: 'DRC_TVA_16' },
    { id: '6250', code: '6250', name: 'Carburant & Transport Routier', type: 'EXPENSE', subType: 'Transport', defaultTaxCode: 'DRC_TVA_16' },
    { id: '6310', code: '6310', name: 'Frais Bancaires & Transferts', type: 'EXPENSE', subType: 'Frais Financiers', defaultTaxCode: 'DRC_EXEMPT' },
    { id: '6610', code: '6610', name: 'Rémunérations du Personnel', type: 'EXPENSE', subType: 'Charges de Personnel', defaultTaxCode: 'OUT_OF_SCOPE' },
  ];
}
