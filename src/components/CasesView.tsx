import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  FastForward,
  PackageOpen,
  RotateCcw,
  Search,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Swords,
  Users,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type {
  AppView,
  CaseDefinition,
  InventoryItem,
  SiteStats,
  SkinDefinition,
} from '../types';
import { RARITY_META, shouldTriggerConfettiForCaseDrop } from '../lib/gameRules';
import { ThreeCaseStage } from './ThreeCaseStage';
import { WeaponArtwork } from './WeaponArtwork';
import { useSoundEffects } from '../hooks/useSoundEffects';
import { BearCoinIcon, CaseArtwork3D } from './BrandAssets';
import { getCaseCardImage } from '../data/caseAssets';

interface CasesViewProps {
  cases: CaseDefinition[];
  skins: SkinDefinition[];
  balance: number;
  selectedCaseId: string | null;
  siteStats?: SiteStats;
  onNavigate?: (view: AppView) => void;
  onSelectCase: (caseId: string | null) => void;
  onOpenCasesApi: (caseId: string, count: number) => Promise<InventoryItem[]>;
  onSellItemsApi: (instanceIds: string[]) => Promise<void>;
  onCelebrate: (accentColor: string, epic?: boolean) => void;
}

type OpeningPhase = 'preview' | 'shaking' | 'spinning' | 'reveal';

const WIN_INDEX = 38;
const STRIP_LENGTH = 46;

function getSkinFlavorText(weapon: string, rarity: InventoryItem['rarity']): string {
  if (rarity === 'gold') {
    return `${weapon} редчайшей категории — легендарный трофей арсенала BROWNBEAR с безупречной отделкой клинка.`;
  }
  if (rarity === 'covert') {
    return `${weapon} тайного качества: агрессивный кастомный паттерн и высокая ликвидность на торговой площадке Steam.`;
  }
  if (rarity === 'classified' || rarity === 'restricted') {
    return `Боевой скин ${weapon} с ярким покрытием корпуса — идеально подходит для коллекции или смелого апгрейда.`;
  }
  return `Проверенный образец ${weapon} из коллекции BROWNBEAR — используйте в контрактах обмена или улучшайте в апгрейдере.`;
}

