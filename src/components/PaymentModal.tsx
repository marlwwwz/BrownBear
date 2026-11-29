import { useMemo, useState } from 'react';
import { CheckCircle2, CreditCard, History, QrCode, Ticket, Wallet, X } from 'lucide-react';
import type { PaymentRecord } from '../types';
import {
  computeDepositTotals,
  evaluateHourlyDepositLimit,
  MAX_HOURLY_DEPOSIT,
} from '../lib/gameRules';
import { useSoundEffects } from '../hooks/useSoundEffects';
import { BearCoinIcon, CountryFlagIcon } from './BrandAssets';

interface PaymentModalProps {
  open: boolean;
  payments: PaymentRecord[];
  onClose: () => void;
  onDepositApi: (params: {
    amount: number;
    methodId: string;
    methodLabel: string;
    methodBonusPct: number;
    currency: string;
    promoCode: string;
  }) => Promise<void>;
}

const CURRENCIES: Array<{
  code: 'RUB' | 'BYN' | 'KZT' | 'UZS' | 'UAH' | 'USD' | 'EUR';
  label: string;
}> = [
  { code: 'RUB', label: 'RUB' },
  { code: 'BYN', label: 'BYN' },
  { code: 'KZT', label: 'KZT' },
  { code: 'UZS', label: 'UZS' },
  { code: 'UAH', label: 'UAH' },
  { code: 'USD', label: 'USD' },
  { code: 'EUR', label: 'EUR' },
];

const PAYMENT_METHODS = [
  { id: 'sbp1', label: 'СБП #1', bonusPct: 0, color: '#38bdf8' },
  { id: 'sbp2', label: 'СБП #2', bonusPct: 0, color: '#a855f7' },
  { id: 'sbp3', label: 'СБП #3', bonusPct: 0, color: '#22c55e' },
  { id: 'card_mir', label: 'CARD / MIR', bonusPct: 0, color: '#16a34a' },
  { id: 'p2p_visa', label: 'P2P VISA/MC', bonusPct: 0, color: '#f97316' },
  { id: 'trc20', label: 'TRC20', bonusPct: 5, color: '#10b981' },
  { id: 'erc20', label: 'ERC20', bonusPct: 5, color: '#10b981' },
  { id: 'bep20', label: 'BEP20', bonusPct: 5, color: '#10b981' },
  { id: 'ton_usdt', label: 'TON USDT', bonusPct: 5, color: '#0ea5e9' },
  { id: 'btc', label: 'BTC', bonusPct: 5, color: '#f97316' },
  { id: 'trx', label: 'TRX', bonusPct: 5, color: '#ef4444' },
  { id: 'solana', label: 'SOLANA', bonusPct: 0, color: '#8b5cf6' },
  { id: 'skins', label: 'SKINS', bonusPct: 5, color: '#818cf8' },
];

