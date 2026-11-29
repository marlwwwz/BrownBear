import { useMemo, useState } from 'react';
import { Info, Search, Sparkles, X } from 'lucide-react';
import { motion } from 'motion/react';
import type { InventoryItem, RarityTier } from '../types';
import { RARITY_META } from '../lib/gameRules';
import { WeaponArtwork } from './WeaponArtwork';
import { BearCoinIcon, WeaponSilhouette } from './BrandAssets';
import { useSoundEffects } from '../hooks/useSoundEffects';

interface ContractsViewProps {
  isAuthenticated: boolean;
  inventory: InventoryItem[];
  onExecuteContractApi: (
    instanceIds: string[],
    mode: 'normal' | 'native' | 'covert'
  ) => Promise<{ resultItem: InventoryItem; totalInput: number }>;
  onRequireAuth: () => void;
}

export function ContractsView({
  isAuthenticated,
  inventory,
  onExecuteContractApi,
  onRequireAuth,
}: ContractsViewProps) {
  const { triggerSound } = useSoundEffects();
  const [mode, setMode] = useState<'normal' | 'native' | 'covert'>('normal');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [rarityFilter, setRarityFilter] = useState<RarityTier | 'all'>('all');
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<{ item: InventoryItem; totalInput: number } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const selectedItems = useMemo(
    () => inventory.filter((i) => selectedIds.includes(i.instanceId)),
    [inventory, selectedIds]
  );

  const totalValue = useMemo(
    () => Math.round(selectedItems.reduce((s, i) => s + i.price, 0) * 100) / 100,
    [selectedItems]
  );

  const minRange = Math.round(totalValue * (mode === 'covert' ? 0.5 : mode === 'native' ? 0.4 : 0.3));
  const maxRange = Math.round(totalValue * (mode === 'covert' ? 12 : mode === 'native' ? 6 : 10));

  const filteredInventory = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inventory.filter((item) => {
      if (rarityFilter !== 'all' && item.rarity !== rarityFilter) return false;
      if (q && !`${item.weapon} ${item.skinName}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [inventory, search, rarityFilter]);

  const toggleItem = (id: string) => {
    setResult(null);
    setErrorMsg(null);
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 10) return prev;
      return [...prev, id];
    });
  };

  const handleRun = async () => {
    if (selectedIds.length < 3 || running) return;
    setRunning(true);
    setErrorMsg(null);
    try {
      const res = await onExecuteContractApi(selectedIds, mode);
      setResult({ item: res.resultItem, totalInput: res.totalInput });
      setSelectedIds([]);
      triggerSound('case_win', {
        isRare: res.resultItem.rarity === 'gold' || res.resultItem.rarity === 'covert',
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Ошибка выполнения контракта');
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="p-4 md:p-6 pb-20 md:pb-8 max-w-[1120px] mx-auto space-y-4 relative z-10">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-[26px] font-bold tracking-wider text-white uppercase leading-none">
          КОНТРАКТ ОБМЕНА
        </h1>
        <div className="flex bg-[#1a1c21] border border-white/[0.06] rounded-[2px] p-1">
          {(
            [
              { id: 'normal', label: 'Обычный' },
              { id: 'native', label: 'Нативный' },
              { id: 'covert', label: 'Тайный' },
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMode(m.id)}
              className={`px-4 py-1.5 rounded-[2px] text-xs font-semibold transition-colors cursor-pointer ${
                mode === m.id ? 'bg-[#343842] text-white' : 'text-[#8e95a2] hover:text-white'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </header>

      <div className="bb-glass-panel rounded-[2px] px-4 py-3 flex items-center gap-3 text-xs text-slate-300">
        <Info className="w-4 h-4 text-slate-400 shrink-0" />
        <span>
          <strong className="text-white uppercase">
            {mode === 'covert' ? 'Тайный' : mode === 'native' ? 'Нативный' : 'Обычный'} режим:
          </strong>{' '}
          Обмениваете от 3 до 10 предметов на случайный предмет в диапазоне{' '}
          {mode === 'covert' ? 'x0.5 - x12' : mode === 'native' ? 'x0.4 - x6' : 'x0.3 - x10'} от суммы.
        </span>
      </div>

      {result && (
        <motion.div
          initial={{ opacity: 0, y: 10, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.24 }}
          className="rounded-[2px] bg-[#1a2621]/92 backdrop-blur-md border border-[#30b071]/50 p-4 flex flex-wrap items-center justify-between gap-4"
        >
          <div className="flex items-center gap-3">
            <div className="w-20 h-14">
              <WeaponArtwork
                imageUrl={result.item.imageUrl}
                weapon={result.item.weapon}
                skinName={result.item.skinName}
                category={result.item.category}
                rarity={result.item.rarity}
                accentColor={result.item.accentColor}
                secondaryColor={result.item.secondaryColor}
              />
            </div>
            <div>
              <div className="text-xs text-[#6ee7b7] font-bold">Контракт выполнен!</div>
              <div className="text-sm font-bold text-white">
                {result.item.weapon} | {result.item.skinName} [{result.item.wear}]
              </div>
              <div className="font-mono-num text-xs text-slate-300 flex items-center gap-1.5">
                <span>Вложено: {result.totalInput.toLocaleString('ru-RU')}</span>
                <BearCoinIcon className="w-3 h-3" />
                <span>→ Получено:</span>
                <span className="text-[#34a86e] font-bold inline-flex items-center gap-1">
                  {result.item.price.toLocaleString('ru-RU')}
                  <BearCoinIcon className="w-3 h-3" />
                </span>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setResult(null)}
            className="px-3 py-1.5 rounded-[2px] bg-[#2c3038] text-xs text-white cursor-pointer"
          >
            Закрыть
          </button>
        </motion.div>
      )}

      {/* Inventory Selection */}
      <section className="bb-glass-panel rounded-[2px] p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-white">Мои предметы</h2>
            <p className="text-xs text-slate-400">Выберите скин для контракта</p>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Поиск..."
                aria-label="Поиск скинов для контракта"
                className="h-9 pl-8 pr-3 rounded-[2px] bb-input text-xs"
              />
            </div>
            <select
              value={rarityFilter}
              onChange={(e) => setRarityFilter(e.target.value as RarityTier | 'all')}
              aria-label="Фильтр редкости"
              className="h-9 px-3 rounded-[2px] bb-input text-xs"
            >
              <option value="all">Редкость</option>
              <option value="milspec">Армейское</option>
              <option value="restricted">Запрещённое</option>
              <option value="classified">Засекреченное</option>
              <option value="covert">Тайное</option>
              <option value="gold">Ножи и перчатки</option>
            </select>
          </div>
        </div>

        {!isAuthenticated ? (
          <div className="py-12 text-center space-y-3">
            <p className="text-xs text-slate-300">
              Войдите в аккаунт, чтобы увидеть свой инвентарь и создавать контракты обмена.
            </p>
            <button
              type="button"
              onClick={onRequireAuth}
              className="bb-btn-emerald px-5 py-2 rounded-[2px] text-white text-xs font-bold uppercase tracking-wider cursor-pointer"
            >
              Войти в аккаунт
            </button>
          </div>
        ) : filteredInventory.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-400">
            Ничего не найдено. У вас нет предметов или попробуйте изменить фильтры.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2.5 max-h-[260px] overflow-y-auto pr-1">
            {filteredInventory.map((item) => {
              const selected = selectedIds.includes(item.instanceId);
              const rarityColor = RARITY_META[item.rarity].color;
              return (
                <button
                  key={item.instanceId}
                  type="button"
                  onClick={() => toggleItem(item.instanceId)}
                  className={`bb-skin-tile p-2 rounded-[2px] text-left relative overflow-hidden cursor-pointer ${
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
                  <div className="font-mono-num text-[10px] text-slate-200 font-bold mb-1 inline-flex items-center gap-1 relative z-10">
                    <span>{item.price.toLocaleString('ru-RU')}</span>
                    <BearCoinIcon className="w-2.5 h-2.5" />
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
        )}
      </section>

      {/* Bottom 10-slot Tray with AK-47 Silhouette Watermarks */}
      <section className="bb-glass-panel rounded-[2px] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="font-mono-num text-sm font-bold text-white">
              {selectedItems.length} из 10 выбрано{' '}
              <span className="text-xs font-normal text-slate-400">(Мин. 3 предмета)</span>
            </div>
            {totalValue > 0 && (
              <div className="text-xs text-slate-300 font-mono-num mt-0.5 inline-flex items-center gap-1">
                <span>Сумма: {totalValue.toLocaleString('ru-RU')}</span>
                <BearCoinIcon className="w-3 h-3" />
                <span>
                  · Возможный дроп: {minRange.toLocaleString('ru-RU')} –{' '}
                  {maxRange.toLocaleString('ru-RU')}
                </span>
                <BearCoinIcon className="w-3 h-3" />
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleRun}
            disabled={selectedItems.length < 3 || running}
            className="bb-btn-emerald bb-cta-shine px-5 py-2.5 rounded-[2px] disabled:opacity-45 text-white text-xs font-bold uppercase tracking-wider flex items-center gap-2 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>{running ? 'Создание...' : 'Создать контракт'}</span>
          </button>
        </div>

        {errorMsg && (
          <div className="p-2.5 rounded-[2px] bg-red-500/15 border border-red-500/40 text-xs text-red-200">
            {errorMsg}
          </div>
        )}

        <div className="grid grid-cols-5 md:grid-cols-10 gap-2">
          {Array.from({ length: 10 }).map((_, idx) => {
            const item = selectedItems[idx];
            return (
              <div
                key={idx}
                className="bb-slot-recessed h-20 rounded-[2px] flex flex-col items-center justify-center p-1.5 relative"
              >
                {item ? (
                  <>
                    <button
                      type="button"
                      onClick={() => toggleItem(item.instanceId)}
                      aria-label={`Убрать ${item.skinName}`}
                      className="absolute top-1 right-1 text-slate-400 hover:text-white cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                    <div className="w-full h-11">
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
                    <div className="font-mono-num text-[10px] text-[#34a86e] font-bold">
                      {item.price.toLocaleString('ru-RU')}
                    </div>
                  </>
                ) : (
                  <WeaponSilhouette className="w-16 h-8 opacity-80" />
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
