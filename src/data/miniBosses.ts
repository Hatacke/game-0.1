import { MiniBossAbilityId, MiniBossArchetype, MiniBossConfig, SectorId } from '../types/game';

export interface MiniBossAbilityMeta {
  id: MiniBossAbilityId;
  name: string;
  shortLabel: string;
  description: string;
  isDefensive: boolean;
}

export const MINI_BOSS_ABILITIES: Record<MiniBossAbilityId, MiniBossAbilityMeta> = {
  evade_dash: {
    id: 'evade_dash',
    name: 'Уклонение',
    shortLabel: 'Уклонение',
    description: 'После серии попаданий совершает резкий рывок на соседнюю линию.',
    isDefensive: false,
  },
  agile_roam: {
    id: 'agile_roam',
    name: 'Маневрирование',
    shortLabel: 'Манёвры',
    description: 'Активно перебегает по дорожкам и периодически отскакивает назад.',
    isDefensive: false,
  },
  ranged_burst: {
    id: 'ranged_burst',
    name: 'Дальний обстрел',
    shortLabel: 'Дальний бой',
    description: 'Останавливается, наводит прицел и выпускает очередь снарядов по Бастиону.',
    isDefensive: false,
  },
  melee_strike: {
    id: 'melee_strike',
    name: 'Ближний выпад',
    shortLabel: 'Ближний выпад',
    description: 'Наносит усиленные удары вблизи, если добирается вплотную к Бастиону.',
    isDefensive: false,
  },
  throw_minions: {
    id: 'throw_minions',
    name: 'Метатель Роя',
    shortLabel: 'Сброс роя',
    description: 'Швыряет 2–3 мини-дронов по дуге на случайные линии.',
    isDefensive: false,
  },
  stealth_cloak: {
    id: 'stealth_cloak',
    name: 'Невидимость',
    shortLabel: 'Невидимость',
    description: 'Растворяется в воздухе; обычные выстрелы проходят мимо, но навык по областии сбивают маскировку.',
    isDefensive: true,
  },
  invuln_shell: {
    id: 'invuln_shell',
    name: 'Непробиваемость',
    shortLabel: 'Энергосфера',
    description: 'Закрывается неуязвимой сферой на 2.2 сек, после чего получает +20% урона.',
    isDefensive: true,
  },
  ally_siphon: {
    id: 'ally_siphon',
    name: 'Вампиризм союзников',
    shortLabel: 'Вампиризм',
    description: 'Высасывает ОЗ у ближайших врагов для лечения; убейте донора, чтобы сорвать.',
    isDefensive: false,
  },
  skill_jam: {
    id: 'skill_jam',
    name: 'Взлом навыка',
    shortLabel: 'Взлом навыка',
    description: 'На 4.5 сек блокирует один случайный активный навык Героя.',
    isDefensive: false,
  },
  damage_reflect: {
    id: 'damage_reflect',
    name: 'Отражающий щит',
    shortLabel: 'Отражение',
    description: 'После предупреждения на 2.2 сек отражает часть урона обратно в Бастион.',
    isDefensive: true,
  },
};

export interface MiniBossArchetypeMeta {
  id: MiniBossArchetype;
  label: string;
  accentColor: string;
}

