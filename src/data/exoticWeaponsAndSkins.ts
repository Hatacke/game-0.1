import {
  CommanderTitleDef,
  CommanderTitleId,
  HeroSkinDef,
  HeroSkinId,
  PlayerProgress,
  WeaponDef,
} from '../types/game';
import { DIAMOND_SKINS } from './diamondContent';

/**
 * 5 Экзотических орудий Акта III и Глубокого Рейда (Обновление 5.0 «За Пределом»).
 */
export const EXOTIC_WEAPONS: WeaponDef[] = [
  {
    id: 'singularity_cannon',
    name: 'Пушка Сингулярности',
    tagline: 'Экзотика · Грави-схлопывание',
    description:
      'Выпускает микро-сингулярности, стягивающие врагов на линии к точке взрыва и наносящие мощный AoE-урон (42%) с пробитием брони.',
    isExotic: true,
    unlockSource: 'boss',
    unlockBossId: 'boss_triple_singularity',
    unlockBossName: 'Тройная Сингулярность',
    unlockSectorId: 25,
    unlockMissionId: '25-4',
    unlockLabel: 'Босс: Тройная Сингулярность (Акт III, Сектор XXV)',
    damageMult: 2.58,
    fireRateMult: 0.58,
    armorPierce: 0.5,
    pierceCount: 1,
    splashRadius: 84,
    splashMult: 0.42,
    chainEveryNShots: 0,
    rampPerHit: 0,
    rampMaxBonus: 0,
    singularityPull: true,
    projectileColor: '#E879F9',
  },
  {
    id: 'tachyon_lance',
    name: 'Тахионное копьё',
    tagline: 'Экзотика · Сверхсветовой пробив',
    description:
      'Пронзает до 4 целей на линии, игнорирует 80% брони, добавляет +16% крит-шанса (×2.15) и разгоняет урон при сериях до +22%.',
    isExotic: true,
    unlockSource: 'boss',
    unlockBossId: 'boss_phantom_dreadnought',
    unlockBossName: 'Фантомный Дредноут · Омега',
    unlockSectorId: 30,
    unlockMissionId: '30-4',
    unlockLabel: 'Босс: Фантомный Дредноут · Омега (Акт III, Сектор XXX)',
    damageMult: 1.50,
    fireRateMult: 0.78,
    armorPierce: 0.8,
    pierceCount: 4,
    splashRadius: 0,
    splashMult: 0,
    chainEveryNShots: 0,
    rampPerHit: 0.04,
    rampMaxBonus: 0.22,
    baseCritBonus: 0.16,
    critDamageMult: 2.15,
    projectileColor: '#38BDF8',
  },
  {
    id: 'astral_helix',
    name: 'Астральная спираль',
    tagline: 'Экзотика · Двойной рикошет и метка',
    description:
      'Двойной спиральный залп: гарантированно отскакивает на соседние линии (48% урона) и накладывает +16% уязвимости на 3 сек.',
    isExotic: true,
    unlockSource: 'boss',
    unlockBossId: 'boss_entropy_lord',
    unlockBossName: 'Повелитель Энтропии · Омега',
    unlockSectorId: 36,
    unlockMissionId: '36-5',
    unlockLabel: 'Босс: Повелитель Энтропии · Омега (Акт IV, Сектор XXXVI)',
    damageMult: 0.54,
    fireRateMult: 1.38,
    armorPierce: 0.35,
    pierceCount: 2,
    splashRadius: 0,
    splashMult: 0,
    chainEveryNShots: 4,
    rampPerHit: 0,
    rampMaxBonus: 0,
    homingSalvoCount: 2,
    guaranteedRicochetMult: 0.48,
    vulnerabilizeOnHit: 0.16,
    projectileColor: '#A78BFA',
  },
  {
    id: 'chrono_reaver',
    name: 'Жнец Времени',
    tagline: 'Экзотика · Казнь и ускорение КД',
    description:
      'Замораживает врагов при попадании (+25% по замедленным), казнит обычных врагов ниже 18% ОЗ и сокращает КД навыков на 0.35 сек за убийство.',
    isExotic: true,
    unlockSource: 'boss',
    unlockBossId: 'boss_quantum_hydra',
    unlockBossName: 'Квантовая Гидра',
    unlockSectorId: 40,
    unlockMissionId: '40-5',
    unlockLabel: 'Босс: Квантовая Гидра (Акт IV, Сектор XL)',
    damageMult: 1.39,
    fireRateMult: 1.0,
    armorPierce: 0.45,
    pierceCount: 2,
    splashRadius: 0,
    splashMult: 0,
    chainEveryNShots: 0,
    rampPerHit: 0,
    rampMaxBonus: 0,
    cryoSlowDuration: 2.0,
    cryoBonusVsSlowed: 0.25,
    executeThreshold: 0.18,
    cooldownRefundOnKill: 0.35,
    projectileColor: '#2DD4BF',
  },
  {
    id: 'beyond_catalyst',
    name: 'Катализатор Предела',
    tagline: 'Экзотика · Квантовая нова',
    description:
      'Орудие Акта V: каждый 5-й выстрел создаёт квантовую нову по всем линиям, пробивает 2 цели, даёт +12% крита и расщепляет врагов.',
    isExotic: true,
    unlockSource: 'boss',
    unlockBossId: 'boss_eclipse_monarch',
    unlockBossName: 'Монарх Затмения · Омега',
    unlockSectorId: 45,
    unlockMissionId: '45-5',
    unlockLabel: 'Босс: Монарх Затмения · Омега (Акт V, Сектор XLV)',
    damageMult: 1.10,
    fireRateMult: 1.15,
    armorPierce: 0.6,
    pierceCount: 2,
    splashRadius: 34,
    splashMult: 0.24,
    chainEveryNShots: 4,
    rampPerHit: 0.04,
    rampMaxBonus: 0.18,
    baseCritBonus: 0.12,
    critDamageMult: 2.1,
    novaEveryNShots: 5,
    splitOnKillCount: 2,
    projectileColor: '#FDE047',
  },
];

