import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  CandlestickChart,
  ChevronLeft,
  Crosshair,
  LineChart,
  Minus,
  Plus,
  Zap,
} from 'lucide-react';
import { formatMoney } from '../lib/currency';
import type {
  AccountCurrency,
  Asset,
  ChartType,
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
  history: TickPoint[];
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
  sidePanelOpen: boolean;
}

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
  if (points.length < 10) {
    return {
      signal: 'neutral',
      labelAr: 'محايد',
      buyPct: 50,
      rsi: 50,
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

    if (i > 12) {
      const currDiff = emaFast - emaSlow;
      if (prevDiff <= 0 && currDiff > 0) {
        crossovers.push({ index: i, time: points[i].time, price: p, type: 'call' });
      } else if (prevDiff >= 0 && currDiff < 0) {
        crossovers.push({ index: i, time: points[i].time, price: p, type: 'put' });
      }
    }
  }

  // RSI-14 over tail
  const period = Math.min(14, points.length - 1);
  let gains = 0;
  let losses = 0;
  for (let i = points.length - period; i < points.length; i++) {
    const diff = points[i].price - points[i - 1].price;
    if (diff > 0) gains += diff;
    else losses += Math.abs(diff);
  }
  const avgGain = gains / period;
  const avgLoss = losses / period;
  const rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
  const rsi = Math.round(100 - 100 / (1 + rs));

  const lastFast = emaFastSeries[emaFastSeries.length - 1];
  const lastSlow = emaSlowSeries[emaSlowSeries.length - 1];
  const latest = points[points.length - 1].price;
  const momentum = latest > lastFast ? 1 : -1;
  const trendDir = lastFast > lastSlow ? 1 : -1;

  let score = trendDir * 2 + momentum;
  if (rsi >= 60) score += 1;
  else if (rsi <= 40) score -= 1;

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
    crossovers: crossovers.slice(-6),
  };
}