export const MINI_BOSS_ARCHETYPES: Record<MiniBossArchetype, MiniBossArchetypeMeta> = {
  phantom_assassin: {
    id: 'phantom_assassin',
    label: 'Фантом-Ассасин',
    accentColor: '#A855F7',
  },
  swarm_leech: {
    id: 'swarm_leech',
    label: 'Кровосос Роя',
    accentColor: '#F43F5E',
  },
  mirror_warden: {
    id: 'mirror_warden',
    label: 'Зеркальный Страж',
    accentColor: '#FBBF24',
  },
  tech_saboteur: {
    id: 'tech_saboteur',
    label: 'Техно-Диверсант',
    accentColor: '#FB923C',
  },
  brood_catapult: {
    id: 'brood_catapult',
    label: 'Матка-Катапульта',
    accentColor: '#34D399',
  },
  assault_sniper: {
    id: 'assault_sniper',
    label: 'Штурмовик-Снайпер',
    accentColor: '#38BDF8',
  },
  // 6 new endgame Mini-Boss archetypes (Acts 7–10 & Daily Rift)
  grav_centurion: {
    id: 'grav_centurion',
    label: 'Грави-Центурион',
    accentColor: '#38BDF8',
  },
  cryo_phantom: {
    id: 'cryo_phantom',
    label: 'Крио-Фантом',
    accentColor: '#67E8F9',
  },
  plasma_inquisitor: {
    id: 'plasma_inquisitor',
    label: 'Инквизитор Плазмы',
    accentColor: '#F97316',
  },
  chrono_weaver: {
    id: 'chrono_weaver',
    label: 'Хроно-Ткач',
    accentColor: '#C084FC',
  },
  brood_incubator: {
    id: 'brood_incubator',
    label: 'Матка-Инкубатор',
    accentColor: '#4ADE80',
  },
  obsidian_reaper: {
    id: 'obsidian_reaper',
    label: 'Обсидиановый Жнец',
    accentColor: '#F43F5E',
  },
};

const ARCHETYPE_ROTATION: MiniBossArchetype[] = [
  'phantom_assassin',
  'swarm_leech',
  'mirror_warden',
  'tech_saboteur',
  'brood_catapult',
  'assault_sniper',
];

const ENDGAME_ARCHETYPE_ROTATION: MiniBossArchetype[] = [
  'grav_centurion',
  'cryo_phantom',
  'plasma_inquisitor',
  'chrono_weaver',
  'brood_incubator',
  'obsidian_reaper',
];

/**
 * Curated Act I (2 abilities) and Acts II–VI (3 abilities) loadouts per archetype.
 * IRON-CLAD BALANCE RULE: NEVER more than 1 defensive mechanic
 * (stealth_cloak | invuln_shell | damage_reflect) on the same Mini-Boss!
 */
const ACT1_ABILITY_SETS: Record<MiniBossArchetype, MiniBossAbilityId[]> = {
  phantom_assassin: ['evade_dash', 'melee_strike'],
  swarm_leech: ['agile_roam', 'ally_siphon'],
  mirror_warden: ['ranged_burst', 'invuln_shell'],
  tech_saboteur: ['agile_roam', 'skill_jam'],
  brood_catapult: ['throw_minions', 'melee_strike'],
  assault_sniper: ['evade_dash', 'ranged_burst'],
  grav_centurion: ['agile_roam', 'ranged_burst'],
  cryo_phantom: ['evade_dash', 'agile_roam'],
  plasma_inquisitor: ['ranged_burst', 'melee_strike'],
  chrono_weaver: ['evade_dash', 'invuln_shell'],
  brood_incubator: ['throw_minions', 'invuln_shell'],
  obsidian_reaper: ['evade_dash', 'skill_jam'],
};

