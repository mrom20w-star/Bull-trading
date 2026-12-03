import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccountsModal, RealWelcomeModal } from './components/AccountsModal';
import { AssetsModal } from './components/AssetsModal';
import { AuthModal } from './components/AuthModal';
import { FinanceModal } from './components/FinanceModal';
import { HeaderBar } from './components/HeaderBar';
import { InfoModal, InfoSectionType } from './components/InfoModals';
import { RightPanelDrawer } from './components/RightPanelDrawer';
import { SideMenuDrawer } from './components/SideMenuDrawer';
import { SplashLoader } from './components/SplashLoader';
import { TradeControls } from './components/TradeControls';
import { TradingChart } from './components/TradingChart';
import { INITIAL_ASSETS } from './data/assets';
import { apiRequest, setAuthToken } from './lib/api';
import { convertCurrency, CURRENCY_META, formatMoney, formatShortMoney } from './lib/currency';
import { playTradeSound } from './lib/sound';
import type {
  AccountCurrency,
  AccountMode,
  Asset,
  ChartType,
  Direction,
  TickPoint,
  Trade,
  Transaction,
  UserProfile,
  UserSettings,
} from './types';

const DEFAULT_GUEST_SETTINGS: UserSettings = {
  soundEnabled: true,
  oneClickTrade: false,
  showSocialAvatars: true,
  hideBalance: false,
  preferredCurrency: 'USD',
  country: 'مصر',
};

