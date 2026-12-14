import { CurrencyCode, TaxCode } from '../types/accounting';

export function formatCurrency(amount: number, currency: CurrencyCode = 'ZAR', compact = false): string {
  const abs = Math.abs(amount);
  const sign = amount < -0.005 ? '-' : '';

  if (compact && abs >= 1_000_000) {
    const val = (abs / 1_000_000).toFixed(2);
    return `${sign}${currencyPrefix(currency)} ${val}M`;
  }
  if (compact && abs >= 10_000) {
    const val = (abs / 1_000).toFixed(1);
    return `${sign}${currencyPrefix(currency)} ${val}k`;
  }

  const formatted = abs.toLocaleString('en-ZA', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  return `${sign}${currencyPrefix(currency)}\u00A0${formatted}`;
}

export function currencyPrefix(currency: CurrencyCode): string {
  switch (currency) {
    case 'ZAR':
      return 'R';
    case 'USD':
      return '$';
    case 'CDF':
      return 'FC';
  }
}

export function formatDateZA(isoDate: string): string {
  if (!isoDate) return '—';
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString('en-ZA', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function getTaxRate(taxCode: TaxCode): number {
  switch (taxCode) {
    case 'STANDARD_15':
      return 0.15;
    case 'DRC_TVA_16':
      return 0.16;
    case 'DENIED_INPUT':
      return 0.15; // Supplier charges 15% VAT, but input claim is denied (s17(2)); expense absorbs full incl amount
    case 'ZERO_RATED':
    case 'EXEMPT':
    case 'OUT_OF_SCOPE':
    case 'DRC_EXEMPT':
      return 0;
  }
}

export function getTaxLabel(taxCode: TaxCode): string {
  switch (taxCode) {
    case 'STANDARD_15':
      return '15% Standard VAT';
    case 'ZERO_RATED':
      return '0% Zero-Rated';
    case 'EXEMPT':
      return 'Exempt (s12)';
    case 'DENIED_INPUT':
      return '15% VAT Denied (s17(2))';
    case 'OUT_OF_SCOPE':
      return 'Out of Scope';
    case 'DRC_TVA_16':
      return '16% TVA (DGI)';
    case 'DRC_EXEMPT':
      return 'TVA Exempt (DGI)';
  }
}

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 8)}_${Date.now().toString(36).slice(-4)}`;
}

export function daysBetween(fromIso: string, toIso: string): number {
  const a = new Date(fromIso + 'T00:00:00');
  const b = new Date(toIso + 'T00:00:00');
  return Math.round((b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24));
}

export const TODAY_ISO = '2026-12-14';
