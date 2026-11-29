import { useState } from 'react';
import { ChevronRight, Gift, PackageOpen, ShieldCheck, Sparkles, Swords, Users } from 'lucide-react';
import type { AppView, CaseDefinition, SiteStats, UserProfile } from '../types';
import { BearCoinIcon, CaseArtwork3D, SpringSpectrumCrest } from './BrandAssets';
import { getCaseCardImage } from '../data/caseAssets';

interface HomeHubProps {
  user: UserProfile | null;
  cases: CaseDefinition[];
  siteStats: SiteStats;
  onNavigate: (view: AppView) => void;
  onOpenCase: (caseId: string) => void;
  onClaimMonthly: () => Promise<void>;
  onOpenRewardsTab: (
    tab: 'daily' | 'quests' | 'levels' | 'achievements' | 'referrals' | 'leaderboard'
  ) => void;
}

export function HomeHub({
  user,
  cases,
  siteStats,
  onNavigate,
  onOpenCase,
  onClaimMonthly,
  onOpenRewardsTab,
}: HomeHubProps) {
  const [caseTab, setCaseTab] = useState<'new' | 'popular'>('new');
  const [claimingMonthly, setClaimingMonthly] = useState(false);

  const displayedCases =
    caseTab === 'new'
      ? cases.filter((c) => c.tag === 'new' || c.tag === 'vip').slice(0, 4)
      : cases.filter((c) => c.tag === 'popular' || c.tag === 'vip').slice(0, 4);

  const monthlyCurrent = user ? user.monthlyProgress : 0;
  const monthlyPct = Math.min(100, Math.round((monthlyCurrent / 5000) * 100));
  const canClaimMonthly = Boolean(user && !user.monthlyClaimed && monthlyCurrent >= 5000);

  const handleMonthlyClick = async () => {
    if (!canClaimMonthly || claimingMonthly) return;
    setClaimingMonthly(true);
    try {
      await onClaimMonthly();
    } finally {
      setClaimingMonthly(false);
    }
  };

  return (
    <div className="relative min-h-full pb-20 md:pb-6 flex flex-col justify-between">
      {/* Main Hangar Layout: Left Floating Column + Right Open Hangar / Chicken Floor */}
      <div className="relative px-4 md:px-6 pt-4 md:pt-5 flex-1 flex flex-col justify-between">
        {/* Desktop Hangar Floor Mascot Showcase on the Right */}
        <div
          aria-hidden="true"
          className="hidden xl:block pointer-events-none fixed bottom-[148px] right-[292px] w-[235px] h-[175px] z-[1] opacity-90"
        >
          <img
            src="/src/assets/images/banner_referral_farm_1795779350075.jpg"
            alt=""
            className="w-full h-full object-cover object-center rounded-2xl"
            style={{
              WebkitMaskImage:
                'radial-gradient(ellipse 72% 70% at 52% 52%, #000 46%, transparent 96%)',
              maskImage:
                'radial-gradient(ellipse 72% 70% at 52% 52%, #000 46%, transparent 96%)',
            }}
          />
        </div>

        {/* Left Floating Card Stack (SkinBro exact sharp 2px geometry) */}
        <div className="w-full max-w-[545px] space-y-3 relative z-10">
          {/* 1. Referral Farm Banner */}
          <button
            type="button"
            onClick={() => onOpenRewardsTab('referrals')}
            className="w-full relative overflow-hidden rounded-[2px] border border-amber-400/20 bg-[#4d2c13] text-left group cursor-pointer shadow-[0_14px_32px_rgba(0,0,0,0.48)]"
          >
            <div className="flex items-stretch min-h-[76px]">
              <div className="w-28 sm:w-32 shrink-0 relative overflow-hidden">
                <img
                  src="/src/assets/images/banner_referral_farm_1795779350075.jpg"
                  alt="Реферальная ферма"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-transparent to-[#543015]" />
              </div>
              <div className="flex-1 px-4 py-2.5 bg-gradient-to-r from-[#543015] via-[#71411c]/95 to-[#8e5427]/90 flex flex-col justify-center">
                <h2 className="font-display text-[15px] font-bold tracking-wider text-white uppercase leading-tight">
                  РЕФЕРАЛЬНАЯ ФЕРМА
                </h2>
                <p className="text-[11px] text-amber-100/90 mt-0.5 leading-snug">
                  Приглашай друзей. Выращивай куриц. Обменивай свою стаю на скины.
                </p>
              </div>
            </div>
          </button>

          {/* 2. Operation Spring Spectrum */}
          <div className="bb-spectrum-banner rounded-[2px] overflow-hidden shadow-[0_14px_32px_rgba(0,0,0,0.45)]">
            <div className="flex items-center justify-between pl-4 pr-0 border-b border-white/[0.06]">
              <div className="py-2 text-[13px] font-bold tracking-wide text-white uppercase font-display">
                ОПЕРАЦИЯ <span className="font-sans normal-case font-semibold">Spring Spectrum</span>
              </div>
              <button
                type="button"
                onClick={() => onOpenRewardsTab('quests')}
                className="bb-cta-shine px-4 py-2 bg-[#7dd3fc] hover:bg-[#38bdf8] text-[#0f172a] text-[11px] font-extrabold uppercase tracking-wider transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                ПОЛУЧИТЬ ПРОПУСК
              </button>
            </div>
            <div className="px-4 py-3 flex items-center gap-4">
              <SpringSpectrumCrest className="w-12 h-12 shrink-0 drop-shadow-[0_4px_12px_rgba(125,211,252,0.3)]" />
              <p className="text-[12px] text-slate-200/90 leading-snug">
                Выполняйте квесты, повышайте уровень и открывайте привилегии апгрейдера
              </p>
            </div>
          </div>

          {/* 3. Weekly Rewards Purple Striped Card */}
          <button
            type="button"
            onClick={() => onOpenRewardsTab('daily')}
            className="bb-purple-banner w-full text-left rounded-[2px] px-4 py-3.5 hover:brightness-110 transition-all cursor-pointer shadow-[0_14px_32px_rgba(0,0,0,0.46)]"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-[16px] font-bold text-white leading-tight">Недельные награды</h3>
                <p className="text-[11px] text-purple-100/85 mt-1">
                  Получите бесплатные награды выполняя задания каждый день.
                </p>
              </div>
              <ChevronRight className="w-4 h-4 text-white/90 shrink-0" />
            </div>
            <div className="mt-3.5 flex items-center gap-3">
              <span className="font-mono-num text-[13px] font-bold text-white whitespace-nowrap">
                {user ? user.weeklyXp : 0} XP
              </span>
              <div className="flex-1 h-1.5 rounded-[1px] bg-black/45 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-purple-300 to-fuchsia-300 transition-all duration-300"
                  style={{ width: `${Math.min(100, ((user?.weeklyXp ?? 0) / 2000) * 100)}%` }}
                />
              </div>
              <Gift className="w-4 h-4 text-white/90 shrink-0" />
            </div>
          </button>

          {/* 4. Monthly Container Card */}
          <div className="bb-glass-panel rounded-[2px] px-4 py-3.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-[16px] font-bold text-white leading-tight">
                  Ежемесячный контейнер!
                </h3>
                <p className="text-[11px] text-slate-300 mt-1 leading-snug max-w-[400px]">
                  Выполняйте задания или открывайте кейсы и получите в подарок ежемесячный
                  контейнер BrownBear!
                </p>
              </div>
              {canClaimMonthly ? (
                <button
                  type="button"
                  onClick={handleMonthlyClick}
                  disabled={claimingMonthly}
                  className="px-3 py-1 rounded-[2px] bb-btn-emerald text-white text-[11px] font-bold cursor-pointer shrink-0"
                >
                  {claimingMonthly ? 'Открытие...' : 'Забрать'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onOpenRewardsTab('quests')}
                  aria-label="Перейти к заданиям месяца"
                  className="text-slate-300 hover:text-white cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="mt-3 flex items-center gap-4">
              <div className="flex-1">
                <div className="flex items-center justify-between text-[11px] text-slate-300 mb-1.5">
                  <span>Текущий прогресс:</span>
                  <span className="font-mono-num font-bold text-white inline-flex items-center gap-1">
                    {monthlyCurrent.toLocaleString('ru-RU')} <BearCoinIcon className="w-3 h-3" /> / 5
                    000 <BearCoinIcon className="w-3 h-3" />
                  </span>
                </div>
                <div className="h-1.5 rounded-[1px] bg-[#15171c] overflow-hidden">
                  <div
                    className="h-full bg-[#38bdf8] transition-all duration-300"
                    style={{ width: `${monthlyPct}%` }}
                  />
                </div>
              </div>
              <img
                src="/src/assets/images/case_monthly_gold_1795779350560.jpg"
                alt="Ежемесячный контейнер"
                className="w-16 h-12 rounded-[2px] object-cover border border-white/15 shrink-0 shadow-lg"
              />
            </div>
          </div>

          {/* 5. Cases Showcase Row */}
          <section className="bb-glass-panel rounded-[2px] p-3.5">
            <div className="flex items-center justify-between border-b border-white/[0.06] pb-2 mb-3">
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={() => setCaseTab('new')}
                  className={`text-xs font-semibold pb-1.5 border-b-2 transition-colors cursor-pointer ${
                    caseTab === 'new'
                      ? 'border-white text-white'
                      : 'border-transparent text-slate-400 hover:text-white'
                  }`}
                >
                  Новые
                </button>
                <button
                  type="button"
                  onClick={() => setCaseTab('popular')}
                  className={`text-xs font-semibold pb-1.5 border-b-2 transition-colors cursor-pointer ${
                    caseTab === 'popular'
                      ? 'border-white text-white'
                      : 'border-transparent text-slate-400 hover:text-white'
                  }`}
                >
                  Популярные
                </button>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('cases')}
                className="text-[11px] font-semibold text-slate-300 hover:text-white cursor-pointer"
              >
                Посмотреть все
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {displayedCases.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onOpenCase(c.id)}
                  className="group bb-skin-tile rounded-[2px] p-2 text-left cursor-pointer"
                >
                  <CaseArtwork3D
                    boxColor={c.boxColor}
                    emblemColor={c.emblemColor}
                    emblemLabel={c.emblemLabel}
                    imageUrl={getCaseCardImage(c.id, c.boxColor, c.emblemColor, c.visualTheme)}
                    size="sm"
                  />
                  <div className="text-[11px] font-semibold text-white truncate mt-2">
                    {c.name}
                  </div>
                  <div className="font-mono-num text-[11px] font-bold text-[#34a86e] mt-0.5 inline-flex items-center gap-1">
                    <span>{c.price.toLocaleString('ru-RU')}</span>
                    <BearCoinIcon className="w-3 h-3" />
                  </div>
                </button>
              ))}
            </div>
          </section>
        </div>

        {/* Bottom 6-Column Hangar Stats Bar + Legal Footer */}
        <div className="mt-6 space-y-3 relative z-10">
          <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {[
              { label: 'Зарегистрировано', val: siteStats.registeredUsers, icon: Users },
              { label: 'Открыто кейсов', val: siteStats.casesOpened, icon: PackageOpen },
              { label: 'Сыграно дуэлей', val: siteStats.matchesPlayed, icon: Swords },
              { label: 'Контрактов', val: siteStats.recolored, icon: ShieldCheck },
              { label: 'Апгрейдов', val: siteStats.upgradesDone, icon: Sparkles },
              { label: 'Игроков онлайн', val: siteStats.playersOnline, icon: Users },
            ].map((stat) => {
              const Icon = stat.icon;
              return (
                <div
                  key={stat.label}
                  className="bb-glass-panel rounded-[2px] px-3 py-2.5 text-center"
                >
                  <div className="text-[11px] text-slate-400 truncate">{stat.label}</div>
                  <div className="mt-1 flex items-center justify-center gap-1.5 font-display text-lg font-bold text-white font-mono-num">
                    <Icon className="w-4 h-4 text-slate-400" />
                    <span>{stat.val.toLocaleString('ru-RU')}</span>
                  </div>
                </div>
              );
            })}
          </section>

          <footer className="pt-2.5 lg:pr-20 border-t border-white/[0.06] flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-slate-400">
            <span>© 2023–2026 BROWNBEAR · brownbear.gg · Виртуальный симулятор кейсов CS2</span>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => onNavigate('cases')}
                className="hover:text-white cursor-pointer"
              >
                Кейсы
              </button>
              <button
                type="button"
                onClick={() => onNavigate('upgrader')}
                className="hover:text-white cursor-pointer"
              >
                Апгрейдер
              </button>
              <button
                type="button"
                onClick={() => onNavigate('duels')}
                className="hover:text-white cursor-pointer"
              >
                PvP Дуэли
              </button>
            </div>
          </footer>
        </div>
      </div>
    </div>
  );
}
