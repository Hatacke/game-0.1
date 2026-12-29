import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Crosshair,
  Crown,
  Database,
  Flame,
  Play,
  Shield,
  Skull,
  SlidersHorizontal,
  Trophy,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { ResourceIcon } from './ResourceIcon';
import { pluralize } from '../utils/pluralize';
import { computeDeepRaidRewards } from '../data/deepRaidRewards';
import { getSkillById, getWeaponById, SECTORS } from '../data/campaign';
import { resolveSelectedSupportHero } from '../data/baseGridConfig';
import { getActForSector, getLocalSectorRoman } from '../data/campaignActs';
import {
  DeepRaidMutatorDef,
  DeepRaidMutatorId,
  EnemyType,
  MissionConfig,
  PlayerProgress,
  SectorId,
  SkillId,
  SupportHeroKind,
  WaveConfig,
  WeaponId,
} from '../types/game';
import { SupportHeroSelector } from './HeroPortraitSvg';
import { SkillSelector } from './SkillSelector';
import { WeaponSelector } from './WeaponSelector';
import { AdminPreBattleBuilder } from './AdminPreBattleBuilder';
import { AdminBattleBuildConfig } from '../state/adminSandbox';

export const DEEP_RAID_MUTATORS: DeepRaidMutatorDef[] = [
  {
    id: 'swift_swarm',
    name: 'Форсаж Роя',
    description: 'Враги движутся на 22% быстрее на всех линиях.',
    rewardBonusPct: 20,
    accent: '#38BDF8',
  },
  {
    id: 'iron_carapace',
    name: 'Квантовая броня',
    description: '+35% прочности у всех врагов и боссов рейда.',
    rewardBonusPct: 25,
    accent: '#A78BFA',
  },
  {
    id: 'fragile_shield',
    name: 'Хрупкий контур',
    description: 'Стартовый щит и макс. ОЗ «Бастиона» снижены на 25%.',
    rewardBonusPct: 30,
    accent: '#FB7185',
  },
  {
    id: 'overclocked_foes',
    name: 'Пробой ядра',
    description: 'Враги наносят на 35% больше урона «Бастиону».',
    rewardBonusPct: 25,
    accent: '#F97316',
  },
  {
    id: 'elite_vanguard',
    name: 'Элитный авангард',
    description: 'В каждой волне появляются усиленные элитные юниты.',
    rewardBonusPct: 30,
    accent: '#FACC15',
  },
  {
    id: 'twin_boss',
    name: 'Омега-флагман',
    description: 'Босс усилен до режима Омега и выходит с 5 элитными кораблями эскорта.',
    rewardBonusPct: 45,
    accent: '#E879F9',
  },
];

export interface DeepRaidRatingMilestone {
  rating: number;
  title: string;
  crystals: number;
  plasma: number;
  swarmCores: number;
}

export const DEEP_RAID_RATING_MILESTONES: DeepRaidRatingMilestone[] = [
  { rating: 400, title: 'Разведчик Разлома', crystals: 120, plasma: 20, swarmCores: 1 },
  { rating: 1200, title: 'Штурмовик Глубин', crystals: 220, plasma: 35, swarmCores: 2 },
  { rating: 2600, title: 'Покоритель Аномалий', crystals: 360, plasma: 55, swarmCores: 3 },
  { rating: 5000, title: 'Страж Сингулярности', crystals: 550, plasma: 80, swarmCores: 4 },
  { rating: 9000, title: 'Легенда За Пределом', crystals: 850, plasma: 120, swarmCores: 6 },
];

interface HourlyRotation {
  hourKey: number;
  sectorId: SectorId;
  actShortLabel: string;
  sectorName: string;
  sectorRoman: string;
  modifierName: string;
  modifierDescription: string;
  accentHex: string;
  bossType: EnemyType;
  bossName: string;
  roster: EnemyType[];
  secondsLeft: number;
}

