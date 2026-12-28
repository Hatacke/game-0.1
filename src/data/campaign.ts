import { ACT2_MISSIONS, ACT2_SECTORS } from './act2Campaign100';
import { ACT2_ENEMY_ARCHIVE, ACT2_EPILOGUE_STORY } from './act2EnemiesBosses';
import {
  ACT3_ENEMY_ARCHIVE,
  ACT3_EPILOGUE_STORY,
  ACT3_MISSIONS,
  ACT3_SECTORS,
} from './act3Campaign50';
import {
  ACT4_ENEMY_ARCHIVE,
  ACT4_EPILOGUE_STORY,
  ACT4_MISSIONS,
  ACT4_SECTORS,
  ACT4_WEAPONS,
} from './act4Campaign50';
import {
  ACT7TO10_ENEMY_ARCHIVE,
  ACT7TO10_MISSIONS,
  ACT7TO10_SECTORS,
  ACT7TO10_WEAPONS,
} from './act7to10Campaign200';
import { EXPANSION_ENEMY_ARCHIVE, EXPANSION_FIELD_OBJECT_ARCHIVE } from './enemiesExpansion';
import { DIAMOND_WEAPONS } from './diamondContent';
import { applyDiamondWeaponUpgrades, isDiamondWeaponId, getDiamondWeaponLevel } from './diamondWeaponUpgrades';
import { EXOTIC_WEAPONS } from './exoticWeaponsAndSkins';
import { QUANTUM_SKILLS } from './quantumSkills';
import {
  EXPANSION_EPILOGUE_STORY,
  EXPANSION_MISSIONS,
  EXPANSION_SECTORS,
} from './sectorsExpansion';
import { SKILLS_EXPANSION } from './skillsExpansion';
import { EXPANSION_WEAPONS } from './weaponsExpansion';
import {
  computeSkillPowerRating,
  getPreviousBranchSkill,
  getSkillCombatProfile,
  getSkillCooldownFromProfile,
  getSkillDurationForLevel,
  getSkillEffectLevelMult,
  getSkillInspectorNumbers,
  getSkillMinCooldownFloor,
  getSkillTierBadgeMeta,
  isDefensiveInvulnSkill,
  isHardControlSkill,
  SKILL_COMBAT_PROFILES,
} from './skillBalance';
import {
  BLITZ_BREAKTHROUGH_CONFIG,
  getBlitzEnemyCountForSector,
  getCampaignMissionLaneCount,
  getMissionsPerSector,
  getSectorDebuffDescription,
  PRE_BOSS_WAVE_CONFIG,
  REGULAR_WAVE_PACING,
} from './campaignActs';
import { getMiniBossForSector } from './miniBosses';
import {
  ContractMetric,
  EnemyArchiveEntry,
  EnemyType,
  FieldObjectArchiveEntry,
  FieldObjectKind,
  MetaUpgradeDef,
  MissionConfig,
  PlayerProgress,
  RogueliteUpgrade,
  SectorConfig,
  SkillDef,
  SkillId,
  WaveConfig,
  WaveSpawnEntry,
  WeaponDef,
  WeaponId,
} from '../types/game';

const RAW_SECTORS: SectorConfig[] = [
  {
    id: 1,
    roman: 'I',
    name: 'Пепельный Периметр',
    subtitle: 'Внешнее кольцо энергосети',
    modifierType: 'none',
    modifierName: 'Стабильный контур',
    modifierDescription: 'Стабильный сектор без аномальных помех.',
    lore: 'Некогда индустриальный пояс, питавший внешние города. После Обвала Сети пепельные эстакады застыли в тишине, а патрульные узлы Роя превратили периметр в первый рубеж обороны машин.',
    palette: {
      bgTop: '#0B1220',
      bgBottom: '#131D2E',
      laneFill: 'rgba(15, 23, 42, 0.52)',
      laneActiveFill: 'rgba(45, 212, 191, 0.11)',
      laneBorder: 'rgba(148, 163, 184, 0.14)',
      gridLine: 'rgba(45, 212, 191, 0.08)',
      allyPrimary: '#2DD4BF',
      allySecondary: '#99F6E4',
      enemyPrimary: '#FB7185',
      enemyAccent: '#F43F5E',
      accentHex: '#2DD4BF',
      surfaceTint: 'rgba(45, 212, 191, 0.08)',
    },
  },
  {
    id: 2,
    roman: 'II',
    name: 'Кристальный Разлом',
    subtitle: 'Высоковольтный каньон',
    modifierType: 'ion_storm',
    modifierName: 'Ионная буря',
    modifierDescription:
      'Каждые 15 сек. на 5 сек. ионный импульс ускоряет всех врагов на 25%.',
    lore: 'Тектонический разлом, где расплавленный кремний застыл в виде исполинских кристаллов. Блуждающие разряды ускоряют сервоприводы Роя и превращают прорыв в проверку реакции.',
    palette: {
      bgTop: '#160D29',
      bgBottom: '#22133D',
      laneFill: 'rgba(26, 15, 48, 0.56)',
      laneActiveFill: 'rgba(34, 211, 238, 0.12)',
      laneBorder: 'rgba(232, 121, 249, 0.18)',
      gridLine: 'rgba(34, 211, 238, 0.09)',
      allyPrimary: '#22D3EE',
      allySecondary: '#A5F3FC',
      enemyPrimary: '#E879F9',
      enemyAccent: '#D946EF',
      accentHex: '#22D3EE',
      surfaceTint: 'rgba(34, 211, 238, 0.08)',
    },
  },
  {
    id: 3,
    roman: 'III',
    name: 'Цитадель Ядра',
    subtitle: 'Центральный Реактор',
    modifierType: 'overheat',
    modifierName: 'Перегрев',
    modifierDescription:
      'Одна из линий периодически раскаляется: враги на ней наносят +45% урона по Бастиону.',
    lore: 'Сердце старого мира — многоуровневая обсидиановая цитадель вокруг Центрального Реактора. Тепловые сбросы раскаляют тактические мосты и усиливают удары Роя.',
    palette: {
      bgTop: '#190A0E',
      bgBottom: '#291016',
      laneFill: 'rgba(34, 12, 18, 0.58)',
      laneActiveFill: 'rgba(251, 191, 36, 0.12)',
      laneBorder: 'rgba(251, 191, 36, 0.18)',
      gridLine: 'rgba(248, 113, 113, 0.09)',
      allyPrimary: '#FBBF24',
      allySecondary: '#FDE68A',
      enemyPrimary: '#EF4444',
      enemyAccent: '#DC2626',
      accentHex: '#FBBF24',
      surfaceTint: 'rgba(251, 191, 36, 0.08)',
    },
  },
  {
    id: 4,
    roman: 'IV',
    name: 'Ледяной Архив',
    subtitle: 'Криогенные серверные залы',
    modifierType: 'cryo_storm',
    modifierName: 'Криошторм',
    modifierDescription:
      'Одна из линий периодически покрывается льдом: темп стрельбы Героя на ней снижен на 20%.',
    lore: 'За Реактором скрываются замороженные хранилища данных прежней цивилизации. Системы охлаждения вышли из-под контроля, превратив коридоры в хрупкий ледяной лабиринт под охраной дронов-ремонтников и прыгунов.',
    palette: {
      bgTop: '#071322',
      bgBottom: '#0F253D',
      laneFill: 'rgba(10, 26, 46, 0.58)',
      laneActiveFill: 'rgba(56, 189, 248, 0.13)',
      laneBorder: 'rgba(125, 211, 252, 0.2)',
      gridLine: 'rgba(56, 189, 248, 0.09)',
      allyPrimary: '#38BDF8',
      allySecondary: '#BAE6FD',
      enemyPrimary: '#818CF8',
      enemyAccent: '#6366F1',
      accentHex: '#38BDF8',
      surfaceTint: 'rgba(56, 189, 248, 0.09)',
    },
  },
  {
    id: 5,
    roman: 'V',
    name: 'Орбитальный Шпиль',
    subtitle: 'Главный ретранслятор энергосети',
    modifierType: 'gravity_shift',
    modifierName: 'Гравитационный сдвиг',
    modifierDescription:
      'Каждые 14 сек. гравитационная волна смещает врагов на соседние линии.',
    lore: 'Вершина энергосети, уходящая в стратосферу. Именно отсюда Архитектор Роя транслировал сигнал подчинения, а за куполом Шпиля открылся проход в саму аномалию Разлома.',
    palette: {
      bgTop: '#061614',
      bgBottom: '#0E2924',
      laneFill: 'rgba(9, 32, 28, 0.58)',
      laneActiveFill: 'rgba(52, 211, 153, 0.13)',
      laneBorder: 'rgba(52, 211, 153, 0.2)',
      gridLine: 'rgba(52, 211, 153, 0.09)',
      allyPrimary: '#34D399',
      allySecondary: '#A7F3D0',
      enemyPrimary: '#F97316',
      enemyAccent: '#EA580C',
      accentHex: '#34D399',
      surfaceTint: 'rgba(52, 211, 153, 0.09)',
    },
  },
  {
    id: 6,
    roman: 'VI',
    name: 'Горизонт Пустоты',
    subtitle: 'Эпицентр первичного Разлома',
    modifierType: 'time_anomaly',
    modifierName: 'Аномалия времени',
    modifierDescription:
      'Каждые 18 сек. на 6 сек. искажение времени ускоряет всех врагов на 20%.',
    lore: 'За пределами орбитального ретранслятора пульсирует древний узел управления, породивший Рой. Здесь законы времени искажены, а на страже стоят носители роя, снайперы и сам Владыка Разлома.',
    palette: {
      bgTop: '#120A1E',
      bgBottom: '#1F1033',
      laneFill: 'rgba(20, 11, 36, 0.6)',
      laneActiveFill: 'rgba(245, 158, 11, 0.13)',
      laneBorder: 'rgba(192, 132, 252, 0.22)',
      gridLine: 'rgba(245, 158, 11, 0.09)',
      allyPrimary: '#F59E0B',
      allySecondary: '#FDE68A',
      enemyPrimary: '#C084FC',
      enemyAccent: '#F43F5E',
      accentHex: '#C084FC',
      surfaceTint: 'rgba(192, 132, 252, 0.09)',
    },
  },
  {
    id: 7,
    roman: 'VII',
    name: 'Пепельная Звезда',
    subtitle: 'Термоядерный рубеж короны',
    modifierType: 'solar_flare',
    modifierName: 'Солнечная вспышка',
    modifierDescription:
      'Каждые 16 сек. на 5 сек. вспышка глушит авто-турели и вдвое замедляет набор Овердрайва.',
    lore: 'За Горизонтом Пустоты открылся термоядерный коллектор, питающий скрытую сеть Роя. Потоки раскалённой плазмы обжигают всё живое, но путь к истинному Нексусу лежит прямо через звёздную корону.',
    palette: {
      bgTop: '#1A0D06',
      bgBottom: '#2E160A',
      laneFill: 'rgba(38, 17, 7, 0.6)',
      laneActiveFill: 'rgba(251, 146, 60, 0.14)',
      laneBorder: 'rgba(245, 158, 11, 0.22)',
      gridLine: 'rgba(251, 146, 60, 0.09)',
      allyPrimary: '#FB923C',
      allySecondary: '#FED7AA',
      enemyPrimary: '#F43F5E',
      enemyAccent: '#E11D48',
      accentHex: '#F59E0B',
      surfaceTint: 'rgba(245, 158, 11, 0.09)',
    },
  },
  {
    id: 8,
    roman: 'VIII',
    name: 'Нексус Бесконечности',
    subtitle: 'Истинное ядро Машинного Роя',
    modifierType: 'quantum_resonance',
    modifierName: 'Квантовый резонанс',
    modifierDescription:
      'Каждые 15 сек. на 6 сек. квантовая пульсация ускоряет врагов на 15%.',
    lore: 'Абсолютный центр управления всех ветвей Роя — кристаллический гиперузел за гранью энергосети. Здесь собраны отборные эшелоны машин и сам Омега-Конструкт.',
    palette: {
      bgTop: '#070818',
      bgBottom: '#131030',
      laneFill: 'rgba(13, 14, 38, 0.62)',
      laneActiveFill: 'rgba(45, 212, 191, 0.13)',
      laneBorder: 'rgba(244, 114, 182, 0.24)',
      gridLine: 'rgba(45, 212, 191, 0.09)',
      allyPrimary: '#2DD4BF',
      allySecondary: '#99F6E4',
      enemyPrimary: '#F472B6',
      enemyAccent: '#EC4899',
      accentHex: '#F472B6',
      surfaceTint: 'rgba(244, 114, 182, 0.09)',
    },
  },
  ...EXPANSION_SECTORS,
  ...ACT2_SECTORS,
  ...ACT3_SECTORS,
  ...ACT4_SECTORS,
  ...ACT7TO10_SECTORS,
];

export const SECTORS: SectorConfig[] = RAW_SECTORS.map((sector) => {
  const debuffDesc = getSectorDebuffDescription(sector.modifierType, sector.modifierDescription);
  return {
    ...sector,
    lore: sector.lore === sector.modifierDescription ? debuffDesc : sector.lore,
    modifierDescription: debuffDesc,
  };
});

