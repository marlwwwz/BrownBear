import { useEffect, useState } from 'react';
import { Volume2, VolumeX, X } from 'lucide-react';
import { useSoundEffects } from '../hooks/useSoundEffects';

interface QuickSettingsModalProps {
  open: boolean;
  language: 'RU' | 'EN';
  soundEnabled: boolean;
  volume: number;
  onClose: () => void;
  onSave: (language: 'RU' | 'EN', soundEnabled: boolean, volume: number) => Promise<void>;
}

export function QuickSettingsModal({
  open,
  language,
  soundEnabled,
  volume,
  onClose,
  onSave,
}: QuickSettingsModalProps) {
  const { setSoundEnabledState, setSoundVolumeState, triggerSound } = useSoundEffects();
  const [lang, setLang] = useState<'RU' | 'EN'>(language);
  const [enabled, setEnabled] = useState(soundEnabled);
  const [vol, setVol] = useState(volume);

  useEffect(() => {
    if (open) {
      setLang(language);
      setEnabled(soundEnabled);
      setVol(volume);
    }
  }, [open, language, soundEnabled, volume]);

  if (!open) return null;

  const handleToggle = () => {
    const next = !enabled;
    setEnabled(next);
    setSoundEnabledState(next);
    if (next) {
      triggerSound('coin');
    }
  };

  const handleSave = async () => {
    setSoundEnabledState(enabled);
    setSoundVolumeState(vol);
    await onSave(lang, enabled, vol);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Настройки звука и языка"
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md rounded-xl bg-[#272c33] border border-white/15 p-5 space-y-4">
        <header className="flex items-center justify-between">
          <h2 className="text-base font-bold text-white">Настройки</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть настройки"
            className="p-1 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        <div className="space-y-1.5 text-xs">
          <label className="font-semibold text-slate-300">Язык</label>
          <select
            value={lang}
            onChange={(e) => setLang(e.target.value as 'RU' | 'EN')}
            className="w-full px-3 py-2.5 rounded-lg bg-[#1d2229] border border-white/10 text-white"
          >
            <option value="RU">RU — Русский</option>
            <option value="EN">EN — English</option>
          </select>
        </div>

        <div className="flex items-center justify-between rounded-lg bg-[#1d2229] border border-white/10 px-3.5 py-2.5 text-xs">
          <div className="flex items-center gap-2.5">
            {enabled ? (
              <Volume2 className="w-4 h-4 text-[#34a86e]" />
            ) : (
              <VolumeX className="w-4 h-4 text-slate-400" />
            )}
            <div>
              <div className="font-semibold text-white">Звуковые эффекты</div>
              <div className="text-[11px] text-slate-400">
                {enabled ? 'Кейсы, апгрейды и дуэли озвучены' : 'Звуковые сигналы отключены'}
              </div>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={enabled}
            aria-label="Переключить звуковые эффекты"
            onClick={handleToggle}
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
              enabled ? 'bg-[#2ea066]' : 'bg-[#3b4351]'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                enabled ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        <div className={`space-y-1.5 text-xs transition-opacity ${enabled ? 'opacity-100' : 'opacity-45'}`}>
          <div className="flex justify-between">
            <span className="font-semibold text-slate-300">Громкость звуковых эффектов</span>
            <span className="font-mono-num text-white">{Math.round(vol * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            disabled={!enabled}
            value={vol}
            onChange={(e) => {
              const nextVol = Number(e.target.value);
              setVol(nextVol);
              setSoundVolumeState(nextVol);
            }}
            aria-label="Громкость звуковых эффектов"
            className="w-full accent-[#2ea066]"
          />
        </div>

        <div className="flex gap-2 pt-2">
          <button
            type="button"
            onClick={handleSave}
            className="flex-1 py-2.5 rounded-lg bg-[#2ea066] hover:bg-[#258a57] text-white text-xs font-bold uppercase cursor-pointer"
          >
            Сохранить
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-lg bg-[#353c47] text-xs font-bold text-white uppercase cursor-pointer"
          >
            Закрыть
          </button>
        </div>
      </div>
    </div>
  );
}
