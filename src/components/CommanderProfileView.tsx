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
      <div className="obs-card rounded-2xl p-4">
        <div className="flex items-center gap-3.5">
          <div className="obs-pedestal shrink-0 overflow-hidden rounded-2xl border-[#FAE897]/45 p-1">
            <GuardianCanvasPreview skin={activeSkin} weaponId={progress.selectedWeapon} size={60} />
          </div>
          <div className="min-w-0 flex-1">
            {!editingName ? (
              <div className="flex items-center gap-2">
                <h3 className="font-display truncate text-base font-bold text-[#F5F8FF]">
                  {progress.commanderName || 'Командир'}
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setDraftName(progress.commanderName || 'Командир');
                    setEditingName(true);
                  }}
                  aria-label="Изменить позывной"
                  className="obs-btn-secondary flex !min-h-[40px] h-10 w-10 shrink-0 items-center justify-center rounded-xl p-0"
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
                  className="obs-pedestal min-h-[40px] w-full rounded-xl px-2.5 py-1.5 text-xs font-semibold text-[#F5F8FF] outline-none focus:border-[#38ECC8]"
                />
                <button
                  type="button"
                  onClick={handleSaveName}
                  className="obs-btn-jade !min-h-[40px] rounded-xl px-3 py-1.5 text-xs font-bold whitespace-nowrap"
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
              <span className="text-[#7C92B8]">·</span>
              <span className="font-mono-num font-bold text-[#E6F0FC]">Ранг {rank.level}/50</span>
            </div>

            <div className="mt-2">
              <div className="mb-1 flex items-center justify-between font-mono-num text-[11px] text-[#9CB2D4]">
                <span>Опыт командира</span>
                <span>
                  {rank.level >= 50
                    ? 'МАКС.'
                    : `${rank.currentLevelXp} / ${rank.nextLevelXp} опыта`}
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#081326]/90">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{ width: `${rank.progressPct}%`, backgroundColor: rank.accent }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Campaign Acts Completion Strip (All 10 Acts) */}
        <div className="mt-3.5 grid grid-cols-5 gap-1.5 border-t border-[#E2EEFF]/12 pt-3">
          {CAMPAIGN_ACTS.map((act) => {
            const done = progress.clearedSectors.includes(act.sectorEnd);
            return (
              <div
                key={act.id}
                className={`min-w-0 rounded-xl px-1 py-1.5 text-center ${
                  done ? 'obs-pedestal' : 'obs-card-locked'
                }`}
                style={done ? { borderColor: `${act.accentColor}66` } : undefined}
              >
                <div
                  className="flex items-center justify-center gap-0.5 text-[11px] font-bold whitespace-nowrap"
                  style={{ color: done ? act.accentColor : '#9CB2D4' }}
                >
                  {done ? <Crown className="h-2.5 w-2.5 shrink-0" /> : <Shield className="h-2.5 w-2.5 shrink-0" />}
                  <span>{act.shortLabel}</span>
                </div>
                <div className="font-mono-num text-[11px] text-[#7C92B8]">
                  {act.sectorStart}–{act.sectorEnd}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Rare Commander Titles Selector */}
      <div className="obs-card rounded-2xl p-3.5">
        <div className="mb-2.5 flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#F5F8FF]">
            <Award className="h-3.5 w-3.5 text-[#FAE897]" />
            <span>Редкие титулы Командира</span>
          </div>
          <span className="font-mono-num text-[11px] text-[#9CB2D4]">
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
                className={`flex h-full min-w-0 flex-col rounded-xl p-2.5 text-left transition-all ${
                  unlocked ? 'obs-pedestal hover:border-[#E2EEFF]/35 active:translate-y-[1px]' : 'obs-card-locked cursor-not-allowed'
                }`}
                style={selected ? { borderColor: tDef.accentColor } : undefined}
              >
                <div className="flex w-full min-w-0 items-start justify-between gap-1">
                  <span
                    className="min-w-0 truncate text-[11px] font-bold leading-tight"
                    style={{ color: unlocked ? tDef.accentColor : '#9CB2D4' }}
                  >
                    {tDef.name}
                  </span>
                  {!unlocked && <Lock className="mt-0.5 h-3 w-3 shrink-0 text-[#7C92B8]" />}
                </div>
                <div className="mt-0.5 flex items-center justify-between gap-1 text-[11px] text-[#9CB2D4]">
                  <span className="truncate">{tDef.sourceLabel}</span>
                  {progLabel && (
                    <span className="shrink-0 font-mono-num font-semibold text-[#FAE897]">
                      {progLabel}
                    </span>
                  )}
                </div>
                <p className="mt-1 line-clamp-2 break-words text-[11px] leading-snug text-[#7C92B8]">
                  {tDef.requirementLabel}
                </p>
                {selected && (
                  <span className="mt-auto inline-flex items-center gap-1 pt-1.5 text-[11px] font-semibold text-[#38ECC8]">
                    <Check className="h-3 w-3" /> Активен
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Hero Skins Gallery (All skins via live GuardianCanvasPreview, uniform card heights) */}
      <div className="obs-card rounded-2xl p-3.5">
        <div className="mb-2.5 flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#F5F8FF]">
            <Sparkles className="h-3.5 w-3.5 text-[#38ECC8]" />
            <span>Облики Стража «Бастиона»</span>
          </div>
          <span className="font-mono-num text-[11px] text-[#9CB2D4]">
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
                className={`relative flex h-full min-w-0 flex-col items-start rounded-xl p-2.5 text-left transition-all ${
                  unlocked ? 'obs-card hover:brightness-105 active:translate-y-[1px]' : 'obs-card-locked cursor-not-allowed'
                }`}
                style={selected ? { borderColor: skin.primaryColor } : undefined}
              >
                <div className="obs-pedestal mb-2 flex w-full justify-center rounded-xl py-1.5">
                  <GuardianCanvasPreview
                    skin={skin}
                    weaponId={progress.selectedWeapon}
                    size={62}
                  />
                </div>
                <div className="w-full min-w-0">
                  <div className="truncate text-label font-semibold leading-tight text-[#F5F8FF]">
                    {skin.name}
                  </div>
                  <div
                    className="mt-0.5 truncate text-micro leading-tight"
                    style={{ color: skin.primaryColor }}
                  >
                    {skin.tagline}
                  </div>
                </div>
                <p className="mt-1.5 line-clamp-2 w-full min-w-0 break-words text-micro leading-snug text-[#C6D5EE]">
                  {unlocked ? skin.description : skin.unlockLabel}
                </p>
                <div className="mt-auto w-full pt-2">
                  {selected ? (
                    <span className="inline-flex items-center gap-1 text-micro font-bold text-[#38ECC8]">
                      <Check className="h-3 w-3" /> Активен
                    </span>
                  ) : unlocked ? (
                    <span className="text-micro font-semibold text-[#9CB2D4]">Выбрать</span>
                  ) : (
                    <span className="text-micro text-[#7C92B8]">Закрыт</span>
                  )}
                </div>
                {!unlocked && (
                  <span className="absolute right-2 top-2 text-[#7C92B8]">
                    <Lock className="h-3.5 w-3.5" />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Combat Telemetry Stats */}
      <div className="obs-card rounded-2xl p-3.5">
        <div className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold text-[#F5F8FF]">
          <Swords className="h-3.5 w-3.5 text-[#FAE897]" />
          <span>Боевая сводка</span>
        </div>
        <div className="grid grid-cols-2 gap-2 font-mono-num text-xs">
          <div className="obs-pedestal rounded-xl p-2.5">
            <div className="font-sans text-[11px] text-[#9CB2D4]">Звёзды кампании</div>
            <div className="mt-0.5 flex items-center gap-1 font-bold text-[#FAE897]">
              <Star className="h-3.5 w-3.5 fill-[#FAE897]" />
              {totalStars}/{maxStars}
            </div>
          </div>
          <div className="obs-pedestal rounded-xl p-2.5">
            <div className="font-sans text-[11px] text-[#9CB2D4]">Уничтожено врагов</div>
            <div className="mt-0.5 font-bold text-[#F5F8FF]">
              {progress.stats.totalEnemiesDefeated.toLocaleString('ru-RU')}
            </div>
          </div>
          <div className="obs-pedestal rounded-xl p-2.5">
            <div className="font-sans text-[11px] text-[#9CB2D4]">Повержено боссов</div>
            <div className="mt-0.5 font-bold text-rose-300">
              {progress.stats.totalBossesDefeated}
            </div>
          </div>
          <div className="obs-pedestal rounded-xl p-2.5">
            <div className="font-sans text-[11px] text-[#9CB2D4]">Убийств «Перехватом»</div>
            <div className="mt-0.5 font-bold text-[#38ECC8]">
              {progress.stats.totalInterceptKills}
            </div>
          </div>
          <div className="obs-pedestal rounded-xl p-2.5">
            <div className="font-sans text-[11px] text-[#9CB2D4]">Глубокий Рейд (макс.)</div>
            <div className="mt-0.5 font-bold text-fuchsia-300">
              Угроза {progress.deepRaid?.bestDepth || 0} · {progress.deepRaid?.totalRating || 0}
            </div>
          </div>
          <div className="obs-pedestal rounded-xl p-2.5">
            <div className="font-sans text-[11px] text-[#9CB2D4]">Бесконечный рубеж</div>
            <div className="mt-0.5 font-bold text-cyan-300">Волна {endlessBestWave}</div>
          </div>
        </div>
      </div>

      {/* Save Backup Export / Import */}
      <div className="obs-card rounded-2xl p-3.5">
        <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-[#F5F8FF]">
          <Award className="h-3.5 w-3.5 text-[#38ECC8]" />
          <span>Резервная копия сохранения</span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleCopyExport}
            className="obs-btn-secondary flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold whitespace-nowrap"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-[#38ECC8]" /> : <Copy className="h-3.5 w-3.5" />}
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
            className="obs-btn-secondary flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold whitespace-nowrap"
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
              className="obs-pedestal w-full rounded-xl p-2 font-mono text-[11px] text-[#F5F8FF] outline-none focus:border-[#38ECC8]"
            />
            {confirmImport ? (
              <div className="rounded-xl border border-[#FAE897]/50 bg-[#1E1230]/85 p-2.5">
                <p className="text-label font-semibold text-[#FAE897]">
                  Внимание: текущий прогресс будет полностью перезаписан!
                </p>
                <div className="mt-2 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.uiClick();
                      setConfirmImport(false);
                    }}
                    className="obs-btn-secondary !min-h-[40px] rounded-xl px-3 py-1.5 text-xs font-semibold"
                  >
                    Отмена
                  </button>
                  <button
                    type="button"
                    onClick={handleApplyImport}
                    className="obs-btn-gold flex !min-h-[40px] items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold"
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
                    <span className="text-[#38ECC8]">Сохранение успешно восстановлено!</span>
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
                  className={`flex items-center gap-1 rounded-xl px-3.5 py-2 text-xs font-bold ${
                    importText.trim() ? 'obs-btn-jade' : 'obs-btn-disabled'
                  }`}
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
