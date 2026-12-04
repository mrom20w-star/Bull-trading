import React from 'react';
import {
  Bell,
  BookOpen,
  ChevronLeft,
  Clock,
  Eye,
  EyeOff,
  HelpCircle,
  Lightbulb,
  Lock,
  LogOut,
  Settings,
  TrendingUp,
  User,
  X,
} from 'lucide-react';
import { formatMoney } from '../lib/currency';
import type { AccountCurrency, AccountMode, UserProfile } from '../types';

interface SideMenuDrawerProps {
  open: boolean;
  user: UserProfile | null;
  accountMode: AccountMode;
  currency: AccountCurrency;
  balance: number;
  hideBalance: boolean;
  onToggleHideBalance: () => void;
  onClose: () => void;
  onSwitchMode: (mode: AccountMode) => void;
  onOpenAuth: () => void;
  onOpenDeposit: () => void;
  onOpenWithdraw: () => void;
  onOpenHistory: () => void;
  onOpenSection: (section: 'battles' | 'invite' | 'leagues' | 'education' | 'tips' | 'help' | 'settings') => void;
  onLogout: () => void;
}

export const SideMenuDrawer: React.FC<SideMenuDrawerProps> = ({
  open,
  user,
  accountMode,
  currency,
  balance,
  hideBalance,
  onToggleHideBalance,
  onClose,
  onSwitchMode,
  onOpenAuth,
  onOpenDeposit,
  onOpenWithdraw,
  onOpenHistory,
  onOpenSection,
  onLogout,
}) => {
  if (!open) return null;

  const formattedBalance = hideBalance ? '••••••' : formatMoney(balance, currency);
  const displayId = user?.numericId || '305-883-098';
  const leagueCount = user?.leagueTradesCount ?? 0;

  return (
    <div className="fixed inset-0 z-50 flex bg-black/60 backdrop-blur-xs">
      <div className="w-full max-w-[330px] h-full bg-[#1C2738] text-white flex flex-col overflow-y-auto shadow-2xl border-l border-white/[0.06]">
        {/* Top Controls */}
        <div className="flex items-center justify-between px-4 pt-3 pb-2">
          <button
            type="button"
            onClick={onClose}
            className="h-10 w-10 rounded-full bg-[#253348] hover:bg-[#3D2D35] flex items-center justify-center text-slate-200 cursor-pointer"
            aria-label="إغلاق القائمة"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex items-center bg-[#120E10] rounded-xl p-1 border border-white/[0.06] text-xs font-bold">
            <button
              type="button"
              onClick={() => onSwitchMode('real')}
              className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                accountMode === 'real' ? 'bg-[#DC2626] text-white' : 'text-slate-400'
              }`}
            >
              حقيقي
            </button>
            <button
              type="button"
              onClick={() => onSwitchMode('demo')}
              className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                accountMode === 'demo' ? 'bg-[#2F2229] text-[#F59E0B]' : 'text-slate-400'
              }`}
            >
              النموذج التجريبي
            </button>
          </div>

          <button
            type="button"
            onClick={() => onOpenSection('help')}
            className="h-10 w-10 rounded-full bg-[#253348] hover:bg-[#3D2D35] flex items-center justify-center text-slate-200 cursor-pointer"
            aria-label="الإشعارات"
          >
            <Bell className="w-4 h-4" />
          </button>
        </div>

        {/* Balance Display */}
        <div className="px-4 pt-3 pb-3 text-center">
          <div className="text-xs text-slate-400 mb-1">
            الرصيد ({accountMode === 'real' ? 'الحقيقي' : 'التجريبي'})
          </div>
          <div className="flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={onToggleHideBalance}
              className="text-slate-400 hover:text-white cursor-pointer"
              aria-label="إخفاء أو إظهار الرصيد"
            >
              {hideBalance ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
            </button>
            <span
              className={`text-2xl font-extrabold font-mono-num ${
                accountMode === 'demo' ? 'text-[#F59E0B]' : 'text-emerald-400'
              }`}
              dir="ltr"
            >
              {formattedBalance}
            </span>
          </div>

          {/* Primary Action Buttons */}
          <div className="grid grid-cols-2 gap-2.5 mt-4">
            <button
              type="button"
              onClick={() => {
                onClose();
                if (!user) onOpenAuth();
                else onOpenDeposit();
              }}
              className="h-11 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-sm font-bold cursor-pointer"
            >
              {!user ? 'التسجيل' : 'إيداع'}
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenWithdraw();
              }}
              className="h-11 rounded-xl bg-[#2F2229] hover:bg-[#3D2D35] text-white text-sm font-bold cursor-pointer"
            >
              السحب
            </button>
          </div>
        </div>

        {/* Active Trading Button */}
        <div className="px-4 pb-3">
          <button
            type="button"
            onClick={onClose}
            className="w-full h-12 rounded-xl bg-[#271D22] hover:bg-[#33252C] px-4 flex items-center justify-between cursor-pointer border border-white/[0.05]"
          >
            <div className="flex items-center gap-3">
              <TrendingUp className="w-5 h-5 text-[#F87171]" />
              <span className="text-sm font-bold">التداول</span>
            </div>
            <ChevronLeft className="w-4 h-4 text-slate-400" />
          </button>
        </div>

        {/* Promo Cards: Play Battles & Invite Friends */}
        <div className="grid grid-cols-2 gap-2.5 px-4 pb-3">
          <button
            type="button"
            onClick={() => onOpenSection('battles')}
            className="rounded-2xl bg-[#243248] hover:bg-[#2B3B55] p-3 flex flex-col items-start justify-between gap-2 text-right border border-white/[0.06] cursor-pointer overflow-hidden"
          >
            <img
              src="/src/assets/images/promo_battles_lightning_1796306938479.jpg"
              alt="العب المعارك"
              referrerPolicy="no-referrer"
              className="w-11 h-11 rounded-xl object-cover"
            />
            <span className="text-xs font-bold leading-snug">العب المعارك</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenSection('invite')}
            className="rounded-2xl bg-[#243248] hover:bg-[#2B3B55] p-3 flex flex-col items-start justify-between gap-2 text-right border border-white/[0.06] cursor-pointer overflow-hidden"
          >
            <img
              src="/src/assets/images/promo_invite_coins_1796306937869.jpg"
              alt="ادعُ أصدقاءك واكسب المال"
              referrerPolicy="no-referrer"
              className="w-11 h-11 rounded-xl object-cover"
            />
            <span className="text-xs font-bold leading-snug">ادعُ أصدقاءك واكسب المال</span>
          </button>
        </div>

        {/* User ID & League Card */}
        <div className="mx-4 mb-3 rounded-2xl bg-[#271D22] border border-white/[0.06] divide-y divide-white/[0.05]">
          <div className="px-3.5 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-full bg-[#33252C] flex items-center justify-center text-slate-300">
                <User className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-bold font-mono-num" dir="ltr">
                  ID: {displayId}
                </div>
                <div className="text-[10px] font-bold text-[#F59E0B] mt-0.5">
                  {user ? `${user.leagueLevel} · ${currency}` : `DEMO · ${currency}`}
                </div>
              </div>
            </div>
            <ChevronLeft className="w-4 h-4 text-slate-400" />
          </div>

          <button
            type="button"
            onClick={() => onOpenSection('leagues')}
            className="w-full px-3.5 py-3 flex items-center justify-between hover:bg-white/[0.03] cursor-pointer"
          >
            <div className="flex items-center gap-2.5">
              <Lock className="w-4 h-4 text-slate-400" />
              <div className="text-right">
                <div className="text-xs font-bold text-white">الدوريات</div>
                <div className="text-[11px] text-slate-400 font-mono-num">
                  الصفقات {leagueCount} / 10
                </div>
              </div>
            </div>
            <span className="text-cyan-400 text-xs font-bold">◆</span>
          </button>
        </div>

        {/* Navigation Links */}
        <div className="px-4 space-y-1 flex-1">
          {[
            { label: 'سجل التداول', icon: Clock, action: onOpenHistory },
            { label: 'التعليم', icon: BookOpen, action: () => onOpenSection('education') },
            { label: 'نصائح البدء', icon: Lightbulb, action: () => onOpenSection('tips') },
            { label: 'مساعدة', icon: HelpCircle, action: () => onOpenSection('help') },
            { label: 'الإعدادات', icon: Settings, action: () => onOpenSection('settings') },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.label}
                type="button"
                onClick={item.action}
                className="w-full h-11 px-3 rounded-xl hover:bg-white/[0.04] flex items-center justify-between text-slate-200 cursor-pointer transition-colors"
              >
                <div className="flex items-center gap-3">
                  <Icon className="w-4 h-4 text-slate-400" />
                  <span className="text-xs font-bold">{item.label}</span>
                </div>
                <ChevronLeft className="w-4 h-4 text-slate-500" />
              </button>
            );
          })}

          {user && (
            <button
              type="button"
              onClick={onLogout}
              className="w-full h-11 px-3 rounded-xl hover:bg-rose-500/10 flex items-center justify-between text-rose-400 cursor-pointer transition-colors"
            >
              <div className="flex items-center gap-3">
                <LogOut className="w-4 h-4" />
                <span className="text-xs font-bold">تسجيل الخروج</span>
              </div>
            </button>
          )}
        </div>

        {/* Bottom Referral Card */}
        <div className="p-4 mt-2">
          <div className="rounded-2xl bg-gradient-to-l from-[#7F1D1D] to-[#DC2626] p-3.5 flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-extrabold text-white mb-1">اكسب المال!</div>
              <button
                type="button"
                onClick={() => onOpenSection('invite')}
                className="px-3.5 py-1.5 rounded-lg bg-white text-[#B91C1C] text-xs font-bold cursor-pointer"
              >
                ادعُ أصدقاءك
              </button>
            </div>
            <img
              src="/src/assets/images/promo_invite_coins_1796306937869.jpg"
              alt="اربح مع الأصدقاء"
              referrerPolicy="no-referrer"
              className="w-12 h-12 rounded-xl object-cover"
            />
          </div>
        </div>
      </div>

      {/* Backdrop click closes drawer */}
      <div className="flex-1" onClick={onClose} />
    </div>
  );
};
