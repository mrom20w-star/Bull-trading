import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  Check,
  Copy,
  ExternalLink,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  Plus,
  Power,
  RefreshCw,
  Search,
  ShieldCheck,
  Tag,
  Trash2,
  TrendingUp,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { formatMoney } from '../lib/currency';
import type { AccountCurrency, PromoCode, Trade, Transaction, UserProfile } from '../types';

type DashboardTab =
  | 'overview'
  | 'deposits'
  | 'withdrawals'
  | 'promos'
  | 'affiliates'
  | 'users'
  | 'trades';

interface AdminTransaction extends Transaction {
  userId: string;
  userName: string;
  userEmail: string;
  userNumericId: string;
  usdEquivalent: number;
}

interface AdminTrade extends Trade {
  userId: string;
  userName: string;
  userEmail: string;
  userNumericId: string;
}

interface AffiliateRow {
  key: string;
  name: string;
  email: string;
  numericId: string;
  promoCode: string;
  promoActive: boolean;
  usageCount: number;
  affiliateProfitUsd: number;
  tradingProfitUsd: number;
  realBalanceUsd: number;
  totalProfitUsd: number;
  userId?: string;
}

interface AdminOverviewData {
  stats: {
    totalUsers: number;
    pendingDepositsCount: number;
    approvedDepositsUsd: number;
    totalAffiliateProfitsUsd: number;
  };
  cashWalletPhone: string;
  users: UserProfile[];
  transactions: AdminTransaction[];
  promoCodes: PromoCode[];
  trades: AdminTrade[];
  affiliates: AffiliateRow[];
}

let adminBearerToken: string | null = null;

