import React, { useMemo, useState } from 'react';
import { Info, Search, Star, X } from 'lucide-react';
import type { Asset, AssetCategory } from '../types';

interface AssetsModalProps {
  open: boolean;
  assets: Asset[];
  activeAssetId: string;
  favorites: string[];
  livePrices: Record<string, number>;
  onToggleFavorite: (assetId: string) => void;
  onSelectAsset: (asset: Asset) => void;
  onClose: () => void;
}

const CATEGORIES: Array<{ id: 'all' | 'fav' | AssetCategory; label: string }> = [
  { id: 'fav', label: '★' },
  { id: 'indices', label: 'المؤشرات' },
  { id: 'commodities', label: 'السلع' },
  { id: 'currencies', label: 'العملات' },
  { id: 'etf', label: 'ETF' },
  { id: 'stocks', label: 'الأسهم' },
];

const MiniSparkline: React.FC<{ data: number[]; positive: boolean }> = ({ data, positive }) => {
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = Math.max(1, max - min);
  const w = 68;
  const h = 24;
  const pts = data
    .map((v, idx) => {
      const x = (idx / Math.max(1, data.length - 1)) * w;
      const y = h - 2 - ((v - min) / range) * (h - 4);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  const color = positive ? '#10B981' : '#EF4444';

  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="shrink-0">
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pts}
      />
    </svg>
  );
};

