import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  Copy,
  CreditCard,
  Headphones,
  RefreshCw,
  Search,
  Tag,
  Wallet,
  X,
} from 'lucide-react';
import {
  DEPOSIT_PRESETS_BY_CURRENCY,
  PAYMENT_METHODS,
} from '../data/assets';
import { apiRequest } from '../lib/api';
import { convertCurrency, CURRENCY_META, formatMoney } from '../lib/currency';
import { PaymentTrustFooter } from './BrandLogo';
import type { AccountCurrency, AccountMode, PaymentMethod, Transaction, UserProfile } from '../types';

interface FinanceModalProps {
  open: boolean;
  initialTab: 'deposit' | 'history' | 'withdraw';
  user: UserProfile | null;
  accountMode: AccountMode;
  accountCurrency: AccountCurrency;
  transactions: Transaction[];
  onClose: () => void;
  onRequireAuth: () => void;
  onSwitchToReal: () => void;
  onSuccessUpdate: (payload: { user: UserProfile; transactions: Transaction[] }) => void;
}

type DepositStep = 'methods' | 'amount' | 'confirm' | 'payport' | 'success';

const COUNTRIES = ['مصر', 'السعودية', 'الإمارات', 'الكويت', 'الأردن', 'المغرب', 'قطر', 'دولي'];