const RAW_MISSIONS: MissionConfig[] = [
  // ==================== SECTOR 1 (4 MISSIONS) ====================
  {
    id: '1-1',
    index: 0,
    sectorId: 1,
    numberInSector: 1,
    name: 'Первый контакт',
    objectiveType: 'survive_waves',
    objectiveLabel: 'Выдержать 5 затяжных волн',
    targetCount: 5,
    crystalRewardFirst: 50,
    crystalRewardReplay: 18,
    briefing:
      'Командир, ядро «Бастиона» вышло на внешний периметр. Впереди пять плотных волн Роя. Берегите навыки — их перезарядка требует времени — и копите Овердрайв для критических моментов.',
    waves: [
      {
        spawns: [
          { type: 'scout', count: 16, interval: 1.45, delay: 0.6 },
          { type: 'scout', count: 8, interval: 1.15, delay: 14.0 },
        ],
        crystals: 1,
        empCells: 1,
      },
      {
        spawns: [
          { type: 'scout', count: 16, interval: 1.35, delay: 0.6 },
          { type: 'shieldbearer', count: 4, interval: 4.8, delay: 4.0 },
          { type: 'scout', count: 10, interval: 1.1, delay: 16.0 },
        ],
        crystals: 1,
        empCells: 1,
        iskraHint: 'Щитоносцы режут обычный урон вдвое — берегите «Орбитальный луч» под них.',
      },
      {
        spawns: [
          { type: 'scout', count: 18, interval: 1.2, delay: 0.5 },
          { type: 'sapper', count: 5, interval: 4.0, delay: 4.0 },
          { type: 'shieldbearer', count: 4, interval: 4.8, delay: 8.5 },
        ],
        crystals: 2,
        repairPods: 1,
        iskraHint:
          'Обнаружены Сапёры! Они медленные, но их взрыв по области сокрушит «Бастион» — бейте их в первую очередь.',
      },
      {
        spawns: [
          { type: 'shieldbearer', count: 6, interval: 3.6, delay: 0.6 },
          { type: 'scout', count: 22, interval: 1.05, delay: 1.5 },
          { type: 'sapper', count: 6, interval: 3.5, delay: 6.0 },
        ],
        crystals: 2,
        empCells: 1,
      },
      {
        spawns: [
          { type: 'shieldbearer', count: 7, interval: 3.3, delay: 0.6 },
          { type: 'scout', count: 26, interval: 0.95, delay: 1.2 },
          { type: 'sapper', count: 7, interval: 3.2, delay: 5.0 },
        ],
        crystals: 2,
        empCells: 1,
        repairPods: 1,
      },
    ],
  },
  {
    id: '1-2',
    index: 1,
    sectorId: 1,
    numberInSector: 2,
    name: 'Сбор энергии',
    objectiveType: 'collect_crystals',
    objectiveLabel: 'Разбить 6 энергокристаллов и выжить',
    targetCount: 6,
    crystalRewardFirst: 60,
    crystalRewardReplay: 20,
    briefing:
      'Для прорыва через заслоны сектора «Бастиону» требуется заряд. Разбейте 6 энергокристаллов среди четырёх длинных волн Роя — кристаллы сокращают долгое восстановление навыков.',
    waves: [
      {
        spawns: [
          { type: 'scout', count: 16, interval: 1.35, delay: 0.5 },
          { type: 'shieldbearer', count: 4, interval: 4.4, delay: 3.5 },
          { type: 'sapper', count: 3, interval: 4.8, delay: 12.0 },
        ],
        crystals: 2,
        empCells: 1,
        iskraHint: 'Кристаллы ускоряют перезарядку навыков, дают золото и заряд Овердрайва.',
      },
      {
        spawns: [
          { type: 'scout', count: 18, interval: 1.2, delay: 0.6 },
          { type: 'sapper', count: 5, interval: 3.8, delay: 3.5 },
          { type: 'shieldbearer', count: 5, interval: 4.0, delay: 6.0 },
        ],
        crystals: 2,
        repairPods: 1,
      },
      {
        spawns: [
          { type: 'shieldbearer', count: 6, interval: 3.4, delay: 0.6 },
          { type: 'scout', count: 22, interval: 1.0, delay: 1.8 },
          { type: 'sapper', count: 6, interval: 3.3, delay: 5.0 },
        ],
        crystals: 2,
        empCells: 1,
      },
      {
        spawns: [
          { type: 'shieldbearer', count: 7, interval: 3.1, delay: 0.6 },
          { type: 'scout', count: 24, interval: 0.92, delay: 1.5 },
          { type: 'sapper', count: 7, interval: 3.0, delay: 4.5 },
        ],
        crystals: 2,
        empCells: 1,
        repairPods: 1,
      },
    ],
  },
  {
    id: '1-3',
    index: 2,
    sectorId: 1,
    numberInSector: 3,
    name: 'Пепельный заслон',
    objectiveType: 'survive_waves',
    objectiveLabel: 'Выдержать 6 волн штурма',
    targetCount: 6,
    crystalRewardFirst: 70,
    crystalRewardReplay: 24,
    briefing:
      'Передовой укрепрайон перед воротами Стража. На дальних дистанциях замечены Снайперы-излучатели — они останавливаются высоко на линии и наводят красный луч на «Бастион».',
    waves: [
      {
        spawns: [
          { type: 'scout', count: 18, interval: 1.25, delay: 0.5 },
          { type: 'sniper', count: 2, interval: 7.0, delay: 6.0 },
        ],
        crystals: 2,
        empCells: 1,
        iskraHint: 'Снайперы наводят луч издалека — быстро переводите фокус на их линию!',
      },
      {
        spawns: [
          { type: 'shieldbearer', count: 5, interval: 3.8, delay: 0.6 },
          { type: 'scout', count: 18, interval: 1.15, delay: 2.0 },
          { type: 'sniper', count: 3, interval: 6.2, delay: 5.0 },
        ],
        crystals: 2,
        repairPods: 1,
      },
      {
        spawns: [
          { type: 'sapper', count: 6, interval: 3.4, delay: 1.0 },
          { type: 'scout', count: 20, interval: 1.05, delay: 0.5 },
          { type: 'shieldbearer', count: 5, interval: 3.8, delay: 5.5 },
        ],
        crystals: 2,
        empCells: 1,
      },
      {
        spawns: [
          { type: 'sniper', count: 4, interval: 5.5, delay: 2.0 },
          { type: 'shieldbearer', count: 6, interval: 3.4, delay: 0.8 },
          { type: 'sapper', count: 5, interval: 3.6, delay: 6.0 },
        ],
        crystals: 2,
        empCells: 1,
      },
      {
        spawns: [
          { type: 'scout', count: 24, interval: 0.9, delay: 0.5 },
          { type: 'sniper', count: 4, interval: 5.2, delay: 4.0 },
          { type: 'shieldbearer', count: 6, interval: 3.2, delay: 3.0 },
          { type: 'sapper', count: 6, interval: 3.2, delay: 7.0 },
        ],
        crystals: 2,
        repairPods: 1,
      },
      {
        spawns: [
          { type: 'shieldbearer', count: 7, interval: 3.0, delay: 0.6 },
          { type: 'sniper', count: 5, interval: 4.8, delay: 3.0 },
          { type: 'sapper', count: 7, interval: 2.9, delay: 4.5 },
          { type: 'scout', count: 24, interval: 0.88, delay: 1.5 },
        ],
        crystals: 3,
        empCells: 2,
      },
    ],
  },
  {
    id: '1-4',
    index: 3,
    sectorId: 1,
    numberInSector: 4,
    name: 'Страж Периметра',
    objectiveType: 'defeat_boss',
    objectiveLabel: 'Победить Стража Периметра',
    targetCount: 1,
    bossType: 'boss_perimeter',
    crystalRewardFirst: 95,
    crystalRewardReplay: 30,
    briefing:
      'Путь к Кристальному Разлому перекрывает тяжёлый осадный автомат — Страж Периметра. Пройдите три волны его авангарда, накопите Овердрайв и сломите броню Стража.',
    bossIntroLine: 'Внимание! Страж Периметра выходит на рубеж. Следите за красной разметкой удара!',
    waves: [
      {
        spawns: [
          { type: 'scout', count: 18, interval: 1.2, delay: 0.5 },
          { type: 'shieldbearer', count: 5, interval: 3.8, delay: 2.8 },
          { type: 'sniper', count: 2, interval: 7.0, delay: 8.0 },
        ],
        crystals: 2,
        empCells: 1,
      },
      {
        spawns: [
          { type: 'scout', count: 20, interval: 1.1, delay: 0.5 },
          { type: 'sapper', count: 6, interval: 3.4, delay: 2.5 },
          { type: 'shieldbearer', count: 5, interval: 3.6, delay: 4.5 },
        ],
        crystals: 2,
        repairPods: 1,
      },
      {
        spawns: [
          { type: 'shieldbearer', count: 6, interval: 3.2, delay: 0.6 },
          { type: 'sniper', count: 4, interval: 5.5, delay: 3.0 },
          { type: 'sapper', count: 6, interval: 3.2, delay: 5.0 },
          { type: 'scout', count: 18, interval: 1.0, delay: 2.0 },
        ],
        crystals: 2,
        empCells: 1,
      },
      {
        spawns: [
          { type: 'boss_perimeter', count: 1, interval: 1, lanes: [1] },
          { type: 'scout', count: 18, interval: 3.0, delay: 4.5 },
          { type: 'sapper', count: 6, interval: 6.5, delay: 8.5 },
          { type: 'shieldbearer', count: 4, interval: 9.0, delay: 11.0 },
          { type: 'sniper', count: 3, interval: 12.0, delay: 14.0 },
        ],
        crystals: 3,
        empCells: 2,
        repairPods: 1,
      },
    ],
  },

  // ==================== SECTOR 2 (4 MISSIONS) ====================
  {
    id: '2-1',
    index: 4,
    sectorId: 2,
    numberInSector: 1,
    name: 'Сквозь шторм',
    objectiveType: 'survive_waves',
    objectiveLabel: 'Выдержать 6 волн быстрых врагов',
    targetCount: 6,
    crystalRewardFirst: 90,
    crystalRewardReplay: 28,
    briefing:
      'Мы вошли в Кристальный Разлом. Ионная буря ускоряет врагов, но вдвое ускоряет восстановление долгих навыков. В секторе действуют Фазовые прыгуны, телепортирующиеся между линиями.',
    waves: [
      {
        spawns: [
          { type: 'scout', count: 20, interval: 1.05, delay: 0.5 },
          { type: 'phase_jumper', count: 5, interval: 4.0, delay: 4.0 },
        ],
        crystals: 2,
        empCells: 1,
        iskraHint: 'Фазовые прыгуны меняют линию прямо на ходу — отслеживайте фиолетовые вспышки!',
      },
      {
        spawns: [
          { type: 'scout', count: 20, interval: 1.0, delay: 0.5 },
          { type: 'phase_jumper', count: 6, interval: 3.6, delay: 3.0 },
          { type: 'sapper', count: 5, interval: 3.6, delay: 5.5 },
        ],
        crystals: 2,
        empCells: 1,
      },
      {
        spawns: [
          { type: 'scout', count: 22, interval: 0.95, delay: 0.5 },
          { type: 'shieldbearer', count: 6, interval: 3.4, delay: 2.2 },
          { type: 'phase_jumper', count: 6, interval: 3.4, delay: 6.0 },
        ],
        crystals: 2,
        repairPods: 1,
      },
      {
        spawns: [
          { type: 'scout', count: 24, interval: 0.88, delay: 0.5 },
          { type: 'sapper', count: 6, interval: 3.1, delay: 2.8 },
          { type: 'phase_jumper', count: 7, interval: 3.1, delay: 4.5 },
          { type: 'sniper', count: 3, interval: 6.5, delay: 7.0 },
        ],
        crystals: 2,
        empCells: 1,
      },
      {
        spawns: [
          { type: 'shieldbearer', count: 7, interval: 3.0, delay: 0.6 },
          { type: 'phase_jumper', count: 8, interval: 2.8, delay: 2.2 },
          { type: 'sapper', count: 7, interval: 2.9, delay: 4.0 },
          { type: 'scout', count: 24, interval: 0.85, delay: 1.0 },
        ],
        crystals: 3,
        empCells: 1,
        repairPods: 1,
      },
      {
        spawns: [
          { type: 'scout', count: 28, interval: 0.78, delay: 0.4 },
          { type: 'phase_jumper', count: 9, interval: 2.6, delay: 2.0 },
          { type: 'sapper', count: 8, interval: 2.6, delay: 4.0 },
          { type: 'shieldbearer', count: 7, interval: 2.9, delay: 5.0 },
        ],
        crystals: 3,
        empCells: 2,
      },
    ],
  },
  {
    id: '2-2',
    index: 5,
    sectorId: 2,
    numberInSector: 2,
    name: 'Прорыв Щитов',
    objectiveType: 'destroy_shieldbearers',
    objectiveLabel: 'Уничтожить 19 Щитоносцев',
    targetCount: 19,
    crystalRewardFirst: 105,
    crystalRewardReplay: 32,
    briefing:
      'Рой выстроил многослойную фалангу из 19 Щитоносцев при поддержке Дронов-ремонтников. Сбивайте Ремонтников первыми, а щиты жгите «Орбитальным лучом» и «Стазис-штормом».',
    waves: [
      {
        spawns: [
          { type: 'shieldbearer', count: 4, interval: 3.6, delay: 0.6 },
          { type: 'scout', count: 16, interval: 1.25, delay: 1.5 },
          { type: 'medic', count: 2, interval: 6.5, delay: 5.0 },
        ],
        crystals: 2,
        empCells: 1,
        iskraHint: 'Дроны-ремонтники лечат всех врагов вокруг — уничтожайте их без промедления!',
      },
      {
        spawns: [
          { type: 'shieldbearer', count: 4, interval: 3.3, delay: 0.6 },
          { type: 'medic', count: 3, interval: 5.6, delay: 3.8 },
          { type: 'sapper', count: 5, interval: 3.6, delay: 4.0 },
          { type: 'phase_jumper', count: 5, interval: 3.8, delay: 6.0 },
        ],
        crystals: 2,
        repairPods: 1,
      },
      {
        spawns: [
          { type: 'shieldbearer', count: 4, interval: 3.1, delay: 0.6 },
          { type: 'medic', count: 3, interval: 5.2, delay: 3.5 },
          { type: 'sniper', count: 3, interval: 6.0, delay: 5.0 },
          { type: 'scout', count: 18, interval: 1.0, delay: 1.2 },
        ],
        crystals: 3,
        empCells: 2,
      },
      {
        spawns: [
          { type: 'shieldbearer', count: 5, interval: 2.9, delay: 0.6 },
          { type: 'medic', count: 4, interval: 4.8, delay: 3.0 },
          { type: 'sapper', count: 6, interval: 3.0, delay: 4.0 },
          { type: 'phase_jumper', count: 6, interval: 3.0, delay: 5.5 },
        ],
        crystals: 3,
        empCells: 2,
        repairPods: 1,
      },
    ],
  },
  {
    id: '2-3',
    index: 6,
    sectorId: 2,
    numberInSector: 3,
    name: 'Роевые врата',
    objectiveType: 'survive_waves',
    objectiveLabel: 'Выдержать 6 волн с Носителями',
    targetCount: 6,
    crystalRewardFirst: 115,
    crystalRewardReplay: 36,
    briefing:
      'В глубине каньона обнаружены Роевые носители — тяжёлые дроны-матки, непрерывно выпускающие Разведчиков прямо в бою. Уничтожайте носителей до того, как они наводнят все три линии.',
    waves: [
      {
        spawns: [
          { type: 'carrier', count: 2, interval: 8.5, delay: 2.0 },
          { type: 'scout', count: 16, interval: 1.2, delay: 0.5 },
          { type: 'shieldbearer', count: 4, interval: 4.0, delay: 4.0 },
        ],
        crystals: 2,
        empCells: 1,
        iskraHint: 'Роевые носители выпускают новых дронов каждые несколько секунд — фокусируйте огонь на них!',
      },
      {
        spawns: [
          { type: 'carrier', count: 2, interval: 8.0, delay: 2.0 },
          { type: 'phase_jumper', count: 6, interval: 3.2, delay: 1.5 },
          { type: 'medic', count: 2, interval: 6.0, delay: 5.5 },
        ],
        crystals: 2,
        repairPods: 1,
      },
      {
        spawns: [
          { type: 'carrier', count: 3, interval: 7.5, delay: 1.5 },
          { type: 'sapper', count: 6, interval: 3.3, delay: 3.0 },
          { type: 'sniper', count: 3, interval: 6.2, delay: 5.0 },
        ],
        crystals: 2,
        empCells: 2,
      },
      {
        spawns: [
          { type: 'carrier', count: 3, interval: 7.0, delay: 1.5 },
          { type: 'shieldbearer', count: 6, interval: 3.2, delay: 0.8 },
          { type: 'medic', count: 3, interval: 5.2, delay: 4.5 },
          { type: 'scout', count: 18, interval: 1.0, delay: 2.0 },
        ],
        crystals: 3,
        empCells: 1,
      },
      {
        spawns: [
          { type: 'carrier', count: 4, interval: 6.5, delay: 1.2 },
          { type: 'phase_jumper', count: 8, interval: 2.8, delay: 2.0 },
          { type: 'sapper', count: 6, interval: 3.0, delay: 4.0 },
        ],
        crystals: 2,
        repairPods: 1,
      },
      {
        spawns: [
          { type: 'carrier', count: 4, interval: 6.0, delay: 1.0 },
          { type: 'shieldbearer', count: 7, interval: 2.9, delay: 0.6 },
          { type: 'medic', count: 4, interval: 4.8, delay: 3.5 },
          { type: 'sniper', count: 4, interval: 5.4, delay: 4.5 },
        ],
        crystals: 3,
        empCells: 2,
      },
    ],
  },
  {
    id: '2-4',
    index: 7,
    sectorId: 2,
    numberInSector: 4,
    name: 'Сердце Разлома',
    objectiveType: 'defeat_boss',
    objectiveLabel: 'Победить Инженера Разлома',
    targetCount: 1,
    bossType: 'boss_engineer',
    crystalRewardFirst: 140,
    crystalRewardReplay: 44,
    briefing:
      'В сердце каньона нас ждёт Инженер Разлома — координатор дронов-подрывников. Прорвитесь через три плотные волны охраны, а затем перехватывайте Сапёров и жгите босса лучом.',
    bossIntroLine: 'Инженер Разлома активировал фабрикатор! Переключайте линии и сбивайте Сапёров.',
    waves: [
      {
        spawns: [
          { type: 'scout', count: 18, interval: 1.1, delay: 0.5 },
          { type: 'phase_jumper', count: 6, interval: 3.2, delay: 3.0 },
          { type: 'shieldbearer', count: 4, interval: 4.0, delay: 4.5 },
        ],
        crystals: 2,
        empCells: 1,
      },
      {
        spawns: [
          { type: 'carrier', count: 2, interval: 8.0, delay: 2.0 },
          { type: 'sapper', count: 6, interval: 3.2, delay: 2.5 },
          { type: 'medic', count: 3, interval: 5.8, delay: 5.0 },
        ],
        crystals: 2,
        repairPods: 1,
      },
      {
        spawns: [
          { type: 'shieldbearer', count: 6, interval: 3.0, delay: 0.6 },
          { type: 'phase_jumper', count: 7, interval: 2.8, delay: 2.0 },
          { type: 'sniper', count: 3, interval: 6.0, delay: 4.5 },
          { type: 'sapper', count: 5, interval: 3.4, delay: 5.5 },
        ],
        crystals: 3,
        empCells: 2,
      },
      {
        spawns: [
          { type: 'boss_engineer', count: 1, interval: 1, lanes: [1] },
          { type: 'scout', count: 18, interval: 3.0, delay: 4.5 },
          { type: 'phase_jumper', count: 6, interval: 6.5, delay: 7.5 },
          { type: 'carrier', count: 2, interval: 15.0, delay: 12.0 },
        ],
        crystals: 4,
        empCells: 2,
        repairPods: 1,
      },
    ],
  },

  // ==================== SECTOR 3 (4 MISSIONS) ====================
  {
    id: '3-1',
    index: 8,
    sectorId: 3,
    numberInSector: 1,
    name: 'Осада',
    objectiveType: 'survive_waves',
    objectiveLabel: 'Выдержать 6 тяжёлых волн',
    targetCount: 6,
    crystalRewardFirst: 130,
    crystalRewardReplay: 40,
    briefing:
      'Мы у врат Цитадели Ядра. Сбросы тепла раскаляют линии, усиливая любой урон на них. Разведка подтвердила появление Джаггернаутов — тяжёлых осадных машин, ведущих огонь издалека.',
    waves: [
      {
        spawns: [
          { type: 'scout', count: 20, interval: 1.0, delay: 0.5 },
          { type: 'shieldbearer', count: 5, interval: 3.4, delay: 2.2 },
          { type: 'juggernaut', count: 2, interval: 8.5, delay: 7.5 },
        ],
        crystals: 2,
        empCells: 1,
        iskraHint: 'Джаггернаут открывает дальний огонь с середины поля — не давайте ему накапливать залпы!',
      },
      {
        spawns: [
          { type: 'shieldbearer', count: 6, interval: 3.0, delay: 0.6 },
          { type: 'sapper', count: 6, interval: 3.1, delay: 2.8 },
          { type: 'medic', count: 3, interval: 5.6, delay: 5.5 },
          { type: 'sniper', count: 3, interval: 6.5, delay: 7.0 },
        ],
        crystals: 2,
        repairPods: 1,
      },
      {
        spawns: [
          { type: 'scout', count: 22, interval: 0.88, delay: 0.5 },
          { type: 'phase_jumper', count: 7, interval: 2.9, delay: 2.5 },
          { type: 'juggernaut', count: 3, interval: 7.2, delay: 5.0 },
        ],
        crystals: 2,
        empCells: 2,
      },
      {
        spawns: [
          { type: 'carrier', count: 3, interval: 7.2, delay: 1.5 },
          { type: 'shieldbearer', count: 7, interval: 2.8, delay: 0.6 },
          { type: 'sapper', count: 7, interval: 2.8, delay: 3.0 },
          { type: 'medic', count: 3, interval: 5.2, delay: 5.0 },
        ],
        crystals: 3,
        empCells: 1,
        repairPods: 1,
      },
      {
        spawns: [
          { type: 'scout', count: 24, interval: 0.8, delay: 0.4 },
          { type: 'juggernaut', count: 3, interval: 6.5, delay: 3.5 },
          { type: 'phase_jumper', count: 8, interval: 2.6, delay: 3.0 },
          { type: 'sniper', count: 4, interval: 5.5, delay: 6.0 },
        ],
        crystals: 3,
        empCells: 2,
      },
      {
        spawns: [
          { type: 'juggernaut', count: 4, interval: 5.8, delay: 1.5 },
          { type: 'carrier', count: 3, interval: 7.0, delay: 2.5 },
          { type: 'shieldbearer', count: 7, interval: 2.6, delay: 0.6 },
          { type: 'medic', count: 4, interval: 4.8, delay: 4.0 },
          { type: 'sapper', count: 7, interval: 2.6, delay: 5.0 },
        ],
        crystals: 3,
        empCells: 2,
        repairPods: 1,
      },
    ],
  },
  {
    id: '3-2',
    index: 9,
    sectorId: 3,
    numberInSector: 2,
    name: 'Зачистка',
    objectiveType: 'timed_elimination',
    objectiveLabel: 'Уничтожить 46 элитных врагов за 185 сек.',
    targetCount: 46,
    timeLimitSec: 185,
    crystalRewardFirst: 150,
    crystalRewardReplay: 48,
    briefing:
      'Защитный шлюз реактора закроется через 185 секунд. Перед нами три усиленных элитных эшелона гарнизона Цитадели — бейте по перегретой линии и взрывайте ЭМИ-заряды.',
    waves: [
      {
        spawns: [
          { type: 'shieldbearer', count: 4, interval: 2.8, delay: 0.5, elite: true },
          { type: 'scout', count: 5, interval: 1.3, delay: 1.2, elite: true },
          { type: 'phase_jumper', count: 2, interval: 4.2, delay: 4.5, elite: true },
        ],
        crystals: 2,
        empCells: 2,
        iskraHint: 'Таймер запущен! Вкладывайте золото в урон и бейте по перегретой линии.',
      },
      {
        spawns: [
          { type: 'sapper', count: 4, interval: 2.6, delay: 0.6, elite: true },
          { type: 'juggernaut', count: 2, interval: 6.2, delay: 3.0, elite: true },
          { type: 'medic', count: 2, interval: 5.2, delay: 4.0, elite: true },
          { type: 'sniper', count: 2, interval: 5.5, delay: 5.5, elite: true },
        ],
        crystals: 2,
        empCells: 2,
        repairPods: 1,
      },
      {
        spawns: [
          { type: 'carrier', count: 2, interval: 6.5, delay: 1.0, elite: true },
          { type: 'juggernaut', count: 2, interval: 5.8, delay: 3.0, elite: true },
          { type: 'shieldbearer', count: 4, interval: 2.6, delay: 0.8, elite: true },
          { type: 'phase_jumper', count: 3, interval: 2.8, delay: 4.0, elite: true },
        ],
        crystals: 3,
        empCells: 2,
      },
    ],
  },
  {
    id: '3-3',
    index: 10,
    sectorId: 3,
    numberInSector: 3,
    name: 'Тепловой штурм',
    objectiveType: 'survive_waves',
    objectiveLabel: 'Выдержать 6 волн у Реактора',
    targetCount: 6,
    crystalRewardFirst: 165,
    crystalRewardReplay: 52,
    briefing:
      'Внутреннее кольцо охлаждения пылает. Противник бросает в бой смешанные бронегруппы Джаггернаутов, Снайперов и Носителей. Удержите позицию до открытия ядра.',
    waves: [
      {
        spawns: [
          { type: 'juggernaut', count: 2, interval: 7.5, delay: 2.0 },
          { type: 'sniper', count: 3, interval: 5.8, delay: 3.5 },
          { type: 'scout', count: 20, interval: 0.95, delay: 0.5 },
        ],
        crystals: 2,
        empCells: 2,
      },
      {
        spawns: [
          { type: 'carrier', count: 3, interval: 7.0, delay: 1.5 },
          { type: 'medic', count: 3, interval: 5.4, delay: 4.0 },
          { type: 'sapper', count: 6, interval: 3.0, delay: 3.0 },
        ],
        crystals: 2,
        repairPods: 1,
      },
      {
        spawns: [
          { type: 'shieldbearer', count: 7, interval: 2.7, delay: 0.6 },
          { type: 'juggernaut', count: 3, interval: 6.5, delay: 3.0 },
          { type: 'phase_jumper', count: 7, interval: 2.8, delay: 2.5 },
        ],
        crystals: 3,
        empCells: 2,
      },
      {
        spawns: [
          { type: 'sniper', count: 5, interval: 4.8, delay: 1.5 },
          { type: 'carrier', count: 3, interval: 6.8, delay: 2.5 },
          { type: 'sapper', count: 7, interval: 2.8, delay: 4.0 },
          { type: 'medic', count: 3, interval: 5.0, delay: 5.5 },
        ],
        crystals: 2,
        repairPods: 1,
      },
      {
        spawns: [
          { type: 'juggernaut', count: 4, interval: 5.8, delay: 1.0 },
          { type: 'shieldbearer', count: 7, interval: 2.6, delay: 0.8 },
          { type: 'phase_jumper', count: 8, interval: 2.5, delay: 3.0 },
          { type: 'sniper', count: 4, interval: 5.0, delay: 5.0 },
        ],
        crystals: 3,
        empCells: 2,
      },
      {
        spawns: [
          { type: 'juggernaut', count: 4, interval: 5.4, delay: 1.0 },
          { type: 'carrier', count: 4, interval: 6.2, delay: 2.0 },
          { type: 'medic', count: 4, interval: 4.5, delay: 3.5 },
          { type: 'sapper', count: 8, interval: 2.5, delay: 4.5 },
        ],
        crystals: 3,
        empCells: 2,
        repairPods: 1,
      },
    ],
  },
  {
    id: '3-4',
    index: 11,
    sectorId: 3,
    numberInSector: 4,
    name: 'Перезапуск',
    objectiveType: 'defeat_boss',
    objectiveLabel: 'Уничтожить Ядро Роя',
    targetCount: 1,
    bossType: 'boss_core',
    crystalRewardFirst: 200,
    crystalRewardReplay: 62,
    briefing:
      'Центральный Реактор перед нами, командир. Его удерживает Ядро Роя — двухфазный боевой интеллект. Прорвите его защиту, чтобы разблокировать путь в глубинные сектора сети.',
    bossIntroLine: 'Ядро Роя обнаружено! Готовьтесь к переходу босса во вторую фазу на 50% прочности.',
    bossPhaseTwoLine: 'Критический порог! Ядро переходит во вторую фазу — двойной тепловой удар!',
    waves: [
      {
        spawns: [
          { type: 'shieldbearer', count: 5, interval: 2.9, delay: 0.6 },
          { type: 'scout', count: 18, interval: 0.95, delay: 1.0 },
          { type: 'juggernaut', count: 2, interval: 7.0, delay: 5.5 },
        ],
        crystals: 2,
        empCells: 1,
      },
      {
        spawns: [
          { type: 'carrier', count: 3, interval: 7.0, delay: 1.5 },
          { type: 'sniper', count: 4, interval: 5.2, delay: 3.0 },
          { type: 'sapper', count: 6, interval: 3.0, delay: 4.0 },
        ],
        crystals: 2,
        repairPods: 1,
      },
      {
        spawns: [
          { type: 'juggernaut', count: 3, interval: 6.0, delay: 1.5 },
          { type: 'medic', count: 3, interval: 5.0, delay: 3.0 },
          { type: 'phase_jumper', count: 7, interval: 2.6, delay: 2.0 },
          { type: 'shieldbearer', count: 5, interval: 3.0, delay: 4.0 },
        ],
        crystals: 3,
        empCells: 2,
      },
      {
        spawns: [
          { type: 'boss_core', count: 1, interval: 1, lanes: [1] },
          { type: 'shieldbearer', count: 6, interval: 6.5, delay: 5.0 },
          { type: 'scout', count: 18, interval: 3.0, delay: 3.5 },
          { type: 'medic', count: 3, interval: 11.5, delay: 9.0 },
          { type: 'sniper', count: 3, interval: 13.0, delay: 12.0 },
        ],
        crystals: 4,
        empCells: 2,
        repairPods: 1,
      },
    ],
  },

  // ==================== SECTOR 4 (4 MISSIONS: ЛЕДЯНОЙ АРХИВ) ====================
  {
    id: '4-1',
    index: 12,
    sectorId: 4,
    numberInSector: 1,
    name: 'Замёрзший канал',
    objectiveType: 'survive_waves',
    objectiveLabel: 'Выдержать 6 затяжных волн',
    targetCount: 6,
    crystalRewardFirst: 175,
    crystalRewardReplay: 54,
    briefing:
      'Мы в Ледяном Архиве. Криошторм сковывает одну из линий льдом: враги там медленнее и уязвимее к критам, но холод снижает темп вашей стрельбы на замороженной линии.',
    waves: [
      {
        spawns: [
          { type: 'scout', count: 22, interval: 0.95, delay: 0.5 },
          { type: 'phase_jumper', count: 7, interval: 3.0, delay: 2.5 },
          { type: 'medic', count: 3, interval: 6.0, delay: 5.5 },
        ],
        crystals: 2,
        empCells: 1,
        iskraHint: 'В ледяной линии враги замедлены и получают усиленные криты — идеальная зона для зачистки!',
      },
      {
        spawns: [
          { type: 'shieldbearer', count: 6, interval: 2.9, delay: 0.5 },
          { type: 'juggernaut', count: 3, interval: 6.8, delay: 4.0 },
          { type: 'sapper', count: 6, interval: 3.0, delay: 3.5 },
        ],
        crystals: 2,
        repairPods: 1,
      },
      {
        spawns: [
          { type: 'carrier', count: 3, interval: 7.0, delay: 1.5 },
          { type: 'phase_jumper', count: 8, interval: 2.5, delay: 0.8 },
          { type: 'medic', count: 3, interval: 5.2, delay: 4.0 },
          { type: 'sniper', count: 3, interval: 6.0, delay: 5.0 },
        ],
        crystals: 3,
        empCells: 2,
      },
      {
        spawns: [
          { type: 'juggernaut', count: 4, interval: 5.8, delay: 1.0 },
          { type: 'shieldbearer', count: 6, interval: 2.8, delay: 0.6 },
          { type: 'sapper', count: 7, interval: 2.6, delay: 4.5 },
          { type: 'medic', count: 3, interval: 5.2, delay: 5.5 },
        ],
        crystals: 2,
        empCells: 1,
        repairPods: 1,
      },
      {
        spawns: [
          { type: 'sniper', count: 5, interval: 4.8, delay: 1.2 },
          { type: 'carrier', count: 3, interval: 6.5, delay: 2.5 },
          { type: 'phase_jumper', count: 9, interval: 2.3, delay: 0.8 },
          { type: 'sapper', count: 7, interval: 2.5, delay: 4.0 },
        ],
        crystals: 3,
        empCells: 2,
      },
      {
        spawns: [
          { type: 'juggernaut', count: 4, interval: 5.4, delay: 1.0 },
          { type: 'carrier', count: 4, interval: 6.0, delay: 2.0 },
          { type: 'medic', count: 4, interval: 4.5, delay: 3.5 },
          { type: 'phase_jumper', count: 9, interval: 2.2, delay: 1.5 },
        ],
        crystals: 3,
        empCells: 2,
        repairPods: 1,
      },
    ],
  },
  {
    id: '4-2',
    index: 13,
    sectorId: 4,
    numberInSector: 2,
    name: 'Охота на Операторов',
    objectiveType: 'destroy_medics',
    objectiveLabel: 'Уничтожить 18 Дронов-ремонтников',
    targetCount: 18,
    crystalRewardFirst: 190,
    crystalRewardReplay: 58,
    briefing:
      'Серверные залы охраняют звенья из 18 Ремонтников, непрерывно восстанавливающих тяжёлые машины. Сфокусируйте огонь на ремонтных узлах и сдерживайте строй «Стазис-штормом».',
    waves: [
      {
        spawns: [
          { type: 'medic', count: 3, interval: 4.8, delay: 1.5 },
          { type: 'shieldbearer', count: 6, interval: 2.9, delay: 0.5 },
          { type: 'scout', count: 16, interval: 1.05, delay: 2.0 },
        ],
        crystals: 2,
        empCells: 2,
        iskraHint: 'Приоритет — зелёные Ремонтники. Без них тяжёлый строй быстро рухнет.',
      },
      {
        spawns: [
          { type: 'medic', count: 4, interval: 4.4, delay: 1.2 },
          { type: 'juggernaut', count: 3, interval: 6.5, delay: 2.5 },
          { type: 'phase_jumper', count: 7, interval: 2.8, delay: 2.0 },
          { type: 'sapper', count: 5, interval: 3.2, delay: 5.0 },
        ],
        crystals: 2,
        repairPods: 1,
        empCells: 1,
      },
      {
        spawns: [
          { type: 'medic', count: 4, interval: 4.0, delay: 1.0 },
          { type: 'carrier', count: 3, interval: 6.8, delay: 2.0 },
          { type: 'sniper', count: 4, interval: 5.2, delay: 3.5 },
          { type: 'shieldbearer', count: 6, interval: 2.7, delay: 0.6 },
        ],
        crystals: 3,
        empCells: 2,
      },
      {
        spawns: [
          { type: 'medic', count: 4, interval: 3.8, delay: 1.0 },
          { type: 'juggernaut', count: 4, interval: 5.5, delay: 2.0 },
          { type: 'sapper', count: 6, interval: 2.7, delay: 3.5 },
          { type: 'phase_jumper', count: 8, interval: 2.4, delay: 2.5 },
        ],
        crystals: 3,
        empCells: 2,
        repairPods: 1,
      },
    ],
  },
  {
    id: '4-3',
    index: 14,
    sectorId: 4,
    numberInSector: 3,
    name: 'Криогенный барьер',
    objectiveType: 'collect_crystals',
    objectiveLabel: 'Разбить 8 энергокристаллов и выжить',
    targetCount: 8,
    crystalRewardFirst: 205,
    crystalRewardReplay: 62,
    briefing:
      'Охлаждающие контуры перекрыли шлюз к Хранителю Архива. Разбейте 8 энергокристаллов на заледенелых линиях, чтобы разморозить проход и пережить контрнаступление Роя.',
    waves: [
      {
        spawns: [
          { type: 'scout', count: 22, interval: 0.9, delay: 0.5 },
          { type: 'sniper', count: 4, interval: 5.4, delay: 3.0 },
          { type: 'shieldbearer', count: 6, interval: 3.0, delay: 2.0 },
        ],
        crystals: 2,
        empCells: 1,
      },
      {
        spawns: [
          { type: 'carrier', count: 3, interval: 6.8, delay: 1.5 },
          { type: 'juggernaut', count: 3, interval: 6.2, delay: 3.0 },
          { type: 'medic', count: 3, interval: 5.2, delay: 4.5 },
        ],
        crystals: 3,
        repairPods: 1,
      },
      {
        spawns: [
          { type: 'phase_jumper', count: 9, interval: 2.4, delay: 0.6 },
          { type: 'sapper', count: 7, interval: 2.7, delay: 2.5 },
          { type: 'sniper', count: 4, interval: 5.0, delay: 4.0 },
        ],
        crystals: 3,
        empCells: 2,
      },
      {
        spawns: [
          { type: 'juggernaut', count: 4, interval: 5.4, delay: 1.0 },
          { type: 'carrier', count: 4, interval: 6.2, delay: 2.5 },
          { type: 'medic', count: 4, interval: 4.6, delay: 4.0 },
          { type: 'sapper', count: 7, interval: 2.6, delay: 5.0 },
        ],
        crystals: 3,
        empCells: 2,
        repairPods: 1,
      },
    ],
  },
  {
    id: '4-4',
    index: 15,
    sectorId: 4,
    numberInSector: 4,
    name: 'Хранитель Архива',
    objectiveType: 'defeat_boss',
    objectiveLabel: 'Победить Крио-Монолит',
    targetCount: 1,
    bossType: 'boss_cryo',
    crystalRewardFirst: 235,
    crystalRewardReplay: 72,
    briefing:
      'В центре Архива возвышается Крио-Монолит — ледяной страж баз данных. Он призывает Ремонтников для восстановления собственного корпуса и выпускает замораживающие разряды.',
    bossIntroLine: 'Крио-Монолит активирован! Не позволяйте его Ремонтникам добираться до ядра!',
    waves: [
      {
        spawns: [
          { type: 'phase_jumper', count: 8, interval: 2.5, delay: 0.5 },
          { type: 'shieldbearer', count: 6, interval: 2.8, delay: 1.2 },
          { type: 'medic', count: 3, interval: 5.5, delay: 4.0 },
        ],
        crystals: 2,
        empCells: 2,
      },
      {
        spawns: [
          { type: 'juggernaut', count: 3, interval: 6.0, delay: 1.0 },
          { type: 'carrier', count: 3, interval: 6.8, delay: 2.5 },
          { type: 'sapper', count: 6, interval: 2.9, delay: 3.5 },
        ],
        crystals: 2,
        repairPods: 1,
      },
      {
        spawns: [
          { type: 'sniper', count: 5, interval: 4.8, delay: 1.5 },
          { type: 'juggernaut', count: 3, interval: 5.8, delay: 2.5 },
          { type: 'medic', count: 4, interval: 4.6, delay: 4.0 },
          { type: 'phase_jumper', count: 8, interval: 2.4, delay: 2.0 },
        ],
        crystals: 3,
        empCells: 2,
      },
      {
        spawns: [
          { type: 'boss_cryo', count: 1, interval: 1, lanes: [1] },
          { type: 'phase_jumper', count: 10, interval: 4.2, delay: 4.5 },
          { type: 'scout', count: 18, interval: 2.8, delay: 3.5 },
          { type: 'sniper', count: 4, interval: 11.0, delay: 10.0 },
        ],
        crystals: 4,
        empCells: 2,
        repairPods: 1,
      },
    ],
  },

  // ==================== SECTOR 5 (4 MISSIONS: ОРБИТАЛЬНЫЙ ШПИЛЬ) ====================
  {
    id: '5-1',
    index: 16,
    sectorId: 5,
    numberInSector: 1,
    name: 'Восхождение',
    objectiveType: 'survive_waves',
    objectiveLabel: 'Выдержать 6 тяжёлых волн',
    targetCount: 6,
    crystalRewardFirst: 215,
    crystalRewardReplay: 65,
    briefing:
      'Мы достигли Орбитального Шпиля. Каждые 14 секунд Гравитационный сдвиг перебрасывает врагов между линиями, но временно усиливает ваши навыки на 40%. Реагируйте на смещения мгновенно!',
    waves: [
      {
        spawns: [
          { type: 'scout', count: 24, interval: 0.88, delay: 0.5 },
          { type: 'phase_jumper', count: 8, interval: 2.6, delay: 2.0 },
          { type: 'juggernaut', count: 3, interval: 6.5, delay: 5.0 },
        ],
        crystals: 2,
        empCells: 2,
        iskraHint: 'После Гравитационного сдвига урон всех навыков растёт на 40% — используйте момент!',
      },
      {
        spawns: [
          { type: 'shieldbearer', count: 7, interval: 2.6, delay: 0.5 },
          { type: 'medic', count: 4, interval: 4.8, delay: 3.2 },
          { type: 'sapper', count: 7, interval: 2.6, delay: 3.5 },
          { type: 'sniper', count: 4, interval: 5.4, delay: 5.0 },
        ],
        crystals: 2,
        repairPods: 1,
      },
      {
        spawns: [
          { type: 'carrier', count: 4, interval: 6.5, delay: 1.5 },
          { type: 'juggernaut', count: 4, interval: 5.6, delay: 2.0 },
          { type: 'phase_jumper', count: 9, interval: 2.3, delay: 1.5 },
        ],
        crystals: 3,
        empCells: 2,
      },
      {
        spawns: [
          { type: 'scout', count: 28, interval: 0.75, delay: 0.4 },
          { type: 'sapper', count: 8, interval: 2.3, delay: 2.5 },
          { type: 'shieldbearer', count: 7, interval: 2.5, delay: 3.0 },
          { type: 'juggernaut', count: 3, interval: 6.2, delay: 6.0 },
        ],
        crystals: 2,
        empCells: 2,
        repairPods: 1,
      },
      {
        spawns: [
          { type: 'juggernaut', count: 5, interval: 5.0, delay: 1.0 },
          { type: 'medic', count: 5, interval: 4.2, delay: 3.0 },
          { type: 'phase_jumper', count: 10, interval: 2.1, delay: 2.0 },
          { type: 'sniper', count: 5, interval: 4.8, delay: 4.5 },
        ],
        crystals: 3,
        empCells: 2,
      },
      {
        spawns: [
          { type: 'juggernaut', count: 5, interval: 4.8, delay: 1.0 },
          { type: 'carrier', count: 4, interval: 5.8, delay: 2.0 },
          { type: 'shieldbearer', count: 8, interval: 2.3, delay: 0.6 },
          { type: 'sapper', count: 8, interval: 2.3, delay: 3.0 },
          { type: 'medic', count: 5, interval: 4.2, delay: 4.0 },
        ],
        crystals: 3,
        empCells: 2,
        repairPods: 1,
      },
    ],
  },
  {
    id: '5-2',
    index: 17,
    sectorId: 5,
    numberInSector: 2,
    name: 'Прорыв к орбите',
    objectiveType: 'timed_elimination',
    objectiveLabel: 'Уничтожить 51 элитного врага за 195 сек.',
    targetCount: 51,
    timeLimitSec: 195,
    crystalRewardFirst: 235,
    crystalRewardReplay: 72,
    briefing:
      'Орбитальный лифт заблокируется через 195 секунд. Перед нами три усиленных эшелона элитной гвардии Шпиля — сочетайте Овердрайв ядра, ЭМИ-заряды и «Стазис-шторм».',
    waves: [
      {
        spawns: [
          { type: 'phase_jumper', count: 4, interval: 2.4, delay: 0.5, elite: true },
          { type: 'shieldbearer', count: 4, interval: 2.6, delay: 1.2, elite: true },
          { type: 'juggernaut', count: 2, interval: 5.8, delay: 3.5, elite: true },
          { type: 'medic', count: 2, interval: 4.8, delay: 4.5, elite: true },
        ],
        crystals: 2,
        empCells: 2,
        iskraHint: 'Не экономьте Овердрайв — каждая секунда на счету!',
      },
      {
        spawns: [
          { type: 'sapper', count: 4, interval: 2.4, delay: 0.6, elite: true },
          { type: 'carrier', count: 2, interval: 6.2, delay: 2.0, elite: true },
          { type: 'sniper', count: 3, interval: 4.6, delay: 3.0, elite: true },
          { type: 'juggernaut', count: 3, interval: 5.2, delay: 4.0, elite: true },
        ],
        crystals: 3,
        empCells: 2,
        repairPods: 1,
      },
      {
        spawns: [
          { type: 'juggernaut', count: 3, interval: 5.0, delay: 1.0, elite: true },
          { type: 'phase_jumper', count: 4, interval: 2.3, delay: 1.5, elite: true },
          { type: 'medic', count: 3, interval: 4.5, delay: 3.5, elite: true },
          { type: 'sapper', count: 2, interval: 3.0, delay: 5.0, elite: true },
        ],
        crystals: 3,
        empCells: 2,
      },
    ],
  },
  {
    id: '5-3',
    index: 18,
    sectorId: 5,
    numberInSector: 3,
    name: 'Купол Шпиля',
    objectiveType: 'destroy_shieldbearers',
    objectiveLabel: 'Уничтожить 22 Щитоносца',
    targetCount: 22,
    crystalRewardFirst: 250,
    crystalRewardReplay: 78,
    briefing:
      'Последний оборонительный периметр перед Архитектором. Двадцать два тяжёлых Щитоносца прикрывают снайперские батареи и носителей роя. Пробейте этот барьер!',
    waves: [
      {
        spawns: [
          { type: 'shieldbearer', count: 4, interval: 3.0, delay: 0.5 },
          { type: 'sniper', count: 4, interval: 5.0, delay: 3.0 },
          { type: 'scout', count: 20, interval: 0.9, delay: 1.5 },
        ],
        crystals: 2,
        empCells: 2,
      },
      {
        spawns: [
          { type: 'shieldbearer', count: 5, interval: 2.8, delay: 0.5 },
          { type: 'carrier', count: 3, interval: 6.5, delay: 2.5 },
          { type: 'medic', count: 3, interval: 5.0, delay: 4.0 },
        ],
        crystals: 3,
        repairPods: 1,
      },
      {
        spawns: [
          { type: 'shieldbearer', count: 4, interval: 2.7, delay: 0.5 },
          { type: 'juggernaut', count: 4, interval: 5.5, delay: 2.0 },
          { type: 'sapper', count: 7, interval: 2.6, delay: 3.5 },
        ],
        crystals: 3,
        empCells: 2,
      },
      {
        spawns: [
          { type: 'shieldbearer', count: 5, interval: 2.5, delay: 0.5 },
          { type: 'sniper', count: 5, interval: 4.5, delay: 2.5 },
          { type: 'medic', count: 4, interval: 4.5, delay: 3.5 },
          { type: 'phase_jumper', count: 9, interval: 2.2, delay: 2.0 },
        ],
        crystals: 3,
        empCells: 2,
        repairPods: 1,
      },
    ],
  },
  {
    id: '5-4',
    index: 19,
    sectorId: 5,
    numberInSector: 4,
    name: 'Сингулярность',
    objectiveType: 'defeat_boss',
    objectiveLabel: 'Победить Архитектора Роя',
    targetCount: 1,
    bossType: 'boss_architect',
    crystalRewardFirst: 290,
    crystalRewardReplay: 90,
    briefing:
      'Вершина Шпиля, командир. Перед нами Архитектор Роя. Победите его двухфазную форму, чтобы открыть портал к последнему источнику сигнала — Горизонту Пустоты.',
    bossIntroLine: 'Архитектор Роя вышел на орбитальную платформу! Все системы «Бастиона» — на максимум!',
    bossPhaseTwoLine: 'Сингулярность на пределе! Архитектор меняет позиции и наводит двойной луч!',
    waves: [
      {
        spawns: [
          { type: 'juggernaut', count: 3, interval: 6.0, delay: 1.0 },
          { type: 'phase_jumper', count: 8, interval: 2.4, delay: 0.6 },
          { type: 'medic', count: 3, interval: 4.8, delay: 3.5 },
        ],
        crystals: 2,
        empCells: 2,
      },
      {
        spawns: [
          { type: 'carrier', count: 4, interval: 6.2, delay: 1.5 },
          { type: 'sniper', count: 5, interval: 4.8, delay: 2.5 },
          { type: 'sapper', count: 7, interval: 2.7, delay: 3.5 },
        ],
        crystals: 3,
        repairPods: 1,
      },
      {
        spawns: [
          { type: 'juggernaut', count: 4, interval: 5.5, delay: 1.0 },
          { type: 'shieldbearer', count: 7, interval: 2.5, delay: 0.6 },
          { type: 'medic', count: 4, interval: 4.5, delay: 3.5 },
          { type: 'phase_jumper', count: 9, interval: 2.2, delay: 2.0 },
        ],
        crystals: 3,
        empCells: 2,
      },
      {
        spawns: [
          { type: 'boss_architect', count: 1, interval: 1, lanes: [1] },
          { type: 'phase_jumper', count: 10, interval: 4.2, delay: 4.5 },
          { type: 'juggernaut', count: 4, interval: 11.0, delay: 8.5 },
          { type: 'medic', count: 4, interval: 10.5, delay: 10.0 },
          { type: 'sniper', count: 4, interval: 12.0, delay: 13.0 },
        ],
        crystals: 4,
        empCells: 2,
        repairPods: 2,
      },
    ],
  },

  // ==================== SECTOR 6 (NEW: ГОРИЗОНТ ПУСТОТЫ, 4 MISSIONS) ====================
  {
    id: '6-1',
    index: 20,
    sectorId: 6,
    numberInSector: 1,
    name: 'Край Разлома',
    objectiveType: 'survive_waves',
    objectiveLabel: 'Выдержать 7 волн аномалии',
    targetCount: 7,
    crystalRewardFirst: 270,
    crystalRewardReplay: 85,
    briefing:
      'Мы шагнули в Горизонт Пустоты. Аномалия времени периодически ускоряет врагов на 20%, но при их уничтожении даёт +25% золота и двойной прирост заряда Овердрайва.',
    waves: [
      {
        spawns: [
          { type: 'scout', count: 26, interval: 0.85, delay: 0.5 },
          { type: 'phase_jumper', count: 8, interval: 2.5, delay: 2.0 },
          { type: 'sniper', count: 4, interval: 5.5, delay: 4.0 },
        ],
        crystals: 2,
        empCells: 2,
        iskraHint: 'Во время Аномалии времени враги быстрее, но дают двойной заряд Овердрайва и +25% золота!',
      },
      {
        spawns: [
          { type: 'carrier', count: 4, interval: 6.5, delay: 1.5 },
          { type: 'shieldbearer', count: 7, interval: 2.6, delay: 0.6 },
          { type: 'medic', count: 4, interval: 4.8, delay: 3.5 },
        ],
        crystals: 3,
        repairPods: 1,
      },
      {
        spawns: [
          { type: 'juggernaut', count: 4, interval: 5.6, delay: 1.5 },
          { type: 'sapper', count: 8, interval: 2.5, delay: 2.5 },
          { type: 'sniper', count: 5, interval: 4.8, delay: 4.0 },
        ],
        crystals: 3,
        empCells: 2,
      },
      {
        spawns: [
          { type: 'phase_jumper', count: 10, interval: 2.2, delay: 0.6 },
          { type: 'carrier', count: 4, interval: 6.2, delay: 2.0 },
          { type: 'medic', count: 4, interval: 4.6, delay: 3.5 },
          { type: 'shieldbearer', count: 7, interval: 2.6, delay: 4.0 },
        ],
        crystals: 3,
        empCells: 2,
        repairPods: 1,
      },
      {
        spawns: [
          { type: 'juggernaut', count: 5, interval: 5.2, delay: 1.0 },
          { type: 'sniper', count: 5, interval: 4.6, delay: 2.5 },
          { type: 'sapper', count: 9, interval: 2.3, delay: 3.5 },
          { type: 'scout', count: 26, interval: 0.78, delay: 1.0 },
        ],
        crystals: 3,
        empCells: 2,
      },
      {
        spawns: [
          { type: 'carrier', count: 5, interval: 5.8, delay: 1.2 },
          { type: 'juggernaut', count: 4, interval: 5.4, delay: 2.5 },
          { type: 'medic', count: 5, interval: 4.4, delay: 3.5 },
          { type: 'phase_jumper', count: 10, interval: 2.1, delay: 1.5 },
        ],
        crystals: 3,
        repairPods: 1,
      },
      {
        spawns: [
          { type: 'juggernaut', count: 5, interval: 4.8, delay: 1.0 },
          { type: 'carrier', count: 5, interval: 5.5, delay: 2.0 },
          { type: 'sniper', count: 6, interval: 4.4, delay: 3.0 },
          { type: 'sapper', count: 9, interval: 2.2, delay: 4.0 },
          { type: 'medic', count: 5, interval: 4.2, delay: 4.5 },
        ],
        crystals: 4,
        empCells: 2,
        repairPods: 1,
      },
    ],
  },
  {
    id: '6-2',
    index: 21,
    sectorId: 6,
    numberInSector: 2,
    name: 'Искажение времени',
    objectiveType: 'timed_elimination',
    objectiveLabel: 'Уничтожить 56 элитных врагов за 205 сек.',
    targetCount: 56,
    timeLimitSec: 205,
    crystalRewardFirst: 295,
    crystalRewardReplay: 92,
    briefing:
      'Временной коридор схлопнется через 205 секунд. Уничтожьте 56 элитных машин Пустоты — используйте Аномалию времени для ускоренного набора Овердрайва.',
    waves: [
      {
        spawns: [
          { type: 'phase_jumper', count: 5, interval: 2.3, delay: 0.5, elite: true },
          { type: 'shieldbearer', count: 4, interval: 2.6, delay: 1.2, elite: true },
          { type: 'sniper', count: 3, interval: 4.5, delay: 3.0, elite: true },
          { type: 'juggernaut', count: 2, interval: 6.0, delay: 4.5, elite: true },
        ],
        crystals: 3,
        empCells: 2,
      },
      {
        spawns: [
          { type: 'carrier', count: 3, interval: 6.0, delay: 1.0, elite: true },
          { type: 'sapper', count: 5, interval: 2.4, delay: 2.0, elite: true },
          { type: 'medic', count: 3, interval: 4.6, delay: 3.5, elite: true },
          { type: 'juggernaut', count: 3, interval: 5.2, delay: 4.0, elite: true },
        ],
        crystals: 3,
        empCells: 2,
        repairPods: 1,
      },
      {
        spawns: [
          { type: 'juggernaut', count: 3, interval: 5.0, delay: 1.0, elite: true },
          { type: 'sniper', count: 4, interval: 4.4, delay: 2.0, elite: true },
          { type: 'phase_jumper', count: 5, interval: 2.2, delay: 1.5, elite: true },
        ],
        crystals: 3,
        empCells: 2,
      },
    ],
  },
  {
    id: '6-3',
    index: 22,
    sectorId: 6,
    numberInSector: 3,
    name: 'Последний рубеж',
    objectiveType: 'destroy_medics',
    objectiveLabel: 'Уничтожить 22 Дронов-ремонтников',
    targetCount: 22,
    crystalRewardFirst: 320,
    crystalRewardReplay: 100,
    briefing:
      'Перед тронным залом Владыки выстроен плотный заслон под прикрытием 22 Ремонтников. Прорвите ремонтную сеть и лишите Владыку резервов.',
    waves: [
      {
        spawns: [
          { type: 'medic', count: 4, interval: 4.4, delay: 1.0 },
          { type: 'juggernaut', count: 3, interval: 6.0, delay: 2.0 },
          { type: 'shieldbearer', count: 6, interval: 2.8, delay: 0.6 },
        ],
        crystals: 3,
        empCells: 2,
      },
      {
        spawns: [
          { type: 'medic', count: 4, interval: 4.2, delay: 1.0 },
          { type: 'carrier', count: 4, interval: 6.2, delay: 2.0 },
          { type: 'sniper', count: 5, interval: 4.6, delay: 3.0 },
        ],
        crystals: 3,
        repairPods: 1,
      },
      {
        spawns: [
          { type: 'medic', count: 4, interval: 4.0, delay: 1.0 },
          { type: 'juggernaut', count: 4, interval: 5.4, delay: 1.5 },
          { type: 'sapper', count: 8, interval: 2.4, delay: 3.0 },
          { type: 'phase_jumper', count: 9, interval: 2.2, delay: 2.0 },
        ],
        crystals: 3,
        empCells: 2,
      },
      {
        spawns: [
          { type: 'medic', count: 5, interval: 3.8, delay: 1.0 },
          { type: 'juggernaut', count: 5, interval: 5.0, delay: 1.5 },
          { type: 'carrier', count: 4, interval: 5.8, delay: 2.5 },
          { type: 'sniper', count: 5, interval: 4.5, delay: 3.5 },
        ],
        crystals: 4,
        empCells: 2,
        repairPods: 1,
      },
    ],
  },
  {
    id: '6-4',
    index: 23,
    sectorId: 6,
    numberInSector: 4,
    name: 'Владыка Разлома',
    objectiveType: 'defeat_boss',
    objectiveLabel: 'Победить Владыку Разлома',
    targetCount: 1,
    bossType: 'boss_void',
    crystalRewardFirst: 450,
    crystalRewardReplay: 140,
    briefing:
      'Перед нами хранитель Горизонта — Владыка Разлома. Пройдите три яростных штурмовых волны и сразите его двухфазную форму, чтобы открыть прорыв к Пепельной Звезде.',
    bossIntroLine: 'Владыка Разлома пробудился! Держите оборону и бейте всеми силами «Бастиона»!',
    bossPhaseTwoLine: 'Разлом рвётся на части! Владыка переходит во вторую фазу — двойной луч Пустоты!',
    waves: [
      {
        spawns: [
          { type: 'juggernaut', count: 3, interval: 5.8, delay: 1.0 },
          { type: 'carrier', count: 4, interval: 6.2, delay: 2.0 },
          { type: 'phase_jumper', count: 9, interval: 2.2, delay: 0.6 },
        ],
        crystals: 3,
        empCells: 2,
      },
      {
        spawns: [
          { type: 'sniper', count: 6, interval: 4.5, delay: 1.5 },
          { type: 'shieldbearer', count: 8, interval: 2.5, delay: 0.6 },
          { type: 'medic', count: 4, interval: 4.5, delay: 3.5 },
          { type: 'sapper', count: 8, interval: 2.5, delay: 4.0 },
        ],
        crystals: 3,
        repairPods: 1,
      },
      {
        spawns: [
          { type: 'juggernaut', count: 5, interval: 5.0, delay: 1.0 },
          { type: 'carrier', count: 4, interval: 5.8, delay: 2.0 },
          { type: 'medic', count: 4, interval: 4.4, delay: 3.5 },
          { type: 'sniper', count: 5, interval: 4.6, delay: 4.0 },
        ],
        crystals: 4,
        empCells: 2,
        repairPods: 1,
      },
      {
        spawns: [
          { type: 'boss_void', count: 1, interval: 1, lanes: [1] },
          { type: 'carrier', count: 3, interval: 13.0, delay: 6.0 },
          { type: 'sniper', count: 5, interval: 10.5, delay: 8.0 },
          { type: 'juggernaut', count: 4, interval: 12.5, delay: 10.0 },
          { type: 'medic', count: 4, interval: 11.0, delay: 12.0 },
        ],
        crystals: 5,
        empCells: 3,
        repairPods: 2,
      },
    ],
  },

  // ==================== SECTOR 7 (ПЕПЕЛЬНАЯ ЗВЕЗДА, 4 MISSIONS) ====================
  {
    id: '7-1',
    index: 24,
    sectorId: 7,
    numberInSector: 1,
    name: 'Корона пламени',
    objectiveType: 'survive_waves',
    objectiveLabel: 'Выдержать 7 плотных волн короны',
    targetCount: 7,
    crystalRewardFirst: 340,
    crystalRewardReplay: 105,
    briefing:
      'Мы вышли на орбиту Пепельной Звезды. Солнечная вспышка каждые 16 сек. обжигает врагов на всём поле, но на 5 сек. глушит авто-турели и замедляет набор Овердрайва.',
    waves: [
      {
        spawns: [
          { type: 'scout', count: 38, interval: 0.72, delay: 0.4 },
          { type: 'phase_jumper', count: 12, interval: 2.1, delay: 1.5 },
          { type: 'shieldbearer', count: 9, interval: 2.4, delay: 2.0 },
        ],
        crystals: 3,
        empCells: 2,
        iskraHint: 'Во время Солнечной вспышки турели отключаются, но жар сжигает броню врагов!',
      },
      {
        spawns: [
          { type: 'carrier', count: 6, interval: 5.4, delay: 1.2 },
          { type: 'sniper', count: 7, interval: 4.2, delay: 2.5 },
          { type: 'medic', count: 6, interval: 4.0, delay: 3.0 },
        ],
        crystals: 3,
        repairPods: 1,
      },
      {
        spawns: [
          { type: 'juggernaut', count: 6, interval: 4.8, delay: 1.0 },
          { type: 'sapper', count: 14, interval: 2.0, delay: 2.0 },
          { type: 'shieldbearer', count: 10, interval: 2.3, delay: 1.5 },
        ],
        crystals: 3,
        empCells: 2,
      },
      {
        spawns: [
          { type: 'phase_jumper', count: 15, interval: 1.9, delay: 0.5 },
          { type: 'carrier', count: 6, interval: 5.2, delay: 2.0 },
          { type: 'sniper', count: 7, interval: 4.0, delay: 3.0 },
          { type: 'medic', count: 6, interval: 4.0, delay: 3.5 },
        ],
        crystals: 3,
        empCells: 2,
        repairPods: 1,
      },
      {
        spawns: [
          { type: 'scout', count: 44, interval: 0.62, delay: 0.4 },
          { type: 'juggernaut', count: 7, interval: 4.4, delay: 1.5 },
          { type: 'sapper', count: 14, interval: 1.9, delay: 2.5 },
          { type: 'sniper', count: 7, interval: 4.0, delay: 3.5 },
        ],
        crystals: 4,
        empCells: 2,
      },
      {
        spawns: [
          { type: 'carrier', count: 7, interval: 4.8, delay: 1.0 },
          { type: 'juggernaut', count: 7, interval: 4.5, delay: 2.0 },
          { type: 'medic', count: 7, interval: 3.8, delay: 3.0 },
          { type: 'phase_jumper', count: 15, interval: 1.8, delay: 1.5 },
        ],
        crystals: 4,
        repairPods: 1,
      },
      {
        spawns: [
          { type: 'juggernaut', count: 8, interval: 4.2, delay: 1.0 },
          { type: 'carrier', count: 7, interval: 4.8, delay: 2.0 },
          { type: 'sniper', count: 8, interval: 3.8, delay: 2.5 },
          { type: 'sapper', count: 15, interval: 1.8, delay: 3.0 },
          { type: 'medic', count: 7, interval: 3.8, delay: 3.5 },
        ],
        crystals: 4,
        empCells: 3,
        repairPods: 1,
      },
    ],
  },
  {
    id: '7-2',
    index: 25,
    sectorId: 7,
    numberInSector: 2,
    name: 'Выжженный мост',
    objectiveType: 'timed_elimination',
    objectiveLabel: 'Уничтожить 60 элитных врагов за 215 сек.',
    targetCount: 60,
    timeLimitSec: 215,
    crystalRewardFirst: 365,
    crystalRewardReplay: 112,
    briefing:
      'Термомост обрушится через 215 секунд. Перед нами три массивных элитных эшелона — удерживайте напор «Стазис-штормом» и выжигайте броню «Орбитальным лучом».',
    waves: [
      {
        spawns: [
          { type: 'phase_jumper', count: 7, interval: 2.0, delay: 0.5, elite: true },
          { type: 'shieldbearer', count: 6, interval: 2.3, delay: 1.0, elite: true },
          { type: 'sniper', count: 4, interval: 4.0, delay: 2.5, elite: true },
          { type: 'juggernaut', count: 3, interval: 5.2, delay: 3.5, elite: true },
        ],
        crystals: 3,
        empCells: 2,
      },
      {
        spawns: [
          { type: 'carrier', count: 4, interval: 5.4, delay: 1.0, elite: true },
          { type: 'sapper', count: 7, interval: 2.1, delay: 1.5, elite: true },
          { type: 'medic', count: 5, interval: 4.0, delay: 2.5, elite: true },
          { type: 'juggernaut', count: 4, interval: 4.8, delay: 3.5, elite: true },
        ],
        crystals: 3,
        empCells: 2,
        repairPods: 1,
      },
      {
        spawns: [
          { type: 'juggernaut', count: 5, interval: 4.6, delay: 1.0, elite: true },
          { type: 'sniper', count: 5, interval: 3.9, delay: 2.0, elite: true },
          { type: 'phase_jumper', count: 6, interval: 1.9, delay: 1.2, elite: true },
          { type: 'shieldbearer', count: 4, interval: 2.5, delay: 2.5, elite: true },
        ],
        crystals: 4,
        empCells: 3,
      },
    ],
  },
  {
    id: '7-3',
    index: 26,
    sectorId: 7,
    numberInSector: 3,
    name: 'Охота в плазме',
    objectiveType: 'destroy_shieldbearers',
    objectiveLabel: 'Уничтожить 26 Щитоносцев',
    targetCount: 26,
    crystalRewardFirst: 390,
    crystalRewardReplay: 120,
    briefing:
      'Путь к термоядерному колоссу перекрыт бронированной стеной из 26 Щитоносцев. Разряды «Стазис-шторма» и «Орбитальный луч» полностью игнорируют их экраны.',
    waves: [
      {
        spawns: [
          { type: 'shieldbearer', count: 6, interval: 2.4, delay: 0.5 },
          { type: 'scout', count: 32, interval: 0.72, delay: 1.0 },
          { type: 'sniper', count: 6, interval: 4.2, delay: 2.5 },
        ],
        crystals: 3,
        empCells: 2,
      },
      {
        spawns: [
          { type: 'shieldbearer', count: 7, interval: 2.3, delay: 0.5 },
          { type: 'carrier', count: 5, interval: 5.2, delay: 2.0 },
          { type: 'medic', count: 6, interval: 4.0, delay: 3.0 },
          { type: 'sapper', count: 12, interval: 2.1, delay: 3.5 },
        ],
        crystals: 3,
        repairPods: 1,
      },
      {
        spawns: [
          { type: 'shieldbearer', count: 7, interval: 2.2, delay: 0.5 },
          { type: 'juggernaut', count: 6, interval: 4.6, delay: 1.5 },
          { type: 'phase_jumper', count: 14, interval: 1.9, delay: 2.0 },
        ],
        crystals: 4,
        empCells: 2,
      },
      {
        spawns: [
          { type: 'shieldbearer', count: 8, interval: 2.0, delay: 0.5 },
          { type: 'juggernaut', count: 6, interval: 4.4, delay: 1.5 },
          { type: 'medic', count: 6, interval: 3.8, delay: 3.0 },
          { type: 'sniper', count: 7, interval: 3.9, delay: 3.5 },
        ],
        crystals: 4,
        empCells: 3,
        repairPods: 1,
      },
    ],
  },
  {
    id: '7-4',
    index: 27,
    sectorId: 7,
    numberInSector: 4,
    name: 'Гелиос-Титан',
    objectiveType: 'defeat_boss',
    objectiveLabel: 'Победить Гелиоса-Титана',
    targetCount: 1,
    bossType: 'boss_helios',
    crystalRewardFirst: 470,
    crystalRewardReplay: 145,
    briefing:
      'В центре короны стоит Гелиос-Титан — термоядерный осадный гигант. Пройдите три волны его гвардии, сдерживайте Джаггернаутов и Снайперов «Стазис-штормом» и обрушьте титана.',
    bossIntroLine: 'Гелиос-Титан разжигает корону! Сбивайте его Снайперов и следите за телеграфией!',
    waves: [
      {
        spawns: [
          { type: 'juggernaut', count: 5, interval: 5.0, delay: 1.0 },
          { type: 'carrier', count: 5, interval: 5.4, delay: 2.0 },
          { type: 'phase_jumper', count: 14, interval: 1.9, delay: 0.6 },
        ],
        crystals: 3,
        empCells: 2,
      },
      {
        spawns: [
          { type: 'sniper', count: 8, interval: 3.8, delay: 1.2 },
          { type: 'shieldbearer', count: 11, interval: 2.2, delay: 0.6 },
          { type: 'medic', count: 6, interval: 3.9, delay: 3.0 },
          { type: 'sapper', count: 12, interval: 2.1, delay: 3.5 },
        ],
        crystals: 3,
        repairPods: 1,
      },
      {
        spawns: [
          { type: 'juggernaut', count: 7, interval: 4.5, delay: 1.0 },
          { type: 'carrier', count: 6, interval: 5.0, delay: 2.0 },
          { type: 'medic', count: 6, interval: 3.8, delay: 3.0 },
          { type: 'sniper', count: 7, interval: 4.0, delay: 3.5 },
        ],
        crystals: 4,
        empCells: 3,
        repairPods: 1,
      },
      {
        spawns: [
          { type: 'boss_helios', count: 1, interval: 1, lanes: [1] },
          { type: 'juggernaut', count: 6, interval: 11.5, delay: 7.0 },
          { type: 'sniper', count: 7, interval: 9.5, delay: 8.5 },
          { type: 'carrier', count: 4, interval: 12.5, delay: 10.0 },
          { type: 'medic', count: 5, interval: 10.5, delay: 11.0 },
        ],
        crystals: 5,
        empCells: 3,
        repairPods: 2,
      },
    ],
  },

  // ==================== SECTOR 8 (НЕКСУС БЕСКОНЕЧНОСТИ, 4 MISSIONS) ====================
  {
    id: '8-1',
    index: 28,
    sectorId: 8,
    numberInSector: 1,
    name: 'Предел матрицы',
    objectiveType: 'survive_waves',
    objectiveLabel: 'Выдержать 8 волн Нексуса',
    targetCount: 8,
    crystalRewardFirst: 430,
    crystalRewardReplay: 130,
    briefing:
      'Мы в Нексусе Бесконечности — последнем оплоте Роя. Квантовый резонанс периодически даёт выстрелам +1 рикошет и +25% крита, но ускоряет врагов на 15%.',
    waves: [
      {
        spawns: [
          { type: 'scout', count: 42, interval: 0.65, delay: 0.4 },
          { type: 'phase_jumper', count: 14, interval: 1.9, delay: 1.5 },
          { type: 'sniper', count: 7, interval: 4.0, delay: 3.0 },
        ],
        crystals: 3,
        empCells: 2,
        iskraHint: 'Во время Квантового резонанса выстрелы получают дополнительный рикошет и +25% крита!',
      },
      {
        spawns: [
          { type: 'carrier', count: 7, interval: 4.8, delay: 1.0 },
          { type: 'shieldbearer', count: 12, interval: 2.1, delay: 0.6 },
          { type: 'medic', count: 6, interval: 3.9, delay: 3.0 },
        ],
        crystals: 3,
        repairPods: 1,
      },
      {
        spawns: [
          { type: 'juggernaut', count: 7, interval: 4.5, delay: 1.0 },
          { type: 'sapper', count: 15, interval: 1.85, delay: 2.0 },
          { type: 'sniper', count: 8, interval: 3.8, delay: 3.0 },
        ],
        crystals: 3,
        empCells: 2,
      },
      {
        spawns: [
          { type: 'phase_jumper', count: 16, interval: 1.75, delay: 0.5 },
          { type: 'carrier', count: 7, interval: 4.8, delay: 2.0 },
          { type: 'medic', count: 7, interval: 3.7, delay: 3.0 },
          { type: 'shieldbearer', count: 11, interval: 2.1, delay: 3.5 },
        ],
        crystals: 4,
        empCells: 2,
        repairPods: 1,
      },
      {
        spawns: [
          { type: 'juggernaut', count: 8, interval: 4.2, delay: 1.0 },
          { type: 'sniper', count: 8, interval: 3.7, delay: 2.0 },
          { type: 'sapper', count: 16, interval: 1.75, delay: 3.0 },
          { type: 'scout', count: 44, interval: 0.6, delay: 0.8 },
        ],
        crystals: 4,
        empCells: 3,
      },
      {
        spawns: [
          { type: 'carrier', count: 8, interval: 4.5, delay: 1.0 },
          { type: 'juggernaut', count: 7, interval: 4.4, delay: 2.0 },
          { type: 'medic', count: 8, interval: 3.5, delay: 3.0 },
          { type: 'phase_jumper', count: 16, interval: 1.7, delay: 1.5 },
        ],
        crystals: 4,
        repairPods: 1,
      },
      {
        spawns: [
          { type: 'juggernaut', count: 8, interval: 4.1, delay: 1.0 },
          { type: 'shieldbearer', count: 13, interval: 1.95, delay: 0.6 },
          { type: 'sniper', count: 9, interval: 3.5, delay: 2.5 },
          { type: 'sapper', count: 16, interval: 1.7, delay: 3.5 },
        ],
        crystals: 4,
        empCells: 3,
      },
      {
        spawns: [
          { type: 'juggernaut', count: 9, interval: 3.9, delay: 1.0 },
          { type: 'carrier', count: 8, interval: 4.4, delay: 1.5 },
          { type: 'sniper', count: 9, interval: 3.5, delay: 2.5 },
          { type: 'sapper', count: 18, interval: 1.65, delay: 3.0 },
          { type: 'medic', count: 8, interval: 3.5, delay: 3.5 },
        ],
        crystals: 5,
        empCells: 3,
        repairPods: 2,
      },
    ],
  },
  {
    id: '8-2',
    index: 29,
    sectorId: 8,
    numberInSector: 2,
    name: 'Сбор сингулярности',
    objectiveType: 'collect_crystals',
    objectiveLabel: 'Разбить 10 энергокристаллов и выжить',
    targetCount: 10,
    crystalRewardFirst: 460,
    crystalRewardReplay: 140,
    briefing:
      'Для взлома врат Омега-Конструкта необходимо разрушить 10 квантовых энергокристаллов под огнём пяти тяжёлых волн Нексуса.',
    waves: [
      {
        spawns: [
          { type: 'scout', count: 40, interval: 0.65, delay: 0.4 },
          { type: 'shieldbearer', count: 11, interval: 2.2, delay: 1.2 },
          { type: 'sniper', count: 7, interval: 4.0, delay: 2.5 },
        ],
        crystals: 3,
        empCells: 2,
      },
      {
        spawns: [
          { type: 'carrier', count: 7, interval: 4.8, delay: 1.2 },
          { type: 'juggernaut', count: 6, interval: 4.6, delay: 2.0 },
          { type: 'medic', count: 6, interval: 3.8, delay: 3.0 },
        ],
        crystals: 3,
        repairPods: 1,
      },
      {
        spawns: [
          { type: 'phase_jumper', count: 16, interval: 1.75, delay: 0.6 },
          { type: 'sapper', count: 15, interval: 1.85, delay: 2.0 },
          { type: 'sniper', count: 8, interval: 3.7, delay: 3.0 },
        ],
        crystals: 3,
        empCells: 2,
      },
      {
        spawns: [
          { type: 'juggernaut', count: 8, interval: 4.2, delay: 1.0 },
          { type: 'carrier', count: 7, interval: 4.7, delay: 2.0 },
          { type: 'medic', count: 7, interval: 3.6, delay: 3.0 },
          { type: 'shieldbearer', count: 12, interval: 2.0, delay: 3.5 },
        ],
        crystals: 3,
        empCells: 3,
        repairPods: 1,
      },
      {
        spawns: [
          { type: 'juggernaut', count: 9, interval: 3.9, delay: 1.0 },
          { type: 'carrier', count: 8, interval: 4.4, delay: 2.0 },
          { type: 'sapper', count: 16, interval: 1.7, delay: 3.0 },
          { type: 'sniper', count: 9, interval: 3.5, delay: 3.5 },
        ],
        crystals: 4,
        empCells: 3,
        repairPods: 1,
      },
    ],
  },
  {
    id: '8-3',
    index: 30,
    sectorId: 8,
    numberInSector: 3,
    name: 'Гвардия Нексуса',
    objectiveType: 'timed_elimination',
    objectiveLabel: 'Уничтожить 66 элитных врагов за 225 сек.',
    targetCount: 66,
    timeLimitSec: 225,
    crystalRewardFirst: 500,
    crystalRewardReplay: 150,
    briefing:
      'Врата центрального ядра закроются через 225 секунд. Сокрушите 66 элитных машин гвардии Нексуса, ловя окна Квантового резонанса для массовых критов и рикошетов.',
    waves: [
      {
        spawns: [
          { type: 'phase_jumper', count: 8, interval: 1.85, delay: 0.5, elite: true },
          { type: 'shieldbearer', count: 7, interval: 2.1, delay: 1.0, elite: true },
          { type: 'sniper', count: 5, interval: 3.7, delay: 2.0, elite: true },
          { type: 'juggernaut', count: 3, interval: 5.0, delay: 3.0, elite: true },
        ],
        crystals: 3,
        empCells: 2,
      },
      {
        spawns: [
          { type: 'carrier', count: 5, interval: 5.0, delay: 1.0, elite: true },
          { type: 'sapper', count: 8, interval: 1.9, delay: 1.5, elite: true },
          { type: 'medic', count: 5, interval: 3.8, delay: 2.5, elite: true },
          { type: 'juggernaut', count: 4, interval: 4.6, delay: 3.5, elite: true },
        ],
        crystals: 4,
        empCells: 3,
        repairPods: 1,
      },
      {
        spawns: [
          { type: 'juggernaut', count: 5, interval: 4.4, delay: 1.0, elite: true },
          { type: 'sniper', count: 6, interval: 3.6, delay: 1.8, elite: true },
          { type: 'phase_jumper', count: 6, interval: 1.8, delay: 1.2, elite: true },
          { type: 'shieldbearer', count: 4, interval: 2.4, delay: 2.5, elite: true },
        ],
        crystals: 4,
        empCells: 3,
      },
    ],
  },
  {
    id: '8-4',
    index: 31,
    sectorId: 8,
    numberInSector: 4,
    name: 'Омега-Конструкт',
    objectiveType: 'defeat_boss',
    objectiveLabel: 'Уничтожить Омега-Конструкт',
    targetCount: 1,
    bossType: 'boss_omega',
    crystalRewardFirst: 650,
    crystalRewardReplay: 200,
    briefing:
      'Абсолютный финал кампании, командир. Перед нами истинное ядро всего Роя — Омега-Конструкт. Выдержите три ураганные волны охраны и сокрушите его двухфазную форму раз и навсегда!',
    bossIntroLine: 'Омега-Конструкт активирован! Все контуры «Бастиона» и «Стазис-шторм» — в бой!',
    bossPhaseTwoLine: 'Омега-Конструкт перегружен! Фаза II — двойные квантовые лучи и массовый призыв!',
    waves: [
      {
        spawns: [
          { type: 'juggernaut', count: 6, interval: 4.6, delay: 1.0 },
          { type: 'carrier', count: 6, interval: 4.8, delay: 1.8 },
          { type: 'phase_jumper', count: 16, interval: 1.75, delay: 0.5 },
        ],
        crystals: 3,
        empCells: 2,
      },
      {
        spawns: [
          { type: 'sniper', count: 9, interval: 3.6, delay: 1.2 },
          { type: 'shieldbearer', count: 13, interval: 2.0, delay: 0.6 },
          { type: 'medic', count: 7, interval: 3.6, delay: 2.8 },
          { type: 'sapper', count: 15, interval: 1.85, delay: 3.2 },
        ],
        crystals: 4,
        repairPods: 1,
      },
      {
        spawns: [
          { type: 'juggernaut', count: 8, interval: 4.1, delay: 1.0 },
          { type: 'carrier', count: 7, interval: 4.6, delay: 1.8 },
          { type: 'medic', count: 7, interval: 3.6, delay: 2.8 },
          { type: 'sniper', count: 8, interval: 3.7, delay: 3.2 },
        ],
        crystals: 4,
        empCells: 3,
        repairPods: 2,
      },
      {
        spawns: [
          { type: 'boss_omega', count: 1, interval: 1, lanes: [1] },
          { type: 'carrier', count: 5, interval: 11.5, delay: 5.5 },
          { type: 'sniper', count: 8, interval: 9.0, delay: 7.5 },
          { type: 'juggernaut', count: 6, interval: 11.5, delay: 9.5 },
          { type: 'medic', count: 6, interval: 10.0, delay: 11.0 },
        ],
        crystals: 6,
        empCells: 4,
        repairPods: 2,
      },
    ],
  },
];

