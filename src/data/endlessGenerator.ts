import {
  EnemyType,
  FieldObjectKind,
  LaneIndex,
  MissionConfig,
  SectorId,
  WaveConfig,
  WaveSpawnEntry,
} from '../types/game';
import { getSectorById } from './campaign';

export interface EndlessMilestoneDef {
  wave: number;
  title: string;
  crystalReward: number;
}

export const ENDLESS_MILESTONES: EndlessMilestoneDef[] = [
  { wave: 5, title: 'Первый прорыв', crystalReward: 25 },
  { wave: 10, title: 'Стальной барьер', crystalReward: 45 },
  { wave: 15, title: 'Закалённый в буре', crystalReward: 70 },
  { wave: 20, title: 'Хранитель рубежа', crystalReward: 100 },
  { wave: 30, title: 'Несокрушимый', crystalReward: 150 },
  { wave: 50, title: 'Легенда Разлома', crystalReward: 250 },
];

const BOSS_ROTATION: EnemyType[] = [
  'boss_perimeter',
  'boss_engineer',
  'boss_core',
  'boss_cryo',
  'boss_architect',
  'boss_void',
  'boss_helios',
  'boss_omega',
  'boss_vulcan',
  'boss_stormbird',
  'boss_matriarch',
  'boss_corrosion_hydra',
  'boss_magnet_colossus',
  'boss_arsenal',
  'boss_chronos_x',
  'boss_megaconveyor',
  'boss_stardevourer',
  'boss_nexus_abs',
  'boss_rift_sentinel',
  'boss_quantum_hydra',
  'boss_void_empress',
  'boss_tachyon_titan',
  'boss_astral_weaver',
  'boss_eclipse_monarch',
  'boss_omega_prime',
  'boss_primal_source',
  'boss_triple_singularity',
  'boss_beyond_absolute',
  'boss_abyss_warden',
  'boss_astral_seraph',
  'boss_pulsar_leviathan',
  'boss_crimson_behemoth',
  'boss_eternal_horizon',
  'boss_astral_colossus',
  'boss_rift_overlord',
];

type RegularEnemyType =
  | 'scout'
  | 'shieldbearer'
  | 'sapper'
  | 'phase_jumper'
  | 'medic'
  | 'sniper'
  | 'carrier'
  | 'juggernaut'
  | 'stealth'
  | 'splitter'
  | 'jammer'
  | 'shield_proj'
  | 'berserker'
  | 'mortar'
  | 'leech'
  | 'mirror'
  | 'chrono'
  | 'incubator'
  | 'breaker'
  | 'commander';

interface WaveArchetype {
  name: string;
  weights: Partial<Record<RegularEnemyType, number>>;
  tempoMult: number;
}

const WAVE_ARCHETYPES: WaveArchetype[] = [
  {
    name: 'Сбалансированный натиск',
    weights: {
      scout: 3.0,
      shieldbearer: 2.1,
      sapper: 1.5,
      phase_jumper: 1.7,
      medic: 1.4,
      sniper: 1.4,
      carrier: 1.2,
      juggernaut: 1.1,
      splitter: 1.5,
      shield_proj: 1.3,
      berserker: 1.3,
      commander: 0.9,
    },
    tempoMult: 1.0,
  },
  {
    name: 'Стремительный прорыв',
    weights: {
      scout: 4.0,
      phase_jumper: 2.8,
      sapper: 2.3,
      stealth: 2.2,
      berserker: 2.0,
      chrono: 1.6,
      sniper: 1.1,
    },
    tempoMult: 0.86,
  },
  {
    name: 'Тяжёлая фаланга',
    weights: {
      shieldbearer: 3.3,
      medic: 2.3,
      juggernaut: 2.2,
      shield_proj: 2.2,
      mirror: 1.8,
      breaker: 1.7,
      commander: 1.3,
    },
    tempoMult: 1.1,
  },
  {
    name: 'Дальний обстрел',
    weights: {
      sniper: 3.1,
      mortar: 2.4,
      carrier: 2.1,
      jammer: 2.0,
      shieldbearer: 2.1,
      leech: 1.7,
    },
    tempoMult: 1.02,
  },
  {
    name: 'Диверсионный рой',
    weights: {
      sapper: 2.8,
      stealth: 2.4,
      splitter: 2.5,
      incubator: 2.0,
      phase_jumper: 2.4,
      leech: 1.8,
      scout: 2.0,
    },
    tempoMult: 0.92,
  },
];