export const AssetsModal: React.FC<AssetsModalProps> = ({
  open,
  assets,
  activeAssetId,
  favorites,
  livePrices,
  onToggleFavorite,
  onSelectAsset,
  onClose,
}) => {
  const [mainTab, setMainTab] = useState<'trading' | 'stocks'>('trading');
  const [category, setCategory] = useState<'all' | 'fav' | AssetCategory>('all');
  const [search, setSearch] = useState('');
  const [previewAssetId, setPreviewAssetId] = useState<string>(activeAssetId);
  const [showInfoSheet, setShowInfoSheet] = useState(false);

  const filteredAssets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return assets.filter((a) => {
      if (mainTab === 'stocks' && a.category !== 'stocks') return false;
      if (mainTab === 'trading') {
        if (category === 'fav' && !favorites.includes(a.id)) return false;
        if (category !== 'all' && category !== 'fav' && a.category !== category) return false;
      }
      if (q) {
        return (
          a.symbol.toLowerCase().includes(q) ||
          a.nameAr.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [assets, mainTab, category, favorites, search]);

  const previewAsset = useMemo(
    () => assets.find((a) => a.id === previewAssetId) || assets[0],
    [assets, previewAssetId]
  );

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 bg-[#192332] flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.06]">
        <button
          type="button"
          onClick={onClose}
          className="h-10 w-10 rounded-xl hover:bg-white/10 flex items-center justify-center text-slate-300 cursor-pointer"
          aria-label="إغلاق"
        >
          <X className="w-5 h-5" />
        </button>
        <h2 className="text-base font-bold text-white">أصول</h2>
        <div className="w-10" />
      </div>

      {/* Main Segmented Tabs (التداول | الأسهم) */}
      <div className="px-4 pt-3">
        <div className="grid grid-cols-2 bg-[#141C28] rounded-xl p-1 border border-white/[0.05]">
          <button
            type="button"
            onClick={() => setMainTab('trading')}
            className={`py-2 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
              mainTab === 'trading'
                ? 'bg-[#26354B] text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            التداول
          </button>
          <button
            type="button"
            onClick={() => setMainTab('stocks')}
            className={`py-2 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
              mainTab === 'stocks'
                ? 'bg-[#26354B] text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            الأسهم
          </button>
        </div>
      </div>

      {/* Search Bar */}
      <div className="px-4 pt-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث في الأسهم"
            className="w-full h-10 bg-[#223045] border border-white/[0.06] rounded-xl pr-10 pl-4 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-[#2979FF]"
          />
        </div>
      </div>

      {/* Category Filter Row */}
      {mainTab === 'trading' && (
        <div className="flex items-center gap-1.5 px-4 pt-3 pb-1 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => setCategory('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              category === 'all'
                ? 'bg-[#2979FF] text-white'
                : 'bg-[#223045] text-slate-300 hover:bg-[#2A3B55]'
            }`}
          >
            الكل
          </button>
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategory(c.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                category === c.id
                  ? 'bg-[#2979FF] text-white'
                  : 'bg-[#223045] text-slate-300 hover:bg-[#2A3B55]'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      )}

      {/* Column Headers */}
      <div className="grid grid-cols-12 items-center px-4 py-2 text-[11px] font-semibold text-slate-400 border-b border-white/[0.05]">
        <div className="col-span-6">سهم</div>
        <div className="col-span-3 text-center">
          {mainTab === 'stocks' ? 'تغير' : 'الربح'}
        </div>
        <div className="col-span-3 text-left">1 يوم</div>
      </div>

      {/* Asset List */}
      <div className="flex-1 overflow-y-auto divide-y divide-white/[0.04]">
        {filteredAssets.length === 0 ? (
          <div className="py-16 text-center text-slate-400 text-sm">
            لا توجد أصول مطابقة لبحثك
          </div>
        ) : (
          filteredAssets.map((a) => {
            const isSelected = previewAssetId === a.id;
            const isFav = favorites.includes(a.id);
            const trendUp =
              mainTab === 'stocks'
                ? (a.stockChange ?? 0) >= 0
                : a.sparkline[a.sparkline.length - 1] >= a.sparkline[0];
            const currentPrice = livePrices[a.id] ?? a.basePrice;

            return (
              <div
                key={a.id}
                onClick={() => {
                  setPreviewAssetId(a.id);
                  if (a.isActive) {
                    onSelectAsset(a);
                  }
                }}
                className={`grid grid-cols-12 items-center px-4 py-3 cursor-pointer transition-colors ${
                  isSelected ? 'bg-[#2979FF]/15' : 'hover:bg-white/[0.03]'
                } ${!a.isActive ? 'opacity-60' : ''}`}
              >
                {/* Asset Name + Icon + Star */}
                <div className="col-span-6 flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleFavorite(a.id);
                    }}
                    className="p-1 text-slate-400 hover:text-amber-400 shrink-0 cursor-pointer"
                    aria-label="تفضيل"
                  >
                    <Star
                      className={`w-4 h-4 ${
                        isFav ? 'fill-amber-400 text-amber-400' : ''
                      }`}
                    />
                  </button>

                  {/* Avatar / Flag / Brand icon */}
                  <div
                    className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 border border-white/10"
                    style={{
                      backgroundColor: a.brandColor || '#26354B',
                      color: '#FFFFFF',
                    }}
                  >
                    {a.flagLeft ? (
                      <span className="text-sm leading-none">
                        {a.flagLeft}
                      </span>
                    ) : a.emojiIcon ? (
                      <span className="text-sm leading-none">{a.emojiIcon}</span>
                    ) : (
                      <span className="text-[10px] font-extrabold">{a.brandText || a.symbol.slice(0, 2)}</span>
                    )}
                  </div>

                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate" dir="ltr">
                      {a.symbol}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">
                      {a.isActive ? a.nameAr : `غير نشط حتى: ${a.inactiveUntil}`}
                    </div>
                  </div>
                </div>

                {/* Profit % or Stock Change */}
                <div className="col-span-3 text-center font-mono-num">
                  {!a.isActive ? (
                    <span className="text-[11px] text-slate-500">مغلق</span>
                  ) : mainTab === 'stocks' ? (
                    <div className="flex flex-col items-center">
                      <span
                        className={`text-xs font-bold ${
                          (a.stockChange ?? 0) >= 0 ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                        dir="ltr"
                      >
                        {(a.stockChange ?? 0) >= 0 ? '+' : ''}
                        {(a.stockChange ?? 0).toFixed(2)} ({(a.stockChangePct ?? 0).toFixed(2)}%)
                      </span>
                      <span className="text-[10px] text-slate-400" dir="ltr">
                        ${currentPrice.toFixed(a.decimals)}
                      </span>
                    </div>
                  ) : (
                    <span className="text-sm font-bold text-[#38BDF8] font-mono-num">
                      {a.payout}%
                    </span>
                  )}
                </div>

                {/* Mini Sparkline */}
                <div className="col-span-3 flex justify-end">
                  <MiniSparkline data={a.sparkline} positive={trendUp} />
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Asset Info Inline Drawer */}
      {showInfoSheet && previewAsset && (
        <div className="bg-[#1E2B3E] border-t border-white/10 p-4 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Info className="w-4 h-4 text-blue-400" />
              <span className="text-sm font-bold text-white" dir="ltr">
                {previewAsset.symbol}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowInfoSheet(false)}
              className="text-xs text-slate-400 hover:text-white cursor-pointer"
            >
              إخفاء
            </button>
          </div>
          <div className="grid grid-cols-3 gap-2 text-xs">
            <div className="bg-[#26354B] rounded-xl p-2.5">
              <div className="text-slate-400 text-[10px]">العائد المتوقع</div>
              <div className="font-bold text-emerald-400 font-mono-num">{previewAsset.payout}%</div>
            </div>
            <div className="bg-[#26354B] rounded-xl p-2.5">
              <div className="text-slate-400 text-[10px]">السعر المباشر</div>
              <div className="font-bold text-white font-mono-num" dir="ltr">
                {(livePrices[previewAsset.id] ?? previewAsset.basePrice).toFixed(previewAsset.decimals)}
              </div>
            </div>
            <div className="bg-[#26354B] rounded-xl p-2.5">
              <div className="text-slate-400 text-[10px]">الحالة</div>
              <div className="font-bold text-white">
                {previewAsset.isActive ? 'متاح الآن' : previewAsset.inactiveUntil}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Action Bar */}
      <div className="grid grid-cols-2 gap-3 p-3.5 bg-[#141C28] border-t border-white/[0.06]">
        <button
          type="button"
          onClick={() => setShowInfoSheet((s) => !s)}
          className="h-12 rounded-xl bg-[#26354B] hover:bg-[#2F415B] text-white text-sm font-bold transition-colors cursor-pointer"
        >
          عرض المعلومات
        </button>
        <button
          type="button"
          disabled={!previewAsset?.isActive}
          onClick={() => {
            if (previewAsset?.isActive) {
              onSelectAsset(previewAsset);
              onClose();
            }
          }}
          className="h-12 rounded-xl bg-[#2979FF] hover:bg-[#1E6BFF] disabled:opacity-50 text-white text-sm font-bold transition-colors cursor-pointer"
        >
          اختر الأصل
        </button>
      </div>
    </div>
  );
};
