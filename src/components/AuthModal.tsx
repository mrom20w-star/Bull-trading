import React, { useEffect, useState } from 'react';
import { Check, ChevronLeft, Eye, EyeOff, Mail, Plus, Trash2, User, X } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { apiRequest, setAuthToken } from '../lib/api';
import { CURRENCY_LIST } from '../lib/currency';
import type { AccountCurrency, AccountMode, Trade, Transaction, UserProfile } from '../types';

const GoogleOfficialIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#EA4335"
      d="M12 5c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 1.09 14.97 0 12 0 7.39 0 3.4 2.65 1.44 6.51l3.67 2.85C5.98 6.72 8.75 5 12 5z"
    />
    <path
      fill="#4285F4"
      d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58l3.71 2.88c2.17-2 3.71-4.95 3.71-8.7z"
    />
    <path
      fill="#FBBC05"
      d="M5.11 14.64A7.19 7.19 0 0 1 4.74 12c0-.91.16-1.79.37-2.64L1.44 6.51A11.97 11.97 0 0 0 0 12c0 1.94.46 3.77 1.44 5.49l3.67-2.85z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.71-2.88c-1.08.72-2.45 1.16-4.22 1.16-3.25 0-6.02-1.72-6.89-4.73l-3.67 2.85C3.4 21.35 7.39 24 12 24z"
    />
  </svg>
);

const GmailOfficialIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
    <path fill="#4285F4" d="M22 6.5V18c0 1.1-.9 2-2 2h-2.5V10.5L12 14.7 6.5 10.5V20H4c-1.1 0-2-.9-2-2V6.5C2 5.1 3.5 4.3 4.7 5.1L12 10.6l7.3-5.5C20.5 4.3 22 5.1 22 6.5z" />
    <path fill="#34A853" d="M17.5 10.5V20H20c1.1 0 2-.9 2-2V6.5l-4.5 4z" />
    <path fill="#FBBC05" d="M2 6.5V18c0 1.1.9 2 2 2h2.5v-9.5L2 6.5z" />
    <path fill="#EA4335" d="M12 14.7l10-8.2c0-1.4-1.5-2.2-2.7-1.4L12 10.6 4.7 5.1C3.5 4.3 2 5.1 2 6.5l10 8.2z" />
  </svg>
);

const FacebookOfficialIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#1877F2"
      d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"
    />
    <path
      fill="#FFFFFF"
      d="M16.671 15.543l.532-3.47h-3.328v-2.25c0-.949.465-1.874 1.956-1.874h1.514V4.996s-1.374-.235-2.686-.235c-2.741 0-4.533 1.662-4.533 4.669v2.643H7.078v3.47h3.047v8.385a12.1 12.1 0 0 0 3.75 0v-8.385h2.796z"
    />
  </svg>
);

const TelegramOfficialIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg className={className} viewBox="0 0 240 240" aria-hidden="true">
    <defs>
      <linearGradient id="tgOfficialGrad" x1="120" y1="0" x2="120" y2="240" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#2AABEE" />
        <stop offset="100%" stopColor="#229ED9" />
      </linearGradient>
    </defs>
    <circle cx="120" cy="120" r="120" fill="url(#tgOfficialGrad)" />
    <path
      fill="#C8DAEA"
      d="M98 175c-3.888 0-3.227-1.468-4.568-5.17L82 132.207 170 80"
    />
    <path
      fill="#A9C9DD"
      d="M98 175c3 0 4.325-1.372 6-3l16-15.558-19.958-12.035"
    />
    <path
      fill="#FFFFFF"
      d="M100.04 144.41l48.36 35.729c5.519 3.045 9.501 1.468 10.876-5.123l19.685-92.763c2.015-8.08-3.08-11.746-8.36-9.349l-115.59 44.571c-7.89 3.165-7.843 7.567-1.438 9.528l29.663 9.259 68.673-43.325c3.242-1.966 6.218-.91 3.776 1.258"
    />
  </svg>
);

