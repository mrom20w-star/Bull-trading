import React from 'react';
import { RefreshCw, X } from 'lucide-react';
import { CURRENCY_META, formatMoney } from '../lib/currency';
import type { AccountCurrency, AccountMode, UserProfile } from '../types';

interface AccountsModalProps {
  open: boolean;
  user: UserProfile | null;
  accountMode: AccountMode;
  currency: AccountCurrency;
  demoBalance: number;
  realBalance: number;
  onClose: () => void;
  onSelectMode: (mode: AccountMode) => void;
  onOpenAuth: () => void;
  onResetDemo: () => void;
}

export const AccountsModal: React.FC<AccountsModalProps> = ({
  open,
  user,
  accountMode,
  currency,
  demoBalance,
  realBalance,
  onClose,
  onSelectMode,
  onOpenAuth,
  onResetDemo,
}) => {
  if (!open) return null;

  const demoMax = CURRENCY_META[currency].demoStart;

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-3xl bg-[#1E2B3E] border border-white/10 overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-white/[0.06]">
          <button
            type="button"
            onClick={onClose}
            className="h-8 w-8 rounded-lg hover:bg-white/10 flex items-center justify-center text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
          <h3 className="text-sm font-bold text-white">حسابات</h3>
          <div className="w-8" />
        </div>

        <div className="p-4 space-y-3">
          {/* Real Account Card */}
          <div
            onClick={() => {
              if (!user) {
                onClose();
                onOpenAuth();
              } else {
                onSelectMode('real');
                onClose();
              }
            }}
            className={`rounded-2xl overflow-hidden border transition-all cursor-pointer ${
              accountMode === 'real'
                ? 'border-cyan-400 bg-[#1B3352]'
                : 'border-white/10 bg-[#25354B] hover:border-cyan-400/50'
            }`}
          >
            <div className="p-3.5 flex items-center gap-3">
              <img
                src="/src/assets/images/real_account_cash_stack_1796306938389.jpg"
                alt="الحساب الحقيقي"
                referrerPolicy="no-referrer"
                className="w-20 h-16 rounded-xl object-cover shrink-0"
              />
              <div className="flex-1 min-w-0">
                <div className="inline-block px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300 text-[10px] font-bold mb-1">
                  حقيقي · {currency}
                </div>
                {user && realBalance > 0 ? (
                  <div className="text-lg font-extrabold text-emerald-400 font-mono-num" dir="ltr">
                    {formatMoney(realBalance, currency)}
                  </div>
                ) : (
                  <>
                    <div className="text-xs font-extrabold text-white leading-snug">
                      ابدأ التداول الحقيقي!
                    </div>
                    <div className="text-[11px] text-slate-300 mt-0.5">
                      افتح حساب وابدأ الكسب!
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Demo Account Card */}
          <div
            onClick={() => {
              onSelectMode('demo');
              onClose();
            }}
            className={`rounded-2xl p-3.5 border transition-all cursor-pointer flex items-center justify-between ${
              accountMode === 'demo'
                ? 'border-[#F59E0B] bg-[#243248]'
                : 'border-white/10 bg-[#223045] hover:border-[#F59E0B]/50'
            }`}
          >
            <div>
              <div className="flex items-center gap-1.5 mb-1">
                <span className="w-2 h-2 rounded-full bg-[#F59E0B]" />
                <span className="text-xs font-bold text-[#F59E0B]">
                  النموذج التجريبي · {currency}
                </span>
              </div>
              <div className="text-xl font-extrabold text-white font-mono-num" dir="ltr">
                {formatMoney(demoBalance, currency)}
              </div>
            </div>

            {demoBalance < demoMax && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onResetDemo();
                }}
                className="px-3 py-1.5 rounded-lg bg-[#2979FF]/20 hover:bg-[#2979FF]/30 text-blue-300 text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>تعبئة</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

interface RealWelcomeModalProps {
  open: boolean;
  onClose: () => void;
  onOpenDeposit: () => void;
  onOpenWithdraw: () => void;
  onContinueDemo: () => void;
}

export const RealWelcomeModal: React.FC<RealWelcomeModalProps> = ({
  open,
  onClose,
  onOpenDeposit,
  onOpenWithdraw,
  onContinueDemo,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="relative w-full max-w-sm rounded-3xl bg-gradient-to-b from-[#1D2D44] to-[#172233] border border-white/10 p-5 text-center shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-3.5 right-3.5 h-9 w-9 rounded-xl hover:bg-white/10 flex items-center justify-center text-slate-300 cursor-pointer"
          aria-label="إغلاق"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="mt-2 mb-4 flex justify-center">
          <img
            src="/src/assets/images/real_account_cash_stack_1796306938389.jpg"
            alt="مرحباً بك في الحساب الحقيقي"
            referrerPolicy="no-referrer"
            className="w-48 h-36 rounded-2xl object-cover shadow-lg shadow-blue-500/10"
          />
        </div>

        <h2 className="text-lg font-extrabold text-white mb-1.5">
          مرحباً بك في الحساب الحقيقي!
        </h2>
        <p className="text-xs text-slate-300 mb-6 leading-relaxed">
          الآن يمكنك الإيداع والتداول وسحب أرباحك
        </p>

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={onOpenWithdraw}
            className="w-full h-11 rounded-xl bg-[#27364B] hover:bg-[#31445E] text-white text-sm font-bold transition-colors cursor-pointer"
          >
            سحب
          </button>
          <button
            type="button"
            onClick={onOpenDeposit}
            className="w-full h-11 rounded-xl bg-[#2979FF] hover:bg-[#1E6BFF] text-white text-sm font-bold transition-colors cursor-pointer shadow-lg shadow-blue-600/25"
          >
            إيداع
          </button>
        </div>

        <button
          type="button"
          onClick={onContinueDemo}
          className="mt-4 text-xs font-semibold text-[#38BDF8] hover:underline cursor-pointer"
        >
          أو تابع مع الرصيد التجريبي
        </button>
      </div>
    </div>
  );
};
