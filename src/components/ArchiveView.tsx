import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Check,
  Crown,
  Flame,
  Lock,
  Search,
  Shield,
  Skull,
  Sparkles,
  Swords,
  Trophy,
  Zap,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { ENEMY_ARCHIVE, FIELD_OBJECT_ARCHIVE, SECTORS } from '../data/campaign';
import { getActForSector, getLocalSectorRoman } from '../data/campaignActs';
import {
  COMMANDER_TITLES_CATALOG,
  evaluateUnlockedSkins,
  evaluateUnlockedTitles,
  getCommanderTitleById,
  HERO_SKINS,
} from '../data/exoticWeaponsAndSkins';
import {
  getMiniBossForSector,
  MINI_BOSS_ABILITIES,
  MINI_BOSS_ARCHETYPES,
} from '../data/miniBosses';
import { isBossType } from '../engine/enemyRenderer';
import { renderMiniBossPreviewCanvas } from '../engine/miniBossRenderer';
import { renderBossFlagshipPreview } from '../render/bossRenderer';
import { renderEnemyShipPreviewCanvas } from '../render/enemyShipsRenderer';
import {
  AchievementId,
  CommanderTitleId,
  EnemyArchiveEntry,
  HeroSkinId,
  MiniBossArchetype,
  PlayerProgress,
} from '../types/game';
import { HeroSkinPreviewSvg } from './CommanderProfileView';
import { EnemyIllustration } from './EnemyIllustration';
import { FieldObjectIllustration } from './FieldObjectIllustration';

interface ArchiveViewProps {
  progress: PlayerProgress;
  endlessBestWave?: number;
  onClaimAchievement?: (id: AchievementId) => void;
  onSelectSkin?: (skinId: HeroSkinId) => void;
  onSelectTitle?: (titleId: CommanderTitleId) => void;
  embedded?: boolean;
}

type CodexTab = 'enemies' | 'minibosses' | 'bosses' | 'rewards' | 'world';

/** Live animated Canvas inspector for regular enemies and bosses */
const LiveUnitCanvas: React.FC<{
  entry: EnemyArchiveEntry;
  isBoss: boolean;
  locked: boolean;
  damaged: boolean;
  elite: boolean;
  bossPhase: 1 | 2 | 3;
  size?: number;
}> = ({ entry, isBoss, locked, damaged, elite, bossPhase, size = 104 }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let rafId = 0;
    let lastDraw = 0;
    const startAt = performance.now();

    const loop = (now: number) => {
      if (now - lastDraw >= 34) {
        lastDraw = now;
        const t = (now - startAt) / 1000;
        if (isBoss) {
          renderBossFlagshipPreview(canvas, entry.type, size, {
            locked,
            time: t,
            bossPhase,
          });
        } else {
          renderEnemyShipPreviewCanvas(canvas, entry.type, size, {
            locked,
            elite,
            time: t,
            hpRatio: damaged ? 0.34 : 1.0,
          });
        }
      }
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [entry.type, isBoss, locked, damaged, elite, bossPhase, size]);

  return (
    <canvas
      ref={canvasRef}
      width={size}
      height={size}
      style={{ width: size, height: size }}
      className="shrink-0 block rounded-xl border border-slate-700/80 bg-[#0B1120]"
      aria-hidden="true"
    />
  );
};

/** Live animated Canvas preview for Mini-Boss archetypes */
const LiveMiniBossCanvas: React.FC<{
  archetype: MiniBossArchetype;
  accentColor: string;
  damaged: boolean;
  locked?: boolean;
  size?: number;
  animate?: boolean;
}> = ({ archetype, accentColor, damaged, locked = false, size = 60, animate = false }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (!animate) {
      renderMiniBossPreviewCanvas(canvas, archetype, accentColor, size, {
        time: 1.2,
        hpRatio: damaged ? 0.34 : 1.0,
        locked,
      });
      return;
    }
    let rafId = 0;
    let lastDraw = 0;
    const startAt = performance.now();
    const loop = (now: number) => {
      if (now - lastDraw >= 34) {
        lastDraw = now;
        renderMiniBossPreviewCanvas(canvas, archetype, accentColor, size, {
          time: (now - startAt) / 1000,
          hpRatio: damaged ? 0.34 : 1.0,
          locked,
        });
      }
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [archetype, accentColor, damaged, locked, size, animate]);

  return (
    <canvas
      ref={canvasRef}
      width={size}
      height={size}
      style={{ width: size, height: size }}
      className="shrink-0 block rounded-xl"
      aria-hidden="true"
    />
  );
};