export default function App() {
  const [showSplash, setShowSplash] = useState(true);

  // User & Session State
  const [user, setUser] = useState<UserProfile | null>(null);
  const [guestMode, setGuestMode] = useState<AccountMode>('demo');
  const [guestCurrency, setGuestCurrency] = useState<AccountCurrency>('USD');
  const [guestDemoBalance, setGuestDemoBalance] = useState<number>(10000);
  const [guestSettings, setGuestSettings] = useState<UserSettings>(DEFAULT_GUEST_SETTINGS);
  const [trades, setTrades] = useState<Trade[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);

  // Market & Chart State
  const [activeAsset, setActiveAsset] = useState<Asset>(INITIAL_ASSETS[0]);
  const [favorites, setFavorites] = useState<string[]>(['eur-usd', 'gold', 'apple']);
  const [livePrices, setLivePrices] = useState<Record<string, number>>(() => {
    const init: Record<string, number> = {};
    for (const a of INITIAL_ASSETS) init[a.id] = a.basePrice;
    return init;
  });
  const [historyByAsset, setHistoryByAsset] = useState<Record<string, TickPoint[]>>({});
  const [onlineTraders, setOnlineTraders] = useState<number>(5341);
  const [chartType, setChartType] = useState<ChartType>('area');

  // Trade Controls State
  const [durationSec, setDurationSec] = useState<number>(30);
  const [tradeAmount, setTradeAmount] = useState<number>(50);
  const [isSubmittingTrade, setIsSubmittingTrade] = useState<boolean>(false);

  // Modals & Drawers
  const [menuOpen, setMenuOpen] = useState(false);
  const [rightPanelOpen, setRightPanelOpen] = useState(false);
  const [assetsOpen, setAssetsOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [authInitialTab, setAuthInitialTab] = useState<'register' | 'login'>('register');
  const [accountsOpen, setAccountsOpen] = useState(false);
  const [realWelcomeOpen, setRealWelcomeOpen] = useState(false);
  const [financeOpen, setFinanceOpen] = useState(false);
  const [financeTab, setFinanceTab] = useState<'deposit' | 'history' | 'withdraw'>('deposit');
  const [infoSection, setInfoSection] = useState<InfoSectionType | null>(null);

  // Toast feedback
  const [toast, setToast] = useState<{
    id: number;
    message: string;
    tone: 'success' | 'error' | 'info';
  } | null>(null);

  const showToast = useCallback((message: string, tone: 'success' | 'error' | 'info' = 'info') => {
    const id = Date.now();
    setToast({ id, message, tone });
    setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 3200);
  }, []);

  const userRef = useRef<UserProfile | null>(null);
  userRef.current = user;

  const accountMode = user ? user.accountMode : guestMode;
  const accountCurrency = user ? user.accountCurrency : guestCurrency;
  const settings = user ? user.settings : guestSettings;
  const activeBalance = user
    ? accountMode === 'demo'
      ? user.demoBalance
      : user.realBalance
    : guestMode === 'demo'
    ? guestDemoBalance
    : 0;

  // Keep default tradeAmount reasonable when switching currency or logging in
  useEffect(() => {
    const meta = CURRENCY_META[accountCurrency];
    setTradeAmount(meta.defaultTrade);
  }, [accountCurrency]);

  // 1. Restore session if cookie exists
  useEffect(() => {
    apiRequest<{
      user: UserProfile;
      trades: Trade[];
      transactions: Transaction[];
    }>('/api/auth/me')
      .then((res) => {
        setUser(res.user);
        setTrades(res.trades);
        setTransactions(res.transactions);
      })
      .catch(() => {
        // Guest mode is normal when not signed in
      });
  }, []);

  // 2. Fetch initial market snapshot & history for active asset
  useEffect(() => {
    apiRequest<{
      time: number;
      onlineTraders: number;
      prices: Record<string, number>;
      history: TickPoint[];
    }>(`/api/market/snapshot?assetId=${encodeURIComponent(activeAsset.id)}`)
      .then((snap) => {
        setLivePrices((prev) => ({ ...prev, ...snap.prices }));
        setOnlineTraders(snap.onlineTraders);
        setHistoryByAsset((prev) => ({
          ...prev,
          [activeAsset.id]: snap.history,
        }));
      })
      .catch(() => {});
  }, [activeAsset.id]);

  // 3. Subscribe to SSE live price & admin approval stream
  useEffect(() => {
    const es = new EventSource('/api/market/stream');
    es.onmessage = (evt) => {
      try {
        const data = JSON.parse(evt.data) as {
          type?: string;
          userId?: string;
          time?: number;
          prices?: Record<string, number>;
          onlineTraders?: number;
        };

        if (data.type === 'user_updated') {
          const currentUser = userRef.current;
          if (currentUser && data.userId === currentUser.id) {
            apiRequest<{
              user: UserProfile;
              trades: Trade[];
              transactions: Transaction[];
            }>('/api/auth/me')
              .then((res) => {
                const increased = res.user.realBalance > currentUser.realBalance;
                setUser(res.user);
                setTrades(res.trades);
                setTransactions(res.transactions);
                showToast(
                  increased
                    ? 'تمت الموافقة على طلب الإيداع وإضافة الرصيد لحسابك الحقيقي!'
                    : 'تم تحديث حالة معاملتك المالية من الإدارة',
                  increased ? 'success' : 'info'
                );
              })
              .catch(() => {});
          }
          return;
        }

        if (data.prices && typeof data.time === 'number') {
          const tickTime = data.time;
          const tickPrices = data.prices;
          setLivePrices((prev) => ({ ...prev, ...tickPrices }));
          if (typeof data.onlineTraders === 'number') {
            setOnlineTraders(data.onlineTraders);
          }
          setHistoryByAsset((prev) => {
            const updated: Record<string, TickPoint[]> = { ...prev };
            for (const [aid, price] of Object.entries(tickPrices)) {
              const arr = updated[aid];
              if (arr) {
                const nextArr = [...arr, { time: tickTime, price }];
                if (nextArr.length > 360) nextArr.shift();
                updated[aid] = nextArr;
              }
            }
            return updated;
          });
        }
      } catch {
        // ignore malformed stream frame
      }
    };
    return () => es.close();
  }, [showToast]);

  // 4. Settle open trades
  const settledIdsRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    const openTrades = trades.filter((t) => t.status === 'open');
    if (openTrades.length === 0) return;

    const timer = setInterval(() => {
      const now = Date.now();
      const expired = openTrades.filter((t) => now >= t.expiresAt);
      if (expired.length === 0) return;

      if (user) {
        apiRequest<{ user: UserProfile; trades: Trade[] }>('/api/trades/settle', {
          method: 'POST',
        })
          .then((res) => {
            setUser(res.user);
            setTrades(res.trades);
            for (const exp of expired) {
              if (settledIdsRef.current.has(exp.id)) continue;
              settledIdsRef.current.add(exp.id);
              const updated = res.trades.find((t) => t.id === exp.id);
              const cur = updated?.currency || res.user.accountCurrency;
              if (updated?.status === 'won') {
                playTradeSound('win', settings.soundEnabled);
                showToast(`صفقة رابحة! +${formatMoney(updated.profit, cur)}`, 'success');
              } else if (updated?.status === 'lost') {
                playTradeSound('loss', settings.soundEnabled);
                showToast(`انتهت الصفقة بخسارة -${formatMoney(updated.amount, cur)}`, 'error');
              } else if (updated?.status === 'tie') {
                showToast('انتهت الصفقة بالتعادل — تم استرداد المبلغ', 'info');
              }
            }
          })
          .catch(() => {});
      } else {
        setTrades((prev) =>
          prev.map((tr) => {
            if (tr.status !== 'open' || now < tr.expiresAt) return tr;
            const exitPrice = livePrices[tr.assetId] ?? tr.entryPrice;
            const isWin =
              tr.direction === 'call' ? exitPrice > tr.entryPrice : exitPrice < tr.entryPrice;
            const isTie = exitPrice === tr.entryPrice;
            const cur = tr.currency || guestCurrency;

            if (!settledIdsRef.current.has(tr.id)) {
              settledIdsRef.current.add(tr.id);
              if (isTie) {
                setGuestDemoBalance((b) => Number((b + tr.amount).toFixed(2)));
                showToast('انتهت الصفقة بالتعادل — تم استرداد المبلغ', 'info');
              } else if (isWin) {
                const netProfit = Number(((tr.amount * tr.payoutPct) / 100).toFixed(2));
                setGuestDemoBalance((b) => Number((b + tr.amount + netProfit).toFixed(2)));
                playTradeSound('win', settings.soundEnabled);
                showToast(`صفقة رابحة! +${formatMoney(netProfit, cur)}`, 'success');
              } else {
                playTradeSound('loss', settings.soundEnabled);
                showToast(`انتهت الصفقة بخسارة -${formatMoney(tr.amount, cur)}`, 'error');
              }
            }

            return {
              ...tr,
              exitPrice,
              status: isTie ? 'tie' : isWin ? 'won' : 'lost',
              profit: isTie
                ? 0
                : isWin
                ? Number(((tr.amount * tr.payoutPct) / 100).toFixed(2))
                : -tr.amount,
            };
          })
        );
      }
    }, 500);

    return () => clearInterval(timer);
  }, [trades, user, livePrices, settings.soundEnabled, guestCurrency, showToast]);

  const handleExecuteTrade = async (direction: Direction) => {
    if (!activeAsset.isActive) {
      showToast('هذا الأصل غير نشط حالياً', 'error');
      return;
    }
    if (accountMode === 'real' && !user) {
      setAuthInitialTab('register');
      setAuthOpen(true);
      return;
    }

    // Critical UX fix: if user has real money (> 0), NEVER interrupt them with the Deposit modal!
    if (accountMode === 'real' && activeBalance > 0 && activeBalance < tradeAmount) {
      showToast(
        `مبلغ الصفقة أكبر من رصيدك المتاح (${formatMoney(activeBalance, accountCurrency)}) — قلل مبلغ الاستثمار`,
        'error'
      );
      return;
    }

    if (activeBalance <= 0) {
      if (accountMode === 'real') {
        showToast('رصيد الحساب الحقيقي 0 — قم بالإيداع للمتابعة', 'error');
        setFinanceTab('deposit');
        setFinanceOpen(true);
      } else {
        showToast('الرصيد التجريبي غير كافٍ — يمكنك تعبئته مجاناً من قائمة الحسابات', 'error');
        setAccountsOpen(true);
      }
      return;
    }

    if (accountMode === 'demo' && activeBalance < tradeAmount) {
      showToast('مبلغ الصفقة أكبر من الرصيد التجريبي المتاح — قلل المبلغ أو أعد تعبئة الرصيد', 'error');
      return;
    }

    setIsSubmittingTrade(true);
    try {
      if (user) {
        const res = await apiRequest<{
          trade: Trade;
          user: UserProfile;
          trades: Trade[];
        }>('/api/trades', {
          method: 'POST',
          body: {
            assetId: activeAsset.id,
            direction,
            amount: tradeAmount,
            durationSec,
          },
        });
        setUser(res.user);
        setTrades(res.trades);
      } else {
        const now = Date.now();
        const entryPrice = livePrices[activeAsset.id] ?? activeAsset.basePrice;
        const guestTrade: Trade = {
          id: `guest-${now}-${Math.random().toString(36).slice(2, 7)}`,
          assetId: activeAsset.id,
          symbol: activeAsset.symbol,
          direction,
          amount: tradeAmount,
          payoutPct: activeAsset.payout,
          entryPrice,
          accountMode: 'demo',
          currency: guestCurrency,
          durationSec,
          openedAt: now,
          expiresAt: now + durationSec * 1000,
          status: 'open',
          profit: 0,
        };
        setGuestDemoBalance((b) => Number((b - tradeAmount).toFixed(2)));
        setTrades((prev) => [guestTrade, ...prev].slice(0, 50));
      }

      playTradeSound('open', settings.soundEnabled);
      showToast(
        `تم فتح صفقة ${direction === 'call' ? 'شراء' : 'بيع'} بقيمة ${formatShortMoney(
          tradeAmount,
          accountCurrency
        )}`,
        'info'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر تنفيذ الصفقة', 'error');
    } finally {
      setIsSubmittingTrade(false);
    }
  };

  const handleSwitchMode = async (mode: AccountMode) => {
    if (!user) {
      if (mode === 'real') {
        setAuthInitialTab('register');
        setAuthOpen(true);
      } else {
        setGuestMode('demo');
      }
      return;
    }
    try {
      const res = await apiRequest<{ user: UserProfile }>('/api/account/mode', {
        method: 'POST',
        body: { mode },
      });
      setUser(res.user);
      if (mode === 'real' && res.user.realBalance <= 0 && !res.user.hasDeposited) {
        setRealWelcomeOpen(true);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر تبديل الحساب', 'error');
    }
  };

  const handleChangeCurrency = async (nextCurrency: AccountCurrency) => {
    if (!user) {
      setGuestDemoBalance((bal) => convertCurrency(bal, guestCurrency, nextCurrency));
      setGuestCurrency(nextCurrency);
      showToast(`تم تغيير عملة الحساب إلى ${nextCurrency}`, 'success');
      return;
    }
    try {
      const res = await apiRequest<{ user: UserProfile }>('/api/account/currency', {
        method: 'POST',
        body: { currency: nextCurrency },
      });
      setUser(res.user);
      showToast(`تم تغيير عملة الحساب إلى ${nextCurrency}`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر تغيير العملة', 'error');
    }
  };

  const handleResetDemo = async () => {
    const target = CURRENCY_META[accountCurrency].demoStart;
    if (!user) {
      setGuestDemoBalance(target);
      showToast(`تمت إعادة تعبئة الرصيد التجريبي إلى ${formatMoney(target, accountCurrency)}`, 'success');
      return;
    }
    try {
      const res = await apiRequest<{ user: UserProfile }>('/api/account/reset-demo', {
        method: 'POST',
      });
      setUser(res.user);
      showToast(`تمت إعادة تعبئة الرصيد التجريبي إلى ${formatMoney(target, accountCurrency)}`, 'success');
    } catch {
      // ignore
    }
  };

  const handleUpdateSettings = async (patch: Partial<UserSettings>) => {
    if (!user) {
      setGuestSettings((s) => ({ ...s, ...patch }));
      return;
    }
    setUser((u) => (u ? { ...u, settings: { ...u.settings, ...patch } } : u));
    try {
      const res = await apiRequest<{ user: UserProfile }>('/api/account/settings', {
        method: 'PATCH',
        body: patch,
      });
      setUser(res.user);
    } catch {
      // ignore
    }
  };

  const handleLogout = async () => {
    await apiRequest('/api/auth/logout', { method: 'POST' }).catch(() => {});
    setAuthToken(null);
    setUser(null);
    setTrades([]);
    setTransactions([]);
    setMenuOpen(false);
    showToast('تم تسجيل الخروج بنجاح', 'info');
  };

  const activeHistory = useMemo(
    () => historyByAsset[activeAsset.id] || [],
    [historyByAsset, activeAsset.id]
  );

  return (
    <div className="h-dvh w-screen bg-[#192332] text-white flex overflow-hidden">
      {showSplash && <SplashLoader onFinish={() => setShowSplash(false)} />}

      {/* Main Trading Terminal Column */}
      <div className="flex-1 flex flex-col min-w-0 h-full relative">
        <HeaderBar
          user={user}
          accountMode={accountMode}
          currency={accountCurrency}
          balance={activeBalance}
          hideBalance={settings.hideBalance}
          onlineTraders={onlineTraders}
          activeAsset={activeAsset}
          isFavorite={favorites.includes(activeAsset.id)}
          unreadNotifications={2}
          onOpenMenu={() => setMenuOpen(true)}
          onOpenAuth={() => {
            setAuthInitialTab('register');
            setAuthOpen(true);
          }}
          onOpenDeposit={() => {
            setFinanceTab('deposit');
            setFinanceOpen(true);
          }}
          onOpenAccounts={() => setAccountsOpen(true)}
          onOpenAssets={() => setAssetsOpen(true)}
          onToggleFavorite={() =>
            setFavorites((prev) =>
              prev.includes(activeAsset.id)
                ? prev.filter((id) => id !== activeAsset.id)
                : [...prev, activeAsset.id]
            )
          }
          onOpenLeagues={() => setInfoSection('leagues')}
          onOpenNotifications={() => setInfoSection('notifications')}
        />

        {/* Central Interactive Live Chart */}
        <main className="flex-1 relative min-h-0 flex flex-col">
          <TradingChart
            asset={activeAsset}
            history={activeHistory}
            openTrades={trades.filter((t) => t.status === 'open')}
            durationSec={durationSec}
            showSocialAvatars={settings.showSocialAvatars}
            chartType={chartType}
            onChangeChartType={setChartType}
            onOpenSidePanel={() => setRightPanelOpen(true)}
            sidePanelOpen={rightPanelOpen}
          />

          {/* Floating Toast Feedback */}
          {toast && (
            <div
              className={`absolute top-3 left-1/2 -translate-x-1/2 z-30 px-4 py-2 rounded-xl text-xs font-bold shadow-xl border backdrop-blur-md transition-all max-w-[92vw] text-center ${
                toast.tone === 'success'
                  ? 'bg-emerald-600/90 border-emerald-400/40 text-white'
                  : toast.tone === 'error'
                  ? 'bg-rose-600/90 border-rose-400/40 text-white'
                  : 'bg-[#223045]/95 border-blue-400/30 text-white'
              }`}
            >
              {toast.message}
            </div>
          )}
        </main>

        {/* Bottom Trade Execution Controls */}
        <TradeControls
          currency={accountCurrency}
          durationSec={durationSec}
          amount={tradeAmount}
          payoutPct={activeAsset.payout}
          isSubmitting={isSubmittingTrade}
          onChangeDuration={setDurationSec}
          onChangeAmount={setTradeAmount}
          onExecuteTrade={handleExecuteTrade}
        />
      </div>

      {/* Desktop Docked Deals / Trends / Social Panel */}
      <aside className="hidden lg:block w-[350px] shrink-0 h-full">
        <RightPanelDrawer
          open
          isDesktopDocked
          onClose={() => {}}
          trades={trades}
          assets={INITIAL_ASSETS}
          activeAsset={activeAsset}
          onlineTraders={onlineTraders}
          livePrices={livePrices}
          onSelectAsset={(asset) => setActiveAsset(asset)}
        />
      </aside>

      {/* Mobile Slide-Over Deals / Trends / Social Panel */}
      <RightPanelDrawer
        open={rightPanelOpen}
        onClose={() => setRightPanelOpen(false)}
        trades={trades}
        assets={INITIAL_ASSETS}
        activeAsset={activeAsset}
        onlineTraders={onlineTraders}
        livePrices={livePrices}
        onSelectAsset={(asset) => setActiveAsset(asset)}
      />

      {/* Side Navigation Drawer */}
      <SideMenuDrawer
        open={menuOpen}
        user={user}
        accountMode={accountMode}
        currency={accountCurrency}
        balance={activeBalance}
        hideBalance={settings.hideBalance}
        onToggleHideBalance={() => handleUpdateSettings({ hideBalance: !settings.hideBalance })}
        onClose={() => setMenuOpen(false)}
        onSwitchMode={handleSwitchMode}
        onOpenAuth={() => {
          setAuthInitialTab('register');
          setAuthOpen(true);
        }}
        onOpenDeposit={() => {
          if (!user) {
            setAuthInitialTab('register');
            setAuthOpen(true);
            return;
          }
          setFinanceTab('deposit');
          setFinanceOpen(true);
        }}
        onOpenWithdraw={() => {
          if (!user) {
            setAuthInitialTab('register');
            setAuthOpen(true);
            return;
          }
          setFinanceTab('withdraw');
          setFinanceOpen(true);
        }}
        onOpenHistory={() => {
          setMenuOpen(false);
          setRightPanelOpen(true);
        }}
        onOpenSection={(sec) => {
          setMenuOpen(false);
          setInfoSection(sec);
        }}
        onLogout={handleLogout}
      />

      {/* Assets Modal */}
      <AssetsModal
        open={assetsOpen}
        assets={INITIAL_ASSETS}
        activeAssetId={activeAsset.id}
        favorites={favorites}
        livePrices={livePrices}
        onToggleFavorite={(id) =>
          setFavorites((prev) =>
            prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
          )
        }
        onSelectAsset={(asset) => {
          setActiveAsset(asset);
          setAssetsOpen(false);
        }}
        onClose={() => setAssetsOpen(false)}
      />

      {/* Auth Modal (Register / Login with Currency & Gmail) */}
      <AuthModal
        open={authOpen}
        initialTab={authInitialTab}
        defaultCurrency={guestCurrency}
        onClose={() => setAuthOpen(false)}
        onSuccess={({ user: nextUser, trades: nextTrades, transactions: nextTx }) => {
          setUser(nextUser);
          setTrades(nextTrades);
          setTransactions(nextTx);
          showToast(`أهلاً بك ${nextUser.name}!`, 'success');
          if (nextUser.accountMode === 'real' && nextUser.realBalance <= 0 && !nextUser.hasDeposited) {
            setRealWelcomeOpen(true);
          }
        }}
      />

      {/* Accounts Switcher Modal */}
      <AccountsModal
        open={accountsOpen}
        user={user}
        accountMode={accountMode}
        currency={accountCurrency}
        demoBalance={user ? user.demoBalance : guestDemoBalance}
        realBalance={user ? user.realBalance : 0}
        onClose={() => setAccountsOpen(false)}
        onSelectMode={handleSwitchMode}
        onOpenAuth={() => {
          setAuthInitialTab('register');
          setAuthOpen(true);
        }}
        onResetDemo={handleResetDemo}
      />

      {/* Real Account Welcome Modal */}
      <RealWelcomeModal
        open={realWelcomeOpen}
        onClose={() => setRealWelcomeOpen(false)}
        onOpenDeposit={() => {
          setRealWelcomeOpen(false);
          setFinanceTab('deposit');
          setFinanceOpen(true);
        }}
        onOpenWithdraw={() => {
          setRealWelcomeOpen(false);
          setFinanceTab('withdraw');
          setFinanceOpen(true);
        }}
        onContinueDemo={() => {
          setRealWelcomeOpen(false);
          void handleSwitchMode('demo');
        }}
      />

      {/* Finance Hub */}
      <FinanceModal
        open={financeOpen}
        initialTab={financeTab}
        user={user}
        accountMode={accountMode}
        accountCurrency={accountCurrency}
        transactions={transactions}
        onClose={() => setFinanceOpen(false)}
        onRequireAuth={() => {
          setFinanceOpen(false);
          setAuthInitialTab('register');
          setAuthOpen(true);
        }}
        onSwitchToReal={() => {
          void handleSwitchMode('real');
        }}
        onSuccessUpdate={({ user: updatedUser, transactions: updatedTx }) => {
          setUser(updatedUser);
          setTransactions(updatedTx);
          const latest = updatedTx[0];
          if (latest?.type === 'deposit' && latest.status === 'pending') {
            showToast('تم إرسال طلب الإيداع — بانتظار موافقة الإدارة', 'info');
          } else if (latest?.type === 'withdrawal') {
            showToast('تم إرسال طلب السحب للمراجعة', 'info');
          }
        }}
      />

      {/* Info / Settings / Education / Battles / Leagues Modals */}
      <InfoModal
        section={infoSection}
        user={user}
        accountCurrency={accountCurrency}
        settings={settings}
        onClose={() => setInfoSection(null)}
        onUpdateSettings={handleUpdateSettings}
        onChangeCurrency={handleChangeCurrency}
      />
    </div>
  );
}
