import { useState } from 'react';
import { Bell, ChevronRight, Crown, Crosshair, Plus, Sparkles } from 'lucide-react';
import type { LiveDropEvent, UserProfile } from '../types';
import { calculateLevelInfo, RARITY_META } from '../lib/gameRules';
import { WeaponArtwork } from './WeaponArtwork';
import { BearCoinIcon, ChickenCoinIcon } from './BrandAssets';
import { AnimatedBalance } from './AnimatedBalance';

interface RightFeedSidebarProps {
  user: UserProfile | null;
  liveDrops: LiveDropEvent[];
  onOpenDeposit: () => void;
  onOpenAuth: () => void;
  onOpenLeaderboard: () => void;
  onOpenProfile: () => void;
}

export function RightFeedSidebar({
  user,
  liveDrops,
  onOpenDeposit,
  onOpenAuth,
  onOpenLeaderboard,
  onOpenProfile,
}: RightFeedSidebarProps) {
  const [tab, setTab] = useState<'live' | 'top' | 'notifications'>('live');
  const levelInfo = user ? calculateLevelInfo(user.xp) : null;

  const displayedDrops =
    tab === 'top'
      ? [...liveDrops].sort((a, b) => b.price - a.price).slice(0, 15)
      : liveDrops.slice(0, 18);

  return (
    <aside
      aria-label="Профиль и лента дропов"
      className="hidden lg:flex flex-col w-[264px] shrink-0 bg-[#1f2228]/94 backdrop-blur-xl border-l border-white/[0.06] h-screen sticky top-0 select-none z-20"
    >
      {/* Top User Balance / Auth Card (SkinBro 64px Header) */}
      <div className="px-3 h-[64px] flex items-center border-b border-white/[0.06]">
        {user ? (
          <div className="flex items-center justify-between gap-2 w-full">
            <button
              type="button"
              onClick={onOpenProfile}
              className="flex items-center gap-2.5 min-w-0 text-left group cursor-pointer"
              aria-label={`Профиль ${user.name}`}
            >
              <img
                src={user.avatar}
                alt={user.name}
                referrerPolicy="no-referrer"
                className="w-10 h-10 rounded-[2px] object-cover border border-white/15 shrink-0"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 font-mono-num text-[14px] font-bold text-white group-hover:text-[#34a86e] transition-colors leading-tight">
                  <AnimatedBalance value={user.balance} />
                  <BearCoinIcon className="w-3.5 h-3.5" />
                </div>
                <div className="flex items-center gap-1.5 text-[11px] font-mono-num text-slate-300 mt-0.5 leading-tight">
                  <span>{user.chickensCurrency}</span>
                  <ChickenCoinIcon className="w-3.5 h-3.5" />
                  <span className="text-slate-500">·</span>
                  <span className="text-slate-400">Ур.{levelInfo?.level}</span>
                </div>
              </div>
            </button>
            <button
              type="button"
              onClick={onOpenDeposit}
              aria-label="Пополнить баланс"
              title="Пополнить баланс"
              className="w-9 h-9 rounded-[2px] bg-[#2f343d] hover:bg-[#26935d] text-white flex items-center justify-center transition-colors shrink-0 cursor-pointer border border-white/[0.08]"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onOpenAuth}
            className="w-full py-2.5 px-3 rounded-[2px] bb-btn-emerald text-white text-xs font-bold uppercase tracking-wider cursor-pointer"
          >
            Войти через Steam
          </button>
        )}
      </div>

      {/* Leaderboard Link Bar */}
      <button
        type="button"
        onClick={onOpenLeaderboard}
        className="flex items-center justify-between px-3.5 py-2.5 border-b border-white/[0.06] bg-[#262a31]/85 hover:bg-[#2f343d] transition-colors text-xs font-semibold text-slate-200 cursor-pointer"
      >
        <span className="flex items-center gap-2">
          <Crown className="w-4 h-4 text-slate-300" />
          <span>Гонка лидеров</span>
        </span>
        <ChevronRight className="w-4 h-4 text-slate-400" />
      </button>

      {/* Feed Tabs */}
      <div className="grid grid-cols-3 border-b border-white/[0.06] bg-[#21242b]">
        <button
          type="button"
          onClick={() => setTab('live')}
          aria-label="Лента дропов"
          className={`py-2.5 flex items-center justify-center border-b-2 transition-colors cursor-pointer ${
            tab === 'live'
              ? 'border-white text-white bg-white/[0.03]'
              : 'border-transparent text-[#8e95a2] hover:text-slate-200'
          }`}
        >
          <Crosshair className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => setTab('top')}
          aria-label="Топ дропы"
          className={`py-2.5 flex items-center justify-center border-b-2 transition-colors cursor-pointer ${
            tab === 'top'
              ? 'border-white text-white bg-white/[0.03]'
              : 'border-transparent text-[#8e95a2] hover:text-slate-200'
          }`}
        >
          <Crown className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => setTab('notifications')}
          aria-label="Уведомления"
          className={`py-2.5 flex items-center justify-center relative border-b-2 transition-colors cursor-pointer ${
            tab === 'notifications'
              ? 'border-white text-white bg-white/[0.03]'
              : 'border-transparent text-[#8e95a2] hover:text-slate-200'
          }`}
        >
          <Bell className="w-4 h-4" />
          {user && user.notifications.length > 0 && (
            <span className="ml-1 text-[10px] font-mono-num text-slate-300">
              {user.notifications.length}
            </span>
          )}
        </button>
      </div>

      {/* Feed Content */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
        {tab === 'notifications' ? (
          user && user.notifications.length > 0 ? (
            user.notifications.slice(0, 20).map((n) => (
              <div
                key={n.id}
                className="p-2.5 rounded-[2px] bg-[#252931] border border-white/[0.06] text-xs space-y-1"
              >
                <div className="font-semibold text-white">{n.title}</div>
                <p className="text-slate-300 leading-relaxed text-[11px]">{n.message}</p>
                <div className="text-[10px] font-mono-num text-slate-500">
                  {new Date(n.timestamp).toLocaleTimeString('ru-RU', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </div>
              </div>
            ))
          ) : (
            <div className="text-center py-10 text-xs text-slate-500">Нет новых уведомлений</div>
          )
        ) : (
          displayedDrops.map((drop) => {
            const rarityInfo = RARITY_META[drop.rarity];
            return (
              <div
                key={drop.id}
                className="group flex items-center gap-2.5 p-1.5 rounded-[2px] bg-[#242830]/90 hover:bg-[#2c313b] border border-white/[0.045] transition-colors"
              >
                {/* SkinBro Signature Bright-Slate Metallic Thumbnail with 3px Left Rarity Strip */}
                <div
                  className="bb-feed-thumb w-[62px] h-[52px] rounded-[2px] shrink-0 p-1 relative overflow-hidden"
                  style={{ borderLeft: `3px solid ${rarityInfo.color}` }}
                >
                  <WeaponArtwork
                    imageUrl={drop.imageUrl}
                    weapon={drop.weapon}
                    skinName={drop.skinName}
                    category={drop.category}
                    rarity={drop.rarity}
                    accentColor={drop.accentColor}
                    secondaryColor={drop.secondaryColor}
                    className="w-full h-full drop-shadow-[0_4px_6px_rgba(0,0,0,0.45)]"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] text-[#9aa1ad] truncate leading-tight">
                    {drop.statTrak ? (
                      <span className="text-[#f59e0b] font-semibold">StatTrak™ </span>
                    ) : null}
                    {drop.weapon}
                  </div>
                  <div className="text-[11px] font-bold text-white truncate mt-0.5 leading-tight">
                    {drop.skinName}{' '}
                    <span className="font-semibold text-slate-300">[{drop.wear}]</span>
                  </div>
                  <div className="flex items-center justify-between mt-1 text-[10px] font-mono-num">
                    <span className="text-[#7e8694] truncate max-w-[85px]">{drop.userName}</span>
                    <span className="text-[#34a86e] font-semibold inline-flex items-center gap-1">
                      {drop.price.toLocaleString('ru-RU')}
                      <BearCoinIcon className="w-2.5 h-2.5" />
                    </span>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Level Perk Footer */}
      {levelInfo && (
        <div className="px-3 py-2 border-t border-white/[0.06] bg-[#191b20] text-[11px] text-slate-400 flex items-center justify-between">
          <span className="flex items-center gap-1.5 truncate">
            <Sparkles className="w-3.5 h-3.5 text-[#f59e0b] shrink-0" />
            <span className="truncate">{levelInfo.title}</span>
          </span>
          <span className="font-mono-num text-slate-300 shrink-0">
            +{levelInfo.upgradeLuckBonusPct}% апгрейд
          </span>
        </div>
      )}
    </aside>
  );
}
