import React, { useState } from 'react';
import { Lock } from 'lucide-react';
import { ENEMY_ARCHIVE, FIELD_OBJECT_ARCHIVE, SECTORS } from '../data/campaign';
import { getActForSector, getLocalSectorRoman } from '../data/campaignActs';
import { AchievementId, PlayerProgress } from '../types/game';
import { EnemyIllustration } from './EnemyIllustration';
import { FieldObjectIllustration } from './FieldObjectIllustration';

interface ArchiveViewProps {
  progress: PlayerProgress;
  onClaimAchievement?: (id: AchievementId) => void;
  embedded?: boolean;
}

export const ArchiveView: React.FC<ArchiveViewProps> = ({
  progress,
  embedded = false,
}) => {
  const [section, setSection] = useState<'enemies' | 'objects' | 'sectors'>('enemies');

  const discoveredCount = progress.discoveredEnemies.length;
  const clearedSectorsCount = progress.clearedSectors.length;
  const discoveredObjectsCount = FIELD_OBJECT_ARCHIVE.filter(
    (f) => f.kind === 'crystal' || f.kind === 'emp_cell' || f.kind === 'repair_pod' || progress.seenIntelIds.includes(f.kind) || (progress.stats.fieldObjectsByKind?.[f.kind] || 0) > 0
  ).length;

  return (
    <div className="flex-1 overflow-y-auto custom-scroll px-4 pb-6 pt-3">
      {!embedded && (
        <div className="mb-4 flex items-baseline justify-between border-b border-slate-800/80 pb-3">
          <div>
            <h2 className="font-display text-sm font-semibold tracking-tight text-slate-100">
              Архив Разлома
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Разведданные «Искры», объекты поля и сектора
            </p>
          </div>
          <div className="font-mono-num text-xs text-slate-400">
            {section === 'enemies'
              ? `${discoveredCount}/${ENEMY_ARCHIVE.length}`
              : section === 'objects'
                ? `${discoveredObjectsCount}/${FIELD_OBJECT_ARCHIVE.length}`
                : `${clearedSectorsCount}/${SECTORS.length}`}
          </div>
        </div>
      )}

      {/* Segmented Filter: Противники / Объекты / Сектора */}
      <div className="mb-4 grid grid-cols-3 gap-1 rounded-lg border border-slate-800 bg-slate-900/90 p-1">
        <button
          type="button"
          onClick={() => setSection('enemies')}
          className={`rounded-md py-2 text-xs font-semibold whitespace-nowrap transition-colors ${
            section === 'enemies'
              ? 'bg-slate-800 text-slate-100'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          Враги ({discoveredCount}/{ENEMY_ARCHIVE.length})
        </button>
        <button
          type="button"
          onClick={() => setSection('objects')}
          className={`rounded-md py-2 text-xs font-semibold whitespace-nowrap transition-colors ${
            section === 'objects'
              ? 'bg-slate-800 text-slate-100'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          Объекты ({FIELD_OBJECT_ARCHIVE.length})
        </button>
        <button
          type="button"
          onClick={() => setSection('sectors')}
          className={`rounded-md py-2 text-xs font-semibold whitespace-nowrap transition-colors ${
            section === 'sectors'
              ? 'bg-slate-800 text-slate-100'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          Сектора ({clearedSectorsCount}/{SECTORS.length})
        </button>
      </div>

      {section === 'enemies' ? (
        <div className="space-y-3">
          {ENEMY_ARCHIVE.map((entry) => {
            const discovered = progress.discoveredEnemies.includes(entry.type);

            return (
              <article
                key={entry.type}
                className="rounded-xl border border-slate-800/90 bg-slate-900/50 p-3.5"
              >
                <div className="flex items-start gap-3">
                  <EnemyIllustration type={entry.type} locked={!discovered} size={56} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold text-slate-100">
                        {discovered ? entry.name : 'Неизвестная цель'}
                      </h3>
                      {!discovered && <Lock className="h-3.5 w-3.5 text-slate-500" />}
                    </div>

                    {discovered ? (
                      <>
                        <div className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-400">
                          <span>{entry.role}</span>
                          <span aria-hidden="true">·</span>
                          <span style={{ color: entry.accentColor }}>
                            Угроза: {entry.threatLevel}
                          </span>
                        </div>
                        <p className="mt-2 text-xs leading-relaxed text-slate-300">
                          {entry.description}
                        </p>
                        <p className="mt-2 border-t border-slate-800/80 pt-2 text-xs leading-relaxed text-teal-300/90">
                          Тактика: {entry.tactic}
                        </p>
                      </>
                    ) : (
                      <p className="mt-1.5 text-xs text-slate-500">
                        Встретьте этого противника в бою, чтобы расшифровать запись архива.
                      </p>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : section === 'objects' ? (
        <div className="space-y-3">
          {FIELD_OBJECT_ARCHIVE.map((obj) => (
            <article
              key={obj.kind}
              className="rounded-xl border border-slate-800/90 bg-slate-900/50 p-3.5"
            >
              <div className="flex items-start gap-3">
                <FieldObjectIllustration kind={obj.kind} size={56} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-slate-100">{obj.name}</h3>
                    <span className="font-mono-num text-[11px]" style={{ color: obj.accentColor }}>
                      {obj.role}
                    </span>
                  </div>
                  <div className="mt-0.5 text-xs font-semibold" style={{ color: obj.accentColor }}>
                    {obj.effectSummary}
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                    {obj.description}
                  </p>
                  <p className="mt-2 border-t border-slate-800/80 pt-2 text-xs leading-relaxed text-teal-300/90">
                    Совет: {obj.tactic}
                  </p>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          {SECTORS.map((sector) => {
            const cleared = progress.clearedSectors.includes(sector.id);
            return (
              <article
                key={sector.id}
                className="rounded-xl border border-slate-800/90 bg-slate-900/50 p-4"
                style={
                  cleared
                    ? {
                        backgroundImage: `linear-gradient(135deg, ${sector.palette.surfaceTint} 0%, rgba(15,23,42,0.5) 100%)`,
                      }
                    : undefined
                }
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 text-xs text-slate-400">
                      <span
                        style={{ color: cleared ? sector.palette.accentHex : '#64748B' }}
                        className="whitespace-nowrap font-semibold"
                      >
                        {getActForSector(sector.id).shortLabel} · Сектор {getLocalSectorRoman(sector.id)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{cleared ? 'Освобождён' : 'Под контролем Роя'}</span>
                    </div>
                    <h3 className="font-display mt-0.5 text-sm font-semibold text-slate-100">
                      {sector.name}
                    </h3>
                  </div>
                  {!cleared && <Lock className="h-4 w-4 text-slate-500" />}
                </div>

                {cleared ? (
                  <>
                    <p className="mt-2.5 text-xs leading-relaxed text-slate-300">{sector.lore}</p>
                    <p className="mt-2.5 border-t border-slate-800/80 pt-2 text-xs text-slate-400">
                      Особенность сектора —{' '}
                      <span className="font-semibold text-slate-200">{sector.modifierName}</span>.{' '}
                      {sector.modifierDescription}
                    </p>
                  </>
                ) : (
                  <p className="mt-2 text-xs text-slate-500">
                    Завершите финальную миссию сектора, чтобы открыть полную хронику.
                  </p>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
