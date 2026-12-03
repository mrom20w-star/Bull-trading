import type { AccountCurrency } from '../types';

export interface CurrencyMeta {
  code: AccountCurrency;
  nameAr: string;
  shortSymbol: string;
  flag: string;
  rateToUsd: number;
  demoStart: number;
  defaultTrade: number;
  minTrade: number;
  maxTrade: number;
  minWithdraw: number;
  noDocsLimit: number;
  presets: number[];
}

export const CURRENCY_META: Record<AccountCurrency, CurrencyMeta> = {
  USD: {
    code: 'USD',
    nameAr: 'دولار أمريكي',
    shortSymbol: '$',
    flag: '🇺🇸',
    rateToUsd: 1,
    demoStart: 10000,
    defaultTrade: 50,
    minTrade: 1,
    maxTrade: 50000,
    minWithdraw: 10,
    noDocsLimit: 250,
    presets: [5, 10, 25, 50, 100, 250, 500, 1000],
  },
  EGP: {
    code: 'EGP',
    nameAr: 'جنيه مصري',
    shortSymbol: 'EGP',
    flag: '🇪🇬',
    rateToUsd: 48.5,
    demoStart: 485000,
    defaultTrade: 100,
    minTrade: 10,
    maxTrade: 2000000,
    minWithdraw: 250,
    noDocsLimit: 12000,
    presets: [25, 50, 100, 250, 500, 1000, 2500, 5000],
  },
  SAR: {
    code: 'SAR',
    nameAr: 'ريال سعودي',
    shortSymbol: 'SAR',
    flag: '🇸🇦',
    rateToUsd: 3.75,
    demoStart: 37500,
    defaultTrade: 50,
    minTrade: 5,
    maxTrade: 200000,
    minWithdraw: 40,
    noDocsLimit: 950,
    presets: [20, 50, 100, 200, 500, 1000, 2000, 5000],
  },
  AED: {
    code: 'AED',
    nameAr: 'درهم إماراتي',
    shortSymbol: 'AED',
    flag: '🇦🇪',
    rateToUsd: 3.67,
    demoStart: 36700,
    defaultTrade: 50,
    minTrade: 5,
    maxTrade: 200000,
    minWithdraw: 40,
    noDocsLimit: 920,
    presets: [20, 50, 100, 200, 500, 1000, 2000, 5000],
  },
  KWD: {
    code: 'KWD',
    nameAr: 'دينار كويتي',
    shortSymbol: 'KWD',
    flag: '🇰🇼',
    rateToUsd: 0.31,
    demoStart: 3000,
    defaultTrade: 10,
    minTrade: 1,
    maxTrade: 15000,
    minWithdraw: 3,
    noDocsLimit: 80,
    presets: [2, 5, 10, 25, 50, 100, 250, 500],
  },
};

export const CURRENCY_LIST: CurrencyMeta[] = [
  CURRENCY_META.EGP,
  CURRENCY_META.USD,
  CURRENCY_META.SAR,
  CURRENCY_META.AED,
  CURRENCY_META.KWD,
];

export function formatMoney(amount: number, currency: AccountCurrency, decimals = 2): string {
  const formatted = amount.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  if (currency === 'USD') {
    return `$${formatted}`;
  }
  return `${formatted} ${currency}`;
}

export function formatShortMoney(amount: number, currency: AccountCurrency): string {
  const isInt = Math.abs(amount - Math.round(amount)) < 0.001;
  const formatted = amount.toLocaleString('en-US', {
    minimumFractionDigits: isInt ? 0 : 2,
    maximumFractionDigits: isInt ? 0 : 2,
  });
  if (currency === 'USD') return `$${formatted}`;
  return `${formatted} ${currency}`;
}

export function convertCurrency(
  amount: number,
  from: AccountCurrency,
  to: AccountCurrency
): number {
  if (from === to) return Number(amount.toFixed(2));
  const usd = amount / CURRENCY_META[from].rateToUsd;
  return Number((usd * CURRENCY_META[to].rateToUsd).toFixed(2));
}