/**
 * 6 обликов Героя «Страж Бастиона» (влияют на внешний вид в бою и на карточке профиля).
 */
export const HERO_SKINS: HeroSkinDef[] = [
  {
    id: 'vanguard_default',
    name: 'Авангард-01',
    tagline: 'Штатный корпус',
    description: 'Классическая боевая платформа обороны «Бастиона» с бирюзовым реактором.',
    unlockLabel: 'Доступно со старта',
    primaryColor: '#2DD4BF',
    secondaryColor: '#99F6E4',
    coreColor: '#F0FDFA',
    hullColor: '#0F172A',
    wingStyle: 'standard',
  },
  {
    id: 'crimson_valkyrie',
    name: 'Алая Валькирия',
    tagline: 'Штурмовой клинок',
    description: 'Агрессивный рубиновый профиль с обратными крыльями для стремительных «Перехватов».',
    unlockLabel: 'Пройти Сектор III или уничтожить 250 врагов',
    primaryColor: '#FB7185',
    secondaryColor: '#FDA4AF',
    coreColor: '#FFE4E6',
    hullColor: '#1F0B14',
    wingStyle: 'blade',
  },
  {
    id: 'cryo_seraph',
    name: 'Крио-Серафим',
    tagline: 'Арктический страж',
    description: 'Многогранная ледяная геометрия с крио-стабилизаторами и чистым голубым ореолом.',
    unlockLabel: 'Пройти Сектор VIII или заработать 45 звёзд',
    primaryColor: '#38BDF8',
    secondaryColor: '#BAE6FD',
    coreColor: '#F0F9FF',
    hullColor: '#08182B',
    wingStyle: 'seraph',
  },
  {
    id: 'solar_archon',
    name: 'Солнечный Архонт',
    tagline: 'Золотая корона',
    description: 'Парадный корпус высшего офицера обороны с золотыми стабилизаторами и солнечным ядром.',
    unlockLabel: 'Пройти Акт I (Сектор X) или заработать 100 звёзд',
    primaryColor: '#FBBF24',
    secondaryColor: '#FDE68A',
    coreColor: '#FEFCE8',
    hullColor: '#1F1406',
    wingStyle: 'crown',
  },
  {
    id: 'void_phantom',
    name: 'Фантом Пустоты',
    tagline: 'Фазовый контур',
    description: 'Экспериментальная броня Внешнего Рубежа с фиолетовыми орбитальными дугами.',
    unlockLabel: 'Пройти Акт III (Сектор XXX) или Глубокий Рейд ур. 3',
    primaryColor: '#C084FC',
    secondaryColor: '#E9D5FF',
    coreColor: '#FAF5FF',
    hullColor: '#160B26',
    wingStyle: 'phantom',
  },
  {
    id: 'beyond_ascendant',
    name: 'Вознёсшийся Предела',
    tagline: 'Призматический абсолют',
    description: 'Вершина инженерной эволюции: квантовая призма, пульсирующая энергией За Пределом.',
    unlockLabel: 'Пройти Акт V (Сектор L) или Глубокий Рейд ур. 7',
    primaryColor: '#FDE047',
    secondaryColor: '#2DD4BF',
    coreColor: '#FFFFFF',
    hullColor: '#12102B',
    wingStyle: 'prismatic',
  },
  {
    id: 'abyss_sovereign',
    name: 'Владыка Бездны',
    tagline: 'Рекорд Бездны',
    description: 'Редкая грави-броня с вращающимися кольцами сингулярности за стойкость в глубинах Рубежа.',
    unlockLabel: 'Достичь 35-й волны в Бездне (Рубеже)',
    primaryColor: '#818CF8',
    secondaryColor: '#22D3EE',
    coreColor: '#F0F9FF',
    hullColor: '#0E0A26',
    trailColor: '#818CF8',
    wingStyle: 'singularity',
  },
  {
    id: 'reflex_striker',
    name: 'Молния Полигона',
    tagline: 'Рекорд Полигона Реакции',
    description: 'Сверхлёгкий кибер-экзокостюм с неоновым голографическим шлейфом за безупречную реакцию.',
    unlockLabel: 'Пройти Испытание 15+ на Полигоне Реакции',
    primaryColor: '#22D3EE',
    secondaryColor: '#A3E635',
    coreColor: '#ECFCCB',
    hullColor: '#071B24',
    trailColor: '#22D3EE',
    wingStyle: 'ronin',
  },
  {
    id: 'raid_vanguard',
    name: 'Хищник Глубин',
    tagline: 'Рекорд Глубокого Рейда',
    description: 'Парадная обсидианово-золотая броня штурмовиков Глубокого Рейда с янтарным ядром.',
    unlockLabel: 'Достичь Глубины 5+ в Глубоком Рейде',
    primaryColor: '#F59E0B',
    secondaryColor: '#FEF08A',
    coreColor: '#FFFFFF',
    hullColor: '#1C1107',
    trailColor: '#F59E0B',
    wingStyle: 'crown',
  },
  ...DIAMOND_SKINS,
];

