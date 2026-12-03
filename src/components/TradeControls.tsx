import React, { useState } from 'react';
import { Minus, Plus, TrendingDown, TrendingUp } from 'lucide-react';
import { CURRENCY_META, formatShortMoney } from '../lib/currency';
import type { AccountCurrency, Direction } from '../types';

interface TradeControlsProps {
  currency: AccountCurrency;
  durationSec: number;
  amount: number;
  payoutPct: number;
  isSubmitting: boolean;
  onChangeDuration: (sec: number) => void;
  onChangeAmount: (amt: number) => void;
  onExecuteTrade: (dir: Direction) => void;
}

const DURATION_PRESETS = [
  { label: '00:00:15', sec: 15 },
  { label: '00:00:30', sec: 30 },
  { label: '00:01:00', sec: 60 },
  { label: '00:03:00', sec: 180 },
  { label: '00:05:00', sec: 300 },
  { label: '00:15:00', sec: 900 },
];

function formatDuration(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const TradeControls: React.FC<TradeControlsProps> = ({
  currency,
  durationSec,
  amount,
  payoutPct,
  isSubmitting,
  onChangeDuration,
  onChangeAmount,
  onExecuteTrade,
}) => {
  const [openPicker, setOpenPicker] = useState<'duration' | 'amount' | null>(null);
  const meta = CURRENCY_META[currency];

  const stepDuration = (delta: number) => {
    const step = durationSec < 60 ? 15 : 60;
    onChangeDuration(Math.max(15, Math.min(3600, durationSec + delta * step)));
  };

  const stepAmount = (delta: number) => {
    const baseStep = currency === 'EGP' ? 25 : currency === 'KWD' ? 2 : 10;
    const step = amount < baseStep * 2 ? Math.max(meta.minTrade, Math.round(baseStep / 2)) : baseStep;
    onChangeAmount(Math.max(meta.minTrade, Math.min(meta.maxTrade, amount + delta * step)));
  };

  return (
    <div className="relative z-20 bg-[#192332] border-t border-white/[0.06] px-3 pt-2.5 pb-3 select-none">
      {/* Quick-pick popovers */}
      {openPicker === 'duration' && (
        <div className="absolute bottom-full right-3 left-3 mb-2 rounded-2xl bg-[#1E2B3E] border border-white/10 p-3 shadow-2xl z-30">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-slate-300">مدة الإغلاق التلقائي</span>
            <button
              type="button"
              onClick={() => setOpenPicker(null)}
              className="text-xs text-blue-400 font-semibold cursor-pointer"
            >
              إغلاق
            </button>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {DURATION_PRESETS.map((p) => (
              <button
                key={p.sec}
                type="button"
                onClick={() => {
                  onChangeDuration(p.sec);
                  setOpenPicker(null);
                }}
                className={`py-2.5 rounded-xl font-mono-num text-xs font-bold transition-colors cursor-pointer ${
                  durationSec === p.sec
                    ? 'bg-[#2979FF] text-white'
                    : 'bg-[#26354B] text-slate-200 hover:bg-[#2F415B]'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {openPicker === 'amount' && (
        <div className="absolute bottom-full right-3 left-3 mb-2 rounded-2xl bg-[#1E2B3E] border border-white/10 p-3 shadow-2xl z-30">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-slate-300">
              مبلغ الاستثمار ({currency})
            </span>
            <button
              type="button"
              onClick={() => setOpenPicker(null)}
              className="text-xs text-blue-400 font-semibold cursor-pointer"
            >
              إغلاق
            </button>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {meta.presets.map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => {
                  onChangeAmount(val);
                  setOpenPicker(null);
                }}
                className={`py-2.5 rounded-xl font-mono-num text-xs font-bold transition-colors cursor-pointer ${
                  amount === val
                    ? 'bg-[#2979FF] text-white'
                    : 'bg-[#26354B] text-slate-200 hover:bg-[#2F415B]'
                }`}
                dir="ltr"
              >
                {formatShortMoney(val, currency)}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Row 1: Duration & Investment Controls */}
      <div className="grid grid-cols-2 gap-2.5 mb-2.5">
        {/* Investment Selector (Right in RTL) */}
        <div className="h-12 rounded-xl bg-[#223045] border border-white/[0.06] flex items-center justify-between px-1.5">
          <button
            type="button"
            onClick={() => stepAmount(-1)}
            className="h-9 w-9 rounded-lg hover:bg-white/10 flex items-center justify-center text-slate-300 transition-colors cursor-pointer"
            aria-label="تقليل المبلغ"
          >
            <Minus className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setOpenPicker((p) => (p === 'amount' ? null : 'amount'))}
            className="flex flex-col items-center justify-center cursor-pointer px-2"
          >
            <span className="text-sm font-bold text-white leading-tight font-mono-num" dir="ltr">
              {formatShortMoney(amount, currency)}
            </span>
            <span className="text-[10px] text-slate-400 leading-tight">الاستثمار</span>
          </button>

          <button
            type="button"
            onClick={() => stepAmount(1)}
            className="h-9 w-9 rounded-lg hover:bg-white/10 flex items-center justify-center text-slate-300 transition-colors cursor-pointer"
            aria-label="زيادة المبلغ"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        {/* Duration Selector (Left in RTL) */}
        <div className="h-12 rounded-xl bg-[#223045] border border-white/[0.06] flex items-center justify-between px-1.5">
          <button
            type="button"
            onClick={() => stepDuration(-1)}
            className="h-9 w-9 rounded-lg hover:bg-white/10 flex items-center justify-center text-slate-300 transition-colors cursor-pointer"
            aria-label="تقليل المدة"
          >
            <Minus className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setOpenPicker((p) => (p === 'duration' ? null : 'duration'))}
            className="flex flex-col items-center justify-center cursor-pointer px-1"
          >
            <span className="text-sm font-bold text-white leading-tight font-mono-num" dir="ltr">
              {formatDuration(durationSec)}
            </span>
            <span className="text-[10px] text-slate-400 leading-tight">إغلاق تلقائي</span>
          </button>

          <button
            type="button"
            onClick={() => stepDuration(1)}
            className="h-9 w-9 rounded-lg hover:bg-white/10 flex items-center justify-center text-slate-300 transition-colors cursor-pointer"
            aria-label="زيادة المدة"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Row 2: Buy (شراء) and Sell (بيع) Buttons */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          disabled={isSubmitting}
          onClick={() => onExecuteTrade('call')}
          className="h-14 rounded-xl bg-[#10B981] hover:bg-[#0EA572] active:scale-[0.98] disabled:opacity-60 text-white flex items-center justify-between px-4 transition-all cursor-pointer shadow-lg shadow-emerald-600/20"
        >
          <div className="flex flex-col items-start">
            <span className="text-base font-extrabold leading-tight">شراء</span>
            <span className="text-xs font-bold text-emerald-100 leading-tight font-mono-num">
              {payoutPct}%
            </span>
          </div>
          <TrendingUp className="w-6 h-6 text-white/90" />
        </button>

        <button
          type="button"
          disabled={isSubmitting}
          onClick={() => onExecuteTrade('put')}
          className="h-14 rounded-xl bg-[#EF4444] hover:bg-[#DC2626] active:scale-[0.98] disabled:opacity-60 text-white flex items-center justify-between px-4 transition-all cursor-pointer shadow-lg shadow-rose-600/20"
        >
          <div className="flex flex-col items-start">
            <span className="text-base font-extrabold leading-tight">بيع</span>
            <span className="text-xs font-bold text-rose-100 leading-tight font-mono-num">
              {payoutPct}%
            </span>
          </div>
          <TrendingDown className="w-6 h-6 text-white/90" />
        </button>
      </div>
    </div>
  );
};