export function CasesView({
  cases,
  skins,
  balance,
  selectedCaseId,
  siteStats,
  onNavigate,
  onSelectCase,
  onOpenCasesApi,
  onSellItemsApi,
  onCelebrate,
}: CasesViewProps) {
  const { triggerSound } = useSoundEffects();
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [query, setQuery] = useState('');
  const [onlyAffordable, setOnlyAffordable] = useState(false);

  const [openCount, setOpenCount] = useState(1);
  const [phase, setPhase] = useState<OpeningPhase>('preview');
  const [rouletteStrip, setRouletteStrip] = useState<SkinDefinition[]>([]);
  const [stripOffsetPx, setStripOffsetPx] = useState(0);
  const [miniOffsetPx, setMiniOffsetPx] = useState(0);
  const [wonItems, setWonItems] = useState<InventoryItem[]>([]);
  const [activeRevealIdx, setActiveRevealIdx] = useState(0);
  const [hoveredSkinId, setHoveredSkinId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sellToast, setSellToast] = useState<{ amount: number; count: number } | null>(null);

  const timersRef = useRef<number[]>([]);
  const pendingItemsRef = useRef<InventoryItem[]>([]);
  const reelContainerRef = useRef<HTMLDivElement | null>(null);
  const miniContainerRef = useRef<HTMLDivElement | null>(null);

  const clearAllTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => {
    return () => clearAllTimers();
  }, []);

  // Reset opening phase when switching cases
  useEffect(() => {
    clearAllTimers();
    pendingItemsRef.current = [];
    setPhase('preview');
    setRouletteStrip([]);
    setStripOffsetPx(0);
    setMiniOffsetPx(0);
    setWonItems([]);
    setActiveRevealIdx(0);
    setErrorMsg(null);
  }, [selectedCaseId]);

  const skinsById = useMemo(() => new Map(skins.map((s) => [s.id, s])), [skins]);

  const filteredCases = useMemo(() => {
    const min = minPrice ? Number(minPrice) : 0;
    const max = maxPrice ? Number(maxPrice) : Infinity;
    const q = query.trim().toLowerCase();
    return cases.filter((c) => {
      if (c.price < min || c.price > max) return false;
      if (onlyAffordable && c.price > balance) return false;
      if (q && !c.name.toLowerCase().includes(q) && !c.collection.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [cases, minPrice, maxPrice, query, onlyAffordable, balance]);

  const groupedCollections = useMemo(() => {
    const groups = new Map<string, CaseDefinition[]>();
    for (const c of filteredCases) {
      const list = groups.get(c.collection) ?? [];
      list.push(c);
      groups.set(c.collection, list);
    }
    return Array.from(groups.entries());
  }, [filteredCases]);

  const activeCase = useMemo(
    () => cases.find((c) => c.id === selectedCaseId) ?? null,
    [cases, selectedCaseId]
  );

  const finalizeReveal = (items: InventoryItem[]) => {
    clearAllTimers();
    setWonItems(items);
    setActiveRevealIdx(0);
    setPhase('reveal');
    const hasGoldOrCovert = items.some((it) => it.rarity === 'gold' || it.rarity === 'covert');
    const hasGood = items.some(
      (it) => it.rarity === 'restricted' || it.rarity === 'classified'
    );
    if (hasGoldOrCovert) {
      triggerSound('case_win_legendary', { isRare: true });
    } else if (hasGood) {
      triggerSound('case_win_good');
    } else {
      triggerSound('case_win_bad');
    }
    if (shouldTriggerConfettiForCaseDrop(items)) {
      const best = [...items].sort((a, b) => b.price - a.price)[0];
      onCelebrate(RARITY_META[best.rarity].color, hasGoldOrCovert);
    }
  };

  const handleOpenCase = async () => {
    if (!activeCase || phase === 'shaking' || phase === 'spinning') return;
    clearAllTimers();
    setErrorMsg(null);
    setWonItems([]);
    setActiveRevealIdx(0);

    try {
      const items = await onOpenCasesApi(activeCase.id, openCount);
      if (items.length === 0) return;

      pendingItemsRef.current = items;

      const casePool = activeCase.drops
        .map((d) => skinsById.get(d.skinId))
        .filter((s): s is SkinDefinition => Boolean(s));
      const bestDrop = [...items].sort((a, b) => b.price - a.price)[0];
      const winSkin = skinsById.get(bestDrop.skinId) ?? casePool[0];

      const strip: SkinDefinition[] = [];
      for (let i = 0; i < STRIP_LENGTH; i++) {
        if (i === WIN_INDEX) {
          strip.push(winSkin);
        } else {
          strip.push(casePool[Math.floor(Math.random() * casePool.length)]);
        }
      }

      setRouletteStrip(strip);
      setStripOffsetPx(0);
      setMiniOffsetPx(0);
      setPhase('shaking');
      triggerSound('case_open');

      const spinStartTimer = window.setTimeout(() => {
        setPhase('spinning');

        const tickIntervals = [
          90, 170, 260, 360, 480, 620, 790, 990, 1230, 1520, 1860, 2240, 2680,
        ];
        tickIntervals.forEach((ms, idx) => {
          const t = window.setTimeout(
            () => triggerSound('case_tick', { pitch: 600 + idx * 20 }),
            ms
          );
          timersRef.current.push(t);
        });

        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            const isMobile = window.innerWidth < 640;
            const cardW = isMobile ? 136 : 164;
            const gap = 12;
            const step = cardW + gap;
            const containerW = reelContainerRef.current?.clientWidth || (isMobile ? 340 : 920);
            const jitter = Math.random() * 44 - 22;
            const targetPx = Math.max(0, WIN_INDEX * step + cardW / 2 - containerW / 2 + jitter);
            setStripOffsetPx(targetPx);

            const miniCardW = 88;
            const miniGap = 8;
            const miniStep = miniCardW + miniGap;
            const miniW = miniContainerRef.current?.clientWidth || 472;
            const miniTarget = Math.max(0, WIN_INDEX * miniStep + miniCardW / 2 - miniW / 2);
            setMiniOffsetPx(miniTarget);
          });
        });

        const revealTimer = window.setTimeout(() => {
          finalizeReveal(pendingItemsRef.current);
        }, 3250);
        timersRef.current.push(revealTimer);
      }, 850);

      timersRef.current.push(spinStartTimer);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Не удалось открыть кейс');
      setPhase('preview');
    }
  };

  const handleSkipAnimation = () => {
    if (pendingItemsRef.current.length === 0) return;
    finalizeReveal(pendingItemsRef.current);
  };

  const handleSellWon = async () => {
    if (wonItems.length === 0) return;
    const total = Math.round(wonItems.reduce((s, i) => s + i.price, 0) * 100) / 100;
    const count = wonItems.length;
    await onSellItemsApi(wonItems.map((i) => i.instanceId));
    setWonItems([]);
    setRouletteStrip([]);
    setPhase('preview');
    setSellToast({ amount: total, count });
    const toastTimer = window.setTimeout(() => {
      setSellToast(null);
    }, 3600);
    timersRef.current.push(toastTimer);
  };

  const handleBackToCatalog = () => {
    clearAllTimers();
    pendingItemsRef.current = [];
    setWonItems([]);
    setRouletteStrip([]);
    setPhase('preview');
    onSelectCase(null);
  };

  if (activeCase) {
    const totalCost = activeCase.price * openCount;
    const totalWeight = activeCase.drops.reduce((s, d) => s + d.weight, 0);
    const bestWon = [...wonItems].sort((a, b) => b.price - a.price)[0];
    const showcaseItem = wonItems[activeRevealIdx] ?? bestWon ?? null;
    const totalWonValue = wonItems.reduce((s, i) => s + i.price, 0);

    // Phase 4: Full-Viewport 4K Win Reveal (matches Video 1 00:39-00:43 & 01:00-01:01)
    if (phase === 'reveal' && showcaseItem) {
      const rarityInfo = RARITY_META[showcaseItem.rarity];
      const wearMultipliers: Array<{ wear: string; mult: number }> = [
        { wear: 'FN', mult: 1.45 },
        { wear: 'MW', mult: 1.18 },
        { wear: 'FT', mult: 1.0 },
        { wear: 'WW', mult: 0.86 },
        { wear: 'BS', mult: 0.74 },
      ];
      const baseRefPrice = skinsById.get(showcaseItem.skinId)?.basePrice ?? showcaseItem.price;

      return (
        <div
          data-testid="case-win-reveal"
          className="relative min-h-[calc(100vh-3rem)] px-4 md:px-8 py-6 pb-20 md:pb-8 flex flex-col items-center justify-between overflow-hidden z-10"
        >
          {/* Radial Studio Rarity Glow & Slanted Monochrome BROWNBEAR Watermark */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden"
          >
            <div
              className="w-[620px] h-[620px] rounded-full opacity-35 blur-[80px]"
              style={{
                background: `radial-gradient(circle, ${rarityInfo.color}aa 0%, transparent 70%)`,
              }}
            />
            <div className="absolute inset-0 flex flex-col items-center justify-center -rotate-6 select-none opacity-[0.045]">
              <span className="font-display text-[110px] md:text-[180px] font-black tracking-[0.14em] text-white leading-none">
                BROWNBEAR
              </span>
              <span className="font-display text-[68px] md:text-[112px] font-black tracking-[0.28em] text-white leading-none mt-2">
                CS2 ARSENAL
              </span>
            </div>
          </div>

          {/* Top Large Centered Skin Title */}
          <motion.div
            initial={{ opacity: 0, y: -14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28 }}
            className="relative z-10 text-center space-y-1.5 pt-2"
          >
            <h1 className="font-display text-2xl sm:text-3xl md:text-4xl font-bold tracking-wide text-white uppercase drop-shadow-[0_4px_16px_rgba(0,0,0,0.85)]">
              {showcaseItem.statTrak ? (
                <span className="text-[#f59e0b] mr-2">StatTrak™</span>
              ) : null}
              {showcaseItem.weapon} | {showcaseItem.skinName}{' '}
              <span className="text-slate-300">[{showcaseItem.wear}]</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 flex items-center justify-center gap-2">
              <span>{activeCase.name}</span>
              <span>·</span>
              <span style={{ color: rarityInfo.color }} className="font-semibold">
                {rarityInfo.label}
              </span>
              <span>·</span>
              <span className="font-mono-num text-slate-400">Float {showcaseItem.floatValue}</span>
            </p>
          </motion.div>

          {/* Center Large Tilted Weapon Showcase */}
          <motion.div
            initial={{ opacity: 0, scale: 0.88 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ type: 'spring', stiffness: 220, damping: 20 }}
            className="relative z-10 w-full max-w-[660px] h-[240px] sm:h-[300px] md:h-[340px] flex items-center justify-center my-2"
          >
            <div
              className="pointer-events-none absolute w-[85%] h-[70%] rounded-full opacity-55 blur-2xl"
              style={{
                background: `radial-gradient(ellipse at 50% 50%, ${rarityInfo.color}66 0%, transparent 72%)`,
              }}
            />
            <div className="w-full h-full flex items-center justify-center bb-win-showcase-float">
              <WeaponArtwork
                imageUrl={showcaseItem.imageUrl}
                weapon={showcaseItem.weapon}
                skinName={showcaseItem.skinName}
                category={showcaseItem.category}
                rarity={showcaseItem.rarity}
                accentColor={showcaseItem.accentColor}
                secondaryColor={showcaseItem.secondaryColor}
                className="w-[88%] h-[88%] drop-shadow-[0_24px_38px_rgba(0,0,0,0.85)]"
              />
            </div>
          </motion.div>

          {/* Bottom Variant / Multi-Drop Selector Row + Flavor Text + CTAs */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.08 }}
            className="relative z-10 w-full max-w-[780px] flex flex-col items-center space-y-4"
          >
            {wonItems.length > 1 ? (
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                {wonItems.map((item, idx) => {
                  const selected = idx === activeRevealIdx;
                  const itemColor = RARITY_META[item.rarity].color;
                  return (
                    <button
                      key={item.instanceId}
                      type="button"
                      onClick={() => setActiveRevealIdx(idx)}
                      className={`bb-skin-tile px-3 py-2 rounded-[2px] flex items-center gap-2.5 cursor-pointer ${
                        selected ? 'ring-1 ring-white/70 bg-white/10' : 'opacity-75 hover:opacity-100'
                      }`}
                      style={{ borderBottom: `2px solid ${itemColor}` }}
                    >
                      <div className="w-12 h-8 shrink-0">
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
                      <div className="text-left text-[11px]">
                        <div className="font-bold text-white truncate max-w-[130px]">
                          {item.skinName} [{item.wear}]
                        </div>
                        <div className="font-mono-num text-[#34a86e] font-bold inline-flex items-center gap-1">
                          <span>{item.price.toLocaleString('ru-RU')}</span>
                          <BearCoinIcon className="w-3 h-3" />
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-center gap-2">
                {wearMultipliers.map((w) => {
                  const isCurrent = showcaseItem.wear === w.wear;
                  const approx = Math.round(
                    baseRefPrice * w.mult * (showcaseItem.statTrak ? 1.35 : 1)
                  );
                  return (
                    <div
                      key={w.wear}
                      className={`px-3 py-1.5 rounded-[2px] border text-[11px] font-mono-num flex items-center gap-1.5 ${
                        isCurrent
                          ? 'bg-[#2a313c]/95 border-[#30b071] text-white shadow-[0_0_14px_rgba(48,176,113,0.3)]'
                          : 'bg-[#1a1d23]/75 border-white/[0.07] text-slate-400'
                      }`}
                    >
                      <span className="font-bold">{w.wear}</span>
                      <span className={isCurrent ? 'text-[#34a86e] font-bold' : 'text-slate-300'}>
                        {(isCurrent ? showcaseItem.price : approx).toLocaleString('ru-RU')}
                      </span>
                      <BearCoinIcon className="w-3 h-3" />
                    </div>
                  );
                })}
              </div>
            )}

            <p className="text-xs text-slate-300/90 text-center max-w-[560px] leading-relaxed">
              {getSkinFlavorText(showcaseItem.weapon, showcaseItem.rarity)}
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={handleSellWon}
                className="bb-btn-emerald bb-cta-shine px-6 py-3 rounded-[2px] text-white text-xs font-bold uppercase tracking-wider inline-flex items-center gap-2 cursor-pointer"
              >
                <span>ПРОДАТЬ ЗА {totalWonValue.toLocaleString('ru-RU')}</span>
                <BearCoinIcon className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={handleOpenCase}
                className="px-5 py-3 rounded-[2px] bg-[#2a2f39] hover:bg-[#353b47] border border-white/15 text-white text-xs font-bold uppercase tracking-wider inline-flex items-center gap-2 cursor-pointer transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>ОТКРЫТЬ ЕЩЁ</span>
                <span className="font-mono-num text-[#34a86e] inline-flex items-center gap-1">
                  {totalCost.toLocaleString('ru-RU')}
                  <BearCoinIcon className="w-3 h-3" />
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setWonItems([]);
                  setRouletteStrip([]);
                  setPhase('preview');
                }}
                className="px-5 py-3 rounded-[2px] bg-[#1e222a]/90 hover:bg-[#2a2f39] border border-white/10 text-slate-200 text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors"
              >
                ВЕРНУТЬСЯ
              </button>
            </div>
          </motion.div>
        </div>
      );
    }

    const isAnimating = phase === 'shaking' || phase === 'spinning';

    return (
      <div className="p-4 md:p-6 pb-20 md:pb-8 max-w-[1080px] mx-auto space-y-5 relative z-10">
        {/* Header bar matching Video 1 (ОТКРЫТЬ КОНТЕЙНЕР) */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleBackToCatalog}
              aria-label="Вернуться к списку кейсов"
              className="w-9 h-9 rounded-[2px] bg-[#262a32]/90 hover:bg-[#323741] border border-white/10 flex items-center justify-center text-white cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h1 className="font-display text-2xl font-bold tracking-wide text-white uppercase drop-shadow leading-none">
                ОТКРЫТЬ КОНТЕЙНЕР
              </h1>
              <p className="text-xs text-slate-300 flex items-center gap-1.5 mt-1">
                <span>Открыть контейнер {activeCase.name}</span>
                <span>·</span>
                <span className="inline-flex items-center gap-1 font-mono-num text-white font-semibold">
                  {activeCase.price.toLocaleString('ru-RU')}
                  <BearCoinIcon className="w-3.5 h-3.5" />
                </span>
              </p>
            </div>
          </div>
        </div>

        {/* Stage Area: Phase 1 & 2 -> 3D Pallet Crate; Phase 3 -> Floating Cinema Roulette over Concentric Radar HUD */}
        <div className="relative">
          {phase !== 'spinning' ? (
            <ThreeCaseStage
              caseId={activeCase.id}
              caseName={activeCase.name}
              boxColor={activeCase.boxColor}
              emblemColor={activeCase.emblemColor}
              emblemLabel={activeCase.emblemLabel}
              phase={phase === 'shaking' ? 'opening' : 'preview'}
              wonRarityColor={bestWon ? RARITY_META[bestWon.rarity].color : undefined}
            />
          ) : (
            <div
              data-testid="cinema-roulette-stage"
              className="relative py-6 md:py-10 min-h-[340px] flex flex-col items-center justify-center overflow-hidden"
            >
              {/* Concentric Circular Radar Target Rings (Zero rectangular box wrapper) */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 flex items-center justify-center"
              >
                <div className="bb-radar-ring w-[210px] h-[210px] absolute" />
                <div className="bb-radar-ring w-[350px] h-[350px] absolute opacity-85" />
                <div className="bb-radar-ring w-[500px] h-[500px] absolute opacity-55" />
                <div className="w-[1px] h-[340px] bg-gradient-to-b from-transparent via-white/10 to-transparent absolute" />
              </div>

              {/* Main Floating Feathered Horizontal Roulette Strip */}
              <div
                ref={reelContainerRef}
                className="relative w-full overflow-hidden bb-roulette-mask py-4 z-20"
              >
                {/* Center Vertical Selector Pointer */}
                <div className="pointer-events-none absolute top-1 bottom-1 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center justify-between">
                  <div className="w-0 h-0 border-l-[7px] border-r-[7px] border-t-[9px] border-l-transparent border-r-transparent border-t-[#f59e0b] drop-shadow-[0_0_8px_#f59e0b]" />
                  <div className="w-[2px] flex-1 bg-gradient-to-b from-[#f59e0b] via-[#f59e0b]/80 to-[#f59e0b] shadow-[0_0_12px_rgba(245,158,11,0.85)]" />
                  <div className="w-0 h-0 border-l-[7px] border-r-[7px] border-b-[9px] border-l-transparent border-r-transparent border-b-[#f59e0b] drop-shadow-[0_0_8px_#f59e0b]" />
                </div>

                <div
                  className="flex items-center gap-3 transition-transform ease-[cubic-bezier(0.08,0.88,0.18,1)]"
                  style={{
                    transform: `translateX(-${stripOffsetPx}px)`,
                    transitionDuration: '3150ms',
                  }}
                >
                  {rouletteStrip.map((skin, idx) => {
                    const rarityInfo = RARITY_META[skin.rarity];
                    return (
                      <div
                        key={`${skin.id}_${idx}`}
                        className="bb-cinema-card w-[136px] h-[136px] sm:w-[164px] sm:h-[164px] shrink-0 rounded-[2px] p-3 flex flex-col justify-between relative overflow-hidden"
                      >
                        <div
                          className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 opacity-35"
                          style={{
                            background: `radial-gradient(ellipse at 50% 100%, ${rarityInfo.color}66 0%, transparent 72%)`,
                          }}
                        />
                        <div className="flex-1 flex items-center justify-center relative z-10">
                          <WeaponArtwork
                            imageUrl={skin.imageUrl}
                            weapon={skin.weapon}
                            skinName={skin.skinName}
                            category={skin.category}
                            rarity={skin.rarity}
                            accentColor={skin.accentColor}
                            secondaryColor={skin.secondaryColor}
                            className="w-full h-full max-h-[96px]"
                          />
                        </div>
                        <div className="relative z-10 text-left pt-1">
                          <div className="text-[10px] text-slate-300 truncate">{skin.weapon}</div>
                          <div className="text-xs font-bold text-white truncate">
                            {skin.skinName}
                          </div>
                        </div>
                        <div
                          className="absolute inset-x-0 bottom-0 h-[2px]"
                          style={{
                            backgroundColor: rarityInfo.color,
                            boxShadow: `0 0 12px ${rarityInfo.color}`,
                          }}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Synced 5-Card Mini Zoom Strip Directly Underneath */}
              <div
                ref={miniContainerRef}
                className="relative w-full max-w-[472px] overflow-hidden bb-mini-strip-mask mt-3 z-20"
              >
                <div
                  className="flex items-center gap-2 transition-transform ease-[cubic-bezier(0.08,0.88,0.18,1)]"
                  style={{
                    transform: `translateX(-${miniOffsetPx}px)`,
                    transitionDuration: '3150ms',
                  }}
                >
                  {rouletteStrip.map((skin, idx) => {
                    const rarityInfo = RARITY_META[skin.rarity];
                    return (
                      <div
                        key={`mini_${skin.id}_${idx}`}
                        className="w-[88px] h-[64px] shrink-0 rounded-[2px] bg-[#1c2028]/85 border border-white/[0.07] p-1.5 flex items-center justify-center relative overflow-hidden"
                        style={{ borderBottom: `2px solid ${rarityInfo.color}` }}
                      >
                        <WeaponArtwork
                          imageUrl={skin.imageUrl}
                          weapon={skin.weapon}
                          skinName={skin.skinName}
                          category={skin.category}
                          rarity={skin.rarity}
                          accentColor={skin.accentColor}
                          secondaryColor={skin.secondaryColor}
                          className="w-full h-full"
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        {errorMsg && (
          <div className="p-3 rounded-[2px] bg-red-500/20 border border-red-500/45 text-xs text-red-200">
            {errorMsg}
          </div>
        )}

        {/* Action Bar: Preview vs Opening/Spinning Skip State */}
        <div className="bb-glass-panel rounded-[2px] p-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-24 shrink-0 hidden sm:block">
              <CaseArtwork3D
                boxColor={activeCase.boxColor}
                emblemColor={activeCase.emblemColor}
                emblemLabel={activeCase.emblemLabel}
                imageUrl={getCaseCardImage(
                  activeCase.id,
                  activeCase.boxColor,
                  activeCase.emblemColor,
                  activeCase.visualTheme
                )}
                size="sm"
              />
            </div>
            <div className="text-xs text-slate-300 space-y-0.5">
              <div>
                {isAnimating
                  ? 'Открываем контейнер BROWNBEAR — можно пропустить анимацию.'
                  : 'Чтобы открыть кейс и получить предмет, нажмите «Открыть».'}
              </div>
              <div className="inline-flex items-center gap-1.5 text-slate-400">
                <span>Баланс:</span>
                <span className="font-mono-num font-bold text-white">
                  {balance.toLocaleString('ru-RU')}
                </span>
                <BearCoinIcon className="w-3 h-3" />
              </div>
            </div>
          </div>

          {isAnimating ? (
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={handleSkipAnimation}
                className="bb-btn-emerald bb-cta-shine px-5 py-2.5 rounded-[2px] text-white text-xs font-bold uppercase tracking-wider flex items-center gap-2 cursor-pointer"
              >
                <FastForward className="w-4 h-4" />
                <span>ПРОПУСТИТЬ</span>
              </button>
              <button
                type="button"
                onClick={handleBackToCatalog}
                className="px-4 py-2.5 rounded-[2px] bg-[#2c3038] hover:bg-[#373c46] text-slate-200 text-xs font-bold uppercase tracking-wider cursor-pointer"
              >
                ВЕРНУТЬСЯ
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center bg-[#191b20] rounded-[2px] border border-white/[0.08] p-1">
                {[1, 2, 3, 4, 5].map((cnt) => (
                  <button
                    key={cnt}
                    type="button"
                    onClick={() => setOpenCount(cnt)}
                    className={`px-2.5 py-1 rounded-[2px] text-xs font-mono-num font-bold transition-colors cursor-pointer ${
                      openCount === cnt
                        ? 'bg-[#26935d] text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    x{cnt}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleOpenCase}
                className="bb-btn-emerald bb-cta-shine px-5 py-2.5 rounded-[2px] text-white text-xs font-bold uppercase tracking-wider flex items-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <ShoppingCart className="w-4 h-4" />
                <span className="inline-flex items-center gap-1.5">
                  <span>Открыть · {totalCost.toLocaleString('ru-RU')}</span>
                  <BearCoinIcon className="w-3.5 h-3.5" />
                </span>
              </button>

              <button
                type="button"
                onClick={handleBackToCatalog}
                className="px-4 py-2.5 rounded-[2px] bg-[#2c3038] hover:bg-[#373c46] text-slate-200 text-xs font-bold uppercase tracking-wider cursor-pointer"
              >
                ВЕРНУТЬСЯ
              </button>
            </div>
          )}
        </div>

        {/* Case Contents Grid (hidden during Phase 2 & Phase 3 cinema opening just like Video 1) */}
        {phase === 'preview' && (
          <section className="space-y-3">
            <h2 className="text-sm font-bold text-white">
              Откройте и получите один из следующих предметов
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
              {activeCase.drops.map((drop) => {
                const skin = skinsById.get(drop.skinId);
                if (!skin) return null;
                const chance = ((drop.weight / totalWeight) * 100).toFixed(2);
                const rarityInfo = RARITY_META[skin.rarity];
                const isHovered = hoveredSkinId === skin.id;

                return (
                  <div
                    key={skin.id}
                    onMouseEnter={() => setHoveredSkinId(skin.id)}
                    onMouseLeave={() => setHoveredSkinId(null)}
                    className="bb-skin-tile relative rounded-[2px] p-2.5 flex flex-col justify-between overflow-hidden"
                    style={{ borderBottom: `3px solid ${rarityInfo.color}` }}
                  >
                    <div
                      className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 opacity-25"
                      style={{
                        background: `radial-gradient(ellipse at 50% 100%, ${rarityInfo.color}66 0%, transparent 72%)`,
                      }}
                    />
                    <div className="h-20 flex items-center justify-center relative z-10">
                      <WeaponArtwork
                        imageUrl={skin.imageUrl}
                        weapon={skin.weapon}
                        skinName={skin.skinName}
                        category={skin.category}
                        rarity={skin.rarity}
                        accentColor={skin.accentColor}
                        secondaryColor={skin.secondaryColor}
                        className="w-full h-full"
                      />
                      {isHovered && (
                        <div className="absolute inset-0 rounded-[2px] bg-[#16181d]/94 p-2 flex flex-col justify-center text-[10px] font-mono-num space-y-1">
                          <div className="flex justify-between text-slate-300">
                            <span>Шанс:</span>
                            <span className="text-white font-bold">{chance}%</span>
                          </div>
                          <div className="flex justify-between text-slate-400">
                            <span>Цена:</span>
                            <span className="text-[#34a86e] font-bold inline-flex items-center gap-0.5">
                              {skin.basePrice.toLocaleString('ru-RU')}
                              <BearCoinIcon className="w-2.5 h-2.5" />
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                    <div className="mt-2 relative z-10">
                      <div className="text-[11px] text-slate-300 truncate">{skin.weapon}</div>
                      <div className="text-xs font-semibold text-white truncate">
                        {skin.skinName}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Bottom-Right Emerald Sell Confirmation Toast */}
        <AnimatePresence>
          {sellToast && (
            <motion.div
              data-testid="sell-toast"
              initial={{ opacity: 0, y: 18, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.96 }}
              transition={{ duration: 0.2 }}
              className="fixed bottom-16 md:bottom-5 right-5 z-50 rounded-[2px] bg-[#1a2c24] border border-[#30b071]/70 px-4 py-3 shadow-[0_14px_36px_rgba(0,0,0,0.75)] flex items-center gap-3"
            >
              <CheckCircle2 className="w-5 h-5 text-[#34a86e] shrink-0" />
              <div className="text-xs">
                <div className="font-bold text-white">
                  {sellToast.count > 1 ? 'Предметы проданы' : 'Предмет продан'}
                </div>
                <div className="text-slate-300 inline-flex items-center gap-1">
                  <span>Зачислено на баланс:</span>
                  <span className="font-mono-num font-bold text-[#34a86e]">
                    +{sellToast.amount.toLocaleString('ru-RU')}
                  </span>
                  <BearCoinIcon className="w-3 h-3" />
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 pb-20 md:pb-8 max-w-[1080px] mx-auto space-y-6 relative z-10">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-[26px] font-bold tracking-wider text-white uppercase leading-none">
            КОНТЕЙНЕРЫ CS2
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Реалистичное 3D-открытие кейсов BrownBear с мгновенным зачислением скинов
          </p>
        </div>
      </header>

      {/* Filter Bar matching SkinBro */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2 bb-glass-panel rounded-[2px] p-2">
        <div className="relative">
          <BearCoinIcon className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="number"
            min="0"
            value={minPrice}
            onChange={(e) => setMinPrice(e.target.value)}
            placeholder="От"
            aria-label="Минимальная цена кейса"
            className="w-full h-9 pl-8 pr-3 rounded-[2px] bb-input text-xs"
          />
        </div>
        <div className="relative">
          <BearCoinIcon className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="number"
            min="0"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            placeholder="До"
            aria-label="Максимальная цена кейса"
            className="w-full h-9 pl-8 pr-3 rounded-[2px] bb-input text-xs"
          />
        </div>
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Поиск..."
            aria-label="Поиск кейса"
            className="w-full h-9 pl-8 pr-3 rounded-[2px] bb-input text-xs"
          />
        </div>
        <button
          type="button"
          onClick={() => setOnlyAffordable((v) => !v)}
          className={`h-9 px-3 rounded-[2px] border text-xs font-bold uppercase tracking-wider flex items-center justify-between transition-colors cursor-pointer ${
            onlyAffordable
              ? 'bg-[#26935d] border-[#30b071] text-white'
              : 'bg-[#1a1c21] border-white/[0.07] text-slate-300 hover:text-white'
          }`}
        >
          <span>Доступно</span>
          <span
            className={`w-7 h-4 rounded-full p-0.5 flex items-center transition-colors ${
              onlyAffordable ? 'bg-white/25 justify-end' : 'bg-white/10 justify-start'
            }`}
          >
            <span className="w-3 h-3 rounded-full bg-white" />
          </span>
        </button>
      </div>

      {/* Grouped Case Collections */}
      {groupedCollections.length === 0 ? (
        <div className="bb-glass-panel rounded-[2px] p-10 text-center text-sm text-slate-400">
          Кейсы по вашему фильтру не найдены.
        </div>
      ) : (
        <div className="space-y-6">
          {groupedCollections.map(([collectionName, items]) => (
            <section key={collectionName} className="space-y-3">
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <span>Коллекция — {collectionName}</span>
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
                {items.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onSelectCase(c.id)}
                    className="group bb-skin-tile rounded-[2px] p-3 text-left cursor-pointer"
                  >
                    <CaseArtwork3D
                      boxColor={c.boxColor}
                      emblemColor={c.emblemColor}
                      emblemLabel={c.emblemLabel}
                      imageUrl={getCaseCardImage(c.id, c.boxColor, c.emblemColor, c.visualTheme)}
                      size="md"
                    />
                    <div className="text-sm font-semibold text-white truncate mt-2.5">{c.name}</div>
                    <div className="font-mono-num text-xs font-bold text-[#34a86e] mt-1 inline-flex items-center gap-1">
                      <span>{c.price.toLocaleString('ru-RU')}</span>
                      <BearCoinIcon className="w-3 h-3" />
                    </div>
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* 6-Column Site Stats Bar + Legal Footer (matching SkinBro Catalog Footer) */}
      {siteStats && (
        <div className="pt-4 space-y-3">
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
            {onNavigate && (
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={() => onNavigate('home')}
                  className="hover:text-white cursor-pointer"
                >
                  Главная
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
            )}
          </footer>
        </div>
      )}
    </div>
  );
}