function normalizeBossMissionWaves(mission: MissionConfig): MissionConfig {
  if (mission.objectiveType !== 'defeat_boss' || mission.waves.length === 0) {
    return mission;
  }

  const bossWaveIdx = mission.waves.findIndex((w) =>
    w.spawns.some((s) => s.type.startsWith('boss_'))
  );
  const resolvedBossIdx = bossWaveIdx >= 0 ? bossWaveIdx : mission.waves.length - 1;
  const rawBossWave = mission.waves[resolvedBossIdx];
  const rawPreWaves = mission.waves.slice(0, resolvedBossIdx);

  // 2 dense pre-boss waves in early sectors (1–20) and 3 dense pre-boss waves in sectors 21–100
  const targetWaveCount =
    mission.sectorId >= 21
      ? PRE_BOSS_WAVE_CONFIG.maxWarmUpWaves
      : PRE_BOSS_WAVE_CONFIG.minWarmUpWaves;

  let selectedPreWaves: WaveConfig[];
  if (rawPreWaves.length >= targetWaveCount) {
    if (targetWaveCount === 2) {
      selectedPreWaves = [rawPreWaves[0], rawPreWaves[rawPreWaves.length - 1]];
    } else {
      const midIdx = Math.floor(rawPreWaves.length / 2);
      selectedPreWaves = [rawPreWaves[0], rawPreWaves[midIdx], rawPreWaves[rawPreWaves.length - 1]];
    }
  } else if (rawPreWaves.length === 2 && targetWaveCount === 3) {
    // Synthesize a rich middle wave combining enemy types from both pre-waves
    const combinedSpawns: WaveSpawnEntry[] = [
      ...rawPreWaves[0].spawns.slice(0, 2).map((s) => ({ ...s })),
      ...rawPreWaves[1].spawns.slice(0, 2).map((s) => ({ ...s })),
    ];
    selectedPreWaves = [
      rawPreWaves[0],
      {
        spawns: combinedSpawns.length > 0 ? combinedSpawns : rawPreWaves[1].spawns.map((s) => ({ ...s })),
        crystals: Math.max(1, rawPreWaves[0].crystals ?? 2),
        empCells: rawPreWaves[1].empCells ?? 1,
      },
      rawPreWaves[1],
    ];
  } else if (rawPreWaves.length === 1) {
    selectedPreWaves = Array.from({ length: targetWaveCount }, () => ({
      ...rawPreWaves[0],
      spawns: rawPreWaves[0].spawns.map((s) => ({ ...s })),
    }));
  } else {
    selectedPreWaves = [
      { spawns: [{ type: 'scout', count: 12, interval: 0.8 }, { type: 'shieldbearer', count: 8, interval: 1.3, delay: 1.2 }], crystals: 2 },
      { spawns: [{ type: 'phase_jumper', count: 12, interval: 0.8 }, { type: 'sniper', count: 8, interval: 1.35, delay: 1.4 }], crystals: 2, empCells: 1 },
    ];
    if (targetWaveCount === 3) {
      selectedPreWaves.push({
        spawns: [{ type: 'scout', count: 10, interval: 0.75 }, { type: 'breaker', count: 6, interval: 1.4, delay: 1.4 }],
        crystals: 2,
      });
    }
  }

  // Target total pre-boss warm-up enemies strictly within 42..55 (+45–55% over previous 26..34)
  const sectorProgress = Math.max(0, Math.min(1, (mission.sectorId - 1) / 99));
  const targetWarmUpTotal = Math.min(
    PRE_BOSS_WAVE_CONFIG.maxWarmUpEnemies,
    Math.max(
      PRE_BOSS_WAVE_CONFIG.minWarmUpEnemies,
      Math.round(
        PRE_BOSS_WAVE_CONFIG.minWarmUpEnemies +
          sectorProgress * (PRE_BOSS_WAVE_CONFIG.maxWarmUpEnemies - PRE_BOSS_WAVE_CONFIG.minWarmUpEnemies)
      )
    )
  );
  const waveTargets: number[] =
    selectedPreWaves.length === 3
      ? (() => {
          const w1 = Math.floor(targetWarmUpTotal * 0.3);
          const w2 = Math.floor(targetWarmUpTotal * 0.33);
          return [w1, w2, targetWarmUpTotal - w1 - w2];
        })()
      : (() => {
          const w1 = Math.floor(targetWarmUpTotal * 0.46);
          return [w1, targetWarmUpTotal - w1];
        })();

  const spawnIntervalMult = PRE_BOSS_WAVE_CONFIG.preBossSpawnIntervalMult;

  const normalizedPreWaves: WaveConfig[] = selectedPreWaves.map((w, idx) => {
    const nonBossSpawns = w.spawns.filter((s) => !s.type.startsWith('boss_'));
    const rawSum = nonBossSpawns.reduce((acc, s) => acc + Math.max(1, s.count), 0);
    const waveGoal = waveTargets[idx];

    if (nonBossSpawns.length === 0) {
      return {
        ...w,
        spawns: [{ type: 'scout', count: waveGoal, interval: 0.78, delay: 0.45 }],
      };
    }

    const scaledCounts = nonBossSpawns.map((s) =>
      Math.max(1, Math.round((Math.max(1, s.count) / Math.max(1, rawSum)) * waveGoal))
    );
    let currentSum = scaledCounts.reduce((acc, c) => acc + c, 0);
    // Adjust largest/first buckets so exact sum equals waveGoal
    let guard = 0;
    while (currentSum !== waveGoal && guard < 80) {
      guard += 1;
      if (currentSum > waveGoal) {
        let maxIdx = 0;
        for (let i = 1; i < scaledCounts.length; i++) {
          if (scaledCounts[i] > scaledCounts[maxIdx]) maxIdx = i;
        }
        if (scaledCounts[maxIdx] <= 1) break;
        scaledCounts[maxIdx] -= 1;
        currentSum -= 1;
      } else {
        const addIdx = guard % scaledCounts.length;
        scaledCounts[addIdx] += 1;
        currentSum += 1;
      }
    }

    return {
      ...w,
      spawns: nonBossSpawns.map((s, si) => ({
        ...s,
        count: scaledCounts[si],
        interval: Math.max(0.54, Number((s.interval * spawnIntervalMult).toFixed(2))),
      })),
    };
  });

  // Boss wave: keep Boss entry untouched and cap non-boss escorts to <= 4 units
  const bossEntries = rawBossWave.spawns.filter((s) => s.type.startsWith('boss_'));
  const rawEscorts = rawBossWave.spawns.filter((s) => !s.type.startsWith('boss_'));
  const keptEscorts: WaveSpawnEntry[] = [];
  let escortBudget = PRE_BOSS_WAVE_CONFIG.maxBossWaveEscort;
  for (const esc of rawEscorts) {
    if (escortBudget <= 0) break;
    const take = Math.min(2, escortBudget, Math.max(1, esc.count));
    keptEscorts.push({
      ...esc,
      count: take,
      interval: Math.max(4.8, Number(esc.interval.toFixed(2))),
      delay: Math.max(4.5, esc.delay ?? 5.0),
    });
    escortBudget -= take;
  }

  const normalizedBossWave: WaveConfig = {
    ...rawBossWave,
    spawns: [...bossEntries, ...keptEscorts],
  };

  return {
    ...mission,
    waves: [...normalizedPreWaves, normalizedBossWave],
  };
}