const RAID_BOSS_POOL: Array<{ type: EnemyType; name: string }> = [
  { type: 'boss_rift_sentinel', name: 'Страж Предела' },
  { type: 'boss_quantum_hydra', name: 'Квантовая Гидра' },
  { type: 'boss_void_empress', name: 'Императрица Пустоты' },
  { type: 'boss_tachyon_titan', name: 'Тахион-Титан' },
  { type: 'boss_astral_weaver', name: 'Астральный Ткач' },
  { type: 'boss_eclipse_monarch', name: 'Монарх Затмения' },
  { type: 'boss_omega_prime', name: 'Омега-Прайм' },
  { type: 'boss_primal_source', name: 'Первоисток Роя' },
  { type: 'boss_triple_singularity', name: 'Тройная Сингулярность' },
  { type: 'boss_beyond_absolute', name: 'Абсолют За Пределом' },
  { type: 'boss_abyss_warden', name: 'Страж Бездны' },
  { type: 'boss_astral_seraph', name: 'Астральный Серафим' },
  { type: 'boss_pulsar_leviathan', name: 'Пульсарный Левиафан' },
  { type: 'boss_crimson_behemoth', name: 'Багровый Бегемот' },
  { type: 'boss_eternal_horizon', name: 'Вечный Горизонт' },
  { type: 'boss_astral_colossus', name: 'Астральный Колосс' },
  { type: 'boss_rift_overlord', name: 'Владыка Сердца Разлома' },
];

const RAID_ENEMY_POOLS: EnemyType[][] = [
  ['quantum_wraith', 'warper', 'null_paladin', 'chrono_archon'],
  ['void_weaver', 'brood_queen', 'rift_colossus', 'siphon'],
  ['rammer', 'reflector', 'nexus_guard', 'volatile'],
  ['quantum_wraith', 'void_weaver', 'null_paladin', 'rift_colossus'],
  ['chrono_archon', 'cryo_drone', 'linker', 'nexus_guard'],
  ['astral_lancer', 'singularity_orb', 'entropy_sentinel', 'cosmic_juggernaut'],
  ['astral_lancer', 'abyssal_leecher', 'entropy_sentinel', 'rift_colossus'],
];

export function getHourlyDeepRaidRotation(nowMs = Date.now()): HourlyRotation {
  const hourKey = Math.floor(nowMs / 3600000);
  const nextHourMs = (hourKey + 1) * 3600000;
  const secondsLeft = Math.max(0, Math.floor((nextHourMs - nowMs) / 1000));

  // Deterministic pseudo-random sector from Sectors 19..100
  const candidateSectors = SECTORS.filter((s) => s.id >= 19);
  const sector = candidateSectors[hourKey % candidateSectors.length] || SECTORS[0];
  const boss = RAID_BOSS_POOL[(hourKey * 3 + 1) % RAID_BOSS_POOL.length];
  const roster = RAID_ENEMY_POOLS[(hourKey * 5 + 2) % RAID_ENEMY_POOLS.length];

  return {
    hourKey,
    sectorId: sector.id,
    actShortLabel: getActForSector(sector.id).shortLabel,
    sectorName: sector.name,
    sectorRoman: getLocalSectorRoman(sector.id),
    modifierName: sector.modifierName,
    modifierDescription: sector.modifierDescription,
    accentHex: sector.palette.accentHex,
    bossType: boss.type,
    bossName: boss.name,
    roster,
    secondsLeft,
  };
}

