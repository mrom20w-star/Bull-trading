import React, { useEffect, useState } from 'react';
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
  { label: '00:00:05', sec: 5 },
  { label: '00:00:10', sec: 10 },
  { label: '00:00:15', sec: 15 },
  { label: '00:00:30', sec: 30 },
  { label: '00:01:00', sec: 60 },
  { label: '00:05:00', sec: 300 },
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
  const [customAmountInput, setCustomAmountInput] = useState<string>(String(amount));
  const meta = CURRENCY_META[currency];

  useEffect(() => {
    setCustomAmountInput(String(amount));
  }, [amount]);

  const stepDuration = (delta: number) => {
    if (delta > 0) {
      if (durationSec < 15) onChangeDuration(Math.min(15, durationSec + 5));
      else if (durationSec < 60) onChangeDuration(Math.min(60, durationSec + 15));
      else onChangeDuration(Math.min(3600, durationSec + 60));
    } else {
      if (durationSec <= 15) onChangeDuration(Math.max(5, durationSec - 5));
      else if (durationSec <= 60) onChangeDuration(Math.max(15, durationSec - 15));
      else onChangeDuration(Math.max(60, durationSec - 60));
    }
  };

  const stepAmount = (delta: number) => {
    const baseStep = currency === 'EGP' ? 25 : currency === 'KWD' ? 2 : 10;
    const step = amount < baseStep * 2 ? Math.max(meta.minTrade, Math.round(baseStep / 2)) : baseStep;
    onChangeAmount(Math.max(meta.minTrade, Math.min(meta.maxTrade, amount + delta * step)));
  };

  const applyCustomAmount = (e?: React.FormEvent) => {
    e?.preventDefault();
    const parsed = Number(customAmountInput);
    if (Number.isFinite(parsed) && parsed > 0) {
      const clamped = Math.max(meta.minTrade, Math.min(meta.maxTrade, Number(parsed.toFixed(2))));
      onChangeAmount(clamped);
    }
    setOpenPicker(null);
  };

  return (
    <div className="relative z-20 bg-[#181316] border-t border-white/[0.06] px-3 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] select-none shrink-0">
      {/* Duration Picker Popover */}
      {openPicker === 'duration' && (
        <div className="absolute bottom-full right-3 left-3 mb-2 rounded-2xl bg-[#21191D] border border-white/10 p-3 shadow-2xl z-30">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-slate-300">مدة الإغلاق التلقائي</span>
            <button
              type="button"
              onClick={() => setOpenPicker(null)}
              className="text-xs text-red-400 font-semibold cursor-pointer"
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
                    ? 'bg-[#DC2626] text-white'
                    : 'bg-[#2F2229] text-slate-200 hover:bg-[#3D2D35]'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Amount Picker & Direct Input Sheet (matching video 00:29 - 00:36) */}
      {openPicker === 'amount' && (
        <div className="absolute bottom-full right-3 left-3 mb-2 rounded-2xl bg-[#21191D] border border-white/10 p-3.5 shadow-2xl z-30 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-200">أدخل قيمة الصفقة ({currency})</span>
            <button
              type="button"
              onClick={() => setOpenPicker(null)}
              className="text-xs text-red-400 font-semibold cursor-pointer"
            >
              إغلاق
            </button>
          </div>

          <form onSubmit={applyCustomAmount} className="flex items-center gap-2">
            <div className="relative flex-1">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 font-mono-num">
                {meta.shortSymbol}
              </span>
              <input
                type="number"
                inputMode="decimal"
                step="any"
                min={meta.minTrade}
                max={meta.maxTrade}
                autoFocus
                value={customAmountInput}
                onChange={(e) => {
                  setCustomAmountInput(e.target.value);
                  const val = Number(e.target.value);
                  if (Number.isFinite(val) && val >= meta.minTrade && val <= meta.maxTrade) {
                    onChangeAmount(val);
                  }
                }}
                className="w-full h-11 rounded-xl bg-[#120E10] border border-red-500/40 pl-12 pr-3 text-base font-extrabold text-white font-mono-num focus:outline-none focus:border-[#DC2626]"
                dir="ltr"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                const halved = Math.max(meta.minTrade, Math.round(amount / 2));
                onChangeAmount(halved);
              }}
              className="h-11 px-3 rounded-xl bg-[#2F2229] hover:bg-[#3D2D35] text-xs font-extrabold text-slate-200 font-mono-num cursor-pointer"
            >
              ÷2
            </button>
            <button
              type="button"
              onClick={() => {
                const doubled = Math.min(meta.maxTrade, Math.round(amount * 2));
                onChangeAmount(doubled);
              }}
              className="h-11 px-3 rounded-xl bg-[#2F2229] hover:bg-[#3D2D35] text-xs font-extrabold text-slate-200 font-mono-num cursor-pointer"
            >
              ×2
            </button>
            <button
              type="submit"
              className="h-11 px-4 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-xs font-extrabold text-white cursor-pointer"
            >
              تأكيد
            </button>
          </form>

          <div className="grid grid-cols-4 gap-2">
            {meta.presets.map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => {
                  onChangeAmount(val);
                  setOpenPicker(null);
                }}
                className={`py-2 rounded-xl font-mono-num text-xs font-bold transition-colors cursor-pointer ${
                  amount === val
                    ? 'bg-[#DC2626] text-white'
                    : 'bg-[#2F2229] text-slate-200 hover:bg-[#3D2D35]'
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
        <div className="h-12 rounded-xl bg-[#271D22] border border-white/[0.06] flex items-center justify-between px-1.5">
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
        <div className="h-12 rounded-xl bg-[#271D22] border border-white/[0.06] flex items-center justify-between px-1.5">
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
