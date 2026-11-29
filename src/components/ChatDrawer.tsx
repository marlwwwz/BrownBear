import { useState, useRef, useEffect } from 'react';
import { Send, X } from 'lucide-react';
import type { ChatMessage, UserProfile } from '../types';
import { RARITY_META } from '../lib/gameRules';
import { BearCoinIcon } from './BrandAssets';

interface ChatDrawerProps {
  messages: ChatMessage[];
  onlineCount: number;
  user: UserProfile | null;
  onSendMessage: (text: string, shareItemId?: string) => void;
  onRequireAuth: () => void;
}

export function ChatDrawer({
  messages,
  onlineCount,
  user,
  onSendMessage,
  onRequireAuth,
}: ChatDrawerProps) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [shareItemId, setShareItemId] = useState<string>('');
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open && listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, open]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    const clean = text.trim();
    if (!clean) return;
    onSendMessage(clean, shareItemId || undefined);
    setText('');
    setShareItemId('');
  };

  return (
    <>
      {/* Sleek SkinBro Circular Operator Chat Widget */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? 'Закрыть чат игроков' : 'Открыть чат игроков'}
        title={`Чат игроков · Онлайн: ${onlineCount}`}
        className="fixed bottom-[68px] md:bottom-4 right-3 md:right-4 lg:right-[280px] z-40 group cursor-pointer"
      >
        <div className="relative w-12 h-12 rounded-full border-2 border-white/20 group-hover:border-[#30b071] bg-[#202329] shadow-[0_10px_28px_rgba(0,0,0,0.7)] overflow-hidden transition-all group-hover:scale-105">
          <img
            src="/src/assets/images/operator_ct_profile_1795779351766.jpg"
            alt=""
            className="w-full h-full object-cover object-top"
          />
        </div>
        <span className="absolute -top-1 -right-1 min-w-[20px] h-5 px-1 rounded-full bg-[#26935d] border border-[#181a1f] text-[10px] font-mono-num font-bold text-white flex items-center justify-center shadow">
          {onlineCount}
        </span>
      </button>

      {/* Chat Drawer Panel */}
      {open && (
        <section
          aria-label="Онлайн чат игроков"
          className="fixed bottom-[126px] md:bottom-20 right-3 md:right-4 lg:right-[280px] z-50 w-[min(360px,calc(100vw-1.5rem))] h-[420px] rounded-[4px] bg-[#1e2128] border border-white/15 shadow-2xl flex flex-col overflow-hidden"
        >
          <header className="px-4 py-3 bg-[#181a1f] border-b border-white/[0.08] flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-white">Чат BrownBear</h3>
              <p className="text-[11px] text-slate-400 font-mono-num">
                В сети: {onlineCount} · WebSocket Real-Time
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Закрыть чат"
              className="p-1.5 rounded-[2px] text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </header>

          <div ref={listRef} className="flex-1 overflow-y-auto p-3 space-y-2.5">
            {messages.length === 0 ? (
              <div className="text-center text-xs text-slate-500 py-10">
                Сообщений пока нет. Напишите первым!
              </div>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className="p-2.5 rounded-[2px] bg-[#252931] border border-white/[0.06] space-y-1.5"
                >
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <img
                        src={m.userAvatar}
                        alt={m.userName}
                        referrerPolicy="no-referrer"
                        className="w-5 h-5 rounded-[2px] object-cover"
                      />
                      <span className="font-semibold text-white">{m.userName}</span>
                      <span className="text-[10px] font-mono-num text-[#f59e0b]">
                        Ур.{m.userLevel}
                      </span>
                    </div>
                    <span className="text-[10px] font-mono-num text-slate-500">
                      {new Date(m.timestamp).toLocaleTimeString('ru-RU', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <p className="text-xs text-slate-200 break-words leading-relaxed">{m.text}</p>
                  {m.sharedDrop && (
                    <div
                      className="px-2.5 py-1.5 rounded-[2px] bg-[#1a1d23] border border-white/10 flex items-center justify-between text-[11px]"
                      style={{ borderBottom: `2px solid ${RARITY_META[m.sharedDrop.rarity].color}` }}
                    >
                      <span className="text-slate-200 truncate">
                        {m.sharedDrop.weapon} | {m.sharedDrop.skinName}
                      </span>
                      <span className="font-mono-num text-[#34a86e] font-semibold ml-2 inline-flex items-center gap-1">
                        {m.sharedDrop.price.toLocaleString('ru-RU')}
                        <BearCoinIcon className="w-3 h-3" />
                      </span>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          <form onSubmit={handleSubmit} className="p-2.5 bg-[#181a1f] border-t border-white/[0.08] space-y-2">
            {user && user.inventory.length > 0 && (
              <select
                value={shareItemId}
                onChange={(e) => setShareItemId(e.target.value)}
                aria-label="Прикрепить скин из инвентаря"
                className="w-full px-2.5 py-1.5 rounded-[2px] bb-input text-[11px] text-slate-300"
              >
                <option value="">Без прикрепления скина</option>
                {user.inventory.slice(0, 10).map((item) => (
                  <option key={item.instanceId} value={item.instanceId}>
                    Похвастаться: {item.weapon} | {item.skinName} ({item.price})
                  </option>
                ))}
              </select>
            )}
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={user ? 'Написать в чат...' : 'Войдите для отправки сообщений'}
                aria-label="Текст сообщения в чат"
                className="flex-1 px-3 py-2 rounded-[2px] bb-input text-xs"
              />
              <button
                type="submit"
                aria-label="Отправить сообщение"
                className="p-2.5 rounded-[2px] bb-btn-emerald text-white cursor-pointer"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </form>
        </section>
      )}
    </>
  );
}