const LATE_ACT_ABILITY_VARIANTS: Record<MiniBossArchetype, MiniBossAbilityId[][]> = {
  phantom_assassin: [
    ['evade_dash', 'stealth_cloak', 'melee_strike'],
    ['agile_roam', 'stealth_cloak', 'ranged_burst'],
    ['evade_dash', 'agile_roam', 'melee_strike'],
  ],
  swarm_leech: [
    ['agile_roam', 'ally_siphon', 'melee_strike'],
    ['throw_minions', 'ally_siphon', 'ranged_burst'],
    ['evade_dash', 'ally_siphon', 'invuln_shell'],
  ],
  mirror_warden: [
    ['agile_roam', 'damage_reflect', 'ranged_burst'],
    ['evade_dash', 'invuln_shell', 'ranged_burst'],
    ['melee_strike', 'damage_reflect', 'skill_jam'],
  ],
  tech_saboteur: [
    ['agile_roam', 'skill_jam', 'ranged_burst'],
    ['evade_dash', 'skill_jam', 'stealth_cloak'],
    ['throw_minions', 'skill_jam', 'ranged_burst'],
  ],
  brood_catapult: [
    ['throw_minions', 'invuln_shell', 'melee_strike'],
    ['throw_minions', 'agile_roam', 'ally_siphon'],
    ['throw_minions', 'ranged_burst', 'melee_strike'],
  ],
  assault_sniper: [
    ['evade_dash', 'ranged_burst', 'skill_jam'],
    ['agile_roam', 'ranged_burst', 'damage_reflect'],
    ['evade_dash', 'ranged_burst', 'stealth_cloak'],
  ],
  grav_centurion: [
    ['agile_roam', 'ranged_burst', 'invuln_shell'],
    ['evade_dash', 'ranged_burst', 'melee_strike'],
  ],
  cryo_phantom: [
    ['evade_dash', 'agile_roam', 'stealth_cloak'],
    ['evade_dash', 'ranged_burst', 'skill_jam'],
  ],
  plasma_inquisitor: [
    ['ranged_burst', 'damage_reflect', 'agile_roam'],
    ['ranged_burst', 'evade_dash', 'melee_strike'],
  ],
  chrono_weaver: [
    ['evade_dash', 'invuln_shell', 'ranged_burst'],
    ['agile_roam', 'ally_siphon', 'skill_jam'],
  ],
  brood_incubator: [
    ['throw_minions', 'invuln_shell', 'ranged_burst'],
    ['throw_minions', 'ally_siphon', 'melee_strike'],
  ],
  obsidian_reaper: [
    ['evade_dash', 'skill_jam', 'melee_strike'],
    ['evade_dash', 'stealth_cloak', 'ranged_burst'],
  ],
};

const SECTOR_TITLES: Record<number, string> = {
  1: 'Тень Периметра',
  2: 'Сифон Каньона',
  3: 'Призма Ядра',
  4: 'Диверсант Архива',
  5: 'Матка Шпиля',
  6: 'Снайпер Пустоты',
  7: 'Фантом Гелиоса',
  8: 'Кровосос Омеги',
  9: 'Зеркало Вулкана',
  10: 'Хакер Шторма',
  11: 'Выводок Матриарха',
  12: 'Егерь Коррозии',
  13: 'Клинок Магнетара',
  14: 'Пиявка Арсенала',
  15: 'Страж Хроноса',
  16: 'Глитч Конвейера',
  17: 'Катапульта Звёзд',
  18: 'Стрелок Нексуса',
  19: 'Ледяной Ассасин',
  20: 'Дредноут-Сифон',
  21: 'Осколок Императора',
  22: 'Энерго-Диверсант',
  23: 'Осадная Матка',
  24: 'Штурмовик Кузни',
  25: 'Призрак Сингулярности',
  26: 'Жнец Энтропии',
  27: 'Призма Инквизиции',
  28: 'Кибер-Взломщик',
  29: 'Гнездо Сверхновой',
  30: 'Снайпер Первоистока',
  31: 'Квантовый Ассасин',
  32: 'Вампир Предела',
  33: 'Зеркальный Паладин',
  34: 'Тахион-Диверсант',
  35: 'Астральная Матка',
  36: 'Стрелок Затмения',
  37: 'Тень Реальности',
  38: 'Сифон Омега-Прайм',
  39: 'Хрустальный Страж',
  40: 'Взломщик Гидры',
  41: 'Катапульта Бездны',
  42: 'Астральный Снайпер',
  43: 'Клинок Коллапса',
  44: 'Кровосос Кузни',
  45: 'Призма Горизонта',
  46: 'Пульсар-Диверсант',
  47: 'Матка Вечности',
  48: 'Штурмовик Немезиды',
  49: 'Фантом Бездны',
  50: 'Сифон Серафима',
  51: 'Страж Архонта',
  52: 'Диверсант Тьмы',
  53: 'Матка Призмы',
  54: 'Снайпер Пульсара',
  55: 'Клинок Времени',
  56: 'Алый Кровосос',
  57: 'Зеркало Сверхновой',
  58: 'Хакер Горизонта',
  59: 'Колосс-Катапульта',
  60: 'Элитный Егерь Разлома',
};