const RARITY_LABEL: Record<'common' | 'rare' | 'epic' | 'legendary', string> = {
  common: 'Обычный',
  rare: 'Редкий',
  epic: 'Эпический',
  legendary: 'Легендарный',
};

export const ArchiveView: React.FC<ArchiveViewProps> = ({
  progress,
  endlessBestWave = 0,
  onSelectSkin,
  onSelectTitle,
  embedded = false,
}) => {
  const [tab, setTab] = useState<CodexTab>('enemies');
  const [search, setSearch] = useState('');
  const [worldSub, setWorldSub] = useState<'objects' | 'sectors'>('objects');

  // Interactive Inspector state
  const regularEntries = useMemo(
    () => ENEMY_ARCHIVE.filter((e) => !isBossType(e.type)),
    []
  );
  const bossEntries = useMemo(
    () => ENEMY_ARCHIVE.filter((e) => isBossType(e.type)),
    []
  );
  const miniBossArchetypeList = useMemo(() => {
    const byArchetype = new Map<
      MiniBossArchetype,
      {
        archetype: MiniBossArchetype;
        label: string;
        accentColor: string;
        sampleName: string;
        abilities: string[];
        sectorsCount: number;
        firstSectorId: number;
      }
    >();
    const allMiniConfigs = SECTORS.map((s) => ({
      sectorId: s.id,
      config: getMiniBossForSector(s.id),
    }));
    for (const meta of Object.values(MINI_BOSS_ARCHETYPES)) {
      const matching = allMiniConfigs.filter((c) => c.config.archetype === meta.id);
      const abilitySet = new Set<string>();
      for (const m of matching) {
        for (const ab of m.config.abilities) abilitySet.add(ab);
      }
      byArchetype.set(meta.id, {
        archetype: meta.id,
        label: meta.label,
        accentColor: meta.accentColor,
        sampleName: matching[0]?.config.name || meta.label,
        abilities: Array.from(abilitySet),
        sectorsCount: matching.length,
        firstSectorId: matching[0]?.sectorId || 1,
      });
    }
    return Array.from(byArchetype.values());
  }, []);

  const [selectedEnemyType, setSelectedEnemyType] = useState<string>(
    regularEntries[0]?.type || 'scout'
  );
  const [selectedBossType, setSelectedBossType] = useState<string>(
    bossEntries[0]?.type || 'boss_perimeter'
  );
  const [selectedMiniArch, setSelectedMiniArch] = useState<MiniBossArchetype>(
    miniBossArchetypeList[0]?.archetype || 'phantom_assassin'
  );
  const [inspectDamaged, setInspectDamaged] = useState(false);
  const [inspectElite, setInspectElite] = useState(false);
  const [inspectBossPhase, setInspectBossPhase] = useState<1 | 2 | 3>(1);

  const discoveredSet = useMemo(
    () => new Set<string>(progress.discoveredEnemies || []),
    [progress.discoveredEnemies]
  );
  const killsByType = progress.stats?.enemiesByType || {};

  const discoveredRegular = regularEntries.filter((e) => discoveredSet.has(e.type)).length;
  const discoveredBosses = bossEntries.filter((e) => discoveredSet.has(e.type)).length;
  const clearedSectorsCount = progress.clearedSectors.length;

  const unlockedTitles = useMemo(
    () => evaluateUnlockedTitles(progress, endlessBestWave),
    [progress, endlessBestWave]
  );
  const unlockedSkins = useMemo(
    () => evaluateUnlockedSkins(progress, endlessBestWave),
    [progress, endlessBestWave]
  );
  const activeTitle = getCommanderTitleById(progress.selectedTitle);

  const prestigeSkins = useMemo(
    () => HERO_SKINS.filter((s) => !s.diamondPrice),
    []
  );

  const normalizedQuery = search.trim().toLowerCase();
  const filteredRegular = useMemo(
    () =>
      normalizedQuery
        ? regularEntries.filter(
            (e) =>
              e.name.toLowerCase().includes(normalizedQuery) ||
              e.role.toLowerCase().includes(normalizedQuery)
          )
        : regularEntries,
    [regularEntries, normalizedQuery]
  );
  const filteredBosses = useMemo(
    () =>
      normalizedQuery
        ? bossEntries.filter(
            (e) =>
              e.name.toLowerCase().includes(normalizedQuery) ||
              e.role.toLowerCase().includes(normalizedQuery)
          )
        : bossEntries,
    [bossEntries, normalizedQuery]
  );

  const activeRegularEntry =
    regularEntries.find((e) => e.type === selectedEnemyType) || regularEntries[0];
  const activeBossEntry =
    bossEntries.find((e) => e.type === selectedBossType) || bossEntries[0];
  const activeMiniEntry =
    miniBossArchetypeList.find((m) => m.archetype === selectedMiniArch) ||
    miniBossArchetypeList[0];

  const bestReflex = progress.reflexMode?.highestCompletedLevel || 0;
  const bestRaidDepth = progress.deepRaid?.bestDepth || 0;

  return (
    <div className="flex-1 overflow-y-auto custom-scroll px-3.5 pb-6 pt-2.5">
      {!embedded && (
        <div className="mb-3 flex items-baseline justify-between border-b border-slate-800/80 pb-2.5">
          <div>
            <h2 className="font-display text-sm font-semibold tracking-tight text-slate-100">
              Кодекс Coreward
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Интерактивный архив целей, статистика побед и награды за рекорды
            </p>
          </div>
          <div className="font-mono-num text-xs text-teal-300">
            {discoveredRegular + discoveredBosses}/{ENEMY_ARCHIVE.length}
          </div>
        </div>
      )}

      {/* Top Codex Summary Strip */}
      <div className="obs-card mb-3 grid grid-cols-3 gap-1.5 rounded-2xl p-2.5 text-center">
        <div>
          <div className="font-mono-num text-xs font-bold text-[#38ECC8]">
            {discoveredRegular + discoveredBosses}/{ENEMY_ARCHIVE.length}
          </div>
          <div className="text-[11px] text-[#C5D6EE]">Записей Кодекса</div>
        </div>
        <div className="border-x border-[#E2EEFF]/14">
          <div className="font-mono-num text-xs font-bold text-rose-300">
            {progress.stats?.totalBossesDefeated || 0}
          </div>
          <div className="text-[11px] text-[#C5D6EE]">Побед над Боссами</div>
        </div>
        <div>
          <div className="font-mono-num text-xs font-bold text-[#FAE897]">
            {unlockedTitles.length}/{COMMANDER_TITLES_CATALOG.length}
          </div>
          <div className="text-[11px] text-[#C5D6EE]">Редких титулов</div>
        </div>
      </div>

      {/* 5-Tab Codex Navigation */}
      <div className="obs-rail mb-3 grid grid-cols-5 gap-1 rounded-2xl p-1">
        {(
          [
            { id: 'enemies', label: 'Враги', count: `${discoveredRegular}/${regularEntries.length}` },
            { id: 'minibosses', label: 'Мини', count: `${miniBossArchetypeList.length}` },
            { id: 'bosses', label: 'Боссы', count: `${discoveredBosses}/${bossEntries.length}` },
            { id: 'rewards', label: 'Награды', count: `${unlockedTitles.length}` },
            { id: 'world', label: 'Мир', count: `${clearedSectorsCount}` },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              soundEngine.uiClick();
              setTab(item.id);
              setSearch('');
              setInspectDamaged(false);
              setInspectElite(false);
              setInspectBossPhase(1);
            }}
            className={`flex min-h-[40px] flex-col items-center justify-center rounded-xl py-1.5 text-[11px] font-semibold transition-colors ${
              tab === item.id
                ? 'bg-[#E6F0FC] text-[#0E1B36] font-bold shadow-sm'
                : 'text-[#C5D6EE] hover:text-white'
            }`}
          >
            <span className="truncate">{item.label}</span>
            <span className={`font-mono-num text-[10px] ${tab === item.id ? 'text-[#263B61]' : 'text-[#8399BF]'}`}>{item.count}</span>
          </button>
        ))}
      </div>

      {/* ==================== TAB 1: REGULAR ENEMIES ==================== */}
      {tab === 'enemies' && activeRegularEntry && (
        <div className="space-y-3">
          {/* Interactive Live Canvas Inspector */}
          {(() => {
            const discovered = discoveredSet.has(activeRegularEntry.type);
            const kills = killsByType[activeRegularEntry.type] || 0;
            return (
              <div className="obs-card rounded-2xl p-3">
                <div className="flex items-start gap-3">
                  <LiveUnitCanvas
                    entry={activeRegularEntry}
                    isBoss={false}
                    locked={!discovered}
                    damaged={inspectDamaged}
                    elite={inspectElite}
                    bossPhase={1}
                    size={96}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1">
                      <h3 className="font-display min-w-0 flex-1 text-[13.5px] font-bold leading-snug break-words text-[#F8FBFF]">
                        {discovered ? activeRegularEntry.name : 'Неизвестная цель'}
                      </h3>
                      <span className="obs-pedestal font-mono-num shrink-0 rounded-lg px-1.5 py-0.5 text-[11px] font-bold text-[#38ECC8] whitespace-nowrap">
                        Побед: {kills}
                      </span>
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[#C5D6EE]">
                      {discovered && activeRegularEntry.role && (
                        <span>{activeRegularEntry.role}</span>
                      )}
                      {discovered && activeRegularEntry.role && activeRegularEntry.threatLevel && (
                        <span aria-hidden="true">·</span>
                      )}
                      {discovered ? (
                        activeRegularEntry.threatLevel ? (
                          <span style={{ color: activeRegularEntry.accentColor }}>
                            Угроза: {activeRegularEntry.threatLevel}
                          </span>
                        ) : null
                      ) : (
                        <span>Скрыто</span>
                      )}
                    </div>

                    {/* Interactive Preview Controls */}
                    {discovered && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => setInspectDamaged(false)}
                          className={`min-h-[40px] rounded-xl border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                            !inspectDamaged
                              ? 'border-[#38ECC8]/60 bg-[#38ECC8]/18 text-[#9FFAE6]'
                              : 'obs-btn-secondary !min-h-[40px]'
                          }`}
                        >
                          Целый 100%
                        </button>
                        <button
                          type="button"
                          onClick={() => setInspectDamaged(true)}
                          className={`min-h-[40px] rounded-xl border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                            inspectDamaged
                              ? 'border-orange-400/65 bg-orange-500/20 text-orange-200'
                              : 'obs-btn-secondary !min-h-[40px]'
                          }`}
                        >
                          Повреждён 35%
                        </button>
                        <button
                          type="button"
                          onClick={() => setInspectElite((v) => !v)}
                          className={`min-h-[40px] rounded-xl border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                            inspectElite
                              ? 'border-[#FAE897]/65 bg-[#FAE897]/20 text-[#FAE897]'
                              : 'obs-btn-secondary !min-h-[40px]'
                          }`}
                        >
                          Элита
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {discovered ? (
                  <div className="mt-2.5 space-y-1.5 border-t border-slate-800/90 pt-2">
                    <p className="text-xs leading-relaxed text-slate-300">
                      {activeRegularEntry.description}
                    </p>
                    <p className="text-xs leading-relaxed text-teal-300/90">
                      <span className="font-semibold text-teal-200">Тактика:</span>{' '}
                      {activeRegularEntry.tactic}
                    </p>
                  </div>
                ) : (
                  <p className="mt-2 border-t border-slate-800/80 pt-2 text-xs text-slate-500">
                    Встретьте этого противника в бою, чтобы расшифровать модель и тактику.
                  </p>
                )}
              </div>
            );
          })()}

          {/* Search bar */}
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Поиск врага по названию или роли..."
              className="w-full rounded-lg border border-slate-800 bg-slate-950/80 py-1.5 pl-8 pr-3 text-xs text-slate-100 placeholder:text-slate-500 outline-none focus:border-teal-400/60"
            />
          </div>

          {/* Selectable Grid */}
          <div className="grid grid-cols-2 gap-2">
            {filteredRegular.map((entry) => {
              const discovered = discoveredSet.has(entry.type);
              const kills = killsByType[entry.type] || 0;
              const isSelected = entry.type === activeRegularEntry.type;
              return (
                <button
                  key={entry.type}
                  type="button"
                  onClick={() => {
                    soundEngine.uiClick();
                    setSelectedEnemyType(entry.type);
                  }}
                  className={`flex items-center gap-2.5 rounded-xl border p-2 text-left transition-all ${
                    isSelected
                      ? 'border-teal-400/70 bg-slate-800/90'
                      : 'border-slate-800/90 bg-slate-900/50 hover:border-slate-700'
                  }`}
                >
                  <EnemyIllustration type={entry.type} locked={!discovered} size={46} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-1">
                      <span className="line-clamp-2 text-xs font-semibold leading-tight text-slate-100">
                        {discovered ? entry.name : '???'}
                      </span>
                      {!discovered && <Lock className="mt-0.5 h-3 w-3 shrink-0 text-slate-500" />}
                    </div>
                    <div className="truncate text-[11px] text-slate-400">
                      {discovered ? entry.role : 'Не изучено'}
                    </div>
                    <div className="font-mono-num mt-0.5 text-[11px] text-teal-300/90">
                      Побед: {kills}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== TAB 2: MINI-BOSSES ==================== */}
      {tab === 'minibosses' && activeMiniEntry && (
        <div className="space-y-3">
          {/* Live Mini-Boss Inspector */}
          <div className="rounded-xl border border-slate-700/80 bg-gradient-to-br from-slate-900/95 via-slate-900/85 to-[#0B1220] p-3">
            <div className="flex items-start gap-3">
              <LiveMiniBossCanvas
                archetype={activeMiniEntry.archetype}
                accentColor={activeMiniEntry.accentColor}
                damaged={inspectDamaged}
                size={96}
                animate
              />
              <div className="min-w-0 flex-1">
                <h3 className="font-display text-sm font-bold leading-snug text-slate-100">
                  {activeMiniEntry.label}
                </h3>
                <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
                  <span>
                    Образец: <span className="text-slate-200">{activeMiniEntry.sampleName}</span>
                  </span>
                  <span
                    className="font-mono-num shrink-0 rounded-md border px-1.5 py-0.5 text-[11px] font-bold"
                    style={{
                      color: activeMiniEntry.accentColor,
                      borderColor: `${activeMiniEntry.accentColor}55`,
                      backgroundColor: `${activeMiniEntry.accentColor}16`,
                    }}
                  >
                    Секторов: {activeMiniEntry.sectorsCount}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setInspectDamaged(false)}
                    className={`min-h-[40px] rounded-xl border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                      !inspectDamaged
                        ? 'border-[#38ECC8]/60 bg-[#38ECC8]/18 text-[#9FFAE6]'
                        : 'obs-btn-secondary !min-h-[40px]'
                    }`}
                  >
                    Целый 100%
                  </button>
                  <button
                    type="button"
                    onClick={() => setInspectDamaged(true)}
                    className={`min-h-[40px] rounded-xl border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                      inspectDamaged
                        ? 'border-orange-400/65 bg-orange-500/20 text-orange-200'
                        : 'obs-btn-secondary !min-h-[40px]'
                    }`}
                  >
                    Пробой брони 35%
                  </button>
                </div>
              </div>
            </div>

            {activeMiniEntry.abilities.length > 0 && (
              <div className="mt-2.5 space-y-1.5 border-t border-slate-800/90 pt-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Боевые способности архетипа
                </div>
                {activeMiniEntry.abilities.map((abId) => {
                  const ab = MINI_BOSS_ABILITIES[abId as keyof typeof MINI_BOSS_ABILITIES];
                  if (!ab) return null;
                  return (
                    <div
                      key={ab.id}
                      className="rounded-lg border border-slate-800/80 bg-slate-950/60 px-2.5 py-1.5"
                    >
                      <div className="text-[11px] font-semibold text-amber-300">{ab.name}</div>
                      <p className="text-[11px] leading-snug text-slate-300">{ab.description}</p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            {miniBossArchetypeList.map((mb) => {
              const isSelected = mb.archetype === activeMiniEntry.archetype;
              const isMiniDiscovered =
                discoveredSet.has(`miniboss_${mb.archetype}`) ||
                progress.clearedSectors.some((sid) => sid >= mb.firstSectorId);
              return (
                <button
                  key={mb.archetype}
                  type="button"
                  onClick={() => {
                    soundEngine.uiClick();
                    setSelectedMiniArch(mb.archetype);
                  }}
                  className={`flex items-center gap-2 rounded-xl border p-2 text-left transition-all ${
                    isSelected
                      ? 'bg-slate-800/90'
                      : isMiniDiscovered
                        ? 'border-slate-800/90 bg-slate-900/50 hover:border-slate-700'
                        : 'border-slate-800/60 bg-slate-950/60 opacity-75'
                  }`}
                  style={isSelected ? { borderColor: mb.accentColor } : undefined}
                >
                  <div className="relative shrink-0">
                    <LiveMiniBossCanvas
                      archetype={mb.archetype}
                      accentColor={isMiniDiscovered ? mb.accentColor : '#475569'}
                      damaged={false}
                      size={46}
                    />
                    {!isMiniDiscovered && (
                      <div className="absolute inset-0 flex items-center justify-center rounded-lg bg-slate-950/75">
                        <Lock className="h-4 w-4 text-slate-400" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div
                      className="line-clamp-2 text-xs font-semibold leading-tight"
                      style={{ color: isMiniDiscovered ? mb.accentColor : '#94A3B8' }}
                    >
                      {isMiniDiscovered ? mb.label : 'Засекречен'}
                    </div>
                    <div className="truncate text-[11px] text-slate-400">
                      {isMiniDiscovered ? mb.sampleName : `Сектор ${mb.firstSectorId}+`}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== TAB 3: BOSSES (ACTS 1–10) ==================== */}
      {tab === 'bosses' && activeBossEntry && (
        <div className="space-y-3">
          {(() => {
            const discovered = discoveredSet.has(activeBossEntry.type);
            const kills = killsByType[activeBossEntry.type] || 0;
            return (
              <div className="rounded-xl border border-rose-500/35 bg-gradient-to-br from-slate-900/95 via-slate-900/85 to-[#160B18] p-3">
                <div className="flex items-start gap-3">
                  <LiveUnitCanvas
                    entry={activeBossEntry}
                    isBoss
                    locked={!discovered}
                    damaged={false}
                    elite={false}
                    bossPhase={inspectBossPhase}
                    size={104}
                  />
                  <div className="min-w-0 flex-1">
                    <h3 className="font-display text-sm font-bold leading-snug text-slate-100">
                      {discovered ? activeBossEntry.name : 'Засекреченный Флагман'}
                    </h3>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
                      <span>
                        {discovered ? activeBossEntry.role : 'Победите или встретьте в Кампании'}
                      </span>
                      <span className="font-mono-num shrink-0 rounded-md border border-rose-500/40 bg-rose-950/50 px-1.5 py-0.5 text-[11px] font-bold text-rose-200">
                        Побед: {kills}
                      </span>
                    </div>
                    {discovered && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {([1, 2, 3] as const).map((ph) => (
                          <button
                            key={ph}
                            type="button"
                            onClick={() => setInspectBossPhase(ph)}
                            className={`min-h-[40px] rounded-xl border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                              inspectBossPhase === ph
                                ? 'border-rose-400/75 bg-rose-500/22 text-rose-100'
                                : 'obs-btn-secondary !min-h-[40px]'
                            }`}
                          >
                            Фаза {ph}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {discovered ? (
                  <div className="mt-2.5 space-y-1.5 border-t border-slate-800/90 pt-2">
                    <p className="text-xs leading-relaxed text-slate-300">
                      {activeBossEntry.description}
                    </p>
                    <p className="text-xs leading-relaxed text-amber-300/90">
                      <span className="font-semibold text-amber-200">Тактика:</span>{' '}
                      {activeBossEntry.tactic}
                    </p>
                  </div>
                ) : (
                  <p className="mt-2 border-t border-slate-800/80 pt-2 text-xs text-slate-500">
                    Доберитесь до этого Босса в Кампании, чтобы открыть досье и интерактивное превью фаз.
                  </p>
                )}
              </div>
            );
          })()}

          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Поиск Босса по имени..."
              className="w-full rounded-lg border border-slate-800 bg-slate-950/80 py-1.5 pl-8 pr-3 text-xs text-slate-100 placeholder:text-slate-500 outline-none focus:border-rose-400/60"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            {filteredBosses.map((entry) => {
              const discovered = discoveredSet.has(entry.type);
              const kills = killsByType[entry.type] || 0;
              const isSelected = entry.type === activeBossEntry.type;
              return (
                <button
                  key={entry.type}
                  type="button"
                  onClick={() => {
                    soundEngine.uiClick();
                    setSelectedBossType(entry.type);
                  }}
                  className={`flex items-center gap-2 rounded-xl border p-2 text-left transition-all ${
                    isSelected
                      ? 'border-rose-400/75 bg-slate-800/90'
                      : 'border-slate-800/90 bg-slate-900/50 hover:border-slate-700'
                  }`}
                >
                  <EnemyIllustration type={entry.type} locked={!discovered} size={46} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-1">
                      <span className="line-clamp-2 text-[11px] font-semibold leading-tight text-slate-100">
                        {discovered ? entry.name : 'Засекречено'}
                      </span>
                      {!discovered && <Lock className="mt-0.5 h-3 w-3 shrink-0 text-slate-500" />}
                    </div>
                    <div className="font-mono-num mt-0.5 text-[11px] text-rose-300/90">
                      Побед: {kills}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== TAB 4: REWARDS (TITLES & RECORD SKINS) ==================== */}
      {tab === 'rewards' && (
        <div className="space-y-3.5">
          {/* Personal Mode Records Card */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
            <div className="mb-2 flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-100">
                <Trophy className="h-3.5 w-3.5 text-amber-300" />
                <span>Личные рекорды режимов</span>
              </div>
              <span
                className="rounded-md border px-1.5 py-0.5 text-[11px] font-bold"
                style={{
                  color: activeTitle.accentColor,
                  borderColor: `${activeTitle.accentColor}55`,
                  backgroundColor: `${activeTitle.accentColor}16`,
                }}
              >
                {activeTitle.name}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1.5 text-center">
              <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-2">
                <Flame className="mx-auto mb-0.5 h-3.5 w-3.5 text-indigo-300" />
                <div className="font-mono-num text-xs font-bold text-slate-100">
                  Волна {endlessBestWave}
                </div>
                <div className="text-[11px] text-slate-400">Бездна</div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-2">
                <Zap className="mx-auto mb-0.5 h-3.5 w-3.5 text-lime-300" />
                <div className="font-mono-num text-xs font-bold text-slate-100">
                  Исп. {bestReflex}
                </div>
                <div className="text-[11px] text-slate-400">Полигон</div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-2">
                <Swords className="mx-auto mb-0.5 h-3.5 w-3.5 text-amber-300" />
                <div className="font-mono-num text-xs font-bold text-slate-100">
                  Глуб. {bestRaidDepth}
                </div>
                <div className="text-[11px] text-slate-400">Рейд</div>
              </div>
            </div>
          </div>

          {/* Rare Titles */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
            <div className="mb-2 flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-100">
                <Award className="h-3.5 w-3.5 text-amber-300" />
                <span>Редкие титулы</span>
              </div>
              <span className="font-mono-num text-[11px] text-slate-400">
                {unlockedTitles.length}/{COMMANDER_TITLES_CATALOG.length}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {COMMANDER_TITLES_CATALOG.map((tDef) => {
                const unlocked = unlockedTitles.includes(tDef.id);
                const selected = activeTitle.id === tDef.id;
                return (
                  <button
                    key={tDef.id}
                    type="button"
                    disabled={!unlocked}
                    onClick={() => {
                      if (!unlocked || !onSelectTitle) return;
                      soundEngine.uiClick();
                      onSelectTitle(tDef.id);
                    }}
                    className={`flex flex-col rounded-xl border p-2.5 text-left transition-all ${
                      selected
                        ? 'bg-slate-800/95'
                        : unlocked
                          ? 'border-slate-800 bg-slate-950/70 hover:border-slate-600'
                          : 'border-slate-800/50 bg-slate-950/35 opacity-60 cursor-not-allowed'
                    }`}
                    style={selected ? { borderColor: tDef.accentColor } : undefined}
                  >
                    <div className="flex items-start justify-between gap-1">
                      <span
                        className="text-[11px] font-bold leading-tight"
                        style={{ color: unlocked ? tDef.accentColor : '#64748B' }}
                      >
                        {tDef.name}
                      </span>
                      {!unlocked && <Lock className="mt-0.5 h-3 w-3 shrink-0 text-slate-500" />}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-400">
                      <span>{tDef.sourceLabel}</span>
                      <span>·</span>
                      <span>{RARITY_LABEL[tDef.rarity]}</span>
                    </div>
                    <p className="mt-1 text-[11px] leading-snug text-slate-500">
                      {tDef.requirementLabel}
                    </p>
                    {selected && (
                      <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-teal-300">
                        <Check className="h-3 w-3" /> Активен
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Prestige Skins for Mode Records & Campaign */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
            <div className="mb-2 flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-100">
                <Sparkles className="h-3.5 w-3.5 text-teal-300" />
                <span>Наградные облики Героя</span>
              </div>
              <span className="font-mono-num text-[11px] text-slate-400">
                {prestigeSkins.filter((s) => unlockedSkins.includes(s.id)).length}/
                {prestigeSkins.length}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {prestigeSkins.map((skin) => {
                const unlocked = unlockedSkins.includes(skin.id);
                const selected = progress.selectedSkin === skin.id;
                return (
                  <button
                    key={skin.id}
                    type="button"
                    disabled={!unlocked}
                    onClick={() => {
                      if (!unlocked || !onSelectSkin) return;
                      soundEngine.uiClick();
                      onSelectSkin(skin.id);
                    }}
                    className={`flex flex-col rounded-xl border p-2.5 text-left transition-all ${
                      selected
                        ? 'bg-slate-800/95'
                        : unlocked
                          ? 'border-slate-800 bg-slate-950/70 hover:border-slate-600'
                          : 'border-slate-800/50 bg-slate-950/35 opacity-60 cursor-not-allowed'
                    }`}
                    style={selected ? { borderColor: skin.primaryColor } : undefined}
                  >
                    <div className="flex items-start gap-2">
                      <HeroSkinPreviewSvg skin={skin} size={36} />
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-semibold leading-tight text-slate-100">
                          {skin.name}
                        </div>
                        <div
                          className="mt-0.5 text-[11px] leading-tight"
                          style={{ color: skin.primaryColor }}
                        >
                          {skin.tagline}
                        </div>
                      </div>
                    </div>
                    <p className="mt-1.5 text-[11px] leading-snug text-slate-400">
                      {unlocked ? skin.description : skin.unlockLabel}
                    </p>
                    {selected && (
                      <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-teal-300">
                        <Check className="h-3 w-3" /> Выбран
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 5: WORLD (OBJECTS & SECTORS) ==================== */}
      {tab === 'world' && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-1 rounded-lg border border-slate-800 bg-slate-900/90 p-1">
            <button
              type="button"
              onClick={() => setWorldSub('objects')}
              className={`rounded-md py-1.5 text-xs font-semibold ${
                worldSub === 'objects' ? 'bg-slate-800 text-slate-100' : 'text-slate-400'
              }`}
            >
              Объекты поля ({FIELD_OBJECT_ARCHIVE.length})
            </button>
            <button
              type="button"
              onClick={() => setWorldSub('sectors')}
              className={`rounded-md py-1.5 text-xs font-semibold ${
                worldSub === 'sectors' ? 'bg-slate-800 text-slate-100' : 'text-slate-400'
              }`}
            >
              Сектора ({clearedSectorsCount}/{SECTORS.length})
            </button>
          </div>

          {worldSub === 'objects' ? (
            <div className="space-y-2.5">
              {FIELD_OBJECT_ARCHIVE.map((obj) => (
                <article
                  key={obj.kind}
                  className="rounded-xl border border-slate-800/90 bg-slate-900/50 p-3"
                >
                  <div className="flex items-start gap-3">
                    <FieldObjectIllustration kind={obj.kind} size={52} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-semibold text-slate-100">{obj.name}</h3>
                        <span
                          className="font-mono-num text-[11px]"
                          style={{ color: obj.accentColor }}
                        >
                          {obj.role}
                        </span>
                      </div>
                      <div
                        className="mt-0.5 text-xs font-semibold"
                        style={{ color: obj.accentColor }}
                      >
                        {obj.effectSummary}
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-slate-300">
                        {obj.description}
                      </p>
                      <p className="mt-1.5 border-t border-slate-800/80 pt-1.5 text-xs text-teal-300/90">
                        Совет: {obj.tactic}
                      </p>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="space-y-2.5">
              {SECTORS.map((sector) => {
                const cleared = progress.clearedSectors.includes(sector.id);
                return (
                  <article
                    key={sector.id}
                    className="rounded-xl border border-slate-800/90 bg-slate-900/50 p-3.5"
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
                            {getActForSector(sector.id).shortLabel} · Сектор{' '}
                            {getLocalSectorRoman(sector.id)}
                          </span>
                          <span>·</span>
                          <span>{cleared ? 'Освобождён' : 'Под контролем Роя'}</span>
                        </div>
                        <h3 className="font-display mt-0.5 text-sm font-semibold text-slate-100">
                          {sector.name}
                        </h3>
                      </div>
                      {cleared ? (
                        <Crown
                          className="h-4 w-4 shrink-0"
                          style={{ color: sector.palette.accentHex }}
                        />
                      ) : (
                        <Lock className="h-4 w-4 shrink-0 text-slate-500" />
                      )}
                    </div>
                    {cleared ? (
                      <>
                        <p className="mt-2 text-xs leading-relaxed text-slate-300">{sector.lore}</p>
                        <p className="mt-2 border-t border-slate-800/80 pt-1.5 text-xs text-slate-400">
                          Особенность:{' '}
                          <span className="font-semibold text-slate-200">
                            {sector.modifierName}
                          </span>{' '}
                          — {sector.modifierDescription}
                        </p>
                      </>
                    ) : (
                      <p className="mt-1.5 text-xs text-slate-500">
                        Пройдите финального Босса сектора, чтобы открыть хронику.
                      </p>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
