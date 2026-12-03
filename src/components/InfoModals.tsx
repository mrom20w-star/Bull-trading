import React, { useState } from 'react';
import {
  Award,
  Bell,
  BookOpen,
  Check,
  Copy,
  HelpCircle,
  Lightbulb,
  Sliders,
  Swords,
  Users,
  X,
} from 'lucide-react';
import { CURRENCY_LIST } from '../lib/currency';
import type { AccountCurrency, UserProfile, UserSettings } from '../types';

export type InfoSectionType =
  | 'battles'
  | 'invite'
  | 'leagues'
  | 'education'
  | 'tips'
  | 'help'
  | 'settings'
  | 'notifications';

interface InfoModalProps {
  section: InfoSectionType | null;
  user: UserProfile | null;
  accountCurrency: AccountCurrency;
  settings: UserSettings;
  onClose: () => void;
  onUpdateSettings: (patch: Partial<UserSettings>) => void;
  onChangeCurrency: (currency: AccountCurrency) => void;
}

export const InfoModal: React.FC<InfoModalProps> = ({
  section,
  user,
  accountCurrency,
  settings,
  onClose,
  onUpdateSettings,
  onChangeCurrency,
}) => {
  const [copiedRef, setCopiedRef] = useState(false);
  const [joinedBattle, setJoinedBattle] = useState(false);

  if (!section) return null;

  const refLink = `https://bulltrading.app/ref/${user?.numericId || '305-883-098'}`;
  const leagueTrades = user?.leagueTradesCount ?? 0;

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-3xl bg-[#1E2B3E] border border-white/10 overflow-hidden shadow-2xl max-h-[85vh] flex flex-col">
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-white/[0.06]">
          <button
            type="button"
            onClick={onClose}
            className="h-9 w-9 rounded-xl hover:bg-white/10 flex items-center justify-center text-slate-300 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <h3 className="text-sm font-bold text-white">
            {section === 'battles' && 'العب المعارك'}
            {section === 'invite' && 'ادعُ أصدقاءك واكسب المال'}
            {section === 'leagues' && 'الدوريات والمستويات'}
            {section === 'education' && 'التعليم'}
            {section === 'tips' && 'نصائح البدء'}
            {section === 'help' && 'المساعدة والدعم'}
            {section === 'settings' && 'الإعدادات'}
            {section === 'notifications' && 'الإشعارات'}
          </h3>
          <div className="w-9" />
        </div>

        <div className="p-5 overflow-y-auto space-y-4 text-sm text-slate-200">
          {section === 'battles' && (
            <div className="space-y-4 text-center">
              <img
                src="/src/assets/images/promo_battles_lightning_1796306938479.jpg"
                alt="معارك التداول"
                referrerPolicy="no-referrer"
                className="w-24 h-24 rounded-2xl mx-auto object-cover"
              />
              <h4 className="text-base font-extrabold text-white">بطولة التداول السريع (1 ضد 1)</h4>
              <p className="text-xs text-slate-300 leading-relaxed">
                نافس متداولين آخرين خلال 5 دقائق على أعلى نسبة ربح في زوج EUR / USD واربح نقاط الدوري.
              </p>
              <div className="rounded-2xl bg-[#25354B] p-3.5 flex items-center justify-between text-xs">
                <span className="text-slate-400">الجائزة التقديرية</span>
                <span className="font-extrabold text-emerald-400 font-mono-num">$500.00</span>
              </div>
              <button
                type="button"
                onClick={() => setJoinedBattle(true)}
                className="w-full h-11 rounded-xl bg-[#2979FF] hover:bg-[#1E6BFF] text-white font-bold text-sm cursor-pointer flex items-center justify-center gap-2"
              >
                <Swords className="w-4 h-4" />
                <span>{joinedBattle ? 'تم الانضمام للمعركة بنجاح!' : 'انضم للمعركة الآن'}</span>
              </button>
            </div>
          )}

          {section === 'invite' && (
            <div className="space-y-4 text-center">
              <img
                src="/src/assets/images/promo_invite_coins_1796306937869.jpg"
                alt="دعوة الأصدقاء"
                referrerPolicy="no-referrer"
                className="w-24 h-24 rounded-2xl mx-auto object-cover"
              />
              <h4 className="text-base font-extrabold text-white">احصل على عمولة من دعوة أصدقائك</h4>
              <p className="text-xs text-slate-300 leading-relaxed">
                شارك رابط الدعوة الخاص بك واحصل على مكافأة فورية عند تسجيل أصدقائك وإجراء أول إيداع.
              </p>
              <div className="flex items-center gap-2 bg-[#141C28] rounded-xl p-2 border border-white/10">
                <input
                  readOnly
                  value={refLink}
                  className="flex-1 bg-transparent text-xs text-slate-300 font-mono-num px-2 focus:outline-none"
                  dir="ltr"
                />
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(refLink).catch(() => {});
                    setCopiedRef(true);
                    setTimeout(() => setCopiedRef(false), 1800);
                  }}
                  className="px-3 py-2 rounded-lg bg-[#2979FF] text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  {copiedRef ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedRef ? 'تم النسخ' : 'نسخ'}</span>
                </button>
              </div>
            </div>
          )}

          {section === 'leagues' && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-[#25354B] p-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Award className="w-8 h-8 text-amber-400" />
                  <div>
                    <div className="text-sm font-extrabold text-white">
                      {user?.leagueLevel || 'NEWBIE'}
                    </div>
                    <div className="text-xs text-slate-400 font-mono-num">
                      الصفقات المكتملة: {leagueTrades} / 10
                    </div>
                  </div>
                </div>
              </div>
              <div className="space-y-2 text-xs">
                {[
                  { name: 'NEWBIE', req: '0 - 9 صفقات', perk: 'حساب تجريبي مجاني للتدريب' },
                  { name: 'BRONZE', req: '10 صفقات', perk: 'شارة البرونز + تحليلات يومية' },
                  { name: 'SILVER', req: '25 صفقة', perk: 'أولوية سحب سريعة' },
                  { name: 'GOLD', req: '50 صفقة', perk: 'عائد إضافي +2% على الأصول' },
                ].map((lvl) => (
                  <div
                    key={lvl.name}
                    className="rounded-xl bg-[#223045] p-3 flex items-center justify-between border border-white/[0.05]"
                  >
                    <div>
                      <div className="font-extrabold text-white">{lvl.name}</div>
                      <div className="text-slate-400">{lvl.perk}</div>
                    </div>
                    <span className="text-cyan-400 font-bold font-mono-num">{lvl.req}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {section === 'education' && (
            <div className="space-y-3 text-xs">
              {[
                {
                  title: '1. فهم الاتجاهات (Trends)',
                  body: 'راقب حركة السعر على المخطط الزمني؛ في الاتجاه الصاعد تزداد فرص صفقات الشراء عند مناطق الدعم.',
                },
                {
                  title: '2. استخدام الشموع اليابانية',
                  body: 'يمكنك تبديل المخطط إلى وضع الشموع لمراقبة أسعار الافتتاح والإغلاق وأعلى وأدنى قمة.',
                },
                {
                  title: '3. إدارة رأس المال',
                  body: 'لا تستثمر أكثر من 2% إلى 5% من رصيدك في صفقة واحدة لتقليل المخاطر والحفاظ على استمرارية الحساب.',
                },
              ].map((lesson) => (
                <div key={lesson.title} className="rounded-2xl bg-[#25354B] p-3.5 space-y-1.5">
                  <div className="flex items-center gap-2 font-bold text-white text-sm">
                    <BookOpen className="w-4 h-4 text-blue-400" />
                    <span>{lesson.title}</span>
                  </div>
                  <p className="text-slate-300 leading-relaxed">{lesson.body}</p>
                </div>
              ))}
            </div>
          )}

          {section === 'tips' && (
            <div className="space-y-3 text-xs">
              {[
                'ابدأ باختبار استراتيجيتك على الرصيد التجريبي قبل الانتقال للحساب الحقيقي.',
                'اختر الأصول ذات العائد المرتفع مثل EUR / USD (91%) أو Luxury Index (87%).',
                'الحساب التجريبي للتدريب فقط ولا يمكن سحب أرباحه؛ استخدم الحساب الحقيقي للسحب الفعلي.',
              ].map((tip, i) => (
                <div key={i} className="rounded-xl bg-[#25354B] p-3.5 flex items-start gap-2.5">
                  <Lightbulb className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{tip}</span>
                </div>
              ))}
            </div>
          )}

          {section === 'help' && (
            <div className="space-y-3 text-xs">
              <div className="rounded-2xl bg-[#25354B] p-4 space-y-2">
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  <HelpCircle className="w-4 h-4 text-blue-400" />
                  <span>الأسئلة الشائعة</span>
                </div>
                <p className="text-slate-300 leading-relaxed">
                  <strong>كيف يتم احتساب الأرباح؟</strong> إذا انتهت مدة الصفقة وكان السعر أعلى من نقطة الدخول (في الشراء) أو أقل (في البيع)، تحصل على مبلغ الاستثمار + نسبة العائد.
                </p>
                <p className="text-slate-300 leading-relaxed">
                  <strong>هل يمكن السحب من الحساب التجريبي؟</strong> لا، الحساب التجريبي مخصص للتجربة فقط، بينما يمكنك سحب أرباح الحساب الحقيقي في أي وقت.
                </p>
              </div>
            </div>
          )}

          {section === 'settings' && (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-400">
                <Sliders className="w-4 h-4" />
                <span>عملة الحساب وتفضيلات المنصة</span>
              </div>

              <div className="rounded-xl bg-[#25354B] p-3 space-y-2">
                <div className="text-xs font-bold text-white">عملة الحساب</div>
                <div className="grid grid-cols-5 gap-1.5">
                  {CURRENCY_LIST.map((cur) => (
                    <button
                      key={cur.code}
                      type="button"
                      onClick={() => onChangeCurrency(cur.code)}
                      className={`py-2 rounded-lg text-xs font-bold cursor-pointer ${
                        accountCurrency === cur.code
                          ? 'bg-[#2979FF] text-white'
                          : 'bg-[#192332] text-slate-300'
                      }`}
                    >
                      {cur.flag} {cur.code}
                    </button>
                  ))}
                </div>
              </div>

              {(
                [
                  {
                    key: 'soundEnabled',
                    label: 'تفعيل المؤثرات الصوتية للصفقات',
                    val: settings.soundEnabled,
                  },
                  {
                    key: 'showSocialAvatars',
                    label: 'إظهار صفقات المتداولين على المخطط',
                    val: settings.showSocialAvatars,
                  },
                  {
                    key: 'oneClickTrade',
                    label: 'التداول بنقرة واحدة بدون تأكيد',
                    val: settings.oneClickTrade,
                  },
                  {
                    key: 'hideBalance',
                    label: 'إخفاء الرصيد في الشريط العلوي',
                    val: settings.hideBalance,
                  },
                ] as const
              ).map((item) => (
                <label
                  key={item.key}
                  className="flex items-center justify-between rounded-xl bg-[#25354B] px-3.5 py-3 cursor-pointer"
                >
                  <span className="text-xs font-bold text-white">{item.label}</span>
                  <input
                    type="checkbox"
                    checked={item.val}
                    onChange={(e) => onUpdateSettings({ [item.key]: e.target.checked })}
                    className="accent-[#2979FF] w-4 h-4"
                  />
                </label>
              ))}
            </div>
          )}

          {section === 'notifications' && (
            <div className="space-y-2.5 text-xs">
              <div className="rounded-xl bg-[#25354B] p-3.5 flex items-start gap-3">
                <Bell className="w-4 h-4 text-[#38BDF8] shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-white">عرض خاص: مكافأة 100% على الإيداع الأول</div>
                  <div className="text-slate-400 mt-0.5">
                    ضاعف رصيدك الحقيقي عند إيداع 1,100 EGP أو أكثر عبر المحافظ الإلكترونية أو InstaPay.
                  </div>
                </div>
              </div>
              <div className="rounded-xl bg-[#25354B] p-3.5 flex items-start gap-3">
                <Users className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-white">عائد EUR / USD ارتفع إلى 91%</div>
                  <div className="text-slate-400 mt-0.5">
                    السوق نشط الآن مع أكثر من 5,300 متداول متصل حالياً.
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