const ENEMY_BUDGET_COST: Record<RegularEnemyType, number> = {
  scout: 1.0,
  shieldbearer: 2.1,
  sapper: 1.9,
  phase_jumper: 1.8,
  medic: 2.2,
  sniper: 2.3,
  carrier: 3.4,
  juggernaut: 3.8,
  stealth: 2.0,
  splitter: 2.2,
  jammer: 2.6,
  shield_proj: 2.5,
  berserker: 2.6,
  mortar: 2.8,
  leech: 2.5,
  mirror: 2.7,
  chrono: 2.8,
  incubator: 3.2,
  breaker: 3.4,
  commander: 3.6,
};

const ENEMY_UNLOCK_WAVE: Record<RegularEnemyType, number> = {
  scout: 1,
  shieldbearer: 1,
  sapper: 2,
  phase_jumper: 3,
  medic: 4,
  sniper: 6,
  carrier: 7,
  juggernaut: 8,
  stealth: 9,
  splitter: 10,
  jammer: 11,
  shield_proj: 12,
  berserker: 13,
  mortar: 14,
  leech: 15,
  mirror: 16,
  chrono: 17,
  incubator: 18,
  breaker: 19,
  commander: 21,
};

const BONUS_FIELD_KINDS: FieldObjectKind[] = [
  'emp_mine',
  'plasma_barrel',
  'data_capsule',
  'repair_container',
  'overclock_beacon',
  'cooldown_reset',
  'grav_anchor',
  'gold_safe',
];

export interface EndlessScaling {
  hpMult: number;
  bossHpMult: number;
  speedMult: number;
  dmgMult: number;
  eliteChance: number;
  threatPercent: number;
}

export interface GeneratedEndlessWave {
  waveNumber: number;
  sectorId: SectorId;
  cycleNumber: number;
  isBossWave: boolean;
  archetypeName: string;
  config: WaveConfig;
}

export function getEndlessSectorIdForWave(waveNumber: number): SectorId {
  const blockIdx = Math.floor(Math.max(0, waveNumber - 1) / 5);
  return ((blockIdx % 18) + 1) as SectorId;
}

export function getEndlessCycleNumber(waveNumber: number): number {
  return Math.floor(Math.max(0, waveNumber - 1) / 90) + 1;
}

export function getEndlessScaling(waveNumber: number): EndlessScaling {
  const w = Math.max(1, waveNumber);
  const linearHp = 1 + (w - 1) * 0.22;
  const compoundHp = Math.pow(1.045, Math.max(0, w - 5));
  const hpMult = linearHp * compoundHp;

  const bossHpMult = (0.78 + (w - 1) * 0.14) * Math.pow(1.032, Math.max(0, w - 10));

  const speedMult = 1 + Math.min(0.68, (w - 1) * 0.025);
  const dmgMult = 1 + (w - 1) * 0.11;
  const eliteChance = w >= 3 ? Math.min(0.75, 0.08 + (w - 3) * 0.05) : 0;
  const threatPercent = Math.round((hpMult - 1) * 100);

  return {
    hpMult,
    bossHpMult,
    speedMult,
    dmgMult,
    eliteChance,
    threatPercent,
  };
}

function pickWeightedEnemy(
  available: RegularEnemyType[],
  weights: Partial<Record<RegularEnemyType, number>>
): RegularEnemyType {
  let total = 0;
  const entries = available.map((type) => {
    const w = weights[type] ?? 1.0;
    total += w;
    return { type, w };
  });
  let roll = Math.random() * total;
  for (const item of entries) {
    roll -= item.w;
    if (roll <= 0) return item.type;
  }
  return entries[entries.length - 1].type;
}