export function getHeroSkinById(id: HeroSkinId | undefined): HeroSkinDef {
  return HERO_SKINS.find((s) => s.id === id) || HERO_SKINS[0];
}

export function evaluateUnlockedSkins(
  progress: PlayerProgress,
  endlessBestWave = 0
): HeroSkinId[] {
  const unlocked = new Set<HeroSkinId>(['vanguard_default', ...(progress.unlockedSkins || [])]);
  const totalStars = Object.values(progress.missionStars || {}).reduce((acc, s) => acc + s, 0);
  const cleared = new Set<number>(progress.clearedSectors || []);
  const bestRaidDepth = progress.deepRaid?.bestDepth || 0;
  const bestReflex = progress.reflexMode?.highestCompletedLevel || 0;

  if (cleared.has(3) || (progress.stats?.totalEnemiesDefeated || 0) >= 250) {
    unlocked.add('crimson_valkyrie');
  }
  if (cleared.has(7) || cleared.has(8) || totalStars >= 45) {
    unlocked.add('cryo_seraph');
  }
  if (cleared.has(10) || cleared.has(18) || totalStars >= 100) {
    unlocked.add('solar_archon');
  }
  if (cleared.has(30) || cleared.has(38) || bestRaidDepth >= 3) {
    unlocked.add('void_phantom');
  }
  if (cleared.has(50) || cleared.has(48) || bestRaidDepth >= 7) {
    unlocked.add('beyond_ascendant');
  }
  if (endlessBestWave >= 35) {
    unlocked.add('abyss_sovereign');
  }
  if (bestReflex >= 15) {
    unlocked.add('reflex_striker');
  }
  if (bestRaidDepth >= 5) {
    unlocked.add('raid_vanguard');
  }

  return Array.from(unlocked);
}