export function createDeepRaidMissionConfig(
  depth: number,
  mutators: DeepRaidMutatorId[],
  nowMs = Date.now()
): MissionConfig {
  const rot = getHourlyDeepRaidRotation(nowMs);
  const clampedDepth = Math.max(1, Math.min(10, Math.floor(depth)));
  const mutBonusPct = mutators.reduce((acc, mId) => {
    const def = DEEP_RAID_MUTATORS.find((m) => m.id === mId);
    return acc + (def ? def.rewardBonusPct : 0);
  }, 0);
  const rewardMult = Number((1 + (clampedDepth - 1) * 0.28 + mutBonusPct / 100).toFixed(2));
  const eliteVanguard = mutators.includes('elite_vanguard');
  const twinBoss = mutators.includes('twin_boss');

  const waveCount = 5;
  const waves: WaveConfig[] = [];
  const [e0, e1, e2, e3] = rot.roster;

  for (let w = 0; w < waveCount; w++) {
    const isFinal = w === waveCount - 1;
    if (isFinal) {
      waves.push({
        spawns: [
          { type: rot.bossType, count: 1, interval: 1.0, lanes: [1] },
          { type: e0, count: 4 + Math.floor(clampedDepth / 2), interval: 2.0, delay: 2.0, elite: eliteVanguard },
          { type: e2, count: twinBoss ? 5 : 2, interval: 2.6, delay: 4.5, elite: true },
        ],
        crystals: 2,
        empCells: 1,
        repairPods: 1,
        fieldItems: { overclock_beacon: 1, cooldown_reset: 1 },
        iskraHint: `Босс Глубокого Рейда (Глубина ${clampedDepth}): ${rot.bossName}!`,
      });
    } else {
      const cnt = 5 + w * 2 + clampedDepth;
      waves.push({
        spawns: [
          {
            type: w % 2 === 0 ? e0 : e1,
            count: cnt,
            interval: Math.max(0.65, 1.3 - w * 0.08 - clampedDepth * 0.03),
            elite: eliteVanguard && w >= 1,
          },
          {
            type: w % 2 === 0 ? e2 : e3,
            count: Math.max(2, Math.floor(cnt * 0.52)),
            interval: Math.max(0.95, 1.8 - w * 0.1),
            delay: 1.5,
            elite: eliteVanguard || w >= 2,
          },
        ],
        crystals: 1,
        empCells: w === 1 ? 1 : 0,
        repairPods: w === 3 ? 1 : 0,
        fieldItems: w === 2 ? { plasma_barrel: 1, data_capsule: 1 } : { overclock_beacon: 1 },
        iskraHint:
          w === 0
            ? `Глубокий Рейд · Угроза ${clampedDepth}. Активна ротация «${rot.sectorName}» (${rot.modifierName}).`
            : undefined,
      });
    }
  }

  const raidRewards = computeDeepRaidRewards(clampedDepth, rewardMult, mutators.length);

  return {
    id: `deep_raid_${rot.hourKey}_d${clampedDepth}`,
    index: 999,
    sectorId: rot.sectorId,
    numberInSector: 5,
    name: `Глубокий Рейд · Угроза ${clampedDepth}`,
    objectiveType: 'defeat_boss',
    objectiveLabel: `Победить ${rot.bossName} (Глубина ${clampedDepth})`,
    targetCount: 1,
    bossType: rot.bossType,
    bossIsOmega: twinBoss || clampedDepth >= 7,
    crystalRewardFirst: raidRewards.crystals,
    crystalRewardReplay: raidRewards.crystals,
    alloyReward: raidRewards.alloy,
    techDataReward: raidRewards.techData,
    briefing: `Секторальный рейд в аномалии «${rot.sectorName}». Множитель наград ×${rewardMult.toFixed(2)}.`,
    bossIntroLine: `Внимание! ${rot.bossName} перехватывает наш рейд на Глубине ${clampedDepth}!`,
    bossPhaseTwoLine: `${rot.bossName} в критической фазе — удерживайте все линии!`,
    waves,
    isDeepRaid: true,
    deepRaidDepth: clampedDepth,
    deepRaidMutators: mutators,
    deepRaidRewardMult: rewardMult,
    deepRaidSectorName: rot.sectorName,
  };
}

/**
 * Short 3-wave interactive tutorial mission for Deep Raid onboarding
 * (Vanguard + Mutator intro -> Elite surge -> Compact Raid Boss).
 */
export function createDeepRaidTutorialMissionConfig(nowMs = Date.now()): MissionConfig {
  const rot = getHourlyDeepRaidRotation(nowMs);
  const [e0, e1, e2] = rot.roster;
  const waves: WaveConfig[] = [
    {
      spawns: [
        { type: e0, count: 6, interval: 1.25 },
        { type: e1, count: 3, interval: 1.7, delay: 1.8 },
      ],
      crystals: 2,
      empCells: 0,
      repairPods: 0,
      fieldItems: { overclock_beacon: 1 },
    },
    {
      spawns: [
        { type: e1, count: 6, interval: 1.15 },
        { type: e2, count: 3, interval: 1.65, delay: 1.5, elite: true },
      ],
      crystals: 1,
      empCells: 1,
      repairPods: 0,
      fieldItems: { plasma_barrel: 1 },
    },
    {
      spawns: [
        { type: rot.bossType, count: 1, interval: 1.0, lanes: [1] },
        { type: e0, count: 3, interval: 2.2, delay: 2.2 },
      ],
      crystals: 2,
      empCells: 1,
      repairPods: 1,
      fieldItems: { cooldown_reset: 1 },
    },
  ];

  return {
    id: 'deep_raid_tutorial',
    index: 998,
    sectorId: rot.sectorId,
    numberInSector: 5,
    name: 'Тренировочный Рейд · Разведка',
    objectiveType: 'defeat_boss',
    objectiveLabel: `Победить ${rot.bossName} (Обучение Рейду)`,
    targetCount: 1,
    bossType: rot.bossType,
    bossIsOmega: false,
    crystalRewardFirst: 120,
    crystalRewardReplay: 100,
    alloyReward: 80,
    techDataReward: 40,
    briefing: `Короткий тренировочный прорыв (3 волны + Босс) в секторе «${rot.sectorName}» с мутатором «Форсаж Роя».`,
    bossIntroLine: `Тренировочный Рейд: ${rot.bossName} выходит на перехват!`,
    bossPhaseTwoLine: `${rot.bossName} ускоряется — прожимай Овердрайв и навыки!`,
    waves,
    isDeepRaid: true,
    deepRaidDepth: 1,
    deepRaidMutators: ['swift_swarm'],
    deepRaidRewardMult: 1.2,
    deepRaidSectorName: rot.sectorName,
  };
}