function randomLanePattern(waveNumber: number): LaneIndex[] | undefined {
  const r = Math.random();
  if (waveNumber >= 51) {
    if (r < 0.32) return undefined;
    if (r < 0.50) return [0, 1, 2, 3];
    if (r < 0.68) return [3, 2, 1, 0];
    if (r < 0.84) return [0, 2, 1, 3];
    return [1, 3, 0, 2];
  }
  if (r < 0.35) return undefined;
  if (r < 0.55) return [0, 1, 2];
  if (r < 0.72) return [2, 1, 0];
  if (r < 0.86) return [0, 2, 1];
  return [1, 0, 2];
}

export function generateEndlessWave(waveNumber: number): GeneratedEndlessWave {
  const w = Math.max(1, waveNumber);
  const sectorId = getEndlessSectorIdForWave(w);
  const cycleNumber = getEndlessCycleNumber(w);
  const sector = getSectorById(sectorId);
  const isBossWave = w % 5 === 0;
  const scaling = getEndlessScaling(w);

  const availableTypes = (Object.keys(ENEMY_UNLOCK_WAVE) as RegularEnemyType[]).filter(
    (t) => w >= ENEMY_UNLOCK_WAVE[t]
  );

  const spawns: WaveSpawnEntry[] = [];
  let archetypeName = 'Сбалансированный натиск';
  let iskraHint: string | undefined;

  if (w === 1) {
    iskraHint = 'Бесконечный рубеж активирован. Держите оборону как можно дольше — Рой усиливается с каждой волной.';
  } else if ((w - 1) % 5 === 0) {
    iskraHint = `Сдвиг зоны: сектор «${sector.name}»${cycleNumber > 1 ? ` · Цикл ${cycleNumber}` : ''}. Аномалия: ${sector.modifierName}.`;
  }

  const bonusKind = BONUS_FIELD_KINDS[(w + Math.floor(Math.random() * BONUS_FIELD_KINDS.length)) % BONUS_FIELD_KINDS.length];
  const fieldItems: Partial<Record<FieldObjectKind, number>> =
    w >= 2 ? { [bonusKind]: 1 } : {};

  if (isBossWave) {
    const bossIndex = Math.floor(w / 5) - 1;
    const bossType = BOSS_ROTATION[bossIndex % BOSS_ROTATION.length];
    archetypeName = 'Командный босс';

    const vanguardCount = Math.min(10, 4 + Math.floor(w / 4));
    spawns.push({
      type: 'scout',
      count: vanguardCount,
      interval: Math.max(0.55, 1.15 - w * 0.02),
      delay: 0.6,
      elite: w >= 15,
    });

    spawns.push({
      type: bossType,
      count: 1,
      interval: 1,
      delay: 3.2,
      lanes: [1],
    });

    const supportPool = availableTypes.filter((t) => t !== 'scout');
    if (supportPool.length > 0) {
      const supportType = supportPool[Math.floor(Math.random() * supportPool.length)];
      spawns.push({
        type: supportType,
        count: Math.min(6, 2 + Math.floor(w / 6)),
        interval: Math.max(2.2, 4.2 - w * 0.05),
        delay: 6.5,
        elite: Math.random() < scaling.eliteChance * 0.7,
      });
    }

    iskraHint = `Волна ${w}: зафиксирован флагман Роя! Сконцентрируйте огонь и используйте навыки «Бастиона».`;

    return {
      waveNumber: w,
      sectorId,
      cycleNumber,
      isBossWave: true,
      archetypeName,
      config: {
        spawns,
        crystals: 2,
        empCells: 1,
        repairPods: 1,
        fieldItems: { overclock_beacon: 1, data_capsule: 1 },
        iskraHint,
      },
    };
  }

  const eligibleArchetypes =
    w <= 2
      ? [WAVE_ARCHETYPES[0], WAVE_ARCHETYPES[1]]
      : w <= 5
        ? WAVE_ARCHETYPES.slice(0, 3)
        : WAVE_ARCHETYPES;

  const archetype = eligibleArchetypes[Math.floor(Math.random() * eligibleArchetypes.length)];
  archetypeName = archetype.name;

  let remainingBudget = 9 + w * 3.1 + Math.min(28, Math.floor(w / 4) * 3.5);
  const groupCount = Math.min(5, 2 + Math.floor(w / 3));
  const baseInterval = Math.max(0.46, (1.32 - w * 0.024) * archetype.tempoMult);

  for (let g = 0; g < groupCount && remainingBudget > 1.5; g++) {
    const enemyType = pickWeightedEnemy(availableTypes, archetype.weights);
    const unitCost = ENEMY_BUDGET_COST[enemyType];
    const targetGroupBudget = remainingBudget / (groupCount - g);
    const rawCount = Math.max(1, Math.round(targetGroupBudget / unitCost));
    const maxPerGroup =
      enemyType === 'juggernaut' ||
      enemyType === 'carrier' ||
      enemyType === 'commander' ||
      enemyType === 'breaker' ||
      enemyType === 'incubator'
        ? Math.min(5, 1 + Math.floor(w / 5))
        : Math.min(14, 4 + Math.floor(w / 2));
    const count = Math.max(1, Math.min(maxPerGroup, rawCount));

    remainingBudget -= count * unitCost;

    const groupInterval =
      enemyType === 'juggernaut' || enemyType === 'carrier' || enemyType === 'commander'
        ? Math.max(1.5, baseInterval * 2.1)
        : enemyType === 'shieldbearer' ||
            enemyType === 'medic' ||
            enemyType === 'sniper' ||
            enemyType === 'mortar'
          ? Math.max(0.85, baseInterval * 1.35)
          : baseInterval;

    spawns.push({
      type: enemyType,
      count,
      interval: Number(groupInterval.toFixed(2)),
      delay: Number((0.6 + g * (1.8 + Math.random() * 1.4)).toFixed(2)),
      lanes: randomLanePattern(w),
      elite: g === groupCount - 1 && w >= 4 && Math.random() < 0.35 + scaling.eliteChance * 0.3,
    });
  }

  const crystals = w % 2 === 1 ? 2 : 1;
  const empCells = w >= 2 && (w % 2 === 0 || Math.random() < 0.45) ? 1 : 0;
  const repairPods = w >= 3 && (w % 3 === 0 || Math.random() < 0.32) ? 1 : 0;

  return {
    waveNumber: w,
    sectorId,
    cycleNumber,
    isBossWave: false,
    archetypeName,
    config: {
      spawns,
      crystals,
      empCells,
      repairPods,
      fieldItems,
      iskraHint,
    },
  };
}

export function createEndlessMissionConfig(startWave?: number): MissionConfig {
  const safeStartWave =
    typeof startWave === 'number' && Number.isFinite(startWave) && startWave > 1
      ? Math.floor(startWave)
      : undefined;
  return {
    id: safeStartWave ? `endless_frontier_w${safeStartWave}` : 'endless_frontier',
    index: 0,
    sectorId: safeStartWave ? getEndlessSectorIdForWave(safeStartWave) : 1,
    numberInSector: 1,
    name: 'Бесконечный рубеж',
    objectiveType: 'endless_survival',
    objectiveLabel: `Волна ${safeStartWave ?? 1}`,
    targetCount: 0,
    crystalRewardFirst: 0,
    crystalRewardReplay: 0,
    briefing:
      'Процедурные волны врагов с нарастающей силой, сменой 18 секторов каждые 5 волн и боссами. Прогресс и рекорды сохраняются отдельно от кампании.',
    waves: [],
    isEndless: true,
    laneCount: safeStartWave && safeStartWave >= 51 ? 4 : undefined,
    adminStartWave: safeStartWave,
  };
}