export const COMMANDER_TITLES_CATALOG: CommanderTitleDef[] = [
  {
    id: 'recruit_perimeter',
    name: 'Страж Периметра',
    sourceLabel: 'Базовый',
    requirementLabel: 'Доступен со старта',
    accentColor: '#2DD4BF',
    rarity: 'common',
  },
  {
    id: 'abyss_walker',
    name: 'Покоритель Бездны',
    sourceLabel: 'Бездна',
    requirementLabel: 'Достичь 25-й волны в Бездне',
    accentColor: '#38BDF8',
    rarity: 'rare',
  },
  {
    id: 'abyss_legend',
    name: 'Легенда 51-й Волны',
    sourceLabel: 'Бездна',
    requirementLabel: 'Прорваться за 51-ю волну (4 линии) в Бездне',
    accentColor: '#C084FC',
    rarity: 'legendary',
  },
  {
    id: 'reflex_ace',
    name: 'Ас Реакции',
    sourceLabel: 'Полигон',
    requirementLabel: 'Пройти Испытание 10+ на Полигоне Реакции',
    accentColor: '#22D3EE',
    rarity: 'rare',
  },
  {
    id: 'reflex_lightning',
    name: 'Молния Полигона',
    sourceLabel: 'Полигон',
    requirementLabel: 'Пройти Испытание 25+ на Полигоне Реакции',
    accentColor: '#A3E635',
    rarity: 'legendary',
  },
  {
    id: 'raid_raider',
    name: 'Штурмовик Глубин',
    sourceLabel: 'Глубокий Рейд',
    requirementLabel: 'Достичь Глубины 3+ в Глубоком Рейде',
    accentColor: '#F59E0B',
    rarity: 'rare',
  },
  {
    id: 'raid_conqueror',
    name: 'Владыка Глубокого Рейда',
    sourceLabel: 'Глубокий Рейд',
    requirementLabel: 'Покорить Глубину 7+ в Глубоком Рейде',
    accentColor: '#FDE047',
    rarity: 'legendary',
  },
  {
    id: 'flagship_hunter',
    name: 'Охотник на Флагманов',
    sourceLabel: 'Кампания',
    requirementLabel: 'Уничтожить 15 Главных Боссов',
    accentColor: '#FB7185',
    rarity: 'epic',
  },
  {
    id: 'codex_archivist',
    name: 'Хранитель Кодекса',
    sourceLabel: 'Кодекс',
    requirementLabel: 'Расшифровать 30+ записей врагов и боссов',
    accentColor: '#60A5FA',
    rarity: 'epic',
  },
  {
    id: 'flawless_tactician',
    name: 'Несокрушимый Бастион',
    sourceLabel: 'Достижения',
    requirementLabel: 'Одержать 10 идеальных побед (100% ОЗ Бастиона)',
    accentColor: '#34D399',
    rarity: 'epic',
  },
];