const BASE_MISSIONS_SCALED: MissionConfig[] = RAW_MISSIONS.map((m) => {
  const scaledFirst = Math.max(20, Math.round(m.crystalRewardFirst * 0.65));
  const scaledReplay = Math.max(8, Math.round(m.crystalRewardReplay * 0.65));
  const briefing =
    m.id === '8-4'
      ? 'Переломный рубеж Акта I: впервые в кампании поле расширяется до 4 тактических линий! Пробейтесь через плотные волны охраны, перегруппируйтесь и сокрушите Омега-Конструкт!'
      : m.briefing;

  if (m.sectorId >= 7 || m.objectiveType === 'defeat_boss') {
    return {
      ...m,
      briefing,
      crystalRewardFirst: scaledFirst,
      crystalRewardReplay: scaledReplay,
    };
  }

  const waves = m.waves.map((w) => ({
    ...w,
    spawns: w.spawns.map((s) => {
      if (s.type.startsWith('boss_')) return s;
      const boostedCount = Math.max(s.count, Math.round(s.count * 1.15));
      const tightenedInterval = Number(Math.max(0.45, s.interval * 0.95).toFixed(2));
      return {
        ...s,
        count: boostedCount,
        interval: tightenedInterval,
      };
    }),
  }));

  if (m.objectiveType === 'timed_elimination') {
    const totalElites = waves.reduce(
      (acc, w) =>
        acc +
        w.spawns.reduce((wAcc, s) => wAcc + (s.elite ? s.count : 0), 0),
      0
    );
    return {
      ...m,
      briefing,
      waves,
      crystalRewardFirst: scaledFirst,
      crystalRewardReplay: scaledReplay,
      targetCount: totalElites,
      objectiveLabel: `Уничтожить ${totalElites} элитных врагов за ${m.timeLimitSec} сек.`,
    };
  }

  return {
    ...m,
    briefing,
    waves,
    crystalRewardFirst: scaledFirst,
    crystalRewardReplay: scaledReplay,
  };
});

