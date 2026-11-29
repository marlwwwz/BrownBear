import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronsUp, FastForward, Lock, Search, Settings, X, Zap } from 'lucide-react';
import { motion } from 'motion/react';
import type { InventoryItem, SkinDefinition } from '../types';
import { calculateUpgradeChance, isRareSkinRarity, RARITY_META } from '../lib/gameRules';
import { WeaponArtwork } from './WeaponArtwork';
import { useSoundEffects } from '../hooks/useSoundEffects';
import { BearCoinIcon, WeaponSilhouette } from './BrandAssets';

interface UpgraderViewProps {
  isAuthenticated: boolean;
  inventory: InventoryItem[];
  skins: SkinDefinition[];
  balance: number;
  levelLuckBonusPct: number;
  onSpinUpgradeApi: (params: {
    sourceInstanceId: string | null;
    balanceStake: number;
    targetSkinId: string;
  }) => Promise<{
    chancePct: number;
    won: boolean;
    winningSectorEndDeg: number;
    landedDeg: number;
    wonItem: InventoryItem | null;
  }>;
  onCelebrate: (accentColor: string, epic?: boolean) => void;
  onRequireAuth: () => void;
}

interface SpinSnapshot {
  chancePct: number;
  leftTab: 'inventory' | 'balance';
  sourceItem: InventoryItem | null;
  balanceStake: number;
  targetSkin: SkinDefinition;
}

const MULTIPLIERS = [1.75, 2, 3, 5, 10, 25];
const IDLE_NEEDLE_DEG = 0;

function getChanceSubtitle(chancePct: number): string {
  if (chancePct <= 0) return 'Выбери скин';
  if (chancePct < 15) return 'Очень низкий шанс';
  if (chancePct < 35) return 'Неплохой шанс';
  if (chancePct < 50) return 'Средний шанс';
  return 'Высокий шанс';
}