export function evaluateUnlockedTitles(
  progress: PlayerProgress,
  endlessBestWave = 0
): CommanderTitleId[] {
  const unlocked = new Set<CommanderTitleId>(['recruit_perimeter']);
  const bestRaidDepth = progress.deepRaid?.bestDepth || 0;
  const bestReflex = progress.reflexMode?.highestCompletedLevel || 0;
  const bosses = progress.stats?.totalBossesDefeated || 0;
  const discovered = (progress.discoveredEnemies || []).length;
  const flawless = progress.stats?.flawlessWinsCount || 0;

  if (endlessBestWave >= 25) unlocked.add('abyss_walker');
  if (endlessBestWave >= 51) unlocked.add('abyss_legend');
  if (bestReflex >= 10) unlocked.add('reflex_ace');
  if (bestReflex >= 25) unlocked.add('reflex_lightning');
  if (bestRaidDepth >= 3) unlocked.add('raid_raider');
  if (bestRaidDepth >= 7) unlocked.add('raid_conqueror');
  if (bosses >= 15) unlocked.add('flagship_hunter');
  if (discovered >= 30) unlocked.add('codex_archivist');
  if (flawless >= 10) unlocked.add('flawless_tactician');

  return Array.from(unlocked);
}

export function getCommanderTitleById(id: CommanderTitleId | undefined): CommanderTitleDef {
  return COMMANDER_TITLES_CATALOG.find((t) => t.id === id) || COMMANDER_TITLES_CATALOG[0];
}

export interface CommanderRankInfo {
  level: number;
  title: string;
  xp: number;
  currentLevelXp: number;
  nextLevelXp: number;
  progressPct: number;
  accent: string;
}

const COMMANDER_TITLES: Array<{ minLevel: number; title: string; accent: string }> = [
  { minLevel: 1, title: 'Курсант Периметра', accent: '#94A3B8' },
  { minLevel: 4, title: 'Оператор Линии', accent: '#2DD4BF' },
  { minLevel: 8, title: 'Тактик Бастиона', accent: '#38BDF8' },
  { minLevel: 13, title: 'Капитан Разлома', accent: '#60A5FA' },
  { minLevel: 18, title: 'Майор Цитадели', accent: '#A78BFA' },
  { minLevel: 24, title: 'Командор Рубежа', accent: '#E879F9' },
  { minLevel: 30, title: 'Архитектор Обороны', accent: '#F59E0B' },
  { minLevel: 36, title: 'Маршал Сектора', accent: '#FB7185' },
  { minLevel: 43, title: 'Квантовый Страж', accent: '#22D3EE' },
  { minLevel: 50, title: 'Хранитель Предела', accent: '#FDE047' },
];

export function computeCommanderRank(
  progress: PlayerProgress,
  endlessBestWave = 0
): CommanderRankInfo {
  const totalStars = Object.values(progress.missionStars || {}).reduce((acc, s) => acc + s, 0);
  const enemies = progress.stats?.totalEnemiesDefeated || 0;
  const bosses = progress.stats?.totalBossesDefeated || 0;
  const achievements = (progress.claimedAchievements || []).length;
  const unlockedWeapons = (progress.unlockedWeapons || []).length;
  const unlockedSkills = (progress.unlockedSkills || []).length;
  const ccLv = progress.base?.buildings?.command_center || 1;
  const raidRating = progress.deepRaid?.totalRating || 0;

  const xp = Math.floor(
    totalStars * 45 +
      Math.min(enemies, 250000) * 0.4 +
      bosses * 140 +
      achievements * 180 +
      unlockedWeapons * 220 +
      unlockedSkills * 120 +
      ccLv * 350 +
      endlessBestWave * 85 +
      raidRating * 1.2
  );

  let level = 1;
  let threshold = 0;
  let step = 450;
  while (level < 50 && xp >= threshold + step) {
    threshold += step;
    level += 1;
    step = Math.round(450 + level * 140);
  }

  const currentLevelXp = Math.max(0, xp - threshold);
  const nextLevelXp = level >= 50 ? step : step;
  const progressPct = level >= 50 ? 100 : Math.min(100, Math.round((currentLevelXp / nextLevelXp) * 100));

  let titleMeta = COMMANDER_TITLES[0];
  for (const t of COMMANDER_TITLES) {
    if (level >= t.minLevel) titleMeta = t;
  }

  return {
    level,
    title: titleMeta.title,
    xp,
    currentLevelXp,
    nextLevelXp,
    progressPct,
    accent: titleMeta.accent,
  };
}