function normalizeRegularMissionWaves(mission: MissionConfig): MissionConfig {
  if (mission.objectiveType === 'defeat_boss' || mission.waves.length === 0) {
    return mission;
  }

  const laneCount = mission.laneCount ?? getCampaignMissionLaneCount(mission.sectorId, false);
  const minPerWave =
    laneCount === 4
      ? REGULAR_WAVE_PACING.minEnemiesPerWave4Lane
      : REGULAR_WAVE_PACING.minEnemiesPerWave3Lane;
  const maxPerWave =
    laneCount === 4
      ? REGULAR_WAVE_PACING.maxEnemiesPerWave4Lane
      : REGULAR_WAVE_PACING.maxEnemiesPerWave3Lane;

  // 1. В 1-м уровне каждого сектора — строго 4 волны и 1 цель «Пройти 4 волны»;
  // для прочих обычных уровней — 4–5 волн.
  const isFirstLevelInSector = mission.numberInSector === 1;
  let workingWaves: WaveConfig[] = mission.waves.map((w) => ({
    ...w,
    spawns: w.spawns.map((s) => ({ ...s })),
  }));

  const targetMinWaves = isFirstLevelInSector ? 4 : REGULAR_WAVE_PACING.minWavesPerMission;
  const targetMaxWaves = isFirstLevelInSector ? 4 : REGULAR_WAVE_PACING.maxWavesPerMission;

  while (workingWaves.length < targetMinWaves) {
    const src = workingWaves[workingWaves.length - 1];
    workingWaves.push({
      ...src,
      iskraHint: undefined,
      spawns: src.spawns.map((s) => ({
        ...s,
        count: Math.max(1, Math.round(s.count * 1.12)),
      })),
    });
  }

  if (workingWaves.length > targetMaxWaves) {
    const lastWave = workingWaves[workingWaves.length - 1];
    workingWaves = isFirstLevelInSector
      ? [workingWaves[0], workingWaves[1], workingWaves[2], lastWave]
      : [
          workingWaves[0],
          workingWaves[1],
          workingWaves[2],
          workingWaves[3],
          lastWave,
        ];
  }

  const totalWaves = workingWaves.length;

  // 2. Balance enemy count per wave into the smooth echelon sweet spot (16-26 on 3L, 18-28 on 4L)
  const normalizedWaves: WaveConfig[] = workingWaves.map((w, wIdx) => {
    const nonBossSpawns = w.spawns.filter((s) => !s.type.startsWith('boss_'));
    if (nonBossSpawns.length === 0) return w;

    const rawSum = nonBossSpawns.reduce((acc, s) => acc + Math.max(1, s.count), 0);
    const waveProgress = totalWaves > 1 ? wIdx / (totalWaves - 1) : 0;
    // Escalate gently across the 4-5 waves of the level
    const idealWaveTarget = Math.round(
      minPerWave + waveProgress * (maxPerWave - minPerWave - 1) + Math.min(2, Math.floor(mission.sectorId / 25))
    );
    const desiredTotal = Math.max(minPerWave, Math.min(maxPerWave, Math.max(rawSum, idealWaveTarget)));
    const clampedTarget =
      rawSum > maxPerWave ? maxPerWave : desiredTotal;

    const scaledCounts = nonBossSpawns.map((s) =>
      Math.max(1, Math.round((Math.max(1, s.count) / Math.max(1, rawSum)) * clampedTarget))
    );
    let currentSum = scaledCounts.reduce((acc, c) => acc + c, 0);
    let guard = 0;
    while (currentSum !== clampedTarget && guard < 80) {
      guard += 1;
      if (currentSum > clampedTarget) {
        let maxIdx = 0;
        for (let i = 1; i < scaledCounts.length; i++) {
          if (scaledCounts[i] > scaledCounts[maxIdx]) maxIdx = i;
        }
        if (scaledCounts[maxIdx] <= 1) break;
        scaledCounts[maxIdx] -= 1;
        currentSum -= 1;
      } else {
        const addIdx = guard % scaledCounts.length;
        scaledCounts[addIdx] += 1;
        currentSum += 1;
      }
    }

    return {
      ...w,
      spawns: nonBossSpawns.map((s, si) => ({
        ...s,
        count: scaledCounts[si],
        interval: Math.max(0.68, Number(s.interval.toFixed(2))),
      })),
    };
  });

  // 3. Synchronize objective targets & apply +30% timer cushion on timed regular missions
  if (isFirstLevelInSector) {
    return {
      ...mission,
      waves: normalizedWaves,
      objectiveType: 'survive_waves',
      targetCount: 4,
      timeLimitSec: undefined,
      objectiveLabel: 'Пройти 4 волны',
    };
  }

  let targetCount = mission.targetCount;
  let timeLimitSec = mission.timeLimitSec;
  let objectiveLabel = mission.objectiveLabel;

  if (timeLimitSec !== undefined) {
    timeLimitSec = Math.ceil(timeLimitSec * REGULAR_WAVE_PACING.timedLimitMultiplier);
    objectiveLabel = objectiveLabel.replace(/(\d+)\s*(с|сек\.?)/i, `${timeLimitSec}с`);
  }

  if (mission.objectiveType === 'survive_waves') {
    targetCount = normalizedWaves.length;
    if (/^\s*(Удержать|Выдержите)\s+\d+/i.test(objectiveLabel)) {
      const word = normalizedWaves.length === 4 ? 'волны' : 'волн';
      objectiveLabel = objectiveLabel.replace(/\d+\s+волн[ыа]?/i, `${normalizedWaves.length} ${word}`);
    }
  } else if (mission.objectiveType === 'destroy_shieldbearers') {
    const totalSB = normalizedWaves.reduce(
      (acc, w) =>
        acc +
        w.spawns.reduce((wa, s) => wa + (s.type === 'shieldbearer' ? s.count : 0), 0),
      0
    );
    if (totalSB > 0 && targetCount > totalSB) {
      targetCount = totalSB;
      objectiveLabel = objectiveLabel.replace(/\d+/, `${targetCount}`);
    }
  } else if (mission.objectiveType === 'destroy_medics') {
    const totalMed = normalizedWaves.reduce(
      (acc, w) =>
        acc +
        w.spawns.reduce((wa, s) => wa + (s.type === 'medic' ? s.count : 0), 0),
      0
    );
    if (totalMed > 0 && targetCount > totalMed) {
      targetCount = totalMed;
      objectiveLabel = objectiveLabel.replace(/\d+/, `${targetCount}`);
    }
  } else if (mission.objectiveType === 'timed_elimination') {
    const tracksElites = objectiveLabel.includes('элит');
    const available = normalizedWaves.reduce(
      (acc, w) =>
        acc +
        w.spawns.reduce((wa, s) => wa + (!tracksElites || s.elite ? s.count : 0), 0),
      0
    );
    if (available > 0 && targetCount > available) {
      targetCount = Math.max(10, available - 2);
      objectiveLabel = objectiveLabel.replace(/\d+/, `${targetCount}`);
    }
  }

  return {
    ...mission,
    waves: normalizedWaves,
    targetCount,
    timeLimitSec,
    objectiveLabel,
  };
}

