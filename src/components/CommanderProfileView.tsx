import React, { useMemo, useState } from 'react';
import {
  Award,
  Check,
  Copy,
  Crown,
  Download,
  Edit3,
  Lock,
  Shield,
  Sparkles,
  Star,
  Swords,
  Upload,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { MISSIONS } from '../data/campaign';
import { CAMPAIGN_ACTS } from '../data/campaignActs';
import {
  COMMANDER_TITLES_CATALOG,
  computeCommanderRank,
  evaluateUnlockedSkins,
  evaluateUnlockedTitles,
  getCommanderTitleById,
  getHeroSkinById,
  HERO_SKINS,
} from '../data/exoticWeaponsAndSkins';
import { CommanderTitleId, HeroSkinDef, HeroSkinId, PlayerProgress } from '../types/game';
import { GuardianCanvasPreview } from './HeroPortraitSvg';

export const HeroSkinPreviewSvg: React.FC<{
  skin: HeroSkinDef;
  size?: number;
}> = ({ skin, size = 54 }) => {
  return <GuardianCanvasPreview skin={skin} weaponId="pulse_rifle" size={size} />;
};

function getTitleProgressLabel(
  titleId: CommanderTitleId,
  progress: PlayerProgress,
  endlessBestWave: number
): string | null {
  const bestRaidDepth = progress.deepRaid?.bestDepth || 0;
  const bestReflex = progress.reflexMode?.highestCompletedLevel || 0;
  const bosses = progress.stats?.totalBossesDefeated || 0;
  const discovered = (progress.discoveredEnemies || []).length;
  const flawless = progress.stats?.flawlessWinsCount || 0;

  switch (titleId) {
    case 'abyss_walker':
      return `${Math.min(endlessBestWave, 25)}/25`;
    case 'abyss_legend':
      return `${Math.min(endlessBestWave, 51)}/51`;
    case 'reflex_ace':
      return `${Math.min(bestReflex, 10)}/10`;
    case 'reflex_lightning':
      return `${Math.min(bestReflex, 25)}/25`;
    case 'raid_raider':
      return `${Math.min(bestRaidDepth, 3)}/3`;
    case 'raid_conqueror':
      return `${Math.min(bestRaidDepth, 7)}/7`;
    case 'flagship_hunter':
      return `${Math.min(bosses, 15)}/15`;
    case 'codex_archivist':
      return `${Math.min(discovered, 30)}/30`;
    case 'flawless_tactician':
      return `${Math.min(flawless, 10)}/10`;
    default:
      return null;
  }
}

interface CommanderProfileViewProps {
  progress: PlayerProgress;
  endlessBestWave: number;
  onChangeCommanderName: (name: string) => void;
  onSelectSkin: (skinId: HeroSkinId) => void;
  onSelectTitle?: (titleId: CommanderTitleId) => void;
  onExportSave: () => string;
  onImportSave: (rawJson: string) => boolean;
}

export const CommanderProfileView: React.FC<CommanderProfileViewProps> = ({
  progress,
  endlessBestWave,
  onChangeCommanderName,
  onSelectSkin,
  onSelectTitle,
  onExportSave,
  onImportSave,
}) => {
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(progress.commanderName || 'Командир');
  const [copied, setCopied] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [confirmImport, setConfirmImport] = useState(false);
  const [importText, setImportText] = useState('');
  const [importStatus, setImportStatus] = useState<'idle' | 'ok' | 'err'>('idle');

  const rank = useMemo(
    () => computeCommanderRank(progress, endlessBestWave),
    [progress, endlessBestWave]
  );
  const activeSkin = getHeroSkinById(progress.selectedSkin);
  const activeTitle = getCommanderTitleById(progress.selectedTitle);
  const unlockedTitleIds = useMemo(
    () => evaluateUnlockedTitles(progress, endlessBestWave),
    [progress, endlessBestWave]
  );
  const effectiveUnlockedSkins = useMemo(
    () => evaluateUnlockedSkins(progress, endlessBestWave),
    [progress, endlessBestWave]
  );

  const totalStars = Object.values(progress.missionStars || {}).reduce((acc, s) => acc + s, 0);
  const maxStars = MISSIONS.length * 3;

  const handleSaveName = () => {
    const cleaned = draftName.trim().slice(0, 18) || 'Командир';
    onChangeCommanderName(cleaned);
    setDraftName(cleaned);
    setEditingName(false);
    soundEngine.uiClick();
  };

  const handleCopyExport = async () => {
    const code = onExportSave();
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      soundEngine.upgradePick();
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setImportText(code);
      setShowImport(true);
    }
  };

  const handleApplyImport = () => {
    const ok = onImportSave(importText.trim());
    setImportStatus(ok ? 'ok' : 'err');
    setConfirmImport(false);
    if (ok) {
      soundEngine.victory();
      setImportText('');
      window.setTimeout(() => {
        setShowImport(false);
        setImportStatus('idle');
      }, 1200);
    }
  };

  return (
    <div className="space-y-4">
      {/* Commander Identity & Rank Card */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
        <div className="flex items-center gap-3.5">
          <GuardianCanvasPreview skin={activeSkin} weaponId={progress.selectedWeapon} size={64} />
          <div className="min-w-0 flex-1">
            {!editingName ? (
              <div className="flex items-center gap-2">
                <h3 className="font-display truncate text-base font-bold text-slate-100">
                  {progress.commanderName || 'Командир'}
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setDraftName(progress.commanderName || 'Командир');
                    setEditingName(true);
                  }}
                  aria-label="Изменить позывной"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-700 bg-slate-950 text-slate-300 hover:border-teal-400/60 hover:text-slate-100"
                >
                  <Edit3 className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  maxLength={18}
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSaveName()}
                  className="min-h-[40px] w-full rounded-lg border border-teal-400/60 bg-slate-950 px-2.5 py-1.5 text-xs font-semibold text-slate-100 outline-none"
                />
                <button
                  type="button"
                  onClick={handleSaveName}
                  className="min-h-[40px] rounded-lg bg-teal-400 px-3 py-1.5 text-xs font-bold text-slate-950 whitespace-nowrap"
                >
                  ОК
                </button>
              </div>
            )}

            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
              <span
                className="rounded-md border px-1.5 py-0.5 text-[11px] font-bold tracking-wide"
                style={{
                  color: activeTitle.accentColor,
                  borderColor: `${activeTitle.accentColor}55`,
                  backgroundColor: `${activeTitle.accentColor}16`,
                }}
              >
                {activeTitle.name}
              </span>
              <span className="text-slate-600">·</span>
              <span className="font-mono-num font-bold text-slate-200">Ранг {rank.level}/50</span>
            </div>

            <div className="mt-2">
              <div className="mb-1 flex items-center justify-between font-mono-num text-[11px] text-slate-400">
                <span>Опыт командира</span>
                <span>
                  {rank.level >= 50
                    ? 'МАКС.'
                    : `${rank.currentLevelXp} / ${rank.nextLevelXp} опыта`}
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{ width: `${rank.progressPct}%`, backgroundColor: rank.accent }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Campaign Acts Completion Strip (All 10 Acts) */}
        <div className="mt-3.5 grid grid-cols-5 gap-1.5 border-t border-slate-800/80 pt-3">
          {CAMPAIGN_ACTS.map((act) => {
            const done = progress.clearedSectors.includes(act.sectorEnd);
            return (
              <div
                key={act.id}
                className={`min-w-0 rounded-lg border px-1 py-1.5 text-center ${
                  done
                    ? 'border-slate-700 bg-slate-950/90'
                    : 'border-slate-800/60 bg-slate-950/40 opacity-70'
                }`}
                style={done ? { borderColor: `${act.accentColor}66` } : undefined}
              >
                <div
                  className="flex items-center justify-center gap-0.5 text-[11px] font-bold whitespace-nowrap"
                  style={{ color: done ? act.accentColor : '#94A3B8' }}
                >
                  {done ? <Crown className="h-2.5 w-2.5 shrink-0" /> : <Shield className="h-2.5 w-2.5 shrink-0" />}
                  <span>{act.shortLabel}</span>
                </div>
                <div className="font-mono-num text-[11px] text-slate-500">
                  {act.sectorStart}–{act.sectorEnd}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Rare Commander Titles Selector */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3.5">
        <div className="mb-2.5 flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-100">
            <Award className="h-3.5 w-3.5 text-amber-300" />
            <span>Редкие титулы Командира</span>
          </div>
          <span className="font-mono-num text-[11px] text-slate-400">
            {unlockedTitleIds.length}/{COMMANDER_TITLES_CATALOG.length}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {COMMANDER_TITLES_CATALOG.map((tDef) => {
            const unlocked = unlockedTitleIds.includes(tDef.id);
            const selected = activeTitle.id === tDef.id;
            const progLabel = !unlocked
              ? getTitleProgressLabel(tDef.id, progress, endlessBestWave)
              : null;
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
                className={`flex h-full min-w-0 flex-col rounded-xl border p-2.5 text-left transition-all ${
                  selected
                    ? 'bg-slate-800/95'
                    : unlocked
                      ? 'border-slate-800/75 bg-slate-950/65 hover:border-slate-600 active:scale-[0.98]'
                      : 'border-slate-800/45 bg-slate-950/35 opacity-70 cursor-not-allowed'
                }`}
                style={
                  selected
                    ? {
                        borderColor: tDef.accentColor,
                        boxShadow: `0 0 12px -6px ${tDef.accentColor}`,
                      }
                    : undefined
                }
              >
                <div className="flex w-full min-w-0 items-start justify-between gap-1">
                  <span
                    className="min-w-0 truncate text-[11px] font-bold leading-tight"
                    style={{ color: unlocked ? tDef.accentColor : '#94A3B8' }}
                  >
                    {tDef.name}
                  </span>
                  {!unlocked && <Lock className="mt-0.5 h-3 w-3 shrink-0 text-slate-500" />}
                </div>
                <div className="mt-0.5 flex items-center justify-between gap-1 text-[11px] text-slate-400">
                  <span className="truncate">{tDef.sourceLabel}</span>
                  {progLabel && (
                    <span className="shrink-0 font-mono-num font-semibold text-amber-300/90">
                      {progLabel}
                    </span>
                  )}
                </div>
                <p className="mt-1 line-clamp-2 break-words text-[11px] leading-snug text-slate-500">
                  {tDef.requirementLabel}
                </p>
                {selected && (
                  <span className="mt-auto inline-flex items-center gap-1 pt-1.5 text-[11px] font-semibold text-teal-300">
                    <Check className="h-3 w-3" /> Активен
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Hero Skins Gallery (All 19 skins via live GuardianCanvasPreview, zero overflow) */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3.5">
        <div className="mb-2.5 flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-100">
            <Sparkles className="h-3.5 w-3.5 text-teal-300" />
            <span>Облики Стража «Бастиона»</span>
          </div>
          <span className="font-mono-num text-[11px] text-slate-400">
            {effectiveUnlockedSkins.length}/{HERO_SKINS.length}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {HERO_SKINS.map((skin) => {
            const unlocked = effectiveUnlockedSkins.includes(skin.id);
            const selected = progress.selectedSkin === skin.id;
            return (
              <button
                key={skin.id}
                type="button"
                disabled={!unlocked}
                onClick={() => {
                  if (!unlocked) return;
                  soundEngine.uiClick();
                  onSelectSkin(skin.id);
                }}
                className={`relative flex h-full min-w-0 flex-col items-start rounded-xl border p-2.5 text-left transition-all ${
                  selected
                    ? 'bg-slate-800/95'
                    : unlocked
                      ? 'border-slate-800/75 bg-slate-950/65 hover:border-slate-600 active:scale-[0.98]'
                      : 'border-slate-800/45 bg-slate-950/35 opacity-70 cursor-not-allowed'
                }`}
                style={
                  selected
                    ? {
                        borderColor: skin.primaryColor,
                        boxShadow: `0 0 14px -6px ${skin.primaryColor}`,
                      }
                    : undefined
                }
              >
                <div className="mb-2 flex w-full justify-center">
                  <GuardianCanvasPreview
                    skin={skin}
                    weaponId={progress.selectedWeapon}
                    size={62}
                  />
                </div>
                <div className="w-full min-w-0">
                  <div className="truncate text-label font-semibold leading-tight text-slate-100">
                    {skin.name}
                  </div>
                  <div
                    className="mt-0.5 truncate text-micro leading-tight"
                    style={{ color: skin.primaryColor }}
                  >
                    {skin.tagline}
                  </div>
                </div>
                <p className="mt-1.5 line-clamp-2 w-full min-w-0 break-words text-micro leading-snug text-slate-400">
                  {unlocked ? skin.description : skin.unlockLabel}
                </p>
                <div className="mt-auto w-full pt-2">
                  {selected ? (
                    <span className="inline-flex items-center gap-1 text-micro font-semibold text-teal-300">
                      <Check className="h-3 w-3" /> Активен
                    </span>
                  ) : unlocked ? (
                    <span className="text-micro text-slate-500">Выбрать</span>
                  ) : (
                    <span className="text-micro text-slate-600">Закрыт</span>
                  )}
                </div>
                {!unlocked && (
                  <span className="absolute right-2 top-2 text-slate-500">
                    <Lock className="h-3.5 w-3.5" />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Combat Telemetry Stats */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3.5">
        <div className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold text-slate-100">
          <Swords className="h-3.5 w-3.5 text-amber-300" />
          <span>Боевая сводка</span>
        </div>
        <div className="grid grid-cols-2 gap-2 font-mono-num text-xs">
          <div className="rounded-lg bg-slate-950/70 p-2.5">
            <div className="text-[11px] text-slate-400">Звёзды кампании</div>
            <div className="mt-0.5 flex items-center gap-1 font-bold text-amber-300">
              <Star className="h-3.5 w-3.5 fill-amber-400" />
              {totalStars}/{maxStars}
            </div>
          </div>
          <div className="rounded-lg bg-slate-950/70 p-2.5">
            <div className="text-[11px] text-slate-400">Уничтожено врагов</div>
            <div className="mt-0.5 font-bold text-slate-100">
              {progress.stats.totalEnemiesDefeated.toLocaleString('ru-RU')}
            </div>
          </div>
          <div className="rounded-lg bg-slate-950/70 p-2.5">
            <div className="text-[11px] text-slate-400">Повержено боссов</div>
            <div className="mt-0.5 font-bold text-rose-300">
              {progress.stats.totalBossesDefeated}
            </div>
          </div>
          <div className="rounded-lg bg-slate-950/70 p-2.5">
            <div className="text-[11px] text-slate-400">Убийств «Перехватом»</div>
            <div className="mt-0.5 font-bold text-teal-300">
              {progress.stats.totalInterceptKills}
            </div>
          </div>
          <div className="rounded-lg bg-slate-950/70 p-2.5">
            <div className="text-[11px] text-slate-400">Глубокий Рейд (макс.)</div>
            <div className="mt-0.5 font-bold text-fuchsia-300">
              Угроза {progress.deepRaid?.bestDepth || 0} · {progress.deepRaid?.totalRating || 0}
            </div>
          </div>
          <div className="rounded-lg bg-slate-950/70 p-2.5">
            <div className="text-[11px] text-slate-400">Бесконечный рубеж</div>
            <div className="mt-0.5 font-bold text-cyan-300">Волна {endlessBestWave}</div>
          </div>
        </div>
      </div>

      {/* Save Backup Export / Import */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3.5">
        <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-100">
          <Award className="h-3.5 w-3.5 text-cyan-300" />
          <span>Резервная копия сохранения</span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleCopyExport}
            className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-teal-400/60 hover:text-teal-300 whitespace-nowrap"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-teal-300" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? 'Скопировано!' : 'Экспорт кода'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.uiClick();
              setShowImport((v) => !v);
              setConfirmImport(false);
              setImportStatus('idle');
            }}
            className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-amber-400/60 hover:text-amber-300 whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Импорт кода</span>
          </button>
        </div>

        {showImport && (
          <div className="mt-2.5 space-y-2">
            <textarea
              rows={3}
              value={importText}
              onChange={(e) => {
                setImportText(e.target.value);
                setConfirmImport(false);
              }}
              placeholder="Вставьте код сохранения..."
              className="w-full rounded-lg border border-slate-700 bg-slate-950 p-2 font-mono text-[11px] text-slate-200 outline-none focus:border-teal-400"
            />
            {confirmImport ? (
              <div className="rounded-lg border border-amber-500/50 bg-amber-950/35 p-2.5">
                <p className="text-label font-semibold text-amber-200">
                  Внимание: текущий прогресс будет полностью перезаписан!
                </p>
                <div className="mt-2 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.uiClick();
                      setConfirmImport(false);
                    }}
                    className="min-h-[40px] rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-300"
                  >
                    Отмена
                  </button>
                  <button
                    type="button"
                    onClick={handleApplyImport}
                    className="flex min-h-[40px] items-center gap-1 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-bold text-slate-950"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Подтвердить импорт</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px]">
                  {importStatus === 'ok' && (
                    <span className="text-teal-300">Сохранение успешно восстановлено!</span>
                  )}
                  {importStatus === 'err' && (
                    <span className="text-rose-400">Некорректный формат кода сохранения.</span>
                  )}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.uiClick();
                    setConfirmImport(true);
                  }}
                  disabled={!importText.trim()}
                  className="flex min-h-[44px] items-center gap-1 rounded-lg bg-teal-400 px-3.5 py-2 text-xs font-bold text-slate-950 disabled:opacity-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Загрузить</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
