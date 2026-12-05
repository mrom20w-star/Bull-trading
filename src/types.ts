export type AccountMode = 'demo' | 'real';

export type AccountCurrency = 'USD' | 'EGP' | 'SAR' | 'AED' | 'KWD';

export type AssetCategory =
  | 'currencies'
  | 'indices'
  | 'commodities'
  | 'etf'
  | 'stocks';

export type ChartType = 'area' | 'line' | 'candles' | 'bars';

export type CandleTimeframeSec = 5 | 10 | 15 | 30 | 60 | 300;

export type DrawingLineType = 'horizontal' | 'vertical' | 'ray';

export interface ChartDrawing {
  id: string;
  type: DrawingLineType;
  price: number;
  time: number;
  endPrice?: number;
  endTime?: number;
  color: string;
}

export type Direction = 'call' | 'put';

export interface Asset {
  id: string;
  symbol: string;
  nameAr: string;
  category: AssetCategory;
  payout: number;
  basePrice: number;
  volatility: number;
  decimals: number;
  isOtc?: boolean;
  isActive: boolean;
  inactiveUntil?: string;
  stockPrice?: number;
  stockChange?: number;
  stockChangePct?: number;
  flagLeft?: string;
  flagRight?: string;
  brandColor?: string;
  brandText?: string;
  emojiIcon?: string;
  sparkline: number[];
}

export interface TickPoint {
  time: number;
  price: number;
}

export interface Trade {
  id: string;
  assetId: string;
  symbol: string;
  direction: Direction;
  amount: number;
  payoutPct: number;
  entryPrice: number;
  exitPrice?: number;
  accountMode: AccountMode;
  currency: AccountCurrency;
  durationSec: number;
  openedAt: number;
  expiresAt: number;
  status: 'open' | 'won' | 'lost' | 'tie';
  profit: number;
}

export interface Transaction {
  id: string;
  orderNumber: string;
  type: 'deposit' | 'withdrawal';
  methodId: string;
  methodName: string;
  currency: string;
  localAmount: number;
  accountAmount: number;
  bonusAmount: number;
  promoCode?: string;
  promoBonusUsd?: number;
  walletOrAccount: string;
  status: 'completed' | 'pending' | 'processing' | 'rejected';
  rejectReason?: string;
  createdAt: number;
  reviewedAt?: number;
}

export interface PromoCode {
  id: string;
  code: string;
  ownerName: string;
  ownerEmail: string;
  bonusUsd: number;
  affiliateCommissionUsd: number;
  isActive: boolean;
  usageCount: number;
  totalDepositedUsd: number;
  totalAffiliateProfitUsd: number;
  createdAt: number;
}

export interface UserSettings {
  soundEnabled: boolean;
  oneClickTrade: boolean;
  showSocialAvatars: boolean;
  hideBalance: boolean;
  preferredCurrency: AccountCurrency;
  country: string;
}

export interface UserProfile {
  id: string;
  numericId: string;
  email: string;
  name: string;
  provider: 'email' | 'google' | 'facebook' | 'telegram';
  accountMode: AccountMode;
  accountCurrency: AccountCurrency;
  demoBalance: number;
  realBalance: number;
  bonusBalance: number;
  affiliateEarningsUsd: number;
  hasDeposited: boolean;
  leagueLevel: 'NEWBIE' | 'BRONZE' | 'SILVER' | 'GOLD' | 'PLATINUM';
  leagueTradesCount: number;
  settings: UserSettings;
  createdAt: number;
}

export interface FloatingTrader {
  id: string;
  name: string;
  initials: string;
  avatarBg: string;
  direction: Direction;
  amount: number;
  profitDelta: number;
  priceOffset: number;
  timeOffsetMs: number;
}

export interface SocialLeader {
  rank: number;
  name: string;
  asset: string;
  profit: number;
  initials: string;
  bg: string;
}

export interface PaymentMethod {
  id: string;
  nameAr: string;
  subtitleAr?: string;
  category: 'wallet' | 'card' | 'crypto' | 'bank';
  minUsd: number;
  maxUsd: number;
  badgeText: string;
  badgeColor: string;
  supportsPayPort?: boolean;
  supportsWithdrawal: boolean;
}
