import React, { useMemo, useState } from 'react';
import {
  Building2,
  Check,
  CloudOff,
  Coins,
  Compass,
  Database,
  Flame,
  Layers,
  Play,
  RotateCcw,
  Save,
  Shield,
  Sparkles,
  Swords,
  Unlock,
  Wrench,
  X,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { ResourceIcon, ResourceIconType } from './ResourceIcon';
import { CAMPAIGN_ACTS } from '../data/campaignActs';
import { META_UPGRADES, MISSIONS, SECTORS, SKILLS_CATALOG, WEAPONS } from '../data/campaign';
import { BASE_DEFENSE_ULTS } from '../data/baseDefenseUlts';
import { isDiamondWeaponId } from '../data/diamondWeaponUpgrades';
import { GARRISON_MAX_LEVEL, TECH_PROTOCOLS } from '../data/resourceSinks';
import {
  DAILY_RIFT_PRIMARY_MODIFIERS,
  DAILY_RIFT_TACTICAL_MODIFIERS,
} from '../config/dailyRift';
import {
  AdminMetaPresetId,
  AdminSandboxConfig,
  formatBackupDateRu,
} from '../state/adminSandbox';
import {
  BaseDefenseUltId,
  DailyRiftPrimaryId,
  DailyRiftTacticalId,
  GarrisonUpgradesState,
  MetaUpgradeKey,
  MissionConfig,
  PlayerProgress,
  SectorId,
  SkillId,
  TechProtocolId,
  WeaponId,
} from '../types/game';

type AdminTabId = 'levels' | 'base' | 'arsenal' | 'resources' | 'save';

export interface AdminPanelHandlers {
  onUpdateConfig: (partial: Partial<AdminSandboxConfig>) => void;
  // Вкладка 1: Уровни и режимы
  onLaunchCampaignMission: (mission: MissionConfig) => void;
  onLaunchBaseSiegeLevel: (siegeLevel: number) => void;
  onLaunchReflexLevel: (level: number) => void;
  onLaunchEndlessWave: (startWave: number) => void;
  onLaunchDeepRaidRoom: (depth: number, startRoom: number) => void;
  onLaunchCustomDailyRift: (
    primaryId: DailyRiftPrimaryId | null,
    tacticalId: DailyRiftTacticalId | null
  ) => void;
  onResetDailyRiftStatus: () => void;
  // Вкладка 2: База и стройка
  onFinishAllBuildsAndExpeditions: () => void;
  onExpandBaseToMax: () => void;
  onUpgradeAllBuiltToLevel: (level: number) => void;
  onActivateAllMasteryBuffs: () => void;
  // Вкладка 3: Оружие, Навыки, Ульты
  onUnlockAllWeaponsAndSkins: () => void;
  onEquipWeaponAdmin: (weaponId: WeaponId) => void;
  onSetDiamondWeaponLevel: (weaponId: WeaponId, level: 1 | 2 | 3 | 4 | 5) => void;
  onUnlockAllSkillsAdmin: () => void;
  onSetSkillLevelAdmin: (skillId: SkillId, level: number) => void;
  onEquipSkillSlotAdmin: (skillId: SkillId, slotIndex: 0 | 1 | 2) => void;
  onUnlockAllDefenseUlts: () => void;
  onSelectDefenseUltAdmin: (ultId: BaseDefenseUltId) => void;
  onSetUltLabLevelAdmin: (level: number) => void;
  // Вкладка 4: Ресурсы и Персонаж
  onSetResource: (
    key: 'alloy' | 'crystals' | 'diamonds' | 'plasma' | 'nanites' | 'techData' | 'swarmCores',
    value: number
  ) => void;
  onAddResource: (
    key: 'alloy' | 'crystals' | 'diamonds' | 'plasma' | 'nanites' | 'techData' | 'swarmCores',
    delta: number
  ) => void;
  onSetLoginStreak: (streak: number, resetClaimedToday?: boolean) => void;
  onApplyMetaPreset: (preset: AdminMetaPresetId) => void;
  onSetMetaUpgrade: (key: MetaUpgradeKey, level: number) => void;
  onSetGarrisonLevel: (key: keyof GarrisonUpgradesState, level: number) => void;
  onSetTechProtocolLevel: (id: TechProtocolId, level: number) => void;
  // Вкладка 5: Сейв и Тест-флаги
  onSaveBackup: () => void;
  onRestoreBackup: () => void;
  onRestartStoryOnboarding?: () => void;
  onPreviewActReveal?: (actId: import('../data/campaignActs').CampaignActId) => void;
  onPreviewDeepRaidUnlock?: () => void;
  onPreviewSplashScreen?: () => void;
  onPreviewUnlockBanner?: () => void;
  onPreviewPostEvent?: (evId: import('../systems/storyOnboarding').StoryPostEventId) => void;
  onDisableAdminMode: () => void;
}

interface AdminPanelProps {
  config: AdminSandboxConfig;
  progress: PlayerProgress;
  backupSavedAt: number | null;
  onClose: () => void;
  handlers: AdminPanelHandlers;
}

const RESOURCE_ROWS: Array<{
  key: 'alloy' | 'crystals' | 'diamonds' | 'plasma' | 'nanites' | 'techData' | 'swarmCores';
  icon: ResourceIconType;
  label: string;
  color: string;
}> = [
  { key: 'alloy', icon: 'alloy', label: 'Сплав', color: 'text-amber-300' },
  { key: 'crystals', icon: 'crystals', label: 'Кристаллы', color: 'text-cyan-300' },
  { key: 'diamonds', icon: 'diamonds', label: 'Алмазы', color: 'text-sky-300' },
  { key: 'plasma', icon: 'plasma', label: 'Квантовая плазма', color: 'text-purple-300' },
  { key: 'nanites', icon: 'nanites', label: 'Наниты', color: 'text-emerald-300' },
  { key: 'techData', icon: 'techData', label: 'Техноданные', color: 'text-violet-300' },
  { key: 'swarmCores', icon: 'swarmCores', label: 'Ядра Роя', color: 'text-rose-300' },
];

export const AdminPanel: React.FC<AdminPanelProps> = ({
  config,
  progress,
  backupSavedAt,
  onClose,
  handlers,
}) => {
  const [tab, setTab] = useState<AdminTabId>('levels');
  const [arsenalSub, setArsenalSub] = useState<'weapons' | 'skills' | 'ults'>('weapons');
  const [weaponSearch, setWeaponSearch] = useState('');
  const [skillSearch, setSkillSearch] = useState('');

  // Локальные контролы телепорта (Вкладка 1)
  const [selectedActId, setSelectedActId] = useState<number>(1);
  const actDef = useMemo(
    () => CAMPAIGN_ACTS.find((a) => a.id === selectedActId) ?? CAMPAIGN_ACTS[0],
    [selectedActId]
  );
  const actSectors = useMemo(
    () => SECTORS.filter((s) => s.id >= actDef.sectorStart && s.id <= actDef.sectorEnd),
    [actDef]
  );
  const [selectedSectorId, setSelectedSectorId] = useState<SectorId>(1);
  const validSectorId: SectorId = actSectors.some((s) => s.id === selectedSectorId)
    ? selectedSectorId
    : (actSectors[0]?.id ?? 1);
  const [selectedLevelNum, setSelectedLevelNum] = useState<1 | 2 | 3 | 4>(1);

  const [siegeLevelInput, setSiegeLevelInput] = useState<number>(progress.base?.siegeLevel || 1);
  const [reflexLevelInput, setReflexLevelInput] = useState<number>(
    Math.min(100, (progress.reflexMode?.highestCompletedLevel || 0) + 1)
  );
  const [endlessWaveInput, setEndlessWaveInput] = useState<number>(1);
  const [raidDepthInput, setRaidDepthInput] = useState<number>(1);
  const [raidRoomInput, setRaidRoomInput] = useState<number>(1);

  // База: целевой уровень массового апгрейда (Вкладка 2)
  const [massBaseLevel, setMassBaseLevel] = useState<number>(15);

  const ultLabLevel = useMemo(() => {
    const item = (progress.base?.gridItems || []).find((i) => i.defId === 'consumables_workshop');
    return Math.max(0, item?.level || 0);
  }, [progress.base?.gridItems]);

  const targetCampaignMission = useMemo(() => {
    return (
      MISSIONS.find(
        (m) => m.sectorId === validSectorId && m.numberInSector === selectedLevelNum
      ) || MISSIONS.find((m) => m.sectorId === validSectorId)
    );
  }, [validSectorId, selectedLevelNum]);

  const filteredWeapons = useMemo(() => {
    const q = weaponSearch.trim().toLowerCase();
    if (!q) return WEAPONS;
    return WEAPONS.filter(
      (w) => w.name.toLowerCase().includes(q) || w.tagline.toLowerCase().includes(q)
    );
  }, [weaponSearch]);

  const filteredSkills = useMemo(() => {
    const q = skillSearch.trim().toLowerCase();
    if (!q) return SKILLS_CATALOG;
    return SKILLS_CATALOG.filter(
      (s) => s.name.toLowerCase().includes(q) || s.shortHint.toLowerCase().includes(q)
    );
  }, [skillSearch]);

  const tabs: Array<{ id: AdminTabId; label: string; icon: React.ReactNode }> = [
    { id: 'levels', label: 'Уровни', icon: <Compass className="h-3.5 w-3.5" /> },
    { id: 'base', label: 'База', icon: <Building2 className="h-3.5 w-3.5" /> },
    { id: 'arsenal', label: 'Арсенал', icon: <Swords className="h-3.5 w-3.5" /> },
    { id: 'resources', label: 'Ресурсы', icon: <Coins className="h-3.5 w-3.5" /> },
    { id: 'save', label: 'Сейв', icon: <Database className="h-3.5 w-3.5" /> },
  ];

  const getResourceVal = (
    key: 'alloy' | 'crystals' | 'diamonds' | 'plasma' | 'nanites' | 'techData' | 'swarmCores'
  ): number => {
    return Math.floor(progress[key] || 0);
  };

  return (
    <div
      className="fixed inset-0 z-[85] flex items-end justify-center bg-slate-950/82 backdrop-blur-xs sm:items-center sm:p-3"
      onClick={onClose}
    >
      <div
        className="flex h-[94dvh] w-full max-w-[430px] flex-col overflow-hidden rounded-t-2xl border border-fuchsia-400/50 bg-[#0A0F1E] shadow-[0_24px_60px_rgba(2,6,23,0.95)] sm:h-[90dvh] sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Шапка Админ-панели */}
        <div className="shrink-0 border-b border-fuchsia-500/30 bg-gradient-to-r from-fuchsia-950/60 via-[#0E1529] to-slate-950 px-3.5 py-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <Wrench className="h-4 w-4 shrink-0 text-fuchsia-300" />
                <h2 className="font-display truncate text-sm font-extrabold text-fuchsia-100">
                  Режим Админа (Песочница)
                </h2>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px]">
                <span
                  className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono-num font-bold ${
                    config.cloudPaused
                      ? 'border border-amber-400/50 bg-amber-500/15 text-amber-200'
                      : 'border border-rose-400/50 bg-rose-500/15 text-rose-200'
                  }`}
                >
                  <CloudOff className="h-3 w-3" />
                  {config.cloudPaused
                    ? 'Облако: на паузе (Админ)'
                    : 'Внимание: облако активно!'}
                </span>
                {config.freeBuild && (
                  <span className="rounded border border-emerald-400/45 bg-emerald-500/15 px-1.5 py-0.5 font-bold text-emerald-200">
                    Свободная стройка
                  </span>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                soundEngine.uiClick();
                onClose();
              }}
              aria-label="Закрыть панель Админа"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-300 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* 5 вкладок */}
          <div className="mt-2.5 grid grid-cols-5 gap-1 rounded-xl border border-slate-800 bg-slate-950/90 p-1">
            {tabs.map((t) => {
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    soundEngine.uiClick();
                    setTab(t.id);
                  }}
                  className={`flex flex-col items-center justify-center gap-0.5 rounded-lg py-1.5 text-[10px] font-bold transition-colors ${
                    active
                      ? 'bg-fuchsia-500/30 text-fuchsia-100 ring-1 ring-fuchsia-400/60'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {t.icon}
                  <span className="truncate">{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Тело активной вкладки */}
        <div className="custom-scroll flex-1 space-y-3 overflow-y-auto p-3 text-xs">
          {/* ==================== ВКЛАДКА 1: УРОВНИ И РЕЖИМЫ ==================== */}
          {tab === 'levels' && (
            <>
              <button
                type="button"
                onClick={() => {
                  soundEngine.uiClick();
                  handlers.onUpdateConfig({ unlockAllContent: !config.unlockAllContent });
                }}
                className={`flex w-full items-center justify-between gap-2 rounded-xl border p-3 text-left transition-colors ${
                  config.unlockAllContent
                    ? 'border-emerald-400/65 bg-emerald-500/18 text-emerald-100'
                    : 'border-slate-700 bg-slate-900/80 text-slate-200'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-bold">
                    <Unlock className="h-4 w-4 shrink-0 text-emerald-300" />
                    <span>Открыть все уровни и режимы</span>
                  </div>
                  <p className="mt-0.5 text-[10.5px] text-slate-400">
                    Акты 1–10 (100 секторов), Полигон, Оборона базы, Рейд, Бездна, Разлом дня
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-lg px-2 py-1 font-mono-num text-[10.5px] font-extrabold ${
                    config.unlockAllContent
                      ? 'bg-emerald-400 text-slate-950'
                      : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {config.unlockAllContent ? 'ВКЛ' : 'ВЫКЛ'}
                </span>
              </button>

              {/* Телепорт: Кампания */}
              <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-900/75 p-3">
                <div className="font-display text-xs font-bold text-teal-300">
                  Кампания (Акты 1–10 · Секторы 1–100)
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-[10px] text-slate-400">Акт (1–10)</label>
                    <select
                      value={selectedActId}
                      onChange={(e) => {
                        const nextAct = Number(e.target.value);
                        setSelectedActId(nextAct);
                        const def = CAMPAIGN_ACTS.find((a) => a.id === nextAct);
                        if (def) setSelectedSectorId(def.sectorStart);
                      }}
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-[11px] font-semibold text-slate-100"
                    >
                      {CAMPAIGN_ACTS.map((a) => (
                        <option key={a.id} value={a.id}>
                          Акт {a.id}: {a.title}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[10px] text-slate-400">Сектор</label>
                    <select
                      value={validSectorId}
                      onChange={(e) => setSelectedSectorId(Number(e.target.value) as SectorId)}
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-[11px] font-semibold text-slate-100"
                    >
                      {actSectors.map((s) => (
                        <option key={s.id} value={s.id}>
                          Сектор {s.id}: {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-4 gap-1">
                  {(
                    [
                      { n: 1 as const, label: '1 · Обычн.' },
                      { n: 2 as const, label: '2 · Блиц' },
                      { n: 3 as const, label: '3 · М-Босс' },
                      { n: 4 as const, label: '4 · БОСС' },
                    ] as const
                  ).map((lv) => (
                    <button
                      key={lv.n}
                      type="button"
                      onClick={() => setSelectedLevelNum(lv.n)}
                      className={`rounded-lg border py-1.5 text-[10px] font-bold ${
                        selectedLevelNum === lv.n
                          ? 'border-teal-400 bg-teal-500/25 text-teal-100'
                          : 'border-slate-700 bg-slate-950 text-slate-400'
                      }`}
                    >
                      {lv.label}
                    </button>
                  ))}
                </div>
                {targetCampaignMission && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.uiClick();
                      handlers.onLaunchCampaignMission(targetCampaignMission);
                      onClose();
                    }}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-teal-400 py-2 text-xs font-extrabold text-slate-950 active:scale-[0.98]"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    <span className="truncate">
                      Запустить ({targetCampaignMission.sectorId}-{targetCampaignMission.numberInSector}:{' '}
                      {targetCampaignMission.name})
                    </span>
                  </button>
                )}
              </div>

              {/* Оборона базы и Полигон Реакции */}
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-900/75 p-2.5">
                  <div className="text-[11px] font-bold text-rose-300">Оборона базы</div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] text-slate-400">Осада №</span>
                    <input
                      type="number"
                      min={1}
                      max={999}
                      value={siegeLevelInput}
                      onChange={(e) =>
                        setSiegeLevelInput(Math.max(1, Math.floor(Number(e.target.value) || 1)))
                      }
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-center font-mono-num text-xs font-bold text-white"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.uiClick();
                      handlers.onLaunchBaseSiegeLevel(siegeLevelInput);
                      onClose();
                    }}
                    className="flex w-full items-center justify-center gap-1 rounded-lg bg-rose-500 py-1.5 text-[11px] font-extrabold text-white active:scale-95"
                  >
                    <Play className="h-3 w-3 fill-current" />
                    <span>Запустить</span>
                  </button>
                </div>

                <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-900/75 p-2.5">
                  <div className="text-[11px] font-bold text-cyan-300">Полигон Реакции</div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] text-slate-400">Исп. №</span>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={reflexLevelInput}
                      onChange={(e) =>
                        setReflexLevelInput(
                          Math.max(1, Math.min(100, Math.floor(Number(e.target.value) || 1)))
                        )
                      }
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-center font-mono-num text-xs font-bold text-white"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.uiClick();
                      handlers.onLaunchReflexLevel(reflexLevelInput);
                      onClose();
                    }}
                    className="flex w-full items-center justify-center gap-1 rounded-lg bg-cyan-400 py-1.5 text-[11px] font-extrabold text-slate-950 active:scale-95"
                  >
                    <Play className="h-3 w-3 fill-current" />
                    <span>Запустить</span>
                  </button>
                </div>
              </div>

              {/* Бездна (Бесконечный рубеж) */}
              <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-900/75 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-xs font-bold text-sky-300">
                    Бездна (Бесконечный рубеж)
                  </span>
                  <span className="text-[10px] text-slate-400">51+ = 4 линии</span>
                </div>
                <div className="grid grid-cols-5 gap-1">
                  {[1, 25, 50, 51, 100].map((w) => (
                    <button
                      key={w}
                      type="button"
                      onClick={() => setEndlessWaveInput(w)}
                      className={`rounded-lg border py-1 font-mono-num text-[10.5px] font-bold ${
                        endlessWaveInput === w
                          ? 'border-sky-400 bg-sky-500/25 text-sky-100'
                          : 'border-slate-700 bg-slate-950 text-slate-300'
                      }`}
                    >
                      {w === 51 ? '51 (4л)' : `В.${w}`}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    max={500}
                    value={endlessWaveInput}
                    onChange={(e) =>
                      setEndlessWaveInput(Math.max(1, Math.floor(Number(e.target.value) || 1)))
                    }
                    className="w-20 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-center font-mono-num text-xs font-bold text-white"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.uiClick();
                      handlers.onLaunchEndlessWave(endlessWaveInput);
                      onClose();
                    }}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-sky-400 py-2 text-xs font-extrabold text-slate-950 active:scale-[0.98]"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    <span>Запустить с волны {endlessWaveInput}</span>
                  </button>
                </div>
              </div>

              {/* Глубокий Рейд */}
              <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-900/75 p-3">
                <div className="font-display text-xs font-bold text-orange-300">
                  Глубокий Рейд (Глубина и стартовая комната)
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-[10px] text-slate-400">Глубина (1–10)</label>
                    <input
                      type="number"
                      min={1}
                      max={10}
                      value={raidDepthInput}
                      onChange={(e) =>
                        setRaidDepthInput(
                          Math.max(1, Math.min(10, Math.floor(Number(e.target.value) || 1)))
                        )
                      }
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-center font-mono-num text-xs font-bold text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[10px] text-slate-400">Комната (1–5)</label>
                    <select
                      value={raidRoomInput}
                      onChange={(e) => setRaidRoomInput(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs font-semibold text-white"
                    >
                      <option value={1}>Комната 1</option>
                      <option value={2}>Комната 2</option>
                      <option value={3}>Комната 3</option>
                      <option value={4}>Комната 4</option>
                      <option value={5}>Комната 5 (БОСС)</option>
                    </select>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.uiClick();
                    handlers.onLaunchDeepRaidRoom(raidDepthInput, raidRoomInput);
                    onClose();
                  }}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-orange-400 py-2 text-xs font-extrabold text-slate-950 active:scale-[0.98]"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span>
                    Запустить Рейд (Глуб. {raidDepthInput} ·{' '}
                    {raidRoomInput === 5 ? 'Босс' : `Комн. ${raidRoomInput}`})
                  </span>
                </button>
              </div>

              {/* Разлом дня + выбор любых 2 модификаторов */}
              <div className="space-y-2 rounded-xl border border-amber-500/35 bg-amber-950/15 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-xs font-bold text-amber-300">
                    Разлом дня (выбор модификаторов)
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.uiClick();
                      handlers.onResetDailyRiftStatus();
                    }}
                    className="rounded-lg border border-amber-400/45 bg-amber-500/15 px-2 py-1 text-[10px] font-bold text-amber-200 active:scale-95"
                  >
                    Сбросить «Пройдено»
                  </button>
                </div>

                <div>
                  <label className="mb-1 block text-[10px] text-slate-400">
                    Основное правило (1-й модификатор)
                  </label>
                  <select
                    value={config.customDailyRiftPrimary ?? ''}
                    onChange={(e) =>
                      handlers.onUpdateConfig({
                        customDailyRiftPrimary:
                          (e.target.value as DailyRiftPrimaryId) || null,
                      })
                    }
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-[11px] font-semibold text-slate-100"
                  >
                    <option value="">По дате (текущий)</option>
                    {DAILY_RIFT_PRIMARY_MODIFIERS.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.shortName})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[10px] text-slate-400">
                    Тактический модификатор (2-й)
                  </label>
                  <select
                    value={config.customDailyRiftTactical ?? ''}
                    onChange={(e) =>
                      handlers.onUpdateConfig({
                        customDailyRiftTactical:
                          (e.target.value as DailyRiftTacticalId) || null,
                      })
                    }
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-[11px] font-semibold text-slate-100"
                  >
                    <option value="">По дате (текущий)</option>
                    {DAILY_RIFT_TACTICAL_MODIFIERS.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.shortName})
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.uiClick();
                    handlers.onLaunchCustomDailyRift(
                      config.customDailyRiftPrimary,
                      config.customDailyRiftTactical
                    );
                    onClose();
                  }}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-300 to-teal-300 py-2 text-xs font-extrabold text-slate-950 active:scale-[0.98]"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span>Запустить Разлом дня</span>
                </button>
              </div>
            </>
          )}

          {/* ==================== ВКЛАДКА 2: БАЗА И СТРОЙКА ==================== */}
          {tab === 'base' && (
            <>
              <button
                type="button"
                onClick={() => {
                  soundEngine.uiClick();
                  handlers.onUpdateConfig({ freeBuild: !config.freeBuild });
                }}
                className={`flex w-full items-center justify-between gap-2 rounded-xl border p-3 text-left transition-colors ${
                  config.freeBuild
                    ? 'border-emerald-400/65 bg-emerald-500/18 text-emerald-100'
                    : 'border-slate-700 bg-slate-900/80 text-slate-200'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-bold">
                    <Sparkles className="h-4 w-4 shrink-0 text-emerald-300" />
                    <span>Свободная стройка</span>
                  </div>
                  <p className="mt-0.5 text-[10.5px] text-slate-400">
                    0 сек, 0 ресурсов, без лимита строителей, игнорирует ограничения Штаба и энергии
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-lg px-2 py-1 font-mono-num text-[10.5px] font-extrabold ${
                    config.freeBuild
                      ? 'bg-emerald-400 text-slate-950'
                      : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {config.freeBuild ? 'ВКЛ' : 'ВЫКЛ'}
                </span>
              </button>

              <div className="rounded-xl border border-fuchsia-400/35 bg-fuchsia-950/20 p-2.5 text-[11px] text-fuchsia-200">
                Подсказка: на карте Базы тапните по любому зданию — в его нижней карточке появится
                фиолетовая строка <strong>🛠 Админ</strong> для мгновенной смены уровня, завершения
                стройки и включения Модулей Мастерства Ур. 10 / Ур. 15.
              </div>

              <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-900/75 p-3">
                <div className="font-display text-xs font-bold text-slate-100">
                  Массовые операции на Базе
                </div>

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.uiClick();
                    handlers.onFinishAllBuildsAndExpeditions();
                  }}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-amber-400/50 bg-amber-500/18 py-2.5 text-xs font-bold text-amber-100 active:scale-[0.98]"
                >
                  <Flame className="h-3.5 w-3.5 text-amber-300" />
                  <span>Завершить все стройки и экспедиции</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.uiClick();
                    handlers.onExpandBaseToMax();
                  }}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-cyan-400/50 bg-cyan-500/18 py-2.5 text-xs font-bold text-cyan-100 active:scale-[0.98]"
                >
                  <Layers className="h-3.5 w-3.5 text-cyan-300" />
                  <span>Расширить сетку Базы до максимума (30×30)</span>
                </button>

                <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-2.5 space-y-2">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-slate-200">
                      Улучшить все построенные здания до:
                    </span>
                    <span className="font-mono-num text-sm font-extrabold text-teal-300">
                      Ур. {massBaseLevel}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={15}
                    value={massBaseLevel}
                    onChange={(e) => setMassBaseLevel(Number(e.target.value))}
                    className="w-full accent-teal-400"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.uiClick();
                      handlers.onUpgradeAllBuiltToLevel(massBaseLevel);
                    }}
                    className="w-full rounded-lg bg-teal-400 py-2 text-xs font-extrabold text-slate-950 active:scale-[0.98]"
                  >
                    Выставить всем зданиям Ур. {massBaseLevel}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.uiClick();
                    handlers.onActivateAllMasteryBuffs();
                  }}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-violet-400/55 bg-violet-500/20 py-2.5 text-xs font-bold text-violet-100 active:scale-[0.98]"
                >
                  <Sparkles className="h-3.5 w-3.5 text-violet-300" />
                  <span>Активировать все Модули Мастерства (Ур. 10 и 15)</span>
                </button>
              </div>
            </>
          )}

          {/* ==================== ВКЛАДКА 3: ОРУЖИЕ, НАВЫКИ И УЛЬТЫ ==================== */}
          {tab === 'arsenal' && (
            <>
              <div className="grid grid-cols-3 gap-1 rounded-xl border border-slate-800 bg-slate-950/80 p-1">
                {(
                  [
                    { id: 'weapons' as const, label: `Оружие (${WEAPONS.length})` },
                    { id: 'skills' as const, label: `Навыки (${SKILLS_CATALOG.length})` },
                    { id: 'ults' as const, label: 'Ульты (10)' },
                  ] as const
                ).map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => {
                      soundEngine.uiClick();
                      setArsenalSub(sub.id);
                    }}
                    className={`rounded-lg py-1.5 text-[10.5px] font-bold ${
                      arsenalSub === sub.id
                        ? 'bg-slate-800 text-fuchsia-200'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {sub.label}
                  </button>
                ))}
              </div>

              {arsenalSub === 'weapons' && (
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.uiClick();
                      handlers.onUnlockAllWeaponsAndSkins();
                    }}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-fuchsia-400 py-2.5 text-xs font-extrabold text-slate-950 active:scale-[0.98]"
                  >
                    <Unlock className="h-3.5 w-3.5" />
                    <span>Открыть всё оружие и все скины</span>
                  </button>

                  <input
                    type="text"
                    value={weaponSearch}
                    onChange={(e) => setWeaponSearch(e.target.value)}
                    placeholder="Поиск оружия..."
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 placeholder-slate-500"
                  />

                  <div className="space-y-1.5">
                    {filteredWeapons.map((w) => {
                      const equipped = progress.selectedWeapon === w.id;
                      const isDiamond = isDiamondWeaponId(w.id);
                      const dLv = progress.diamondWeaponLevels?.[w.id] ?? 1;
                      return (
                        <div
                          key={w.id}
                          className={`rounded-xl border p-2 ${
                            equipped
                              ? 'border-teal-400/70 bg-teal-950/30'
                              : 'border-slate-800 bg-slate-900/70'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span
                                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                                  style={{ backgroundColor: w.projectileColor }}
                                />
                                <span className="truncate text-[11.5px] font-bold text-slate-100">
                                  {w.name}
                                </span>
                                {isDiamond && (
                                  <span className="shrink-0 rounded bg-sky-500/20 px-1 py-px text-[9px] font-bold text-sky-300">
                                    <ResourceIcon type="diamonds" size={11} />
                                  </span>
                                )}
                              </div>
                              <div className="truncate text-[10px] text-slate-400">
                                {w.tagline}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                soundEngine.uiClick();
                                handlers.onEquipWeaponAdmin(w.id);
                              }}
                              className={`shrink-0 rounded-lg px-2.5 py-1 text-[10.5px] font-bold ${
                                equipped
                                  ? 'bg-emerald-500/25 text-emerald-300'
                                  : 'bg-teal-400 text-slate-950 active:scale-95'
                              }`}
                            >
                              {equipped ? 'В руках ✓' : 'Экипировать'}
                            </button>
                          </div>

                          {isDiamond && (
                            <div className="mt-1.5 flex items-center justify-between gap-2 border-t border-slate-800/80 pt-1.5">
                              <span className="text-[10px] text-sky-300">Уровень алмазной пушки:</span>
                              <div className="flex gap-1">
                                {([1, 2, 3, 4, 5] as const).map((lv) => (
                                  <button
                                    key={lv}
                                    type="button"
                                    onClick={() => {
                                      soundEngine.uiClick();
                                      handlers.onSetDiamondWeaponLevel(w.id, lv);
                                    }}
                                    className={`h-6 w-6 rounded font-mono-num text-[10px] font-bold ${
                                      dLv === lv
                                        ? 'bg-sky-400 text-slate-950'
                                        : 'border border-slate-700 bg-slate-950 text-slate-300'
                                    }`}
                                  >
                                    {lv}
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {arsenalSub === 'skills' && (
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.uiClick();
                      handlers.onUnlockAllSkillsAdmin();
                    }}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-400 to-violet-400 py-2.5 text-xs font-extrabold text-slate-950 active:scale-[0.98]"
                  >
                    <Unlock className="h-3.5 w-3.5" />
                    <span>Открыть все навыки (Ур. 5 и аугментации)</span>
                  </button>

                  <input
                    type="text"
                    value={skillSearch}
                    onChange={(e) => setSkillSearch(e.target.value)}
                    placeholder="Поиск навыка..."
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 placeholder-slate-500"
                  />

                  <div className="space-y-1.5">
                    {filteredSkills.map((sk) => {
                      const lv = Math.max(1, Math.min(5, progress.skillLevels?.[sk.id] || 1));
                      const eqIdx = (progress.equippedSkills || []).indexOf(sk.id);
                      return (
                        <div
                          key={sk.id}
                          className={`rounded-xl border p-2 ${
                            eqIdx >= 0
                              ? 'border-cyan-400/60 bg-cyan-950/25'
                              : 'border-slate-800 bg-slate-900/70'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span
                                  className="rounded px-1 py-px font-mono-num text-[9.5px] font-bold text-slate-950"
                                  style={{ backgroundColor: sk.accent }}
                                >
                                  Т{sk.tier}
                                </span>
                                <span className="truncate text-[11.5px] font-bold text-slate-100">
                                  {sk.name}
                                </span>
                              </div>
                            </div>
                            <div className="flex shrink-0 gap-1">
                              {([0, 1, 2] as const).map((slot) => (
                                <button
                                  key={slot}
                                  type="button"
                                  onClick={() => {
                                    soundEngine.uiClick();
                                    handlers.onEquipSkillSlotAdmin(sk.id, slot);
                                  }}
                                  className={`rounded px-1.5 py-0.5 font-mono-num text-[10px] font-bold ${
                                    eqIdx === slot
                                      ? 'bg-cyan-400 text-slate-950'
                                      : 'border border-slate-700 bg-slate-950 text-slate-300'
                                  }`}
                                >
                                  С{slot + 1}
                                </button>
                              ))}
                            </div>
                          </div>
                          <div className="mt-1.5 flex items-center justify-between gap-2">
                            <span className="truncate text-[10px] text-slate-400">
                              Уровень навыка:
                            </span>
                            <div className="flex gap-1">
                              {[1, 2, 3, 4, 5].map((n) => (
                                <button
                                  key={n}
                                  type="button"
                                  onClick={() => {
                                    soundEngine.uiClick();
                                    handlers.onSetSkillLevelAdmin(sk.id, n);
                                  }}
                                  className={`h-6 w-6 rounded font-mono-num text-[10px] font-bold ${
                                    lv === n
                                      ? 'bg-teal-400 text-slate-950'
                                      : 'border border-slate-700 bg-slate-950 text-slate-300'
                                  }`}
                                >
                                  {n}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {arsenalSub === 'ults' && (
                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.uiClick();
                      handlers.onUnlockAllDefenseUlts();
                    }}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-purple-400 to-fuchsia-400 py-2.5 text-xs font-extrabold text-slate-950 active:scale-[0.98]"
                  >
                    <Unlock className="h-3.5 w-3.5" />
                    <span>Открыть все 10 Ульт (Лаб. Ульт Ур. 15)</span>
                  </button>

                  <div className="rounded-xl border border-purple-400/35 bg-slate-900/80 p-2.5">
                    <div className="mb-1.5 flex items-center justify-between">
                      <span className="font-semibold text-purple-200">
                        Уровень Лаборатории Ульт (1–15)
                      </span>
                      <span className="font-mono-num text-sm font-extrabold text-purple-300">
                        Ур. {ultLabLevel}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={15}
                      value={Math.max(1, ultLabLevel)}
                      onChange={(e) => handlers.onSetUltLabLevelAdmin(Number(e.target.value))}
                      className="w-full accent-purple-400"
                    />
                  </div>

                  <div className="space-y-1.5">
                    {BASE_DEFENSE_ULTS.map((u) => {
                      const active = progress.base?.selectedBaseDefenseUlt === u.id;
                      return (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => {
                            soundEngine.uiClick();
                            handlers.onSelectDefenseUltAdmin(u.id);
                          }}
                          className={`flex w-full items-center justify-between gap-2 rounded-xl border p-2.5 text-left transition-colors ${
                            active
                              ? 'border-purple-400 bg-purple-500/20 text-white'
                              : 'border-slate-800 bg-slate-900/75 text-slate-200'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span
                                className="rounded px-1.5 py-px font-mono-num text-[9.5px] font-bold text-slate-950"
                                style={{ backgroundColor: u.color }}
                              >
                                Ур.{u.unlockLabLevel}
                              </span>
                              <span className="truncate text-[11.5px] font-bold">{u.name}</span>
                            </div>
                            <div className="mt-0.5 truncate text-[10px] text-slate-400">
                              {u.summary}
                            </div>
                          </div>
                          {active && <Check className="h-4 w-4 shrink-0 text-purple-300" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}

          {/* ==================== ВКЛАДКА 4: РЕСУРСЫ И ПЕРСОНАЖ ==================== */}
          {tab === 'resources' && (
            <>
              {/* Ресурсы */}
              <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-900/75 p-3">
                <div className="font-display text-xs font-bold text-amber-300">
                  Ресурсы и валюты
                </div>
                {RESOURCE_ROWS.map((row) => {
                  const val = getResourceVal(row.key);
                  return (
                    <div
                      key={row.key}
                      className="rounded-lg border border-slate-800/90 bg-slate-950/75 p-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className={`flex items-center gap-1.5 text-[11px] font-bold ${row.color}`}>
                          <ResourceIcon type={row.icon} size={14} />
                          <span>{row.label}</span>
                        </span>
                        <input
                          type="number"
                          min={0}
                          value={val}
                          onChange={(e) =>
                            handlers.onSetResource(
                              row.key,
                              Math.max(0, Math.floor(Number(e.target.value) || 0))
                            )
                          }
                          className="w-24 rounded border border-slate-700 bg-slate-900 px-2 py-0.5 text-right font-mono-num text-[11px] font-bold text-white"
                        />
                      </div>
                      <div className="mt-1.5 grid grid-cols-3 gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.uiClick();
                            handlers.onAddResource(row.key, 10000);
                          }}
                          className="rounded bg-slate-800 py-1 font-mono-num text-[10px] font-bold text-emerald-300 active:scale-95"
                        >
                          +10 000
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.uiClick();
                            handlers.onAddResource(row.key, 100000);
                          }}
                          className="rounded bg-slate-800 py-1 font-mono-num text-[10px] font-bold text-cyan-300 active:scale-95"
                        >
                          +100 000
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.uiClick();
                            handlers.onSetResource(row.key, 0);
                          }}
                          className="rounded bg-rose-950/70 py-1 font-mono-num text-[10px] font-bold text-rose-300 active:scale-95"
                        >
                          Обнулить
                        </button>
                      </div>
                    </div>
                  );
                })}

                {/* Серия входов */}
                <div className="rounded-lg border border-slate-800/90 bg-slate-950/75 p-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-orange-300">
                      Серия входов (дней)
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          handlers.onSetLoginStreak(
                            Math.max(0, (progress.loginStreak?.currentStreak || 0) - 1)
                          )
                        }
                        className="h-6 w-6 rounded border border-slate-700 bg-slate-900 font-bold text-white"
                      >
                        -
                      </button>
                      <input
                        type="number"
                        min={0}
                        max={365}
                        value={progress.loginStreak?.currentStreak || 0}
                        onChange={(e) =>
                          handlers.onSetLoginStreak(
                            Math.max(0, Math.floor(Number(e.target.value) || 0))
                          )
                        }
                        className="w-12 rounded border border-slate-700 bg-slate-900 py-0.5 text-center font-mono-num text-[11px] font-bold text-white"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          handlers.onSetLoginStreak((progress.loginStreak?.currentStreak || 0) + 1)
                        }
                        className="h-6 w-6 rounded border border-slate-700 bg-slate-900 font-bold text-white"
                      >
                        +
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handlers.onSetLoginStreak(progress.loginStreak?.currentStreak || 0, true)
                        }
                        className="rounded border border-amber-400/50 bg-amber-500/15 px-1.5 py-0.5 text-[9.5px] font-bold text-amber-200"
                      >
                        Сброс дня
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Прокачка персонажа (Мета-апгрейды + Гарнизон + Протоколы) */}
              <div className="space-y-2.5 rounded-xl border border-slate-800 bg-slate-900/75 p-3">
                <div className="font-display text-xs font-bold text-teal-300">
                  Прокачка персонажа (Мета-апгрейды)
                </div>
                <div className="grid grid-cols-5 gap-1">
                  {(
                    [
                      { id: 'reset' as const, label: 'Сброс' },
                      { id: 'act1' as const, label: 'Акт 1' },
                      { id: 'act4' as const, label: 'Акт 4' },
                      { id: 'act7' as const, label: 'Акт 7' },
                      { id: 'max' as const, label: 'МАКС' },
                    ] as const
                  ).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        soundEngine.uiClick();
                        handlers.onApplyMetaPreset(p.id);
                      }}
                      className="rounded-lg border border-slate-700 bg-slate-950 py-1.5 text-[10px] font-bold text-slate-200 hover:border-teal-400 active:scale-95"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                <div className="space-y-1.5">
                  {META_UPGRADES.map((u) => {
                    const lv = progress.metaUpgrades?.[u.key] || 0;
                    return (
                      <div key={u.key} className="flex items-center justify-between gap-2">
                        <span className="truncate text-[11px] text-slate-200">{u.name}</span>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="range"
                            min={0}
                            max={u.maxLevel}
                            value={lv}
                            onChange={(e) => handlers.onSetMetaUpgrade(u.key, Number(e.target.value))}
                            className="w-24 accent-teal-400"
                          />
                          <input
                            type="number"
                            min={0}
                            max={u.maxLevel}
                            value={lv}
                            onChange={(e) =>
                              handlers.onSetMetaUpgrade(
                                u.key,
                                Math.max(0, Math.min(u.maxLevel, Number(e.target.value) || 0))
                              )
                            }
                            className="w-11 rounded border border-slate-700 bg-slate-950 py-0.5 text-center font-mono-num text-[11px] font-bold text-white"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="border-t border-slate-800 pt-2">
                  <div className="mb-1.5 text-[10.5px] font-bold text-cyan-300">
                    Гарнизон (Урон, Броня, Темп, Нано-броня · 0–{GARRISON_MAX_LEVEL})
                  </div>
                  <div className="space-y-1.5">
                    {(
                      [
                        ['firepowerLevel', 'Огневая мощь'],
                        ['armorLevel', 'Укрепление брони'],
                        ['tacticalAiLevel', 'Тактический ИИ (темп)'],
                        ['nanoArmorLevel', 'Нано-броня'],
                      ] as const
                    ).map(([k, label]) => {
                      const lv = progress.garrison?.[k] || 0;
                      return (
                        <div key={k} className="flex items-center justify-between gap-2">
                          <span className="truncate text-[11px] text-slate-300">{label}</span>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="range"
                              min={0}
                              max={GARRISON_MAX_LEVEL}
                              value={lv}
                              onChange={(e) => handlers.onSetGarrisonLevel(k, Number(e.target.value))}
                              className="w-20 accent-cyan-400"
                            />
                            <input
                              type="number"
                              min={0}
                              max={GARRISON_MAX_LEVEL}
                              value={lv}
                              onChange={(e) =>
                                handlers.onSetGarrisonLevel(
                                  k,
                                  Math.max(
                                    0,
                                    Math.min(GARRISON_MAX_LEVEL, Number(e.target.value) || 0)
                                  )
                                )
                              }
                              className="w-11 rounded border border-slate-700 bg-slate-950 py-0.5 text-center font-mono-num text-[11px] font-bold text-white"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="border-t border-slate-800 pt-2">
                  <div className="mb-1.5 text-[10.5px] font-bold text-violet-300">
                    Техно- и Нано-протоколы (Крит, Реген, КД, Комбо)
                  </div>
                  <div className="space-y-1.5">
                    {TECH_PROTOCOLS.map((tp) => {
                      const lv = progress.techProtocols?.[tp.id] || 0;
                      return (
                        <div key={tp.id} className="flex items-center justify-between gap-2">
                          <span className="truncate text-[10.5px] text-slate-300">{tp.title}</span>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="range"
                              min={0}
                              max={tp.maxLevel}
                              value={lv}
                              onChange={(e) =>
                                handlers.onSetTechProtocolLevel(tp.id, Number(e.target.value))
                              }
                              className="w-20 accent-violet-400"
                            />
                            <input
                              type="number"
                              min={0}
                              max={tp.maxLevel}
                              value={lv}
                              onChange={(e) =>
                                handlers.onSetTechProtocolLevel(
                                  tp.id,
                                  Math.max(0, Math.min(tp.maxLevel, Number(e.target.value) || 0))
                                )
                              }
                              className="w-10 rounded border border-slate-700 bg-slate-950 py-0.5 text-center font-mono-num text-[10.5px] font-bold text-white"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </>
          )}

          {/* ==================== ВКЛАДКА 5: СЕЙВ И ТЕСТ-ФЛАГИ ==================== */}
          {tab === 'save' && (
            <>
              <div className="space-y-2.5 rounded-xl border border-amber-400/40 bg-amber-950/20 p-3">
                <div className="flex items-center gap-2 text-xs font-bold text-amber-200">
                  <Shield className="h-4 w-4 text-amber-300" />
                  <span>Защита облака Firebase</span>
                </div>
                <p className="text-[11px] leading-relaxed text-slate-300">
                  Пока Режим Админа активен, автоматическая и ручная запись в Firebase поставлена на
                  паузу, чтобы тестовые правки случайно не перезаписали реальный облачный прогресс.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.uiClick();
                    handlers.onUpdateConfig({ cloudPaused: !config.cloudPaused });
                  }}
                  className={`flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-xs font-bold ${
                    config.cloudPaused
                      ? 'border-amber-400/65 bg-amber-500/20 text-amber-100'
                      : 'border-rose-500/65 bg-rose-500/20 text-rose-100'
                  }`}
                >
                  <span>Пауза записи в облако Firebase</span>
                  <span className="font-mono-num">
                    {config.cloudPaused ? 'НА ПАУЗЕ' : 'ВЫКЛ (РИСК)'}
                  </span>
                </button>
              </div>

              <div className="space-y-2.5 rounded-xl border border-slate-800 bg-slate-900/75 p-3">
                <div className="font-display text-xs font-bold text-slate-100">
                  Локальный бэкап сейва (rubezh_admin_backup)
                </div>
                <p className="text-[11px] text-slate-400">
                  {backupSavedAt
                    ? `Сохранён бэкап от ${formatBackupDateRu(backupSavedAt)}`
                    : 'Бэкап ещё не создан. Сохраните текущий сейв перед тестами.'}
                </p>

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.uiClick();
                    handlers.onSaveBackup();
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-teal-400 py-2.5 text-xs font-extrabold text-slate-950 active:scale-[0.98]"
                >
                  <Save className="h-4 w-4" />
                  <span>Сохранить бэкап текущего сейва</span>
                </button>

                <button
                  type="button"
                  disabled={!backupSavedAt}
                  onClick={() => {
                    soundEngine.uiClick();
                    handlers.onRestoreBackup();
                  }}
                  className={`flex w-full items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-extrabold transition-transform active:scale-[0.98] ${
                    backupSavedAt
                      ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-100'
                      : 'cursor-not-allowed border-slate-800 bg-slate-950 text-slate-600'
                  }`}
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Восстановить бэкап</span>
                </button>
              </div>

              {handlers.onRestartStoryOnboarding && (
                <div className="space-y-2 rounded-xl border border-teal-400/45 bg-teal-950/20 p-3">
                  <div className="font-display text-xs font-bold text-teal-200">
                    Сюжетное обучение (Story Onboarding)
                  </div>
                  <p className="text-[11px] leading-relaxed text-slate-300">
                    Создаёт безопасный бэкап текущего сейва, сбрасывает прогресс обучения на шаг 0
                    и запускает вступительную сцену с первого боя 1.1.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.uiClick();
                      handlers.onRestartStoryOnboarding?.();
                      onClose();
                    }}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-teal-400/70 bg-teal-400/20 py-2.5 text-xs font-extrabold text-teal-100 active:scale-[0.98]"
                  >
                    <RotateCcw className="h-4 w-4 text-teal-300" />
                    <span>Перезапустить сюжетное обучение с нуля</span>
                  </button>
                </div>
              )}

              {handlers.onPreviewActReveal && (
                <div className="space-y-2 rounded-xl border border-amber-400/45 bg-amber-950/20 p-3">
                  <div className="font-display text-xs font-bold text-amber-200">
                    Предпросмотр анимации открытия Актов
                  </div>
                  <p className="text-[11px] leading-relaxed text-slate-300">
                    Запускает на Карте кинематографичную сцену раскрытия выбранного Акта (грохот,
                    взрывы, плавный скролл и рассеивание тёмного тумана) без изменения сейва.
                  </p>
                  <div className="grid grid-cols-5 gap-1.5">
                    {([1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const).map((actNum) => (
                      <button
                        key={actNum}
                        type="button"
                        onClick={() => {
                          soundEngine.uiClick();
                          handlers.onPreviewActReveal?.(actNum);
                          onClose();
                        }}
                        className="rounded-lg border border-amber-400/50 bg-amber-500/15 py-1.5 font-mono-num text-[11px] font-bold text-amber-200 transition-transform hover:bg-amber-500/25 active:scale-95"
                      >
                        Акт {actNum}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {handlers.onPreviewDeepRaidUnlock && (
                <div className="space-y-2 rounded-xl border border-fuchsia-400/45 bg-fuchsia-950/20 p-3">
                  <div className="font-display text-xs font-bold text-fuchsia-200">
                    Открытие и обучение «Глубокого Рейда»
                  </div>
                  <p className="text-[11px] leading-relaxed text-slate-300">
                    Запускает анимацию прорыва Разлома, подсветку вкладки «Рейд» и короткую
                    интерактивную тренировочную миссию (3 волны + Босс) без изменения сейва.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.uiClick();
                      handlers.onPreviewDeepRaidUnlock?.();
                      onClose();
                    }}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-fuchsia-400/70 bg-gradient-to-r from-fuchsia-500/30 to-rose-500/30 py-2.5 text-xs font-extrabold text-fuchsia-100 transition-transform active:scale-[0.98]"
                  >
                    <Flame className="h-4 w-4 text-fuchsia-300" />
                    <span>Предпросмотр анимации и обучения Рейда</span>
                  </button>
                </div>
              )}

              {(handlers.onPreviewSplashScreen ||
                handlers.onPreviewUnlockBanner ||
                handlers.onPreviewPostEvent) && (
                <div className="space-y-2 rounded-xl border border-cyan-400/45 bg-cyan-950/20 p-3">
                  <div className="font-display text-xs font-bold text-cyan-200">
                    Предпросмотр экранов, баннеров и событий обучения
                  </div>
                  <p className="text-[11px] leading-relaxed text-slate-300">
                    Позволяет глазами проверить загрузочный экран, голографические баннеры и
                    подсветки-прожекторы всех событий обучения (Глава II) без изменения сейва.
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {handlers.onPreviewSplashScreen && (
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.uiClick();
                          handlers.onPreviewSplashScreen?.();
                          onClose();
                        }}
                        className="rounded-lg border border-cyan-400/50 bg-cyan-500/15 px-2 py-2 text-[11px] font-bold text-cyan-100 active:scale-95"
                      >
                        Загрузочный экран
                      </button>
                    )}
                    {handlers.onPreviewUnlockBanner && (
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.uiClick();
                          handlers.onPreviewUnlockBanner?.();
                          onClose();
                        }}
                        className="rounded-lg border border-teal-400/50 bg-teal-500/15 px-2 py-2 text-[11px] font-bold text-teal-100 active:scale-95"
                      >
                        Голо-баннер открытия
                      </button>
                    )}
                  </div>
                  {handlers.onPreviewPostEvent && (
                    <div className="grid grid-cols-3 gap-1.5 pt-1">
                      {(
                        [
                          ['post_1_4_reflex', 'Полигон'],
                          ['post_2_4_daily_rift', 'Разлом дня'],
                          ['post_2_2_forge', 'Кузница'],
                          ['post_3_1_ult_lab', 'Лаб. Ульт'],
                          ['post_3_2_drones', 'Дроны'],
                          ['post_3_4_skill_synth', 'Синтез'],
                        ] as const
                      ).map(([evId, label]) => (
                        <button
                          key={evId}
                          type="button"
                          onClick={() => {
                            soundEngine.uiClick();
                            handlers.onPreviewPostEvent?.(evId);
                            onClose();
                          }}
                          className="rounded-lg border border-slate-700 bg-slate-900/80 px-1.5 py-1.5 text-[10.5px] font-semibold text-slate-200 hover:border-cyan-400/60 active:scale-95"
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="rounded-xl border border-rose-500/35 bg-rose-950/20 p-3">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.uiClick();
                    handlers.onDisableAdminMode();
                    onClose();
                  }}
                  className="w-full rounded-xl border border-rose-500/60 bg-rose-600/80 py-2.5 text-xs font-extrabold text-white active:scale-[0.98]"
                >
                  Полностью выключить Режим Админа
                </button>
                <p className="mt-1.5 text-center text-[10px] text-rose-200/80">
                  Повторно включить можно 7 тапами по версии игры в «Настройках» или кодом 7777.
                </p>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
