import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  BarChart2,
  CandlestickChart,
  ChevronLeft,
  Crosshair,
  Info,
  LineChart,
  Minus,
  PencilRuler,
  Plus,
  Trash2,
  TrendingUp,
  X,
  Zap,
} from 'lucide-react';
import { formatMoney } from '../lib/currency';
import type {
  AccountCurrency,
  Asset,
  CandleTimeframeSec,
  ChartDrawing,
  ChartType,
  DrawingLineType,
  FloatingTrader,
  TickPoint,
  Trade,
} from '../types';

export interface SettledPopup {
  id: string;
  profit: number;
  amount: number;
  currency: AccountCurrency;
  exitPrice: number;
  exitTime: number;
  isWin: boolean;
  isTie?: boolean;
}

interface TradingChartProps {
  asset: Asset;
  allAssets?: Asset[];
  history: TickPoint[];
  historyByAsset?: Record<string, TickPoint[]>;
  openTrades: Trade[];
  settledPopups: SettledPopup[];
  durationSec: number;
  tradeAmount: number;
  currency: AccountCurrency;
  showSocialAvatars: boolean;
  showSignals: boolean;
  chartType: ChartType;
  onChangeChartType: (type: ChartType) => void;
  onToggleSignals: () => void;
  onOpenSidePanel: () => void;
  onSelectAsset?: (asset: Asset) => void;
  sidePanelOpen: boolean;
}

const TIMEFRAME_OPTIONS: Array<{ sec: CandleTimeframeSec; num: string; unit: string }> = [
  { sec: 5, num: '5', unit: 'ثوان' },
  { sec: 10, num: '10', unit: 'ثوان' },
  { sec: 15, num: '15', unit: 'ثوان' },
  { sec: 30, num: '30', unit: 'ثوان' },
  { sec: 60, num: '1', unit: 'دقائق' },
  { sec: 300, num: '5', unit: 'دقائق' },
];

const SIMULATED_TRADERS: FloatingTrader[] = [
  {
    id: 't1',
    name: 'فهد',
    initials: 'ف',
    avatarBg: '#10B981',
    direction: 'call',
    amount: 95.5,
    profitDelta: 18,
    priceOffset: -0.35,
    timeOffsetMs: 11000,
  },
  {
    id: 't2',
    name: 'سارة',
    initials: 'س',
    avatarBg: '#8B5CF6',
    direction: 'call',
    amount: 95.5,
    profitDelta: 52,
    priceOffset: -0.18,
    timeOffsetMs: 24000,
  },
  {
    id: 't3',
    name: 'يوسف',
    initials: 'ي',
    avatarBg: '#0EA5E9',
    direction: 'put',
    amount: 50,
    profitDelta: 25,
    priceOffset: 0.25,
    timeOffsetMs: 39000,
  },
  {
    id: 't4',
    name: 'نور',
    initials: 'ن',
    avatarBg: '#EC4899',
    direction: 'call',
    amount: 120,
    profitDelta: 146,
    priceOffset: -0.45,
    timeOffsetMs: 55000,
  },
];

