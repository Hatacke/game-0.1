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
import {
  computeCommanderRank,
  getHeroSkinById,
  HERO_SKINS,
} from '../data/exoticWeaponsAndSkins';
import { HeroSkinDef, HeroSkinId, PlayerProgress } from '../types/game';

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
        strokeOpacity="0.45"
        strokeWidth="1.4"
      />
      {/* Subtle aura ring */}
      <circle
        cx="32"
        cy="32"
        r="21"
        stroke={skin.secondaryColor}
        strokeOpacity="0.22"
        strokeWidth="1.2"
        strokeDasharray={skin.wingStyle === 'phantom' || skin.wingStyle === 'prismatic' ? '4 3' : undefined}
      />

      {/* Wing geometry by skin style */}
      {skin.wingStyle === 'blade' && (
        <g>
          <polygon points="10,44 22,22 25,38" fill={skin.hullColor} stroke={skin.primaryColor} strokeWidth="1.4" />
          <polygon points="54,44 42,22 39,38" fill={skin.hullColor} stroke={skin.primaryColor} strokeWidth="1.4" />
        </g>
      )}
      {skin.wingStyle === 'seraph' && (
        <g>
          <polygon points="8,30 22,19 24,33 13,42" fill={skin.primaryColor} fillOpacity="0.22" stroke={skin.secondaryColor} strokeWidth="1.2" />
          <polygon points="56,30 42,19 40,33 51,42" fill={skin.primaryColor} fillOpacity="0.22" stroke={skin.secondaryColor} strokeWidth="1.2" />
        </g>
      )}
      {skin.wingStyle === 'crown' && (
        <g>
          <polygon points="14,42 20,24 27,32" fill={skin.primaryColor} fillOpacity="0.25" stroke={skin.primaryColor} strokeWidth="1.3" />
          <polygon points="50,42 44,24 37,32" fill={skin.primaryColor} fillOpacity="0.25" stroke={skin.primaryColor} strokeWidth="1.3" />
          <polyline points="23,16 32,9 41,16" stroke="#FDE047" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}
      {skin.wingStyle === 'phantom' && (
        <g>
          <path d="M12 38 Q16 18 27 20" stroke={skin.primaryColor} strokeWidth="1.8" strokeLinecap="round" />
          <path d="M52 38 Q48 18 37 20" stroke={skin.primaryColor} strokeWidth="1.8" strokeLinecap="round" />
        </g>
      )}
      {skin.wingStyle === 'prismatic' && (
        <g>
          <polygon points="32,8 52,32 32,56 12,32" fill={skin.secondaryColor} fillOpacity="0.12" stroke={skin.secondaryColor} strokeWidth="1.2" />
          <polygon points="10,36 22,22 25,38" fill={skin.primaryColor} fillOpacity="0.28" stroke={skin.primaryColor} strokeWidth="1.4" />
          <polygon points="54,36 42,22 39,38" fill={skin.primaryColor} fillOpacity="0.28" stroke={skin.primaryColor} strokeWidth="1.4" />
        </g>
      )}

      {/* Main Hull */}
      <polygon
        points="32,13 44,31 39,45 25,45 20,31"
        fill={skin.hullColor}
        stroke={skin.primaryColor}
        strokeWidth="1.8"
      />
      {/* Core */}
      <polygon points="32,20 37,31 32,38 27,31" fill={skin.primaryColor} />
      <circle cx="32" cy="30" r="2.6" fill={skin.coreColor} />
      {/* Twin barrel tips */}
      <rect x="29" y="10" width="2" height="5" fill={skin.secondaryColor} />
      <rect x="33" y="10" width="2" height="5" fill={skin.secondaryColor} />
    </svg>
  );
};

interface CommanderProfileViewProps {
  progress: PlayerProgress;
  endlessBestWave: number;
  onChangeCommanderName: (name: string) => void;
  onSelectSkin: (skinId: HeroSkinId) => void;
  onExportSave: () => string;
  onImportSave: (rawJson: string) => boolean;
}

export const CommanderProfileView: React.FC<CommanderProfileViewProps> = ({
  progress,
  endlessBestWave,
  onChangeCommanderName,
  onSelectSkin,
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

  const totalStars = Object.values(progress.missionStars || {}).reduce((acc, s) => acc + s, 0);
  const maxStars = MISSIONS.length * 3;
  const act1Cleared = progress.clearedSectors.includes(18);
  const act2Cleared = progress.clearedSectors.includes(38);
  const act3Cleared = progress.clearedSectors.includes(48);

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

            <div className="mt-1 flex items-center gap-2 text-xs">
              <span className="font-semibold" style={{ color: rank.accent }}>
                {rank.title}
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
        <div className="mt-3.5 grid grid-cols-3 gap-2 border-t border-slate-800/80 pt-3">
          {[
            { label: 'Акт I', sub: 'I–XVIII', done: act1Cleared, color: '#2DD4BF' },
            { label: 'Акт II', sub: 'XIX–XXXVIII', done: act2Cleared, color: '#F59E0B' },
            { label: 'Акт III', sub: 'XXXIX–XLVIII', done: act3Cleared, color: '#E879F9' },
          ].map((act) => (
            <div
              key={act.label}
              className={`rounded-lg border px-2 py-1.5 text-center ${
                act.done
                  ? 'border-slate-700 bg-slate-950/90'
                  : 'border-slate-800/60 bg-slate-950/40 opacity-65'
              }`}
              style={act.done ? { borderColor: `${act.color}66` } : undefined}
            >
              <div className="flex items-center justify-center gap-1 text-[11px] font-bold" style={{ color: act.done ? act.color : '#94A3B8' }}>
                {act.done ? <Crown className="h-3 w-3" /> : <Shield className="h-3 w-3" />}
                <span>{act.label}</span>
              </div>
              <div className="font-mono-num text-[9.5px] text-slate-500">{act.sub}</div>
            </div>
          ))}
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
            {progress.unlockedSkins.length}/{HERO_SKINS.length}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {HERO_SKINS.map((skin) => {
            const unlocked = progress.unlockedSkins.includes(skin.id);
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
                <div className="flex items-center gap-2">
                  <HeroSkinPreviewSvg skin={skin} size={42} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-semibold text-slate-100">
                      {skin.name}
                    </div>
                    <div className="truncate text-[10px]" style={{ color: skin.primaryColor }}>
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
