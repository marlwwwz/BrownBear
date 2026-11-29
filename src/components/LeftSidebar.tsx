import {
  Briefcase,
  ChevronsUp,
  Crosshair,
  FileText,
  Play,
  Settings,
  Tv,
  Volume2,
} from 'lucide-react';
import type { AppView } from '../types';
import { BrownBearLogo } from './BrandAssets';

interface LeftSidebarProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  onOpenSettings: () => void;
}

const NAV_ITEMS: Array<{
  id: AppView;
  label: string;
  icon: typeof Play;
  badge?: string;
  ribbon?: string;
}> = [
  { id: 'home', label: 'Главная', icon: Play },
  { id: 'cases', label: 'Кейсы', icon: Briefcase },
  { id: 'duels', label: 'PvP Дуэли', icon: Crosshair },
  { id: 'upgrader', label: 'Апгрейдер', icon: ChevronsUp, badge: 'UPDATED' },
  { id: 'contracts', label: 'Контракты', icon: FileText },
  { id: 'rewards', label: 'Награды', icon: Tv, ribbon: 'BEAR' },
];

export function LeftSidebar({ activeView, onNavigate, onOpenSettings }: LeftSidebarProps) {
  return (
    <>
      {/* Desktop Left Navigation Rail (SkinBro 72px obsidian rail) */}
      <aside
        aria-label="Основная навигация"
        className="hidden md:flex flex-col items-center w-[72px] shrink-0 bg-[#1c1e24]/92 backdrop-blur-xl border-r border-white/[0.06] select-none z-30 h-screen sticky top-0"
      >
        <div className="w-full h-[64px] border-b border-white/[0.06] flex items-center justify-center mb-4">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            aria-label="BROWNBEAR Главная"
            className="flex flex-col items-center group cursor-pointer focus-visible:outline-2 focus-visible:outline-[#2ea066] rounded-[2px] px-1 py-0.5 hover:scale-105 transition-transform"
          >
            <BrownBearLogo />
          </button>
        </div>

        <nav className="flex-1 flex flex-col items-center gap-3.5 w-full px-2">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                aria-label={item.label}
                aria-current={active ? 'page' : undefined}
                title={item.label}
                className={`relative w-full h-11 rounded-[2px] flex items-center justify-center transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-[#2ea066] ${
                  active
                    ? 'text-white bg-white/[0.06] before:absolute before:left-0 before:inset-y-2 before:w-[2px] before:bg-white'
                    : 'text-[#8e95a2] hover:text-white hover:bg-white/[0.04]'
                }`}
              >
                {item.badge && (
                  <span className="absolute -top-2 px-1.5 py-[1px] rounded-[2px] text-[8px] font-extrabold tracking-wider bg-[#ea580c] text-white leading-tight shadow">
                    {item.badge}
                  </span>
                )}
                {item.ribbon && (
                  <span className="pointer-events-none absolute -left-1 -bottom-1 -rotate-12 px-1.5 py-[1px] rounded-[2px] bg-[#d93829] text-[8px] font-extrabold tracking-widest text-white shadow-md z-10">
                    {item.ribbon}
                  </span>
                )}
                {item.id === 'home' ? (
                  <span
                    className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
                      active
                        ? 'bg-[#e5e9f0] text-[#181a1f] shadow-[0_0_16px_rgba(255,255,255,0.2)]'
                        : 'bg-white/[0.09] text-slate-300'
                    }`}
                  >
                    <Icon className="w-4 h-4 fill-current ml-0.5" />
                  </span>
                ) : (
                  <Icon className={`w-5 h-5 ${active ? 'text-white' : ''}`} />
                )}
              </button>
            );
          })}
        </nav>

        <div className="py-3 border-t border-white/[0.06] w-full px-2 flex flex-col items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('profile')}
            aria-label="Профиль и инвентарь"
            title="Профиль и инвентарь"
            className={`w-full h-11 rounded-[2px] flex items-center justify-center transition-colors cursor-pointer ${
              activeView === 'profile'
                ? 'bg-white/[0.08] text-white'
                : 'text-[#8e95a2] hover:text-white hover:bg-white/[0.04]'
            }`}
          >
            <Settings className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Быстрые настройки звука и языка"
            title="Звук и язык"
            className="w-full h-9 rounded-[2px] flex items-center justify-center text-[#8e95a2] hover:text-white hover:bg-white/[0.04] transition-colors cursor-pointer"
          >
            <Volume2 className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* Mobile Bottom Navigation Bar (<15% viewport height) */}
      <nav
        aria-label="Мобильная навигация"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-14 bg-[#191b20]/95 backdrop-blur-md border-t border-white/[0.08] flex items-center justify-around px-1"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              aria-label={item.label}
              className={`flex flex-col items-center justify-center min-w-[44px] min-h-[44px] px-1.5 rounded-[2px] transition-colors ${
                active ? 'text-[#34a86e]' : 'text-[#8e95a2] hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="text-[10px] mt-0.5 whitespace-nowrap">{item.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => onNavigate('profile')}
          aria-label="Профиль"
          className={`flex flex-col items-center justify-center min-w-[44px] min-h-[44px] px-1.5 rounded-[2px] transition-colors ${
            activeView === 'profile' ? 'text-[#34a86e]' : 'text-[#8e95a2] hover:text-white'
          }`}
        >
          <Settings className="w-4 h-4" />
          <span className="text-[10px] mt-0.5 whitespace-nowrap">Профиль</span>
        </button>
      </nav>
    </>
  );
}