/**
 * Matches the main Boss base ОЗ curve across Sectors 1–60 in combatEngine.ts
 * so Mini-Boss ОЗ is strictly 35–45% of that sector's main Boss ОЗ.
 */
export function getSectorMainBossBaseHp(sectorId: number): number {
  const table: Record<number, number> = {
    1: 1400,
    2: 2050,
    3: 2950,
    4: 3950,
    5: 5100,
    6: 6400,
    7: 7800,
    8: 8800,
    9: 9900,
    10: 11200,
    11: 12600,
    12: 14200,
    13: 16000,
    14: 18000,
    15: 20400,
    16: 23000,
    17: 26000,
    18: 30000,
    19: 36000,
    20: 38000,
    21: 40000,
    22: 42000,
    23: 45500,
    24: 47000,
    25: 50000,
    26: 53000,
    27: 56000,
    28: 62000,
    29: 65000,
    30: 68000,
  };
  if (table[sectorId]) return table[sectorId];
  if (sectorId <= 40) {
    return Math.round(68000 + (sectorId - 30) * 9700);
  }
  if (sectorId <= 60) {
    return Math.round(165000 + (sectorId - 40) * 14000);
  }
  // Smooth endgame continuation for Acts 7–10 (sectors 61–100)
  return Math.round(445000 + (sectorId - 60) * 16500);
}

/**
 * Ensures iron-clad balance: at most 1 defensive mechanic per Mini-Boss.
 */
function sanitizeAbilities(abilities: MiniBossAbilityId[]): MiniBossAbilityId[] {
  let hasDef = false;
  const result: MiniBossAbilityId[] = [];
  for (const ab of abilities) {
    if (MINI_BOSS_ABILITIES[ab].isDefensive) {
      if (hasDef) continue;
      hasDef = true;
    }
    result.push(ab);
  }
  return result;
}

export function getMiniBossForSector(sectorId: SectorId): MiniBossConfig {
  const pool = sectorId >= 61 ? ENDGAME_ARCHETYPE_ROTATION : ARCHETYPE_ROTATION;
  const archIdx = (sectorId - 1) % pool.length;
  const archetype = pool[archIdx];
  const archMeta = MINI_BOSS_ARCHETYPES[archetype];
  const isAct1 = sectorId <= 10;

  let abilities: MiniBossAbilityId[];
  if (isAct1) {
    // Act I: 2 approachable abilities; sectors 1–2 avoid reflect/stealth spikes for smoother onboarding
    abilities = [...ACT1_ABILITY_SETS[archetype]];
  } else {
    const variants = LATE_ACT_ABILITY_VARIANTS[archetype];
    const variantIdx = Math.floor((sectorId - 1) / pool.length) % variants.length;
    abilities = [...variants[variantIdx]];
  }

  abilities = sanitizeAbilities(abilities);

  // 36%–43% of sector's main Boss ОЗ (strictly within 35–45%)
  const hpRatioOfSectorBoss = Number((0.36 + ((sectorId * 7) % 8) * 0.01).toFixed(2));
  // 36%–43% of standard scout forward speed (slow advance: 22–30s to reach Bastion)
  const speedRatioOfScout = Number((0.36 + ((sectorId * 3) % 8) * 0.01).toFixed(2));

  const bonusGold = Math.round(45 + sectorId * 7);
  const bonusAlloy = Math.round(6 + sectorId * 1.1);
  const bonusCrystals = Math.round(10 + sectorId * 1.5);

  return {
    id: `miniboss_s${sectorId}_${archetype}`,
    name: SECTOR_TITLES[sectorId] || `${archMeta.label} S-${sectorId}`,
    archetype,
    archetypeLabel: archMeta.label,
    accentColor: archMeta.accentColor,
    abilities,
    hpRatioOfSectorBoss,
    speedRatioOfScout,
    bonusGold,
    bonusAlloy,
    bonusCrystals,
  };
}

export function formatMiniBossAbilitiesSummary(abilities: MiniBossAbilityId[]): string {
  return abilities.map((id) => MINI_BOSS_ABILITIES[id]?.name ?? id).join(' • ');
}
