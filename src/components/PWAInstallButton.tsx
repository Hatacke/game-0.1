import React, { useState } from 'react';
import { Check, Copy, Download, Share, Smartphone, WifiOff, X } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'icon' | 'full';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'icon' }) => {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [copied, setCopied] = useState(false);

  // Automatically hide when already running as an installed standalone PWA
  if (isInstalled) {
    return null;
  }

  const handlePress = async () => {
    soundEngine.uiClick();
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) {
        setShowGuide(true);
      }
      return;
    }
    setShowGuide(true);
  };

  const handleCopyLink = async () => {
    soundEngine.uiClick();
    const url = typeof window !== 'undefined' ? window.location.origin : '';
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  return (
    <>
      {variant === 'icon' ? (
        <button
          type="button"
          onClick={handlePress}
          title="Установить игру на телефон"
          aria-label="Установить игру на телефон"
          className="flex h-7 w-7 items-center justify-center rounded-lg border border-teal-400/45 bg-teal-500/12 text-teal-300 transition-colors hover:border-teal-300 hover:bg-teal-500/20 active:scale-95"
        >
          <Download className="h-3.5 w-3.5" />
        </button>
      ) : (
        <button
          type="button"
          onClick={handlePress}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-teal-400/50 bg-teal-500/15 py-2.5 text-xs font-semibold text-teal-200 transition-colors hover:bg-teal-500/25 active:scale-[0.98]"
        >
          <Smartphone className="h-4 w-4 text-teal-300" />
          <span>Установить игру на телефон</span>
        </button>
      )}

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-xs"
          onClick={() => {
            soundEngine.uiClick();
            setShowGuide(false);
          }}
        >
          <div
            className="w-full max-w-[360px] rounded-2xl border border-slate-700/85 bg-[#0C1322] p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <img
                  src="/src/assets/images/game_avatar_guardian_1796475655911.jpg"
                  alt="Рубеж: Хроники Разлома"
                  referrerPolicy="no-referrer"
                  className="h-11 w-11 shrink-0 rounded-xl border border-teal-400/50 object-cover shadow-[0_0_12px_rgba(45,212,191,0.2)]"
                />
                <div className="min-w-0">
                  <h3 className="font-display text-sm font-bold text-slate-100">
                    Установка на телефон
                  </h3>
                  <p className="mt-0.5 text-[11px] leading-snug text-slate-400">
                    Игра откроется на весь экран как отдельное приложение и будет работать офлайн.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  soundEngine.uiClick();
                  setShowGuide(false);
                }}
                aria-label="Закрыть окно установки"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3.5 space-y-2.5 text-xs">
              {isInstallable && (
                <button
                  type="button"
                  onClick={async () => {
                    soundEngine.uiClick();
                    const ok = await install();
                    if (ok) setShowGuide(false);
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-teal-400 py-2.5 text-xs font-bold text-slate-950 transition-transform active:scale-[0.98]"
                >
                  <Download className="h-4 w-4" />
                  Установить сейчас
                </button>
              )}

              {(!isAndroid || isIOS) && (
                <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-3">
                  <div className="flex items-center gap-1.5 font-semibold text-teal-300">
                    <Share className="h-3.5 w-3.5" />
                    <span>iPhone / iPad (Safari)</span>
                  </div>
                  <ol className="mt-1.5 list-decimal space-y-1 pl-4 text-[11px] leading-relaxed text-slate-300">
                    <li>Откройте ссылку на игру в браузере Safari.</li>
                    <li>
                      Нажмите кнопку <strong className="text-slate-100">«Поделиться»</strong> внизу экрана.
                    </li>
                    <li>
                      Выберите <strong className="text-slate-100">«На экран «Домой»»</strong> и нажмите{' '}
                      <strong className="text-slate-100">«Добавить»</strong>.
                    </li>
                  </ol>
                </div>
              )}

              {!isIOS && (
                <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-3">
                  <div className="flex items-center gap-1.5 font-semibold text-amber-300">
                    <Smartphone className="h-3.5 w-3.5" />
                    <span>Android (Chrome / Edge)</span>
                  </div>
                  <ol className="mt-1.5 list-decimal space-y-1 pl-4 text-[11px] leading-relaxed text-slate-300">
                    <li>Откройте ссылку на игру в Google Chrome.</li>
                    <li>
                      Нажмите меню <strong className="text-slate-100">⋮</strong> в правом верхнем углу.
                    </li>
                    <li>
                      Выберите <strong className="text-slate-100">«Установить приложение»</strong> (или «Добавить на гл. экран»).
                    </li>
                  </ol>
                </div>
              )}

              <button
                type="button"
                onClick={handleCopyLink}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700/80 bg-slate-900/90 py-2 text-xs font-semibold text-slate-200 transition-colors hover:border-teal-400/50 hover:text-teal-200 active:scale-[0.98]"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    <span className="text-emerald-300">Ссылка скопирована</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5 text-slate-400" />
                    <span>Скопировать ссылку для телефона</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="pointer-events-none fixed bottom-16 left-1/2 z-50 flex -translate-x-1/2 items-center gap-1.5 rounded-xl border border-amber-400/50 bg-slate-950/92 px-3 py-1.5 text-[11px] font-semibold text-amber-300 shadow-lg">
      <WifiOff className="h-3.5 w-3.5 shrink-0" />
      <span>Автономный режим — игра работает офлайн</span>
    </div>
  );
};