export const TradingChart: React.FC<TradingChartProps> = ({
  asset,
  history,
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
  sidePanelOpen,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [visibleWindowMs, setVisibleWindowMs] = useState<number>(65_000);
  const [panOffsetMs, setPanOffsetMs] = useState<number>(0);
  const [showTypeMenu, setShowTypeMenu] = useState(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const dragStateRef = useRef<{ active: boolean; startX: number; startPan: number }>({
    active: false,
    startX: 0,
    startPan: 0,
  });

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 200);
    return () => clearInterval(id);
  }, []);

  const latestPrice = useMemo(() => {
    if (history.length === 0) return asset.basePrice;
    return history[history.length - 1].price;
  }, [history, asset.basePrice]);

  const techAnalysis = useMemo(() => analyzeTechnicalSignal(history), [history]);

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

    const padTop = 36;
    const padBottom = 32;
    const padLeft = 86;
    const padRight = 24;
    const plotW = Math.max(100, width - padLeft - padRight);
    const plotH = Math.max(100, height - padTop - padBottom);

    const futureSpaceMs = Math.max(durationSec * 1000 * 1.4, visibleWindowMs * 0.28);
    const rightTime = nowMs + futureSpaceMs - panOffsetMs;
    const leftTime = rightTime - visibleWindowMs;

    const timeToX = (t: number) => padLeft + ((t - leftTime) / (rightTime - leftTime)) * plotW;

    const visibleTicks = history.filter(
      (pt) => pt.time >= leftTime - 5000 && pt.time <= rightTime + 5000
    );
    const pointsToScale = visibleTicks.length > 2 ? visibleTicks : history.slice(-60);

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
    ctx.font = "500 11px 'IBM Plex Mono', monospace";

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
      ctx.fillText(priceVal.toFixed(asset.decimals), padLeft - 10, y);
    }

    const vStepMs = visibleWindowMs <= 60_000 ? 15_000 : visibleWindowMs <= 180_000 ? 30_000 : 60_000;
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

    // 2. Expiration Vertical Line (Amber/Orange Flag)
    const expTime = nowMs + durationSec * 1000;
    const expX = timeToX(expTime);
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
      ctx.restore();
    }

    // 3. Draw Price Series (Area / Line / Candles)
    if (pointsToScale.length >= 2) {
      if (chartType === 'candles') {
        const candleBucketMs = Math.max(2000, Math.round(visibleWindowMs / 28));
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
        const candleW = Math.max(4, Math.min(14, (plotW / Math.max(10, candleArr.length)) * 0.62));
        for (const c of candleArr) {
          const cx = timeToX(c.time);
          if (cx < padLeft || cx > width - padRight) continue;
          const yOpen = priceToY(c.open);
          const yClose = priceToY(c.close);
          const yHigh = priceToY(c.high);
          const yLow = priceToY(c.low);
          const up = c.close >= c.open;
          const color = up ? '#10B981' : '#EF4444';
          ctx.strokeStyle = color;
          ctx.fillStyle = color;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(cx, yHigh);
          ctx.lineTo(cx, yLow);
          ctx.stroke();

          const bodyTop = Math.min(yOpen, yClose);
          const bodyH = Math.max(2, Math.abs(yClose - yOpen));
          ctx.fillRect(cx - candleW / 2, bodyTop, candleW, bodyH);
        }
      } else {
        ctx.save();
        ctx.beginPath();
        pointsToScale.forEach((pt, idx) => {
          const x = timeToX(pt.time);
          const y = priceToY(pt.price);
          if (idx === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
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

    // 3B. Technical Signals Overlay (EMA-8, EMA-21 + Signal Crossover Arrows)
    if (showSignals && history.length >= 12) {
      ctx.save();
      // Draw EMA-8 (Amber/Cyan)
      ctx.beginPath();
      let startedFast = false;
      history.forEach((pt, idx) => {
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
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.72)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Draw EMA-21 (Purple)
      ctx.beginPath();
      let startedSlow = false;
      history.forEach((pt, idx) => {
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
      ctx.strokeStyle = 'rgba(168, 85, 247, 0.7)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Draw Crossover Signal Badges directly on chart
      for (const cross of techAnalysis.crossovers) {
        if (cross.time < leftTime || cross.time > rightTime) continue;
        const cx = timeToX(cross.time);
        const cy = priceToY(cross.price);
        if (cx < padLeft + 10 || cx > width - padRight - 10) continue;

        const isCall = cross.type === 'call';
        const badgeColor = isCall ? '#10B981' : '#EF4444';
        const offsetY = isCall ? cy + 20 : cy - 20;

        ctx.fillStyle = badgeColor;
        ctx.beginPath();
        ctx.roundRect(cx - 21, offsetY - 9, 42, 18, 5);
        ctx.fill();

        ctx.fillStyle = '#FFFFFF';
        ctx.font = "700 9px 'Cairo', sans-serif";
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(isCall ? '▲ شراء' : '▼ بيع', cx, offsetY + 0.5);
      }
      ctx.restore();
    }

    // 4. Current Price Horizontal Line & Tip Glow
    const currentY = priceToY(latestPrice);
    const tipTime = history.length > 0 ? history[history.length - 1].time : nowMs;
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

    // 5. Current Price Pill + Stacked Payout Return Badges on Left Axis (matching video)
    const pillW = 76;
    const pillH = 22;
    const pillX = 6;
    const pillY = Math.max(padTop + 18, Math.min(height - padBottom - pillH - 18, currentY - pillH / 2));

    const expectedReturn = tradeAmount + (tradeAmount * asset.payout) / 100;
    const returnText = formatMoney(expectedReturn, currency, 2);

    ctx.save();
    // Green potential Call return above current price pill (as in video 00:19)
    ctx.fillStyle = '#10B981';
    ctx.font = "700 10px 'IBM Plex Mono', monospace";
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText(returnText, padLeft + 6, pillY + 6);

    // Red potential Put return below current price pill
    ctx.fillStyle = '#EF4444';
    ctx.textBaseline = 'top';
    ctx.fillText(returnText, padLeft + 6, pillY + pillH - 6);

    // Main Price Pill
    ctx.fillStyle = '#DC2626';
    ctx.beginPath();
    ctx.roundRect(pillX, pillY, pillW, pillH, 6);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = "700 11px 'IBM Plex Mono', monospace";
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(latestPrice.toFixed(asset.decimals), pillX + pillW / 2, pillY + pillH / 2 + 0.5);
    ctx.restore();

    // 6. Floating Simulated Trader Avatars on Chart
    if (showSocialAvatars && chartType !== 'candles') {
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

    // 7. User's Open Trades Overlay Lines & Badges (matching video)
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

      // Entry node glow
      ctx.fillStyle = isCall ? 'rgba(16, 185, 129, 0.3)' : 'rgba(239, 68, 68, 0.3)';
      ctx.beginPath();
      ctx.arc(openX, entryY, 8, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = lineColor;
      ctx.beginPath();
      ctx.arc(openX, entryY, 4.5, 0, Math.PI * 2);
      ctx.fill();

      // Amount tag right at entry node (e.g. $50.00) + countdown
      const secsLeft = Math.max(0, Math.ceil((tr.expiresAt - nowMs) / 1000));
      const cur = tr.currency || currency;
      const potentialTotal = tr.amount + (tr.amount * tr.payoutPct) / 100;
      const labelText = `${isCall ? '▲' : '▼'} ${formatMoney(tr.amount, cur, 2)} · ${secsLeft}s`;
      const tagW = 118;
      const tagH = 22;
      const tagX = Math.min(width - padRight - tagW - 4, openX + 8);
      const tagY = Math.max(padTop + 4, entryY - tagH - 6);

      ctx.fillStyle = '#0F172A';
      ctx.strokeStyle = lineColor;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(tagX, tagY, tagW, tagH, 6);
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
        ctx.fillText(`+${formatMoney(potentialTotal, cur, 2)}`, tagX + tagW + 6, tagY + tagH / 2 + 0.5);
      }
      ctx.restore();
    }

    // 8. Floating Win/Loss Settled Popups (matching video +$95.00, +$484.50, etc.)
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
      ctx.beginPath();
      ctx.roundRect(baseX - 48, baseY - 13, 96, 26, 8);
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.font = "800 11px 'IBM Plex Mono', monospace";
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, baseX, baseY + 0.5);
      ctx.restore();
    }
  }, [
    history,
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
    const nextPan = Math.max(-20_000, Math.min(180_000, dragStateRef.current.startPan + dx * msPerPx));
    setPanOffsetMs(nextPan);
  };

  const handlePointerUp = () => {
    dragStateRef.current.active = false;
  };

  const isBuySignal = techAnalysis.signal === 'buy' || techAnalysis.signal === 'strong_buy';
  const isSellSignal = techAnalysis.signal === 'sell' || techAnalysis.signal === 'strong_sell';

  return (
    <div
      ref={containerRef}
      onWheel={handleWheel}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
      className="relative flex-1 w-full h-full overflow-hidden touch-none cursor-grab active:cursor-grabbing select-none"
    >
      <canvas ref={canvasRef} className="block w-full h-full" />

      {/* Live Chart Signals Badge (Top-Right inside chart) */}
      {showSignals && (
        <div
          className="absolute top-2.5 right-3 z-10 flex items-center gap-2 rounded-xl bg-[#21191D]/90 backdrop-blur-md border border-white/10 px-2.5 py-1.5 shadow-lg"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <Zap
            className={`w-3.5 h-3.5 ${
              isBuySignal ? 'text-emerald-400' : isSellSignal ? 'text-rose-400' : 'text-amber-400'
            }`}
          />
          <div className="flex items-center gap-1.5 text-[11px] font-bold">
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
          <span className="text-[10px] text-slate-300 font-mono-num border-r border-white/10 pr-2">
            RSI {techAnalysis.rsi} · {techAnalysis.buyPct}%
          </span>
        </div>
      )}

      {/* Right-side floating vertical toolbar */}
      <div
        className="absolute right-3 top-1/2 -translate-y-1/2 flex flex-col items-center gap-2 z-10"
        onPointerDown={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onOpenSidePanel}
          className="h-9 w-9 rounded-full bg-[#271D22]/90 hover:bg-[#33252C] border border-white/10 flex items-center justify-center text-slate-200 shadow-md transition-colors cursor-pointer lg:hidden"
          title="الصفقات والتداول الاجتماعي"
          aria-label="فتح لوحة الصفقات"
        >
          <ChevronLeft className={`w-4 h-4 transition-transform ${sidePanelOpen ? 'rotate-180' : ''}`} />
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
          onClick={onToggleSignals}
          className={`h-10 w-10 rounded-xl border flex items-center justify-center shadow-lg transition-colors cursor-pointer ${
            showSignals
              ? 'bg-[#DC2626] border-red-400 text-white'
              : 'bg-[#271D22]/90 hover:bg-[#33252C] border-white/10 text-slate-300'
          }`}
          title="إشارات التداول الفنية"
          aria-label="تشغيل أو إيقاف الإشارات"
        >
          <Zap className="w-4 h-4" />
        </button>

        {/* Chart Type Selector */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowTypeMenu((s) => !s)}
            className="h-10 w-10 rounded-xl bg-[#271D22]/90 hover:bg-[#33252C] border border-white/10 flex items-center justify-center text-slate-200 shadow-lg transition-colors cursor-pointer"
            title="نوع المخطط"
            aria-label="تغيير نوع الرسم البياني"
          >
            {chartType === 'candles' ? (
              <CandlestickChart className="w-4 h-4 text-[#EF4444]" />
            ) : chartType === 'line' ? (
              <LineChart className="w-4 h-4 text-[#EF4444]" />
            ) : (
              <Activity className="w-4 h-4 text-[#EF4444]" />
            )}
          </button>

          {showTypeMenu && (
            <div className="absolute right-12 bottom-0 w-36 rounded-xl bg-[#21191D] border border-white/10 shadow-2xl p-1.5 flex flex-col gap-1 z-30">
              {(
                [
                  { id: 'area', label: 'منطقة', icon: Activity },
                  { id: 'line', label: 'خط', icon: LineChart },
                  { id: 'candles', label: 'شموع', icon: CandlestickChart },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                const active = chartType === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onChangeChartType(item.id);
                      setShowTypeMenu(false);
                    }}
                    className={`flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#DC2626] text-white'
                        : 'text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
