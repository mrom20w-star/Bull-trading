import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Info, Minus, Users, X } from 'lucide-react';
import { SOCIAL_LEADERS } from '../data/assets';
import { formatMoney, formatShortMoney } from '../lib/currency';
import { analyzeTechnicalSignal } from './TradingChart';
import type { Asset, TickPoint, Trade } from '../types';

interface RightPanelDrawerProps {
  open: boolean;
  onClose: () => void;
  trades: Trade[];
  assets: Asset[];
  activeAsset: Asset;
  onlineTraders: number;
  livePrices: Record<string, number>;
  historyByAsset?: Record<string, TickPoint[]>;
  onSelectAsset: (asset: Asset) => void;
  isDesktopDocked?: boolean;
}

export const RightPanelDrawer: React.FC<RightPanelDrawerProps> = ({
  open,
  onClose,
  trades,
  assets,
  activeAsset,
  onlineTraders,
  livePrices,
  historyByAsset,
  onSelectAsset,
  isDesktopDocked = false,
}) => {
  const [tab, setTab] = useState<'deals' | 'trends' | 'social'>('deals');
  const [trendTf, setTrendTf] = useState<'1m' | '3m' | '5m'>('1m');

  const activeTech = useMemo(() => {
    const pts = historyByAsset?.[activeAsset.id] || [];
    return analyzeTechnicalSignal(pts);
  }, [historyByAsset, activeAsset.id]);

  const sentimentBuyPct = activeTech.buyPct;

  const trendsList = useMemo(() => {
    const tfBias = trendTf === '1m' ? 0 : trendTf === '3m' ? 1 : 2;
    return assets
      .filter((a) => a.isActive)
      .slice(0, 20)
      .map((a, idx) => {
        const pts = historyByAsset?.[a.id];
        if (pts && pts.length >= 12) {
          const sig = analyzeTechnicalSignal(pts).signal;
          const mapped: 'buy' | 'strong_sell' | 'sell' | 'neutral' =
            sig === 'strong_buy' || sig === 'buy'
              ? 'buy'
              : sig === 'strong_sell'
              ? 'strong_sell'
              : sig === 'sell'
              ? 'sell'
              : 'neutral';
          return { asset: a, signal: mapped };
        }
        const curr = livePrices[a.id] ?? a.basePrice;
        const deltaRatio = (curr - a.basePrice) / Math.max(0.0001, a.volatility);
        const biased = deltaRatio + (tfBias === 1 ? 0.35 : tfBias === 2 ? -0.35 : 0) + ((idx % 3) - 1) * 0.2;
        const signal: 'buy' | 'strong_sell' | 'sell' | 'neutral' =
          biased > 0.7 ? 'buy' : biased < -1.2 ? 'strong_sell' : biased < -0.4 ? 'sell' : 'neutral';
        return { asset: a, signal };
      });
  }, [assets, trendTf, livePrices, historyByAsset]);

  if (!open && !isDesktopDocked) return null;

  const content = (
    <div className="flex flex-col h-full bg-[#181316] text-white border-r border-white/[0.06]">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.06]">
        {!isDesktopDocked ? (
          <button
            type="button"
            onClick={onClose}
            className="h-9 w-9 rounded-xl hover:bg-white/10 flex items-center justify-center text-slate-300 cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        ) : (
          <div className="w-4" />
        )}
        <h3 className="text-sm font-bold">الصفقات الأخيرة</h3>
        <div className="w-9" />
      </div>

      {/* 3 Sub-tabs */}
      <div className="grid grid-cols-3 border-b border-white/[0.06] text-xs font-bold">
        <button
          type="button"
          onClick={() => setTab('deals')}
          className={`py-3 border-b-2 transition-colors cursor-pointer ${
            tab === 'deals'
              ? 'border-[#DC2626] text-white'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          الصفقات
        </button>
        <button
          type="button"
          onClick={() => setTab('trends')}
          className={`py-3 border-b-2 transition-colors cursor-pointer ${
            tab === 'trends'
              ? 'border-[#DC2626] text-white'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          الرائج
        </button>
        <button
          type="button"
          onClick={() => setTab('social')}
          className={`py-3 border-b-2 transition-colors cursor-pointer ${
            tab === 'social'
              ? 'border-[#DC2626] text-white'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          الاجتماعية
        </button>
      </div>

      {/* Tab Content */}
      <div className="flex-1 overflow-y-auto">
        {tab === 'deals' && (
          <div className="p-4">
            {trades.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-center gap-3">
                <div className="w-14 h-14 rounded-full bg-[#271D22] flex items-center justify-center text-slate-400">
                  <Info className="w-7 h-7" />
                </div>
                <p className="text-sm font-semibold text-slate-300">القائمة فارغة</p>
                {!isDesktopDocked && (
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-6 py-2.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-bold cursor-pointer"
                  >
                    التداول
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-2.5">
                {trades.map((tr) => {
                  const isCall = tr.direction === 'call';
                  const cur = tr.currency || 'USD';
                  const statusLabel =
                    tr.status === 'open'
                      ? 'مفتوحة'
                      : tr.status === 'won'
                      ? `ربح +${formatMoney(tr.profit, cur)}`
                      : tr.status === 'tie'
                      ? 'تعادل'
                      : `خسارة -${formatMoney(tr.amount, cur)}`;
                  return (
                    <div
                      key={tr.id}
                      className="rounded-xl bg-[#271D22] border border-white/[0.06] p-3 flex items-center justify-between"
                    >
                      <div className="flex items-center gap-2.5">
                        <div
                          className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                            isCall
                              ? 'bg-emerald-500/20 text-emerald-400'
                              : 'bg-rose-500/20 text-rose-400'
                          }`}
                        >
                          {isCall ? (
                            <ArrowUp className="w-4 h-4" />
                          ) : (
                            <ArrowDown className="w-4 h-4" />
                          )}
                        </div>
                        <div>
                          <div className="text-xs font-bold text-white" dir="ltr">
                            {tr.symbol}
                          </div>
                          <div className="text-[11px] text-slate-400 font-mono-num">
                            {formatShortMoney(tr.amount, cur)} ·{' '}
                            {tr.accountMode === 'demo' ? 'تجريبي' : 'حقيقي'}
                          </div>
                        </div>
                      </div>

                      <div className="text-left">
                        <div
                          className={`text-xs font-bold font-mono-num ${
                            tr.status === 'won'
                              ? 'text-emerald-400'
                              : tr.status === 'lost'
                              ? 'text-rose-400'
                              : tr.status === 'open'
                              ? 'text-amber-400'
                              : 'text-slate-300'
                          }`}
                        >
                          {statusLabel}
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono-num">
                          {new Date(tr.openedAt).toLocaleTimeString('en-GB', {
                            hour: '2-digit',
                            minute: '2-digit',
                            second: '2-digit',
                          })}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {tab === 'trends' && (
          <div className="p-3 space-y-3">
            {/* Timeframe Selector */}
            <div className="grid grid-cols-3 gap-1.5 bg-[#120E10] p-1 rounded-xl border border-white/[0.05]">
              {(
                [
                  { id: '1m', label: '1 دقائق' },
                  { id: '3m', label: '3 دقائق' },
                  { id: '5m', label: '5 دقائق' },
                ] as const
              ).map((tf) => (
                <button
                  key={tf.id}
                  type="button"
                  onClick={() => setTrendTf(tf.id)}
                  className={`py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    trendTf === tf.id
                      ? 'bg-[#DC2626] text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {tf.label}
                </button>
              ))}
            </div>

            <div className="text-[11px] font-semibold text-slate-400 px-1">الأصول المحددة</div>
            <button
              type="button"
              onClick={() => {
                onSelectAsset(activeAsset);
                if (!isDesktopDocked) onClose();
              }}
              className="w-full rounded-xl bg-[#271D22] p-3 flex items-center justify-between hover:bg-[#33252C] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2.5">
                <span className="text-base">{activeAsset.flagLeft || activeAsset.emojiIcon || '📈'}</span>
                <div className="text-right">
                  <div className="text-xs font-bold text-white" dir="ltr">
                    {activeAsset.symbol}
                  </div>
                  <div className="text-[11px] font-semibold text-emerald-400">شراء</div>
                </div>
              </div>
              <ArrowUp className="w-4 h-4 text-emerald-400" />
            </button>

            <div className="text-[11px] font-semibold text-slate-400 px-1 pt-1">
              الأصول الأكثر تداولاً
            </div>

            <div className="divide-y divide-white/[0.04]">
              {trendsList.map(({ asset, signal }) => (
                <button
                  key={asset.id}
                  type="button"
                  onClick={() => {
                    onSelectAsset(asset);
                    if (!isDesktopDocked) onClose();
                  }}
                  className="w-full py-2.5 px-2 flex items-center justify-between hover:bg-white/[0.04] rounded-lg transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="text-sm w-6 text-center">
                      {asset.flagLeft || asset.emojiIcon || asset.brandText || '•'}
                    </span>
                    <div className="text-right">
                      <div className="text-xs font-bold text-white" dir="ltr">
                        {asset.symbol}
                      </div>
                      <div
                        className={`text-[11px] font-semibold ${
                          signal === 'buy'
                            ? 'text-emerald-400'
                            : signal === 'sell' || signal === 'strong_sell'
                            ? 'text-rose-400'
                            : 'text-slate-400'
                        }`}
                      >
                        {signal === 'buy'
                          ? 'شراء'
                          : signal === 'strong_sell'
                          ? 'بيع قوي'
                          : signal === 'sell'
                          ? 'بيع'
                          : 'محايد'}
                      </div>
                    </div>
                  </div>
                  {signal === 'buy' ? (
                    <ArrowUp className="w-4 h-4 text-emerald-400" />
                  ) : signal === 'sell' || signal === 'strong_sell' ? (
                    <ArrowDown className="w-4 h-4 text-rose-400" />
                  ) : (
                    <Minus className="w-4 h-4 text-slate-400" />
                  )}
                </button>
              ))}
            </div>
          </div>
        )}

        {tab === 'social' && (
          <div className="p-3.5 space-y-4">
            {/* Global stats row */}
            <div className="grid grid-cols-3 gap-2 text-center bg-[#271D22] rounded-xl p-3 border border-white/[0.05]">
              <div>
                <div className="text-xs font-bold text-white font-mono-num">{onlineTraders}</div>
                <div className="text-[10px] text-slate-400">متصل</div>
              </div>
              <div>
                <div className="text-xs font-bold text-white font-mono-num">8,605,948</div>
                <div className="text-[10px] text-slate-400">حجم التداول</div>
              </div>
              <div>
                <div className="text-xs font-bold text-white font-mono-num">4,426</div>
                <div className="text-[10px] text-slate-400">الصفقات المفتوحة</div>
              </div>
            </div>

            {/* Active Asset Social Sentiment */}
            <div className="bg-[#271D22] rounded-xl p-3 border border-white/[0.05] space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-white" dir="ltr">
                  {activeAsset.symbol}
                </span>
                <span className="text-[11px] text-slate-300 flex items-center gap-1 font-mono-num">
                  <Users className="w-3.5 h-3.5 text-red-400" />
                  211
                </span>
              </div>

              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>حجم: <strong className="text-white font-mono-num">1,921,456</strong></span>
                <span>الصفقات: <strong className="text-white font-mono-num">1,081</strong></span>
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-[11px] font-bold font-mono-num">
                  <span className="text-emerald-400">{sentimentBuyPct}%</span>
                  <span className="text-rose-400">{100 - sentimentBuyPct}%</span>
                </div>
                <div className="h-2 rounded-full bg-rose-500 overflow-hidden flex">
                  <div
                    className="h-full bg-emerald-500 transition-all duration-500"
                    style={{ width: `${sentimentBuyPct}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Round Leaders */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px] text-slate-400 px-1">
                <span>أفضل المتداولين الآن</span>
                <span className="font-mono-num">9,381 صفقة · $6,432,020</span>
              </div>
              <div className="space-y-1.5">
                {SOCIAL_LEADERS.map((leader) => (
                  <div
                    key={leader.rank}
                    className="flex items-center justify-between rounded-xl bg-[#271D22]/70 px-3 py-2"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="text-xs font-bold text-slate-400 w-4 font-mono-num">
                        {leader.rank}
                      </span>
                      <div
                        className="w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold text-white"
                        style={{ backgroundColor: leader.bg }}
                      >
                        {leader.initials}
                      </div>
                      <div>
                        <div className="text-xs font-bold text-white">{leader.name}</div>
                        <div className="text-[10px] text-slate-400" dir="ltr">
                          {leader.asset}
                        </div>
                      </div>
                    </div>
                    <span className="text-xs font-bold text-emerald-400 font-mono-num" dir="ltr">
                      +${leader.profit.toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  if (isDesktopDocked) {
    return content;
  }

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-black/60 backdrop-blur-xs">
      <div className="w-full max-w-sm h-full shadow-2xl">{content}</div>
    </div>
  );
};