export function PaymentModal({ open, payments, onClose, onDepositApi }: PaymentModalProps) {
  const { triggerSound } = useSoundEffects();
  const [currency, setCurrency] = useState<'RUB' | 'BYN' | 'KZT' | 'UZS' | 'UAH' | 'USD' | 'EUR'>('RUB');
  const [promoCode, setPromoCode] = useState('');
  const [appliedPromo, setAppliedPromo] = useState('');
  const [selectedMethodId, setSelectedMethodId] = useState('sbp1');
  const [amountInput, setAmountInput] = useState('2500');
  const [step, setStep] = useState<'select' | 'checkout' | 'history' | 'success'>('select');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastCredited, setLastCredited] = useState(0);

  const selectedMethod =
    PAYMENT_METHODS.find((m) => m.id === selectedMethodId) ?? PAYMENT_METHODS[0];
  const numericAmount = Number(amountInput) || 0;

  const limitInfo = useMemo(
    () => evaluateHourlyDepositLimit(payments, numericAmount),
    [payments, numericAmount]
  );

  const totals = useMemo(
    () => computeDepositTotals(numericAmount, selectedMethod.bonusPct, appliedPromo),
    [numericAmount, selectedMethod.bonusPct, appliedPromo]
  );

  if (!open) return null;

  const handleApplyPromo = () => {
    setAppliedPromo(promoCode.trim().toUpperCase());
  };

  const handleGoCheckout = () => {
    setErrorMsg(null);
    if (!limitInfo.allowed) {
      setErrorMsg(limitInfo.reason || 'Превышен часовой лимит пополнения');
      return;
    }
    setStep('checkout');
  };

  const handleConfirmVirtualPayment = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      await onDepositApi({
        amount: numericAmount,
        methodId: selectedMethod.id,
        methodLabel: selectedMethod.label,
        methodBonusPct: selectedMethod.bonusPct,
        currency,
        promoCode: appliedPromo,
      });
      triggerSound('coin');
      setLastCredited(totals.totalCredited);
      setStep('success');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Ошибка виртуального пополнения');
      setStep('select');
    } finally {
      setBusy(false);
    }
  };

  const usedPct = Math.min(100, Math.round((limitInfo.usedLastHour / MAX_HOURLY_DEPOSIT) * 100));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Оплата и пополнение баланса"
      className="fixed inset-0 z-50 bg-black/78 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="w-full max-w-[510px] max-h-[90vh] overflow-y-auto rounded-[6px] bg-[#242931] border border-white/15 shadow-2xl">
        {/* Modal Header */}
        <header className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between sticky top-0 bg-[#242931] z-10">
          <h2 className="text-base font-bold text-white">
            {step === 'history'
              ? 'История платежей'
              : step === 'checkout'
              ? `Страница оплаты · ${selectedMethod.label}`
              : 'Оплата'}
          </h2>
          <button
            type="button"
            onClick={() => {
              setStep('select');
              onClose();
            }}
            aria-label="Закрыть окно оплаты"
            className="p-1.5 rounded text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        {/* STEP: Payment History */}
        {step === 'history' && (
          <div className="p-5 space-y-3">
            {payments.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">Платежей пока нет.</div>
            ) : (
              payments.map((p) => (
                <div
                  key={p.id}
                  className="p-3.5 rounded-[4px] bg-[#303640] border border-white/[0.07] flex items-center justify-between"
                >
                  <div>
                    <div className="text-xs font-bold text-white">{p.methodLabel}</div>
                    <div className="font-mono-num text-[11px] text-slate-400 mt-0.5">
                      {new Date(p.timestamp).toLocaleString('ru-RU')}
                    </div>
                  </div>
                  <div className="text-right font-mono-num">
                    <div className="text-sm font-bold text-white">
                      {p.totalCredited.toLocaleString('ru-RU')} {p.currency}
                    </div>
                    <div className="text-[11px] font-semibold text-[#34a86e]">{p.status}</div>
                  </div>
                </div>
              ))
            )}
            <button
              type="button"
              onClick={() => setStep('select')}
              className="w-full py-2.5 rounded-[4px] bg-[#353c47] hover:bg-[#3f4754] text-xs font-bold text-white cursor-pointer"
            >
              Назад к оплате
            </button>
          </div>
        )}

        {/* STEP: Virtual Checkout Page Simulation */}
        {step === 'checkout' && (
          <div className="p-5 space-y-4">
            <div className="p-4 rounded-[6px] bg-[#1b2027] border border-white/10 space-y-3 text-center">
              <div className="mx-auto w-24 h-24 rounded-lg bg-white p-2 flex items-center justify-center text-slate-900">
                <QrCode className="w-20 h-20" />
              </div>
              <div className="text-xs text-slate-300">
                Виртуальный платёжный шлюз ({selectedMethod.label}) · Списание реальных средств не
                производится
              </div>
              <div className="font-mono-num text-2xl font-extrabold text-white">
                {numericAmount.toLocaleString('ru-RU')} {currency}
              </div>
              {totals.bonusAmount > 0 && (
                <div className="text-xs text-[#34a86e] font-mono-num">
                  + {totals.bonusAmount.toLocaleString('ru-RU')} бонус → Итого к зачислению:{' '}
                  {totals.totalCredited.toLocaleString('ru-RU')} Bear Coins
                </div>
              )}
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleConfirmVirtualPayment}
                disabled={busy}
                className="flex-1 py-3 rounded-[4px] bg-[#2ea066] hover:bg-[#258a57] text-white text-xs font-bold uppercase tracking-wider cursor-pointer"
              >
                {busy ? 'Обработка...' : 'Подтвердить оплату'}
              </button>
              <button
                type="button"
                onClick={() => setStep('select')}
                className="px-4 py-3 rounded-[4px] bg-[#353c47] text-xs font-semibold text-slate-200 cursor-pointer"
              >
                Отмена
              </button>
            </div>
          </div>
        )}

        {/* STEP: Success */}
        {step === 'success' && (
          <div className="p-6 text-center space-y-4">
            <CheckCircle2 className="w-12 h-12 text-[#34a86e] mx-auto" />
            <h3 className="text-lg font-bold text-white">Виртуальный платёж проведён!</h3>
            <p className="text-xs text-slate-300 inline-flex items-center gap-1 justify-center">
              <span>На ваш баланс зачислено</span>
              <strong className="text-[#34a86e] font-mono-num inline-flex items-center gap-1">
                +{lastCredited.toLocaleString('ru-RU')} <BearCoinIcon className="w-3.5 h-3.5" />
              </strong>
              <span>Bear Coins.</span>
            </p>
            <button
              type="button"
              onClick={() => {
                setStep('select');
                onClose();
              }}
              className="w-full py-2.5 rounded-[4px] bg-[#2ea066] hover:bg-[#258a57] text-white text-xs font-bold uppercase cursor-pointer"
            >
              Отлично
            </button>
          </div>
        )}

        {/* STEP: Main Payment Method Selection */}
        {step === 'select' && (
          <div className="p-5 space-y-4">
            {/* Flag Currency Selector */}
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-slate-300">Выберите валюту</div>
              <div className="grid grid-cols-7 gap-1.5">
                {CURRENCIES.map((c) => (
                  <button
                    key={c.code}
                    type="button"
                    aria-label={`Валюта ${c.label}`}
                    onClick={() => setCurrency(c.code)}
                    className={`py-2 rounded-[4px] border flex items-center justify-center transition-colors cursor-pointer ${
                      currency === c.code
                        ? 'bg-[#363d48] border-[#2ea066]'
                        : 'bg-[#1e2329] border-white/[0.07] hover:bg-[#2a313b]'
                    }`}
                  >
                    <CountryFlagIcon code={c.code} />
                  </button>
                ))}
              </div>
            </div>

            {/* Promo code */}
            <div className="p-3 rounded-[4px] bg-[#20252b] border border-white/[0.07] space-y-2">
              <div className="text-xs font-bold text-white">У вас есть промокод?</div>
              <div className="text-[11px] text-slate-400">
                Попробуйте: <span className="font-mono-num text-slate-200">BROWNBEAR</span> (+25%)
                или <span className="font-mono-num text-slate-200">BONUS50</span> (+50%)
              </div>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Ticket className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={promoCode}
                    onChange={(e) => setPromoCode(e.target.value)}
                    placeholder="Введите промокод"
                    aria-label="Промокод"
                    className="w-full pl-8 pr-3 py-2 rounded-[4px] bg-[#181c21] border border-white/10 text-xs text-white"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleApplyPromo}
                  className="px-4 py-2 rounded-[4px] bg-[#2ea066] hover:bg-[#258a57] text-white text-xs font-bold uppercase cursor-pointer"
                >
                  Применить
                </button>
              </div>
              {appliedPromo && (
                <div className="text-[11px] font-semibold text-[#34a86e]">
                  {totals.promoValid
                    ? `Промокод ${appliedPromo} активирован (+${totals.promoBonusPct}%)`
                    : `Промокод ${appliedPromo} не найден`}
                </div>
              )}
            </div>

            {/* Methods Grid */}
            <div className="grid grid-cols-3 gap-2">
              {PAYMENT_METHODS.map((m) => {
                const active = selectedMethodId === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelectedMethodId(m.id)}
                    className={`relative p-3 rounded-[4px] border text-center transition-all cursor-pointer ${
                      active
                        ? 'bg-[#363d48] border-[#2ea066]'
                        : 'bg-[#31363f] border-white/[0.06] hover:bg-[#383e48]'
                    }`}
                  >
                    {m.bonusPct > 0 && (
                      <span className="absolute top-1.5 right-1.5 px-1 py-0.5 rounded bg-[#2ea066]/25 text-[#6ee7b7] text-[9px] font-bold">
                        +{m.bonusPct}%
                      </span>
                    )}
                    <CreditCard className="w-5 h-5 mx-auto mb-1.5" style={{ color: m.color }} />
                    <div className="text-[11px] font-bold text-white">{m.label}</div>
                  </button>
                );
              })}
            </div>

            {/* Product & Amount Input */}
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400">Продукт:</span>
                <span className="font-bold text-white">Bear Coins</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300 font-semibold">Сумма пополнения</span>
                <span className="font-mono-num text-[#34a86e] font-bold inline-flex items-center gap-1">
                  <span>Итого: {totals.totalCredited.toLocaleString('ru-RU')}</span>
                  <BearCoinIcon className="w-3 h-3" />
                </span>
              </div>
              <input
                type="number"
                min={10}
                max={10000}
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                aria-label="Сумма пополнения"
                className="w-full px-3 py-2.5 rounded-[4px] bg-[#181c21] border border-white/10 font-mono-num text-sm font-bold text-white"
              />
              <div className="grid grid-cols-4 gap-1.5">
                {[500, 1500, 5000, 10000].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setAmountInput(String(val))}
                    className="py-1.5 rounded-[4px] bg-[#1e2329] hover:bg-[#313742] border border-white/[0.08] font-mono-num text-xs text-slate-200 cursor-pointer"
                  >
                    {val.toLocaleString('ru-RU')}
                  </button>
                ))}
              </div>
            </div>

            {/* Hourly 10,000 Limit Card */}
            <div className="p-3.5 rounded-[4px] bg-[#1d222b] border border-white/10 space-y-2">
              <div className="text-xs font-bold text-white">Лимит пополнения</div>
              <div className="text-xs text-slate-300 font-mono-num">
                Доступно {limitInfo.remainingLastHour.toLocaleString('ru-RU')} из 10 000 BearCoins за
                час
              </div>
              <div className="h-1.5 rounded-full bg-[#2f3642] overflow-hidden">
                <div
                  className="h-full bg-[#f59e0b] rounded-full transition-all"
                  style={{ width: `${usedPct}%` }}
                />
              </div>
              <div className="text-[11px] text-slate-400">
                Бонусы промокодов и способов оплаты не входят в лимит. Виртуальное пополнение без
                реальной оплаты.
              </div>
            </div>

            {errorMsg && (
              <div className="p-2.5 rounded-[4px] bg-red-500/15 border border-red-500/40 text-xs text-red-200">
                {errorMsg}
              </div>
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleGoCheckout}
                className="flex-1 py-3 rounded-[4px] bg-[#2ea066] hover:bg-[#258a57] text-white text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer"
              >
                <Wallet className="w-4 h-4" />
                <span>Оплатить</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setStep('select');
                  onClose();
                }}
                className="px-4 py-3 rounded-[4px] bg-[#353c47] hover:bg-[#3f4754] text-xs font-bold text-white uppercase cursor-pointer"
              >
                Закрыть
              </button>
            </div>

            <button
              type="button"
              onClick={() => setStep('history')}
              className="w-full py-2 flex items-center justify-center gap-1.5 text-xs font-bold text-slate-300 hover:text-white uppercase cursor-pointer"
            >
              <History className="w-3.5 h-3.5" />
              <span>История платежей</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