export const FinanceModal: React.FC<FinanceModalProps> = ({
  open,
  initialTab,
  user,
  accountMode,
  accountCurrency,
  transactions,
  onClose,
  onRequireAuth,
  onSwitchToReal,
  onSuccessUpdate,
}) => {
  const [tab, setTab] = useState<'deposit' | 'history' | 'withdraw'>(initialTab);
  const [depositStep, setDepositStep] = useState<DepositStep>('methods');
  const [showFirstBonusPopup, setShowFirstBonusPopup] = useState(false);

  // Deposit state
  const [country, setCountry] = useState(user?.settings.country || 'مصر');
  const [showCountryPicker, setShowCountryPicker] = useState(false);
  const [methodSearch, setMethodSearch] = useState('');
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod>(PAYMENT_METHODS[0]);
  const [currency, setCurrency] = useState<AccountCurrency>(accountCurrency);
  const [localAmount, setLocalAmount] = useState<number>(
    DEPOSIT_PRESETS_BY_CURRENCY[accountCurrency][6].amount
  );
  const [bonusEnabled, setBonusEnabled] = useState(true);
  const [showPromoInput, setShowPromoInput] = useState(true);
  const [promoCode, setPromoCode] = useState('');
  const [promoValidating, setPromoValidating] = useState(false);
  const [promoValidation, setPromoValidation] = useState<{
    valid: boolean;
    code?: string;
    bonusUsd?: number;
    ownerName?: string;
    message?: string;
  } | null>(null);
  const [showTierInfo, setShowTierInfo] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(true);

  // PayPort / Checkout state
  const [payPortPhone, setPayPortPhone] = useState('');
  const [cashWalletPhone, setCashWalletPhone] = useState('01098688815');
  const [cardHolder, setCardHolder] = useState('');
  const [cardLast4, setCardLast4] = useState('');
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [orderNumber] = useState(() => `10506${Math.floor(10000 + Math.random() * 89999)}`);
  const [payPortSeconds, setPayPortSeconds] = useState(24 * 60 + 58);
  const [bonusSeconds, setBonusSeconds] = useState(59 * 60 + 41);

  // Withdrawal state
  const [withdrawMethodId, setWithdrawMethodId] = useState<string>('mastercard');
  const [showWithdrawMethodMenu, setShowWithdrawMethodMenu] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [withdrawDest, setWithdrawDest] = useState('');
  const [withdrawFirstName, setWithdrawFirstName] = useState('');
  const [withdrawLastName, setWithdrawLastName] = useState('');
  const [withdrawEmail, setWithdrawEmail] = useState(user?.email || '');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastTx, setLastTx] = useState<Transaction | null>(null);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setDepositStep('methods');
      setCurrency(accountCurrency);
      setLocalAmount(DEPOSIT_PRESETS_BY_CURRENCY[accountCurrency][6].amount);
      setPromoValidation(null);
      setError(null);
      if (initialTab === 'deposit' && !user?.hasDeposited) {
        setShowFirstBonusPopup(true);
      } else {
        setShowFirstBonusPopup(false);
      }
      if (user?.email) {
        setWithdrawEmail(user.email);
      }
      apiRequest<{ cashWalletPhone: string }>('/api/config/cash-wallet')
        .then((res) => {
          if (res.cashWalletPhone) setCashWalletPhone(res.cashWalletPhone);
        })
        .catch(() => {});
    }
  }, [open, initialTab, user?.hasDeposited, user?.email, accountCurrency]);

  useEffect(() => {
    if (!open) return;
    const t = setInterval(() => {
      setBonusSeconds((s) => (s > 0 ? s - 1 : 0));
      setPayPortSeconds((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(t);
  }, [open]);

  const filteredMethods = useMemo(() => {
    const q = methodSearch.trim().toLowerCase();
    if (!q) return PAYMENT_METHODS;
    return PAYMENT_METHODS.filter(
      (m) =>
        m.nameAr.toLowerCase().includes(q) ||
        m.badgeText.toLowerCase().includes(q) ||
        (m.subtitleAr && m.subtitleAr.toLowerCase().includes(q))
    );
  }, [methodSearch]);

  const presets = DEPOSIT_PRESETS_BY_CURRENCY[currency];
  const minBonusLocal = convertCurrency(22.5, 'USD', currency);
  const qualifiesForBonus = bonusEnabled && localAmount >= minBonusLocal;
  const computedBonusLocal = qualifiesForBonus
    ? Math.min(convertCurrency(1134, 'USD', currency), localAmount)
    : 0;
  const promoBonusUsd = promoValidation?.valid ? promoValidation.bonusUsd || 0 : 0;
  const promoBonusLocal = promoBonusUsd > 0 ? convertCurrency(promoBonusUsd, 'USD', currency) : 0;

  const selectedWithdrawMethod =
    PAYMENT_METHODS.find((m) => m.id === withdrawMethodId) || PAYMENT_METHODS[2];

  const accountMeta = CURRENCY_META[accountCurrency];
  const isDemoMode = accountMode === 'demo';
  const canWithdraw = Boolean(user && !isDemoMode && user.hasDeposited && user.realBalance >= accountMeta.minWithdraw);

  if (!open) return null;

  const formatMmSs = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const handleCopy = (key: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedField(key);
    setTimeout(() => setCopiedField(null), 1500);
  };

  const handleValidatePromo = async () => {
    const clean = promoCode.trim().toUpperCase();
    if (!clean) {
      setPromoValidation({ valid: false, message: 'أدخل رمز الترويج أولاً' });
      return;
    }
    setPromoValidating(true);
    setError(null);
    try {
      const res = await apiRequest<{
        valid: boolean;
        code?: string;
        bonusUsd?: number;
        ownerName?: string;
        message?: string;
      }>(`/api/deposits/validate-promo?code=${encodeURIComponent(clean)}`);
      setPromoValidation(res);
      if (res.valid && res.code) {
        setPromoCode(res.code);
      }
    } catch (err) {
      setPromoValidation({
        valid: false,
        message: err instanceof Error ? err.message : 'تعذر التحقق من رمز الترويج',
      });
    } finally {
      setPromoValidating(false);
    }
  };

  const handleConfirmDepositSubmit = async () => {
    if (!user) {
      onRequireAuth();
      return;
    }
    setError(null);
    if (selectedMethod.supportsPayPort && payPortPhone.trim().length < 8) {
      setError('حقل رقم الهاتف الذي أرسلت منه المال إلزامي!');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiRequest<{
        transaction: Transaction;
        user: UserProfile;
        transactions: Transaction[];
      }>('/api/deposits', {
        method: 'POST',
        body: {
          methodId: selectedMethod.id,
          currency,
          localAmount,
          applyBonus: qualifiesForBonus,
          promoCode,
          walletPhone: payPortPhone || cardLast4 || selectedMethod.badgeText,
        },
      });
      setLastTx(res.transaction);
      onSuccessUpdate({ user: res.user, transactions: res.transactions });
      setDepositStep('success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر إتمام الإيداع');
    } finally {
      setSubmitting(false);
    }
  };

  const handleWithdrawSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    if (isDemoMode) {
      setError('لا يمكن سحب الأرباح من الحساب التجريبي. قم بالتبديل إلى الحساب الحقيقي أولاً.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiRequest<{
        transaction: Transaction;
        user: UserProfile;
        transactions: Transaction[];
      }>('/api/withdrawals', {
        method: 'POST',
        body: {
          methodId: withdrawMethodId,
          amount: Number(withdrawAmount),
          destination: withdrawDest,
          firstName: withdrawFirstName,
          lastName: withdrawLastName,
          email: withdrawEmail,
        },
      });
      setLastTx(res.transaction);
      onSuccessUpdate({ user: res.user, transactions: res.transactions });
      setWithdrawAmount('');
      setWithdrawDest('');
      setTab('history');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تقديم طلب السحب');
    } finally {
      setSubmitting(false);
    }
  };

  // ---------- PayPort Dedicated Checkout UI ----------
  if (tab === 'deposit' && depositStep === 'payport' && selectedMethod.supportsPayPort) {
    const formattedLocal = `${currency} ${localAmount.toFixed(2)}`;
    const recipientPhone = cashWalletPhone || '01098688815';

    return (
      <div className="fixed inset-0 z-50 bg-[#192332] flex flex-col overflow-y-auto">
        <div className="flex items-center justify-between px-4 py-3 bg-[#192332] text-white border-b border-white/10">
          <button
            type="button"
            onClick={() => setDepositStep('confirm')}
            className="h-9 w-9 rounded-xl hover:bg-white/10 flex items-center justify-center cursor-pointer"
            aria-label="رجوع"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
          <span className="text-sm font-bold">إيداع</span>
          <button
            type="button"
            onClick={onClose}
            className="h-9 w-9 rounded-xl hover:bg-white/10 flex items-center justify-center cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 bg-[#F4F5F9] text-slate-900 px-4 py-5 flex justify-center overflow-y-auto">
          <div className="w-full max-w-md space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#6D28D9] to-[#4F46E5] flex items-center justify-center text-white font-black text-xs">
                  P
                </div>
                <span className="text-lg font-extrabold tracking-tight text-slate-900" dir="ltr">
                  Pay<span className="text-[#5B21B6]">Port</span>
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 bg-white px-2.5 py-1 rounded-full border border-slate-200">
                <span>🇪🇬</span>
                <span>العربية</span>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500 font-semibold">الإيداعات</span>
              <span className="font-mono-num text-slate-600">#{orderNumber}</span>
            </div>

            <div className="flex items-center gap-3">
              <span className="text-2xl font-extrabold text-[#4F46E5] font-mono-num" dir="ltr">
                {formatMmSs(payPortSeconds)}
              </span>
              <p className="text-xs text-slate-600 leading-relaxed">
                قم بتسجيل الدخول إلى محفظتك المحمولة وقم بتحويل المبلغ المحدد.
              </p>
            </div>

            <div className="bg-white rounded-2xl p-4 shadow-xs border border-slate-200/80 space-y-3">
              {[
                'انسخ رقم الهاتف والمبلغ من الصفحة أدناه',
                'افتح المحفظة الإلكترونية واطلب التحويل إلى رقم الهاتف',
                'أدخل رقم الهاتف الذي أرسلت منه المال',
              ].map((stepText, idx) => (
                <div key={idx} className="flex items-center gap-3">
                  <span className="w-6 h-6 rounded-full bg-[#EDE9FE] text-[#5B21B6] text-xs font-extrabold flex items-center justify-center shrink-0 font-mono-num">
                    {idx + 1}
                  </span>
                  <span className="text-xs font-semibold text-slate-800">{stepText}</span>
                </div>
              ))}
            </div>

            <div className="bg-white rounded-2xl p-4 shadow-xs border border-slate-200/80 space-y-3.5">
              <div className="text-center">
                <div className="text-xs text-slate-500 mb-1">تأكد من أنك تحول إلى:</div>
                <div className="inline-flex items-center gap-2 font-bold text-sm text-slate-900">
                  <span>🇪🇬</span>
                  <span>
                    {selectedMethod.id === 'instapay' ? 'InstaPay Egypt' : 'Mobile Wallets'}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between bg-slate-50 rounded-xl px-3.5 py-2.5 border border-slate-200/70">
                <button
                  type="button"
                  onClick={() => handleCopy('amt', String(localAmount))}
                  className="text-slate-500 hover:text-[#4F46E5] cursor-pointer flex items-center gap-1 text-xs"
                >
                  {copiedField === 'amt' ? (
                    <Check className="w-4 h-4 text-emerald-600" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                </button>
                <span className="text-base font-extrabold text-slate-900 font-mono-num" dir="ltr">
                  {formattedLocal}
                </span>
              </div>

              <div>
                <div className="text-[11px] text-slate-500 mb-1">رقم هاتف</div>
                <div className="flex items-center justify-between bg-slate-50 rounded-xl px-3.5 py-2.5 border border-slate-200/70">
                  <button
                    type="button"
                    onClick={() => handleCopy('phone', recipientPhone)}
                    className="text-slate-500 hover:text-[#4F46E5] cursor-pointer"
                  >
                    {copiedField === 'phone' ? (
                      <Check className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                  <span className="text-base font-extrabold text-slate-900 font-mono-num" dir="ltr">
                    {recipientPhone}
                  </span>
                </div>
              </div>

              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-[11px] text-amber-900 space-y-1.5">
                <div className="font-semibold">
                  يحظر الدفع نقداً من آلة الدفع. في حالة تعبئة الرصيد من آلة الدفع، لا يتم ضمان إيداع الأموال.
                </div>
                <div className="text-slate-600">لا تترك تعليق عند التحويل</div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  رقم هاتفك (الذي قمت بالتحويل منه)
                </label>
                <input
                  type="tel"
                  value={payPortPhone}
                  onChange={(e) => setPayPortPhone(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="w-full h-11 rounded-full bg-slate-100 border border-slate-300 px-4 text-center text-sm font-mono-num text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#5B21B6]"
                  dir="ltr"
                />
                {!payPortPhone.trim() && (
                  <p className="text-[11px] text-rose-600 text-center mt-1 font-semibold">
                    حقل إلزامي!
                  </p>
                )}
              </div>

              {error && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700 text-center font-semibold">
                  {error}
                </div>
              )}

              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleConfirmDepositSubmit}
                  className="w-full h-12 rounded-full bg-gradient-to-r from-[#5B21B6] to-[#4338CA] hover:opacity-95 disabled:opacity-60 text-white font-bold text-sm shadow-lg shadow-indigo-500/25 cursor-pointer"
                >
                  {submitting ? 'جاري التحقق من التحويل...' : 'تم التسديد'}
                </button>
                <button
                  type="button"
                  onClick={() => setDepositStep('amount')}
                  className="w-full h-11 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm cursor-pointer"
                >
                  يلغي
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-[#192332] flex flex-col text-white">
      {/* Top Bar */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.06]">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              if (tab === 'deposit' && depositStep !== 'methods') {
                setDepositStep(
                  depositStep === 'confirm'
                    ? 'amount'
                    : depositStep === 'payport'
                    ? 'confirm'
                    : 'methods'
                );
              } else {
                onClose();
              }
            }}
            className="h-9 w-9 rounded-xl hover:bg-white/10 flex items-center justify-center text-slate-300 cursor-pointer"
            aria-label="رجوع"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => setError(null)}
            className="h-9 w-9 rounded-xl hover:bg-white/10 flex items-center justify-center text-slate-300 cursor-pointer"
            aria-label="تحديث"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>

        <h2 className="text-base font-bold">
          {tab === 'deposit' ? 'إيداع' : tab === 'history' ? 'سجل المدفوعات' : 'السحب'}
        </h2>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setShowTierInfo((s) => !s)}
            className="h-9 w-9 rounded-xl hover:bg-white/10 flex items-center justify-center text-slate-300 cursor-pointer"
            aria-label="الدعم"
          >
            <Headphones className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="h-9 w-9 rounded-xl hover:bg-white/10 flex items-center justify-center text-slate-300 cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* 3 Sub-tabs */}
      <div className="grid grid-cols-3 gap-2 px-4 py-2.5 bg-[#141C28] border-b border-white/[0.06]">
        {(
          [
            { id: 'deposit', label: 'إيداع' },
            { id: 'history', label: 'سجل المدفوعات' },
            { id: 'withdraw', label: 'السحب' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              setTab(item.id);
              setError(null);
            }}
            className={`py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              tab === item.id
                ? 'bg-[#26354B] text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto px-4 py-4">
        <div className="max-w-lg mx-auto space-y-4">
          {/* ========= DEPOSIT TAB ========= */}
          {tab === 'deposit' && depositStep === 'methods' && (
            <>
              <div className="text-center text-xs text-slate-300 leading-relaxed">
                بلدك هو <strong className="text-white">{country}</strong> اختر بلداً آخر لاستخدام طرق دفع أخرى.{' '}
                <button
                  type="button"
                  onClick={() => setShowCountryPicker((s) => !s)}
                  className="text-[#38BDF8] font-bold hover:underline cursor-pointer"
                >
                  تغيير
                </button>
              </div>

              {showCountryPicker && (
                <div className="grid grid-cols-4 gap-1.5 bg-[#223045] p-2.5 rounded-2xl border border-white/10">
                  {COUNTRIES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => {
                        setCountry(c);
                        setShowCountryPicker(false);
                        if (c === 'مصر') setCurrency('EGP');
                        else if (c === 'السعودية') setCurrency('SAR');
                        else if (c === 'الإمارات') setCurrency('AED');
                        else if (c === 'الكويت') setCurrency('KWD');
                        else setCurrency('USD');
                      }}
                      className={`py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                        country === c ? 'bg-[#2979FF] text-white' : 'bg-[#192332] text-slate-300'
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              )}

              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={methodSearch}
                  onChange={(e) => setMethodSearch(e.target.value)}
                  placeholder="بحث"
                  className="w-full h-11 rounded-xl bg-[#223045] border border-white/[0.06] pr-10 pl-4 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-[#2979FF]"
                />
              </div>

              <div className="space-y-2">
                {filteredMethods.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setSelectedMethod(m);
                      setDepositStep('amount');
                      setError(null);
                    }}
                    className="w-full rounded-xl bg-[#223045] hover:bg-[#2A3B55] border border-white/[0.05] px-4 py-3.5 flex items-center justify-between transition-colors cursor-pointer"
                  >
                    <div className="text-right">
                      <div className="text-sm font-bold text-white">{m.nameAr}</div>
                      {m.subtitleAr && (
                        <div className="text-[11px] text-slate-400 mt-0.5">{m.subtitleAr}</div>
                      )}
                    </div>

                    <div
                      className="h-9 min-w-[72px] px-2.5 rounded-lg bg-white text-slate-900 flex items-center justify-center font-extrabold text-[11px] shadow-xs"
                      style={{ color: m.badgeColor }}
                      dir="ltr"
                    >
                      {m.badgeText}
                    </div>
                  </button>
                ))}
              </div>
            </>
          )}

          {tab === 'deposit' && depositStep === 'amount' && (
            <>
              <div className="flex items-center justify-between text-xs text-slate-300 bg-[#223045] rounded-xl px-3.5 py-2.5 border border-white/[0.06]">
                <span>طريقة الدفع المختارة:</span>
                <span className="font-bold text-white">{selectedMethod.nameAr}</span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {presets.map((p) => {
                  const selected = localAmount === p.amount;
                  return (
                    <button
                      key={p.amount}
                      type="button"
                      onClick={() => setLocalAmount(p.amount)}
                      className={`relative rounded-xl p-3 text-center border transition-all cursor-pointer ${
                        selected
                          ? 'bg-[#1D3537] border-[#10B981] text-white'
                          : 'bg-[#223045] border-white/[0.06] text-slate-200 hover:bg-[#2A3B55]'
                      }`}
                    >
                      {selected && (
                        <span className="absolute top-2 left-2 w-4 h-4 rounded-full bg-[#10B981] text-white flex items-center justify-center">
                          <Check className="w-3 h-3" />
                        </span>
                      )}
                      <div className="text-sm font-extrabold font-mono-num" dir="ltr">
                        {currency} {p.amount.toLocaleString()}
                      </div>
                      {p.bonusLabel && (
                        <div className="text-[11px] text-emerald-400 font-semibold mt-0.5">
                          {p.bonusLabel}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <select
                  value={currency}
                  onChange={(e) => {
                    const nextCur = e.target.value as AccountCurrency;
                    setCurrency(nextCur);
                    const defaultAmt = DEPOSIT_PRESETS_BY_CURRENCY[nextCur][6].amount;
                    setLocalAmount(defaultAmt);
                  }}
                  className="h-12 rounded-xl bg-[#223045] border border-white/[0.08] px-3 text-sm font-bold text-white focus:outline-none focus:border-[#2979FF] font-mono-num"
                >
                  <option value="EGP">EGP</option>
                  <option value="USD">USD</option>
                  <option value="SAR">SAR</option>
                  <option value="AED">AED</option>
                  <option value="KWD">KWD</option>
                </select>

                <input
                  type="number"
                  min={1}
                  value={localAmount || ''}
                  onChange={(e) => setLocalAmount(Number(e.target.value))}
                  className="col-span-2 h-12 rounded-xl bg-[#223045] border border-white/[0.08] px-4 text-sm font-bold text-white font-mono-num focus:outline-none focus:border-[#2979FF]"
                  dir="ltr"
                />
              </div>

              <div className="text-center text-xs text-slate-400">
                تعكس الألوان نوع الحساب.{' '}
                <button
                  type="button"
                  onClick={() => setShowTierInfo((s) => !s)}
                  className="text-[#38BDF8] font-semibold hover:underline cursor-pointer"
                >
                  شاهد المزيد
                </button>
              </div>

              {showTierInfo && (
                <div className="rounded-xl bg-[#223045] border border-white/10 p-3 text-xs text-slate-300 space-y-1">
                  <div>• Basic / Micro: إيداع من $10 · عائد قياسي</div>
                  <div>• Silver / Gold: إيداع من $500 · أولوية سحب ومكافأة 100%</div>
                  <div>• Platinum / Exclusive: إيداع من $2,000 · مدير حساب ومكافآت أعلى</div>
                </div>
              )}

              <div className="rounded-2xl bg-[#223045] border border-white/[0.08] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-bold text-white">
                    <Tag className="w-3.5 h-3.5 text-[#38BDF8]" />
                    <span>رمز الترويج</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowPromoInput((s) => !s)}
                    className="text-xs font-semibold text-[#38BDF8] hover:underline cursor-pointer"
                  >
                    {showPromoInput ? 'إخفاء' : 'هل لديك رمز ترويجي؟'}
                  </button>
                </div>

                {showPromoInput && (
                  <div className="space-y-2">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={promoCode}
                        onChange={(e) => {
                          setPromoCode(e.target.value.toUpperCase());
                          if (promoValidation) setPromoValidation(null);
                        }}
                        placeholder="أدخل رمز الترويج للحصول على مكافأة +$5"
                        className="flex-1 h-10 rounded-xl bg-[#192332] border border-white/10 px-3 text-xs text-white font-mono-num focus:outline-none focus:border-[#2979FF]"
                        dir="ltr"
                      />
                      <button
                        type="button"
                        disabled={promoValidating || !promoCode.trim()}
                        onClick={handleValidatePromo}
                        className="h-10 px-4 rounded-xl bg-[#2979FF] hover:bg-[#1E6BFF] disabled:opacity-50 text-xs font-bold text-white cursor-pointer shrink-0"
                      >
                        {promoValidating ? 'جاري التحقق...' : 'تفعيل'}
                      </button>
                    </div>

                    {promoValidation?.valid && (
                      <div className="rounded-xl bg-emerald-500/15 border border-emerald-500/35 px-3 py-2 flex items-center justify-between text-xs">
                        <span className="text-emerald-300 font-bold">
                          تم تفعيل رمز الترويج ({promoValidation.code})
                        </span>
                        <span className="text-emerald-400 font-extrabold font-mono-num" dir="ltr">
                          +${promoValidation.bonusUsd} ({formatMoney(promoBonusLocal, currency)})
                        </span>
                      </div>
                    )}

                    {promoValidation && !promoValidation.valid && (
                      <div className="rounded-xl bg-rose-500/15 border border-rose-500/35 px-3 py-2 text-[11px] text-rose-300 font-semibold">
                        {promoValidation.message || 'رمز الترويج غير صالح أو غير مفعّل'}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="rounded-2xl bg-[#223045] border border-white/[0.08] p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-white">مكافأة الإيداع</span>
                    <span className="text-xs font-mono-num text-amber-400">
                      {formatMmSs(bonusSeconds)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setBonusEnabled((b) => !b)}
                    className="text-xs font-bold text-[#38BDF8] hover:underline cursor-pointer"
                  >
                    {bonusEnabled ? 'إلغاء التنشيط' : 'تفعيل'}
                  </button>
                </div>

                {bonusEnabled && (
                  <div className="flex items-center justify-between bg-[#192332] rounded-xl px-3 py-2">
                    <span className="text-xs font-bold text-emerald-400">100% مكافأة</span>
                    <span className="text-xs font-extrabold text-[#38BDF8] font-mono-num" dir="ltr">
                      +{currency} {computedBonusLocal.toLocaleString()}
                    </span>
                  </div>
                )}

                {!qualifiesForBonus && bonusEnabled && (
                  <p className="text-[11px] text-amber-300">
                    قم بإيداع ما لا يقل عن {minBonusLocal.toLocaleString()} {currency} لتطبيق هذه المكافأة.
                  </p>
                )}
              </div>

              <label className="flex items-start gap-2.5 text-[11px] text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={termsAccepted}
                  onChange={(e) => setTermsAccepted(e.target.checked)}
                  className="mt-0.5 accent-[#2979FF] w-4 h-4 rounded"
                />
                <span>
                  أوافق على الشروط والأحكام وسياسة استرداد الأموال وسياسة معلومات الدفع
                </span>
              </label>

              {error && (
                <div className="rounded-xl bg-rose-500/15 border border-rose-500/30 p-2.5 text-xs text-rose-300 text-center">
                  {error}
                </div>
              )}

              <button
                type="button"
                disabled={!termsAccepted || localAmount <= 0}
                onClick={() => {
                  if (!user) {
                    onRequireAuth();
                    return;
                  }
                  setDepositStep('confirm');
                }}
                className="w-full h-12 rounded-xl bg-[#16A34A] hover:bg-[#15803D] disabled:opacity-50 text-white font-extrabold text-sm transition-colors cursor-pointer"
              >
                ادفع {currency} {localAmount.toLocaleString()}
              </button>

              <PaymentTrustFooter dark />
            </>
          )}

          {tab === 'deposit' && depositStep === 'confirm' && (
            <div className="space-y-5 pt-4">
              <div className="rounded-2xl bg-[#223045] border border-white/[0.08] p-5 text-center space-y-4">
                <div className="text-sm font-bold text-slate-300">تأكيد الدفع</div>
                <div>
                  <div className="text-xs text-slate-400">الرصيد</div>
                  <div className="text-3xl font-extrabold text-white mt-1 font-mono-num" dir="ltr">
                    {currency} {localAmount.toLocaleString()}
                  </div>
                  <div className="text-xs text-emerald-400 font-mono-num mt-1" dir="ltr">
                    يُضاف لحسابك عند القبول:{' '}
                    {formatMoney(
                      convertCurrency(
                        localAmount + computedBonusLocal + promoBonusLocal,
                        currency,
                        accountCurrency
                      ),
                      accountCurrency
                    )}
                  </div>
                </div>

                <div className="divide-y divide-white/[0.06] text-xs border-t border-white/[0.06] pt-3">
                  <div className="py-2.5 flex justify-between">
                    <span className="text-slate-400">طريقة الدفع</span>
                    <span className="font-bold text-white">{selectedMethod.nameAr}</span>
                  </div>
                  <div className="py-2.5 flex justify-between">
                    <span className="text-slate-400">عملة الدفع</span>
                    <span className="font-bold text-white font-mono-num">{currency}</span>
                  </div>
                  {promoValidation?.valid && (
                    <div className="py-2.5 flex justify-between">
                      <span className="text-slate-400">مكافأة رمز الترويج ({promoValidation.code})</span>
                      <span className="font-bold text-emerald-400 font-mono-num" dir="ltr">
                        +${promoValidation.bonusUsd} ({formatMoney(promoBonusLocal, currency)})
                      </span>
                    </div>
                  )}
                </div>

                <p className="text-[11px] text-amber-300/90 leading-relaxed">
                  يتم إرسال طلب الإيداع للمراجعة أولاً، ويُضاف الرصيد والمكافأة لحسابك الحقيقي فور موافقة الإدارة.
                </p>

                {!selectedMethod.supportsPayPort && (
                  <div className="space-y-2.5 text-right pt-2">
                    <input
                      type="text"
                      value={cardHolder}
                      onChange={(e) => setCardHolder(e.target.value)}
                      placeholder={
                        selectedMethod.category === 'crypto'
                          ? 'عنوان المحفظة / معرف الدفع'
                          : 'الاسم على البطاقة'
                      }
                      className="w-full h-11 rounded-xl bg-[#192332] border border-white/10 px-3.5 text-xs text-white focus:outline-none focus:border-[#2979FF]"
                    />
                    {selectedMethod.category === 'card' && (
                      <input
                        type="text"
                        maxLength={4}
                        value={cardLast4}
                        onChange={(e) => setCardLast4(e.target.value)}
                        placeholder="آخر 4 أرقام من البطاقة (اختياري)"
                        className="w-full h-11 rounded-xl bg-[#192332] border border-white/10 px-3.5 text-xs text-white font-mono-num focus:outline-none focus:border-[#2979FF]"
                        dir="ltr"
                      />
                    )}
                  </div>
                )}

                {error && (
                  <div className="rounded-xl bg-rose-500/15 border border-rose-500/30 p-2.5 text-xs text-rose-300">
                    {error}
                  </div>
                )}

                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => {
                    if (selectedMethod.supportsPayPort) {
                      setDepositStep('payport');
                    } else {
                      void handleConfirmDepositSubmit();
                    }
                  }}
                  className="w-full h-12 rounded-xl bg-[#2979FF] hover:bg-[#1E6BFF] disabled:opacity-60 text-white font-bold text-sm cursor-pointer"
                >
                  {submitting ? 'جاري التنفيذ...' : 'الدفع الآن'}
                </button>
              </div>
            </div>
          )}

          {tab === 'deposit' && depositStep === 'success' && lastTx && (
            <div className="rounded-2xl bg-[#223045] border border-amber-500/35 p-6 text-center space-y-4 mt-4">
              <div className="w-14 h-14 rounded-full bg-amber-500/15 text-amber-400 flex items-center justify-center mx-auto">
                <Clock className="w-8 h-8" />
              </div>
              <h3 className="text-lg font-extrabold text-white">تم إرسال طلب الإيداع بنجاح!</h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                طلبك رقم{' '}
                <strong className="text-white font-mono-num" dir="ltr">
                  #{lastTx.orderNumber}
                </strong>{' '}
                بقيمة{' '}
                <strong className="text-emerald-400 font-mono-num" dir="ltr">
                  {formatMoney(lastTx.accountAmount, accountCurrency)}
                </strong>{' '}
                {lastTx.bonusAmount > 0 && (
                  <>
                    (+ مكافأة{' '}
                    <strong className="text-[#38BDF8] font-mono-num" dir="ltr">
                      {formatMoney(lastTx.bonusAmount, accountCurrency)}
                    </strong>
                    ){' '}
                  </>
                )}
                قيد المراجعة الآن. سيتم إضافة الرصيد إلى حسابك الحقيقي فور قبول الطلب من لوحة الإدارة.
              </p>
              {lastTx.promoCode && (
                <div className="rounded-xl bg-[#192332] border border-white/10 px-3 py-2 text-xs text-emerald-300 font-semibold">
                  رمز الترويج المطبق: <span className="font-mono-num">{lastTx.promoCode}</span> · مكافأة إضافية{' '}
                  <span className="font-mono-num" dir="ltr">+${lastTx.promoBonusUsd || 5}</span> عند القبول
                </div>
              )}
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setTab('history')}
                  className="h-11 rounded-xl bg-[#26354B] hover:bg-[#314460] text-slate-200 font-bold text-xs cursor-pointer"
                >
                  متابعة حالة الطلب
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="h-11 rounded-xl bg-[#2979FF] hover:bg-[#1E6BFF] text-white font-bold text-xs cursor-pointer"
                >
                  العودة للمنصة
                </button>
              </div>
            </div>
          )}

          {/* ========= PAYMENT HISTORY TAB ========= */}
          {tab === 'history' && (
            <div className="space-y-2.5">
              {transactions.length === 0 ? (
                <div className="py-16 text-center space-y-3">
                  <div className="w-12 h-12 rounded-full bg-[#223045] flex items-center justify-center mx-auto text-slate-400">
                    <Wallet className="w-6 h-6" />
                  </div>
                  <div className="text-sm font-bold text-slate-300">لا توجد معاملات مالية حتى الآن</div>
                  <button
                    type="button"
                    onClick={() => {
                      setTab('deposit');
                      setDepositStep('methods');
                    }}
                    className="px-5 py-2.5 rounded-xl bg-[#2979FF] text-white text-xs font-bold cursor-pointer"
                  >
                    إيداع الآن
                  </button>
                </div>
              ) : (
                transactions.map((tx) => {
                  const statusLabel =
                    tx.status === 'completed'
                      ? 'مقبول ومكتمل'
                      : tx.status === 'pending'
                      ? 'بانتظار موافقة الإدارة'
                      : tx.status === 'rejected'
                      ? 'مرفوض'
                      : 'قيد المعالجة';
                  const statusColor =
                    tx.status === 'completed'
                      ? 'text-emerald-400'
                      : tx.status === 'rejected'
                      ? 'text-rose-400'
                      : 'text-amber-300';

                  return (
                    <div
                      key={tx.id}
                      className="rounded-xl bg-[#223045] border border-white/[0.06] p-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-bold text-white">
                            {tx.type === 'deposit' ? 'إيداع' : 'سحب'} · {tx.methodName}
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono-num">
                            #{tx.orderNumber}
                          </span>
                        </div>
                        {tx.promoCode && (
                          <div className="text-[11px] text-[#38BDF8] mt-0.5 font-mono-num">
                            رمز الترويج: {tx.promoCode} (+${tx.promoBonusUsd || 5})
                          </div>
                        )}
                        {tx.status === 'rejected' && tx.rejectReason && (
                          <div className="text-[11px] text-rose-300 mt-0.5">
                            السبب: {tx.rejectReason}
                          </div>
                        )}
                        <div className="text-[11px] text-slate-400 mt-1 font-mono-num">
                          {new Date(tx.createdAt).toLocaleString('ar-EG')}
                        </div>
                      </div>
                      <div className="text-left shrink-0">
                        <div
                          className={`text-sm font-extrabold font-mono-num ${
                            tx.type === 'deposit' ? 'text-emerald-400' : 'text-amber-400'
                          }`}
                          dir="ltr"
                        >
                          {tx.type === 'deposit' ? '+' : '-'}
                          {formatMoney(tx.accountAmount, accountCurrency)}
                        </div>
                        {tx.bonusAmount > 0 && tx.type === 'deposit' && (
                          <div className="text-[10px] text-[#38BDF8] font-mono-num" dir="ltr">
                            +{formatMoney(tx.bonusAmount, accountCurrency)} مكافأة
                          </div>
                        )}
                        <div className={`text-[10px] font-bold mt-0.5 ${statusColor}`}>
                          {statusLabel}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* ========= WITHDRAWAL TAB ========= */}
          {tab === 'withdraw' && (
            <form onSubmit={handleWithdrawSubmit} className="space-y-3.5">
              {/* Strict Demo Account Block Notice */}
              {isDemoMode && (
                <div className="rounded-2xl bg-rose-500/15 border border-rose-500/40 p-4 text-center space-y-2.5">
                  <div className="flex items-center justify-center gap-2 text-xs font-extrabold text-rose-300">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>لا يمكن سحب الأرباح من الحساب التجريبي</span>
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    الرصيد التجريبي للتدريب والتجربة فقط ولا يمكن سحبه. للتداول وسحب الأرباح الفعلية، قم بالتبديل إلى الحساب الحقيقي.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      if (!user) {
                        onRequireAuth();
                      } else {
                        onSwitchToReal();
                      }
                    }}
                    className="px-4 py-2 rounded-xl bg-[#2979FF] hover:bg-[#1E6BFF] text-white text-xs font-bold cursor-pointer"
                  >
                    التبديل إلى الحساب الحقيقي
                  </button>
                </div>
              )}

              {!isDemoMode && !user?.hasDeposited && (
                <div className="rounded-xl bg-[#423222] border border-[#F59E0B]/40 px-4 py-3 text-center text-xs font-bold text-[#FBBF24] flex items-center justify-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>يرجى الإيداع لأول مرة قبل طلب السحب</span>
                </div>
              )}

              {!isDemoMode && user && (
                <div className="rounded-xl bg-[#223045] border border-white/[0.06] px-4 py-2.5 flex items-center justify-between text-xs">
                  <span className="text-slate-400">الرصيد المتاح للسحب:</span>
                  <span className="font-extrabold text-emerald-400 font-mono-num" dir="ltr">
                    {formatMoney(user.realBalance, accountCurrency)}
                  </span>
                </div>
              )}

              {/* Method Selector Dropdown */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowWithdrawMethodMenu((s) => !s)}
                  className="w-full h-12 rounded-xl bg-[#223045] border border-white/[0.08] px-3.5 flex items-center justify-between cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="px-2 py-0.5 rounded bg-white text-[10px] font-extrabold"
                      style={{ color: selectedWithdrawMethod.badgeColor }}
                    >
                      {selectedWithdrawMethod.badgeText}
                    </span>
                    <span className="text-xs font-bold text-white">
                      {selectedWithdrawMethod.nameAr}
                    </span>
                  </div>
                  <ChevronDown className="w-4 h-4 text-slate-400" />
                </button>

                {showWithdrawMethodMenu && (
                  <div className="absolute top-full left-0 right-0 mt-1.5 max-h-64 overflow-y-auto rounded-2xl bg-[#1E2B3E] border border-white/10 shadow-2xl z-30 divide-y divide-white/[0.04]">
                    {PAYMENT_METHODS.filter((m) => m.supportsWithdrawal).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setWithdrawMethodId(m.id);
                          setShowWithdrawMethodMenu(false);
                        }}
                        className="w-full px-3.5 py-3 flex items-center justify-between hover:bg-white/[0.05] cursor-pointer text-right"
                      >
                        <span className="text-xs font-bold text-white">{m.nameAr}</span>
                        <span
                          className="px-2 py-0.5 rounded bg-white text-[10px] font-extrabold"
                          style={{ color: m.badgeColor }}
                        >
                          {m.badgeText}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Amount */}
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 font-mono-num">
                  {accountCurrency}
                </span>
                <input
                  type="number"
                  min={accountMeta.minWithdraw}
                  step="0.01"
                  required
                  disabled={isDemoMode}
                  value={withdrawAmount}
                  onChange={(e) => setWithdrawAmount(e.target.value)}
                  placeholder={`المبلغ (الحد الأدنى ${formatMoney(accountMeta.minWithdraw, accountCurrency)})`}
                  className="w-full h-12 rounded-xl bg-[#223045] disabled:opacity-50 border border-white/[0.08] pr-4 pl-14 text-sm text-white font-mono-num placeholder:text-slate-400 focus:outline-none focus:border-[#2979FF]"
                />
              </div>

              <input
                type="text"
                required
                disabled={isDemoMode}
                value={withdrawDest}
                onChange={(e) => setWithdrawDest(e.target.value)}
                placeholder={
                  withdrawMethodId === 'mobile-wallets'
                    ? 'رقم هاتف محفظة المستلم المستخدمة للإيداع'
                    : selectedWithdrawMethod.category === 'crypto'
                    ? 'عنوان المحفظة الرقمية'
                    : 'رقم البطاقة / الحساب'
                }
                className="w-full h-12 rounded-xl bg-[#223045] disabled:opacity-50 border border-white/[0.08] px-4 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-[#2979FF]"
              />

              {withdrawMethodId === 'mobile-wallets' && (
                <>
                  <input
                    type="text"
                    required
                    disabled={isDemoMode}
                    value={withdrawFirstName}
                    onChange={(e) => setWithdrawFirstName(e.target.value)}
                    placeholder="الاسم الأول"
                    className="w-full h-12 rounded-xl bg-[#223045] disabled:opacity-50 border border-white/[0.08] px-4 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-[#2979FF]"
                  />
                  <input
                    type="text"
                    required
                    disabled={isDemoMode}
                    value={withdrawLastName}
                    onChange={(e) => setWithdrawLastName(e.target.value)}
                    placeholder="الاسم الأخير"
                    className="w-full h-12 rounded-xl bg-[#223045] disabled:opacity-50 border border-white/[0.08] px-4 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-[#2979FF]"
                  />
                  <input
                    type="email"
                    required
                    disabled={isDemoMode}
                    value={withdrawEmail}
                    onChange={(e) => setWithdrawEmail(e.target.value)}
                    placeholder="البريد الإلكتروني"
                    className="w-full h-12 rounded-xl bg-[#223045] disabled:opacity-50 border border-white/[0.08] px-4 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-[#2979FF]"
                    dir="ltr"
                  />
                </>
              )}

              {error && (
                <div className="rounded-xl bg-rose-500/15 border border-rose-500/30 p-2.5 text-xs text-rose-300 text-center">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || isDemoMode || !canWithdraw}
                className="w-full h-12 rounded-xl bg-[#16A34A] hover:bg-[#15803D] disabled:opacity-40 text-white font-extrabold text-sm cursor-pointer"
              >
                {submitting
                  ? 'جاري إرسال الطلب...'
                  : isDemoMode
                  ? 'السحب متاح للحساب الحقيقي فقط'
                  : 'طلب جديد'}
              </button>

              <div className="text-center pt-2 space-y-2">
                <div className="text-xs text-slate-400">يمكنك السحب بدون تحميل المستندات</div>
                <div className="text-xl font-extrabold text-white font-mono-num" dir="ltr">
                  {formatMoney(accountMeta.noDocsLimit, accountCurrency, 0)}
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  السحب متاح فقط لأرباح وأرصدة الحساب الحقيقي باستخدام وسيلة الدفع الخاصة بك.
                </p>
                <div className="pt-2 text-right space-y-1">
                  <div className="text-xs font-bold text-white flex items-center gap-1.5">
                    <CreditCard className="w-4 h-4 text-blue-400" />
                    <span>كيف يمكنني سحب المال؟</span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    لسحب المبلغ المطلوب من حسابك الحقيقي، قم بالتبديل إلى الحساب الحقيقي وأدخل المبلغ ووسيلة الاستلام واضغط طلب جديد.
                  </p>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>

      {/* First Deposit 100% Bonus Popup */}
      {showFirstBonusPopup && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="relative w-full max-w-sm rounded-3xl bg-[#1E2B3E] border border-white/10 overflow-hidden shadow-2xl">
            <button
              type="button"
              onClick={() => setShowFirstBonusPopup(false)}
              className="absolute top-3.5 right-3.5 h-8 w-8 rounded-full hover:bg-white/10 flex items-center justify-center text-slate-300 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="p-5 text-center space-y-4">
              <div className="text-sm font-bold text-slate-200 font-mono-num">
                انتهاء <span className="text-white">{formatMmSs(bonusSeconds)}</span>
              </div>

              <div className="space-y-2.5 text-right">
                {[
                  { dep: 30, bonus: 30, total: 60, highlight: false },
                  { dep: 100, bonus: 100, total: 200, highlight: true },
                  { dep: 500, bonus: 500, total: 1000, highlight: false },
                ].map((tier) => (
                  <div
                    key={tier.dep}
                    className={`relative rounded-2xl p-3 flex items-center justify-between border ${
                      tier.highlight
                        ? 'bg-[#263B59] border-[#38BDF8]'
                        : 'bg-[#253348] border-white/[0.06]'
                    }`}
                  >
                    {tier.highlight && (
                      <span className="absolute -top-2 right-3 px-2 py-0.5 rounded bg-[#2979FF] text-[10px] font-bold text-white">
                        حلو
                      </span>
                    )}
                    <div className="font-mono-num">
                      <div className="text-[10px] text-slate-400">قم بالإيداع</div>
                      <div className="text-sm font-extrabold text-white" dir="ltr">
                        ${tier.dep}
                      </div>
                    </div>
                    <div className="text-center font-mono-num">
                      <div className="text-[10px] text-slate-400">مكافأة 100%</div>
                      <div className="text-sm font-extrabold text-[#38BDF8]" dir="ltr">
                        +${tier.bonus}
                      </div>
                    </div>
                    <div className="text-left font-mono-num">
                      <div className="text-[10px] text-slate-400">تحصل على</div>
                      <div className="text-sm font-extrabold text-white" dir="ltr">
                        ${tier.total}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-1 pt-1">
                <div className="text-xs text-slate-300">الإيداع الأول؟</div>
                <div className="text-base font-extrabold text-white">
                  أحصل على <span className="text-[#38BDF8] font-mono-num">(x2)</span> من إيداعك
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowFirstBonusPopup(false)}
              className="w-full h-12 bg-[#2979FF] hover:bg-[#1E6BFF] text-white font-extrabold text-sm cursor-pointer"
            >
              الإيداع الآن
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
