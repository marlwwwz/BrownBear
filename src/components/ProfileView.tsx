import { useMemo, useState } from 'react';
import {
  Award,
  Check,
  ChevronLeft,
  ChevronRight,
  Coins,
  ExternalLink,
  LogOut,
  Plus,
  ShieldCheck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { UserProfile, UserSettings } from '../types';
import { calculateLevelInfo, RARITY_META } from '../lib/gameRules';
import { WeaponArtwork } from './WeaponArtwork';
import { useSoundEffects } from '../hooks/useSoundEffects';
import { BearCoinIcon, WeaponSilhouette } from './BrandAssets';

interface ProfileViewProps {
  user: UserProfile | null;
  onRequireAuth: () => void;
  onLogout: () => void;
  onSellItemsApi: (instanceIds: string[]) => Promise<void>;
  onUpdateSettingsApi: (patch: Partial<UserSettings>) => Promise<void>;
}

export function ProfileView({
  user,
  onRequireAuth,
  onLogout,
  onSellItemsApi,
  onUpdateSettingsApi,
}: ProfileViewProps) {
  const [tab, setTab] = useState<'inventory' | 'profile' | 'history' | 'settings' | 'verification'>(
    'inventory'
  );
  const [settingsSubTab, setSettingsSubTab] = useState<'main' | 'faceit' | 'premier'>('main');
  const [onlyExpensive, setOnlyExpensive] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [bestPage, setBestPage] = useState(0);

  const [tradeUrl, setTradeUrl] = useState(user?.settings.tradeUrl ?? '');
  const [faceitNick, setFaceitNick] = useState(user?.settings.faceitNickname ?? '');
  const [premierAuth, setPremierAuth] = useState(user?.settings.premierAuthCode ?? '');
  const [premierMatch, setPremierMatch] = useState(user?.settings.premierMatchCode ?? '');

  const levelInfo = useMemo(() => calculateLevelInfo(user?.xp ?? 0), [user?.xp]);
  const { setSoundEnabledState, triggerSound } = useSoundEffects();

  if (!user) {
    return (
      <div className="p-6 max-w-xl mx-auto mt-12 bb-glass-panel rounded-[2px] text-center space-y-4 relative z-10">
        <h1 className="font-display text-2xl font-bold text-white uppercase">Профиль Steam</h1>
        <p className="text-xs text-slate-300">
          Авторизуйтесь через Steam для доступа к инвентарю, истории открытий и настройкам.
        </p>
        <button
          type="button"
          onClick={onRequireAuth}
          className="bb-btn-emerald px-6 py-2.5 rounded-[2px] text-white text-xs font-bold uppercase tracking-wider cursor-pointer"
        >
          Войти через Steam
        </button>
      </div>
    );
  }

  const displayedInventory = onlyExpensive
    ? [...user.inventory].sort((a, b) => b.price - a.price)
    : user.inventory;

  const selectedSellSum = user.inventory
    .filter((i) => selectedIds.includes(i.instanceId))
    .reduce((s, i) => s + i.price, 0);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSellSelected = async () => {
    const ids = selectedIds.length > 0 ? selectedIds : user.inventory.map((i) => i.instanceId);
    if (ids.length === 0) return;
    await onSellItemsApi(ids);
    setSelectedIds([]);
  };

  const saveSettingsPatch = async (patch: Partial<UserSettings>, msg = 'Настройки сохранены') => {
    setSaving(true);
    setSavedNotice(null);
    try {
      await onUpdateSettingsApi(patch);
      setSavedNotice(msg);
      setTimeout(() => setSavedNotice(null), 2500);
    } finally {
      setSaving(false);
    }
  };

  const sortedBest = [...user.inventory].sort((a, b) => b.price - a.price);
  const pageSize = 21;
  const maxPage = Math.max(0, Math.ceil(sortedBest.length / pageSize) - 1);
  const currentBestItems = sortedBest.slice(bestPage * pageSize, bestPage * pageSize + pageSize);

  return (
    <div className="p-4 md:p-6 pb-20 md:pb-8 max-w-[1140px] mx-auto space-y-5 relative z-10">
      {/* Centered Top Tabs (SkinBro Profile Header) */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] pb-2">
        <div className="flex flex-wrap items-center gap-6 mx-auto md:mx-0">
          {(
            [
              { id: 'inventory', label: `Инвентарь (${user.inventory.length})` },
              { id: 'profile', label: 'Профиль' },
              { id: 'settings', label: 'Настройки' },
              { id: 'verification', label: 'Верификация' },
              { id: 'history', label: `История (${user.history.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`text-sm font-semibold pb-2 border-b-2 transition-colors cursor-pointer ${
                tab === t.id
                  ? 'border-white text-white'
                  : 'border-transparent text-slate-400 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="px-3 py-1.5 rounded-[2px] bg-[#262a32] hover:bg-red-500/20 text-xs text-slate-300 hover:text-red-200 flex items-center gap-1.5 cursor-pointer border border-white/[0.06]"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Выйти</span>
        </button>
      </div>

      {savedNotice && (
        <div className="p-3 rounded-[2px] bg-[#26935d]/20 border border-[#30b071]/50 text-xs text-[#6ee7b7] flex items-center gap-2">
          <Check className="w-4 h-4" />
          <span>{savedNotice}</span>
        </div>
      )}

      {/* TAB: Inventory */}
      {tab === 'inventory' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="font-display text-[26px] font-bold tracking-wider text-white uppercase leading-none">
              ИНВЕНТАРЬ
            </h1>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setOnlyExpensive((v) => !v)}
                className={`px-3 py-2 rounded-[2px] border text-xs font-bold uppercase flex items-center gap-2 cursor-pointer ${
                  onlyExpensive
                    ? 'bg-[#26935d] border-[#30b071] text-white'
                    : 'bg-[#242830] border-white/[0.08] text-slate-300'
                }`}
              >
                <span>Дорогие</span>
              </button>
              <button
                type="button"
                onClick={handleSellSelected}
                disabled={user.inventory.length === 0}
                className="bb-btn-emerald px-4 py-2 rounded-[2px] disabled:opacity-45 text-white text-xs font-bold uppercase flex items-center gap-1.5 cursor-pointer"
              >
                <Coins className="w-3.5 h-3.5" />
                <span>
                  {selectedIds.length > 0
                    ? `Продать (${selectedSellSum.toLocaleString('ru-RU')})`
                    : 'Продать'}
                </span>
              </button>
            </div>
          </div>

          {displayedInventory.length === 0 ? (
            <div className="bb-glass-panel rounded-[2px] p-10 text-center text-sm text-slate-400">
              Ваш инвентарь пуст. Откройте кейсы или сыграйте в дуэли!
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
              {displayedInventory.map((item) => {
                const selected = selectedIds.includes(item.instanceId);
                const rarityColor = RARITY_META[item.rarity].color;
                return (
                  <button
                    key={item.instanceId}
                    type="button"
                    onClick={() => toggleSelect(item.instanceId)}
                    className={`bb-skin-tile rounded-[2px] p-3 text-left relative overflow-hidden cursor-pointer ${
                      selected ? 'ring-1 ring-[#30b071]' : ''
                    }`}
                    style={{ borderBottom: `3px solid ${rarityColor}` }}
                  >
                    <div
                      className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 opacity-25"
                      style={{
                        background: `radial-gradient(ellipse at 50% 100%, ${rarityColor}66 0%, transparent 72%)`,
                      }}
                    />
                    <div className="font-mono-num text-[11px] font-bold text-[#34a86e] mb-1 inline-flex items-center gap-1 relative z-10">
                      <span>{item.price.toLocaleString('ru-RU')}</span>
                      <BearCoinIcon className="w-3 h-3" />
                    </div>
                    <div className="h-20 mb-2 flex items-center justify-center relative z-10">
                      <WeaponArtwork
                        imageUrl={item.imageUrl}
                        weapon={item.weapon}
                        skinName={item.skinName}
                        category={item.category}
                        rarity={item.rarity}
                        accentColor={item.accentColor}
                        secondaryColor={item.secondaryColor}
                      />
                    </div>
                    <div className="text-[11px] text-slate-400 truncate relative z-10">
                      {item.statTrak ? 'StatTrak™ ' : ''}
                      {item.weapon}
                    </div>
                    <div className="text-xs font-bold text-white truncate relative z-10">
                      {item.skinName} [{item.wear}]
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB: Profile (Full-body CT Operator + Side Badges + 7-Col Trophy Wall + 8 Stats) */}
      {tab === 'profile' && (
        <section className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            {/* Left CT Operator Showcase */}
            <div className="lg:col-span-4 bb-glass-panel rounded-[2px] p-4 flex gap-3 items-stretch relative overflow-hidden">
              <div className="flex flex-col gap-2 w-12 shrink-0 z-10">
                <div
                  title={`Уровень ${levelInfo.level}`}
                  className="w-12 h-12 rounded-[2px] bg-[#191b20] border border-white/10 flex flex-col items-center justify-center text-[#f59e0b]"
                >
                  <Award className="w-5 h-5" />
                  <span className="text-[9px] font-mono-num font-bold text-white">
                    {levelInfo.level}
                  </span>
                </div>
                <div
                  title={levelInfo.title}
                  className="w-12 h-12 rounded-[2px] bg-[#191b20] border border-white/10 flex items-center justify-center text-[#34a86e]"
                >
                  <ShieldCheck className="w-5 h-5" />
                </div>
              </div>

              <div className="flex-1 flex flex-col items-center justify-between text-center">
                <div className="relative w-full h-[290px] flex items-center justify-center overflow-hidden rounded-[2px]">
                  <img
                    src="/src/assets/images/operator_ct_profile_1795779351766.jpg"
                    alt="Оперативник КТ"
                    className="h-full w-full object-cover object-top"
                    style={{
                      WebkitMaskImage:
                        'radial-gradient(ellipse 74% 86% at 50% 48%, #000 58%, transparent 100%)',
                      maskImage:
                        'radial-gradient(ellipse 74% 86% at 50% 48%, #000 58%, transparent 100%)',
                    }}
                  />
                </div>
                <div className="mt-2">
                  <div className="text-base font-bold text-white">{user.name}</div>
                  <div className="font-mono-num text-[11px] text-slate-400">
                    ID: {user.steamId}
                  </div>
                </div>
              </div>
            </div>

            {/* Right 7-Column Best Items Trophy Grid */}
            <div className="lg:col-span-8 bb-glass-panel rounded-[2px] p-4 flex flex-col justify-between space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-200">
                  ЛУЧШИЕ ПРЕДМЕТЫ
                </h2>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setBestPage((p) => Math.max(0, p - 1))}
                    disabled={bestPage === 0}
                    aria-label="Предыдущие предметы"
                    className="w-7 h-7 rounded-[2px] bg-[#2c3038] disabled:opacity-40 text-white flex items-center justify-center cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setBestPage((p) => Math.min(maxPage, p + 1))}
                    disabled={bestPage >= maxPage}
                    aria-label="Следующие предметы"
                    className="w-7 h-7 rounded-[2px] bg-[#2c3038] disabled:opacity-40 text-white flex items-center justify-center cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-7 gap-2 flex-1">
                {Array.from({ length: 21 }).map((_, idx) => {
                  const item = currentBestItems[idx];
                  if (item) {
                    const rarityColor = RARITY_META[item.rarity].color;
                    return (
                      <div
                        key={item.instanceId}
                        className="bb-skin-tile rounded-[2px] p-2 flex flex-col justify-between relative overflow-hidden"
                        style={{ borderBottom: `2px solid ${rarityColor}` }}
                      >
                        <div className="font-mono-num text-[10px] font-bold text-white flex items-center justify-between gap-1">
                          <span className="truncate">{item.price.toLocaleString('ru-RU')}</span>
                          <BearCoinIcon className="w-2.5 h-2.5 shrink-0" />
                        </div>
                        <div className="h-12 my-1 flex items-center justify-center">
                          <WeaponArtwork
                            imageUrl={item.imageUrl}
                            weapon={item.weapon}
                            skinName={item.skinName}
                            category={item.category}
                            rarity={item.rarity}
                            accentColor={item.accentColor}
                            secondaryColor={item.secondaryColor}
                          />
                        </div>
                        <div>
                          <div className="text-[9px] text-slate-300 truncate">{item.weapon}</div>
                          <div className="text-[10px] font-semibold text-white truncate">
                            {item.skinName} [{item.wear}]
                          </div>
                        </div>
                      </div>
                    );
                  }
                  return (
                    <div
                      key={`empty_${idx}`}
                      className="bb-slot-recessed rounded-[2px] p-2 flex flex-col items-center justify-center opacity-50 min-h-[96px]"
                    >
                      <WeaponSilhouette className="w-14 h-7" />
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 8-Stat Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
            {[
              { label: 'Открыто кейсов', val: user.stats.casesOpened },
              { label: 'Контрактов', val: user.stats.contractsRun },
              { label: 'Перекрашено', val: 0 },
              { label: 'Сражений', val: user.stats.duelsPlayed },
              { label: 'Матчей сыграно', val: user.stats.duelsPlayed },
              { label: 'Ты бро', val: `${user.daysJoined} дн.` },
              { label: 'Выведено', val: user.stats.withdrawn },
              { label: 'Улучшений', val: user.stats.upgradesWon },
            ].map((st) => (
              <div
                key={st.label}
                className="bb-glass-panel rounded-[2px] p-3 text-center"
              >
                <div className="text-[11px] text-slate-400 truncate">{st.label}</div>
                <div className="font-mono-num text-lg font-bold text-white mt-1">{st.val}</div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* TAB: Case & Action History */}
      {tab === 'history' && (
        <section className="bb-glass-panel rounded-[2px] overflow-hidden">
          {user.history.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-400">
              История пока пуста. Откройте кейс, сделайте апгрейд или сыграйте в PvP-дуэль!
            </div>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {user.history.map((h) => (
                <div key={h.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div>
                    <div className="font-bold text-white">{h.title}</div>
                    <div className="font-mono-num text-[11px] text-slate-400 mt-0.5">
                      {new Date(h.timestamp).toLocaleString('ru-RU')}
                    </div>
                  </div>
                  <div className="flex items-center gap-4 font-mono-num">
                    <span className="text-slate-400 inline-flex items-center gap-1">
                      <span>Расход: {h.spent.toLocaleString('ru-RU')}</span>
                      <BearCoinIcon className="w-3 h-3" />
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 ${
                        h.success ? 'text-[#34a86e] font-bold' : 'text-red-400'
                      }`}
                    >
                      <span>Итог: {h.wonValue.toLocaleString('ru-RU')}</span>
                      <BearCoinIcon className="w-3 h-3" />
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB: Settings */}
      {tab === 'settings' && (
        <section className="bb-glass-panel rounded-[2px] p-5 space-y-5">
          <div className="flex gap-6 border-b border-white/[0.06] pb-2">
            {(
              [
                { id: 'main', label: 'Настройки' },
                { id: 'faceit', label: 'Faceit' },
                { id: 'premier', label: 'Premier' },
              ] as const
            ).map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSettingsSubTab(s.id)}
                className={`text-xs font-bold pb-1.5 border-b-2 cursor-pointer ${
                  settingsSubTab === s.id
                    ? 'border-white text-white'
                    : 'border-transparent text-slate-400'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          {settingsSubTab === 'main' && (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-center pb-3 border-b border-white/[0.06]">
                <label className="font-semibold text-slate-300">Трейд-ссылка</label>
                <div className="md:col-span-2 flex gap-2">
                  <input
                    type="text"
                    value={tradeUrl}
                    onChange={(e) => setTradeUrl(e.target.value)}
                    placeholder="Введите трейд-ссылку"
                    className="flex-1 px-3 py-2 rounded-[2px] bb-input"
                  />
                  <a
                    href="https://steamcommunity.com/my/tradeoffers/privacy#trade_offer_access_url"
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-2 rounded-[2px] bg-[#2c3038] text-slate-200 flex items-center gap-1 whitespace-nowrap font-semibold"
                  >
                    ГДЕ ПОЛУЧИТЬ? <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-center pb-3 border-b border-white/[0.06]">
                <span className="font-semibold text-slate-300">Приватность профиля Steam</span>
                <div className="md:col-span-2 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => saveSettingsPatch({ steamPrivacy: 'private' })}
                    className={`py-2 rounded-[2px] font-semibold cursor-pointer ${
                      user.settings.steamPrivacy === 'private'
                        ? 'bg-[#26935d] text-white'
                        : 'bg-[#1a1c21] text-slate-400'
                    }`}
                  >
                    Приватный
                  </button>
                  <button
                    type="button"
                    onClick={() => saveSettingsPatch({ steamPrivacy: 'public' })}
                    className={`py-2 rounded-[2px] font-semibold cursor-pointer ${
                      user.settings.steamPrivacy === 'public'
                        ? 'bg-[#26935d] text-white'
                        : 'bg-[#1a1c21] text-slate-400'
                    }`}
                  >
                    Публичный
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-center pb-3 border-b border-white/[0.06]">
                <span className="font-semibold text-slate-300">Стример мод</span>
                <div className="md:col-span-2 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => saveSettingsPatch({ streamerMode: true })}
                    className={`py-2 rounded-[2px] font-semibold cursor-pointer ${
                      user.settings.streamerMode
                        ? 'bg-[#26935d] text-white'
                        : 'bg-[#1a1c21] text-slate-400'
                    }`}
                  >
                    Включён
                  </button>
                  <button
                    type="button"
                    onClick={() => saveSettingsPatch({ streamerMode: false })}
                    className={`py-2 rounded-[2px] font-semibold cursor-pointer ${
                      !user.settings.streamerMode
                        ? 'bg-[#343842] text-white'
                        : 'bg-[#1a1c21] text-slate-400'
                    }`}
                  >
                    Выключен
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-center pb-3 border-b border-white/[0.06]">
                <span className="font-semibold text-slate-300 flex items-center gap-2">
                  {user.settings.soundEnabled ? (
                    <Volume2 className="w-4 h-4 text-[#34a86e]" />
                  ) : (
                    <VolumeX className="w-4 h-4 text-slate-400" />
                  )}
                  <span>Звуковые эффекты</span>
                </span>
                <div className="md:col-span-2 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    aria-pressed={user.settings.soundEnabled}
                    onClick={() => {
                      setSoundEnabledState(true);
                      triggerSound('coin');
                      void saveSettingsPatch({ soundEnabled: true }, 'Звуковые эффекты включены');
                    }}
                    className={`py-2 rounded-[2px] font-semibold cursor-pointer ${
                      user.settings.soundEnabled
                        ? 'bg-[#26935d] text-white'
                        : 'bg-[#1a1c21] text-slate-400'
                    }`}
                  >
                    Включены
                  </button>
                  <button
                    type="button"
                    aria-pressed={!user.settings.soundEnabled}
                    onClick={() => {
                      setSoundEnabledState(false);
                      void saveSettingsPatch({ soundEnabled: false }, 'Звуковые эффекты отключены');
                    }}
                    className={`py-2 rounded-[2px] font-semibold cursor-pointer ${
                      !user.settings.soundEnabled
                        ? 'bg-[#343842] text-white'
                        : 'bg-[#1a1c21] text-slate-400'
                    }`}
                  >
                    Выключены
                  </button>
                </div>
              </div>

              <button
                type="button"
                disabled={saving}
                onClick={() => saveSettingsPatch({ tradeUrl })}
                className="bb-btn-emerald px-5 py-2.5 rounded-[2px] text-white font-bold uppercase cursor-pointer"
              >
                СОХРАНИТЬ
              </button>
            </div>
          )}

          {settingsSubTab === 'faceit' && (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {[
                  { step: 1, text: 'Авторизуйтесь в аккаунт Faceit и перейдите в профиль игрока.' },
                  { step: 2, text: 'Скопируйте ваш точный никнейм Faceit.' },
                  { step: 3, text: 'Введите никнейм ниже для учета матчей CS2.' },
                ].map((card) => (
                  <div
                    key={card.step}
                    className="p-3.5 rounded-[2px] bg-[#191b20] border border-white/[0.06] space-y-1.5"
                  >
                    <div className="font-mono-num text-[#34a86e] font-bold">Шаг {card.step}</div>
                    <p className="text-slate-300 leading-relaxed">{card.text}</p>
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={faceitNick}
                  onChange={(e) => setFaceitNick(e.target.value)}
                  placeholder="Ваш никнейм Faceit"
                  className="flex-1 min-w-[200px] px-3 py-2 rounded-[2px] bb-input"
                />
                <button
                  type="button"
                  onClick={() => saveSettingsPatch({ faceitNickname: faceitNick }, 'Faceit привязан')}
                  className="bb-btn-emerald px-4 py-2 rounded-[2px] text-white font-bold cursor-pointer"
                >
                  Я вступил · Сохранить
                </button>
              </div>
            </div>
          )}

          {settingsSubTab === 'premier' && (
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {[
                  { step: 1, text: 'Откройте help.steampowered.com → Игровая статистика CS2.' },
                  { step: 2, text: 'Скопируйте Authentication Code (XXXX-XXXXX-XXXX).' },
                  { step: 3, text: 'Вставьте код последнего матча для верификации Premier.' },
                ].map((card) => (
                  <div
                    key={card.step}
                    className="p-3.5 rounded-[2px] bg-[#191b20] border border-white/[0.06] space-y-1.5"
                  >
                    <div className="font-mono-num text-[#34a86e] font-bold">Шаг {card.step}</div>
                    <p className="text-slate-300 leading-relaxed">{card.text}</p>
                  </div>
                ))}
              </div>
              <input
                type="text"
                value={premierAuth}
                onChange={(e) => setPremierAuth(e.target.value)}
                placeholder="XXXX-XXXXX-XXXX"
                className="w-full px-3 py-2 rounded-[2px] bb-input font-mono-num"
              />
              <input
                type="text"
                value={premierMatch}
                onChange={(e) => setPremierMatch(e.target.value)}
                placeholder="CSGO-XXXXX-XXXXX-XXXXX-XXXXX-XXXXX"
                className="w-full px-3 py-2 rounded-[2px] bb-input font-mono-num"
              />
              <button
                type="button"
                onClick={() =>
                  saveSettingsPatch(
                    { premierAuthCode: premierAuth, premierMatchCode: premierMatch },
                    'Коды Premier сохранены'
                  )
                }
                className="bb-btn-emerald px-4 py-2 rounded-[2px] text-white font-bold cursor-pointer"
              >
                СОХРАНИТЬ
              </button>
            </div>
          )}
        </section>
      )}

      {/* TAB: Verification */}
      {tab === 'verification' && (
        <section className="bb-glass-panel rounded-[2px] p-5 space-y-3">
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#34a86e]" />
              <span>Верификация</span>
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Пройдите верификацию и получите доступ к бонусам и ограниченным функциям сайта
            </p>
          </div>
          {[1, 2, 3, 4].map((lvl) => {
            const passed = user.settings.verificationLevel >= lvl;
            return (
              <div
                key={lvl}
                className="p-3.5 rounded-[2px] bg-[#191b20] border border-white/[0.06] flex items-center justify-between text-xs"
              >
                <span className="font-semibold text-white">Уровень {lvl}</span>
                {passed ? (
                  <span className="text-[#34a86e] font-bold">Подтверждён</span>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      saveSettingsPatch(
                        { verificationLevel: lvl },
                        `Верификация уровня ${lvl} пройдена`
                      )
                    }
                    className="px-3 py-1.5 rounded-[2px] bg-[#2c3038] hover:bg-[#26935d] text-amber-300 hover:text-white font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>Требуется верификация</span>
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </section>
      )}
    </div>
  );
}
