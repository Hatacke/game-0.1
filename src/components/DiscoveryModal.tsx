import React, { useEffect } from 'react';
import { Crosshair, Play, Radar, ShieldAlert, Sparkles } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { getEnemyArchiveEntry, getFieldObjectArchiveEntry } from '../data/campaign';
import { DiscoveryEvent } from '../types/game';
import { EnemyIllustration } from './EnemyIllustration';
import { FieldObjectIllustration } from './FieldObjectIllustration';

interface DiscoveryModalProps {
  event: DiscoveryEvent;
  queueRemaining: number;
  onDismiss: () => void;
}

export const DiscoveryModal: React.FC<DiscoveryModalProps> = ({
  event,
  queueRemaining,
  onDismiss,
}) => {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
        e.preventDefault();
        soundEngine.uiClick();
        onDismiss();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onDismiss]);

  const enemyEntry = event.enemyType ? getEnemyArchiveEntry(event.enemyType) : undefined;
  const itemEntry = event.itemKind ? getFieldObjectArchiveEntry(event.itemKind) : undefined;

  if (!enemyEntry && !itemEntry) return null;

  const isBoss = event.category === 'boss';
  const isItem = event.category === 'item';
  const accentColor = enemyEntry?.accentColor ?? itemEntry?.accentColor ?? '#2DD4BF';
  const title = enemyEntry?.name ?? itemEntry?.name ?? '';
  const role = enemyEntry?.role ?? itemEntry?.role ?? '';
  const description = enemyEntry?.description ?? itemEntry?.description ?? '';
  const tactic = enemyEntry?.tactic ?? itemEntry?.tactic ?? '';
  const categoryLabel = isBoss
    ? 'Обнаружен босс сектора'
    : isItem
      ? 'Новый предмет на карте'
      : 'Новый противник';

  return (
    <div className="absolute inset-0 z-[35] flex items-center justify-center bg-slate-950/76 p-4 backdrop-blur-[2px]">
      <div
        className="w-full max-w-[375px] overflow-hidden rounded-2xl border bg-[#0C1322]/98 shadow-2xl"
        style={{
          borderColor: `${accentColor}66`,
          boxShadow: `0 20px 50px rgba(0, 0, 0, 0.72), 0 0 28px ${accentColor}22`,
        }}
      >
        {/* Top scanning header bar */}
        <div
          className="flex items-center justify-between border-b px-4 py-2.5"
          style={{
            borderColor: `${accentColor}30`,
            backgroundColor: `${accentColor}14`,
          }}
        >
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide" style={{ color: accentColor }}>
            {isBoss ? (
              <ShieldAlert className="h-3.5 w-3.5" />
            ) : isItem ? (
              <Sparkles className="h-3.5 w-3.5" />
            ) : (
              <Radar className="h-3.5 w-3.5" />
            )}
            <span>{categoryLabel}</span>
          </div>
          {queueRemaining > 0 && (
            <span className="font-mono-num text-[10px] text-slate-400">
              Ещё +{queueRemaining}
            </span>
          )}
        </div>

        {/* Body */}
        <div className="p-4">
          <div className="flex items-start gap-3.5">
            {enemyEntry && event.enemyType ? (
              <EnemyIllustration type={event.enemyType} size={64} />
            ) : itemEntry && event.itemKind ? (
              <FieldObjectIllustration kind={event.itemKind} size={64} />
            ) : null}

            <div className="min-w-0 flex-1">
              <h3 className="font-display text-base font-bold leading-snug text-slate-50">
                {title}
              </h3>
              <div className="mt-0.5 text-xs text-slate-400">{role}</div>

              {enemyEntry && (
                <div className="mt-1.5 flex items-center gap-1.5 text-[11px] font-semibold">
                  <span className="text-slate-400">Угроза:</span>
                  <span style={{ color: accentColor }}>{enemyEntry.threatLevel}</span>
                </div>
              )}

              {itemEntry && (
                <div
                  className="mt-1.5 text-[11px] font-semibold"
                  style={{ color: accentColor }}
                >
                  {itemEntry.effectSummary}
                </div>
              )}
            </div>
          </div>

          <p className="mt-3.5 text-xs leading-relaxed text-slate-200">{description}</p>

          <div
            className="mt-3 rounded-xl border px-3 py-2.5 text-xs leading-relaxed"
            style={{
              borderColor: `${accentColor}38`,
              backgroundColor: 'rgba(15, 23, 42, 0.72)',
            }}
          >
            <div className="mb-0.5 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-teal-300">
              <Crosshair className="h-3 w-3" />
              <span>{isItem ? 'Совет «Искры»' : 'Тактика боя'}</span>
            </div>
            <p className="text-slate-300">{tactic}</p>
          </div>

          <button
            type="button"
            onClick={() => {
              soundEngine.uiClick();
              onDismiss();
            }}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold text-slate-950 whitespace-nowrap transition-transform active:scale-[0.98]"
            style={{ backgroundColor: isBoss ? '#FBBF24' : '#2DD4BF' }}
          >
            <Play className="h-4 w-4 fill-current" />
            <span>{queueRemaining > 0 ? 'Далее' : 'Продолжить бой'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
