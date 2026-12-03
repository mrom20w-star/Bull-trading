import React from 'react';
import { Bell, ChevronDown, Heart, Menu, Trophy, Users } from 'lucide-react';
import { formatMoney } from '../lib/currency';
import type { AccountCurrency, AccountMode, Asset, UserProfile } from '../types';

interface HeaderBarProps {
  user: UserProfile | null;
  accountMode: AccountMode;
  currency: AccountCurrency;
  balance: number;
  hideBalance: boolean;
  onlineTraders: number;
  activeAsset: Asset;
  isFavorite: boolean;
  unreadNotifications: number;
  onOpenMenu: () => void;
  onOpenAuth: () => void;
  onOpenDeposit: () => void;
  onOpenAccounts: () => void;
  onOpenAssets: () => void;
  onToggleFavorite: () => void;
  onOpenLeagues: () => void;
  onOpenNotifications: () => void;
}

export const HeaderBar: React.FC<HeaderBarProps> = ({
  user,
  accountMode,
  currency,
  balance,
  hideBalance,
  onlineTraders,
  activeAsset,
  isFavorite,
  unreadNotifications,
  onOpenMenu,
  onOpenAuth,
  onOpenDeposit,
  onOpenAccounts,
  onOpenAssets,
  onToggleFavorite,
  onOpenLeagues,
  onOpenNotifications,
}) => {
  const formattedBalance = hideBalance ? '••••••' : formatMoney(balance, currency);

  return (
    <header className="relative z-20 flex flex-col gap-2 px-3 pt-2.5 pb-1.5 bg-[#192332]/95 border-b border-white/[0.05] select-none">
      {/* Row 1: Top Main Navigation Bar */}
      <div className="flex items-center justify-between gap-2">
        {/* Right side in RTL: Hamburger + Register/Deposit CTA */}
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onOpenMenu}
            className="h-11 w-11 shrink-0 rounded-xl bg-[#223045] hover:bg-[#2A3B55] border border-white/[0.06] flex items-center justify-center text-slate-200 transition-colors cursor-pointer"
            aria-label="فتح القائمة الجانبية"
          >
            <Menu className="w-5 h-5" />
          </button>

          {!user ? (
            <button
              type="button"
              onClick={onOpenAuth}
              className="h-11 px-3.5 rounded-xl bg-[#2979FF] hover:bg-[#1E6BFF] active:scale-[0.98] text-white flex flex-col items-center justify-center transition-all cursor-pointer shadow-md shadow-blue-600/20 whitespace-nowrap shrink-0"
            >
              <span className="text-[13px] font-bold leading-tight">سجل الآن</span>
              <span className="text-[10px] text-blue-100/90 flex items-center gap-1 leading-tight font-mono-num">
                <Users className="w-2.5 h-2.5" />
                {onlineTraders} عبر الإنترنت
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenDeposit}
              className="h-11 px-4 rounded-xl bg-[#2979FF] hover:bg-[#1E6BFF] active:scale-[0.98] text-white flex items-center justify-center gap-1.5 font-bold text-sm transition-all cursor-pointer shadow-md shadow-blue-600/20 whitespace-nowrap shrink-0"
            >
              <span>إيداع</span>
            </button>
          )}
        </div>

        {/* Center/Left in RTL: Balance & Account Switcher */}
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onOpenAccounts}
            className="h-11 px-3 rounded-xl bg-[#223045] hover:bg-[#2A3B55] border border-white/[0.06] flex flex-col items-end justify-center transition-colors cursor-pointer min-w-[124px]"
          >
            <span
              className={`text-[14px] font-bold leading-tight font-mono-num ${
                accountMode === 'real' ? 'text-emerald-400' : 'text-[#F59E0B]'
              }`}
              dir="ltr"
            >
              {formattedBalance}
            </span>
            <span className="text-[10px] leading-tight flex items-center gap-1.5">
              <span
                className={
                  accountMode === 'real' ? 'text-cyan-400 font-semibold' : 'text-slate-400'
                }
              >
                حقيقي
              </span>
              <span className="text-slate-600">·</span>
              <span
                className={
                  accountMode === 'demo' ? 'text-[#F59E0B] font-semibold' : 'text-slate-400'
                }
              >
                النموذج التجريبي
              </span>
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenNotifications}
            className="relative h-11 w-11 shrink-0 rounded-xl bg-[#223045] hover:bg-[#2A3B55] border border-white/[0.06] flex items-center justify-center text-slate-200 transition-colors cursor-pointer"
            aria-label="الإشعارات"
          >
            <Bell className="w-5 h-5" />
            {unreadNotifications > 0 && (
              <span className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-[#2979FF] text-[10px] font-bold text-white flex items-center justify-center font-mono-num">
                {unreadNotifications}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Row 2: Asset Selector Bar + Trophy + Favorite */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onOpenLeagues}
          className="h-10 w-10 shrink-0 rounded-xl bg-[#223045]/90 hover:bg-[#2A3B55] border border-white/[0.05] flex items-center justify-center text-slate-200 transition-colors cursor-pointer"
          aria-label="الدوريات والمسابقات"
        >
          <Trophy className="w-4 h-4 text-amber-400" />
        </button>

        <button
          type="button"
          onClick={onOpenAssets}
          className="h-10 px-4 rounded-xl bg-[#223045] hover:bg-[#2A3B55] border border-white/[0.08] flex items-center justify-center gap-2.5 text-white transition-colors cursor-pointer max-w-[260px]"
        >
          <span className="text-sm leading-none flex items-center">
            {activeAsset.flagLeft || activeAsset.emojiIcon || ''}
            {activeAsset.flagRight ? (
              <span className="-mr-1">{activeAsset.flagRight}</span>
            ) : null}
          </span>
          <span className="text-[13px] font-bold tracking-tight truncate" dir="ltr">
            {activeAsset.symbol}
          </span>
          <span className="text-xs font-semibold text-emerald-400 font-mono-num">
            {activeAsset.payout}%
          </span>
          <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
        </button>

        <button
          type="button"
          onClick={onToggleFavorite}
          className={`h-10 w-10 shrink-0 rounded-xl border border-white/[0.05] flex items-center justify-center transition-colors cursor-pointer ${
            isFavorite
              ? 'bg-blue-600/20 text-[#3B82F6] border-blue-500/30'
              : 'bg-[#223045]/90 hover:bg-[#2A3B55] text-slate-300'
          }`}
          aria-label="إضافة إلى المفضلة"
        >
          <Heart className={`w-4 h-4 ${isFavorite ? 'fill-[#3B82F6]' : ''}`} />
        </button>
      </div>
    </header>
  );
};