function formatCountdown(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

interface LeaderboardRow {
  name: string;
  depth: number;
  score: number;
  isPlayer?: boolean;
}

const SEASON_RIVALS: LeaderboardRow[] = [
  { name: 'Валькирия-9', depth: 10, score: 11420 },
  { name: 'Архонт_Кей', depth: 9, score: 9280 },
  { name: 'Цитадель_Ноль', depth: 8, score: 7450 },
  { name: 'Искра_Прайм', depth: 7, score: 5620 },
  { name: 'Гроза_Разлома', depth: 6, score: 4180 },
  { name: 'Страж_Веги', depth: 5, score: 2890 },
  { name: 'Квант-77', depth: 4, score: 1740 },
  { name: 'Пилот_Ориона', depth: 3, score: 960 },
  { name: 'Рекрут_04', depth: 2, score: 480 },
];

interface DeepRaidViewProps {
  progress: PlayerProgress;
  onSelectWeapon: (weaponId: WeaponId) => void;
  onEquipSkill: (skillId: SkillId, targetSlotIndex?: number) => void;
  onSelectSupportHero?: (kind: SupportHeroKind | null) => void;
  onStartDeepRaid: (
    depth: number,
    mutators: DeepRaidMutatorId[]
  ) => void;
  onStartTutorialRaid?: () => void;
  storyRaidTutorial?: boolean;
  onClaimRatingMilestone: (rating: number) => void;
  adminMode?: boolean;
  adminUnlockAll?: boolean;
  adminBattleBuild?: AdminBattleBuildConfig;
  onChangeAdminBattleBuild?: (next: AdminBattleBuildConfig) => void;
  onApplyAdminBattleBuildToProfile?: (build: AdminBattleBuildConfig) => void;
}

export const DeepRaidView: React.FC<DeepRaidViewProps> = ({
  progress,
  onSelectWeapon,
  onEquipSkill,
  onSelectSupportHero,
  onStartDeepRaid,
  onStartTutorialRaid,
  storyRaidTutorial = false,
  onClaimRatingMilestone,
  adminMode = false,
  adminUnlockAll = false,
  adminBattleBuild,
  onChangeAdminBattleBuild,
  onApplyAdminBattleBuildToProfile,
}) => {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [depth, setDepth] = useState<number>(() =>
    Math.max(1, Math.min(10, (progress.deepRaid?.bestDepth || 0) + 1))
  );
  const [selectedMutators, setSelectedMutators] = useState<DeepRaidMutatorId[]>([]);
  const [section, setSection] = useState<'deploy' | 'leaderboard' | 'milestones'>('deploy');
  const [loadoutOpen, setLoadoutOpen] = useState(false);

  const selectedWeaponDef = getWeaponById(progress.selectedWeapon);
  const equippedSkillCount = progress.equippedSkills?.length ?? 0;
  const firstSkillName =
    equippedSkillCount > 0 ? getSkillById(progress.equippedSkills[0]).name : null;
  const supportHero = resolveSelectedSupportHero(progress);
  const loadoutSummaryParts = [
    selectedWeaponDef.name,
    equippedSkillCount > 1
      ? `${equippedSkillCount} навыка`
      : firstSkillName || 'Без навыков',
    supportHero ? supportHero.heroInfo.heroName : null,
  ].filter(Boolean);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const rotation = useMemo(() => getHourlyDeepRaidRotation(nowMs), [nowMs]);
  const maxUnlockedDepth = adminUnlockAll
    ? 10
    : Math.min(10, Math.max(3, (progress.deepRaid?.bestDepth || 0) + 2));

  const mutBonusPct = selectedMutators.reduce((acc, mId) => {
    const def = DEEP_RAID_MUTATORS.find((m) => m.id === mId);
    return acc + (def ? def.rewardBonusPct : 0);
  }, 0);
  const rewardMult = Number((1 + (depth - 1) * 0.28 + mutBonusPct / 100).toFixed(2));
  const estRewards = computeDeepRaidRewards(depth, rewardMult, selectedMutators.length);

  const toggleMutator = (id: DeepRaidMutatorId) => {
    soundEngine.uiClick();
    setSelectedMutators((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const leaderboard = useMemo(() => {
    const playerRow: LeaderboardRow = {
      name: progress.commanderName || 'Командир',
      depth: progress.deepRaid?.bestDepth || 0,
      score: progress.deepRaid?.totalRating || 0,
      isPlayer: true,
    };
    return [...SEASON_RIVALS, playerRow].sort((a, b) => b.score - a.score);
  }, [progress.commanderName, progress.deepRaid]);

  const playerRank = leaderboard.findIndex((r) => r.isPlayer) + 1;
  const unclaimedMilestonesCount = DEEP_RAID_RATING_MILESTONES.filter(
    (m) =>
      (progress.deepRaid?.totalRating || 0) >= m.rating &&
      !(progress.deepRaid?.claimedRatingMilestones || []).includes(m.rating)
  ).length;

  return (
    <div className="flex-1 overflow-y-auto custom-scroll px-3.5 pb-6 pt-2.5">
      {/* Compact Hourly Rotation Banner */}
      <div
        className="mb-2.5 rounded-xl border border-slate-800/90 bg-slate-900/75 p-3"
        style={{
          backgroundImage: `linear-gradient(135deg, ${rotation.accentHex}1A 0%, rgba(15, 23, 42, 0.78) 65%)`,
          borderColor: `${rotation.accentHex}40`,
        }}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold" style={{ color: rotation.accentHex }}>
              <Flame className="h-3 w-3 shrink-0" />
              <span className="truncate">Сектор {rotation.sectorId}</span>
            </div>
            <h2 className="font-display mt-0.5 truncate text-base font-bold text-slate-100">
              {rotation.sectorName}
            </h2>
          </div>
          <div className="flex shrink-0 items-center gap-1 rounded-lg border border-slate-700/80 bg-slate-950/80 px-2 py-1 font-mono-num text-[11px] text-slate-200 whitespace-nowrap">
            <Clock className="h-3 w-3 text-cyan-300" />
            <span>{formatCountdown(rotation.secondsLeft)}</span>
          </div>
        </div>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 border-t border-slate-800/80 pt-2 text-[11px]">
          <span className="flex min-w-0 items-center gap-1 text-rose-300">
            <Skull className="h-3.5 w-3.5 shrink-0" />
            <strong className="truncate text-slate-100">{rotation.bossName}</strong>
          </span>
          <span
            className="rounded-md border px-1.5 py-0.5 text-[11px] font-medium"
            style={{
              borderColor: `${rotation.accentHex}44`,
              color: rotation.accentHex,
              backgroundColor: `${rotation.accentHex}14`,
            }}
          >
            {rotation.modifierName}
          </span>
          <span className="font-mono-num text-slate-400 whitespace-nowrap">
            <strong className="text-amber-300">{progress.deepRaid?.totalRating || 0}</strong> · #{playerRank}
          </span>
        </div>
      </div>

      {/* Sub-navigation (min-h-[44px] touch targets) */}
      <div className="mb-2.5 grid grid-cols-3 gap-1 rounded-xl border border-slate-800 bg-slate-950/80 p-1">
        <button
          type="button"
          onClick={() => {
            soundEngine.uiClick();
            setSection('deploy');
          }}
          className={`min-h-[40px] rounded-lg py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
            section === 'deploy' ? 'bg-slate-800 text-teal-300' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          Вылет
        </button>
        <button
          type="button"
          onClick={() => {
            soundEngine.uiClick();
            setSection('leaderboard');
          }}
          className={`min-h-[40px] rounded-lg py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
            section === 'leaderboard' ? 'bg-slate-800 text-amber-300' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          Лидеры
        </button>
        <button
          type="button"
          onClick={() => {
            soundEngine.uiClick();
            setSection('milestones');
          }}
          className={`flex min-h-[40px] items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
            section === 'milestones' ? 'bg-slate-800 text-fuchsia-300' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <span>Награды</span>
          {unclaimedMilestonesCount > 0 && (
            <span className="rounded bg-amber-400 px-1.5 font-mono-num text-[11px] font-bold text-slate-950">
              {unclaimedMilestonesCount}
            </span>
          )}
        </button>
      </div>

      {section === 'deploy' && (
        <div className="space-y-2.5">
          {/* Primary Launch Card ABOVE the fold: Depth + Forecast + Start CTA */}
          <div className="rounded-xl border border-teal-500/35 bg-slate-900/80 p-3">
            <div className="mb-2 flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-200">
                Глубина · Рекорд {progress.deepRaid?.bestDepth || 0}/10
              </span>
              <span className="font-mono-num shrink-0 text-[11px] text-teal-300">
                ×{rewardMult.toFixed(2)}
                {selectedMutators.length > 0 ? ` · +${mutBonusPct}%` : ''}
              </span>
            </div>

            <div className="grid grid-cols-5 gap-1.5">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((d) => {
                const locked = d > maxUnlockedDepth;
                const active = depth === d;
                return (
                  <button
                    key={d}
                    type="button"
                    disabled={locked}
                    onClick={() => {
                      soundEngine.uiClick();
                      setDepth(d);
                    }}
                    className={`min-h-[40px] rounded-lg border font-mono-num text-xs font-bold transition-all ${
                      active
                        ? 'border-teal-400 bg-teal-400/20 text-teal-200'
                        : locked
                          ? 'cursor-not-allowed border-slate-800/50 bg-slate-950/40 text-slate-600'
                          : 'border-slate-800 bg-slate-950/75 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    {d}
                  </button>
                );
              })}
            </div>

            {/* Compact Reward Forecast */}
            <div className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 rounded-lg border border-slate-800/90 bg-slate-950/65 px-2.5 py-1.5 font-mono-num text-[11px] font-semibold tabular-nums">
              <span className="flex items-center gap-1 text-cyan-300" title="Кристаллы">
                <ResourceIcon type="crystals" size={12} />+{estRewards.crystals}
              </span>
              <span className="flex items-center gap-1 text-amber-300" title="Сплав">
                <ResourceIcon type="alloy" size={12} />+{estRewards.alloy}
              </span>
              <span className="flex items-center gap-1 text-violet-300" title="Техноданные">
                <ResourceIcon type="techData" size={12} />+{estRewards.techData}
              </span>
              <span className="flex items-center gap-1 text-purple-300" title="Плазма">
                <ResourceIcon type="plasma" size={12} />+{estRewards.plasma}
              </span>
              <span className="flex items-center gap-1 text-rose-300" title="Ядра Роя">
                <ResourceIcon type="swarmCores" size={12} />+{estRewards.swarmCores}
              </span>
            </div>

            {storyRaidTutorial && (
              <div className="mt-2 rounded-lg border border-fuchsia-400/50 bg-fuchsia-950/35 px-2.5 py-1.5 text-[11px] leading-snug text-fuchsia-100">
                <span className="font-bold text-amber-300">Обучение Рейду:</span> 3 волны + Босс с мутатором «Форсаж Роя».
              </div>
            )}

            <button
              type="button"
              data-story-target="deep-raid-start-btn"
              onClick={() => {
                soundEngine.uiClick();
                if (storyRaidTutorial && onStartTutorialRaid) {
                  onStartTutorialRaid();
                } else {
                  onStartDeepRaid(depth, selectedMutators);
                }
              }}
              className={`mt-2.5 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-bold text-slate-950 transition-transform active:scale-[0.98] ${
                storyRaidTutorial
                  ? 'bg-gradient-to-r from-fuchsia-400 via-amber-300 to-teal-300 shadow-[0_0_18px_rgba(232,121,249,0.45)]'
                  : 'bg-teal-400 hover:bg-teal-300'
              }`}
            >
              <Play className="h-4 w-4 fill-slate-950" />
              <span>
                {storyRaidTutorial
                  ? 'Начать тренировочный Рейд'
                  : `Начать Рейд · Угроза ${depth}`}
              </span>
            </button>
          </div>

          {/* Collapsed Single-Line Loadout Summary + Toggle */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/65">
            <div className="flex items-center justify-between gap-2 px-3 py-2">
              <div className="flex min-w-0 items-center gap-1.5 text-[11px] text-slate-300">
                <Crosshair className="h-3.5 w-3.5 shrink-0 text-teal-400" />
                <span className="truncate font-medium text-slate-200">
                  {loadoutSummaryParts.join(' · ')}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  soundEngine.uiClick();
                  setLoadoutOpen((v) => !v);
                }}
                className="inline-flex min-h-[32px] shrink-0 items-center gap-1 rounded-lg border border-slate-700/80 bg-slate-950/80 px-2.5 py-1 text-[11px] font-semibold text-teal-300 transition-colors hover:border-teal-400/50"
              >
                <SlidersHorizontal className="h-3 w-3" />
                <span>{loadoutOpen ? 'Готово' : 'Изменить'}</span>
                {loadoutOpen ? (
                  <ChevronUp className="h-3 w-3" />
                ) : (
                  <ChevronDown className="h-3 w-3" />
                )}
              </button>
            </div>

            {loadoutOpen && (
              <div className="space-y-2.5 border-t border-slate-800/80 p-2.5">
                <WeaponSelector
                  progress={progress}
                  selectedWeapon={progress.selectedWeapon}
                  unlockedWeapons={progress.unlockedWeapons}
                  onSelectWeapon={onSelectWeapon}
                  mode="compact"
                />
                <SkillSelector
                  progress={progress}
                  onEquipSkill={onEquipSkill}
                  mode="compact"
                />
                <SupportHeroSelector
                  progress={progress}
                  onSelectSupportHero={onSelectSupportHero}
                />
              </div>
            )}
          </div>

          {/* Risk Mutators */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/65 p-3">
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 font-semibold text-slate-200">
                <AlertTriangle className="h-3.5 w-3.5 text-amber-300" />
                Мутаторы ({selectedMutators.length}/{DEEP_RAID_MUTATORS.length})
              </span>
              <span className="font-mono-num text-[11px] text-amber-300">+{mutBonusPct}%</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {DEEP_RAID_MUTATORS.map((m) => {
                const active = selectedMutators.includes(m.id);
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => toggleMutator(m.id)}
                    className={`rounded-lg border p-2 text-left transition-all ${
                      active
                        ? 'bg-slate-800/95'
                        : 'border-slate-800 bg-slate-950/65 hover:border-slate-700'
                    }`}
                    style={active ? { borderColor: m.accent } : undefined}
                  >
                    <div className="flex items-start justify-between gap-1">
                      <span className="text-[11px] font-semibold leading-tight text-slate-100">
                        {m.name}
                      </span>
                      <span className="shrink-0 font-mono-num text-[11px] font-bold" style={{ color: m.accent }}>
                        +{m.rewardBonusPct}%
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] leading-snug text-slate-400">{m.description}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {adminMode && adminBattleBuild && onChangeAdminBattleBuild && (
            <AdminPreBattleBuilder
              mode="deep_raid"
              progress={progress}
              build={adminBattleBuild}
              onChange={onChangeAdminBattleBuild}
              onApplyToProfile={onApplyAdminBattleBuildToProfile}
            />
          )}
        </div>
      )}

      {section === 'leaderboard' && (
        <div className="space-y-2">
          <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/70 px-3 py-2.5 text-xs text-slate-300">
            <span className="flex items-center gap-1.5 font-semibold text-amber-300">
              <Trophy className="h-4 w-4 shrink-0" />
              Рейтинг рейда
            </span>
            <span className="font-mono-num text-slate-400">
              Место: <strong className="text-teal-300">#{playerRank}</strong>
            </span>
          </div>

          {leaderboard.map((row, idx) => (
            <div
              key={`${row.name}_${idx}`}
              className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-xs ${
                row.isPlayer
                  ? 'border-teal-400/60 bg-teal-500/12 text-slate-100'
                  : 'border-slate-800/80 bg-slate-900/50 text-slate-300'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md font-mono-num text-[11px] font-bold ${
                    idx === 0
                      ? 'bg-amber-400/20 text-amber-300'
                      : idx === 1
                        ? 'bg-slate-400/20 text-slate-200'
                        : idx === 2
                          ? 'bg-orange-400/20 text-orange-300'
                          : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {idx === 0 ? <Crown className="h-3.5 w-3.5" /> : idx + 1}
                </span>
                <div className="min-w-0">
                  <div className="truncate font-semibold">
                    {row.name}
                    {row.isPlayer && (
                      <span className="ml-1.5 text-[11px] font-medium text-teal-300">(Вы)</span>
                    )}
                  </div>
                  <div className="font-mono-num text-[11px] text-slate-400">
                    Макс. глубина: {row.depth}/10
                  </div>
                </div>
              </div>
              <div className="font-mono-num text-right">
                <div className="font-bold text-amber-300">{row.score}</div>
                <div className="text-[11px] text-slate-500">рейтинг</div>
              </div>
            </div>
          ))}
        </div>
      )}

      {section === 'milestones' && (
        <div className="space-y-2.5">
          {DEEP_RAID_RATING_MILESTONES.map((ms) => {
            const rating = progress.deepRaid?.totalRating || 0;
            const claimed = (progress.deepRaid?.claimedRatingMilestones || []).includes(ms.rating);
            const ready = rating >= ms.rating && !claimed;
            const pct = Math.min(100, Math.round((rating / ms.rating) * 100));

            return (
              <div
                key={ms.rating}
                className={`rounded-xl border p-3 ${
                  ready
                    ? 'border-amber-400/55 bg-amber-950/20'
                    : claimed
                      ? 'border-slate-800/60 bg-slate-950/40 opacity-70'
                      : 'border-slate-800 bg-slate-900/55'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-slate-100">{ms.title}</div>
                    <div className="font-mono-num text-[11px] text-slate-400">
                      Рейтинг: {Math.min(rating, ms.rating)}/{ms.rating}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!ready}
                    onClick={() => {
                      soundEngine.upgradePick();
                      onClaimRatingMilestone(ms.rating);
                    }}
                    className={`flex min-h-[44px] items-center gap-1 rounded-lg px-3 py-2 text-xs font-semibold whitespace-nowrap ${
                      claimed
                        ? 'bg-slate-800 text-teal-300 cursor-default'
                        : ready
                          ? 'bg-amber-400 text-slate-950 hover:bg-amber-300 active:scale-95'
                          : 'bg-slate-800/70 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    {claimed ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        <span>Получено</span>
                      </>
                    ) : (
                      <span>Забрать</span>
                    )}
                  </button>
                </div>

                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-teal-400 to-amber-400"
                    style={{ width: `${pct}%` }}
                  />
                </div>

                <div className="mt-2 flex flex-wrap items-center gap-3 font-mono-num text-[11px] tabular-nums">
                  <span className="flex items-center gap-1 text-cyan-300">
                    <ResourceIcon type="crystals" size={12} />+{ms.crystals}
                  </span>
                  <span className="flex items-center gap-1 text-purple-300">
                    <ResourceIcon type="plasma" size={12} />+{ms.plasma} плазмы
                  </span>
                  <span className="flex items-center gap-1 text-rose-300">
                    <ResourceIcon type="swarmCores" size={12} />+{ms.swarmCores}{' '}
                    {pluralize(ms.swarmCores, ['Ядро Роя', 'Ядра Роя', 'Ядер Роя'])}
                  </span>
                </div>
              </div>
            );
          })}

          {progress.deepRaid?.recentRuns && progress.deepRaid.recentRuns.length > 0 && (
            <div className="mt-4 rounded-xl border border-slate-800 bg-slate-900/55 p-3">
              <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                <Database className="h-3.5 w-3.5 text-cyan-300" />
                <span>Последние рейды</span>
              </div>
              <div className="space-y-1.5">
                {progress.deepRaid.recentRuns.slice(0, 5).map((run) => (
                  <div
                    key={run.id}
                    className="flex items-center justify-between rounded-lg bg-slate-950/60 px-2.5 py-1.5 text-[11px]"
                  >
                    <div className="min-w-0">
                      <span className="font-semibold text-slate-200">
                        Угроза {run.depth} · {run.sectorName}
                      </span>
                      <span className="ml-2 text-[11px] text-slate-500">
                        {run.mutatorCount > 0 ? `+${run.mutatorCount} мут.` : 'Стандарт'}
                      </span>
                    </div>
                    <span
                      className={`font-mono-num font-bold ${
                        run.victory ? 'text-teal-300' : 'text-rose-400'
                      }`}
                    >
                      {run.victory ? `+${run.score}` : 'Поражение'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {(!progress.deepRaid?.recentRuns || progress.deepRaid.recentRuns.length === 0) && (
            <div className="flex items-center gap-2 rounded-xl border border-slate-800/80 bg-slate-900/40 p-3 text-xs text-slate-400">
              <Shield className="h-4 w-4 shrink-0 text-slate-500" />
              <span>Совершите первый вылет в Глубокий Рейд, чтобы открыть журнал экспедиций.</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
