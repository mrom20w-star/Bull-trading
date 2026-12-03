import React, { useState } from 'react';
import { Check, Eye, EyeOff, Mail, User, X } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { apiRequest, setAuthToken } from '../lib/api';
import { CURRENCY_LIST } from '../lib/currency';
import type { AccountCurrency, AccountMode, Trade, Transaction, UserProfile } from '../types';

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

  // Google/Gmail prompt step
  const [googlePromptOpen, setGooglePromptOpen] = useState(false);
  const [gmailInput, setGmailInput] = useState('');
  const [gmailName, setGmailName] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [helpNotice, setHelpNotice] = useState<string | null>(null);

  if (!open) return null;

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
      setAuthToken(data.token);
      onSuccess({ user: data.user, trades: data.trades, transactions: data.transactions });
      setGooglePromptOpen(false);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تسجيل الدخول الاجتماعي');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#192332] flex flex-col overflow-y-auto">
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
            setGooglePromptOpen(false);
          }}
          className={`py-3.5 text-sm font-bold border-b-2 transition-colors cursor-pointer ${
            tab === 'register'
              ? 'border-[#2979FF] text-white'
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
            setGooglePromptOpen(false);
          }}
          className={`py-3.5 text-sm font-bold border-b-2 transition-colors cursor-pointer ${
            tab === 'login'
              ? 'border-[#2979FF] text-white'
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
          <div className="mb-5 space-y-3 bg-[#202D40] border border-white/[0.07] rounded-2xl p-3.5">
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
                          ? 'bg-[#2979FF]/20 border-[#2979FF] text-white'
                          : 'bg-[#192332] border-white/[0.06] text-slate-300 hover:bg-[#26354B]'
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
                      : 'bg-[#192332] border-white/[0.06] text-slate-300'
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
                      : 'bg-[#192332] border-white/[0.06] text-slate-300'
                  }`}
                >
                  {initialMode === 'real' && <Check className="w-3.5 h-3.5" />}
                  <span>الحساب الحقيقي</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Prominent Google / Gmail Quick Connect Step */}
        {googlePromptOpen ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!gmailInput.trim().includes('@')) {
                setError('يرجى إدخال بريد Gmail صحيح');
                return;
              }
              void handleSocial('google', gmailInput.trim(), gmailName.trim());
            }}
            className="bg-[#223045] border border-white/10 rounded-2xl p-4 space-y-3 mb-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-white text-[#EA4335] font-extrabold text-xs flex items-center justify-center">
                  G
                </span>
                <span className="text-sm font-bold text-white">
                  {tab === 'register' ? 'التسجيل بحساب Google (Gmail)' : 'تسجيل الدخول عبر Google'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setGooglePromptOpen(false)}
                className="text-xs text-slate-400 hover:text-white cursor-pointer"
              >
                إلغاء
              </button>
            </div>

            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="email"
                required
                value={gmailInput}
                onChange={(e) => setGmailInput(e.target.value)}
                placeholder="example@gmail.com"
                className="w-full h-11 rounded-xl bg-[#192332] border border-white/10 pr-10 pl-4 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-[#2979FF]"
                dir="ltr"
              />
            </div>

            {tab === 'register' && (
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={gmailName}
                  onChange={(e) => setGmailName(e.target.value)}
                  placeholder="الاسم الكامل (اختياري)"
                  className="w-full h-11 rounded-xl bg-[#192332] border border-white/10 pr-10 pl-4 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-[#2979FF]"
                />
              </div>
            )}

            {error && (
              <div className="rounded-xl bg-rose-500/15 border border-rose-500/30 px-3 py-2 text-xs text-rose-300 text-center">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full h-11 rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-extrabold text-sm cursor-pointer"
            >
              {loading ? 'جاري المتابعة...' : 'المتابعة باستخدام Google'}
            </button>
          </form>
        ) : (
          <div className="mb-4 space-y-2.5">
            <button
              type="button"
              disabled={loading}
              onClick={() => {
                setError(null);
                setGooglePromptOpen(true);
              }}
              className="w-full h-12 rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-extrabold text-sm flex items-center justify-between px-4 transition-colors cursor-pointer shadow-md"
            >
              <span className="w-6 h-6 rounded-full bg-slate-100 flex items-center justify-center font-extrabold text-sm text-[#EA4335]">
                G
              </span>
              <span>
                {tab === 'register' ? 'التسجيل السريع بحساب Google (Gmail)' : 'الدخول بحساب Google (Gmail)'}
              </span>
              <span className="w-6" />
            </button>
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
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="البريد الإلكتروني (Gmail أو غيره)"
              className="w-full h-12 rounded-xl bg-[#223045] border border-white/[0.08] pr-10 pl-4 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-[#2979FF]"
              dir="ltr"
            />
          </div>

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
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="كلمة مرور"
              className="w-full h-12 rounded-xl bg-[#223045] border border-white/[0.08] pr-10 pl-4 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-[#2979FF]"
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
                className="text-xs text-[#38BDF8] hover:underline cursor-pointer"
              >
                نسيت كلمة المرور؟
              </button>
            </div>
          )}

          {tab === 'register' && (
            <p className="text-[11px] text-center text-slate-400 pt-1 leading-relaxed">
              بالضغط على الزر أدناه فإنك توافق على{' '}
              <span className="text-[#38BDF8]">الشروط والأحكام</span>
            </p>
          )}

          {error && !googlePromptOpen && (
            <div className="rounded-xl bg-rose-500/15 border border-rose-500/30 px-3 py-2.5 text-xs text-rose-300 text-center">
              {error}
            </div>
          )}

          {helpNotice && (
            <div className="rounded-xl bg-blue-500/15 border border-blue-500/30 px-3 py-2.5 text-xs text-blue-200 text-center">
              {helpNotice}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full h-12 rounded-xl bg-[#2979FF] hover:bg-[#1E6BFF] disabled:opacity-60 text-white font-bold text-sm transition-colors cursor-pointer shadow-lg shadow-blue-600/20 mt-1"
          >
            {loading
              ? 'جاري المعالجة...'
              : tab === 'register'
              ? 'إنشاء حساب'
              : 'تسجيل الدخول'}
          </button>
        </form>

        {/* Other Social Buttons */}
        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={loading}
            onClick={() => handleSocial('facebook')}
            className="h-11 rounded-xl bg-[#1877F2] hover:bg-[#166FE5] text-white font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <span className="w-5 h-5 rounded-full bg-white text-[#1877F2] flex items-center justify-center font-extrabold text-xs">
              f
            </span>
            <span>Facebook</span>
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={() => handleSocial('telegram')}
            className="h-11 rounded-xl bg-[#2AABEE] hover:bg-[#229ED9] text-white font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <span className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center font-bold text-[10px]">
              ✈
            </span>
            <span>Telegram</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() =>
            setHelpNotice('اختر عملتك المفضلة ثم سجل ببريد Gmail أو بالبريد الإلكتروني وكلمة المرور.')
          }
          className="mt-5 text-center text-xs text-[#38BDF8] hover:underline cursor-pointer"
        >
          {tab === 'register' ? 'لا يمكنك إنشاء حساب؟' : 'لا يمكنك تسجيل الدخول؟'}
        </button>
      </div>
    </div>
  );
};