async function adminApi<T>(
  path: string,
  options: { method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'; body?: unknown } = {}
): Promise<T> {
  const headers: Record<string, string> = {
    'X-Requested-With': 'XMLHttpRequest',
  };
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (adminBearerToken) {
    headers['Authorization'] = `Bearer ${adminBearerToken}`;
  }
  const res = await fetch(path, {
    method: options.method || 'GET',
    headers,
    credentials: 'include',
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'حدث خطأ في الاتصال بالخادم');
  }
  return data as T;
}

function formatUsd(amount: number): string {
  const sign = amount < 0 ? '-' : '';
  return `${sign}$${Math.abs(amount).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export const DashboardApp: React.FC = () => {
  // Auth gate state
  const [authChecking, setAuthChecking] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [confirmPasscodeInput, setConfirmPasscodeInput] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Dashboard UI state
  const [activeTab, setActiveTab] = useState<DashboardTab>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [busyActionId, setBusyActionId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ id: number; text: string; tone: 'success' | 'error' | 'info' } | null>(null);

  // Filters & search
  const [depositFilter, setDepositFilter] = useState<'all' | 'pending' | 'completed' | 'rejected'>('all');
  const [withdrawFilter, setWithdrawFilter] = useState<'all' | 'processing' | 'completed' | 'rejected'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [rejectModal, setRejectModal] = useState<{
    txId: string;
    type: 'deposit' | 'withdrawal';
    orderNumber: string;
  } | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  // Promo creation form
  const [newPromoCode, setNewPromoCode] = useState('');
  const [newPromoOwnerName, setNewPromoOwnerName] = useState('');
  const [newPromoOwnerEmail, setNewPromoOwnerEmail] = useState('');
  const [newPromoBonusUsd, setNewPromoBonusUsd] = useState('5');
  const [newPromoCommissionUsd, setNewPromoCommissionUsd] = useState('5');
  const [newPromoActive, setNewPromoActive] = useState(true);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // User balance/profit adjustment modal
  const [adjustUser, setAdjustUser] = useState<UserProfile | null>(null);
  const [deltaReal, setDeltaReal] = useState('');
  const [deltaAffiliateUsd, setDeltaAffiliateUsd] = useState('');
  const [nextLeague, setNextLeague] = useState<UserProfile['leagueLevel']>('NEWBIE');
  const [cashWalletInput, setCashWalletInput] = useState('01098688815');

  const notify = useCallback((text: string, tone: 'success' | 'error' | 'info' = 'info') => {
    const id = Date.now();
    setToast({ id, text, tone });
    setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 3200);
  }, []);

  const loadOverview = useCallback(async () => {
    setLoadingData(true);
    try {
      const data = await adminApi<AdminOverviewData>('/api/admin/overview');
      setOverview(data);
      if (data.cashWalletPhone) setCashWalletInput(data.cashWalletPhone);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر تحميل بيانات لوحة التحكم';
      if (msg.includes('غير مصرح') || msg.includes('انتهت صلاحية')) {
        setAuthenticated(false);
        adminBearerToken = null;
      } else {
        notify(msg, 'error');
      }
    } finally {
      setLoadingData(false);
    }
  }, [notify]);

  const checkAuthStatus = useCallback(async () => {
    setAuthChecking(true);
    try {
      const status = await adminApi<{
        authenticated: boolean;
        needsSetup: boolean;
        usingEnvSecret: boolean;
      }>('/api/admin/auth/status');
      setAuthenticated(status.authenticated);
      setNeedsSetup(status.needsSetup);
      if (status.authenticated) {
        await loadOverview();
      }
    } catch {
      setAuthError('تعذر الاتصال بخادم الإدارة');
    } finally {
      setAuthChecking(false);
    }
  }, [loadOverview]);

  useEffect(() => {
    void checkAuthStatus();
  }, [checkAuthStatus]);

  // Listen to SSE stream for live new deposit/withdrawal notifications
  useEffect(() => {
    if (!authenticated) return;
    const es = new EventSource('/api/market/stream');
    es.onmessage = (evt) => {
      try {
        const data = JSON.parse(evt.data) as { type?: string };
        if (data.type === 'admin_refresh') {
          void loadOverview();
          notify('تم استلام طلب مالي جديد من المنصة', 'info');
        }
      } catch {
        // ignore malformed frame
      }
    };
    return () => es.close();
  }, [authenticated, loadOverview, notify]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (needsSetup) {
      if (passcodeInput.trim().length < 6) {
        setAuthError('يجب أن تتكون كلمة المرور من 6 أحرف على الأقل');
        return;
      }
      if (passcodeInput !== confirmPasscodeInput) {
        setAuthError('كلمتا المرور غير متطابقتين');
        return;
      }
    }
    setAuthSubmitting(true);
    try {
      const endpoint = needsSetup ? '/api/admin/auth/setup' : '/api/admin/auth/login';
      const res = await adminApi<{ ok: boolean; token: string }>(endpoint, {
        method: 'POST',
        body: { passcode: passcodeInput.trim() },
      });
      adminBearerToken = res.token;
      setAuthenticated(true);
      setNeedsSetup(false);
      setPasscodeInput('');
      setConfirmPasscodeInput('');
      await loadOverview();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'فشل التحقق');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleAdminLogout = async () => {
    await adminApi('/api/admin/auth/logout', { method: 'POST' }).catch(() => {});
    adminBearerToken = null;
    setAuthenticated(false);
    setOverview(null);
  };

  const handleApproveDeposit = async (txId: string) => {
    setBusyActionId(txId);
    try {
      await adminApi(`/api/admin/deposits/${txId}/approve`, { method: 'POST' });
      notify('تم قبول الإيداع وإضافة الرصيد والمكافأة لحساب المتداول بنجاح', 'success');
      await loadOverview();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'تعذر قبول الإيداع', 'error');
    } finally {
      setBusyActionId(null);
    }
  };

  const handleApproveWithdrawal = async (txId: string) => {
    setBusyActionId(txId);
    try {
      await adminApi(`/api/admin/withdrawals/${txId}/approve`, { method: 'POST' });
      notify('تم تأكيد دفع طلب السحب بنجاح', 'success');
      await loadOverview();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'تعذر تأكيد السحب', 'error');
    } finally {
      setBusyActionId(null);
    }
  };

  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectModal) return;
    setBusyActionId(rejectModal.txId);
    try {
      const url =
        rejectModal.type === 'deposit'
          ? `/api/admin/deposits/${rejectModal.txId}/reject`
          : `/api/admin/withdrawals/${rejectModal.txId}/reject`;
      await adminApi(url, {
        method: 'POST',
        body: { reason: rejectReason.trim() || undefined },
      });
      notify(
        rejectModal.type === 'deposit'
          ? 'تم رفض طلب الإيداع'
          : 'تم رفض طلب السحب وإرجاع الرصيد للمستخدم',
        'info'
      );
      setRejectModal(null);
      setRejectReason('');
      await loadOverview();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'تعذر تنفيذ الرفض', 'error');
    } finally {
      setBusyActionId(null);
    }
  };

  const handleCreatePromo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPromoCode.trim()) return;
    setBusyActionId('create-promo');
    try {
      await adminApi('/api/admin/promos', {
        method: 'POST',
        body: {
          code: newPromoCode.trim().toUpperCase(),
          ownerName: newPromoOwnerName.trim() || 'مسوق أفلييت',
          ownerEmail: newPromoOwnerEmail.trim(),
          bonusUsd: Number(newPromoBonusUsd) || 5,
          affiliateCommissionUsd: Number(newPromoCommissionUsd) || 5,
          isActive: newPromoActive,
        },
      });
      setNewPromoCode('');
      setNewPromoOwnerName('');
      setNewPromoOwnerEmail('');
      setNewPromoBonusUsd('5');
      setNewPromoCommissionUsd('5');
      setNewPromoActive(true);
      notify('تم إنشاء رمز الترويج بنجاح', 'success');
      await loadOverview();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'تعذر إنشاء رمز الترويج', 'error');
    } finally {
      setBusyActionId(null);
    }
  };

  const handleTogglePromo = async (promo: PromoCode) => {
    setBusyActionId(promo.id);
    try {
      await adminApi(`/api/admin/promos/${promo.id}`, {
        method: 'PATCH',
        body: { isActive: !promo.isActive },
      });
      notify(
        !promo.isActive ? `تم تفعيل رمز الترويج ${promo.code}` : `تم إيقاف رمز الترويج ${promo.code}`,
        'info'
      );
      await loadOverview();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'تعذر تحديث رمز الترويج', 'error');
    } finally {
      setBusyActionId(null);
    }
  };

  const handleDeletePromo = async (promo: PromoCode) => {
    setBusyActionId(promo.id);
    try {
      await adminApi(`/api/admin/promos/${promo.id}`, { method: 'DELETE' });
      notify(`تم حذف رمز الترويج ${promo.code}`, 'info');
      await loadOverview();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'تعذر حذف رمز الترويج', 'error');
    } finally {
      setBusyActionId(null);
    }
  };

  const handleSaveCashWallet = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyActionId('save-cash-wallet');
    try {
      const res = await adminApi<{ cashWalletPhone: string }>('/api/admin/settings/cash-wallet', {
        method: 'PATCH',
        body: { cashWalletPhone: cashWalletInput.trim() },
      });
      setCashWalletInput(res.cashWalletPhone);
      notify(`تم تحديث رقم الكاش لجميع المستخدمين إلى ${res.cashWalletPhone}`, 'success');
      await loadOverview();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'تعذر حفظ رقم الكاش', 'error');
    } finally {
      setBusyActionId(null);
    }
  };

  const handleAdjustUserSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustUser) return;
    setBusyActionId(adjustUser.id);
    try {
      await adminApi(`/api/admin/users/${adjustUser.id}/adjust`, {
        method: 'POST',
        body: {
          deltaReal: deltaReal.trim() ? Number(deltaReal) : 0,
          deltaAffiliateUsd: deltaAffiliateUsd.trim() ? Number(deltaAffiliateUsd) : 0,
          leagueLevel: nextLeague,
        },
      });
      notify(`تم تحديث بيانات وحساب ${adjustUser.name}`, 'success');
      setAdjustUser(null);
      setDeltaReal('');
      setDeltaAffiliateUsd('');
      await loadOverview();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'تعذر تحديث المستخدم', 'error');
    } finally {
      setBusyActionId(null);
    }
  };

  const copyText = (key: string, text: string, feedback?: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(key);
    if (feedback) notify(feedback, 'success');
    setTimeout(() => setCopiedKey(null), 1600);
  };

  const deposits = useMemo(() => {
    const list = (overview?.transactions || []).filter((t) => t.type === 'deposit');
    const q = searchQuery.trim().toLowerCase();
    return list.filter((t) => {
      if (depositFilter !== 'all' && t.status !== depositFilter) return false;
      if (!q) return true;
      return (
        t.orderNumber.toLowerCase().includes(q) ||
        t.userName.toLowerCase().includes(q) ||
        t.userEmail.toLowerCase().includes(q) ||
        (t.promoCode && t.promoCode.toLowerCase().includes(q)) ||
        t.walletOrAccount.toLowerCase().includes(q)
      );
    });
  }, [overview?.transactions, depositFilter, searchQuery]);

  const withdrawals = useMemo(() => {
    const list = (overview?.transactions || []).filter((t) => t.type === 'withdrawal');
    const q = searchQuery.trim().toLowerCase();
    return list.filter((t) => {
      if (withdrawFilter !== 'all' && t.status !== withdrawFilter) return false;
      if (!q) return true;
      return (
        t.orderNumber.toLowerCase().includes(q) ||
        t.userName.toLowerCase().includes(q) ||
        t.userEmail.toLowerCase().includes(q) ||
        t.walletOrAccount.toLowerCase().includes(q)
      );
    });
  }, [overview?.transactions, withdrawFilter, searchQuery]);

  const filteredAffiliates = useMemo(() => {
    const list = overview?.affiliates || [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        a.email.toLowerCase().includes(q) ||
        a.numericId.toLowerCase().includes(q) ||
        a.promoCode.toLowerCase().includes(q)
    );
  }, [overview?.affiliates, searchQuery]);

  const filteredUsers = useMemo(() => {
    const list = overview?.users || [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.numericId.toLowerCase().includes(q)
    );
  }, [overview?.users, searchQuery]);

  // ---------- Auth Gate Screen ----------
  if (authChecking) {
    return (
      <div className="min-h-dvh bg-[#131B28] flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-4">
          <BrandLogo size={44} withWordmark={false} />
          <div className="text-sm font-bold text-slate-300">جاري التحقق من جلسة لوحة التحكم...</div>
        </div>
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="min-h-dvh bg-[#131B28] flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-2xl bg-[#1A2436] border border-white/[0.08] p-7 space-y-6 shadow-2xl">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <BrandLogo size={38} withWordmark={false} />
              <div>
                <h1 className="text-lg font-extrabold text-white">لوحة تحكم Bull trading</h1>
                <p className="text-xs text-slate-400">
                  {needsSetup
                    ? 'إعداد كلمة مرور الإدارة لأول مرة'
                    : 'سجل الدخول لإدارة الإيداعات والأكواد والأفلييت'}
                </p>
              </div>
            </div>
            <div className="w-9 h-9 rounded-xl bg-[#223045] flex items-center justify-center text-[#38BDF8]">
              {needsSetup ? <ShieldCheck className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
            </div>
          </div>

          {needsSetup && (
            <div className="rounded-xl bg-[#223045] border border-[#2979FF]/35 p-3.5 text-xs text-slate-200 leading-relaxed">
              أنشئ كلمة مرور قوية خاصة بك الآن لحماية لوحة التحكم والموافقة على الإيداعات وتفعيل أكواد الترويج.
            </div>
          )}

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">
                {needsSetup ? 'كلمة مرور الإدارة الجديدة' : 'كلمة مرور الإدارة'}
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={passcodeInput}
                onChange={(e) => setPasscodeInput(e.target.value)}
                placeholder="6 أحرف أو أرقام على الأقل"
                className="w-full h-11 rounded-xl bg-[#131B28] border border-white/10 px-4 text-sm text-white focus:outline-none focus:border-[#2979FF]"
                dir="ltr"
              />
            </div>

            {needsSetup && (
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  تأكيد كلمة مرور الإدارة
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={confirmPasscodeInput}
                  onChange={(e) => setConfirmPasscodeInput(e.target.value)}
                  placeholder="أعد كتابة كلمة المرور"
                  className="w-full h-11 rounded-xl bg-[#131B28] border border-white/10 px-4 text-sm text-white focus:outline-none focus:border-[#2979FF]"
                  dir="ltr"
                />
              </div>
            )}

            {authError && (
              <div className="rounded-xl bg-rose-500/15 border border-rose-500/35 px-3.5 py-2.5 text-xs text-rose-300 font-semibold text-center">
                {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full h-11 rounded-xl bg-[#2979FF] hover:bg-[#1E6BFF] disabled:opacity-50 text-white font-extrabold text-sm cursor-pointer transition-colors"
            >
              {authSubmitting
                ? 'جاري التحقق...'
                : needsSetup
                ? 'حفظ كلمة المرور والدخول للوحة'
                : 'دخول لوحة التحكم'}
            </button>
          </form>

          <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between text-xs text-slate-400">
            <a
              href="/"
              className="text-[#38BDF8] hover:underline font-semibold flex items-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>العودة لمنصة التداول</span>
            </a>
            <span className="font-mono-num">/dashboard</span>
          </div>
        </div>
      </div>
    );
  }

  const pendingDeposits = (overview?.transactions || []).filter(
    (t) => t.type === 'deposit' && t.status === 'pending'
  );
  const pendingWithdrawalsCount = (overview?.transactions || []).filter(
    (t) => t.type === 'withdrawal' && (t.status === 'processing' || t.status === 'pending')
  ).length;

  const navItems: Array<{
    id: DashboardTab;
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }> = [
    { id: 'overview', label: 'نظرة عامة', icon: <LayoutDashboard className="w-4 h-4" /> },
    {
      id: 'deposits',
      label: 'طلبات الإيداع',
      icon: <ArrowDownCircle className="w-4 h-4" />,
      badge: overview?.stats.pendingDepositsCount || 0,
    },
    {
      id: 'withdrawals',
      label: 'طلبات السحب',
      icon: <ArrowUpCircle className="w-4 h-4" />,
      badge: pendingWithdrawalsCount,
    },
    { id: 'promos', label: 'أكواد الترويج', icon: <Tag className="w-4 h-4" /> },
    { id: 'affiliates', label: 'الأفلييت والأرباح', icon: <Wallet className="w-4 h-4" /> },
    { id: 'users', label: 'المستخدمون', icon: <Users className="w-4 h-4" /> },
    { id: 'trades', label: 'سجل الصفقات', icon: <TrendingUp className="w-4 h-4" /> },
  ];

  const tabTitles: Record<DashboardTab, string> = {
    overview: 'لوحة القيادة والمتابعة اليومية',
    deposits: 'إدارة وقبول طلبات الإيداع',
    withdrawals: 'مراجعة وطلبات السحب',
    promos: 'أكواد الترويج (بريمو كود +$5)',
    affiliates: 'قائمة الأفلييت وأصحاب الأرباح',
    users: 'إدارة حسابات المتداولين',
    trades: 'سجل الصفقات المنفذة',
  };

  return (
    <div className="min-h-dvh bg-[#131B28] text-[#F1F5F9] flex">
      {/* Mobile Sidebar Backdrop */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 lg:hidden"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:static inset-y-0 right-0 z-50 w-64 bg-[#1A2436] border-l border-white/[0.06] flex flex-col transition-transform duration-200 ${
          mobileNavOpen ? 'translate-x-0' : 'translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="px-5 py-4 border-b border-white/[0.06] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <BrandLogo size={32} withWordmark={false} />
            <div>
              <div className="text-sm font-extrabold text-white tracking-tight" dir="ltr">
                Bull trading
              </div>
              <div className="text-[11px] text-[#38BDF8] font-bold">لوحة التحكم الإدارية</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            className="lg:hidden h-8 w-8 rounded-lg hover:bg-white/10 flex items-center justify-center text-slate-400 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileNavOpen(false);
                  setSearchQuery('');
                }}
                className={`w-full px-3.5 py-2.5 rounded-xl flex items-center justify-between text-xs font-bold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#2979FF] text-white'
                    : 'text-slate-300 hover:bg-[#223045] hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  {item.icon}
                  <span>{item.label}</span>
                </span>
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span
                    className={`min-w-5 h-5 px-1.5 rounded-md text-[11px] font-mono-num font-extrabold flex items-center justify-center ${
                      active ? 'bg-white/20 text-white' : 'bg-amber-500/20 text-amber-300'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/[0.06] space-y-1.5">
          <a
            href="/"
            target="_blank"
            rel="noreferrer"
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#223045] hover:bg-[#2A3B55] text-xs font-bold text-slate-200 flex items-center justify-between"
          >
            <span>فتح منصة التداول</span>
            <ExternalLink className="w-3.5 h-3.5 text-[#38BDF8]" />
          </a>
          <button
            type="button"
            onClick={handleAdminLogout}
            className="w-full px-3.5 py-2.5 rounded-xl hover:bg-rose-500/15 text-xs font-bold text-rose-300 flex items-center gap-2 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>تسجيل الخروج</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 bg-[#131B28]/95 backdrop-blur-md border-b border-white/[0.06] px-4 lg:px-7 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden h-9 w-9 rounded-xl bg-[#1A2436] border border-white/[0.06] flex items-center justify-center text-slate-200 cursor-pointer"
              aria-label="القائمة"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-base lg:text-lg font-extrabold text-white truncate">
              {tabTitles[activeTab]}
            </h1>
          </div>

          <div className="flex items-center gap-2.5">
            {activeTab !== 'overview' && activeTab !== 'promos' && activeTab !== 'trades' && (
              <div className="relative hidden sm:block w-60">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="بحث بالاسم، البريد، الكود..."
                  className="w-full h-9 rounded-xl bg-[#1A2436] border border-white/[0.08] pr-9 pl-3 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-[#2979FF]"
                />
              </div>
            )}
            <button
              type="button"
              disabled={loadingData}
              onClick={() => void loadOverview()}
              className="h-9 px-3 rounded-xl bg-[#1A2436] hover:bg-[#223045] border border-white/[0.08] text-xs font-bold text-slate-200 flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">تحديث</span>
            </button>
          </div>
        </header>

        {/* Toast Notification */}
        {toast && (
          <div className="fixed bottom-5 left-5 z-50">
            <div
              className={`px-4 py-2.5 rounded-xl text-xs font-bold shadow-2xl border ${
                toast.tone === 'success'
                  ? 'bg-emerald-600 border-emerald-400/40 text-white'
                  : toast.tone === 'error'
                  ? 'bg-rose-600 border-rose-400/40 text-white'
                  : 'bg-[#223045] border-blue-400/40 text-white'
              }`}
            >
              {toast.text}
            </div>
          </div>
        )}

        {/* Active View Body */}
        <main className="flex-1 p-4 lg:p-7 space-y-6 max-w-7xl w-full mx-auto">
          {/* ============== OVERVIEW ============== */}
          {activeTab === 'overview' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="rounded-2xl bg-[#1A2436] border border-white/[0.06] p-5 space-y-2">
                  <div className="text-xs font-semibold text-slate-400">طلبات الإيداع المعلقة</div>
                  <div className="text-2xl font-extrabold text-amber-300 font-mono-num">
                    {overview?.stats.pendingDepositsCount ?? 0}
                  </div>
                  <div className="text-[11px] text-slate-400">بانتظار مراجعة وقبول الإدارة</div>
                </div>

                <div className="rounded-2xl bg-[#1A2436] border border-white/[0.06] p-5 space-y-2">
                  <div className="text-xs font-semibold text-slate-400">إجمالي الإيداعات المقبولة</div>
                  <div className="text-2xl font-extrabold text-emerald-400 font-mono-num" dir="ltr">
                    {formatUsd(overview?.stats.approvedDepositsUsd ?? 0)}
                  </div>
                  <div className="text-[11px] text-slate-400">مضاف فعلياً للحسابات الحقيقية</div>
                </div>

                <div className="rounded-2xl bg-[#1A2436] border border-white/[0.06] p-5 space-y-2">
                  <div className="text-xs font-semibold text-slate-400">إجمالي أرباح الأفلييت والأعضاء</div>
                  <div className="text-2xl font-extrabold text-[#38BDF8] font-mono-num" dir="ltr">
                    {formatUsd(overview?.stats.totalAffiliateProfitsUsd ?? 0)}
                  </div>
                  <div className="text-[11px] text-slate-400">عمولات الترويج وأرباح التداول</div>
                </div>

                <div className="rounded-2xl bg-[#1A2436] border border-white/[0.06] p-5 space-y-2">
                  <div className="text-xs font-semibold text-slate-400">المستخدمون المسجلون</div>
                  <div className="text-2xl font-extrabold text-white font-mono-num">
                    {overview?.stats.totalUsers ?? 0}
                  </div>
                  <div className="text-[11px] text-slate-400">إجمالي حسابات المنصة</div>
                </div>
              </div>

              <form
                onSubmit={handleSaveCashWallet}
                className="rounded-2xl bg-[#1A2436] border border-white/[0.06] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="text-xs font-extrabold text-white">
                    رقم الكاش الموحد لاستلام الإيداعات (فودافون / أورانج / اتصالات كاش و InstaPay)
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    يظهر هذا الرقم تلقائياً لجميع المتداولين في صفحة التحويل
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <input
                    type="text"
                    required
                    minLength={8}
                    maxLength={24}
                    value={cashWalletInput}
                    onChange={(e) => setCashWalletInput(e.target.value)}
                    className="h-9 w-44 rounded-xl bg-[#131B28] border border-white/10 px-3 text-xs font-extrabold text-emerald-400 font-mono-num text-center focus:outline-none focus:border-[#2979FF]"
                    dir="ltr"
                  />
                  <button
                    type="submit"
                    disabled={busyActionId === 'save-cash-wallet'}
                    className="h-9 px-4 rounded-xl bg-[#2979FF] hover:bg-[#1E6BFF] disabled:opacity-50 text-xs font-bold text-white cursor-pointer"
                  >
                    {busyActionId === 'save-cash-wallet' ? 'جاري الحفظ...' : 'حفظ الرقم'}
                  </button>
                </div>
              </form>

              <div className="grid grid-cols-1 xl:grid-cols-5 gap-5">
                {/* Pending Deposits Quick Action Card */}
                <div className="xl:col-span-3 rounded-2xl bg-[#1A2436] border border-white/[0.06] overflow-hidden">
                  <div className="px-5 py-4 border-b border-white/[0.06] flex items-center justify-between">
                    <div>
                      <h2 className="text-sm font-extrabold text-white">
                        طلبات الإيداع بانتظار الموافقة
                      </h2>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        لا يضاف رصيد الإيداع للمتداول إلا بعد الضغط على قبول الإيداع
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('deposits')}
                      className="text-xs font-bold text-[#38BDF8] hover:underline cursor-pointer"
                    >
                      عرض الكل
                    </button>
                  </div>

                  {pendingDeposits.length === 0 ? (
                    <div className="p-10 text-center text-xs text-slate-400">
                      لا توجد طلبات إيداع معلقة حالياً
                    </div>
                  ) : (
                    <div className="divide-y divide-white/[0.06]">
                      {pendingDeposits.slice(0, 6).map((tx) => (
                        <div
                          key={tx.id}
                          className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-sm font-bold text-white">{tx.userName}</span>
                              <span className="text-xs text-slate-400 font-mono-num" dir="ltr">
                                #{tx.orderNumber}
                              </span>
                            </div>
                            <div className="text-xs text-slate-300 flex items-center gap-2 flex-wrap">
                              <span>{tx.methodName}</span>
                              <span className="text-slate-500">·</span>
                              <span className="font-mono-num text-slate-300" dir="ltr">
                                {tx.walletOrAccount}
                              </span>
                              {tx.promoCode && (
                                <>
                                  <span className="text-slate-500">·</span>
                                  <span className="text-[#38BDF8] font-mono-num font-bold">
                                    كود {tx.promoCode} (+${tx.promoBonusUsd || 5})
                                  </span>
                                </>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-3 justify-between sm:justify-end">
                            <div className="text-left font-mono-num" dir="ltr">
                              <div className="text-sm font-extrabold text-emerald-400">
                                {formatMoney(tx.accountAmount, tx.currency as AccountCurrency)}
                              </div>
                              <div className="text-[11px] text-slate-400">
                                ≈ {formatUsd(tx.usdEquivalent)}
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={busyActionId === tx.id}
                                onClick={() => void handleApproveDeposit(tx.id)}
                                className="h-9 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-xs font-bold text-white cursor-pointer"
                              >
                                قبول
                              </button>
                              <button
                                type="button"
                                disabled={busyActionId === tx.id}
                                onClick={() =>
                                  setRejectModal({
                                    txId: tx.id,
                                    type: 'deposit',
                                    orderNumber: tx.orderNumber,
                                  })
                                }
                                className="h-9 px-3 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-xs font-bold text-rose-300 cursor-pointer"
                              >
                                رفض
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Affiliates Profit Snapshot */}
                <div className="xl:col-span-2 rounded-2xl bg-[#1A2436] border border-white/[0.06] overflow-hidden">
                  <div className="px-5 py-4 border-b border-white/[0.06] flex items-center justify-between">
                    <h2 className="text-sm font-extrabold text-white">أرباح الأفلييت والأعضاء</h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('affiliates')}
                      className="text-xs font-bold text-[#38BDF8] hover:underline cursor-pointer"
                    >
                      عرض الكل
                    </button>
                  </div>

                  {!overview?.affiliates.length ? (
                    <div className="p-10 text-center text-xs text-slate-400">
                      لا توجد أرباح مسجلة للأفلييت أو المتداولين بعد
                    </div>
                  ) : (
                    <div className="divide-y divide-white/[0.06]">
                      {overview.affiliates.slice(0, 6).map((row) => (
                        <div key={row.key} className="p-4 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-white truncate">{row.name}</div>
                            <div className="text-[11px] text-slate-400 font-mono-num truncate">
                              {row.promoCode !== '—' ? `كود: ${row.promoCode} · ` : ''}
                              {row.email}
                            </div>
                          </div>
                          <div className="text-left shrink-0 font-mono-num" dir="ltr">
                            <div className="text-sm font-extrabold text-[#38BDF8]">
                              {formatUsd(row.totalProfitUsd)}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              عمولة: {formatUsd(row.affiliateProfitUsd)}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}

          {/* ============== DEPOSITS TAB ============== */}
          {activeTab === 'deposits' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      { id: 'all', label: 'الكل' },
                      { id: 'pending', label: 'بانتظار الموافقة' },
                      { id: 'completed', label: 'المقبولة' },
                      { id: 'rejected', label: 'المرفوضة' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setDepositFilter(f.id)}
                      className={`h-9 px-4 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                        depositFilter === f.id
                          ? 'bg-[#2979FF] text-white'
                          : 'bg-[#1A2436] text-slate-300 hover:bg-[#223045]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <div className="text-xs text-slate-400 font-mono-num">
                  عدد الطلبات: {deposits.length}
                </div>
              </div>

              <div className="rounded-2xl bg-[#1A2436] border border-white/[0.06] overflow-x-auto">
                <table className="w-full text-right border-collapse min-w-[780px]">
                  <thead>
                    <tr className="border-b border-white/[0.06] text-[11px] font-bold text-slate-400">
                      <th className="py-3.5 px-4">رقم العملية</th>
                      <th className="py-3.5 px-4">المتداول</th>
                      <th className="py-3.5 px-4">طريقة الدفع والمرسل</th>
                      <th className="py-3.5 px-4">المبلغ المطلوب</th>
                      <th className="py-3.5 px-4">المكافأة والكود</th>
                      <th className="py-3.5 px-4">الحالة</th>
                      <th className="py-3.5 px-4">الإجراء</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.05] text-xs">
                    {deposits.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-12 text-center text-slate-400">
                          لا توجد طلبات إيداع مطابقة
                        </td>
                      </tr>
                    ) : (
                      deposits.map((tx) => {
                        const statusText =
                          tx.status === 'pending'
                            ? 'بانتظار الموافقة'
                            : tx.status === 'completed'
                            ? 'مقبول'
                            : 'مرفوض';
                        const statusTone =
                          tx.status === 'pending'
                            ? 'text-amber-300'
                            : tx.status === 'completed'
                            ? 'text-emerald-400'
                            : 'text-rose-400';

                        return (
                          <tr key={tx.id} className="hover:bg-white/[0.02]">
                            <td className="py-3.5 px-4 font-mono-num">
                              <div className="font-bold text-white">#{tx.orderNumber}</div>
                              <div className="text-[10px] text-slate-400">
                                {new Date(tx.createdAt).toLocaleString('ar-EG')}
                              </div>
                            </td>
                            <td className="py-3.5 px-4">
                              <div className="font-bold text-white">{tx.userName}</div>
                              <div className="text-[11px] text-slate-400 font-mono-num">
                                {tx.userEmail}
                              </div>
                            </td>
                            <td className="py-3.5 px-4">
                              <div className="font-semibold text-slate-200">{tx.methodName}</div>
                              <div className="text-[11px] text-slate-400 font-mono-num" dir="ltr">
                                {tx.walletOrAccount}
                              </div>
                            </td>
                            <td className="py-3.5 px-4 font-mono-num" dir="ltr">
                              <div className="font-extrabold text-white">
                                {formatMoney(tx.accountAmount, tx.currency as AccountCurrency)}
                              </div>
                              <div className="text-[11px] text-slate-400">
                                ≈ {formatUsd(tx.usdEquivalent)}
                              </div>
                            </td>
                            <td className="py-3.5 px-4 font-mono-num">
                              <div className="text-[#38BDF8] font-bold" dir="ltr">
                                +{formatMoney(tx.bonusAmount, tx.currency as AccountCurrency)}
                              </div>
                              {tx.promoCode && (
                                <div className="text-[11px] text-emerald-400">
                                  كود: {tx.promoCode} (+${tx.promoBonusUsd || 5})
                                </div>
                              )}
                            </td>
                            <td className="py-3.5 px-4">
                              <div className={`font-bold ${statusTone}`}>{statusText}</div>
                              {tx.rejectReason && (
                                <div className="text-[10px] text-rose-300 mt-0.5">{tx.rejectReason}</div>
                              )}
                            </td>
                            <td className="py-3.5 px-4">
                              {tx.status === 'pending' ? (
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    disabled={busyActionId === tx.id}
                                    onClick={() => void handleApproveDeposit(tx.id)}
                                    className="h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-xs font-bold text-white cursor-pointer"
                                  >
                                    قبول الإيداع
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busyActionId === tx.id}
                                    onClick={() =>
                                      setRejectModal({
                                        txId: tx.id,
                                        type: 'deposit',
                                        orderNumber: tx.orderNumber,
                                      })
                                    }
                                    className="h-8 px-3 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-xs font-bold text-rose-300 cursor-pointer"
                                  >
                                    رفض
                                  </button>
                                </div>
                              ) : (
                                <span className="text-slate-500 text-[11px]">تمت المراجعة</span>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ============== WITHDRAWALS TAB ============== */}
          {activeTab === 'withdrawals' && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { id: 'all', label: 'الكل' },
                    { id: 'processing', label: 'قيد المعالجة' },
                    { id: 'completed', label: 'مدفوعة' },
                    { id: 'rejected', label: 'مرفوضة' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setWithdrawFilter(f.id)}
                    className={`h-9 px-4 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                      withdrawFilter === f.id
                        ? 'bg-[#2979FF] text-white'
                        : 'bg-[#1A2436] text-slate-300 hover:bg-[#223045]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="rounded-2xl bg-[#1A2436] border border-white/[0.06] overflow-x-auto">
                <table className="w-full text-right border-collapse min-w-[760px]">
                  <thead>
                    <tr className="border-b border-white/[0.06] text-[11px] font-bold text-slate-400">
                      <th className="py-3.5 px-4">رقم السحب</th>
                      <th className="py-3.5 px-4">المتداول</th>
                      <th className="py-3.5 px-4">وسيلة وحساب الاستلام</th>
                      <th className="py-3.5 px-4">المبلغ</th>
                      <th className="py-3.5 px-4">الحالة</th>
                      <th className="py-3.5 px-4">الإجراء</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.05] text-xs">
                    {withdrawals.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-12 text-center text-slate-400">
                          لا توجد طلبات سحب
                        </td>
                      </tr>
                    ) : (
                      withdrawals.map((tx) => {
                        const isPending = tx.status === 'processing' || tx.status === 'pending';
                        return (
                          <tr key={tx.id} className="hover:bg-white/[0.02]">
                            <td className="py-3.5 px-4 font-mono-num">
                              <div className="font-bold text-white">#{tx.orderNumber}</div>
                              <div className="text-[10px] text-slate-400">
                                {new Date(tx.createdAt).toLocaleString('ar-EG')}
                              </div>
                            </td>
                            <td className="py-3.5 px-4">
                              <div className="font-bold text-white">{tx.userName}</div>
                              <div className="text-[11px] text-slate-400 font-mono-num">
                                {tx.userEmail}
                              </div>
                            </td>
                            <td className="py-3.5 px-4">
                              <div className="font-semibold text-slate-200">{tx.methodName}</div>
                              <div className="text-[11px] text-slate-400 font-mono-num">
                                {tx.walletOrAccount}
                              </div>
                            </td>
                            <td className="py-3.5 px-4 font-mono-num" dir="ltr">
                              <div className="font-extrabold text-amber-300">
                                {formatMoney(tx.accountAmount, tx.currency as AccountCurrency)}
                              </div>
                              <div className="text-[11px] text-slate-400">
                                ≈ {formatUsd(tx.usdEquivalent)}
                              </div>
                            </td>
                            <td className="py-3.5 px-4">
                              <span
                                className={`font-bold ${
                                  tx.status === 'completed'
                                    ? 'text-emerald-400'
                                    : tx.status === 'rejected'
                                    ? 'text-rose-400'
                                    : 'text-amber-300'
                                }`}
                              >
                                {tx.status === 'completed'
                                  ? 'تم الدفع'
                                  : tx.status === 'rejected'
                                  ? 'مرفوض (مُسترد)'
                                  : 'قيد المراجعة'}
                              </span>
                            </td>
                            <td className="py-3.5 px-4">
                              {isPending ? (
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    disabled={busyActionId === tx.id}
                                    onClick={() => void handleApproveWithdrawal(tx.id)}
                                    className="h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white cursor-pointer"
                                  >
                                    تأكيد الدفع
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busyActionId === tx.id}
                                    onClick={() =>
                                      setRejectModal({
                                        txId: tx.id,
                                        type: 'withdrawal',
                                        orderNumber: tx.orderNumber,
                                      })
                                    }
                                    className="h-8 px-3 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-xs font-bold text-rose-300 cursor-pointer"
                                  >
                                    رفض وإرجاع الرصيد
                                  </button>
                                </div>
                              ) : (
                                <span className="text-slate-500 text-[11px]">مكتمل</span>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ============== PROMO CODES TAB ============== */}
          {activeTab === 'promos' && (
            <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
              {/* Create Promo Form */}
              <form
                onSubmit={handleCreatePromo}
                className="rounded-2xl bg-[#1A2436] border border-white/[0.06] p-5 space-y-4 h-fit"
              >
                <div>
                  <h2 className="text-sm font-extrabold text-white">إنشاء وتفعيل بريمو كود جديد</h2>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    عند إيداع العميل باستخدام الكود، يُضاف له +$5 وتُسجل عمولة الأفلييت فور قبول الإيداع.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">رمز الترويج (Code)</label>
                  <input
                    type="text"
                    required
                    minLength={3}
                    maxLength={24}
                    value={newPromoCode}
                    onChange={(e) => setNewPromoCode(e.target.value.toUpperCase())}
                    placeholder="مثال: AHMED5 أو VIP2025"
                    className="w-full h-10 rounded-xl bg-[#131B28] border border-white/10 px-3.5 text-xs text-white font-mono-num focus:outline-none focus:border-[#2979FF]"
                    dir="ltr"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">اسم صاحب الكود / الأفلييت</label>
                  <input
                    type="text"
                    required
                    value={newPromoOwnerName}
                    onChange={(e) => setNewPromoOwnerName(e.target.value)}
                    placeholder="مثال: أحمد محمد"
                    className="w-full h-10 rounded-xl bg-[#131B28] border border-white/10 px-3.5 text-xs text-white focus:outline-none focus:border-[#2979FF]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">
                    البريد الإلكتروني لصاحب الكود (لربط الأرباح تلقائياً)
                  </label>
                  <input
                    type="email"
                    value={newPromoOwnerEmail}
                    onChange={(e) => setNewPromoOwnerEmail(e.target.value)}
                    placeholder="affiliate@gmail.com"
                    className="w-full h-10 rounded-xl bg-[#131B28] border border-white/10 px-3.5 text-xs text-white font-mono-num focus:outline-none focus:border-[#2979FF]"
                    dir="ltr"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">مكافأة المودع ($)</label>
                    <input
                      type="number"
                      min={0}
                      step="0.5"
                      value={newPromoBonusUsd}
                      onChange={(e) => setNewPromoBonusUsd(e.target.value)}
                      className="w-full h-10 rounded-xl bg-[#131B28] border border-white/10 px-3 text-xs text-white font-mono-num focus:outline-none focus:border-[#2979FF]"
                      dir="ltr"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">ربح الأفلييت ($)</label>
                    <input
                      type="number"
                      min={0}
                      step="0.5"
                      value={newPromoCommissionUsd}
                      onChange={(e) => setNewPromoCommissionUsd(e.target.value)}
                      className="w-full h-10 rounded-xl bg-[#131B28] border border-white/10 px-3 text-xs text-white font-mono-num focus:outline-none focus:border-[#2979FF]"
                      dir="ltr"
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2.5 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newPromoActive}
                    onChange={(e) => setNewPromoActive(e.target.checked)}
                    className="w-4 h-4 accent-[#2979FF]"
                  />
                  <span>تفعيل الكود مباشرة للعملاء</span>
                </label>

                <button
                  type="submit"
                  disabled={busyActionId === 'create-promo'}
                  className="w-full h-11 rounded-xl bg-[#2979FF] hover:bg-[#1E6BFF] disabled:opacity-50 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>{busyActionId === 'create-promo' ? 'جاري الإنشاء...' : 'إضافة وتفعيل الكود'}</span>
                </button>
              </form>

              {/* Promo Codes List */}
              <div className="xl:col-span-2 rounded-2xl bg-[#1A2436] border border-white/[0.06] overflow-hidden">
                <div className="px-5 py-4 border-b border-white/[0.06] flex items-center justify-between">
                  <h2 className="text-sm font-extrabold text-white">
                    الأكواد الترويجية المسجلة ({overview?.promoCodes.length ?? 0})
                  </h2>
                </div>

                {!overview?.promoCodes.length ? (
                  <div className="p-12 text-center text-xs text-slate-400">
                    لم تقم بإنشاء أي رمز ترويجي بعد — أضف أول كود بمكافأة $5 من النموذج الجانبي
                  </div>
                ) : (
                  <div className="divide-y divide-white/[0.06]">
                    {overview.promoCodes.map((p) => (
                      <div
                        key={p.id}
                        className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center gap-2.5 flex-wrap">
                            <span className="text-sm font-extrabold font-mono-num text-white tracking-wide">
                              {p.code}
                            </span>
                            <button
                              type="button"
                              onClick={() => copyText(`code-${p.id}`, p.code, `تم نسخ الكود ${p.code}`)}
                              className="text-slate-400 hover:text-[#38BDF8] cursor-pointer"
                              title="نسخ الكود"
                            >
                              {copiedKey === `code-${p.id}` ? (
                                <Check className="w-3.5 h-3.5 text-emerald-400" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <span
                              className={`text-[11px] font-bold ${
                                p.isActive ? 'text-emerald-400' : 'text-rose-400'
                              }`}
                            >
                              {p.isActive ? 'مفعل' : 'متوقف'}
                            </span>
                          </div>
                          <div className="text-xs text-slate-300">
                            صاحب الكود: <strong className="text-white">{p.ownerName}</strong>
                            {p.ownerEmail ? (
                              <span className="text-slate-400 font-mono-num"> ({p.ownerEmail})</span>
                            ) : null}
                          </div>
                          <div className="text-[11px] text-slate-400 font-mono-num flex flex-wrap gap-3">
                            <span>مكافأة العميل: +${p.bonusUsd}</span>
                            <span>عمولة الأفلييت: +${p.affiliateCommissionUsd}</span>
                            <span>مرات الاستخدام: {p.usageCount}</span>
                            <span>إيداعات مقبولة: {formatUsd(p.totalDepositedUsd)}</span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-3">
                          <div className="text-left font-mono-num" dir="ltr">
                            <div className="text-xs text-slate-400">أرباح الكود</div>
                            <div className="text-base font-extrabold text-[#38BDF8]">
                              {formatUsd(p.totalAffiliateProfitUsd)}
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={busyActionId === p.id}
                              onClick={() => void handleTogglePromo(p)}
                              className={`h-9 px-3 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                                p.isActive
                                  ? 'bg-amber-500/15 hover:bg-amber-500/25 text-amber-300'
                                  : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                              }`}
                            >
                              <Power className="w-3.5 h-3.5" />
                              <span>{p.isActive ? 'إيقاف' : 'تفعيل'}</span>
                            </button>
                            <button
                              type="button"
                              disabled={busyActionId === p.id}
                              onClick={() => void handleDeletePromo(p)}
                              className="h-9 w-9 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 flex items-center justify-center cursor-pointer"
                              aria-label="حذف الكود"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ============== AFFILIATES & PROFITS TAB ============== */}
          {activeTab === 'affiliates' && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-[#1A2436] border border-white/[0.06] p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-slate-300 leading-relaxed">
                  تعرض هذه القائمة جميع شركاء الأفلييت وأصحاب أكواد الترويج والمستخدمين الذين حققوا أرباحاً لتسهيل مراجعة مستحقاتهم وإبلاغهم بقيمة أرباحهم مباشرة.
                </div>
                <div className="text-sm font-extrabold text-[#38BDF8] font-mono-num" dir="ltr">
                  الإجمالي: {formatUsd(overview?.stats.totalAffiliateProfitsUsd ?? 0)}
                </div>
              </div>

              <div className="rounded-2xl bg-[#1A2436] border border-white/[0.06] overflow-x-auto">
                <table className="w-full text-right border-collapse min-w-[820px]">
                  <thead>
                    <tr className="border-b border-white/[0.06] text-[11px] font-bold text-slate-400">
                      <th className="py-3.5 px-4">العضو / المسوق</th>
                      <th className="py-3.5 px-4">كود الترويج والإحالات</th>
                      <th className="py-3.5 px-4">أرباح الأفلييت ($)</th>
                      <th className="py-3.5 px-4">صافي ربح التداول ($)</th>
                      <th className="py-3.5 px-4">الرصيد الحقيقي ($)</th>
                      <th className="py-3.5 px-4">إجمالي الأرباح ($)</th>
                      <th className="py-3.5 px-4">إجراءات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.05] text-xs">
                    {filteredAffiliates.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-12 text-center text-slate-400">
                          لا توجد أرباح أو حسابات أفلييت مسجلة حتى الآن
                        </td>
                      </tr>
                    ) : (
                      filteredAffiliates.map((row) => {
                        const reportText = `مرحباً ${row.name}، تفاصيل أرباحك الحالية في منصة Bull trading:\n• أرباح الأفلييت (${row.promoCode}): ${formatUsd(row.affiliateProfitUsd)}\n• صافي أرباح التداول: ${formatUsd(row.tradingProfitUsd)}\n• إجمالي الأرباح الكلي: ${formatUsd(row.totalProfitUsd)}`;
                        return (
                          <tr key={row.key} className="hover:bg-white/[0.02]">
                            <td className="py-3.5 px-4">
                              <div className="font-bold text-white">{row.name}</div>
                              <div className="text-[11px] text-slate-400 font-mono-num">
                                {row.email} · {row.numericId}
                              </div>
                            </td>
                            <td className="py-3.5 px-4 font-mono-num">
                              <div className="font-bold text-[#38BDF8]">{row.promoCode}</div>
                              <div className="text-[11px] text-slate-400">
                                {row.usageCount} إحالة ناجحة
                              </div>
                            </td>
                            <td className="py-3.5 px-4 font-mono-num font-bold text-emerald-400" dir="ltr">
                              {formatUsd(row.affiliateProfitUsd)}
                            </td>
                            <td
                              className={`py-3.5 px-4 font-mono-num font-bold ${
                                row.tradingProfitUsd >= 0 ? 'text-emerald-300' : 'text-rose-400'
                              }`}
                              dir="ltr"
                            >
                              {formatUsd(row.tradingProfitUsd)}
                            </td>
                            <td className="py-3.5 px-4 font-mono-num text-slate-200" dir="ltr">
                              {formatUsd(row.realBalanceUsd)}
                            </td>
                            <td className="py-3.5 px-4 font-mono-num font-extrabold text-white" dir="ltr">
                              {formatUsd(row.totalProfitUsd)}
                            </td>
                            <td className="py-3.5 px-4">
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    copyText(
                                      `rep-${row.key}`,
                                      reportText,
                                      `تم نسخ تقرير أرباح ${row.name} لإرساله له`
                                    )
                                  }
                                  className="h-8 px-3 rounded-lg bg-[#223045] hover:bg-[#2A3B55] text-xs font-bold text-[#38BDF8] flex items-center gap-1.5 cursor-pointer"
                                >
                                  {copiedKey === `rep-${row.key}` ? (
                                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                                  ) : (
                                    <Copy className="w-3.5 h-3.5" />
                                  )}
                                  <span>نسخ الأرباح</span>
                                </button>
                                {row.userId && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const found = overview?.users.find((u) => u.id === row.userId);
                                      if (found) {
                                        setAdjustUser(found);
                                        setNextLeague(found.leagueLevel);
                                      }
                                    }}
                                    className="h-8 px-3 rounded-lg bg-[#2979FF]/20 hover:bg-[#2979FF]/30 text-xs font-bold text-white cursor-pointer"
                                  >
                                    تعديل الرصيد
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ============== USERS TAB ============== */}
          {activeTab === 'users' && (
            <div className="rounded-2xl bg-[#1A2436] border border-white/[0.06] overflow-x-auto">
              <table className="w-full text-right border-collapse min-w-[820px]">
                <thead>
                  <tr className="border-b border-white/[0.06] text-[11px] font-bold text-slate-400">
                    <th className="py-3.5 px-4">المتداول</th>
                    <th className="py-3.5 px-4">طريقة التسجيل والعملة</th>
                    <th className="py-3.5 px-4">الرصيد الحقيقي</th>
                    <th className="py-3.5 px-4">الرصيد التجريبي</th>
                    <th className="py-3.5 px-4">أرباح الأفلييت ($)</th>
                    <th className="py-3.5 px-4">المستوى</th>
                    <th className="py-3.5 px-4">إدارة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05] text-xs">
                  {filteredUsers.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-slate-400">
                        لا يوجد مستخدمون مسجلون
                      </td>
                    </tr>
                  ) : (
                    filteredUsers.map((u) => (
                      <tr key={u.id} className="hover:bg-white/[0.02]">
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-white">{u.name}</div>
                          <div className="text-[11px] text-slate-400 font-mono-num">
                            {u.email} · ID: {u.numericId}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 font-mono-num">
                          <span className="text-slate-200 uppercase">{u.provider}</span>
                          <span className="text-slate-500"> · </span>
                          <span className="text-[#38BDF8] font-bold">{u.accountCurrency}</span>
                        </td>
                        <td className="py-3.5 px-4 font-mono-num font-extrabold text-emerald-400" dir="ltr">
                          {formatMoney(u.realBalance, u.accountCurrency)}
                        </td>
                        <td className="py-3.5 px-4 font-mono-num text-amber-300" dir="ltr">
                          {formatMoney(u.demoBalance, u.accountCurrency)}
                        </td>
                        <td className="py-3.5 px-4 font-mono-num text-[#38BDF8]" dir="ltr">
                          {formatUsd(u.affiliateEarningsUsd)}
                        </td>
                        <td className="py-3.5 px-4 font-mono-num font-bold text-slate-300">
                          {u.leagueLevel}
                        </td>
                        <td className="py-3.5 px-4">
                          <button
                            type="button"
                            onClick={() => {
                              setAdjustUser(u);
                              setNextLeague(u.leagueLevel);
                              setDeltaReal('');
                              setDeltaAffiliateUsd('');
                            }}
                            className="h-8 px-3 rounded-lg bg-[#223045] hover:bg-[#2979FF] text-xs font-bold text-white cursor-pointer transition-colors"
                          >
                            تعديل الرصيد
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* ============== TRADES TAB ============== */}
          {activeTab === 'trades' && (
            <div className="rounded-2xl bg-[#1A2436] border border-white/[0.06] overflow-x-auto">
              <table className="w-full text-right border-collapse min-w-[780px]">
                <thead>
                  <tr className="border-b border-white/[0.06] text-[11px] font-bold text-slate-400">
                    <th className="py-3.5 px-4">المتداول</th>
                    <th className="py-3.5 px-4">الأصل والاتجاه</th>
                    <th className="py-3.5 px-4">الحساب</th>
                    <th className="py-3.5 px-4">قيمة الصفقة</th>
                    <th className="py-3.5 px-4">النتيجة</th>
                    <th className="py-3.5 px-4">التوقيت</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05] text-xs">
                  {!overview?.trades.length ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-slate-400">
                        لا توجد صفقات منفذة بعد
                      </td>
                    </tr>
                  ) : (
                    overview.trades.map((tr) => (
                      <tr key={tr.id} className="hover:bg-white/[0.02]">
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-white">{tr.userName}</div>
                          <div className="text-[11px] text-slate-400 font-mono-num">{tr.userEmail}</div>
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="font-bold text-white font-mono-num">{tr.symbol}</span>
                          <span className="text-slate-500"> · </span>
                          <span
                            className={`font-bold ${
                              tr.direction === 'call' ? 'text-emerald-400' : 'text-rose-400'
                            }`}
                          >
                            {tr.direction === 'call' ? 'شراء' : 'بيع'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`font-bold ${
                              tr.accountMode === 'real' ? 'text-emerald-400' : 'text-amber-300'
                            }`}
                          >
                            {tr.accountMode === 'real' ? 'حقيقي' : 'تجريبي'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 font-mono-num text-white" dir="ltr">
                          {formatMoney(tr.amount, tr.currency)}
                        </td>
                        <td className="py-3.5 px-4 font-mono-num font-bold" dir="ltr">
                          {tr.status === 'open' ? (
                            <span className="text-sky-400">مفتوحة</span>
                          ) : tr.status === 'won' ? (
                            <span className="text-emerald-400">
                              +{formatMoney(tr.profit, tr.currency)}
                            </span>
                          ) : tr.status === 'tie' ? (
                            <span className="text-slate-400">تعادل</span>
                          ) : (
                            <span className="text-rose-400">
                              -{formatMoney(tr.amount, tr.currency)}
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-[11px] text-slate-400 font-mono-num">
                          {new Date(tr.openedAt).toLocaleString('ar-EG')}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </main>
      </div>

      {/* Reject Reason Modal */}
      {rejectModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmReject}
            className="w-full max-w-md rounded-2xl bg-[#1A2436] border border-white/10 p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-white">
                {rejectModal.type === 'deposit' ? 'رفض طلب الإيداع' : 'رفض طلب السحب'}{' '}
                <span className="font-mono-num text-slate-400">#{rejectModal.orderNumber}</span>
              </h3>
              <button
                type="button"
                onClick={() => {
                  setRejectModal(null);
                  setRejectReason('');
                }}
                className="h-8 w-8 rounded-lg hover:bg-white/10 flex items-center justify-center text-slate-400 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">
                سبب الرفض (يظهر للمستخدم في سجل المدفوعات)
              </label>
              <input
                type="text"
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="مثال: لم يصل التحويل للمحفظة أو البيانات غير مطابقة"
                className="w-full h-11 rounded-xl bg-[#131B28] border border-white/10 px-3.5 text-xs text-white focus:outline-none focus:border-rose-500"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setRejectModal(null);
                  setRejectReason('');
                }}
                className="h-10 px-4 rounded-xl bg-[#223045] text-xs font-bold text-slate-200 cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={busyActionId === rejectModal.txId}
                className="h-10 px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-bold text-white cursor-pointer"
              >
                تأكيد الرفض
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Adjust User Balance / Affiliate Profit Modal */}
      {adjustUser && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleAdjustUserSubmit}
            className="w-full max-w-md rounded-2xl bg-[#1A2436] border border-white/10 p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-extrabold text-white">تعديل حساب {adjustUser.name}</h3>
                <p className="text-[11px] text-slate-400 font-mono-num">{adjustUser.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setAdjustUser(null)}
                className="h-8 w-8 rounded-lg hover:bg-white/10 flex items-center justify-center text-slate-400 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">
                تعديل الرصيد الحقيقي بـ {adjustUser.accountCurrency} (موجب للإضافة أو سالب للخصم)
              </label>
              <input
                type="number"
                step="0.01"
                value={deltaReal}
                onChange={(e) => setDeltaReal(e.target.value)}
                placeholder="مثال: 500 أو -100"
                className="w-full h-10 rounded-xl bg-[#131B28] border border-white/10 px-3.5 text-xs text-white font-mono-num focus:outline-none focus:border-[#2979FF]"
                dir="ltr"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">
                تعديل أرباح الأفلييت بالدولار USD
              </label>
              <input
                type="number"
                step="0.5"
                value={deltaAffiliateUsd}
                onChange={(e) => setDeltaAffiliateUsd(e.target.value)}
                placeholder="مثال: 25"
                className="w-full h-10 rounded-xl bg-[#131B28] border border-white/10 px-3.5 text-xs text-white font-mono-num focus:outline-none focus:border-[#2979FF]"
                dir="ltr"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">تصنيف الحساب (League)</label>
              <select
                value={nextLeague}
                onChange={(e) => setNextLeague(e.target.value as UserProfile['leagueLevel'])}
                className="w-full h-10 rounded-xl bg-[#131B28] border border-white/10 px-3 text-xs text-white font-mono-num focus:outline-none focus:border-[#2979FF]"
              >
                <option value="NEWBIE">NEWBIE</option>
                <option value="BRONZE">BRONZE</option>
                <option value="SILVER">SILVER</option>
                <option value="GOLD">GOLD</option>
                <option value="PLATINUM">PLATINUM</option>
              </select>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setAdjustUser(null)}
                className="h-10 px-4 rounded-xl bg-[#223045] text-xs font-bold text-slate-200 cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={busyActionId === adjustUser.id}
                className="h-10 px-4 rounded-xl bg-[#2979FF] hover:bg-[#1E6BFF] text-xs font-bold text-white cursor-pointer"
              >
                حفظ التعديلات
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