export function UpgraderView({
  isAuthenticated,
  inventory,
  skins,
  balance,
  levelLuckBonusPct,
  onSpinUpgradeApi,
  onCelebrate,
  onRequireAuth,
}: UpgraderViewProps) {
  const { triggerSound } = useSoundEffects();
  const [leftTab, setLeftTab] = useState<'inventory' | 'balance'>('inventory');
  const [selectedSourceId, setSelectedSourceId] = useState<string | null>(
    inventory[0]?.instanceId ?? null
  );
  const [balanceStake, setBalanceStake] = useState<number>(250);
  const [selectedTargetId, setSelectedTargetId] = useState<string | null>(null);
  const [activeMultiplier, setActiveMultiplier] = useState<number | null>(2);
  const [fastMode, setFastMode] = useState(false);

  const [leftSearch, setLeftSearch] = useState('');
  const [leftMin, setLeftMin] = useState('');
  const [leftMax, setLeftMax] = useState('');

  const [rightSearch, setRightSearch] = useState('');
  const [rightMin, setRightMin] = useState('');
  const [rightMax, setRightMax] = useState('');

  const [isSpinning, setIsSpinning] = useState(false);
  const [needleDeg, setNeedleDeg] = useState(IDLE_NEEDLE_DEG);
  const [spinSnapshot, setSpinSnapshot] = useState<SpinSnapshot | null>(null);
  const [upgradeResult, setUpgradeResult] = useState<{
    won: boolean;
    wonItem: InventoryItem | null;
    chancePct: number;
    text: string;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const timersRef = useRef<number[]>([]);
  const pendingResultRef = useRef<{
    chancePct: number;
    won: boolean;
    winningSectorEndDeg: number;
    landedDeg: number;
    wonItem: InventoryItem | null;
  } | null>(null);

  const clearSpinTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => {
    return () => clearSpinTimers();
  }, []);

  // Reset upgrader selections cleanly when user logs out
  useEffect(() => {
    if (!isAuthenticated) {
      clearSpinTimers();
      pendingResultRef.current = null;
      setIsSpinning(false);
      setSpinSnapshot(null);
      setUpgradeResult(null);
      setSelectedSourceId(null);
      setSelectedTargetId(null);
      setNeedleDeg(IDLE_NEEDLE_DEG);
    } else if (!selectedSourceId && inventory[0] && !isSpinning && !upgradeResult) {
      setSelectedSourceId(inventory[0].instanceId);
    }
  }, [isAuthenticated, inventory, selectedSourceId, isSpinning, upgradeResult]);

  const selectedSource = useMemo(
    () => inventory.find((i) => i.instanceId === selectedSourceId) ?? null,
    [inventory, selectedSourceId]
  );

  const inputValue = !isAuthenticated
    ? 0
    : leftTab === 'inventory'
    ? selectedSource?.price ?? 0
    : Math.max(0, balanceStake);

  const pickMultiplier = (mult: number, overrideInput?: number) => {
    setActiveMultiplier(mult);
    const val = overrideInput ?? inputValue;
    if (val <= 0) return;
    const idealPrice = val * mult;
    const candidates = skins
      .filter((s) => s.basePrice >= val * 1.15)
      .sort((a, b) => Math.abs(a.basePrice - idealPrice) - Math.abs(b.basePrice - idealPrice));
    if (candidates[0]) {
      setSelectedTargetId(candidates[0].id);
    }
  };

  const selectedTarget = useMemo(() => {
    if (!isAuthenticated) return null;
    if (selectedTargetId) {
      return skins.find((s) => s.id === selectedTargetId) ?? null;
    }
    if (inputValue > 0) {
      const ideal = inputValue * (activeMultiplier ?? 2);
      const sorted = [...skins]
        .filter((s) => s.basePrice > inputValue)
        .sort((a, b) => Math.abs(a.basePrice - ideal) - Math.abs(b.basePrice - ideal));
      return sorted[0] ?? null;
    }
    return null;
  }, [isAuthenticated, skins, selectedTargetId, inputValue, activeMultiplier]);

  const chancePct = useMemo(() => {
    if (!isAuthenticated || !selectedTarget || inputValue <= 0) return 0;
    return calculateUpgradeChance(inputValue, selectedTarget.basePrice, levelLuckBonusPct);
  }, [isAuthenticated, inputValue, selectedTarget, levelLuckBonusPct]);

  const filteredInventory = useMemo(() => {
    if (!isAuthenticated) return [];
    const q = leftSearch.trim().toLowerCase();
    const min = leftMin ? Number(leftMin) : 0;
    const max = leftMax ? Number(leftMax) : Infinity;
    return inventory.filter((item) => {
      if (item.price < min || item.price > max) return false;
      if (q && !`${item.weapon} ${item.skinName}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [isAuthenticated, inventory, leftSearch, leftMin, leftMax]);

  const filteredTargets = useMemo(() => {
    if (!isAuthenticated) return [];
    const q = rightSearch.trim().toLowerCase();
    const min = rightMin ? Number(rightMin) : 0;
    const max = rightMax ? Number(rightMax) : Infinity;

    return [...skins]
      .filter((s) => {
        if (inputValue > 0 && s.basePrice <= inputValue * 1.05) return false;
        if (s.basePrice < min || s.basePrice > max) return false;
        if (q && !`${s.weapon} ${s.skinName}`.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => {
        if (activeMultiplier && inputValue > 0) {
          const ideal = inputValue * activeMultiplier;
          return Math.abs(a.basePrice - ideal) - Math.abs(b.basePrice - ideal);
        }
        return a.basePrice - b.basePrice;
      });
  }, [isAuthenticated, skins, inputValue, rightSearch, rightMin, rightMax, activeMultiplier]);

  const finalizeSpin = (res: {
    chancePct: number;
    won: boolean;
    winningSectorEndDeg: number;
    landedDeg: number;
    wonItem: InventoryItem | null;
  }) => {
    clearSpinTimers();
    pendingResultRef.current = null;
    setIsSpinning(false);

    if (res.won && res.wonItem) {
      const rareWin = isRareSkinRarity(res.wonItem.rarity);
      triggerSound('upgrade_win', { isRare: rareWin });
      onCelebrate(RARITY_META[res.wonItem.rarity].color, rareWin);
      setUpgradeResult({
        won: true,
        wonItem: res.wonItem,
        chancePct: res.chancePct,
        text: `Успешный апгрейд! Получен ${res.wonItem.weapon} | ${res.wonItem.skinName} (${res.wonItem.price.toLocaleString('ru-RU')})`,
      });
      setSelectedSourceId(res.wonItem.instanceId);
    } else {
      triggerSound('upgrade_fail');
      setUpgradeResult({
        won: false,
        wonItem: null,
        chancePct: res.chancePct,
        text: 'Апгрейд не прошёл. Попробуйте другой скин или увеличьте шанс.',
      });
      if (leftTab === 'inventory') {
        setSelectedSourceId(null);
      }
    }
  };

  const handleUpgrade = async () => {
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    if (!selectedTarget || inputValue <= 0 || isSpinning) return;

    // Snapshot active source, target & exact chancePct BEFORE deducting item on server
    // so the green liquid sector and percentage NEVER drop to 0.00% mid-spin or after loss!
    const snapshot: SpinSnapshot = {
      chancePct,
      leftTab,
      sourceItem: leftTab === 'inventory' ? selectedSource : null,
      balanceStake: leftTab === 'balance' ? balanceStake : 0,
      targetSkin: selectedTarget,
    };

    clearSpinTimers();
    setErrorMsg(null);
    setUpgradeResult(null);
    setSpinSnapshot(snapshot);
    setIsSpinning(true);
    triggerSound('upgrade_start');

    try {
      const res = await onSpinUpgradeApi({
        sourceInstanceId: leftTab === 'inventory' ? selectedSource?.instanceId ?? null : null,
        balanceStake: leftTab === 'balance' ? balanceStake : 0,
        targetSkinId: selectedTarget.id,
      });

      setSpinSnapshot((prev) => (prev ? { ...prev, chancePct: res.chancePct } : prev));
      pendingResultRef.current = res;

      // Full rotations: 1 full spin in Fast Mode (480ms), 5 dramatic rotations in Normal Mode (4400ms)
      const spins = fastMode ? 360 : 1800;
      const currentMod = ((needleDeg % 360) + 360) % 360;
      const nextTurnBase = needleDeg + (360 - currentMod);
      const targetDeg = nextTurnBase + spins + res.landedDeg;
      setNeedleDeg(targetDeg);

      if (!fastMode) {
        const tickSchedule = [
          90, 200, 330, 480, 660, 880, 1140, 1450, 1820, 2260, 2780, 3380, 3980,
        ];
        tickSchedule.forEach((ms, i) => {
          const t = window.setTimeout(
            () => triggerSound('case_tick', { pitch: 520 + i * 24 }),
            ms
          );
          timersRef.current.push(t);
        });
      } else {
        const t = window.setTimeout(() => triggerSound('case_tick', { pitch: 760 }), 110);
        timersRef.current.push(t);
      }

      const duration = fastMode ? 480 : 4400;
      const endTimer = window.setTimeout(() => {
        if (pendingResultRef.current) {
          finalizeSpin(pendingResultRef.current);
        }
      }, duration);
      timersRef.current.push(endTimer);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Ошибка апгрейда');
      setIsSpinning(false);
      setSpinSnapshot(null);
      pendingResultRef.current = null;
    }
  };

  const handleSkipSpin = () => {
    if (!isSpinning || !pendingResultRef.current) return;
    finalizeSpin(pendingResultRef.current);
  };

  const handleChainUpgrade = () => {
    if (!upgradeResult?.wonItem) return;
    const won = upgradeResult.wonItem;
    setLeftTab('inventory');
    setSelectedSourceId(won.instanceId);
    setSpinSnapshot(null);
    setUpgradeResult(null);
    setNeedleDeg(IDLE_NEEDLE_DEG);
    pickMultiplier(activeMultiplier ?? 2, won.price);
  };

  const handleClaimUpgradeSkin = () => {
    setSpinSnapshot(null);
    setUpgradeResult(null);
    setSelectedSourceId(null);
    setSelectedTargetId(null);
    setNeedleDeg(IDLE_NEEDLE_DEG);
  };

  // Displayed Left/Right Cards stay locked to spinSnapshot while spinning/showing result
  const activeLeftTab = spinSnapshot ? spinSnapshot.leftTab : leftTab;
  const shownSource = spinSnapshot ? spinSnapshot.sourceItem : selectedSource;
  const shownBalanceStake = spinSnapshot ? spinSnapshot.balanceStake : balanceStake;
  const shownTarget = spinSnapshot ? spinSnapshot.targetSkin : selectedTarget;

  // Precision Bottom-Centered Symmetric "Liquid" Gauge Geometry
  const radius = 104;
  const circumference = 2 * Math.PI * radius;
  const displayChance = upgradeResult?.chancePct ?? spinSnapshot?.chancePct ?? chancePct;
  const spanDeg = (displayChance / 100) * 360;
  const halfSpanDeg = spanDeg / 2;
  const greenStroke = (displayChance / 100) * circumference;
  // SVG circle stroke starts at 3 o'clock (+90° from top). Rotating by (90 - halfSpanDeg)
  // centers the emerald liquid sector symmetrically at 6 o'clock (180° bottom) and expands left & right!
  const liquidStartRotate = 90 - halfSpanDeg;

  return (
    <div className="p-4 md:p-5 pb-20 md:pb-8 max-w-[1140px] mx-auto space-y-4 relative z-10">
      {/* Header Bar */}
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-baseline gap-3">
          <h1 className="font-display text-[26px] font-bold tracking-wider text-white uppercase leading-none">
            АПГРЕЙДЕР
          </h1>
          {isAuthenticated && levelLuckBonusPct > 0 && (
            <span className="text-[11px] font-mono-num text-[#34a86e] font-semibold">
              +{levelLuckBonusPct}% бонус уровня
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => setFastMode((v) => !v)}
          aria-label="Переключить быстрый режим апгрейда"
          title={fastMode ? 'Быстрый режим: ВКЛ' : 'Быстрый режим: ВЫКЛ'}
          className={`w-10 h-10 rounded-[2px] border flex items-center justify-center transition-colors cursor-pointer ${
            fastMode
              ? 'bg-[#26935d] border-[#30b071] text-white'
              : 'bg-[#282c34]/90 border-white/[0.08] text-slate-300 hover:text-white hover:bg-[#323741]'
          }`}
        >
          <Settings className="w-4 h-4" />
        </button>
      </header>

      {/* Main Tactical Upgrader Arena */}
      <section className="bb-arena-stage rounded-[2px] px-4 md:px-7 pt-3 pb-6 relative overflow-hidden">
        {/* Centered BROWNBEAR HUD Bracket Crest */}
        <div className="flex justify-center mb-4">
          <div className="bb-hud-crest">
            <span className="font-display text-[15px] font-bold tracking-[0.22em] text-white uppercase">
              BROWN<span className="text-[#e0533c]">BEAR</span>
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_290px_1fr] gap-6 items-center">
          {/* Left Source Slot */}
          <div className="bb-slot-recessed rounded-[2px] p-3.5 h-[222px] flex flex-col justify-between text-center relative overflow-hidden">
            {!isAuthenticated ? (
              <div className="h-full flex flex-col items-center justify-center gap-2 text-xs text-slate-400">
                <WeaponSilhouette className="w-36 h-16" />
                <div className="font-bold text-slate-300 leading-tight">
                  Войдите в аккаунт,
                  <br />
                  чтобы выбрать скин
                </div>
              </div>
            ) : activeLeftTab === 'inventory' ? (
              shownSource ? (
                <>
                  <div
                    className="pointer-events-none absolute inset-0 opacity-30"
                    style={{
                      background: `radial-gradient(circle at 50% 45%, ${RARITY_META[shownSource.rarity].color}55 0%, transparent 68%)`,
                    }}
                  />
                  {/* Top Bar: Price + Clear X */}
                  <div className="flex items-center justify-between relative z-10">
                    <div className="font-mono-num text-xs font-bold text-slate-100 inline-flex items-center gap-1">
                      <span>{shownSource.price.toLocaleString('ru-RU')}</span>
                      <BearCoinIcon className="w-3.5 h-3.5" />
                    </div>
                    <button
                      type="button"
                      disabled={isSpinning}
                      onClick={() => {
                        setSelectedSourceId(null);
                        setSpinSnapshot(null);
                        setUpgradeResult(null);
                        setNeedleDeg(IDLE_NEEDLE_DEG);
                      }}
                      aria-label="Убрать выбранный скин"
                      className="p-1 rounded-[2px] text-slate-400 hover:text-white hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Center Artwork + Name */}
                  <div className="flex flex-col items-center justify-center relative z-10">
                    <div className="w-40 h-24 mb-1">
                      <WeaponArtwork
                        imageUrl={shownSource.imageUrl}
                        weapon={shownSource.weapon}
                        skinName={shownSource.skinName}
                        category={shownSource.category}
                        rarity={shownSource.rarity}
                        accentColor={shownSource.accentColor}
                        secondaryColor={shownSource.secondaryColor}
                      />
                    </div>
                    <div className="text-[11px] text-[#9aa1ad] leading-tight">
                      {shownSource.weapon}
                    </div>
                    <div className="text-xs font-bold text-white truncate max-w-full">
                      {shownSource.skinName} [{shownSource.wear}]
                    </div>
                  </div>

                  {/* Bottom Bar: Итого + Total Price */}
                  <div className="flex items-center justify-between pt-2 border-t border-white/[0.06] relative z-10 text-xs">
                    <span className="text-slate-400 font-medium">Итого</span>
                    <span className="font-mono-num font-bold text-[#34a86e] inline-flex items-center gap-1">
                      <span>{shownSource.price.toLocaleString('ru-RU')}</span>
                      <BearCoinIcon className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </>
              ) : (
                <div className="h-full flex flex-col items-center justify-center gap-2 text-xs text-slate-400">
                  <WeaponSilhouette className="w-36 h-16" />
                  <div className="font-bold text-slate-200 leading-tight">
                    Выберите скин
                    <br />
                    для улучшения
                  </div>
                </div>
              )
            ) : (
              <div className="h-full flex flex-col justify-between relative z-10">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-300">Ставка балансом</span>
                  <span className="font-mono-num text-slate-400">
                    Макс: {Math.floor(balance).toLocaleString('ru-RU')}
                  </span>
                </div>
                <div className="space-y-3">
                  <input
                    type="range"
                    min={10}
                    max={Math.max(100, Math.floor(balance))}
                    step={10}
                    disabled={isSpinning}
                    value={Math.min(shownBalanceStake, Math.max(100, balance))}
                    onChange={(e) => {
                      setSpinSnapshot(null);
                      setUpgradeResult(null);
                      setBalanceStake(Number(e.target.value));
                    }}
                    aria-label="Сумма ставки с баланса"
                    className="w-full accent-[#2ca36c]"
                  />
                  <div className="flex items-center justify-center gap-2">
                    <input
                      type="number"
                      min={10}
                      max={Math.max(10, Math.floor(balance))}
                      disabled={isSpinning}
                      value={shownBalanceStake}
                      onChange={(e) => {
                        setSpinSnapshot(null);
                        setUpgradeResult(null);
                        setBalanceStake(Math.max(0, Number(e.target.value)));
                      }}
                      className="w-28 px-2.5 py-1.5 rounded-[2px] bb-input text-center font-mono-num text-sm font-bold"
                    />
                    <BearCoinIcon className="w-4 h-4" />
                  </div>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-white/[0.06] text-xs">
                  <span className="text-slate-400 font-medium">Итого</span>
                  <span className="font-mono-num font-bold text-[#34a86e] inline-flex items-center gap-1">
                    <span>{shownBalanceStake.toLocaleString('ru-RU')}</span>
                    <BearCoinIcon className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Center Precision Tactical Gauge (Bottom-Centered Symmetric Liquid Win Arc) */}
          <div className="flex flex-col items-center">
            <div className="relative w-[274px] h-[274px] flex items-center justify-center">
              <svg viewBox="0 0 280 280" className="w-full h-full">
                <defs>
                  <radialGradient id="dialInnerBg" cx="50%" cy="45%" r="60%">
                    <stop
                      offset="0%"
                      stopColor={
                        upgradeResult?.won
                          ? '#193b2d'
                          : upgradeResult && !upgradeResult.won
                          ? '#381e24'
                          : '#262a33'
                      }
                    />
                    <stop offset="100%" stopColor="#191c22" />
                  </radialGradient>
                  <linearGradient id="liquidArcGrad" x1="0%" y1="100%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#10b981" />
                    <stop offset="50%" stopColor="#34d399" />
                    <stop offset="100%" stopColor="#059669" />
                  </linearGradient>
                  <filter id="arcGlow" x="-25%" y="-25%" width="150%" height="150%">
                    <feDropShadow
                      dx="0"
                      dy="0"
                      stdDeviation="4.5"
                      floodColor="#34d399"
                      floodOpacity="0.72"
                    />
                  </filter>
                  <filter id="liquidBlur" x="-30%" y="-30%" width="160%" height="160%">
                    <feGaussianBlur stdDeviation="6" />
                  </filter>
                </defs>

                {/* Outer 72 fine tick marks */}
                {Array.from({ length: 72 }).map((_, idx) => {
                  const angle = (idx / 72) * Math.PI * 2 - Math.PI / 2;
                  const inner = idx % 6 === 0 ? 120 : 123;
                  const outer = 131;
                  return (
                    <line
                      key={idx}
                      x1={140 + Math.cos(angle) * inner}
                      y1={140 + Math.sin(angle) * inner}
                      x2={140 + Math.cos(angle) * outer}
                      y2={140 + Math.sin(angle) * outer}
                      stroke={idx % 6 === 0 ? 'rgba(255,255,255,0.42)' : 'rgba(255,255,255,0.16)'}
                      strokeWidth={idx % 6 === 0 ? 1.5 : 1}
                    />
                  );
                })}

                {/* Dial base ring */}
                <circle
                  cx="140"
                  cy="140"
                  r={radius}
                  fill="url(#dialInnerBg)"
                  stroke="#383e48"
                  strokeWidth="15"
                />

                {/* Bottom-Centered Liquid Emerald Winning Sector (expands symmetrically left & right from 180° bottom) */}
                {displayChance > 0 && (
                  <g
                    data-testid="upgrade-win-arc"
                    data-chance={displayChance.toFixed(2)}
                    style={{
                      transform: `rotate(${liquidStartRotate}deg)`,
                      transformOrigin: '140px 140px',
                      transition: 'transform 460ms cubic-bezier(0.22, 1, 0.36, 1)',
                    }}
                  >
                    {/* Soft liquid outer bloom */}
                    <circle
                      cx="140"
                      cy="140"
                      r={radius}
                      fill="none"
                      stroke="#34d399"
                      strokeWidth="22"
                      strokeOpacity="0.28"
                      strokeDasharray={`${greenStroke} ${circumference}`}
                      strokeLinecap="round"
                      filter="url(#liquidBlur)"
                      style={{
                        transition: 'stroke-dasharray 460ms cubic-bezier(0.22, 1, 0.36, 1)',
                      }}
                    />
                    {/* Main vivid liquid fill */}
                    <circle
                      cx="140"
                      cy="140"
                      r={radius}
                      fill="none"
                      stroke="url(#liquidArcGrad)"
                      strokeWidth="15"
                      strokeDasharray={`${greenStroke} ${circumference}`}
                      strokeLinecap="round"
                      filter="url(#arcGlow)"
                      style={{
                        transition: 'stroke-dasharray 460ms cubic-bezier(0.22, 1, 0.36, 1)',
                      }}
                    />
                    {/* Inner bright viscous liquid highlight */}
                    <circle
                      cx="140"
                      cy="140"
                      r={radius}
                      fill="none"
                      stroke="#a7f3d0"
                      strokeWidth="3.5"
                      strokeOpacity="0.6"
                      strokeDasharray={`${greenStroke} ${circumference}`}
                      strokeLinecap="round"
                      style={{
                        transition: 'stroke-dasharray 460ms cubic-bezier(0.22, 1, 0.36, 1)',
                      }}
                    />
                  </g>
                )}

                {/* Bottom center liquid origin core pulse */}
                {displayChance > 0 && (
                  <circle
                    cx="140"
                    cy={140 + radius}
                    r="5.5"
                    fill="#6ee7b7"
                    opacity="0.75"
                    filter="url(#liquidBlur)"
                  />
                )}

                {/* Inner recessed dashed bezel */}
                <circle
                  cx="140"
                  cy="140"
                  r="70"
                  fill="url(#dialInnerBg)"
                  stroke={
                    upgradeResult?.won
                      ? 'rgba(48,176,113,0.55)'
                      : upgradeResult && !upgradeResult.won
                      ? 'rgba(239,68,68,0.45)'
                      : 'rgba(255,255,255,0.18)'
                  }
                  strokeWidth="1.25"
                  strokeDasharray="3 6"
                />

                {/* 100% / 50% perimeter markers */}
                <text
                  x="140"
                  y="57"
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fill="rgba(226,232,240,0.52)"
                  fontSize="9.5"
                  fontWeight="600"
                  fontFamily="JetBrains Mono, monospace"
                >
                  100%
                </text>
                <text
                  x="56.5"
                  y="140"
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fill="rgba(226,232,240,0.52)"
                  fontSize="9.5"
                  fontWeight="600"
                  fontFamily="JetBrains Mono, monospace"
                >
                  50%
                </text>
                <text
                  x="223.5"
                  y="140"
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fill="rgba(226,232,240,0.52)"
                  fontSize="9.5"
                  fontWeight="600"
                  fontFamily="JetBrains Mono, monospace"
                >
                  50%
                </text>
              </svg>

              {/* Subtle Giant Up-Chevron Watermark inside Dial */}
              <ChevronsUp
                aria-hidden="true"
                className={`pointer-events-none absolute w-24 h-24 stroke-[2.5] ${
                  upgradeResult?.won ? 'text-[#34a86e]/15' : 'text-white/[0.035]'
                }`}
              />

              {/* Rotating Golden Needle */}
              <div
                data-testid="upgrade-needle"
                data-deg={needleDeg}
                className="absolute inset-0 flex items-start justify-center pointer-events-none transition-transform ease-[cubic-bezier(0.08,0.9,0.16,1)]"
                style={{
                  transform: `rotate(${needleDeg}deg)`,
                  transitionDuration: isSpinning ? (fastMode ? '460ms' : '4300ms') : '260ms',
                }}
              >
                <svg
                  viewBox="0 0 16 32"
                  className="w-3.5 h-7 mt-[6px] drop-shadow-[0_0_10px_rgba(245,158,11,0.95)]"
                >
                  <polygon points="8,32 14,6 8,0 2,6" fill="#f59e0b" />
                  <polygon points="8,32 8,0 14,6" fill="#fbbf24" opacity="0.85" />
                </svg>
              </div>

              <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-8">
                <span
                  className={`text-[11px] font-semibold leading-tight ${
                    upgradeResult?.won
                      ? 'text-[#6ee7b7]'
                      : upgradeResult && !upgradeResult.won
                      ? 'text-red-300'
                      : 'text-[#a0a7b4]'
                  }`}
                >
                  {upgradeResult?.won
                    ? 'Успешный апгрейд!'
                    : upgradeResult && !upgradeResult.won
                    ? 'Не повезло'
                    : isAuthenticated
                    ? getChanceSubtitle(displayChance)
                    : 'Войдите в аккаунт'}
                </span>
                <span
                  data-testid="upgrade-chance"
                  className="font-sans text-[32px] font-extrabold tracking-tight text-white tabular-nums leading-tight mt-0.5"
                >
                  {displayChance.toFixed(2)}%
                </span>
              </div>
            </div>

            {/* Action Buttons Below Dial */}
            {!isAuthenticated ? (
              <div className="mt-2.5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={onRequireAuth}
                  className="bb-btn-emerald bb-cta-shine px-6 py-2.5 rounded-[2px] text-white text-xs font-bold uppercase tracking-wider flex items-center gap-2 cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>ВОЙТИ В АККАУНТ</span>
                </button>
              </div>
            ) : upgradeResult?.won ? (
              <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={handleChainUpgrade}
                  className="bb-btn-emerald bb-cta-shine px-4 py-2.5 rounded-[2px] text-white text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
                >
                  <ChevronsUp className="w-4 h-4" />
                  <span>УЛУЧШИТЬ СКИН</span>
                </button>
                <button
                  type="button"
                  onClick={handleClaimUpgradeSkin}
                  className="px-4 py-2.5 rounded-[2px] bg-[#2f343d] hover:bg-[#3a404c] border border-white/10 text-slate-100 text-xs font-bold uppercase tracking-wider cursor-pointer"
                >
                  ЗАБРАТЬ СКИН
                </button>
              </div>
            ) : isSpinning ? (
              <div className="mt-2.5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSkipSpin}
                  className="bb-btn-emerald bb-cta-shine px-8 py-2.5 rounded-[2px] text-white text-xs font-bold uppercase tracking-wider flex items-center gap-2 cursor-pointer"
                >
                  <FastForward className="w-4 h-4" />
                  <span>ПРОПУСТИТЬ</span>
                </button>
              </div>
            ) : (
              <div className="mt-2.5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleUpgrade}
                  disabled={chancePct <= 0 || !selectedTarget}
                  className="bb-btn-emerald bb-cta-shine px-8 py-2.5 rounded-[2px] disabled:opacity-45 text-white text-xs font-bold uppercase tracking-wider flex items-center gap-2 cursor-pointer"
                >
                  <ChevronsUp className="w-4 h-4" />
                  <span>УЛУЧШИТЬ</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFastMode((v) => !v)}
                  aria-label="Быстрый режим апгрейда"
                  aria-pressed={fastMode}
                  title={fastMode ? 'Быстрый режим (Молния): ВКЛ' : 'Быстрый режим (Молния): ВЫКЛ'}
                  className={`w-10 h-[38px] rounded-[2px] border flex items-center justify-center transition-colors cursor-pointer ${
                    fastMode
                      ? 'bg-[#f59e0b] border-[#f59e0b] text-slate-950 shadow-[0_0_14px_rgba(245,158,11,0.5)]'
                      : 'bg-[#2f343d] border-white/[0.08] text-slate-300 hover:text-white hover:bg-[#3a404c]'
                  }`}
                >
                  <Zap className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {/* Right Target Slot + Multipliers Directly Flush Underneath */}
          <div className="space-y-2.5">
            <div className="bb-slot-recessed rounded-[2px] p-3.5 h-[172px] flex flex-col justify-between text-center relative overflow-hidden">
              {!isAuthenticated ? (
                <div className="h-full flex flex-col items-center justify-center gap-2 text-xs text-slate-400">
                  <WeaponSilhouette className="w-32 h-14" />
                  <span className="font-bold text-slate-300 leading-tight">
                    Авторизуйтесь для
                    <br />
                    выбора цели
                  </span>
                </div>
              ) : shownTarget ? (
                <>
                  <div
                    className="pointer-events-none absolute inset-0 opacity-30"
                    style={{
                      background: `radial-gradient(circle at 50% 45%, ${RARITY_META[shownTarget.rarity].color}55 0%, transparent 68%)`,
                    }}
                  />
                  {/* Top Bar: Price + Clear X */}
                  <div className="flex items-center justify-between relative z-10">
                    <div className="font-mono-num text-xs font-bold text-slate-100 inline-flex items-center gap-1">
                      <span>{shownTarget.basePrice.toLocaleString('ru-RU')}</span>
                      <BearCoinIcon className="w-3.5 h-3.5" />
                    </div>
                    <button
                      type="button"
                      disabled={isSpinning}
                      onClick={() => {
                        setSelectedTargetId(null);
                        setActiveMultiplier(null);
                        setSpinSnapshot(null);
                        setUpgradeResult(null);
                        setNeedleDeg(IDLE_NEEDLE_DEG);
                      }}
                      aria-label="Убрать целевой скин"
                      className="p-1 rounded-[2px] text-slate-400 hover:text-white hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Center Artwork + Name */}
                  <div className="flex flex-col items-center justify-center relative z-10">
                    <div className="w-36 h-16 mb-1">
                      <WeaponArtwork
                        imageUrl={shownTarget.imageUrl}
                        weapon={shownTarget.weapon}
                        skinName={shownTarget.skinName}
                        category={shownTarget.category}
                        rarity={shownTarget.rarity}
                        accentColor={shownTarget.accentColor}
                        secondaryColor={shownTarget.secondaryColor}
                      />
                    </div>
                    <div className="text-[11px] text-[#9aa1ad] leading-tight">
                      {shownTarget.weapon}
                    </div>
                    <div className="text-xs font-bold text-white truncate max-w-full">
                      {shownTarget.skinName}
                    </div>
                  </div>

                  {/* Bottom Bar: Итого + Target Price */}
                  <div className="flex items-center justify-between pt-1.5 border-t border-white/[0.06] relative z-10 text-xs">
                    <span className="text-slate-400 font-medium">Итого</span>
                    <span className="font-mono-num font-bold text-[#34a86e] inline-flex items-center gap-1">
                      <span>{shownTarget.basePrice.toLocaleString('ru-RU')}</span>
                      <BearCoinIcon className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </>
              ) : (
                <div className="h-full flex flex-col items-center justify-center gap-2 text-xs text-slate-400">
                  <WeaponSilhouette className="w-32 h-14" />
                  <span className="font-bold text-slate-200 leading-tight">
                    Выберите скин
                    <br />
                    для улучшения
                  </span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-6 gap-1.5">
              {MULTIPLIERS.map((m) => (
                <button
                  key={m}
                  type="button"
                  disabled={!isAuthenticated || isSpinning}
                  onClick={() => {
                    setSpinSnapshot(null);
                    setUpgradeResult(null);
                    setNeedleDeg(IDLE_NEEDLE_DEG);
                    pickMultiplier(m);
                  }}
                  className={`h-[40px] rounded-[2px] text-xs font-mono-num font-bold border transition-colors disabled:opacity-45 cursor-pointer ${
                    isAuthenticated && activeMultiplier === m && inputValue > 0
                      ? 'bg-[#26935d] border-[#30b071] text-white shadow-[0_0_12px_rgba(38,147,93,0.4)]'
                      : 'bg-[#2c3038] border-white/[0.06] text-slate-200 hover:bg-[#383d47]'
                  }`}
                >
                  X{m}
                </button>
              ))}
            </div>
          </div>
        </div>

        {upgradeResult && (
          <motion.div
            data-testid="upgrade-result-banner"
            initial={{ opacity: 0, y: 8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.22 }}
            className={`mt-4 p-3 rounded-[2px] text-xs font-semibold text-center border ${
              upgradeResult.won
                ? 'bg-[#26935d]/20 border-[#30b071]/55 text-[#6ee7b7]'
                : 'bg-red-500/15 border-red-500/40 text-red-200'
            }`}
          >
            {upgradeResult.text}
          </motion.div>
        )}
        {errorMsg && (
          <div className="mt-4 p-3 rounded-[2px] bg-red-500/15 border border-red-500/40 text-xs text-red-200 text-center">
            {errorMsg}
          </div>
        )}
      </section>

      {/* Bottom Dual Pickers */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Left Source Picker */}
        <section className="bb-glass-panel rounded-[2px] p-3.5 space-y-2.5">
          {/* Search + From + To Row */}
          <div className="grid grid-cols-12 gap-2">
            <div className="relative col-span-6">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={leftSearch}
                onChange={(e) => setLeftSearch(e.target.value)}
                placeholder="Поиск..."
                aria-label="Поиск в моих предметах"
                className="w-full h-9 pl-8 pr-2.5 rounded-[2px] bb-input text-xs"
              />
            </div>
            <div className="relative col-span-3">
              <BearCoinIcon className="w-3 h-3 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="number"
                value={leftMin}
                onChange={(e) => setLeftMin(e.target.value)}
                placeholder="От"
                aria-label="Минимальная цена в инвентаре"
                className="w-full h-9 pl-7 pr-2 rounded-[2px] bb-input text-xs"
              />
            </div>
            <div className="relative col-span-3">
              <BearCoinIcon className="w-3 h-3 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="number"
                value={leftMax}
                onChange={(e) => setLeftMax(e.target.value)}
                placeholder="До"
                aria-label="Максимальная цена в инвентаре"
                className="w-full h-9 pl-7 pr-2 rounded-[2px] bb-input text-xs"
              />
            </div>
          </div>

          {/* Full-Width 2-Tab Segmented Bar */}
          <div className="grid grid-cols-2 bg-[#1a1c21] rounded-[2px] p-1 border border-white/[0.05]">
            <button
              type="button"
              onClick={() => {
                if (!isSpinning) {
                  setSpinSnapshot(null);
                  setUpgradeResult(null);
                  setLeftTab('inventory');
                }
              }}
              className={`py-2 rounded-[2px] text-xs font-semibold transition-colors cursor-pointer ${
                leftTab === 'inventory'
                  ? 'bg-[#343842] text-white'
                  : 'text-[#8e95a2] hover:text-white'
              }`}
            >
              Мои предметы ({isAuthenticated ? inventory.length : 0})
            </button>
            <button
              type="button"
              onClick={() => {
                if (!isSpinning) {
                  setSpinSnapshot(null);
                  setUpgradeResult(null);
                  setLeftTab('balance');
                }
              }}
              className={`py-2 rounded-[2px] text-xs font-semibold transition-colors cursor-pointer ${
                leftTab === 'balance'
                  ? 'bg-[#343842] text-white'
                  : 'text-[#8e95a2] hover:text-white'
              }`}
            >
              Ставка балансом
            </button>
          </div>

          {!isAuthenticated ? (
            <div className="py-12 text-center space-y-3">
              <p className="text-xs text-slate-400">
                Войдите в аккаунт BrownBear, чтобы увидеть свой инвентарь и улучшать скины.
              </p>
              <button
                type="button"
                onClick={onRequireAuth}
                className="bb-btn-emerald px-5 py-2 rounded-[2px] text-white text-xs font-bold uppercase tracking-wider cursor-pointer"
              >
                Войти в аккаунт
              </button>
            </div>
          ) : leftTab === 'inventory' ? (
            filteredInventory.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400">
                В инвентаре нет подходящих скинов. Откройте кейс или используйте ставку балансом.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-[300px] overflow-y-auto pr-1">
                {filteredInventory.map((item) => {
                  const selected = selectedSourceId === item.instanceId;
                  const rarityColor = RARITY_META[item.rarity].color;
                  return (
                    <button
                      key={item.instanceId}
                      type="button"
                      onClick={() => {
                        if (isSpinning) return;
                        triggerSound('pick_up');
                        setSpinSnapshot(null);
                        setUpgradeResult(null);
                        setNeedleDeg(IDLE_NEEDLE_DEG);
                        setSelectedSourceId(item.instanceId);
                      }}
                      className={`bb-skin-tile rounded-[2px] p-2.5 text-left relative overflow-hidden cursor-pointer ${
                        selected ? 'ring-1 ring-[#30b071]' : ''
                      }`}
                      style={{ borderBottom: `2px solid ${rarityColor}` }}
                    >
                      <div
                        className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 opacity-25"
                        style={{
                          background: `radial-gradient(ellipse at 50% 100%, ${rarityColor}66 0%, transparent 72%)`,
                        }}
                      />
                      <div className="font-mono-num text-[11px] text-slate-100 font-bold mb-1 inline-flex items-center gap-1 relative z-10">
                        <span>{item.price.toLocaleString('ru-RU')}</span>
                        <BearCoinIcon className="w-3 h-3" />
                      </div>
                      <div className="h-14 mb-1.5 relative z-10">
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
                      <div className="text-[11px] font-semibold text-white truncate relative z-10">
                        {item.weapon} | {item.skinName}
                      </div>
                    </button>
                  );
                })}
              </div>
            )
          ) : (
            <div className="py-10 text-center text-xs text-slate-300 space-y-3">
              <p>Используйте ползунок выше, чтобы указать ставку напрямую с баланса.</p>
              <div className="flex flex-wrap justify-center gap-2">
                {[100, 500, 1000, 2500].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      if (isSpinning) return;
                      setSpinSnapshot(null);
                      setUpgradeResult(null);
                      setBalanceStake(Math.min(balance, preset));
                    }}
                    className="px-3.5 py-2 rounded-[2px] bg-[#2a2e36] hover:bg-[#26935d] border border-white/[0.08] font-mono-num text-xs text-white cursor-pointer inline-flex items-center gap-1.5 transition-colors"
                  >
                    <span>{preset}</span>
                    <BearCoinIcon className="w-3 h-3" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Right Target Picker */}
        <section className="bb-glass-panel rounded-[2px] p-3.5 space-y-2.5">
          {/* Search + From + To Row */}
          <div className="grid grid-cols-12 gap-2">
            <div className="relative col-span-6">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={rightSearch}
                onChange={(e) => setRightSearch(e.target.value)}
                placeholder="Поиск..."
                aria-label="Поиск целевого скина"
                className="w-full h-9 pl-8 pr-2.5 rounded-[2px] bb-input text-xs"
              />
            </div>
            <div className="relative col-span-3">
              <BearCoinIcon className="w-3 h-3 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="number"
                value={rightMin}
                onChange={(e) => setRightMin(e.target.value)}
                placeholder="От"
                aria-label="Минимальная цена цели"
                className="w-full h-9 pl-7 pr-2 rounded-[2px] bb-input text-xs"
              />
            </div>
            <div className="relative col-span-3">
              <BearCoinIcon className="w-3 h-3 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="number"
                value={rightMax}
                onChange={(e) => setRightMax(e.target.value)}
                placeholder="До"
                aria-label="Максимальная цена цели"
                className="w-full h-9 pl-7 pr-2 rounded-[2px] bb-input text-xs"
              />
            </div>
          </div>

          {/* Full-Width 6-Tab Multiplier Strip */}
          <div className="grid grid-cols-6 bg-[#1a1c21] rounded-[2px] p-1 border border-white/[0.05]">
            {MULTIPLIERS.map((m) => (
              <button
                key={m}
                type="button"
                disabled={!isAuthenticated || isSpinning}
                onClick={() => {
                  if (isSpinning) return;
                  setSpinSnapshot(null);
                  setUpgradeResult(null);
                  setNeedleDeg(IDLE_NEEDLE_DEG);
                  pickMultiplier(m);
                }}
                className={`py-2 rounded-[2px] text-xs font-mono-num font-semibold transition-colors disabled:opacity-45 cursor-pointer ${
                  isAuthenticated && activeMultiplier === m
                    ? 'bg-[#343842] text-white'
                    : 'text-[#8e95a2] hover:text-white'
                }`}
              >
                x{m}
              </button>
            ))}
          </div>

          {!isAuthenticated ? (
            <div className="py-12 text-center space-y-3">
              <p className="text-xs text-slate-400">
                Список доступных для апгрейда скинов откроется после входа в аккаунт.
              </p>
              <button
                type="button"
                onClick={onRequireAuth}
                className="px-5 py-2 rounded-[2px] bg-[#2f343d] hover:bg-[#3a404c] border border-white/10 text-white text-xs font-bold uppercase tracking-wider cursor-pointer"
              >
                Авторизоваться
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-[300px] overflow-y-auto pr-1">
              {filteredTargets.map((skin) => {
                const selected = selectedTarget?.id === skin.id;
                const rarityColor = RARITY_META[skin.rarity].color;
                return (
                  <button
                    key={skin.id}
                    type="button"
                    onClick={() => {
                      if (isSpinning) return;
                      triggerSound('pick_up');
                      setSpinSnapshot(null);
                      setUpgradeResult(null);
                      setNeedleDeg(IDLE_NEEDLE_DEG);
                      setActiveMultiplier(null);
                      setSelectedTargetId(skin.id);
                    }}
                    className={`bb-skin-tile rounded-[2px] p-2.5 text-left relative overflow-hidden cursor-pointer ${
                      selected ? 'ring-1 ring-[#30b071]' : ''
                    }`}
                    style={{ borderBottom: `2px solid ${rarityColor}` }}
                  >
                    <div
                      className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 opacity-25"
                      style={{
                        background: `radial-gradient(ellipse at 50% 100%, ${rarityColor}66 0%, transparent 72%)`,
                      }}
                    />
                    <div className="font-mono-num text-[11px] text-slate-100 font-bold mb-1 inline-flex items-center gap-1 relative z-10">
                      <span>{skin.basePrice.toLocaleString('ru-RU')}</span>
                      <BearCoinIcon className="w-3 h-3" />
                    </div>
                    <div className="h-14 mb-1.5 relative z-10">
                      <WeaponArtwork
                        imageUrl={skin.imageUrl}
                        weapon={skin.weapon}
                        skinName={skin.skinName}
                        category={skin.category}
                        rarity={skin.rarity}
                        accentColor={skin.accentColor}
                        secondaryColor={skin.secondaryColor}
                      />
                    </div>
                    <div className="text-[11px] font-semibold text-white truncate relative z-10">
                      {skin.weapon} | {skin.skinName}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
