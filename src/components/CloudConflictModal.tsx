import React from 'react';
import { CloudDownload, HardDriveUpload, ShieldAlert } from 'lucide-react';
import { CloudSaveSummary, formatCloudDateTime } from '../services/cloudSave';
import { ResourceIcon } from './ResourceIcon';

interface CloudConflictModalProps {
  cloudSummary: CloudSaveSummary;
  localSummary: CloudSaveSummary;
  busy?: boolean;
  onUseCloud: () => void;
  onUseLocal: () => void;
}

export const CloudConflictModal: React.FC<CloudConflictModalProps> = ({
  cloudSummary,
  localSummary,
  busy = false,
  onUseCloud,
  onUseLocal,
}) => {
  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-slate-950/88 p-4 backdrop-blur-xs">
      <div className="w-full max-w-[375px] rounded-2xl border border-sky-500/40 bg-[#0C1322] p-4 shadow-2xl">
        <div className="flex items-start gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-sky-400/35 bg-sky-500/15 text-sky-300">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-display text-sm font-bold text-slate-100">
              Найдено облачное сохранение
            </h3>
            <p className="mt-0.5 text-[11px] leading-snug text-slate-400">
              Выберите, какой прогресс оставить. Другая версия будет заменена.
            </p>
          </div>
        </div>

        <div className="mt-3.5 grid grid-cols-2 gap-2">
          {/* Cloud Card */}
          <div className="rounded-xl border border-sky-500/35 bg-sky-950/25 p-2.5">
            <div className="text-[10.5px] font-bold uppercase tracking-wide text-sky-300">
              В облаке
            </div>
            <div className="mt-1.5 space-y-1 font-mono-num text-[11px] text-slate-200">
              <div>Штаб: Ур. {cloudSummary.hqLevel}</div>
              <div className="truncate text-slate-300">{cloudSummary.actLevel}</div>
              <div className="flex items-center gap-1 text-sky-200 tabular-nums">
                <ResourceIcon type="diamonds" size={12} />
                <span>{cloudSummary.diamonds} Алмазов</span>
              </div>
            </div>
            <div className="mt-2 text-[10px] text-slate-400">
              {formatCloudDateTime(cloudSummary.updatedAt)}
            </div>
          </div>

          {/* Local Card */}
          <div className="rounded-xl border border-amber-500/35 bg-amber-950/20 p-2.5">
            <div className="text-[10.5px] font-bold uppercase tracking-wide text-amber-300">
              На устройстве
            </div>
            <div className="mt-1.5 space-y-1 font-mono-num text-[11px] text-slate-200">
              <div>Штаб: Ур. {localSummary.hqLevel}</div>
              <div className="truncate text-slate-300">{localSummary.actLevel}</div>
              <div className="flex items-center gap-1 text-sky-200 tabular-nums">
                <ResourceIcon type="diamonds" size={12} />
                <span>{localSummary.diamonds} Алмазов</span>
              </div>
            </div>
            <div className="mt-2 text-[10px] text-slate-400">
              {formatCloudDateTime(localSummary.updatedAt)}
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={onUseCloud}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-sky-400 py-2.5 text-xs font-bold text-slate-950 transition-transform active:scale-[0.98] disabled:opacity-60"
          >
            <CloudDownload className="h-4 w-4" />
            <span>Загрузить из облака</span>
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={onUseLocal}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-amber-400/45 bg-amber-500/15 py-2.5 text-xs font-semibold text-amber-200 transition-colors hover:bg-amber-500/25 active:scale-[0.98] disabled:opacity-60"
          >
            <HardDriveUpload className="h-4 w-4" />
            <span>Оставить локальный и перезаписать облако</span>
          </button>
        </div>
      </div>
    </div>
  );
};
