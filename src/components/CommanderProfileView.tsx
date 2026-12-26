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

export const HeroSkinPreviewSvg: React.FC<{
  skin: HeroSkinDef;
  size?: number;
}> = ({ skin, size = 54 }) => {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className="shrink-0">
      <rect
        x="2"
        y="2"
        width="60"
        height="60"
        rx="12"
        fill="#080D1A"
        stroke={skin.primaryColor}
        strokeOpacity="0.48"
        strokeWidth="1.4"
      />
      {/* Tactical reticle */}
      <circle
        cx="32"
        cy="32"
        r="22"
        stroke={skin.secondaryColor}
        strokeOpacity="0.22"
        strokeWidth="1.1"
        strokeDasharray={skin.wingStyle === 'phantom' || skin.wingStyle === 'prismatic' ? '4 3' : undefined}
      />
      <path d="M32 6 V11 M32 53 V58 M6 32 H11 M53 32 H58" stroke="#475569" strokeOpacity="0.45" strokeWidth="1" />

      {/* Ground shadow */}
      <ellipse cx="32" cy="44" rx="16" ry="6" fill="#020617" fillOpacity="0.68" />

      {/* Exo-boots */}
      <rect x="22" y="42" width="6" height="7" rx="1.6" fill="#0F172A" stroke={skin.secondaryColor} strokeWidth="1" />
      <rect x="36" y="42" width="6" height="7" rx="1.6" fill="#0F172A" stroke={skin.secondaryColor} strokeWidth="1" />

      {/* Skin-specific Wing Stabilizers */}
      {skin.wingStyle === 'blade' && (
        <g>
          <polygon points="22,31 9,22 15,43" fill={skin.hullColor} stroke={skin.primaryColor} strokeWidth="1.4" />
          <polygon points="42,31 55,22 49,43" fill={skin.hullColor} stroke={skin.primaryColor} strokeWidth="1.4" />
        </g>
      )}
      {skin.wingStyle === 'seraph' && (
        <g>
          <polygon points="22,30 8,25 12,40 22,38" fill={skin.primaryColor} fillOpacity="0.24" stroke={skin.secondaryColor} strokeWidth="1.3" />
          <polygon points="42,30 56,25 52,40 42,38" fill={skin.primaryColor} fillOpacity="0.24" stroke={skin.secondaryColor} strokeWidth="1.3" />
        </g>
      )}
      {skin.wingStyle === 'crown' && (
        <g>
          <polygon points="22,30 12,19 18,39" fill={skin.primaryColor} fillOpacity="0.26" stroke="#FDE047" strokeWidth="1.3" />
          <polygon points="42,30 52,19 46,39" fill={skin.primaryColor} fillOpacity="0.26" stroke="#FDE047" strokeWidth="1.3" />
        </g>
      )}
      {skin.wingStyle === 'phantom' && (
        <g>
          <path d="M13 40 Q15 21 25 22" stroke={skin.primaryColor} strokeWidth="1.9" strokeLinecap="round" />
          <path d="M51 40 Q49 21 39 22" stroke={skin.primaryColor} strokeWidth="1.9" strokeLinecap="round" />
        </g>
      )}
      {skin.wingStyle === 'prismatic' && (
        <g>
          <polygon points="32,8 52,32 32,54 12,32" fill={skin.secondaryColor} fillOpacity="0.1" stroke={skin.secondaryColor} strokeWidth="1.1" />
          <polygon points="22,30 9,25 13,40 22,38" fill={skin.primaryColor} fillOpacity="0.28" stroke={skin.primaryColor} strokeWidth="1.3" />
          <polygon points="42,30 55,25 51,40 42,38" fill={skin.primaryColor} fillOpacity="0.28" stroke={skin.primaryColor} strokeWidth="1.3" />
        </g>
      )}

      {/* Jetpack Backpack & Thruster Plumes */}
      <rect x="23" y="34" width="18" height="11" rx="2.5" fill="#0F172A" stroke={skin.primaryColor} strokeWidth="1.2" />
      <polygon points="25.5,45 27.5,51 29.5,45" fill={skin.primaryColor} fillOpacity="0.85" />
      <polygon points="34.5,45 36.5,51 38.5,45" fill={skin.primaryColor} fillOpacity="0.85" />
      <circle cx="32" cy="39.5" r="2.6" fill={skin.coreColor} />

      {/* Left Gauntlet & Right Arm with Twin-Rail Pulse Rifle */}
      <rect x="19" y="21" width="5" height="13" rx="2" fill={skin.hullColor} stroke={skin.primaryColor} strokeWidth="1.2" />
      <rect x="38" y="21" width="5" height="13" rx="2" fill={skin.hullColor} stroke={skin.primaryColor} strokeWidth="1.2" />
      <rect x="37" y="12" width="5.5" height="15" rx="1.5" fill="#1E293B" stroke="#64748B" strokeWidth="1" />
      <rect x="37.8" y="7" width="1.5" height="8" fill={skin.secondaryColor} />
      <rect x="40.3" y="7" width="1.5" height="8" fill={skin.secondaryColor} />

      {/* Armored Torso */}
      <polygon
        points="32,21 42,27 40,38 24,38 22,27"
        fill={skin.hullColor}
        stroke={skin.primaryColor}
        strokeWidth="1.5"
      />
      <rect x="30.6" y="24" width="2.8" height="12" fill={skin.secondaryColor} />

      {/* Shoulder Pauldrons */}
      <polygon points="24,24 16.5,28 18,36 24.5,34" fill={skin.hullColor} stroke={skin.primaryColor} strokeWidth="1.3" />
      <polygon points="40,24 47.5,28 46,36 39.5,34" fill={skin.hullColor} stroke={skin.primaryColor} strokeWidth="1.3" />

      {/* Exo-Helmet + Glowing Visor */}
      <circle cx="32" cy="26" r="6.6" fill="#0B1120" stroke={skin.primaryColor} strokeWidth="1.5" />
      <rect x="30.2" y="20" width="3.6" height="5.5" fill={skin.hullColor} />
      {skin.wingStyle === 'blade' || skin.wingStyle === 'crown' ? (
        <polygon points="27,24 32,20.5 37,24 32,22.5" fill={skin.coreColor} />
      ) : skin.wingStyle === 'phantom' ? (
        <g>
          <circle cx="29.6" cy="23" r="1.4" fill={skin.coreColor} />
          <circle cx="34.4" cy="23" r="1.4" fill={skin.coreColor} />
        </g>
      ) : (
        <path d="M27.5 23.5 A5 5 0 0 1 36.5 23.5" stroke={skin.coreColor} strokeWidth="2.4" strokeLinecap="round" />
      )}
    </svg>
  );
};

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
          <HeroSkinPreviewSvg skin={activeSkin} size={64} />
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
                  className="flex h-6 w-6 items-center justify-center rounded-md border border-slate-700 bg-slate-950 text-slate-400 hover:text-slate-100"
                >
                  <Edit3 className="h-3 w-3" />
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
                  className="w-full rounded-lg border border-teal-400/60 bg-slate-950 px-2 py-1 text-xs font-semibold text-slate-100 outline-none"
                />
                <button
                  type="button"
                  onClick={handleSaveName}
                  className="rounded-lg bg-teal-400 px-2.5 py-1 text-xs font-bold text-slate-950 whitespace-nowrap"
                >
                  ОК
                </button>
              </div>
            )}

            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
              <span
                className="rounded-md border px-1.5 py-0.5 text-[10px] font-bold tracking-wide"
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
              <div className="mb-1 flex items-center justify-between font-mono-num text-[10px] text-slate-400">
                <span>Опыт командира</span>
                <span>
                  {rank.level >= 50
                    ? 'МАКС.'
                    : `${rank.currentLevelXp} / ${rank.nextLevelXp} XP`}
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

        {/* Campaign Acts Completion Strip */}
        <div className="mt-3.5 grid grid-cols-3 sm:grid-cols-6 gap-1.5 border-t border-slate-800/80 pt-3">
          {CAMPAIGN_ACTS.map((act) => {
            const done = progress.clearedSectors.includes(act.sectorEnd);
            return (
              <div
                key={act.id}
                className={`rounded-lg border px-1.5 py-1.5 text-center ${
                  done
                    ? 'border-slate-700 bg-slate-950/90'
                    : 'border-slate-800/60 bg-slate-950/40 opacity-65'
                }`}
                style={done ? { borderColor: `${act.accentColor}66` } : undefined}
              >
                <div
                  className="flex items-center justify-center gap-1 text-[10.5px] font-bold"
                  style={{ color: done ? act.accentColor : '#94A3B8' }}
                >
                  {done ? <Crown className="h-3 w-3 shrink-0" /> : <Shield className="h-3 w-3 shrink-0" />}
                  <span>{act.shortLabel}</span>
                </div>
                <div className="font-mono-num text-[9px] text-slate-500">{act.romanRange}</div>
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
                      ? 'border-slate-800 bg-slate-950/70 hover:border-slate-600 active:scale-[0.98]'
                      : 'border-slate-800/50 bg-slate-950/35 opacity-60 cursor-not-allowed'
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
                <div className="flex items-start justify-between gap-1">
                  <span
                    className="text-[11px] font-bold leading-tight"
                    style={{ color: unlocked ? tDef.accentColor : '#64748B' }}
                  >
                    {tDef.name}
                  </span>
                  {!unlocked && <Lock className="mt-0.5 h-3 w-3 shrink-0 text-slate-500" />}
                </div>
                <span className="mt-0.5 text-[9.5px] text-slate-400">{tDef.sourceLabel}</span>
                <p className="mt-1 text-[9.5px] leading-snug text-slate-500">
                  {tDef.requirementLabel}
                </p>
                {selected && (
                  <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold text-teal-300">
                    <Check className="h-3 w-3" /> Активен
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Hero Skins Gallery */}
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
                className={`relative flex flex-col rounded-xl border p-2.5 text-left transition-all ${
                  selected
                    ? 'bg-slate-800/95'
                    : unlocked
                      ? 'border-slate-800 bg-slate-950/70 hover:border-slate-600 active:scale-[0.98]'
                      : 'border-slate-800/50 bg-slate-950/35 opacity-60 cursor-not-allowed'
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
                <div className="flex items-start gap-2">
                  <HeroSkinPreviewSvg skin={skin} size={36} />
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] font-semibold leading-tight text-slate-100">
                      {skin.name}
                    </div>
                    <div
                      className="mt-0.5 text-[9.5px] leading-tight"
                      style={{ color: skin.primaryColor }}
                    >
                      {skin.tagline}
                    </div>
                  </div>
                </div>
                <p className="mt-1.5 text-[10px] leading-snug text-slate-400">
                  {unlocked ? skin.description : skin.unlockLabel}
                </p>
                {selected && (
                  <span className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-semibold text-teal-300">
                    <Check className="h-3 w-3" /> Активен
                  </span>
                )}
                {!unlocked && (
                  <span className="absolute right-2 top-2 text-slate-500">
                    <Lock className="h-3 w-3" />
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
            <div className="text-[10px] text-slate-400">Звёзды кампании</div>
            <div className="mt-0.5 flex items-center gap-1 font-bold text-amber-300">
              <Star className="h-3.5 w-3.5 fill-amber-400" />
              {totalStars}/{maxStars}
            </div>
          </div>
          <div className="rounded-lg bg-slate-950/70 p-2.5">
            <div className="text-[10px] text-slate-400">Уничтожено врагов</div>
            <div className="mt-0.5 font-bold text-slate-100">
              {progress.stats.totalEnemiesDefeated.toLocaleString('ru-RU')}
            </div>
          </div>
          <div className="rounded-lg bg-slate-950/70 p-2.5">
            <div className="text-[10px] text-slate-400">Повержено боссов</div>
            <div className="mt-0.5 font-bold text-rose-300">
              {progress.stats.totalBossesDefeated}
            </div>
          </div>
          <div className="rounded-lg bg-slate-950/70 p-2.5">
            <div className="text-[10px] text-slate-400">Убийств «Перехватом»</div>
            <div className="mt-0.5 font-bold text-teal-300">
              {progress.stats.totalInterceptKills}
            </div>
          </div>
          <div className="rounded-lg bg-slate-950/70 p-2.5">
            <div className="text-[10px] text-slate-400">Глубокий Рейд (макс.)</div>
            <div className="mt-0.5 font-bold text-fuchsia-300">
              Угроза {progress.deepRaid?.bestDepth || 0} · {progress.deepRaid?.totalRating || 0}
            </div>
          </div>
          <div className="rounded-lg bg-slate-950/70 p-2.5">
            <div className="text-[10px] text-slate-400">Бесконечный рубеж</div>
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
            className="flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-teal-400/60 hover:text-teal-300 whitespace-nowrap"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-teal-300" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? 'Скопировано!' : 'Экспорт кода'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.uiClick();
              setShowImport((v) => !v);
              setImportStatus('idle');
            }}
            className="flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-amber-400/60 hover:text-amber-300 whitespace-nowrap"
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
              onChange={(e) => setImportText(e.target.value)}
              placeholder="Вставьте JSON-код сохранения..."
              className="w-full rounded-lg border border-slate-700 bg-slate-950 p-2 font-mono text-[10px] text-slate-200 outline-none focus:border-teal-400"
            />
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
                onClick={handleApplyImport}
                disabled={!importText.trim()}
                className="flex items-center gap-1 rounded-lg bg-teal-400 px-3 py-1.5 text-xs font-bold text-slate-950 disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Загрузить</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