/**
 * Нормализация предбоссовых уровней с Мини-боссом:
 * - Единая строгая цель `defeat_miniboss` («Цель: Уничтожить мини-босса»), без таймера;
 * - 2 короткие разогревочные волны в Акте I (Секторы 1–10) или 3 короткие разогревочные волны
 *   в Актах II–VI (Секторы 11–60) + финальная волна выхода Мини-босса с лёгким эскортом.
 */
function normalizeMiniBossMissionWaves(mission: MissionConfig): MissionConfig {
  const warmupCount = mission.sectorId <= 10 ? 2 : 3;
  const sourceWaves = mission.waves.length > 0 ? mission.waves : [];
  const laneCount = mission.laneCount === 4 ? 4 : 3;

  const sanitizeSpawns = (
    spawns: WaveSpawnEntry[],
    targetTotal: number,
    isEscortWave: boolean
  ): WaveSpawnEntry[] => {
    const clean = spawns
      .filter((s) => !s.type.startsWith('boss_'))
      .map((s) => ({ ...s, count: Math.max(1, s.count) }));
    const basePool: WaveSpawnEntry[] =
      clean.length > 0
        ? clean
        : [{ type: 'scout', count: targetTotal, interval: isEscortWave ? 1.8 : 1.0 }];

    const sum = basePool.reduce((acc, s) => acc + s.count, 0) || 1;
    const scaled = basePool.map((s) => Math.max(1, Math.round((s.count / sum) * targetTotal)));
    let cur = scaled.reduce((a, b) => a + b, 0);
    let guard = 0;
    while (cur !== targetTotal && guard < 120) {
      guard += 1;
      if (cur > targetTotal) {
        let maxIdx = 0;
        for (let i = 1; i < scaled.length; i++) {
          if (scaled[i] > scaled[maxIdx]) maxIdx = i;
        }
        if (scaled[maxIdx] <= 1) break;
        scaled[maxIdx] -= 1;
        cur -= 1;
      } else {
        scaled[guard % scaled.length] += 1;
        cur += 1;
      }
    }

    return basePool.map((s, idx) => ({
      ...s,
      count: scaled[idx],
      interval: isEscortWave
        ? Math.max(1.5, Number((s.interval * 1.35).toFixed(2)))
        : Math.max(0.75, Number(s.interval.toFixed(2))),
      delay: isEscortWave ? Math.max(1.4, (s.delay ?? 0) + idx * 0.8) : s.delay,
    }));
  };

  const warmupWaves: WaveConfig[] = [];
  for (let i = 0; i < warmupCount; i++) {
    const src = sourceWaves[i % Math.max(1, sourceWaves.length)] ?? { spawns: [] };
    const perWaveCount = laneCount === 4 ? 12 + i * 2 : 10 + i * 2;
    warmupWaves.push({
      ...src,
      spawns: sanitizeSpawns(src.spawns, perWaveCount, false),
    });
  }

  const lastSrc = sourceWaves[sourceWaves.length - 1] ?? { spawns: [] };
  const escortCount = laneCount === 4 ? 6 : 5;
  const miniBossWave: WaveConfig = {
    ...lastSrc,
    spawns: sanitizeSpawns(lastSrc.spawns, escortCount, true),
    iskraHint: undefined,
  };

  return {
    ...mission,
    objectiveType: 'defeat_miniboss',
    objectiveLabel: 'Цель: Уничтожить мини-босса',
    targetCount: 1,
    timeLimitSec: undefined,
    waves: [...warmupWaves, miniBossWave],
  };
}

const RAW_CAMPAIGN_MISSIONS: MissionConfig[] = [
  ...BASE_MISSIONS_SCALED,
  ...EXPANSION_MISSIONS,
  ...ACT2_MISSIONS,
  ...ACT3_MISSIONS,
  ...ACT4_MISSIONS,
  ...ACT7TO10_MISSIONS,
];

// Normalize every sector across all Acts (1–10) to strictly 4 levels:
// Level 1: normal, Level 2: normal, Level 3: pre-boss (defeat_miniboss), Level 4: sector Boss.
const FOUR_LEVEL_MISSIONS: MissionConfig[] = (() => {
  const bySector = new Map<number, MissionConfig[]>();
  for (const m of RAW_CAMPAIGN_MISSIONS) {
    const list = bySector.get(m.sectorId) ?? [];
    list.push(m);
    bySector.set(m.sectorId, list);
  }
  const result: MissionConfig[] = [];
  const sectorIds = Array.from(bySector.keys()).sort((a, b) => a - b);
  for (const sectorId of sectorIds) {
    const list = bySector.get(sectorId)!.sort((a, b) => a.numberInSector - b.numberInSector);
    const picked =
      list.length >= 5
        ? [list[0], list[1], list[list.length - 2], list[list.length - 1]]
        : list.slice(0, 4);
    picked.forEach((m, i) => {
      const numInSector = (i + 1) as 1 | 2 | 3 | 4;
      result.push({
        ...m,
        id: `${sectorId}-${numInSector}`,
        numberInSector: numInSector,
      });
    });
  }
  return result;
})();

const CRYSTAL_START_REWARD = Math.round(50 * 1.3); // +30% base (65)
const CRYSTAL_STEP_PER_LEVEL = 3; // +3 crystals per global level

const BLITZ_HEAVY_AND_SAPPER_SET = new Set<EnemyType>([
  'shieldbearer',
  'juggernaut',
  'sniper',
  'sapper',
  'carrier',
  'breaker',
  'commander',
  'mortar',
  'incubator',
  'volatile',
  'nexus_guard',
  'brood_queen',
  'rift_colossus',
  'null_paladin',
  'entropy_sentinel',
  'cosmic_juggernaut',
  'mirror',
  'reflector',
  'shield_proj',
  'jammer',
]);

/**
 * Превращает каждый 2-й уровень каждого сектора в режим «⚡ Блиц-прорыв»:
 * - 1 непрерывная быстрая волна на 50–100 мобов со 100% стандартного HP;
 * - ~75%+ лёгких/средних врагов, тяжёлые и сапёры дозированы (<= 1 на 8–10 мобов);
 * - ID миссии и индекс сохраняются на 100% для обратной совместимости сохранений.
 */