// Cross-browser rounded rect helper (avoids ctx.roundRect crash on iOS Safari < 15.4 / WebViews)
function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.max(0, Math.min(r, Math.min(w, h) / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawArrowTriangle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  dir: 'up' | 'down',
  size = 4
): void {
  ctx.beginPath();
  if (dir === 'up') {
    ctx.moveTo(cx, cy - size);
    ctx.lineTo(cx + size, cy + size * 0.75);
    ctx.lineTo(cx - size, cy + size * 0.75);
  } else {
    ctx.moveTo(cx, cy + size);
    ctx.lineTo(cx + size, cy - size * 0.75);
    ctx.lineTo(cx - size, cy - size * 0.75);
  }
  ctx.closePath();
  ctx.fill();
}

export type SignalStrength = 'strong_buy' | 'buy' | 'neutral' | 'sell' | 'strong_sell';

export function analyzeTechnicalSignal(points: TickPoint[]): {
  signal: SignalStrength;
  labelAr: string;
  buyPct: number;
  rsi: number;
  emaFastSeries: number[];
  emaSlowSeries: number[];
  crossovers: Array<{ index: number; time: number; price: number; type: 'call' | 'put' }>;
} {
  if (points.length < 2) {
    return {
      signal: 'buy',
      labelAr: 'شراء',
      buyPct: 58,
      rsi: 54,
      emaFastSeries: points.map((p) => p.price),
      emaSlowSeries: points.map((p) => p.price),
      crossovers: [],
    };
  }

  const kFast = 2 / (8 + 1);
  const kSlow = 2 / (21 + 1);
  let emaFast = points[0].price;
  let emaSlow = points[0].price;
  const emaFastSeries: number[] = [];
  const emaSlowSeries: number[] = [];
  const crossovers: Array<{ index: number; time: number; price: number; type: 'call' | 'put' }> = [];

  for (let i = 0; i < points.length; i++) {
    const p = points[i].price;
    const prevDiff = emaFast - emaSlow;
    emaFast = p * kFast + emaFast * (1 - kFast);
    emaSlow = p * kSlow + emaSlow * (1 - kSlow);
    emaFastSeries.push(emaFast);
    emaSlowSeries.push(emaSlow);

    if (i > 4) {
      const currDiff = emaFast - emaSlow;
      if (prevDiff <= 0 && currDiff > 0) {
        crossovers.push({ index: i, time: points[i].time, price: p, type: 'call' });
      } else if (prevDiff >= 0 && currDiff < 0) {
        crossovers.push({ index: i, time: points[i].time, price: p, type: 'put' });
      }
    }
  }

  // RSI over tail
  const period = Math.min(14, points.length - 1);
  let gains = 0;
  let losses = 0;
  for (let i = points.length - period; i < points.length; i++) {
    const diff = points[i].price - points[i - 1].price;
    if (diff > 0) gains += diff;
    else losses += Math.abs(diff);
  }
  const avgGain = gains / Math.max(1, period);
  const avgLoss = losses / Math.max(1, period);
  const rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
  const rsi = Math.round(100 - 100 / (1 + rs));

  const lastFast = emaFastSeries[emaFastSeries.length - 1];
  const lastSlow = emaSlowSeries[emaSlowSeries.length - 1];
  const latest = points[points.length - 1].price;
  const momentum = latest >= lastFast ? 1 : -1;
  const trendDir = lastFast >= lastSlow ? 1 : -1;

  let score = trendDir * 2 + momentum;
  if (rsi >= 58) score += 1;
  else if (rsi <= 42) score -= 1;

  const buyPct = Math.max(18, Math.min(88, Math.round(50 + score * 9 + (rsi - 50) * 0.25)));

  let signal: SignalStrength = 'neutral';
  let labelAr = 'محايد';
  if (score >= 3) {
    signal = 'strong_buy';
    labelAr = 'شراء قوي';
  } else if (score >= 1) {
    signal = 'buy';
    labelAr = 'شراء';
  } else if (score <= -3) {
    signal = 'strong_sell';
    labelAr = 'بيع قوي';
  } else if (score <= -1) {
    signal = 'sell';
    labelAr = 'بيع';
  }

  return {
    signal,
    labelAr,
    buyPct,
    rsi,
    emaFastSeries,
    emaSlowSeries,
    crossovers: crossovers.slice(-8),
  };
}

export const TradingChart: React.FC<TradingChartProps> = ({
  asset,
  allAssets = [],
  history,
  historyByAsset,
  openTrades,
  settledPopups,
  durationSec,
  tradeAmount,
  currency,
  showSocialAvatars,
  showSignals,
  chartType,
  onChangeChartType,
  onToggleSignals,
  onOpenSidePanel,
  onSelectAsset,
  sidePanelOpen,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [visibleWindowMs, setVisibleWindowMs] = useState<number>(65_000);
  const [panOffsetMs, setPanOffsetMs] = useState<number>(0);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  // Chart Pattern Modal State (matching Video 1 & screenshots)
  const [patternModalOpen, setPatternModalOpen] = useState(false);
  const [candleTimeframeSec, setCandleTimeframeSec] = useState<CandleTimeframeSec>(5);
  const [autoZoom, setAutoZoom] = useState<boolean>(true);
  const [showTimer, setShowTimer] = useState<boolean>(true);

  const [draftType, setDraftType] = useState<ChartType>(chartType);
  const [draftTf, setDraftTf] = useState<CandleTimeframeSec>(5);
  const [draftAutoZoom, setDraftAutoZoom] = useState<boolean>(true);
  const [draftShowTimer, setDraftShowTimer] = useState<boolean>(true);

  // Drawing Tools Modal State (الخطوط - matching Video 1)
  const [drawingsModalOpen, setDrawingsModalOpen] = useState(false);
  const [drawingsTab, setDrawingsTab] = useState<'new' | 'added'>('new');
  const [drawings, setDrawings] = useState<ChartDrawing[]>([]);

  // Live Signals Popover (especially helpful on iPhone)
  const [signalsSheetOpen, setSignalsSheetOpen] = useState(false);

  const [chartSize, setChartSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });

  const dragStateRef = useRef<{ active: boolean; startX: number; startPan: number }>({
    active: false,
    startX: 0,
    startPan: 0,
  });

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 200);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const syncSize = () => {
      setChartSize({ w: el.clientWidth, h: el.clientHeight });
    };
    syncSize();
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(syncSize);
      ro.observe(el);
    }
    window.addEventListener('resize', syncSize);
    window.addEventListener('orientationchange', syncSize);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', syncSize);
      window.removeEventListener('orientationchange', syncSize);
    };
  }, []);

  // Ensure chart always has at least a baseline points array even before first snapshot arrives on slow iOS networks
  const effectiveHistory = useMemo<TickPoint[]>(() => {
    if (history.length >= 2) return history;
    const base = asset.basePrice;
    const now = nowMs;
    const seed: TickPoint[] = [];
    let p = base;
    for (let i = 30; i >= 0; i--) {
      const wave = Math.sin((now - i * 1000) / 5000 + base) * asset.volatility * 0.65;
      p = Number((base + wave).toFixed(asset.decimals));
      seed.push({ time: now - i * 1000, price: p });
    }
    return seed;
  }, [history, asset.basePrice, asset.volatility, asset.decimals, nowMs]);

  const latestPrice = useMemo(() => {
    if (effectiveHistory.length === 0) return asset.basePrice;
    return effectiveHistory[effectiveHistory.length - 1].price;
  }, [effectiveHistory, asset.basePrice]);

  const techAnalysis = useMemo(() => analyzeTechnicalSignal(effectiveHistory), [effectiveHistory]);

  const openPatternModal = () => {
    setDraftType(chartType);
    setDraftTf(candleTimeframeSec);
    setDraftAutoZoom(autoZoom);
    setDraftShowTimer(showTimer);
    setPatternModalOpen(true);
  };

  const handleConfirmPattern = () => {
    onChangeChartType(draftType);
    setCandleTimeframeSec(draftTf);
    setAutoZoom(draftAutoZoom);
    setShowTimer(draftShowTimer);
    if (draftAutoZoom && (draftType === 'candles' || draftType === 'bars')) {
      const idealWin = Math.max(45_000, Math.min(260_000, draftTf * 1000 * 18));
      setVisibleWindowMs(idealWin);
      setPanOffsetMs(0);
    }
    setPatternModalOpen(false);
  };

  const handleAddDrawing = (type: DrawingLineType) => {
    const tipTime =
      effectiveHistory.length > 0 ? effectiveHistory[effectiveHistory.length - 1].time : nowMs;
    const lookbackIdx = Math.max(0, effectiveHistory.length - 18);
    const startPt = effectiveHistory[lookbackIdx] || { time: tipTime - 18_000, price: latestPrice };

    const newItem: ChartDrawing = {
      id: `drw-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type,
      price: latestPrice,
      time: type === 'ray' ? startPt.time : tipTime,
      endPrice: latestPrice,
      endTime: tipTime,
      color: '#F59E0B',
    };
    setDrawings((prev) => [newItem, ...prev]);
    setDrawingsModalOpen(false);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = container.clientWidth;
    const height = container.clientHeight;
    if (width === 0 || height === 0) return;

    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Background
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, '#181316');
    bgGrad.addColorStop(1, '#120E10');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    const isNarrow = width < 440;
    const padTop = showSignals ? 46 : 34;
    const padBottom = 32;
    const padLeft = isNarrow ? 74 : 86;
    const padRight = isNarrow ? 16 : 24;
    const plotW = Math.max(100, width - padLeft - padRight);
    const plotH = Math.max(100, height - padTop - padBottom);

    const futureSpaceMs = Math.max(durationSec * 1000 * 1.4, visibleWindowMs * 0.28);
    const rightTime = nowMs + futureSpaceMs - panOffsetMs;
    const leftTime = rightTime - visibleWindowMs;

    const timeToX = (t: number) => padLeft + ((t - leftTime) / (rightTime - leftTime)) * plotW;

    const visibleTicks = effectiveHistory.filter(
      (pt) => pt.time >= leftTime - 5000 && pt.time <= rightTime + 5000
    );
    const pointsToScale = visibleTicks.length > 2 ? visibleTicks : effectiveHistory.slice(-60);

    let minP = Infinity;
    let maxP = -Infinity;
    for (const pt of pointsToScale) {
      if (pt.price < minP) minP = pt.price;
      if (pt.price > maxP) maxP = pt.price;
    }
    for (const tr of openTrades) {
      if (tr.assetId === asset.id) {
        if (tr.entryPrice < minP) minP = tr.entryPrice;
        if (tr.entryPrice > maxP) maxP = tr.entryPrice;
      }
    }
    if (!Number.isFinite(minP) || !Number.isFinite(maxP)) {
      minP = asset.basePrice * 0.999;
      maxP = asset.basePrice * 1.001;
    }
    const rawRange = Math.max(maxP - minP, asset.volatility * 8);
    minP -= rawRange * 0.24;
    maxP += rawRange * 0.24;

    const priceToY = (p: number) =>
      padTop + (1 - (p - minP) / Math.max(1e-9, maxP - minP)) * plotH;

    // 1. Grid Lines & Axis Labels
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
    ctx.fillStyle = 'rgba(148, 163, 184, 0.55)';
    ctx.font = `500 ${isNarrow ? 10 : 11}px 'IBM Plex Mono', monospace`;

    const hLines = 5;
    for (let i = 0; i <= hLines; i++) {
      const y = padTop + (i / hLines) * plotH;
      ctx.beginPath();
      ctx.moveTo(padLeft, y);
      ctx.lineTo(width - padRight, y);
      ctx.stroke();

      const priceVal = maxP - (i / hLines) * (maxP - minP);
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(priceVal.toFixed(asset.decimals), padLeft - 8, y);
    }

    const vStepMs =
      visibleWindowMs <= 60_000 ? 15_000 : visibleWindowMs <= 180_000 ? 30_000 : 60_000;
    const firstTick = Math.ceil(leftTime / vStepMs) * vStepMs;
    for (let t = firstTick; t <= rightTime; t += vStepMs) {
      const x = timeToX(t);
      if (x < padLeft || x > width - padRight) continue;
      ctx.beginPath();
      ctx.moveTo(x, padTop);
      ctx.lineTo(x, height - padBottom);
      ctx.stroke();

      const d = new Date(t);
      const label = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(
        2,
        '0'
      )}:${String(d.getSeconds()).padStart(2, '0')}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(label, x, height - padBottom + 8);
    }

    // 2. Expiration Vertical Line (Amber/Orange Flag) + Optional Countdown Timer (المؤقت)
    const expTime = nowMs + durationSec * 1000;
    const expX = timeToX(expTime);
    const currentY = priceToY(latestPrice);
    if (expX >= padLeft && expX <= width - padRight) {
      ctx.save();
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.72)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(expX, padTop);
      ctx.lineTo(expX, height - padBottom);
      ctx.stroke();

      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.arc(expX, padTop + 8, 3.5, 0, Math.PI * 2);
      ctx.fill();

      if (showTimer) {
        const activeAssetTrade = openTrades.find(
          (t) => t.assetId === asset.id && t.status === 'open'
        );
        const timerVal = activeAssetTrade
          ? Math.max(0, Math.ceil((activeAssetTrade.expiresAt - nowMs) / 1000))
          : durationSec - (Math.floor(nowMs / 1000) % Math.max(1, durationSec));
        const timerStr = String(timerVal).padStart(2, '0');
        ctx.fillStyle = '#F8FAFC';
        ctx.font = "700 11px 'IBM Plex Mono', monospace";
        ctx.textAlign = 'left';
        ctx.textBaseline = 'bottom';
        ctx.fillText(timerStr, Math.min(width - padRight - 20, expX + 5), currentY - 6);
      }
      ctx.restore();
    }

    // 2B. User-added Drawings (الخطوط)
    for (const drw of drawings) {
      ctx.save();
      ctx.strokeStyle = drw.color || '#F59E0B';
      ctx.lineWidth = 1.6;
      if (drw.type === 'horizontal') {
        const y = priceToY(drw.price);
        if (y >= padTop && y <= height - padBottom) {
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          ctx.moveTo(padLeft, y);
          ctx.lineTo(width - padRight, y);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = '#F59E0B';
          ctx.font = "700 9px 'IBM Plex Mono', monospace";
          ctx.textAlign = 'left';
          ctx.textBaseline = 'bottom';
          ctx.fillText(drw.price.toFixed(asset.decimals), padLeft + 6, y - 3);
        }
      } else if (drw.type === 'vertical') {
        const x = timeToX(drw.time);
        if (x >= padLeft && x <= width - padRight) {
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          ctx.moveTo(x, padTop);
          ctx.lineTo(x, height - padBottom);
          ctx.stroke();
        }
      } else if (drw.type === 'ray') {
        const x1 = timeToX(drw.time);
        const y1 = priceToY(drw.price);
        const x2 = timeToX(drw.endTime ?? drw.time + 15_000);
        const y2 = priceToY(drw.endPrice ?? drw.price);
        const dx = x2 - x1 || 40;
        const dy = y2 - y1;
        const slope = dy / dx;
        const farX = width - padRight;
        const farY = y1 + slope * (farX - x1);
        ctx.beginPath();
        ctx.moveTo(Math.max(padLeft, x1), y1);
        ctx.lineTo(farX, Math.max(padTop, Math.min(height - padBottom, farY)));
        ctx.stroke();
        if (x1 >= padLeft && x1 <= width - padRight) {
          ctx.fillStyle = '#F59E0B';
          ctx.beginPath();
          ctx.arc(x1, y1, 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // 3. Draw Price Series (Area / Line / Candles / Bars) + Peak/Trough Markers
    let peakPoint: { x: number; y: number; price: number } | null = null;
    let troughPoint: { x: number; y: number; price: number } | null = null;

    if (pointsToScale.length >= 2) {
      if (chartType === 'candles' || chartType === 'bars') {
        const candleBucketMs = candleTimeframeSec * 1000;
        const buckets = new Map<
          number,
          { time: number; open: number; high: number; low: number; close: number }
        >();
        for (const pt of pointsToScale) {
          const bKey = Math.floor(pt.time / candleBucketMs) * candleBucketMs;
          const existing = buckets.get(bKey);
          if (!existing) {
            buckets.set(bKey, {
              time: bKey + candleBucketMs / 2,
              open: pt.price,
              high: pt.price,
              low: pt.price,
              close: pt.price,
            });
          } else {
            existing.high = Math.max(existing.high, pt.price);
            existing.low = Math.min(existing.low, pt.price);
            existing.close = pt.price;
          }
        }
        const candleArr = Array.from(buckets.values());
        const candleW = Math.max(
          4,
          Math.min(16, (plotW / Math.max(10, candleArr.length)) * 0.62)
        );
        for (const c of candleArr) {
          const cx = timeToX(c.time);
          if (cx < padLeft || cx > width - padRight) continue;
          const yOpen = priceToY(c.open);
          const yClose = priceToY(c.close);
          const yHigh = priceToY(c.high);
          const yLow = priceToY(c.low);
          const up = c.close >= c.open;
          const color = up ? '#10B981' : '#EF4444';

          if (!peakPoint || c.high > peakPoint.price) {
            peakPoint = { x: cx, y: yHigh, price: c.high };
          }
          if (!troughPoint || c.low < troughPoint.price) {
            troughPoint = { x: cx, y: yLow, price: c.low };
          }

          ctx.strokeStyle = color;
          ctx.fillStyle = color;
          ctx.lineWidth = chartType === 'bars' ? 1.8 : 1.4;
          ctx.beginPath();
          ctx.moveTo(cx, yHigh);
          ctx.lineTo(cx, yLow);
          ctx.stroke();

          if (chartType === 'candles') {
            const bodyTop = Math.min(yOpen, yClose);
            const bodyH = Math.max(2, Math.abs(yClose - yOpen));
            ctx.fillRect(cx - candleW / 2, bodyTop, candleW, bodyH);
          } else {
            // OHLC Bar Chart (شريط): left open tick + right close tick
            const tickW = Math.max(3, Math.min(7, candleW * 0.55));
            ctx.beginPath();
            ctx.moveTo(cx - tickW, yOpen);
            ctx.lineTo(cx, yOpen);
            ctx.moveTo(cx, yClose);
            ctx.lineTo(cx + tickW, yClose);
            ctx.stroke();
          }
        }
      } else {
        ctx.save();
        ctx.beginPath();
        pointsToScale.forEach((pt, idx) => {
          const x = timeToX(pt.time);
          const y = priceToY(pt.price);
          if (idx === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);

          if (x >= padLeft && x <= width - padRight) {
            if (!peakPoint || pt.price > peakPoint.price) {
              peakPoint = { x, y, price: pt.price };
            }
            if (!troughPoint || pt.price < troughPoint.price) {
              troughPoint = { x, y, price: pt.price };
            }
          }
        });
        ctx.strokeStyle = '#EF4444';
        ctx.lineWidth = 2.4;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.stroke();

        if (chartType === 'area') {
          const lastPt = pointsToScale[pointsToScale.length - 1];
          const firstPt = pointsToScale[0];
          ctx.lineTo(timeToX(lastPt.time), height - padBottom);
          ctx.lineTo(timeToX(firstPt.time), height - padBottom);
          ctx.closePath();
          const areaGrad = ctx.createLinearGradient(0, padTop, 0, height - padBottom);
          areaGrad.addColorStop(0, 'rgba(239, 68, 68, 0.34)');
          areaGrad.addColorStop(0.75, 'rgba(239, 68, 68, 0.06)');
          areaGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
          ctx.fillStyle = areaGrad;
          ctx.fill();
        }
        ctx.restore();
      }
    }

    // Local Peak High & Trough Low Labels (matching Video 1)
    if (peakPoint && troughPoint) {
      ctx.save();
      ctx.fillStyle = 'rgba(203, 213, 225, 0.78)';
      ctx.font = "600 10px 'IBM Plex Mono', monospace";
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      const peakX = Math.max(padLeft + 26, Math.min(width - padRight - 26, peakPoint.x));
      ctx.fillText(peakPoint.price.toFixed(asset.decimals), peakX, Math.max(padTop + 14, peakPoint.y - 4));

      ctx.textBaseline = 'top';
      const troughX = Math.max(padLeft + 26, Math.min(width - padRight - 26, troughPoint.x));
      ctx.fillText(
        troughPoint.price.toFixed(asset.decimals),
        troughX,
        Math.min(height - padBottom - 14, troughPoint.y + 4)
      );
      ctx.restore();
    }

    // 3B. Technical Signals Overlay (EMA-8, EMA-21 + Signal Crossover Arrows)
    if (showSignals && effectiveHistory.length >= 4) {
      ctx.save();
      // Draw EMA-8 (Amber/Gold)
      ctx.beginPath();
      let startedFast = false;
      effectiveHistory.forEach((pt, idx) => {
        if (pt.time < leftTime - 5000 || pt.time > rightTime + 5000) return;
        const x = timeToX(pt.time);
        const y = priceToY(techAnalysis.emaFastSeries[idx] ?? pt.price);
        if (!startedFast) {
          ctx.moveTo(x, y);
          startedFast = true;
        } else {
          ctx.lineTo(x, y);
        }
      });
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.78)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Draw EMA-21 (Purple/Pink)
      ctx.beginPath();
      let startedSlow = false;
      effectiveHistory.forEach((pt, idx) => {
        if (pt.time < leftTime - 5000 || pt.time > rightTime + 5000) return;
        const x = timeToX(pt.time);
        const y = priceToY(techAnalysis.emaSlowSeries[idx] ?? pt.price);
        if (!startedSlow) {
          ctx.moveTo(x, y);
          startedSlow = true;
        } else {
          ctx.lineTo(x, y);
        }
      });
      ctx.strokeStyle = 'rgba(168, 85, 247, 0.75)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Ensure visible Up (▲) & Down (▼) signal arrows always appear across the chart on iPhone & Android
      const visibleCrossovers = techAnalysis.crossovers.filter(
        (c) => c.time >= leftTime && c.time <= rightTime
      );
      const swingMarkers: Array<{ time: number; price: number; type: 'call' | 'put' }> = [];
      if (visibleCrossovers.length < 2 && pointsToScale.length >= 10) {
        const stride = Math.max(4, Math.floor(pointsToScale.length / 4));
        for (let idx = stride; idx < pointsToScale.length - 2; idx += stride) {
          const prevP = pointsToScale[idx - 2].price;
          const currP = pointsToScale[idx].price;
          const nextP = pointsToScale[Math.min(pointsToScale.length - 1, idx + 2)].price;
          if (currP <= prevP && currP <= nextP) {
            swingMarkers.push({ time: pointsToScale[idx].time, price: currP, type: 'call' });
          } else if (currP >= prevP && currP >= nextP) {
            swingMarkers.push({ time: pointsToScale[idx].time, price: currP, type: 'put' });
          }
        }
      }

      const signalMarkers =
        visibleCrossovers.length > 0
          ? visibleCrossovers
          : swingMarkers.length > 0
          ? swingMarkers.slice(-4)
          : pointsToScale.length >= 4
          ? [
              {
                index: pointsToScale.length - 1,
                time: pointsToScale[Math.max(0, pointsToScale.length - 4)].time,
                price: pointsToScale[Math.max(0, pointsToScale.length - 4)].price,
                type: (techAnalysis.signal === 'sell' || techAnalysis.signal === 'strong_sell'
                  ? 'put'
                  : 'call') as 'call' | 'put',
              },
            ]
          : [];

      for (const cross of signalMarkers) {
        const cx = timeToX(cross.time);
        const cy = priceToY(cross.price);
        if (cx < padLeft + 14 || cx > width - padRight - 14) continue;

        const isCall = cross.type === 'call';
        const badgeColor = isCall ? '#10B981' : '#EF4444';
        const offsetY = Math.max(
          padTop + 16,
          Math.min(height - padBottom - 16, isCall ? cy + 20 : cy - 20)
        );

        ctx.fillStyle = badgeColor;
        drawRoundRect(ctx, cx - 23, offsetY - 9.5, 46, 19, 5);
        ctx.fill();

        // Crisp vector up/down arrow inside badge (never depends on Unicode glyph support on iOS)
        ctx.fillStyle = '#FFFFFF';
        drawArrowTriangle(ctx, cx + 13, offsetY, isCall ? 'up' : 'down', 3.4);

        ctx.font = "700 9px 'Cairo', sans-serif";
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(isCall ? 'شراء' : 'بيع', cx - 5, offsetY + 0.5);
      }
      ctx.restore();
    }

    // 4. Current Price Horizontal Line & Tip Glow
    const tipTime =
      effectiveHistory.length > 0 ? effectiveHistory[effectiveHistory.length - 1].time : nowMs;
    const tipX = timeToX(tipTime);

    ctx.save();
    ctx.strokeStyle = 'rgba(248, 113, 113, 0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padLeft, currentY);
    ctx.lineTo(width - padRight, currentY);
    ctx.stroke();

    if (tipX >= padLeft && tipX <= width - padRight) {
      ctx.fillStyle = 'rgba(239, 68, 68, 0.25)';
      ctx.beginPath();
      ctx.arc(tipX, currentY, 10, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath();
      ctx.arc(tipX, currentY, 4.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#EF4444';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();

    // 5. Current Price Pill + Stacked Payout Return Badges (matching Video 1)
    const pillW = isNarrow ? 70 : 80;
    const pillH = 22;
    const pillX = 5;
    const pillY = Math.max(
      padTop + 18,
      Math.min(height - padBottom - pillH - 18, currentY - pillH / 2)
    );

    const expectedReturn = tradeAmount + (tradeAmount * asset.payout) / 100;
    const returnText = formatMoney(expectedReturn, currency, 2);

    ctx.save();
    ctx.fillStyle = '#10B981';
    ctx.font = "700 10px 'IBM Plex Mono', monospace";
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText(returnText, padLeft + 6, pillY + 6);

    ctx.fillStyle = '#EF4444';
    ctx.textBaseline = 'top';
    ctx.fillText(returnText, padLeft + 6, pillY + pillH - 6);

    ctx.fillStyle = '#DC2626';
    drawRoundRect(ctx, pillX, pillY, pillW, pillH, 6);
    ctx.fill();
    const prevTickPrice =
      effectiveHistory.length >= 2
        ? effectiveHistory[effectiveHistory.length - 2].price
        : latestPrice;
    const tickUp = latestPrice >= prevTickPrice;
    ctx.fillStyle = tickUp ? '#4ADE80' : '#FCA5A5';
    drawArrowTriangle(ctx, pillX + pillW - 8, pillY + pillH / 2, tickUp ? 'up' : 'down', 3.2);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 ${isNarrow ? 9.5 : 10.5}px 'IBM Plex Mono', monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      latestPrice.toFixed(asset.decimals),
      pillX + (pillW - 10) / 2,
      pillY + pillH / 2 + 0.5
    );
    ctx.restore();

    // 6. Floating Simulated Trader Avatars on Chart
    if (showSocialAvatars && chartType !== 'candles' && chartType !== 'bars') {
      for (const trader of SIMULATED_TRADERS) {
        const targetTime = nowMs - trader.timeOffsetMs;
        if (targetTime < leftTime || targetTime > tipTime) continue;
        let nearest = pointsToScale[0];
        let bestDiff = Infinity;
        for (const pt of pointsToScale) {
          const diff = Math.abs(pt.time - targetTime);
          if (diff < bestDiff) {
            bestDiff = diff;
            nearest = pt;
          }
        }
        if (!nearest) continue;
        const tx = timeToX(nearest.time);
        const ty = priceToY(nearest.price);
        if (tx < padLeft + 16 || tx > width - padRight - 16) continue;

        ctx.save();
        const avatarY = ty - 24;
        ctx.strokeStyle = trader.direction === 'call' ? '#10B981' : '#EF4444';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(tx, avatarY + 11);
        ctx.stroke();

        ctx.fillStyle = trader.direction === 'call' ? '#10B981' : '#EF4444';
        ctx.beginPath();
        ctx.arc(tx, ty, 3.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = trader.avatarBg;
        ctx.beginPath();
        ctx.arc(tx, avatarY, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#1E293B';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = '#FFFFFF';
        ctx.font = "700 11px 'Cairo', sans-serif";
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(trader.initials, tx, avatarY + 0.5);

        ctx.fillStyle = '#94A3B8';
        ctx.font = "700 10px 'IBM Plex Mono', monospace";
        const deltaPrefix = currency === 'SAR' ? 'SR ' : currency === 'EGP' ? 'EGP ' : '$';
        ctx.fillText(`+${deltaPrefix}${trader.profitDelta}`, tx, ty + 14);
        ctx.restore();
      }
    }

    // 7. User's Open Trades Overlay Lines & Badges
    const assetOpenTrades = openTrades.filter((t) => t.assetId === asset.id && t.status === 'open');
    for (const tr of assetOpenTrades) {
      const entryY = priceToY(tr.entryPrice);
      const openX = Math.max(padLeft, timeToX(tr.openedAt));
      const closeX = Math.min(width - padRight, timeToX(tr.expiresAt));
      const isCall = tr.direction === 'call';
      const inProfit = isCall ? latestPrice > tr.entryPrice : latestPrice < tr.entryPrice;
      const lineColor = isCall ? '#10B981' : '#EF4444';

      ctx.save();
      ctx.strokeStyle = lineColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(openX, entryY);
      ctx.lineTo(Math.max(openX + 48, closeX), entryY);
      ctx.stroke();

      ctx.fillStyle = isCall ? 'rgba(16, 185, 129, 0.3)' : 'rgba(239, 68, 68, 0.3)';
      ctx.beginPath();
      ctx.arc(openX, entryY, 8, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = lineColor;
      ctx.beginPath();
      ctx.arc(openX, entryY, 4.5, 0, Math.PI * 2);
      ctx.fill();

      const secsLeft = Math.max(0, Math.ceil((tr.expiresAt - nowMs) / 1000));
      const cur = tr.currency || currency;
      const potentialTotal = tr.amount + (tr.amount * tr.payoutPct) / 100;
      const labelText = `${isCall ? '▲' : '▼'} ${formatMoney(tr.amount, cur, 2)} · ${secsLeft}s`;
      const tagW = 114;
      const tagH = 22;
      const tagX = Math.min(width - padRight - tagW - 4, openX + 8);
      const tagY = Math.max(padTop + 4, entryY - tagH - 6);

      ctx.fillStyle = '#0F172A';
      ctx.strokeStyle = lineColor;
      ctx.lineWidth = 1.4;
      drawRoundRect(ctx, tagX, tagY, tagW, tagH, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.font = "700 10px 'IBM Plex Mono', monospace";
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(labelText, tagX + tagW / 2, tagY + tagH / 2 + 0.5);

      if (inProfit) {
        ctx.fillStyle = '#10B981';
        ctx.font = "700 10px 'IBM Plex Mono', monospace";
        ctx.textAlign = 'left';
        ctx.fillText(
          `+${formatMoney(potentialTotal, cur, 2)}`,
          tagX + tagW + 6,
          tagY + tagH / 2 + 0.5
        );
      }
      ctx.restore();
    }

    // 8. Floating Win/Loss Settled Popups
    for (const pop of settledPopups) {
      const age = nowMs - pop.exitTime;
      if (age < 0 || age > 3600) continue;
      const progress = age / 3600;
      const alpha = progress < 0.75 ? 1 : Math.max(0, 1 - (progress - 0.75) / 0.25);
      const riseY = progress * 46;
      const baseX = Math.min(width - padRight - 70, Math.max(padLeft + 60, tipX - 10));
      const baseY = Math.max(padTop + 26, priceToY(pop.exitPrice) - 18 - riseY);

      ctx.save();
      ctx.globalAlpha = alpha;
      const totalWinReturn = pop.amount + pop.profit;
      const text = pop.isTie
        ? `=${formatMoney(pop.amount, pop.currency, 2)}`
        : pop.isWin
        ? `+${formatMoney(totalWinReturn, pop.currency, 2)}`
        : `-${formatMoney(pop.amount, pop.currency, 2)}`;

      ctx.fillStyle = pop.isWin ? '#10B981' : pop.isTie ? '#64748B' : '#EF4444';
      drawRoundRect(ctx, baseX - 48, baseY - 13, 96, 26, 8);
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.font = "800 11px 'IBM Plex Mono', monospace";
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, baseX, baseY + 0.5);
      ctx.restore();
    }
  }, [
    effectiveHistory,
    openTrades,
    settledPopups,
    asset,
    durationSec,
    tradeAmount,
    currency,
    latestPrice,
    nowMs,
    visibleWindowMs,
    panOffsetMs,
    showSocialAvatars,
    showSignals,
    techAnalysis,
    chartType,
    candleTimeframeSec,
    showTimer,
    drawings,
    chartSize,
  ]);

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const factor = e.deltaY > 0 ? 1.15 : 0.87;
    setVisibleWindowMs((prev) => Math.max(25_000, Math.min(300_000, Math.round(prev * factor))));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      startPan: panOffsetMs,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStateRef.current.active || !containerRef.current) return;
    const dx = e.clientX - dragStateRef.current.startX;
    const w = containerRef.current.clientWidth || 350;
    const msPerPx = visibleWindowMs / w;
    const nextPan = Math.max(
      -20_000,
      Math.min(180_000, dragStateRef.current.startPan + dx * msPerPx)
    );
    setPanOffsetMs(nextPan);
  };

  const handlePointerUp = () => {
    dragStateRef.current.active = false;
  };

  const isBuySignal = techAnalysis.signal === 'buy' || techAnalysis.signal === 'strong_buy';
  const isSellSignal = techAnalysis.signal === 'sell' || techAnalysis.signal === 'strong_sell';

  const activeTimeframeLabel = useMemo(() => {
    const found = TIMEFRAME_OPTIONS.find((t) => t.sec === candleTimeframeSec);
    return found ? `${found.num} ${found.unit}` : `${candleTimeframeSec} ثوان`;
  }, [candleTimeframeSec]);

  const multiAssetSignals = useMemo(() => {
    return allAssets
      .filter((a) => a.isActive)
      .slice(0, 6)
      .map((a) => {
        const pts = historyByAsset?.[a.id] || [];
        const sig = pts.length >= 2 ? analyzeTechnicalSignal(pts) : null;
        return { asset: a, analysis: sig };
      });
  }, [allAssets, historyByAsset]);

  return (
    <div
      ref={containerRef}
      onWheel={handleWheel}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
      className="relative flex-1 w-full h-full min-h-[180px] overflow-hidden touch-none cursor-grab active:cursor-grabbing select-none"
    >
      <canvas ref={canvasRef} className="block w-full h-full" />

      {/* Live Chart Signals Badge (Top-Right inside chart - iPhone safe & clickable) */}
      {showSignals && (
        <button
          type="button"
          onClick={() => setSignalsSheetOpen((s) => !s)}
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute top-2 right-2.5 z-10 flex items-center gap-1.5 sm:gap-2 rounded-xl bg-[#21191D]/92 backdrop-blur-md border border-white/10 px-2.5 py-1.5 shadow-lg max-w-[calc(100%-20px)] cursor-pointer hover:border-red-400/40 transition-colors"
        >
          <Zap
            className={`w-3.5 h-3.5 shrink-0 ${
              isBuySignal ? 'text-emerald-400' : isSellSignal ? 'text-rose-400' : 'text-amber-400'
            }`}
          />
          <div className="flex items-center gap-1 text-[11px] font-bold whitespace-nowrap">
            <span className="text-slate-400">الإشارة:</span>
            <span
              className={
                isBuySignal
                  ? 'text-emerald-400'
                  : isSellSignal
                  ? 'text-rose-400'
                  : 'text-amber-300'
              }
            >
              {techAnalysis.labelAr}
            </span>
          </div>
          <span className="text-[10px] text-slate-300 font-mono-num border-r border-white/10 pr-1.5 whitespace-nowrap">
            RSI {techAnalysis.rsi} · {techAnalysis.buyPct}%
          </span>
        </button>
      )}

      {/* Timeframe Quick Pill for Candles / Bars (matching Video 1 00:28) */}
      {(chartType === 'candles' || chartType === 'bars') && (
        <button
          type="button"
          onClick={openPatternModal}
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute top-2 left-2.5 z-10 rounded-xl bg-[#271D22]/90 border border-white/10 px-2.5 py-1.5 text-[11px] font-bold text-slate-200 hover:bg-[#33252C] transition-colors cursor-pointer shadow-md"
        >
          {activeTimeframeLabel}
        </button>
      )}

      {/* Live Signals Quick Sheet (for iPhone & Desktop inspection) */}
      {signalsSheetOpen && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute top-12 right-2.5 z-30 w-72 max-w-[calc(100vw-20px)] rounded-2xl bg-[#21191D]/98 border border-white/15 shadow-2xl p-3.5 space-y-3"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <Zap className="w-4 h-4 text-[#EF4444]" />
              <span className="text-xs font-extrabold text-white">إشارات التداول المباشرة</span>
            </div>
            <button
              type="button"
              onClick={() => setSignalsSheetOpen(false)}
              className="h-6 w-6 rounded-lg hover:bg-white/10 flex items-center justify-center text-slate-400 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="rounded-xl bg-[#271D22] border border-white/[0.06] p-2.5 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-white" dir="ltr">
                {asset.symbol}
              </span>
              <span
                className={`font-extrabold ${
                  isBuySignal
                    ? 'text-emerald-400'
                    : isSellSignal
                    ? 'text-rose-400'
                    : 'text-amber-300'
                }`}
              >
                {techAnalysis.labelAr}
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-rose-500/80 overflow-hidden flex">
              <div
                className="h-full bg-emerald-500 transition-all"
                style={{ width: `${techAnalysis.buyPct}%` }}
              />
            </div>
            <div className="flex justify-between text-[10px] text-slate-300 font-mono-num">
              <span>شراء {techAnalysis.buyPct}%</span>
              <span>RSI: {techAnalysis.rsi}</span>
              <span>بيع {100 - techAnalysis.buyPct}%</span>
            </div>
          </div>

          {multiAssetSignals.length > 0 && (
            <div className="space-y-1 max-h-44 overflow-y-auto">
              <div className="text-[10px] font-semibold text-slate-400">إشارات سريعة للأصول</div>
              {multiAssetSignals.map(({ asset: a, analysis }) => {
                const sigLabel = analysis?.labelAr || 'شراء';
                const isB =
                  analysis?.signal === 'buy' || analysis?.signal === 'strong_buy' || !analysis;
                const isS = analysis?.signal === 'sell' || analysis?.signal === 'strong_sell';
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => {
                      if (onSelectAsset) onSelectAsset(a);
                      setSignalsSheetOpen(false);
                    }}
                    className="w-full rounded-lg bg-[#181316] hover:bg-[#2F2229] px-2.5 py-1.5 flex items-center justify-between text-[11px] cursor-pointer"
                  >
                    <span className="font-bold text-white" dir="ltr">
                      {a.symbol}
                    </span>
                    <span
                      className={`font-bold ${
                        isB ? 'text-emerald-400' : isS ? 'text-rose-400' : 'text-amber-300'
                      }`}
                    >
                      {sigLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              onToggleSignals();
              setSignalsSheetOpen(false);
            }}
            className="w-full h-9 rounded-xl bg-[#2F2229] hover:bg-[#3A2A33] text-[11px] font-bold text-slate-200 cursor-pointer"
          >
            إخفاء مؤشر الإشارات من المخطط
          </button>
        </div>
      )}

      {/* Right-side floating vertical toolbar */}
      <div
        className="absolute right-2.5 sm:right-3 top-1/2 -translate-y-1/2 flex flex-col items-center gap-2 z-10"
        onPointerDown={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onOpenSidePanel}
          className="h-9 w-9 rounded-full bg-[#271D22]/90 hover:bg-[#33252C] border border-white/10 flex items-center justify-center text-slate-200 shadow-md transition-colors cursor-pointer lg:hidden"
          title="الصفقات والتداول الاجتماعي"
          aria-label="فتح لوحة الصفقات"
        >
          <ChevronLeft
            className={`w-4 h-4 transition-transform ${sidePanelOpen ? 'rotate-180' : ''}`}
          />
        </button>

        <div className="flex flex-col gap-1.5 bg-[#271D22]/85 backdrop-blur-md border border-white/10 rounded-2xl p-1 shadow-lg">
          <button
            type="button"
            onClick={() => setVisibleWindowMs((w) => Math.max(25_000, Math.round(w * 0.78)))}
            className="h-8 w-8 rounded-xl hover:bg-white/10 flex items-center justify-center text-slate-300 transition-colors cursor-pointer"
            title="تكبير المخطط"
            aria-label="تكبير"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setVisibleWindowMs((w) => Math.min(300_000, Math.round(w * 1.25)))}
            className="h-8 w-8 rounded-xl hover:bg-white/10 flex items-center justify-center text-slate-300 transition-colors cursor-pointer"
            title="تصغير المخطط"
            aria-label="تصغير"
          >
            <Minus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setPanOffsetMs(0);
              setVisibleWindowMs(65_000);
            }}
            className="h-8 w-8 rounded-xl hover:bg-white/10 flex items-center justify-center text-slate-300 transition-colors cursor-pointer"
            title="العودة للسعر المباشر"
            aria-label="توسيط المخطط"
          >
            <Crosshair className="w-4 h-4" />
          </button>
        </div>

        {/* Technical Signals Toggle Button */}
        <button
          type="button"
          onClick={() => {
            if (!showSignals) {
              onToggleSignals();
            } else {
              setSignalsSheetOpen((s) => !s);
            }
          }}
          className={`h-10 w-10 rounded-xl border flex items-center justify-center shadow-lg transition-colors cursor-pointer ${
            showSignals
              ? 'bg-[#DC2626] border-red-400 text-white'
              : 'bg-[#271D22]/90 hover:bg-[#33252C] border-white/10 text-slate-300'
          }`}
          title="إشارات التداول الفنية"
          aria-label="إشارات التداول الفنية"
        >
          <Zap className="w-4 h-4" />
        </button>

        {/* Drawing Tools Button (الخطوط - matching Video 1) */}
        <button
          type="button"
          onClick={() => setDrawingsModalOpen(true)}
          className="relative h-10 w-10 rounded-xl bg-[#271D22]/90 hover:bg-[#33252C] border border-white/10 flex items-center justify-center text-slate-200 shadow-lg transition-colors cursor-pointer"
          title="الخطوط وأدوات الرسم"
          aria-label="الخطوط"
        >
          <PencilRuler className="w-4 h-4 text-slate-200" />
          {drawings.length > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#DC2626] text-[9px] font-bold text-white flex items-center justify-center font-mono-num">
              {drawings.length}
            </span>
          )}
        </button>

        {/* Chart Pattern Modal Button (نمط الرسم البياني - matching Video 1) */}
        <button
          type="button"
          onClick={openPatternModal}
          className="h-10 w-10 rounded-xl bg-[#271D22]/90 hover:bg-[#33252C] border border-white/10 flex items-center justify-center text-slate-200 shadow-lg transition-colors cursor-pointer"
          title="نمط الرسم البياني"
          aria-label="نمط الرسم البياني"
        >
          {chartType === 'candles' ? (
            <CandlestickChart className="w-4 h-4 text-[#EF4444]" />
          ) : chartType === 'bars' ? (
            <BarChart2 className="w-4 h-4 text-[#EF4444]" />
          ) : chartType === 'line' ? (
            <LineChart className="w-4 h-4 text-[#EF4444]" />
          ) : (
            <Activity className="w-4 h-4 text-[#EF4444]" />
          )}
        </button>
      </div>

      {/* ========= Chart Pattern Modal (نمط الرسم البياني) matching Video 1 & 2 Photos ========= */}
      {patternModalOpen && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="w-full max-w-sm rounded-3xl bg-[#21191D] border border-white/10 shadow-2xl overflow-hidden">
            {/* Header */}
            <div className="flex items-center justify-between px-5 pt-4 pb-3 border-b border-white/[0.06]">
              <button
                type="button"
                onClick={() => setPatternModalOpen(false)}
                className="h-8 w-8 rounded-xl hover:bg-white/10 flex items-center justify-center text-slate-300 cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
              <h3 className="text-sm font-extrabold text-white">نمط الرسم البياني</h3>
              <div className="w-8" />
            </div>

            <div className="p-5 space-y-5">
              {/* Chart Types */}
              <div className="space-y-2.5">
                <div className="text-xs font-bold text-slate-400 text-right">
                  نوع الرسم البياني
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {(
                    [
                      { id: 'area', label: 'منطقة', icon: Activity },
                      { id: 'line', label: 'خط', icon: LineChart },
                      { id: 'candles', label: 'شموع', icon: CandlestickChart },
                      { id: 'bars', label: 'شريط', icon: BarChart2 },
                    ] as const
                  ).map((item) => {
                    const Icon = item.icon;
                    const active = draftType === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setDraftType(item.id)}
                        className={`h-20 rounded-2xl border flex flex-col items-center justify-center gap-2 transition-all cursor-pointer ${
                          active
                            ? 'bg-[#DC2626] border-red-400/60 text-white shadow-lg shadow-red-600/25'
                            : 'bg-[#2F2229] border-white/[0.06] text-slate-300 hover:bg-[#3A2A33]'
                        }`}
                      >
                        <Icon className="w-5 h-5" />
                        <span className="text-xs font-bold">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Timeframes (shown for Candles & Bars matching Video 1) */}
              {(draftType === 'candles' || draftType === 'bars') && (
                <div className="space-y-2.5">
                  <div className="text-xs font-bold text-slate-400 text-right">الأطر الزمنية</div>
                  <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
                    {TIMEFRAME_OPTIONS.map((tf) => {
                      const active = draftTf === tf.sec;
                      return (
                        <button
                          key={tf.sec}
                          type="button"
                          onClick={() => setDraftTf(tf.sec)}
                          className={`min-w-[68px] h-20 rounded-2xl border flex flex-col items-center justify-center gap-1 shrink-0 transition-all cursor-pointer ${
                            active
                              ? 'bg-[#DC2626] border-red-400/60 text-white shadow-lg shadow-red-600/25'
                              : 'bg-[#2F2229] border-white/[0.06] text-slate-300 hover:bg-[#3A2A33]'
                          }`}
                        >
                          <span className="text-base font-extrabold font-mono-num">{tf.num}</span>
                          <span className="text-[11px] font-semibold">{tf.unit}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Toggles (تفعيل التكبير التلقائي + المؤقت) */}
              <div className="space-y-3 pt-1">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-200">
                    <span>تفعيل التكبير التلقائي</span>
                    <Info className="w-3.5 h-3.5 text-slate-400" />
                  </div>
                  <button
                    type="button"
                    onClick={() => setDraftAutoZoom((v) => !v)}
                    className={`w-11 h-6 rounded-full p-0.5 transition-colors cursor-pointer ${
                      draftAutoZoom ? 'bg-[#DC2626]' : 'bg-[#3A2D33]'
                    }`}
                    aria-label="تفعيل التكبير التلقائي"
                  >
                    <div
                      className={`w-5 h-5 rounded-full bg-white transition-transform ${
                        draftAutoZoom ? '-translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-200">
                    <span>المؤقت</span>
                    <Info className="w-3.5 h-3.5 text-slate-400" />
                  </div>
                  <button
                    type="button"
                    onClick={() => setDraftShowTimer((v) => !v)}
                    className={`w-11 h-6 rounded-full p-0.5 transition-colors cursor-pointer ${
                      draftShowTimer ? 'bg-[#DC2626]' : 'bg-[#3A2D33]'
                    }`}
                    aria-label="المؤقت"
                  >
                    <div
                      className={`w-5 h-5 rounded-full bg-white transition-transform ${
                        draftShowTimer ? '-translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleConfirmPattern}
              className="w-full h-12 bg-[#DC2626] hover:bg-[#B91C1C] text-white font-extrabold text-sm cursor-pointer transition-colors"
            >
              تأكيد
            </button>
          </div>
        </div>
      )}

      {/* ========= Drawing Tools Modal (الخطوط) matching Video 1 00:38-00:42 ========= */}
      {drawingsModalOpen && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="w-full max-w-sm rounded-3xl bg-[#21191D] border border-white/10 shadow-2xl overflow-hidden flex flex-col max-h-[82vh]">
            <div className="flex items-center justify-between px-5 pt-4 pb-3 border-b border-white/[0.06]">
              <button
                type="button"
                onClick={() => setDrawingsModalOpen(false)}
                className="h-8 w-8 rounded-xl hover:bg-white/10 flex items-center justify-center text-slate-300 cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
              <h3 className="text-sm font-extrabold text-white">الخطوط</h3>
              <div className="w-8" />
            </div>

            {/* Sub-tabs: جديد | تمت الإضافة */}
            <div className="grid grid-cols-2 border-b border-white/[0.06] text-xs font-bold">
              <button
                type="button"
                onClick={() => setDrawingsTab('new')}
                className={`py-3 border-b-2 transition-colors cursor-pointer ${
                  drawingsTab === 'new'
                    ? 'border-[#DC2626] text-white'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                جديد
              </button>
              <button
                type="button"
                onClick={() => setDrawingsTab('added')}
                className={`py-3 border-b-2 transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
                  drawingsTab === 'added'
                    ? 'border-[#DC2626] text-white'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <span>تمت الإضافة</span>
                {drawings.length > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-[#DC2626] text-[10px] text-white font-mono-num">
                    {drawings.length}
                  </span>
                )}
              </button>
            </div>

            <div className="p-4 flex-1 overflow-y-auto space-y-3">
              {drawingsTab === 'new' ? (
                <>
                  <div className="text-[11px] font-bold text-slate-400">الكائنات الرسومية</div>
                  <div className="rounded-2xl bg-[#271D22] border border-white/[0.06] divide-y divide-white/[0.05]">
                    {(
                      [
                        {
                          type: 'horizontal' as const,
                          title: 'خط أفقي',
                          desc: 'مستويات الدعم أو المقاومة',
                        },
                        {
                          type: 'vertical' as const,
                          title: 'خط عمودي',
                          desc: 'تحديد نقاط زمنية محددة',
                        },
                        {
                          type: 'ray' as const,
                          title: 'شعاع',
                          desc: 'يمتد خطوط الاتجاه إلى المستقبل',
                        },
                      ]
                    ).map((item) => (
                      <button
                        key={item.type}
                        type="button"
                        onClick={() => handleAddDrawing(item.type)}
                        className="w-full px-4 py-3.5 flex items-center justify-between text-right hover:bg-white/[0.04] transition-colors cursor-pointer"
                      >
                        <div>
                          <div className="text-xs font-extrabold text-white">{item.title}</div>
                          <div className="text-[11px] text-slate-400 mt-0.5">{item.desc}</div>
                        </div>
                        <ChevronLeft className="w-4 h-4 text-slate-400 shrink-0" />
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-slate-400">
                      الكائنات الرسومية المضافة
                    </span>
                    {drawings.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setDrawings([])}
                        className="text-[11px] font-bold text-[#F87171] hover:underline cursor-pointer flex items-center gap-1"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>مسح الكل</span>
                      </button>
                    )}
                  </div>

                  {drawings.length === 0 ? (
                    <div className="py-12 text-center space-y-2 text-slate-400 text-xs">
                      <TrendingUp className="w-7 h-7 mx-auto opacity-50" />
                      <div>لا توجد خطوط مضافة على المخطط</div>
                    </div>
                  ) : (
                    <div className="rounded-2xl bg-[#271D22] border border-white/[0.06] divide-y divide-white/[0.05]">
                      {drawings.map((d) => (
                        <div
                          key={d.id}
                          className="px-4 py-3 flex items-center justify-between"
                        >
                          <div className="flex items-center gap-2.5">
                            <span className="w-2.5 h-2.5 rotate-45 bg-amber-400 inline-block" />
                            <div>
                              <div className="text-xs font-bold text-white">
                                {d.type === 'horizontal'
                                  ? 'خط أفقي'
                                  : d.type === 'vertical'
                                  ? 'خط عمودي'
                                  : 'شعاع'}
                              </div>
                              <div className="text-[10px] text-slate-400 font-mono-num" dir="ltr">
                                {d.price.toFixed(asset.decimals)}
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setDrawings((prev) => prev.filter((item) => item.id !== d.id))
                            }
                            className="h-7 w-7 rounded-lg hover:bg-white/10 flex items-center justify-center text-slate-400 hover:text-rose-400 cursor-pointer"
                            aria-label="حذف"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => setDrawingsModalOpen(false)}
              className="w-full h-11 bg-[#2F2229] hover:bg-[#3A2A33] text-white font-bold text-xs cursor-pointer border-t border-white/[0.06]"
            >
              إغلاق
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