interface SavedGmailAccount {
  email: string;
  name: string;
  colorBg: string;
}

const SAVED_GMAILS_KEY = 'bull_saved_gmails';
const AVATAR_COLORS = ['#DC2626', '#059669', '#D97706', '#7C3AED', '#DC2626', '#0891B2'];

function loadSavedGmails(): SavedGmailAccount[] {
  try {
    const raw = window.localStorage.getItem(SAVED_GMAILS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SavedGmailAccount =>
        Boolean(item && typeof item.email === 'string' && item.email.includes('@'))
    );
  } catch {
    return [];
  }
}

function saveGmailAccount(email: string, name?: string): SavedGmailAccount[] {
  const cleanEmail = email.trim().toLowerCase();
  const cleanName = (name && name.trim()) || cleanEmail.split('@')[0];
  const existing = loadSavedGmails().filter((a) => a.email !== cleanEmail);
  const colorBg = AVATAR_COLORS[cleanEmail.length % AVATAR_COLORS.length];
  const next = [{ email: cleanEmail, name: cleanName, colorBg }, ...existing].slice(0, 8);
  try {
    window.localStorage.setItem(SAVED_GMAILS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}

function removeSavedGmailAccount(email: string): SavedGmailAccount[] {
  const next = loadSavedGmails().filter((a) => a.email !== email);
  try {
    window.localStorage.setItem(SAVED_GMAILS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

interface AuthModalProps {
  open: boolean;
  initialTab?: 'register' | 'login';
  defaultCurrency?: AccountCurrency;
  onClose: () => void;
  onSuccess: (payload: {
    user: UserProfile;
    trades: Trade[];
    transactions: Transaction[];
  }) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  initialTab = 'register',
  defaultCurrency = 'EGP',
  onClose,
  onSuccess,
}) => {
  const [tab, setTab] = useState<'register' | 'login'>(initialTab);
  const [selectedCurrency, setSelectedCurrency] = useState<AccountCurrency>(defaultCurrency);
  const [initialMode, setInitialMode] = useState<AccountMode>('demo');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);

  // Google / Gmail 1-tap account chooser modal & saved accounts
  const [googleChooserOpen, setGoogleChooserOpen] = useState(false);
  const [addingNewGmail, setAddingNewGmail] = useState(false);
  const [savedGmails, setSavedGmails] = useState<SavedGmailAccount[]>([]);
  const [gmailInput, setGmailInput] = useState('');
  const [gmailName, setGmailName] = useState('');
  const [showEmailQuickList, setShowEmailQuickList] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [helpNotice, setHelpNotice] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setSavedGmails(loadSavedGmails());
      setTab(initialTab);
      setError(null);
      setHelpNotice(null);
    }
  }, [open, initialTab]);

  if (!open) return null;

  const openGmailChooser = () => {
    setError(null);
    const list = loadSavedGmails();
    setSavedGmails(list);
    setAddingNewGmail(list.length === 0);
    setGoogleChooserOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setHelpNotice(null);
    setLoading(true);
    try {
      const endpoint = tab === 'register' ? '/api/auth/register' : '/api/auth/login';
      const data = await apiRequest<{
        token: string;
        user: UserProfile;
        trades: Trade[];
        transactions: Transaction[];
      }>(endpoint, {
        method: 'POST',
        body:
          tab === 'register'
            ? { email, password, currency: selectedCurrency, initialMode }
            : { email, password },
      });
      if (email.trim().toLowerCase().includes('@gmail.com')) {
        setSavedGmails(saveGmailAccount(email, data.user.name));
      }
      setAuthToken(data.token);
      onSuccess({ user: data.user, trades: data.trades, transactions: data.transactions });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر إتمام العملية');
    } finally {
      setLoading(false);
    }
  };

  const handleSocial = async (
    provider: 'facebook' | 'google' | 'telegram',
    customEmail?: string,
    customName?: string
  ) => {
    setError(null);
    setLoading(true);
    try {
      const data = await apiRequest<{
        token: string;
        user: UserProfile;
        trades: Trade[];
        transactions: Transaction[];
      }>('/api/auth/social', {
        method: 'POST',
        body: {
          provider,
          email: customEmail,
          name: customName,
          currency: selectedCurrency,
          initialMode,
        },
      });
      if (provider === 'google' && data.user.email) {
        setSavedGmails(saveGmailAccount(data.user.email, data.user.name));
      }
      setAuthToken(data.token);
      onSuccess({ user: data.user, trades: data.trades, transactions: data.transactions });
      setGoogleChooserOpen(false);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تسجيل الدخول');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#181316] flex flex-col overflow-y-auto">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3.5">
        <button
          type="button"
          onClick={onClose}
          className="h-10 w-10 rounded-xl hover:bg-white/10 flex items-center justify-center text-slate-300 cursor-pointer"
          aria-label="إغلاق"
        >
          <X className="w-5 h-5" />
        </button>
        <BrandLogo size={30} variant="outline" withWordmark />
        <div className="w-10" />
      </div>

      {/* Tabs */}
      <div className="grid grid-cols-2 border-b border-white/[0.08] max-w-md w-full mx-auto">
        <button
          type="button"
          onClick={() => {
            setTab('register');
            setError(null);
            setHelpNotice(null);
            setGoogleChooserOpen(false);
          }}
          className={`py-3.5 text-sm font-bold border-b-2 transition-colors cursor-pointer ${
            tab === 'register'
              ? 'border-[#DC2626] text-white'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          التسجيل
        </button>
        <button
          type="button"
          onClick={() => {
            setTab('login');
            setError(null);
            setHelpNotice(null);
            setGoogleChooserOpen(false);
          }}
          className={`py-3.5 text-sm font-bold border-b-2 transition-colors cursor-pointer ${
            tab === 'login'
              ? 'border-[#DC2626] text-white'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          تسجيل الدخول
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 px-5 py-5 max-w-md w-full mx-auto flex flex-col">
        {/* Currency & Starting Account Mode Picker on Register */}
        {tab === 'register' && (
          <div className="mb-5 space-y-3 bg-[#24191D] border border-white/[0.07] rounded-2xl p-3.5">
            <div>
              <div className="text-xs font-bold text-slate-200 mb-2">
                1. اختر عملة الحساب (المصري، الدولار، السعودي...)
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {CURRENCY_LIST.map((cur) => {
                  const active = selectedCurrency === cur.code;
                  return (
                    <button
                      key={cur.code}
                      type="button"
                      onClick={() => setSelectedCurrency(cur.code)}
                      className={`py-2 px-1 rounded-xl border text-center transition-all cursor-pointer ${
                        active
                          ? 'bg-[#DC2626]/20 border-[#DC2626] text-white'
                          : 'bg-[#181316] border-white/[0.06] text-slate-300 hover:bg-[#2F2229]'
                      }`}
                    >
                      <div className="text-sm leading-none mb-1">{cur.flag}</div>
                      <div className="text-[11px] font-extrabold font-mono-num">{cur.code}</div>
                    </button>
                  );
                })}
              </div>
              <div className="text-[11px] text-slate-400 mt-1.5 text-center">
                العملة المختارة:{' '}
                <strong className="text-white">
                  {CURRENCY_LIST.find((c) => c.code === selectedCurrency)?.nameAr} ({selectedCurrency})
                </strong>
              </div>
            </div>

            <div className="pt-1 border-t border-white/[0.06]">
              <div className="text-xs font-bold text-slate-200 mb-2">
                2. ابدأ التداول على:
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setInitialMode('demo')}
                  className={`py-2 px-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                    initialMode === 'demo'
                      ? 'bg-[#F59E0B]/15 border-[#F59E0B] text-[#FBBF24]'
                      : 'bg-[#181316] border-white/[0.06] text-slate-300'
                  }`}
                >
                  {initialMode === 'demo' && <Check className="w-3.5 h-3.5" />}
                  <span>الحساب التجريبي</span>
                </button>
                <button
                  type="button"
                  onClick={() => setInitialMode('real')}
                  className={`py-2 px-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                    initialMode === 'real'
                      ? 'bg-cyan-500/15 border-cyan-400 text-cyan-300'
                      : 'bg-[#181316] border-white/[0.06] text-slate-300'
                  }`}
                >
                  {initialMode === 'real' && <Check className="w-3.5 h-3.5" />}
                  <span>الحساب الحقيقي</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Google / Gmail Account Chooser Card */}
        {googleChooserOpen ? (
          <div className="bg-white text-slate-900 rounded-2xl p-4 shadow-2xl space-y-3 mb-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2.5">
                <GoogleOfficialIcon className="w-6 h-6" />
                <div>
                  <div className="text-sm font-extrabold text-slate-900">اختيار حساب Gmail</div>
                  <div className="text-[11px] text-slate-500">اضغط على أي حساب لفتح المنصة فوراً</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setGoogleChooserOpen(false)}
                className="text-xs font-bold text-slate-500 hover:text-slate-800 px-2 py-1 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                رجوع
              </button>
            </div>

            {/* Saved Gmail Accounts List (1-tap open) */}
            {savedGmails.length > 0 && (
              <div className="space-y-1.5 max-h-56 overflow-y-auto">
                {savedGmails.map((acc) => (
                  <div
                    key={acc.email}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 hover:border-red-500 hover:bg-red-50/60 transition-colors p-2.5"
                  >
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => void handleSocial('google', acc.email, acc.name)}
                      className="flex-1 flex items-center gap-3 text-right cursor-pointer min-w-0"
                    >
                      <span
                        className="w-9 h-9 rounded-full text-white font-extrabold text-sm flex items-center justify-center shrink-0 uppercase"
                        style={{ backgroundColor: acc.colorBg }}
                      >
                        {acc.name.slice(0, 1)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-extrabold text-slate-900 truncate">
                          {acc.name}
                        </div>
                        <div className="text-[11px] text-slate-600 truncate font-mono-num" dir="ltr">
                          {acc.email}
                        </div>
                      </div>
                      <ChevronLeft className="w-4 h-4 text-slate-400 shrink-0" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setSavedGmails(removeSavedGmailAccount(acc.email))}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                      aria-label="إزالة الحساب"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Toggle to add another Gmail (with native Chrome/Android Gmail autofill) */}
            {!addingNewGmail ? (
              <button
                type="button"
                onClick={() => setAddingNewGmail(true)}
                className="w-full py-2.5 px-3 rounded-xl border border-dashed border-slate-300 hover:border-red-500 hover:bg-red-50/40 text-xs font-bold text-slate-700 flex items-center justify-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4 text-red-600" />
                <span>استخدام حساب Gmail آخر</span>
              </button>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const clean = gmailInput.trim().toLowerCase();
                  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
                    setError('يرجى إدخال بريد Gmail صحيح');
                    return;
                  }
                  void handleSocial('google', clean, gmailName.trim());
                }}
                className="space-y-2.5 pt-1"
              >
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="email"
                    name="email"
                    autoComplete="email"
                    inputMode="email"
                    required
                    autoFocus
                    value={gmailInput}
                    onChange={(e) => setGmailInput(e.target.value)}
                    placeholder="اختر أو اكتب بريد Gmail..."
                    className="w-full h-11 rounded-xl bg-slate-50 border border-slate-300 pr-9 pl-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-red-600"
                    dir="ltr"
                  />
                </div>

                {tab === 'register' && (
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      name="name"
                      autoComplete="name"
                      value={gmailName}
                      onChange={(e) => setGmailName(e.target.value)}
                      placeholder="الاسم الكامل (اختياري)"
                      className="w-full h-11 rounded-xl bg-slate-50 border border-slate-300 pr-9 pl-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-red-600"
                    />
                  </div>
                )}

                {error && (
                  <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700 text-center">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full h-11 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-60 text-white font-extrabold text-sm cursor-pointer shadow-md"
                >
                  {loading ? 'جاري فتح المنصة...' : 'فتح المنصة بهذا الحساب'}
                </button>
              </form>
            )}
          </div>
        ) : (
          <div className="mb-4 space-y-2.5">
            <button
              type="button"
              disabled={loading}
              onClick={openGmailChooser}
              className="w-full h-12 rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-extrabold text-sm flex items-center justify-between px-4 transition-colors cursor-pointer shadow-md"
            >
              <GoogleOfficialIcon className="w-5 h-5" />
              <span>
                {savedGmails.length > 0
                  ? 'اختر حساب Gmail وافتح المنصة فوراً'
                  : tab === 'register'
                  ? 'التسجيل السريع بحساب Google (Gmail)'
                  : 'الدخول بحساب Google (Gmail)'}
              </span>
              <span className="w-5" />
            </button>

            {/* Quick 1-tap saved Gmail chips right below button if available */}
            {savedGmails.length > 0 && (
              <div className="flex flex-wrap gap-1.5 justify-center">
                {savedGmails.slice(0, 3).map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    disabled={loading}
                    onClick={() => void handleSocial('google', acc.email, acc.name)}
                    className="px-2.5 py-1.5 rounded-lg bg-[#271D22] hover:bg-[#33252C] border border-white/10 text-[11px] font-bold text-slate-200 flex items-center gap-1.5 cursor-pointer"
                    dir="ltr"
                  >
                    <span
                      className="w-4 h-4 rounded-full text-white text-[9px] font-extrabold flex items-center justify-center uppercase"
                      style={{ backgroundColor: acc.colorBg }}
                    >
                      {acc.name.slice(0, 1)}
                    </span>
                    <span className="truncate max-w-[160px]">{acc.email}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="flex items-center gap-3 my-2">
          <div className="h-px flex-1 bg-white/10" />
          <span className="text-[11px] text-slate-400">أو عبر البريد الإلكتروني وكلمة المرور</span>
          <div className="h-px flex-1 bg-white/10" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 mt-2">
          <div className="relative">
            <Mail className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="email"
              name="email"
              autoComplete="email"
              inputMode="email"
              list="bull-saved-gmail-list"
              required
              value={email}
              onFocus={() => setShowEmailQuickList(true)}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="البريد الإلكتروني (اضغط لاختيار Gmail)"
              className="w-full h-12 rounded-xl bg-[#271D22] border border-white/[0.08] pr-10 pl-24 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-[#DC2626]"
              dir="ltr"
            />
            <button
              type="button"
              onClick={openGmailChooser}
              className="absolute left-2 top-1/2 -translate-y-1/2 px-2 py-1 rounded-lg bg-white hover:bg-slate-100 text-[10px] font-bold text-slate-800 flex items-center gap-1 cursor-pointer shadow-sm"
            >
              <GmailOfficialIcon className="w-3.5 h-3.5" />
              <span>Gmail</span>
            </button>
            <datalist id="bull-saved-gmail-list">
              {savedGmails.map((g) => (
                <option key={g.email} value={g.email} />
              ))}
            </datalist>
          </div>

          {/* Inline quick Gmail dropdown when user focuses email field */}
          {showEmailQuickList && savedGmails.length > 0 && !googleChooserOpen && (
            <div className="rounded-xl bg-[#24191D] border border-red-500/30 p-2 space-y-1">
              <div className="flex items-center justify-between px-1">
                <span className="text-[11px] font-bold text-red-300">
                  اضغط على حساب Gmail للدخول فوراً:
                </span>
                <button
                  type="button"
                  onClick={() => setShowEmailQuickList(false)}
                  className="text-[10px] text-slate-400 hover:text-white cursor-pointer"
                >
                  إخفاء
                </button>
              </div>
              {savedGmails.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  disabled={loading}
                  onClick={() => void handleSocial('google', acc.email, acc.name)}
                  className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg bg-[#181316] hover:bg-[#2F2229] text-left cursor-pointer"
                  dir="ltr"
                >
                  <span className="text-xs font-bold text-white truncate">{acc.email}</span>
                  <span className="text-[10px] font-bold text-emerald-400 shrink-0 ml-2">
                    فتح فوري
                  </span>
                </button>
              ))}
            </div>
          )}

          <div className="relative">
            <button
              type="button"
              onClick={() => setShowPass((s) => !s)}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
              aria-label="إظهار أو إخفاء كلمة المرور"
            >
              {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
            <input
              type={showPass ? 'text' : 'password'}
              name="password"
              autoComplete={tab === 'register' ? 'new-password' : 'current-password'}
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="كلمة مرور"
              className="w-full h-12 rounded-xl bg-[#271D22] border border-white/[0.08] pr-10 pl-4 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-[#DC2626]"
              dir="ltr"
            />
          </div>

          {tab === 'login' && (
            <div className="text-center pt-1">
              <button
                type="button"
                onClick={() =>
                  setHelpNotice('أدخل بريدك الإلكتروني أو استخدم تسجيل الدخول السريع عبر Google.')
                }
                className="text-xs text-[#F87171] hover:underline cursor-pointer"
              >
                نسيت كلمة المرور؟
              </button>
            </div>
          )}

          {tab === 'register' && (
            <p className="text-[11px] text-center text-slate-400 pt-1 leading-relaxed">
              بالضغط على الزر أدناه فإنك توافق على{' '}
              <span className="text-[#F87171]">الشروط والأحكام</span>
            </p>
          )}

          {error && !googleChooserOpen && (
            <div className="rounded-xl bg-rose-500/15 border border-rose-500/30 px-3 py-2.5 text-xs text-rose-300 text-center">
              {error}
            </div>
          )}

          {helpNotice && (
            <div className="rounded-xl bg-red-500/15 border border-red-500/30 px-3 py-2.5 text-xs text-red-200 text-center">
              {helpNotice}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full h-12 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-60 text-white font-bold text-sm transition-colors cursor-pointer shadow-lg shadow-red-600/20 mt-1"
          >
            {loading
              ? 'جاري المعالجة...'
              : tab === 'register'
              ? 'إنشاء حساب'
              : 'تسجيل الدخول'}
          </button>
        </form>

        {/* Other Social Buttons with Official Brand Logos */}
        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={loading}
            onClick={() => void handleSocial('facebook')}
            className="h-12 rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-extrabold text-xs flex items-center justify-center gap-2.5 transition-colors cursor-pointer shadow-md"
          >
            <FacebookOfficialIcon className="w-6 h-6 shrink-0" />
            <span>Facebook</span>
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={() => void handleSocial('telegram')}
            className="h-12 rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-extrabold text-xs flex items-center justify-center gap-2.5 transition-colors cursor-pointer shadow-md"
          >
            <TelegramOfficialIcon className="w-6 h-6 shrink-0" />
            <span>Telegram</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() =>
            setHelpNotice('اضغط على قائمة Gmail لاختيار بريدك والدخول مباشرة، أو أدخل البريد وكلمة المرور.')
          }
          className="mt-5 text-center text-xs text-[#F87171] hover:underline cursor-pointer"
        >
          {tab === 'register' ? 'لا يمكنك إنشاء حساب؟' : 'لا يمكنك تسجيل الدخول؟'}
        </button>
      </div>
    </div>
  );
};