function normalizeBlitzBreakthroughMission(mission: MissionConfig): MissionConfig {
  const totalEnemies = getBlitzEnemyCountForSector(mission.sectorId);
  const lightPool: EnemyType[] = [];
  const heavyPool: EnemyType[] = [];
  const seenTypes = new Set<EnemyType>();
  const collectedFieldItems: Partial<Record<FieldObjectKind, number>> = {};

  for (const w of mission.waves) {
    if (w.fieldItems) {
      for (const [k, cnt] of Object.entries(w.fieldItems) as [FieldObjectKind, number][]) {
        if ((cnt || 0) > 0 && !collectedFieldItems[k]) {
          collectedFieldItems[k] = 1;
        }
      }
    }
    for (const sp of w.spawns) {
      if (sp.type.startsWith('boss_') || seenTypes.has(sp.type)) continue;
      seenTypes.add(sp.type);
      if (BLITZ_HEAVY_AND_SAPPER_SET.has(sp.type)) {
        heavyPool.push(sp.type);
      } else {
        lightPool.push(sp.type);
      }
    }
  }

  // Ensure a brisk light/medium core pool so Blitz is never a bullet-sponge slog
  if (lightPool.length === 0) {
    lightPool.push('scout', 'phase_jumper');
  } else if (lightPool.length === 1 && mission.sectorId >= 2) {
    lightPool.push(lightPool[0] === 'scout' ? 'phase_jumper' : 'scout');
  }

  // Ensure late sectors always have a dosed heavy/sapper accent (1 per 8-10 mobs)
  if (heavyPool.length === 0 && mission.sectorId >= 3) {
    if (mission.sectorId >= 61) {
      heavyPool.push('cosmic_juggernaut', 'entropy_sentinel');
    } else if (mission.sectorId >= 21) {
      heavyPool.push('nexus_guard', 'sapper');
    } else {
      heavyPool.push('shieldbearer', 'sapper');
    }
  }

  // Cap heavies & sappers strictly to <= 1 per 8..10 mobs (~10-12% max, >= 85% light/medium)
  const heavyGap = Math.max(
    BLITZ_BREAKTHROUGH_CONFIG.heavyMinGap,
    Math.min(BLITZ_BREAKTHROUGH_CONFIG.heavyMaxGap, mission.sectorId <= 10 ? 9 : 8)
  );
  const heavyTotal =
    heavyPool.length > 0 ? Math.max(1, Math.floor(totalEnemies / heavyGap)) : 0;
  const lightTotal = totalEnemies - heavyTotal;

  const spawns: WaveSpawnEntry[] = [];
  // Distribute light/medium enemies smoothly across the pool
  for (let i = 0; i < lightPool.length; i++) {
    const share = Math.floor(lightTotal / lightPool.length) + (i < lightTotal % lightPool.length ? 1 : 0);
    if (share <= 0) continue;
    spawns.push({
      type: lightPool[i],
      count: share,
      interval: 0.78,
      delay: 0.4 + i * 0.3,
      elite: false,
    });
  }

  // Distribute heavy/sapper enemies carefully (dosed in CombatEngine at <= 1 per 8-10 mobs)
  const activeHeavies = heavyPool.slice(0, Math.min(3, heavyPool.length));
  for (let i = 0; i < activeHeavies.length; i++) {
    const share =
      Math.floor(heavyTotal / activeHeavies.length) +
      (i < heavyTotal % activeHeavies.length ? 1 : 0);
    if (share <= 0) continue;
    spawns.push({
      type: activeHeavies[i],
      count: share,
      interval: 5.5,
      delay: 6.0 + i * 3.5,
      elite: false,
    });
  }

  const singleWave: WaveConfig = {
    spawns,
    crystals: 4,
    empCells: 2,
    repairPods: 2,
    fieldItems: Object.keys(collectedFieldItems).length > 0 ? collectedFieldItems : undefined,
    iskraHint: 'Блиц-прорыв: одна непрерывная волна! Используйте Овердрайв и следите за темпом.',
  };

  return {
    ...mission,
    objectiveType: 'blitz_breakthrough',
    isBlitz: true,
    blitzTotalEnemies: totalEnemies,
    targetCount: totalEnemies,
    timeLimitSec: undefined,
    objectiveLabel: 'Блиц-прорыв · 1 волна',
    briefing: 'Непрерывная быстрая волна. Удержите рубеж, копите боевое золото и усиливайтесь прямо в бою!',
    waves: [singleWave],
  };
}

export const MISSIONS: MissionConfig[] = FOUR_LEVEL_MISSIONS.map((mission, idx) => {
  const isBoss = mission.objectiveType === 'defeat_boss' || mission.numberInSector === 4;
  const isBlitz = !isBoss && mission.numberInSector === 2;
  const isPreBoss = !isBoss && mission.numberInSector === 3;
  const miniBoss = isPreBoss ? getMiniBossForSector(mission.sectorId) : undefined;

  // Global linear crystal progression (+30% start, +3/level, ×2 on sector Boss)
  const normalCrystals = CRYSTAL_START_REWARD + idx * CRYSTAL_STEP_PER_LEVEL;
  const crystalRewardFirst = isBoss ? normalCrystals * 2 : normalCrystals;
  const crystalRewardReplay = Math.max(20, Math.round(crystalRewardFirst * 0.36));

  const withIndexAndLanes: MissionConfig = {
    ...mission,
    index: idx,
    laneCount: getCampaignMissionLaneCount(mission.sectorId, isBoss),
    crystalRewardFirst,
    crystalRewardReplay,
    miniBoss,
  };
  if (withIndexAndLanes.objectiveType === 'defeat_boss') {
    return normalizeBossMissionWaves(withIndexAndLanes);
  }
  if (isBlitz) {
    return normalizeBlitzBreakthroughMission(withIndexAndLanes);
  }
  if (withIndexAndLanes.miniBoss) {
    return normalizeMiniBossMissionWaves(withIndexAndLanes);
  }
  return normalizeRegularMissionWaves(withIndexAndLanes);
});

export const SKILLS_CATALOG: SkillDef[] = [
  {
    id: 'pulse_wave',
    name: 'Импульсная волна',
    branch: 'defense',
    tier: 0,
    shortHint: 'Тир 0 · Все линии · Отброс',
    description: 'Отбрасывает всех врагов назад, срывает разгон и наносит импульсный урон по всему полю.',
    accent: '#2DD4BF',
    baseCooldown: SKILL_COMBAT_PROFILES.pulse_wave.baseCooldown,
    cooldownStep: SKILL_COMBAT_PROFILES.pulse_wave.cooldownStep,
    maxLevel: 7,
    upgradeBaseCost: 35,
    upgradeCostStep: 30,
    upgradeAlloyCost: 10,
    upgradeBonusLabel: '+9.5% мощи за ур. (−откат, +эффект)',
    synthesis: null,
  },
  {
    id: 'orbital_beam',
    name: 'Орбитальный луч',
    branch: 'assault',
    tier: 0,
    shortHint: 'Тир 0 · 1 линия · 100% бронебой',
    description: 'Выжигает активную линию мощным орбитальным лучом, полностью игнорируя броню Щитоносцев.',
    accent: '#F59E0B',
    baseCooldown: SKILL_COMBAT_PROFILES.orbital_beam.baseCooldown,
    cooldownStep: SKILL_COMBAT_PROFILES.orbital_beam.cooldownStep,
    maxLevel: 7,
    upgradeBaseCost: 40,
    upgradeCostStep: 35,
    upgradeAlloyCost: 10,
    upgradeBonusLabel: '+9.5% мощи за ур. (−откат, +урон)',
    synthesis: null,
  },
  {
    id: 'stasis_storm',
    name: 'Стазис-шторм',
    branch: 'control',
    tier: 0,
    shortHint: 'Тир 0 · Все линии · Замедление',
    description: 'Замедляет врагов на всём поле и наносит периодический стазис-урон.',
    accent: '#A78BFA',
    baseCooldown: SKILL_COMBAT_PROFILES.stasis_storm.baseCooldown,
    cooldownStep: SKILL_COMBAT_PROFILES.stasis_storm.cooldownStep,
    maxLevel: 7,
    upgradeBaseCost: 45,
    upgradeCostStep: 35,
    upgradeAlloyCost: 12,
    upgradeBonusLabel: '+9.5% мощи за ур. (−откат, +длит.)',
    synthesis: null,
  },
  {
    id: 'gravity_well',
    name: 'Грави-воронка',
    branch: 'control',
    tier: 2,
    shortHint: '1 линия · Стяжка и уязвимость',
    description:
      'Стягивает врагов на активной линии в одну точку, наносит урон и накладывает уязвимость.',
    accent: '#38BDF8',
    baseCooldown: SKILL_COMBAT_PROFILES.gravity_well.baseCooldown,
    cooldownStep: SKILL_COMBAT_PROFILES.gravity_well.cooldownStep,
    maxLevel: 7,
    upgradeBaseCost: 45,
    upgradeCostStep: 35,
    upgradeAlloyCost: 14,
    upgradeBonusLabel: '+9.5% мощи за ур. (−откат, +эффект)',
    synthesis: {
      labLevel: 2,
      buildingId: 'radar_array',
      buildingLevel: 1,
      alloyCost: 26,
      techDataCost: 14,
    },
  },
  {
    id: 'interceptor_drone',
    name: 'Дрон-перехватчик',
    branch: 'automation',
    tier: 2,
    shortHint: 'Авто-цель · +6% Овердрайв',
    description:
      'Выпускает боевого дрона, который летает между линиями, приоритетно бьёт элиту и кристаллы, заряжая Овердрайв.',
    accent: '#38BDF8',
    baseCooldown: SKILL_COMBAT_PROFILES.interceptor_drone.baseCooldown,
    cooldownStep: SKILL_COMBAT_PROFILES.interceptor_drone.cooldownStep,
    maxLevel: 7,
    upgradeBaseCost: 50,
    upgradeCostStep: 40,
    upgradeAlloyCost: 16,
    upgradeBonusLabel: '+9.5% мощи за ур. (−откат, +урон/длит.)',
    synthesis: {
      labLevel: 2,
      buildingId: 'turret_perimeter',
      buildingLevel: 1,
      alloyCost: 28,
      techDataCost: 16,
    },
  },
  {
    id: 'core_overcharge',
    name: 'Форсаж ядра',
    branch: 'overclock',
    tier: 2,
    shortHint: 'Бафф · +40% Овердрайв',
    description:
      'Даёт +50% шанса крита, +1 к пробитию, ускоряет темп огня и мгновенно заряжает Овердрайв.',
    accent: '#FACC15',
    baseCooldown: SKILL_COMBAT_PROFILES.core_overcharge.baseCooldown,
    cooldownStep: SKILL_COMBAT_PROFILES.core_overcharge.cooldownStep,
    maxLevel: 7,
    upgradeBaseCost: 55,
    upgradeCostStep: 40,
    upgradeAlloyCost: 16,
    upgradeBonusLabel: '+9.5% мощи за ур. (−откат, +эффект)',
    synthesis: {
      labLevel: 3,
      buildingId: 'energy_reactor',
      buildingLevel: 2,
      alloyCost: 38,
      techDataCost: 20,
    },
  },
  ...SKILLS_EXPANSION,
  ...QUANTUM_SKILLS,
];

export {
  computeSkillPowerRating,
  getPreviousBranchSkill,
  getSkillCombatProfile,
  getSkillDurationForLevel,
  getSkillEffectLevelMult,
  getSkillInspectorNumbers,
  getSkillMinCooldownFloor,
  getSkillTierBadgeMeta,
  isDefensiveInvulnSkill,
  isHardControlSkill,
  SKILL_COMBAT_PROFILES,
};

export const SKILLS: Record<
  SkillId,
  SkillDef & {
    hintLabel: string;
  }
> = SKILLS_CATALOG.reduce(
  (acc, def) => {
    acc[def.id] = { ...def, hintLabel: def.shortHint };
    return acc;
  },
  {} as Record<SkillId, SkillDef & { hintLabel: string }>
);

export function getSkillById(id: SkillId): SkillDef {
  return SKILLS_CATALOG.find((s) => s.id === id) || SKILLS_CATALOG[0];
}

export function getSkillCooldownForLevel(def: SkillDef, level: number): number {
  return getSkillCooldownFromProfile(getSkillCombatProfile(def.id), level);
}

export function getSkillUpgradeCost(def: SkillDef, currentLevel: number): number {
  return def.upgradeBaseCost + Math.max(0, currentLevel - 1) * def.upgradeCostStep;
}

export function getSkillUpgradeAlloyCost(def: SkillDef, currentLevel: number): number {
  const base = def.upgradeAlloyCost ?? 10;
  return base + Math.max(0, currentLevel - 1) * 8;
}

export function getSkillSynthesisStatus(
  progress: PlayerProgress,
  def: SkillDef
): {
  unlocked: boolean;
  labMet: boolean;
  buildingMet: boolean;
  alloyMet: boolean;
  techMet: boolean;
  coreMet: boolean;
  canSynthesize: boolean;
} {
  const unlocked = progress.unlockedSkills.includes(def.id);
  if (unlocked || !def.synthesis) {
    return {
      unlocked: true,
      labMet: true,
      buildingMet: true,
      alloyMet: true,
      techMet: true,
      coreMet: true,
      canSynthesize: false,
    };
  }
  const req = def.synthesis;
  const labLv = progress.base?.buildings.synthesis_lab || 1;
  const bLv = progress.base?.buildings[req.buildingId] || 0;
  const labMet = labLv >= req.labLevel;
  const buildingMet = bLv >= req.buildingLevel;
  const alloyMet = (progress.alloy || 0) >= req.alloyCost;
  const techMet = (progress.techData || 0) >= req.techDataCost;
  const coreMet = (progress.swarmCores || 0) >= (req.swarmCoreCost || 0);
  return {
    unlocked: false,
    labMet,
    buildingMet,
    alloyMet,
    techMet,
    coreMet,
    canSynthesize: labMet && buildingMet && alloyMet && techMet && coreMet,
  };
}

export function getContractMetricValue(progress: PlayerProgress, metric: ContractMetric): number {
  if (metric === 'interceptKills') return progress.stats.totalInterceptKills || 0;
  if (metric === 'crystalsBroken') return progress.stats.totalCrystalsDestroyed || 0;
  return progress.stats.flawlessWinsCount || 0;
}

export const ROGUELITE_UPGRADES: RogueliteUpgrade[] = [
  {
    id: 'ricochet',
    name: 'Рикошет',
    description: 'Выстрелы отскакивают в соседнюю цель на 60% урона (+1 отскок).',
    tag: 'Оружие',
    maxStacks: 4,
    icon: 'ricochet',
  },
  {
    id: 'crit',
    name: 'Крит +15%',
    description: 'Повышает шанс критического удара на 15% (двойной урон).',
    tag: 'Точность',
    maxStacks: 5,
    icon: 'crit',
  },
  {
    id: 'slow',
    name: 'Замедление',
    description: 'Попадания замедляют движение врагов на 25% на 2 сек.',
    tag: 'Контроль',
    maxStacks: 3,
    icon: 'slow',
  },
  {
    id: 'turret',
    name: 'Авто-турель на линию',
    description: 'Устанавливает автономную турель, прикрывающую одну из линий.',
    tag: 'Поддержка',
    maxStacks: 3,
    icon: 'turret',
  },
  {
    id: 'cooldown',
    name: 'Перезарядка навыков -15%',
    description: 'Ускоряет восстановление всех трёх навыков героя на 15%.',
    tag: 'Навыки',
    maxStacks: 4,
    icon: 'cooldown',
  },
  {
    id: 'pierce',
    name: 'Пробивной импульс',
    description: 'Обычные выстрелы наносят +35% урона по щитам, Джаггернаутам и боссам.',
    tag: 'Бронебой',
    maxStacks: 4,
    icon: 'pierce',
  },
  {
    id: 'blast',
    name: 'Осколочный взрыв',
    description: 'Уничтоженные враги взрываются, задевая цели рядом.',
    tag: 'Область',
    maxStacks: 3,
    icon: 'blast',
  },
  {
    id: 'gold',
    name: 'Коллектор золота',
    description: 'Увеличивает получаемое в бою золото с врагов и кристаллов на 25%.',
    tag: 'Экономика',
    maxStacks: 3,
    icon: 'gold',
  },
  {
    id: 'chain_lightning',
    name: 'Цепная молния',
    description: 'Каждый 4-й выстрел выпускает дугу, поражающую до 3 врагов на разных линиях.',
    tag: 'Разряд',
    maxStacks: 3,
    icon: 'lightning',
  },
  {
    id: 'overdrive_boost',
    name: 'Ускоритель Овердрайва',
    description: 'Шкала Овердрайва заполняется на 30% быстрее и действует на 2 сек. дольше.',
    tag: 'Ядро',
    maxStacks: 3,
    icon: 'overdrive',
  },
  {
    id: 'frost_nova',
    name: 'Крио-импульс',
    description: 'Разрушение кристаллов и ЭМИ-зарядов замораживает всех врагов поблизости.',
    tag: 'Крио',
    maxStacks: 3,
    icon: 'frost',
  },
];

export const META_UPGRADES: MetaUpgradeDef[] = [
  {
    key: 'attack',
    name: 'Урон орудия',
    description: 'Постоянно усиливает базовый урон главного орудия героя.',
    maxLevel: 40,
    baseCost: 30,
    costStep: 25,
    effectPerLevelLabel: '+14% урона',
  },
  {
    key: 'bastionHp',
    name: 'Прочность Бастиона',
    description: 'Укрепляет защитный каркас и увеличивает максимальный запас прочности.',
    maxLevel: 40,
    baseCost: 30,
    costStep: 25,
    effectPerLevelLabel: '+18% ОЗ ядра',
  },
  {
    key: 'goldIncome',
    name: 'Добыча золота',
    description: 'Повышает стартовый запас и приток боевого золота в каждой миссии.',
    maxLevel: 40,
    baseCost: 35,
    costStep: 28,
    effectPerLevelLabel: '+10% золота',
  },
  {
    key: 'skillPower',
    name: 'Мощь навыков',
    description: 'Увеличивает урон и эффективность всех активных навыков Бастиона.',
    maxLevel: 40,
    baseCost: 40,
    costStep: 30,
    effectPerLevelLabel: '+16% к навыкам',
  },
];

export const WEAPONS: WeaponDef[] = [
  {
    id: 'pulse_rifle',
    name: 'Импульсная винтовка',
    tagline: 'Сбалансированное орудие',
    description: 'Стабильный урон и темп стрельбы. Универсальный выбор для любых секторов.',
    unlockSource: 'starter',
    unlockBossId: null,
    unlockLabel: 'Доступно со старта',
    damageMult: 1.0,
    fireRateMult: 1.0,
    armorPierce: 0,
    pierceCount: 1,
    splashRadius: 0,
    splashMult: 0,
    chainEveryNShots: 0,
    rampPerHit: 0,
    rampMaxBonus: 0,
    projectileColor: '#38BDF8',
  },
  {
    id: 'plasma_scatter',
    name: 'Плазменный дробовик',
    tagline: 'Урон по области',
    description: 'Снаряд взрывается при попадании, нанося 42% урона соседним врагам на линии. Слабее по 1 цели, идеален против стай.',
    unlockSource: 'forge',
    forgeUnlockLevel: 1,
    unlockBossId: null,
    unlockLabel: 'Оружейная Кузница • Ур. 1',
    damageMult: 0.94,
    fireRateMult: 0.90,
    armorPierce: 0,
    pierceCount: 1,
    splashRadius: 58,
    splashMult: 0.42,
    chainEveryNShots: 0,
    rampPerHit: 0,
    rampMaxBonus: 0,
    projectileColor: '#FB923C',
  },
  {
    id: 'rail_lance',
    name: 'Рельсотрон «Копьё»',
    tagline: 'Пробитие и анти-броня',
    description: 'Медленный мощный луч. Пробивает до 3 целей на линии и игнорирует 50% брони щитов.',
    unlockSource: 'forge',
    forgeUnlockLevel: 2,
    unlockBossId: null,
    unlockLabel: 'Оружейная Кузница • Ур. 2',
    damageMult: 2.28,
    fireRateMult: 0.45,
    armorPierce: 0.5,
    pierceCount: 3,
    splashRadius: 0,
    splashMult: 0,
    chainEveryNShots: 0,
    rampPerHit: 0,
    rampMaxBonus: 0,
    projectileColor: '#FACC15',
  },
  {
    id: 'arc_projector',
    name: 'Тесла-проектор',
    tagline: 'Высокий темп и дуга',
    description: 'Быстрые разряды. Каждый 3-й выстрел бьёт молнией по врагу на соседней линии (40% урона) и замедляет на 15% на 1.5 сек.',
    unlockSource: 'boss',
    unlockBossId: 'boss_core',
    unlockBossName: 'Ядро Роя',
    unlockSectorId: 3,
    unlockMissionId: '3-4',
    unlockLabel: 'Босс: Ядро Роя (Акт I · Сектор III)',
    damageMult: 0.65,
    fireRateMult: 1.70,
    armorPierce: 0.15,
    pierceCount: 1,
    splashRadius: 0,
    splashMult: 0,
    chainEveryNShots: 3,
    rampPerHit: 0,
    rampMaxBonus: 0,
    projectileColor: '#A78BFA',
  },
  {
    id: 'void_resonator',
    name: 'Резонатор Пустоты',
    tagline: 'Фокус и разгон по боссам',
    description: 'Каждый последовательный выстрел по одной цели усиливает урон на +5% (до +25%). Сбрасывается при смене цели.',
    unlockSource: 'boss',
    unlockBossId: 'boss_stormbird',
    unlockBossName: 'Буревестник Разлома',
    unlockSectorId: 10,
    unlockMissionId: '10-4',
    unlockLabel: 'Босс: Буревестник Разлома (Акт I · Сектор X)',
    damageMult: 0.99,
    fireRateMult: 1.0,
    armorPierce: 0.25,
    pierceCount: 1,
    splashRadius: 0,
    splashMult: 0,
    chainEveryNShots: 0,
    rampPerHit: 0.05,
    rampMaxBonus: 0.25,
    projectileColor: '#F43F5E',
  },
  ...EXPANSION_WEAPONS,
  ...EXOTIC_WEAPONS,
  ...ACT4_WEAPONS,
  ...ACT7TO10_WEAPONS,
  ...DIAMOND_WEAPONS,
];

