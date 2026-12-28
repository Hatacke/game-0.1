import React, { useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  RefreshCw,
  WifiOff,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { APP_VERSION, IS_STORE_BUILD } from '../config/appVersion';
import {
  UpdateCheckResult,
  openUpdateDownloadUrl,
} from '../services/updateChecker';

interface UpdateCheckerPanelProps {
  checking: boolean;
  result: UpdateCheckResult | null;
  onCheckNow: () => Promise<void>;
}

export const UpdateCheckerPanel: React.FC<UpdateCheckerPanelProps> = ({
  checking,
  result,
  onCheckNow,
}) => {
  const [notesExpanded, setNotesExpanded] = useState(false);

  // В сторовской сборке (RuStore / Google Play) скрываем самообновление APK с GitHub
  if (IS_STORE_BUILD) {
    return (
      <div className="mt-3 rounded-xl border border-slate-800/90 bg-slate-900/70 p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="font-display text-xs font-semibold text-slate-100">
              Версия приложения
            </div>
            <div className="mt-0.5 font-mono-num text-[11px] text-slate-400">
              v{APP_VERSION} · Обновления через RuStore
            </div>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2 py-1 text-[11px] font-semibold text-emerald-300">
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>RuStore</span>
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-3 rounded-xl border border-slate-800/90 bg-slate-900/70 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="font-display text-xs font-semibold text-slate-100">
            Обновление игры
          </div>
          <div className="mt-0.5 font-mono-num text-[11px] text-slate-400">
            Версия: v{APP_VERSION}
          </div>
        </div>

        <button
          type="button"
          disabled={checking}
          onClick={() => {
            soundEngine.uiClick();
            void onCheckNow();
          }}
          className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-950/80 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 transition-colors hover:border-teal-400/50 hover:text-teal-200 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${checking ? 'animate-spin text-teal-300' : ''}`} />
          <span>{checking ? 'Проверка...' : 'Проверить обновления'}</span>
        </button>
      </div>

      {/* Статус: последняя версия */}
      {!checking && result?.status === 'up-to-date' && (
        <div className="mt-2 flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-300">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
          <span>Установлена последняя версия</span>
        </div>
      )}

      {/* Статус: ошибка / офлайн */}
      {!checking && result?.status === 'error' && (
        <div className="mt-2 flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-[11px] text-rose-300">
          <WifiOff className="h-3.5 w-3.5 shrink-0" />
          <span>{result.errorMessage || 'Нет подключения к сети'}</span>
        </div>
      )}

      {/* Статус: доступно обновление */}
      {!checking && result?.status === 'available' && result.latestVersion && (
        <div className="mt-2.5 rounded-xl border border-teal-400/45 bg-gradient-to-br from-teal-950/45 via-slate-950/85 to-sky-950/45 p-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-display text-xs font-bold text-teal-200">
              Доступна версия v{result.latestVersion}
            </span>
            <span className="rounded bg-teal-400/20 px-1.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-teal-200">
              Новое
            </span>
          </div>

          {result.releaseNotes && (
            <div className="mt-2">
              <button
                type="button"
                onClick={() => {
                  soundEngine.uiClick();
                  setNotesExpanded((v) => !v);
                }}
                className="flex w-full items-center justify-between rounded-md bg-slate-900/70 px-2 py-1 text-[11px] font-semibold text-slate-300 hover:text-slate-100"
              >
                <span>Что нового</span>
                {notesExpanded ? (
                  <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                )}
              </button>
              {notesExpanded && (
                <div className="mt-1.5 max-h-32 overflow-y-auto custom-scroll whitespace-pre-wrap rounded-md border border-slate-800/80 bg-slate-950/80 p-2 text-[11px] leading-relaxed text-slate-300">
                  {result.releaseNotes}
                </div>
              )}
            </div>
          )}

          {result.downloadUrl && (
            <button
              type="button"
              onClick={() => {
                soundEngine.uiClick();
                openUpdateDownloadUrl(result.downloadUrl!);
              }}
              className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-teal-400 to-sky-400 py-2 text-xs font-bold text-slate-950 shadow-sm transition-transform active:scale-[0.98]"
            >
              <Download className="h-3.5 w-3.5" />
              <span>
                {result.isApkDirect ? 'Скачать файл обновления' : 'Открыть страницу релиза'}
              </span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};