export interface WeaponPowerStats {
  tier: number;
  totalTiers: number;
  singleTargetPct: number;
  groupTargetPct: number;
  powerPct: number;
}

function computeRawWeaponPower(w: WeaponDef) {
  const baseCrit = 1 - 0.08 + 0.08 * 2.0; // 1.08
  const salvo = w.homingSalvoCount || 1;
  const critChance = Math.min(0.85, 0.08 + (w.baseCritBonus || 0));
  const critMult = w.critDamageMult || 2.0;
  const relCrit = (1 - critChance + critChance * critMult) / baseCrit;
  const base1T = w.damageMult * w.fireRateMult * salvo * relCrit;

  const sustainMult =
    (1 + (w.rampMaxBonus || 0) * 0.85) *
    (1 + (w.gatlingMaxBonus || 0) * 0.85) *
    (1 + (w.cryoBonusVsSlowed || 0) * 0.9) *
    (1 + (w.vulnerabilizeOnHit || 0) * 0.9) *
    (w.acidPoolDuration ? 1.15 : 1.0) *
    (w.burnPoolDuration ? 1.12 : 1.0);
  const eff1T = base1T * sustainMult;

  let groupMult = 1.0;
  if (w.splashMult > 0) {
    groupMult += (w.id === 'beyond_catalyst' || w.id === 'eternity_sovereign' ? 0.8 : 1.65) * w.splashMult;
  }
  if (w.pierceCount > 1) {
    groupMult += Math.min(2, w.pierceCount - 1) * 0.3;
  }
  if (w.chainEveryNShots > 0) {
    const arcTargets = Math.max(1, w.chainTargetsCount || 1);
    const arcDmgMult = w.chainArcDamageMult ?? (arcTargets > 1 ? 0.52 : 0.4);
    const effectiveTargets = 1 + Math.max(0, arcTargets - 1) * 0.7;
    groupMult += ((effectiveTargets * arcDmgMult) / w.chainEveryNShots) / salvo;
  }
  if (w.guaranteedRicochetMult) {
    groupMult += w.guaranteedRicochetMult * 0.85;
  }
  if (w.acidPoolDuration) {
    groupMult += 0.38;
  }
  if (w.burnPoolDuration) {
    groupMult += 0.32;
  }
  if (w.novaEveryNShots) {
    groupMult += (w.id === 'beyond_catalyst' || w.id === 'eternity_sovereign' ? 1.35 : 1.15) / w.novaEveryNShots;
  }
  if (w.splitOnKillCount) {
    groupMult += w.splitOnKillCount * 0.55 * 0.2;
  }
  const eff3T = eff1T * groupMult * (w.executeThreshold ? 1.12 : 1.0);

  const utilBonus =
    1 +
    (w.armorPierce || 0) * 0.1 +
    (w.cryoSlowDuration ? 0.08 : 0) +
    (w.knockbackPower ? 0.04 : 0) +
    (w.singularityPull ? 0.06 : 0) +
    (w.cooldownRefundOnKill ? 0.05 : 0);

  const rawPower = (eff1T * 0.65 + eff3T * 0.35) * utilBonus;
  return { eff1T, eff3T, rawPower };
}

export function getWeaponPowerStats(
  weapon: WeaponDef,
  diamondWeaponLevels?: Record<string, number> | number
): WeaponPowerStats {
  const effectiveWeapon = applyDiamondWeaponUpgrades(weapon, diamondWeaponLevels);
  const base = computeRawWeaponPower(WEAPONS[0]);
  const cur = computeRawWeaponPower(effectiveWeapon);
  const lv =
    isDiamondWeaponId(weapon.id)
      ? typeof diamondWeaponLevels === 'number'
        ? Math.max(1, Math.min(5, Math.floor(diamondWeaponLevels)))
        : getDiamondWeaponLevel(diamondWeaponLevels, weapon.id)
      : 1;
  // Лёгкий учёт уникальных Lv.5 перков, не полностью отражённых в базовых полях (горение/замедление/стягивание)
  const lv5PerkMult = lv >= 5 ? 1.05 : 1.0;
  const idx = WEAPONS.findIndex((w) => w.id === weapon.id);
  return {
    tier: idx >= 0 ? idx + 1 : 1,
    totalTiers: WEAPONS.length,
    singleTargetPct: Math.round(((cur.eff1T * lv5PerkMult) / base.eff1T) * 100),
    groupTargetPct: Math.round(((cur.eff3T * lv5PerkMult) / base.eff3T) * 100),
    powerPct: Math.round(((cur.rawPower * lv5PerkMult) / base.rawPower) * 100),
  };
}

export function getWeaponById(id?: WeaponId): WeaponDef {
  return WEAPONS.find((w) => w.id === id) || WEAPONS[0];
}

export function getForgeWeapons(): WeaponDef[] {
  return WEAPONS.filter((w) => w.unlockSource === 'forge' && typeof w.forgeUnlockLevel === 'number').sort(
    (a, b) => (a.forgeUnlockLevel || 0) - (b.forgeUnlockLevel || 0)
  );
}

export function getWeaponForForgeLevel(level: number): WeaponDef | undefined {
  return WEAPONS.find((w) => w.unlockSource === 'forge' && w.forgeUnlockLevel === level);
}

export function getWeaponsUnlockedByForgeLevel(level: number): WeaponDef[] {
  if (level <= 0) return [];
  return getForgeWeapons().filter((w) => (w.forgeUnlockLevel || 99) <= level);
}

export function getBossWeapons(): WeaponDef[] {
  return WEAPONS.filter((w) => w.unlockSource === 'boss');
}

export function getWeaponForMission(mission?: MissionConfig | null): WeaponDef | undefined {
  if (!mission || mission.isEndless || mission.isBaseSiege || mission.isDeepRaid) return undefined;
  return WEAPONS.find((w) => w.unlockSource === 'boss' && w.unlockMissionId === mission.id);
}

export function getWeaponForBoss(bossType?: string): WeaponDef | undefined {
  if (!bossType) return undefined;
  return WEAPONS.find((w) => w.unlockSource === 'boss' && w.unlockBossId === bossType);
}

export const ENEMY_ARCHIVE: EnemyArchiveEntry[] = [
  {
    type: 'scout',
    name: 'Разведчик',
    role: 'Лёгкий дрон перехвата',
    threatLevel: 'Низкая',
    description:
      'Быстрые геометрические дроны, действующие плотными стаями. По отдельности хрупки, но способны перегрузить защиту числом.',
    tactic: 'Эффективны «Рикошет», «Цепная молния» и своевременное переключение линий.',
    accentColor: '#FB7185',
  },
  {
    type: 'shieldbearer',
    name: 'Щитоносец',
    role: 'Тяжёлый штурмовой узел',
    threatLevel: 'Средняя',
    description:
      'Оснащён направленным энергетическим экраном, поглощающим 50% урона от обычных снарядов.',
    tactic: 'Пробивайте «Орбитальным лучом», отбрасывайте «Импульсной волной» или берите «Пробивной импульс».',
    accentColor: '#F59E0B',
  },
  {
    type: 'sapper',
    name: 'Сапёр',
    role: 'Тяжёлый дрон-подрывник',
    threatLevel: 'Высокая',
    description:
      'Медленный бронированный носитель нестабильного заряда. Достигнув «Бастиона», детонирует с мощным взрывом по области, нанося огромный урон ядру и глуша ближайшие турели.',
    tactic:
      'Приоритизируйте огонь по его линии заранее, тормозите «Стазис-штормом» или отбрасывайте «Импульсной волной» до входа в зону подрыва.',
    accentColor: '#F43F5E',
  },
  {
    type: 'sniper',
    name: 'Снайпер-излучатель',
    role: 'Дальнобойный лазерный дрон',
    threatLevel: 'Высокая',
    description:
      'Останавливается в верхней трети линии, наводит тонкий алый луч и наносит точечный удар большой мощности по «Бастиону».',
    tactic: 'Сбивайте его до завершения наведения луча или срывайте прицеливание «Стазис-штормом».',
    accentColor: '#FB7185',
  },
  {
    type: 'phase_jumper',
    name: 'Фазовый прыгун',
    role: 'Маневренный диверсант',
    threatLevel: 'Высокая',
    description:
      'Экспериментальный дрон Разлома с фазовым сместителем. Периодически телепортируется на соседнюю линию, уходя из-под прямого огня.',
    tactic: 'Отслеживайте фиолетовую вспышку прыжка или поражайте его «Цепной молнией» и ЭМИ-зарядами.',
    accentColor: '#A855F7',
  },
  {
    type: 'medic',
    name: 'Дрон-ремонтник',
    role: 'Узел полевого восстановления',
    threatLevel: 'Высокая',
    description:
      'Медленный поддерживающий дрон, испускающий регенеративные импульсы и восстанавливающий 18% прочности всем врагам вокруг.',
    tactic: 'Уничтожайте в первую очередь до того, как он восстановит Щитоносцев и Джаггернаутов.',
    accentColor: '#10B981',
  },
  {
    type: 'carrier',
    name: 'Роевой носитель',
    role: 'Тяжёлый дрон-матка',
    threatLevel: 'Очень высокая',
    description:
      'Крупная пятиугольная платформа, способная прямо на ходу выпускать пары Разведчиков на поле боя.',
    tactic: 'Фокусируйте огонь и «Орбитальный луч» на Носителе, пока он не наводнил все линии.',
    accentColor: '#818CF8',
  },
  {
    type: 'juggernaut',
    name: 'Джаггернаут',
    role: 'Осадный бронеход дальнего боя',
    threatLevel: 'Очень высокая',
    description:
      'Массивная восьмигранная машина с толстой бронёй и устойчивостью к отбрасыванию. Останавливается на средней дистанции и обстреливает «Бастион» плазмой.',
    tactic: 'Используйте Овердрайв ядра, «Орбитальный луч» и «Пробивной импульс» для быстрого уничтожения.',
    accentColor: '#F97316',
  },
  {
    type: 'boss_perimeter',
    name: 'Страж Периметра',
    role: 'Босс Сектора I',
    threatLevel: 'Критическая',
    description:
      'Монолитный осадный шагоход внешнего кольца. Заряжает прицельный таран по выбранной линии.',
    tactic: 'Замедляйте телеграфию удара «Стазис-штормом» или сбивайте её «Импульсной волной» и бейте лучом.',
    accentColor: '#FB7185',
  },
  {
    type: 'boss_engineer',
    name: 'Инженер Разлома',
    role: 'Босс Сектора II',
    threatLevel: 'Критическая',
    description:
      'Кристаллический координатор, собирающий Сапёров прямо в бою и направляющий их по флангам.',
    tactic: 'Используйте ускорение откатов во время Ионной бури, чтобы зачищать Сапёров и сжигать босса лучом.',
    accentColor: '#E879F9',
  },
  {
    type: 'boss_core',
    name: 'Ядро Роя',
    role: 'Босс Сектора III',
    threatLevel: 'Критическая',
    description:
      'Управляющий интеллект, захвативший Реактор. При потере половины прочности переходит в режим перегрузки с двойными ударами.',
    tactic: 'Берегите «Стазис-шторм» для второй фазы и используйте перегретые линии для решающего урона.',
    accentColor: '#EF4444',
  },
  {
    type: 'boss_cryo',
    name: 'Крио-Монолит',
    role: 'Босс Сектора IV',
    threatLevel: 'Критическая',
    description:
      'Исполинский криогенный страж серверных залов. Выпускает ледяные копья по линиям и регулярно вызывает Дронов-ремонтников.',
    tactic: 'Быстро сбивайте призванных Ремонтников и применяйте «Орбитальный луч» по замороженному сектору.',
    accentColor: '#38BDF8',
  },
  {
    type: 'boss_architect',
    name: 'Архитектор Роя',
    role: 'Босс Сектора V',
    threatLevel: 'Критическая',
    description:
      'Верховный координатор автономного Роя на вершине Орбитального Шпиля. Во второй фазе перестраивает гравитацию и бьёт по двум линиям.',
    tactic: 'Копите Овердрайв ко второй фазе, сбивайте телеграфию волной и синхронизируйте навыки с Гравитационным сдвигом.',
    accentColor: '#34D399',
  },
  {
    type: 'boss_void',
    name: 'Владыка Разлома',
    role: 'Босс Сектора VI',
    threatLevel: 'Критическая',
    description:
      'Первичный разум в эпицентре Пустоты, управляющий самим Разломом. Призывает Носителей и Снайперов, а во второй фазе обрушивает двойные лучи Пустоты.',
    tactic: 'Используйте Аномалию времени для ускоренной зарядки Овердрайва и тормозите двойные залпы «Стазис-штормом».',
    accentColor: '#C084FC',
  },
  {
    type: 'boss_helios',
    name: 'Гелиос-Титан',
    role: 'Босс Сектора VII',
    threatLevel: 'Абсолютная',
    description:
      'Термоядерный титан Пепельной Звезды, питающий внешние ветви Роя. Поддерживает наступление призывом Джаггернаутов и Снайперов.',
    tactic: 'Ловите Джаггернаутов в «Стазис-шторм», используйте Солнечную вспышку для дожигания врагов и бейте лучом по центру.',
    accentColor: '#FB923C',
  },
  {
    type: 'boss_omega',
    name: 'Омега-Конструкт',
    role: 'Босс Сектора VIII',
    threatLevel: 'Абсолютная',
    description:
      'Истинное гиперядро Машинного Роя в Нексусе Бесконечности. В двухфазном бою обрушивает двойные квантовые удары и призывает Носителей и Ремонтников.',
    tactic:
      'Синхронизируйте Овердрайв с Квантовым резонансом, держите «Стазис-шторм» под вторую фазу и зачищайте Ремонтников мгновенно.',
    accentColor: '#F472B6',
  },
  ...EXPANSION_ENEMY_ARCHIVE,
  ...ACT2_ENEMY_ARCHIVE,
  ...ACT3_ENEMY_ARCHIVE,
  ...ACT4_ENEMY_ARCHIVE,
  ...ACT7TO10_ENEMY_ARCHIVE,
  {
    type: 'boss_prism',
    name: 'Призматический Архонт',
    role: 'Босс Разлома',
    threatLevel: 'Критическая',
    description: 'Флагман с преломляющими зеркалами, разделяющий лучи на несколько линий.',
    tactic: 'Уводите героя с красных зон преломления и ломайте боковые призмы перехватом.',
    accentColor: '#38BDF8',
  },
  {
    type: 'boss_singularity',
    name: 'Владыка Сингулярности',
    role: 'Босс Разлома',
    threatLevel: 'Критическая',
    description: 'Гравитационный титан, стягивающий энергию в центр и обрушивающий ударные импульсы.',
    tactic: 'Сбивайте зарядку центрального ядра и держите Овердрайв под фазу уязвимости.',
    accentColor: '#C084FC',
  },
  {
    type: 'boss_magnetar',
    name: 'Магнетар-Исполин',
    role: 'Босс Разлома',
    threatLevel: 'Критическая',
    description: 'Электромагнитный дредноут, чередующий полярные залпы и ЭМИ-волны.',
    tactic: 'Смещайтесь на свободную крайнюю линию при электро-волне.',
    accentColor: '#60A5FA',
  },
  {
    type: 'boss_hydra',
    name: 'Кибер-Гидра',
    role: 'Босс Разлома',
    threatLevel: 'Критическая',
    description: 'Трёхглавый биомеханический флагман с регенерацией модулей и кислотными залпами.',
    tactic: 'Уничтожайте модули по очереди, не давая регенерации откатить прочность.',
    accentColor: '#34D399',
  },
  {
    type: 'boss_crimson',
    name: 'Багровый Палач',
    role: 'Босс Разлома',
    threatLevel: 'Критическая',
    description: 'Штурмовой линкор багрового ядра, атакующий скоростными перекрёстными лучами.',
    tactic: 'Следите за схождением X-лучей и бейте в открытое ядро на перегреве.',
    accentColor: '#F43F5E',
  },
  {
    type: 'boss_chronos',
    name: 'Хронос-Хранитель',
    role: 'Босс Разлома',
    threatLevel: 'Критическая',
    description: 'Временной страж, ускоряющий союзников и откатывающий собственные повреждения.',
    tactic: 'Сбивайте каст отката времени в центральной линии и применяйте контроль.',
    accentColor: '#FBBF24',
  },
  {
    type: 'boss_eternity',
    name: 'Вечный Титан',
    role: 'Босс Разлома',
    threatLevel: 'Абсолютная',
    description: 'Древний флагман за пределами Разлома с комбинированными фазами шторма и щитов.',
    tactic: 'Комбинируйте смену линий, Перехват и навыки по области во время смены фаз.',
    accentColor: '#FDE047',
  },
];

export const EPILOGUE_STORY = EXPANSION_EPILOGUE_STORY;
export { ACT2_EPILOGUE_STORY, ACT3_EPILOGUE_STORY, ACT4_EPILOGUE_STORY };

export const FIELD_OBJECT_ARCHIVE: FieldObjectArchiveEntry[] = [
  {
    kind: 'crystal',
    name: 'Энергокристалл',
    role: 'Энергетический узел',
    effectSummary: '+Золото · −2.5с отката · +Овердрайв',
    description:
      'Кристаллический накопитель энергии на линии боя. При разрушении приносит боевое золото, ускоряет перезарядку всех трёх навыков на 2.5 сек. и заряжает Овердрайв ядра.',
    tactic:
      'Переводите огонь на линию с кристаллом или пробивайте его «Импульсной волной» и «Орбитальным лучом» прямо сквозь строй врагов.',
    accentColor: '#22D3EE',
  },
  {
    kind: 'emp_cell',
    name: 'ЭМИ-заряд',
    role: 'Тактический детонатор',
    effectSummary: 'Урон по области · Оглушение 2.6с',
    description:
      'Нестабильная электромагнитная капсула. При подрыве выпускает мощный ЭМИ-разряд по области, нанося урон всем врагам вокруг и оглушая их на 2.6 сек. (у боссов срывает подготовку атаки).',
    tactic:
      'Дождитесь, пока рядом с капсулой соберётся группа врагов, и взорвите её выстрелами, чтобы остановить наступление.',
    accentColor: '#F59E0B',
  },
  {
    kind: 'repair_pod',
    name: 'Ремкапсула',
    role: 'Полевой модуль ремонта',
    effectSummary: '+11% ОЗ «Бастиона» · +Овердрайв',
    description:
      'Автономный ремонтный контейнер энергосети. Разрушение капсулы высвобождает восстановительный импульс, возвращая «Бастиону» 11% максимальной прочности и заряжая Овердрайв.',
    tactic:
      'Сбивайте в первую очередь, если ядро получило повреждения — это поможет удержать прочность и заработать три звезды.',
    accentColor: '#34D399',
  },
  ...EXPANSION_FIELD_OBJECT_ARCHIVE,
];

export function getEnemyArchiveEntry(type: EnemyType): EnemyArchiveEntry | undefined {
  return ENEMY_ARCHIVE.find((e) => e.type === type);
}

export function getFieldObjectArchiveEntry(
  kind: FieldObjectKind
): FieldObjectArchiveEntry | undefined {
  return FIELD_OBJECT_ARCHIVE.find((f) => f.kind === kind);
}

export function getSectorById(id: number): SectorConfig {
  return SECTORS.find((s) => s.id === id) || SECTORS[0];
}

export function getMissionById(id: string): MissionConfig {
  return MISSIONS.find((m) => m.id === id) || MISSIONS[0];
}

export function getMetaUpgradeCost(def: MetaUpgradeDef, currentLevel: number): number {
  return def.baseCost + currentLevel * def.costStep;
}
