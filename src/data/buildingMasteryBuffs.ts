import {
  BaseGridItem,
  BuildingMasteryBuffsMap,
  GridStructureId,
} from '../types/game';

export const MASTERY_LV10_CORE_COST = 10;
export const MASTERY_LV15_CORE_COST = 30;

/** Hard balance caps enforced inside computeBuildingMasteryBonuses */
export const MASTERY_MAX_DAMAGE_REDUCTION = 0.2; // max 20% incoming damage reduction
export const MASTERY_MAX_SKILL_CD_REDUCTION = 0.25; // max 25% skill cooldown reduction

export type MasteryTier = 'lv10' | 'lv15';

export interface MasteryTierDef {
  cost: number;
  title: string;
  baseSummary: string;
  campaignSummary: string;
}

export interface BuildingMasteryDef {
  buildingId: GridStructureId;
  category: 'economy' | 'infrastructure' | 'defense' | 'heroes';
  name: string;
  lv10: MasteryTierDef;
  lv15: MasteryTierDef;
}

export interface AggregatedTurretMastery {
  damageBonus: number;
  fireRateBonus: number;
  rangeBonus: number;
  splashRadiusBonus: number;
  extraChainTargets: number;
  extraPierceTargets: number;
  slowPowerBonus: number;
  slowDurationBonus: number;
  rampSpeedBonus: number;
  hpBonus: number;
  shieldStrengthBonus: number;
  shieldRegenBonus: number;
  auraEfficiencyBonus: number;
  auraRadiusBonusCells: number;
}

export interface AggregatedHeroMastery {
  hpBonus: number;
  damageBonus: number;
  skillPowerBonus: number;
  reviveTimeReduction: number;
}

export interface BuildingMasteryBonuses {
  unlockedCount: number;
  lv10Count: number;
  lv15Count: number;

  // ==================== BASE & CITADEL DEFENSE ====================
  baseAllStructuresHpMult: number; // Command Center Lv10
  baseCcStartShieldPct: number; // Command Center Lv15 (0.20)
  baseAlloyYieldMult: number; // Alloy Factory Lv10/15 + Storage offline
  basePlasmaYieldMult: number; // Plasma Synth Lv10/15 + Storage offline
  baseNanitesYieldMult: number; // Nano Incubator Lv10/15 + Storage offline
  baseAlloyOfflineBonus: number; // Alloy Storage Lv15
  basePlasmaOfflineBonus: number; // Plasma Storage Lv15
  baseNanitesOfflineBonus: number; // Nanite Bunker Lv15
  baseAlloyStorageMult: number; // Alloy Storage Lv10/15
  basePlasmaStorageMult: number; // Plasma Storage Lv10/15
  baseNanitesStorageMult: number; // Nanite Bunker Lv10/15
  baseEnergyMult: number; // Energy Reactor Lv10/15
  baseAllTurretFireRateMult: number; // Energy Reactor Lv15
  baseAllTurretDamageMult: number; // Weapon Forge Lv10/15
  baseAllTurretCritChance: number; // Weapon Forge Lv15 + Early Radar Lv15
  baseAllTurretRangeMult: number; // Radar Array Lv10/15 + Early Radar Lv10/15
  baseEnergyTurretDamageMult: number; // Plasma Synth Lv15 (laser/tesla/inferno/rail)
  baseWallRegenPctPer5s: number; // Nano Incubator Lv10
  baseRepairEfficiencyMult: number; // Nano Incubator Lv15
  baseDefenseRepairDiscount: number; // Alloy Factory Lv15 (0..0.2)
  baseDefenseTechDataMult: number; // Synthesis Lab Lv10 + Radar Array Lv15
  baseDefenseSkillCdMult: number; // Synthesis Lab Lv15 (clamped >= 0.75)
  baseExpeditionTimeMult: number; // Expedition Hangar Lv10
  baseExpeditionRewardMult: number; // Expedition Hangar Lv15 (normal expeditions, excludes diamonds)
  baseConsumableCraftDiscount: number; // Consumables Workshop Lv10/15
  baseConsumablePowerMult: number; // Consumables Workshop Lv15
  turrets: Partial<Record<GridStructureId, AggregatedTurretMastery>>;
  heroes: {
    titan: AggregatedHeroMastery;
    valkyrie: AggregatedHeroMastery;
    nova: AggregatedHeroMastery;
  };

  // ==================== CAMPAIGN / BOSSES / RAID / ABYSS / DAILY RIFT ====================
  campaignBastionHpMult: number;
  campaignStartBarrierPct: number; // Command Center Lv15 (0.15)
  campaignAllDamageMult: number; // Command Center Lv15 + Inferno Lv15
  campaignFireRateMult: number; // Hangar Lv15 + Turret Perimeter Lv10/15
  campaignCritChance: number; // Forge Lv10 + Early Radar Lv10
  campaignCritDamageBonus: number; // Forge Lv15 + Rail Lv15
  campaignArmorPierce: number; // Forge Lv15 + Laser Lv10
  campaignSkillPowerMult: number; // Plasma Synth Lv10/15 + Synthesis Lab Lv15
  campaignSkillCdReduction: number; // Capped at MASTERY_MAX_SKILL_CD_REDUCTION (0.25)
  campaignSkillCdMult: number; // 1 - campaignSkillCdReduction
  campaignControlDurationMult: number; // Synthesis Lab Lv10 + Cryo Lv10
  campaignComboDamageMult: number; // Plasma Synth Lv15
  campaignOverdriveGainMult: number; // Energy Reactor Lv10 + Overclock Lv15 + Nova Lv15
  campaignStartOverdrive: number; // Energy Reactor Lv15 (+20)
  campaignBastionRegenPctPer5s: number; // Nano Incubator Lv10/15
  campaignBarrierHealMult: number; // Nano Incubator Lv15 + Consumables Workshop Lv10/15
  campaignShieldCapacityMult: number; // Dome Generator Lv10/15 + Nova Lv15
  campaignDamageReduction: number; // Capped at MASTERY_MAX_DAMAGE_REDUCTION (0.20)
  campaignCombatGoldMult: number; // Alloy Factory Lv10/15
  campaignTacticalUpgradeCostMult: number; // Alloy Factory Lv15 (-8%)
  campaignBossDamageMult: number; // Radar Lv10/15 + Rail Lv10/15 + Inferno Lv10/15 + Valkyrie Lv10/15
  campaignEliteDamageMult: number; // Lab Lv15 + Early Radar Lv15 + Inferno Lv10
  campaignShieldedDamageMult: number; // Laser Lv15 + Tesla Lv10/15
  campaignSlowedDamageMult: number; // Cryo Lv15
  campaignCloseRangeDamageMult: number; // Flame Bunker Lv10/15
  campaignAoeDamageMult: number; // Mortar Lv10/15
  campaignAoeRadiusMult: number; // Mortar Lv15
  campaignDronePowerMult: number; // Hangar Lv10 + Turret Perimeter Lv15
  campaignFieldObjectBonusMult: number; // Workshop Lv15 + Radar Lv15
  campaignMissionAlloyMult: number; // Alloy Storage Lv10/15
  campaignMissionPlasmaMult: number; // Plasma Storage Lv10/15
  campaignMissionNanitesMult: number; // Nanite Bunker Lv10/15
  campaignMissionCrystalsMult: number; // Nanite Bunker Lv10/15
}

const EXCLUDED_IDS: ReadonlySet<string> = new Set([
  'energy_wall',
  'energy_gate',
  'emp_mine',
  'cryo_trap',
  'plasma_mine',
  'grav_mine',
  'diamond_mine',
]);

export const BUILDING_MASTERY_CATALOG: BuildingMasteryDef[] = [
  // ==================== А. ЦЕНТР И ЭКОНОМИКА ====================
  {
    buildingId: 'command_center',
    category: 'economy',
    name: 'Командный Центр',
    lv10: {
      cost: MASTERY_LV10_CORE_COST,
      title: 'Протокол Цитадели',
      baseSummary: '+10% макс. ОЗ всех построек в Обороне',
      campaignSummary: '+8% макс. ОЗ Бастиона',
    },
    lv15: {
      cost: MASTERY_LV15_CORE_COST,
      title: 'Омега-Эгида Штаба',
      baseSummary: 'Штаб начинает Оборону с энергощитом 20% от макс. ОЗ',
      campaignSummary: 'Старт боя с барьером 15% от макс. ОЗ и +5% ко всему урону',
    },
  },
  {
    buildingId: 'alloy_factory',
    category: 'economy',
    name: 'Завод Сплавов',
    lv10: {
      cost: MASTERY_LV10_CORE_COST,
      title: 'Конвейерная переплавка',
      baseSummary: '+12% добычи Сплава',
      campaignSummary: '+10% боевого золота с врагов',
    },
    lv15: {
      cost: MASTERY_LV15_CORE_COST,
      title: 'Омега-литейный комплекс',
      baseSummary: '+20% добычи Сплава и -5% затрат на ремонт в Обороне',
      campaignSummary: '+15% боевого золота и -8% цены тактических апгрейдов в бою',
    },
  },
  {
    buildingId: 'energy_reactor',
    category: 'economy',
    name: 'Энергореактор',
    lv10: {
      cost: MASTERY_LV10_CORE_COST,
      title: 'Сверхпроводящая шина',
      baseSummary: '+12% вырабатываемой энергии (МВт)',
      campaignSummary: '+10% скорости накопления Овердрайва',
    },
    lv15: {
      cost: MASTERY_LV15_CORE_COST,
      title: 'Омега-термояд',
      baseSummary: '+20% энергии (МВт) и +8% темпа стрельбы всех турелей',
      campaignSummary: '-8% отката всех активных навыков и старт боя с +20% Овердрайва',
    },
  },
  {
    buildingId: 'plasma_synthesizer',
    category: 'economy',
    name: 'Синтезатор Плазмы',
    lv10: {
      cost: MASTERY_LV10_CORE_COST,
      title: 'Магнитная фокусировка',
      baseSummary: '+12% добычи Квантовой плазмы',
      campaignSummary: '+6% урона всех активных навыков',
    },
    lv15: {
      cost: MASTERY_LV15_CORE_COST,
      title: 'Омега-коллайдер',
      baseSummary: '+22% добычи Плазмы и +10% урона энергетических турелей',
      campaignSummary: '+14% урона активных навыков и +10% урона комбо-реакций',
    },
  },
  {
    buildingId: 'nano_incubator',
    category: 'economy',
    name: 'Нано-инкубатор',
    lv10: {
      cost: MASTERY_LV10_CORE_COST,
      title: 'Симбиоз роевых нанитов',
      baseSummary: '+12% добычи Нанитов и +0.5% регенерации стен каждые 5с',
      campaignSummary: '+0.5% пассивной регенерации Бастиона каждые 5с',
    },
    lv15: {
      cost: MASTERY_LV15_CORE_COST,
      title: 'Омега-регенератор',
      baseSummary: '+22% добычи Нанитов и +10% эффективности ремонта в Обороне',
      campaignSummary: '+1.2% регенерации Бастиона/5с и +15% лечения «Барьера» и капсул',
    },
  },
  {
    buildingId: 'alloy_storage',
    category: 'economy',
    name: 'Склад Сплавов',
    lv10: {
      cost: MASTERY_LV10_CORE_COST,
      title: 'Плотное складирование',
      baseSummary: '+15% вместимости склада Сплава',
      campaignSummary: '+4% Сплава в наградах за прохождение миссий',
    },
    lv15: {
      cost: MASTERY_LV15_CORE_COST,
      title: 'Омега-терминал Сплава',
      baseSummary: '+30% вместимости склада и +8% офлайн-добычи Сплава',
      campaignSummary: '+10% Сплава в Кампании, Рейде и Бездне',
    },
  },
  {
    buildingId: 'plasma_storage',
    category: 'economy',
    name: 'Хранилище Плазмы',
    lv10: {
      cost: MASTERY_LV10_CORE_COST,
      title: 'Крио-сжатие резервуара',
      baseSummary: '+15% вместимости хранилища Плазмы',
      campaignSummary: '+4% Плазмы в наградах за прохождение миссий',
    },
    lv15: {
      cost: MASTERY_LV15_CORE_COST,
      title: 'Омега-капсула Плазмы',
      baseSummary: '+30% вместимости хранилища и +8% офлайн-добычи Плазмы',
      campaignSummary: '+10% Плазмы в Кампании, Рейде и Бездне',
    },
  },
  {
    buildingId: 'nanite_bunker',
    category: 'economy',
    name: 'Бункер Нанитов',
    lv10: {
      cost: MASTERY_LV10_CORE_COST,
      title: 'Крио-консервация нанитов',
      baseSummary: '+15% вместимости бункера Нанитов',
      campaignSummary: '+4% Нанитов и Кристаллов в наградах за миссии',
    },
    lv15: {
      cost: MASTERY_LV15_CORE_COST,
      title: 'Омега-хранилище Нанитов',
      baseSummary: '+30% вместимости бункера и +8% офлайн-добычи Нанитов',
      campaignSummary: '+10% Нанитов в Обороне и +6% Кристаллов в Кампании, Рейде и Бездне',
    },
  },

  // ==================== Б. ИНФРАСТРУКТУРА И ТЕХНОЛОГИИ ====================
  {
    buildingId: 'weapon_forge',
    category: 'infrastructure',
    name: 'Оружейная Кузница',
    lv10: {
      cost: MASTERY_LV10_CORE_COST,
      title: 'Прецизионная нарезка',
      baseSummary: '+8% урона всех турелей',
      campaignSummary: '+4% шанса крита оружия Героя',
    },
    lv15: {
      cost: MASTERY_LV15_CORE_COST,
      title: 'Омега-калибровка арсенала',
      baseSummary: '+15% урона турелей и +8% их шанса крита',
      campaignSummary: '+20% критического урона и +8% бронебоя для любого оружия',
    },
  },
  {
    buildingId: 'synthesis_lab',
    category: 'infrastructure',
    name: 'Лаборатория Синтеза',
    lv10: {
      cost: MASTERY_LV10_CORE_COST,
      title: 'Квантовый дешифратор',
      baseSummary: '+10% Техноданных за Оборону Цитадели',
      campaignSummary: '+8% длительности эффектов контроля и баффов навыков',
    },
    lv15: {
      cost: MASTERY_LV15_CORE_COST,
      title: 'Омега-нейросеть',
      baseSummary: '-8% отката тактических навыков в Обороне Цитадели',
      campaignSummary: '+12% силы всех навыков и +15% урона по элите и Мини-боссам',
    },
  },
  {
    buildingId: 'expedition_hangar',
    category: 'infrastructure',
    name: 'Ангар Экспедиций',
    lv10: {
      cost: MASTERY_LV10_CORE_COST,
      title: 'Форсажная логистика',
      baseSummary: '-8% времени экспедиций',
      campaignSummary: '+10% урона и длительности дронов-помощников в бою',
    },
    lv15: {
      cost: MASTERY_LV15_CORE_COST,
      title: 'Омега-эскадрилья',
      baseSummary: '+18% ресурсных наград обычных экспедиций (кроме Алмазов)',
      campaignSummary: '+8% темпа стрельбы Героя',
    },
  },
  {
    buildingId: 'consumables_workshop',
    category: 'infrastructure',
    name: 'Лаборатория Ульт',
    lv10: {
      cost: MASTERY_LV10_CORE_COST,
      title: 'Реакторный резонанс',
      baseSummary: '−10% к требуемому заряду Ульт Обороны',
      campaignSummary: '+10% лечения и щита от контейнеров и кнопки «Ремонт»',
    },
    lv15: {
      cost: MASTERY_LV15_CORE_COST,
      title: 'Омега-ядро Ульты',
      baseSummary: '−15% заряда и +20% силы всех Ульт Обороны',
      campaignSummary: '+15% силы «Ремонта/Барьера» и +20% урона объектов на поле',
    },
  },
  {
    buildingId: 'radar_array',
    category: 'infrastructure',
    name: 'Радарный Массив',
    lv10: {
      cost: MASTERY_LV10_CORE_COST,
      title: 'Дальнее сопровождение',
      baseSummary: '+8% дальности всех турелей базы',
      campaignSummary: '+6% урона по Боссам и Мини-боссам',
    },
    lv15: {
      cost: MASTERY_LV15_CORE_COST,
      title: 'Омега-целеуказание',
      baseSummary: '+15% дальности турелей и +12% Техноданных за Оборону',
      campaignSummary: '+10% урона по Боссам и +10% бонуса тактических объектов',
    },
  },

  // ==================== В. ОБОРОНИТЕЛЬНЫЕ БАШНИ ====================
  {
    buildingId: 'turret_perimeter',
    category: 'defense',
    name: 'Турельный Периметр',
    lv10: {
      cost: MASTERY_LV10_CORE_COST,
      title: 'Усиленный затвор',
      baseSummary: '+10% урона Турельных Периметров',
      campaignSummary: '+3% темпа стрельбы Героя',
    },
    lv15: {
      cost: MASTERY_LV15_CORE_COST,
      title: 'Омега-шквальный огонь',
      baseSummary: '+20% урона и +12% темпа стрельбы Турельных Периметров',
      campaignSummary: '+6% темпа стрельбы Героя и +15% урона боевых дронов/турелей',
    },
  },
  {
    buildingId: 'mortar_battery',
    category: 'defense',
    name: 'Осадная Мортира',
    lv10: {
      cost: MASTERY_LV10_CORE_COST,
      title: 'Осколочная гильза',
      baseSummary: '+10% урона Осадных Мортир',
      campaignSummary: '+4% урона по области',
    },
    lv15: {
      cost: MASTERY_LV15_CORE_COST,
      title: 'Омега-залп',
      baseSummary: '+20% урона и +15% радиуса взрыва Осадных Мортир',
      campaignSummary: '+8% урона и +8% радиуса взрывов по площади',
    },
  },
  {
    buildingId: 'laser_tower',
    category: 'defense',
    name: 'Лучевая Башня',
    lv10: {
      cost: MASTERY_LV10_CORE_COST,
      title: 'Кристальная линза',
      baseSummary: '+10% урона Лучевых Башен',
      campaignSummary: '+4% бронебоя оружия Героя',
    },
    lv15: {
      cost: MASTERY_LV15_CORE_COST,
      title: 'Омега-фокус',
      baseSummary: '+20% урона и +25% скорости разгона Лучевых Башен',
      campaignSummary: '+8% урона по щитам и бронированным целям',
    },
  },
  {
    buildingId: 'cryo_tower',
    category: 'defense',
    name: 'Крио-башня',
    lv10: {
      cost: MASTERY_LV10_CORE_COST,
      title: 'Азотный контур',
      baseSummary: '+10% дальности и длительности замедления Крио-башен',
      campaignSummary: '+4% длительности замедления и стазиса',
    },
    lv15: {
      cost: MASTERY_LV15_CORE_COST,
      title: 'Омега-мороз',
      baseSummary: '+20% урона и усиленное замедление Крио-башен',
      campaignSummary: '+8% урона по замедленным и оглушённым врагам',
    },
  },
  {
    buildingId: 'flame_bunker',
    category: 'defense',
    name: 'Огнемётный бункер',
    lv10: {
      cost: MASTERY_LV10_CORE_COST,
      title: 'Титановая заслонка',
      baseSummary: '+10% урона и ОЗ Огнемётных бункеров',
      campaignSummary: '+4% урона по врагам в ближней зоне Бастиона',
    },
    lv15: {
      cost: MASTERY_LV15_CORE_COST,
      title: 'Омега-напалм',
      baseSummary: '+20% урона и +20% дальности конуса Огнемётных бункеров',
      campaignSummary: '+8% урона по врагам, подошедшим к Бастиону',
    },
  },
  {
    buildingId: 'rail_tower',
    category: 'defense',
    name: 'Рельсовая башня',
    lv10: {
      cost: MASTERY_LV10_CORE_COST,
      title: 'Рельсы высокой тяги',
      baseSummary: '+10% урона Рельсовых башен',
      campaignSummary: '+4% урона по Боссам и Мини-боссам',
    },
    lv15: {
      cost: MASTERY_LV15_CORE_COST,
      title: 'Омега-гипервыстрел',
      baseSummary: '+20% урона и +1 пробиваемая цель у Рельсовых башен',
      campaignSummary: '+8% урона по Боссам и +10% критического урона',
    },
  },
  {
    buildingId: 'tesla_coil',
    category: 'defense',
    name: 'Тесла-катушка',
    lv10: {
      cost: MASTERY_LV10_CORE_COST,
      title: 'Медный резонатор',
      baseSummary: '+10% урона Тесла-катушек',
      campaignSummary: '+4% урона по энергощитам врагов',
    },
    lv15: {
      cost: MASTERY_LV15_CORE_COST,
      title: 'Омега-гроза',
      baseSummary: '+20% урона и +1 цель цепи у Тесла-катушек',
      campaignSummary: '+10% урона по щитам и бронированным целям',
    },
  },
  {
    buildingId: 'early_warning_radar',
    category: 'defense',
    name: 'Радар Раннего Оповещения',
    lv10: {
      cost: MASTERY_LV10_CORE_COST,
      title: 'Предиктивный сканер',
      baseSummary: '+10% бонуса дальности турелей от Такт. радара',
      campaignSummary: '+3% шанса крита Героя',
    },
    lv15: {
      cost: MASTERY_LV15_CORE_COST,
      title: 'Омега-пеленгатор',
      baseSummary: '+12% дальности и +6% шанса крита всех турелей',
      campaignSummary: '+6% урона по элитным врагам и Мини-боссам',
    },
  },
  {
    buildingId: 'overclock_tower',
    category: 'defense',
    name: 'Генератор Разгона',
    lv10: {
      cost: MASTERY_LV10_CORE_COST,
      title: 'Импульсная катушка',
      baseSummary: '+10% силы ауры ускорения турелей',
      campaignSummary: '-3% перезарядки активных навыков',
    },
    lv15: {
      cost: MASTERY_LV15_CORE_COST,
      title: 'Омега-резонатор',
      baseSummary: '+20% силы ауры и +0.6 кл. её радиуса',
      campaignSummary: '-6% отката навыков и +6% скорости набора Овердрайва',
    },
  },
  {
    buildingId: 'inferno_emitter',
    category: 'defense',
    name: 'Излучатель «Инферно»',
    lv10: {
      cost: MASTERY_LV10_CORE_COST,
      title: 'Плазменный отражатель',
      baseSummary: '+10% урона Излучателей «Инферно»',
      campaignSummary: '+4% урона по Боссам и элитным врагам',
    },
    lv15: {
      cost: MASTERY_LV15_CORE_COST,
      title: 'Омега-луч «Инферно»',
      baseSummary: '+20% урона и +30% скорости разгона луча',
      campaignSummary: '+8% урона по Боссам и +5% ко всему урону',
    },
  },
  {
    buildingId: 'dome_generator',
    category: 'defense',
    name: 'Генератор Купола',
    lv10: {
      cost: MASTERY_LV10_CORE_COST,
      title: 'Двойная обмотка поля',
      baseSummary: '+10% прочности щита Генераторов Купола',
      campaignSummary: '+6% макс. прочности щита Бастиона',
    },
    lv15: {
      cost: MASTERY_LV15_CORE_COST,
      title: 'Омега-купол Цитадели',
      baseSummary: '+20% прочности и +30% скорости перезарядки щита',
      campaignSummary: '+12% прочности щита Бастиона и -4% входящего урона',
    },
  },

  // ==================== Г. ПОСТЫ ГЕРОЕВ ====================
  {
    buildingId: 'hero_post_titan',
    category: 'heroes',
    name: 'Пост Авангарда (Титан)',
    lv10: {
      cost: MASTERY_LV10_CORE_COST,
      title: 'Закалка Авангарда',
      baseSummary: '+15% ОЗ и урона Титана в Обороне',
      campaignSummary: '+6% макс. ОЗ и брони Бастиона',
    },
    lv15: {
      cost: MASTERY_LV15_CORE_COST,
      title: 'Омега-бастион Титана',
      baseSummary: '+25% силы навыка Титана и -20% времени возрождения',
      campaignSummary: '-6% входящего урона по Бастиону',
    },
  },
  {
    buildingId: 'hero_post_valkyrie',
    category: 'heroes',
    name: 'Штаб Снайпера (Валькирия)',
    lv10: {
      cost: MASTERY_LV10_CORE_COST,
      title: 'Оптический захват',
      baseSummary: '+15% ОЗ и урона Валькирии в Обороне',
      campaignSummary: '+6% урона по Боссам и Мини-боссам',
    },
    lv15: {
      cost: MASTERY_LV15_CORE_COST,
      title: 'Омега-приговор Валькирии',
      baseSummary: '+25% силы навыка Валькирии и -20% времени возрождения',
      campaignSummary: '+12% урона по Боссам и Мини-боссам',
    },
  },
  {
    buildingId: 'hero_post_nova',
    category: 'heroes',
    name: 'Док Техноманта (Нова)',
    lv10: {
      cost: MASTERY_LV10_CORE_COST,
      title: 'Хроно-модуль Новы',
      baseSummary: '+15% ОЗ и урона Новы в Обороне',
      campaignSummary: '-5% перезарядки активных навыков',
    },
    lv15: {
      cost: MASTERY_LV15_CORE_COST,
      title: 'Омега-резонанс Новы',
      baseSummary: '+25% силы навыка Новы и -20% времени возрождения',
      campaignSummary: '+15% скорости заряда Овердрайва и +12% прочности щитов',
    },
  },
];

const MASTERY_MAP: ReadonlyMap<GridStructureId, BuildingMasteryDef> = new Map(
  BUILDING_MASTERY_CATALOG.map((def) => [def.buildingId, def])
);

export function isBuildingEligibleForMastery(buildingId: string): boolean {
  if (EXCLUDED_IDS.has(buildingId)) return false;
  return MASTERY_MAP.has(buildingId as GridStructureId);
}

export function getBuildingMasteryDef(
  buildingId: GridStructureId | string
): BuildingMasteryDef | null {
  if (EXCLUDED_IDS.has(buildingId)) return null;
  return MASTERY_MAP.get(buildingId as GridStructureId) ?? null;
}

export function getMaxLevelOfBuildingType(
  gridItems: BaseGridItem[] | undefined,
  buildingId: GridStructureId
): number {
  let maxLv = 0;
  for (const item of gridItems || []) {
    if (item.defId === buildingId && item.level > maxLv) {
      maxLv = item.level;
    }
  }
  return maxLv;
}

export function getBuildingMasteryState(
  unlocked: BuildingMasteryBuffsMap | undefined,
  buildingId: string
): { lv10: boolean; lv15: boolean } {
  const entry = unlocked?.[buildingId];
  return {
    lv10: Boolean(entry?.lv10),
    lv15: Boolean(entry?.lv15),
  };
}

function getOrCreateTurretEntry(
  turrets: Partial<Record<GridStructureId, AggregatedTurretMastery>>,
  id: GridStructureId
): AggregatedTurretMastery {
  let entry = turrets[id];
  if (!entry) {
    entry = {
      damageBonus: 0,
      fireRateBonus: 0,
      rangeBonus: 0,
      splashRadiusBonus: 0,
      extraChainTargets: 0,
      extraPierceTargets: 0,
      slowPowerBonus: 0,
      slowDurationBonus: 0,
      rampSpeedBonus: 0,
      hpBonus: 0,
      shieldStrengthBonus: 0,
      shieldRegenBonus: 0,
      auraEfficiencyBonus: 0,
      auraRadiusBonusCells: 0,
    };
    turrets[id] = entry;
  }
  return entry;
}

/**
 * Pure aggregator of all unlocked Lv.10 & Lv.15 Building Mastery Buffs.
 * Enforces strict soft caps: incoming damage reduction <= 20%, skill CD reduction <= 25%.
 */
export function computeBuildingMasteryBonuses(
  unlocked?: BuildingMasteryBuffsMap | null
): BuildingMasteryBonuses {
  const map = unlocked || {};

  let lv10Count = 0;
  let lv15Count = 0;

  let baseAllStructuresHpAdd = 0;
  let baseCcStartShieldPct = 0;
  let baseAlloyYieldAdd = 0;
  let basePlasmaYieldAdd = 0;
  let baseNanitesYieldAdd = 0;
  let baseAlloyOfflineBonus = 0;
  let basePlasmaOfflineBonus = 0;
  let baseNanitesOfflineBonus = 0;
  let baseAlloyStorageAdd = 0;
  let basePlasmaStorageAdd = 0;
  let baseNanitesStorageAdd = 0;
  let baseEnergyAdd = 0;
  let baseAllTurretFireRateAdd = 0;
  let baseAllTurretDamageAdd = 0;
  let baseAllTurretCritChance = 0;
  let baseAllTurretRangeAdd = 0;
  let baseEnergyTurretDamageAdd = 0;
  let baseWallRegenPctPer5s = 0;
  let baseRepairEfficiencyAdd = 0;
  let baseDefenseRepairDiscount = 0;
  let baseDefenseTechDataAdd = 0;
  let baseDefenseSkillCdRed = 0;
  let baseExpeditionTimeRed = 0;
  let baseExpeditionRewardAdd = 0;
  let baseConsumableCraftDiscount = 0;
  let baseConsumablePowerAdd = 0;

  const turrets: Partial<Record<GridStructureId, AggregatedTurretMastery>> = {};
  const heroes = {
    titan: { hpBonus: 0, damageBonus: 0, skillPowerBonus: 0, reviveTimeReduction: 0 },
    valkyrie: { hpBonus: 0, damageBonus: 0, skillPowerBonus: 0, reviveTimeReduction: 0 },
    nova: { hpBonus: 0, damageBonus: 0, skillPowerBonus: 0, reviveTimeReduction: 0 },
  };

  // Campaign accumulators
  let campaignBastionHpAdd = 0;
  let campaignStartBarrierPct = 0;
  let campaignAllDamageAdd = 0;
  let campaignFireRateAdd = 0;
  let campaignCritChance = 0;
  let campaignCritDamageBonus = 0;
  let campaignArmorPierce = 0;
  let campaignSkillPowerAdd = 0;
  let campaignSkillCdRed = 0;
  let campaignControlDurationAdd = 0;
  let campaignComboDamageAdd = 0;
  let campaignOverdriveGainAdd = 0;
  let campaignStartOverdrive = 0;
  let campaignBastionRegenPctPer5s = 0;
  let campaignBarrierHealAdd = 0;
  let campaignShieldCapacityAdd = 0;
  let campaignDamageReduction = 0;
  let campaignCombatGoldAdd = 0;
  let campaignTacticalCostRed = 0;
  let campaignBossDamageAdd = 0;
  let campaignEliteDamageAdd = 0;
  let campaignShieldedDamageAdd = 0;
  let campaignSlowedDamageAdd = 0;
  let campaignCloseRangeDamageAdd = 0;
  let campaignAoeDamageAdd = 0;
  let campaignAoeRadiusAdd = 0;
  let campaignDronePowerAdd = 0;
  let campaignFieldObjectBonusAdd = 0;
  let campaignMissionAlloyAdd = 0;
  let campaignMissionPlasmaAdd = 0;
  let campaignMissionNanitesAdd = 0;
  let campaignMissionCrystalsAdd = 0;

  for (const def of BUILDING_MASTERY_CATALOG) {
    const entry = map[def.buildingId];
    if (!entry) continue;
    const has10 = Boolean(entry.lv10);
    const has15 = Boolean(entry.lv15);
    if (!has10 && !has15) continue;

    if (has10) lv10Count += 1;
    if (has15) lv15Count += 1;

    switch (def.buildingId) {
      case 'command_center':
        if (has10) {
          baseAllStructuresHpAdd += 0.1;
          campaignBastionHpAdd += 0.08;
        }
        if (has15) {
          baseCcStartShieldPct += 0.2;
          campaignStartBarrierPct += 0.15;
          campaignAllDamageAdd += 0.05;
        }
        break;

      case 'alloy_factory':
        if (has10) {
          baseAlloyYieldAdd += 0.12;
          campaignCombatGoldAdd += 0.1;
        }
        if (has15) {
          baseAlloyYieldAdd += 0.2;
          baseDefenseRepairDiscount += 0.05;
          campaignCombatGoldAdd += 0.15;
          campaignTacticalCostRed += 0.08;
        }
        break;

      case 'energy_reactor':
        if (has10) {
          baseEnergyAdd += 0.12;
          campaignOverdriveGainAdd += 0.1;
        }
        if (has15) {
          baseEnergyAdd += 0.2;
          baseAllTurretFireRateAdd += 0.08;
          campaignSkillCdRed += 0.08;
          campaignStartOverdrive += 20;
        }
        break;

      case 'plasma_synthesizer':
        if (has10) {
          basePlasmaYieldAdd += 0.12;
          campaignSkillPowerAdd += 0.06;
        }
        if (has15) {
          basePlasmaYieldAdd += 0.22;
          baseEnergyTurretDamageAdd += 0.1;
          campaignSkillPowerAdd += 0.14;
          campaignComboDamageAdd += 0.1;
        }
        break;

      case 'nano_incubator':
        if (has10) {
          baseNanitesYieldAdd += 0.12;
          baseWallRegenPctPer5s += 0.005;
          campaignBastionRegenPctPer5s += 0.005;
        }
        if (has15) {
          baseNanitesYieldAdd += 0.22;
          baseRepairEfficiencyAdd += 0.1;
          campaignBastionRegenPctPer5s += 0.012;
          campaignBarrierHealAdd += 0.15;
        }
        break;

      case 'alloy_storage':
        if (has10) {
          baseAlloyStorageAdd += 0.15;
          campaignMissionAlloyAdd += 0.04;
        }
        if (has15) {
          baseAlloyStorageAdd += 0.3;
          baseAlloyOfflineBonus += 0.08;
          campaignMissionAlloyAdd += 0.1;
        }
        break;

      case 'plasma_storage':
        if (has10) {
          basePlasmaStorageAdd += 0.15;
          campaignMissionPlasmaAdd += 0.04;
        }
        if (has15) {
          basePlasmaStorageAdd += 0.3;
          basePlasmaOfflineBonus += 0.08;
          campaignMissionPlasmaAdd += 0.1;
        }
        break;

      case 'nanite_bunker':
        if (has10) {
          baseNanitesStorageAdd += 0.15;
          campaignMissionNanitesAdd += 0.04;
          campaignMissionCrystalsAdd += 0.04;
        }
        if (has15) {
          baseNanitesStorageAdd += 0.3;
          baseNanitesOfflineBonus += 0.08;
          campaignMissionNanitesAdd += 0.1;
          campaignMissionCrystalsAdd += 0.06;
        }
        break;

      case 'weapon_forge':
        if (has10) {
          baseAllTurretDamageAdd += 0.08;
          campaignCritChance += 0.04;
        }
        if (has15) {
          baseAllTurretDamageAdd += 0.15;
          baseAllTurretCritChance += 0.08;
          campaignCritDamageBonus += 0.2;
          campaignArmorPierce += 0.08;
        }
        break;

      case 'synthesis_lab':
        if (has10) {
          baseDefenseTechDataAdd += 0.1;
          campaignControlDurationAdd += 0.08;
        }
        if (has15) {
          baseDefenseSkillCdRed += 0.08;
          campaignSkillPowerAdd += 0.12;
          campaignEliteDamageAdd += 0.15;
        }
        break;

      case 'expedition_hangar':
        if (has10) {
          baseExpeditionTimeRed += 0.08;
          campaignDronePowerAdd += 0.1;
        }
        if (has15) {
          baseExpeditionRewardAdd += 0.18;
          campaignFireRateAdd += 0.08;
        }
        break;

      case 'consumables_workshop':
        if (has10) {
          baseConsumableCraftDiscount += 0.1;
          campaignBarrierHealAdd += 0.1;
        }
        if (has15) {
          baseConsumableCraftDiscount += 0.15;
          baseConsumablePowerAdd += 0.2;
          campaignBarrierHealAdd += 0.15;
          campaignFieldObjectBonusAdd += 0.2;
        }
        break;

      case 'radar_array':
        if (has10) {
          baseAllTurretRangeAdd += 0.08;
          campaignBossDamageAdd += 0.06;
        }
        if (has15) {
          baseAllTurretRangeAdd += 0.15;
          baseDefenseTechDataAdd += 0.12;
          campaignBossDamageAdd += 0.1;
          campaignFieldObjectBonusAdd += 0.1;
        }
        break;

      case 'turret_perimeter': {
        const t = getOrCreateTurretEntry(turrets, 'turret_perimeter');
        if (has10) {
          t.damageBonus += 0.1;
          campaignFireRateAdd += 0.03;
        }
        if (has15) {
          t.damageBonus += 0.2;
          t.fireRateBonus += 0.12;
          campaignFireRateAdd += 0.06;
          campaignDronePowerAdd += 0.15;
        }
        break;
      }

      case 'mortar_battery': {
        const t = getOrCreateTurretEntry(turrets, 'mortar_battery');
        if (has10) {
          t.damageBonus += 0.1;
          campaignAoeDamageAdd += 0.04;
        }
        if (has15) {
          t.damageBonus += 0.2;
          t.splashRadiusBonus += 0.15;
          campaignAoeDamageAdd += 0.08;
          campaignAoeRadiusAdd += 0.08;
        }
        break;
      }

      case 'laser_tower': {
        const t = getOrCreateTurretEntry(turrets, 'laser_tower');
        if (has10) {
          t.damageBonus += 0.1;
          campaignArmorPierce += 0.04;
        }
        if (has15) {
          t.damageBonus += 0.2;
          t.rampSpeedBonus += 0.25;
          campaignShieldedDamageAdd += 0.08;
        }
        break;
      }

      case 'cryo_tower': {
        const t = getOrCreateTurretEntry(turrets, 'cryo_tower');
        if (has10) {
          t.rangeBonus += 0.1;
          t.slowDurationBonus += 0.1;
          campaignControlDurationAdd += 0.04;
        }
        if (has15) {
          t.damageBonus += 0.2;
          t.slowPowerBonus += 0.12;
          campaignSlowedDamageAdd += 0.08;
        }
        break;
      }

      case 'flame_bunker': {
        const t = getOrCreateTurretEntry(turrets, 'flame_bunker');
        if (has10) {
          t.damageBonus += 0.1;
          t.hpBonus += 0.1;
          campaignCloseRangeDamageAdd += 0.04;
        }
        if (has15) {
          t.damageBonus += 0.2;
          t.rangeBonus += 0.2;
          campaignCloseRangeDamageAdd += 0.08;
        }
        break;
      }

      case 'rail_tower': {
        const t = getOrCreateTurretEntry(turrets, 'rail_tower');
        if (has10) {
          t.damageBonus += 0.1;
          campaignBossDamageAdd += 0.04;
        }
        if (has15) {
          t.damageBonus += 0.2;
          t.extraPierceTargets += 1;
          campaignBossDamageAdd += 0.08;
          campaignCritDamageBonus += 0.1;
        }
        break;
      }

      case 'tesla_coil': {
        const t = getOrCreateTurretEntry(turrets, 'tesla_coil');
        if (has10) {
          t.damageBonus += 0.1;
          campaignShieldedDamageAdd += 0.04;
        }
        if (has15) {
          t.damageBonus += 0.2;
          t.extraChainTargets += 1;
          campaignShieldedDamageAdd += 0.1;
        }
        break;
      }

      case 'early_warning_radar': {
        if (has10) {
          baseAllTurretRangeAdd += 0.06;
          campaignCritChance += 0.03;
        }
        if (has15) {
          baseAllTurretRangeAdd += 0.12;
          baseAllTurretCritChance += 0.06;
          campaignEliteDamageAdd += 0.06;
        }
        break;
      }

      case 'overclock_tower': {
        const t = getOrCreateTurretEntry(turrets, 'overclock_tower');
        if (has10) {
          t.auraEfficiencyBonus += 0.1;
          campaignSkillCdRed += 0.03;
        }
        if (has15) {
          t.auraEfficiencyBonus += 0.2;
          t.auraRadiusBonusCells += 0.6;
          campaignSkillCdRed += 0.06;
          campaignOverdriveGainAdd += 0.06;
        }
        break;
      }

      case 'inferno_emitter': {
        const t = getOrCreateTurretEntry(turrets, 'inferno_emitter');
        if (has10) {
          t.damageBonus += 0.1;
          campaignBossDamageAdd += 0.04;
          campaignEliteDamageAdd += 0.04;
        }
        if (has15) {
          t.damageBonus += 0.2;
          t.rampSpeedBonus += 0.3;
          campaignBossDamageAdd += 0.08;
          campaignAllDamageAdd += 0.05;
        }
        break;
      }

      case 'dome_generator': {
        const t = getOrCreateTurretEntry(turrets, 'dome_generator');
        if (has10) {
          t.shieldStrengthBonus += 0.1;
          campaignShieldCapacityAdd += 0.06;
        }
        if (has15) {
          t.shieldStrengthBonus += 0.2;
          t.shieldRegenBonus += 0.3;
          campaignShieldCapacityAdd += 0.12;
          campaignDamageReduction += 0.04;
        }
        break;
      }

      case 'hero_post_titan':
        if (has10) {
          heroes.titan.hpBonus += 0.15;
          heroes.titan.damageBonus += 0.15;
          campaignBastionHpAdd += 0.06;
        }
        if (has15) {
          heroes.titan.skillPowerBonus += 0.25;
          heroes.titan.reviveTimeReduction += 0.2;
          campaignDamageReduction += 0.06;
        }
        break;

      case 'hero_post_valkyrie':
        if (has10) {
          heroes.valkyrie.hpBonus += 0.15;
          heroes.valkyrie.damageBonus += 0.15;
          campaignBossDamageAdd += 0.06;
        }
        if (has15) {
          heroes.valkyrie.skillPowerBonus += 0.25;
          heroes.valkyrie.reviveTimeReduction += 0.2;
          campaignBossDamageAdd += 0.12;
        }
        break;

      case 'hero_post_nova':
        if (has10) {
          heroes.nova.hpBonus += 0.15;
          heroes.nova.damageBonus += 0.15;
          campaignSkillCdRed += 0.05;
        }
        if (has15) {
          heroes.nova.skillPowerBonus += 0.25;
          heroes.nova.reviveTimeReduction += 0.2;
          campaignOverdriveGainAdd += 0.15;
          campaignShieldCapacityAdd += 0.12;
        }
        break;
    }
  }

  // Enforce hard soft-caps
  const clampedCampaignDr = Math.min(MASTERY_MAX_DAMAGE_REDUCTION, campaignDamageReduction);
  const clampedCampaignCdRed = Math.min(MASTERY_MAX_SKILL_CD_REDUCTION, campaignSkillCdRed);
  const clampedDefenseCdRed = Math.min(MASTERY_MAX_SKILL_CD_REDUCTION, baseDefenseSkillCdRed);

  return {
    unlockedCount: lv10Count + lv15Count,
    lv10Count,
    lv15Count,

    baseAllStructuresHpMult: 1 + baseAllStructuresHpAdd,
    baseCcStartShieldPct,
    baseAlloyYieldMult: 1 + baseAlloyYieldAdd + baseAlloyOfflineBonus,
    basePlasmaYieldMult: 1 + basePlasmaYieldAdd + basePlasmaOfflineBonus,
    baseNanitesYieldMult: 1 + baseNanitesYieldAdd + baseNanitesOfflineBonus,
    baseAlloyOfflineBonus,
    basePlasmaOfflineBonus,
    baseNanitesOfflineBonus,
    baseAlloyStorageMult: 1 + baseAlloyStorageAdd,
    basePlasmaStorageMult: 1 + basePlasmaStorageAdd,
    baseNanitesStorageMult: 1 + baseNanitesStorageAdd,
    baseEnergyMult: 1 + baseEnergyAdd,
    baseAllTurretFireRateMult: 1 + baseAllTurretFireRateAdd,
    baseAllTurretDamageMult: 1 + baseAllTurretDamageAdd,
    baseAllTurretCritChance,
    baseAllTurretRangeMult: 1 + baseAllTurretRangeAdd,
    baseEnergyTurretDamageMult: 1 + baseEnergyTurretDamageAdd,
    baseWallRegenPctPer5s,
    baseRepairEfficiencyMult: 1 + baseRepairEfficiencyAdd,
    baseDefenseRepairDiscount: Math.min(0.2, baseDefenseRepairDiscount),
    baseDefenseTechDataMult: 1 + baseDefenseTechDataAdd,
    baseDefenseSkillCdMult: Math.max(0.75, 1 - clampedDefenseCdRed),
    baseExpeditionTimeMult: Math.max(0.7, 1 - baseExpeditionTimeRed),
    baseExpeditionRewardMult: 1 + baseExpeditionRewardAdd,
    baseConsumableCraftDiscount: Math.min(0.35, baseConsumableCraftDiscount),
    baseConsumablePowerMult: 1 + baseConsumablePowerAdd,
    turrets,
    heroes,

    campaignBastionHpMult: 1 + campaignBastionHpAdd,
    campaignStartBarrierPct,
    campaignAllDamageMult: 1 + campaignAllDamageAdd,
    campaignFireRateMult: 1 + campaignFireRateAdd,
    campaignCritChance,
    campaignCritDamageBonus,
    campaignArmorPierce: Math.min(0.35, campaignArmorPierce),
    campaignSkillPowerMult: 1 + campaignSkillPowerAdd,
    campaignSkillCdReduction: clampedCampaignCdRed,
    campaignSkillCdMult: Math.max(1 - MASTERY_MAX_SKILL_CD_REDUCTION, 1 - clampedCampaignCdRed),
    campaignControlDurationMult: 1 + campaignControlDurationAdd,
    campaignComboDamageMult: 1 + campaignComboDamageAdd,
    campaignOverdriveGainMult: 1 + campaignOverdriveGainAdd,
    campaignStartOverdrive: Math.min(50, campaignStartOverdrive),
    campaignBastionRegenPctPer5s,
    campaignBarrierHealMult: 1 + campaignBarrierHealAdd,
    campaignShieldCapacityMult: 1 + campaignShieldCapacityAdd,
    campaignDamageReduction: clampedCampaignDr,
    campaignCombatGoldMult: 1 + campaignCombatGoldAdd,
    campaignTacticalUpgradeCostMult: Math.max(0.75, 1 - campaignTacticalCostRed),
    campaignBossDamageMult: 1 + campaignBossDamageAdd,
    campaignEliteDamageMult: 1 + campaignEliteDamageAdd,
    campaignShieldedDamageMult: 1 + campaignShieldedDamageAdd,
    campaignSlowedDamageMult: 1 + campaignSlowedDamageAdd,
    campaignCloseRangeDamageMult: 1 + campaignCloseRangeDamageAdd,
    campaignAoeDamageMult: 1 + campaignAoeDamageAdd,
    campaignAoeRadiusMult: 1 + campaignAoeRadiusAdd,
    campaignDronePowerMult: 1 + campaignDronePowerAdd,
    campaignFieldObjectBonusMult: 1 + campaignFieldObjectBonusAdd,
    campaignMissionAlloyMult: 1 + campaignMissionAlloyAdd,
    campaignMissionPlasmaMult: 1 + campaignMissionPlasmaAdd,
    campaignMissionNanitesMult: 1 + campaignMissionNanitesAdd,
    campaignMissionCrystalsMult: 1 + campaignMissionCrystalsAdd,
  };
}

export interface MasterySummaryLine {
  label: string;
  value: string;
  capped?: boolean;
}

/**
 * Formats all currently active aggregate bonuses split into Base and Campaign lists
 * for the "Бонусы базы" / Command Center summary modal.
 */
export function buildMasterySummaryLists(bonuses: BuildingMasteryBonuses): {
  baseLines: MasterySummaryLine[];
  campaignLines: MasterySummaryLine[];
} {
  const pct = (mult: number) => `+${Math.round((mult - 1) * 100)}%`;
  const pctRaw = (val: number) => `+${Math.round(val * 100)}%`;
  const minusPct = (val: number) => `-${Math.round(val * 100)}%`;

  const baseLines: MasterySummaryLine[] = [];
  if (bonuses.baseAllStructuresHpMult > 1.001) {
    baseLines.push({ label: 'Макс. ОЗ всех построек в Обороне', value: pct(bonuses.baseAllStructuresHpMult) });
  }
  if (bonuses.baseCcStartShieldPct > 0) {
    baseLines.push({ label: 'Стартовый энергощит Штаба', value: `${Math.round(bonuses.baseCcStartShieldPct * 100)}% ОЗ` });
  }
  if (bonuses.baseEnergyMult > 1.001) {
    baseLines.push({ label: 'Выработка энергии (МВт)', value: pct(bonuses.baseEnergyMult) });
  }
  if (bonuses.baseAlloyYieldMult > 1.001) {
    baseLines.push({ label: 'Добыча Сплава', value: pct(bonuses.baseAlloyYieldMult) });
  }
  if (bonuses.basePlasmaYieldMult > 1.001) {
    baseLines.push({ label: 'Добыча Квантовой плазмы', value: pct(bonuses.basePlasmaYieldMult) });
  }
  if (bonuses.baseNanitesYieldMult > 1.001) {
    baseLines.push({ label: 'Добыча Нанитов', value: pct(bonuses.baseNanitesYieldMult) });
  }
  if (bonuses.baseAlloyStorageMult > 1.001) {
    baseLines.push({ label: 'Вместимость склада Сплава', value: pct(bonuses.baseAlloyStorageMult) });
  }
  if (bonuses.basePlasmaStorageMult > 1.001) {
    baseLines.push({ label: 'Вместимость хранилища Плазмы', value: pct(bonuses.basePlasmaStorageMult) });
  }
  if (bonuses.baseNanitesStorageMult > 1.001) {
    baseLines.push({ label: 'Вместимость бункера Нанитов', value: pct(bonuses.baseNanitesStorageMult) });
  }
  if (bonuses.baseAllTurretDamageMult > 1.001) {
    baseLines.push({ label: 'Урон всех турелей', value: pct(bonuses.baseAllTurretDamageMult) });
  }
  if (bonuses.baseEnergyTurretDamageMult > 1.001) {
    baseLines.push({ label: 'Урон энергетических турелей', value: pct(bonuses.baseEnergyTurretDamageMult) });
  }
  if (bonuses.baseAllTurretFireRateMult > 1.001) {
    baseLines.push({ label: 'Темп стрельбы всех турелей', value: pct(bonuses.baseAllTurretFireRateMult) });
  }
  if (bonuses.baseAllTurretCritChance > 0) {
    baseLines.push({ label: 'Шанс крита турелей', value: pctRaw(bonuses.baseAllTurretCritChance) });
  }
  if (bonuses.baseAllTurretRangeMult > 1.001) {
    baseLines.push({ label: 'Дальность всех турелей', value: pct(bonuses.baseAllTurretRangeMult) });
  }
  if (bonuses.baseWallRegenPctPer5s > 0) {
    baseLines.push({
      label: 'Регенерация стен каждые 5с',
      value: `+${Number((bonuses.baseWallRegenPctPer5s * 100).toFixed(1))}%`,
    });
  }
  if (bonuses.baseRepairEfficiencyMult > 1.001) {
    baseLines.push({ label: 'Эффективность ремонта', value: pct(bonuses.baseRepairEfficiencyMult) });
  }
  if (bonuses.baseDefenseRepairDiscount > 0) {
    baseLines.push({ label: 'Снижение затрат на ремонт', value: minusPct(bonuses.baseDefenseRepairDiscount) });
  }
  if (bonuses.baseDefenseTechDataMult > 1.001) {
    baseLines.push({ label: 'Техноданные за Оборону Цитадели', value: pct(bonuses.baseDefenseTechDataMult) });
  }
  if (bonuses.baseDefenseSkillCdMult < 0.999) {
    baseLines.push({
      label: 'Перезарядка навыков в Обороне Цитадели',
      value: minusPct(1 - bonuses.baseDefenseSkillCdMult),
    });
  }
  if (bonuses.baseExpeditionTimeMult < 0.999) {
    baseLines.push({
      label: 'Длительность экспедиций',
      value: minusPct(1 - bonuses.baseExpeditionTimeMult),
    });
  }
  if (bonuses.baseExpeditionRewardMult > 1.001) {
    baseLines.push({
      label: 'Награды обычных экспедиций',
      value: pct(bonuses.baseExpeditionRewardMult),
    });
  }
  if (bonuses.baseConsumableCraftDiscount > 0) {
    baseLines.push({
      label: 'Заряд Ульт Обороны',
      value: minusPct(bonuses.baseConsumableCraftDiscount),
    });
  }
  if (bonuses.baseConsumablePowerMult > 1.001) {
    baseLines.push({ label: 'Сила Ульт Обороны', value: pct(bonuses.baseConsumablePowerMult) });
  }

  // Per-turret specialized highlights
  const turretCount = Object.keys(bonuses.turrets).length;
  if (turretCount > 0) {
    baseLines.push({
      label: 'Усиленные типы турелей и башен',
      value: `${turretCount} шт.`,
    });
  }

  // Per-hero highlights
  const heroNames: Array<{ key: 'titan' | 'valkyrie' | 'nova'; label: string }> = [
    { key: 'titan', label: 'Титан' },
    { key: 'valkyrie', label: 'Валькирия' },
    { key: 'nova', label: 'Нова' },
  ];
  for (const h of heroNames) {
    const hb = bonuses.heroes[h.key];
    const parts: string[] = [];
    if (hb.hpBonus > 0) parts.push(`+${Math.round(hb.hpBonus * 100)}% ОЗ/урон`);
    if (hb.skillPowerBonus > 0) parts.push(`+${Math.round(hb.skillPowerBonus * 100)}% навык`);
    if (hb.reviveTimeReduction > 0) parts.push(`-${Math.round(hb.reviveTimeReduction * 100)}% возрожд.`);
    if (parts.length > 0) {
      baseLines.push({ label: `Герой «${h.label}» в Обороне`, value: parts.join(' · ') });
    }
  }

  const campaignLines: MasterySummaryLine[] = [];
  if (bonuses.campaignAllDamageMult > 1.001) {
    campaignLines.push({ label: 'Общий урон Героя', value: pct(bonuses.campaignAllDamageMult) });
  }
  if (bonuses.campaignFireRateMult > 1.001) {
    campaignLines.push({ label: 'Темп стрельбы Героя', value: pct(bonuses.campaignFireRateMult) });
  }
  if (bonuses.campaignCritChance > 0) {
    campaignLines.push({ label: 'Шанс крита оружия', value: pctRaw(bonuses.campaignCritChance) });
  }
  if (bonuses.campaignCritDamageBonus > 0) {
    campaignLines.push({ label: 'Критический урон', value: pctRaw(bonuses.campaignCritDamageBonus) });
  }
  if (bonuses.campaignArmorPierce > 0) {
    campaignLines.push({ label: 'Бронебой оружия', value: pctRaw(bonuses.campaignArmorPierce) });
  }
  if (bonuses.campaignSkillPowerMult > 1.001) {
    campaignLines.push({ label: 'Урон и сила активных навыков', value: pct(bonuses.campaignSkillPowerMult) });
  }
  if (bonuses.campaignSkillCdReduction > 0) {
    campaignLines.push({
      label: 'Перезарядка навыков (лимит 25%)',
      value: minusPct(bonuses.campaignSkillCdReduction),
      capped: bonuses.campaignSkillCdReduction >= MASTERY_MAX_SKILL_CD_REDUCTION - 0.001,
    });
  }
  if (bonuses.campaignComboDamageMult > 1.001) {
    campaignLines.push({ label: 'Урон комбо-реакций', value: pct(bonuses.campaignComboDamageMult) });
  }
  if (bonuses.campaignControlDurationMult > 1.001) {
    campaignLines.push({ label: 'Длительность контроля и баффов', value: pct(bonuses.campaignControlDurationMult) });
  }
  if (bonuses.campaignBossDamageMult > 1.001) {
    campaignLines.push({ label: 'Урон по Боссам и Мини-боссам', value: pct(bonuses.campaignBossDamageMult) });
  }
  if (bonuses.campaignEliteDamageMult > 1.001) {
    campaignLines.push({ label: 'Урон по элите и Мини-боссам', value: pct(bonuses.campaignEliteDamageMult) });
  }
  if (bonuses.campaignShieldedDamageMult > 1.001) {
    campaignLines.push({ label: 'Урон по щитам и броне', value: pct(bonuses.campaignShieldedDamageMult) });
  }
  if (bonuses.campaignSlowedDamageMult > 1.001) {
    campaignLines.push({ label: 'Урон по замедленным целям', value: pct(bonuses.campaignSlowedDamageMult) });
  }
  if (bonuses.campaignCloseRangeDamageMult > 1.001) {
    campaignLines.push({ label: 'Урон в ближней зоне Бастиона', value: pct(bonuses.campaignCloseRangeDamageMult) });
  }
  if (bonuses.campaignAoeDamageMult > 1.001) {
    campaignLines.push({ label: 'Урон по области', value: pct(bonuses.campaignAoeDamageMult) });
  }
  if (bonuses.campaignAoeRadiusMult > 1.001) {
    campaignLines.push({ label: 'Радиус взрывов по площади', value: pct(bonuses.campaignAoeRadiusMult) });
  }
  if (bonuses.campaignDronePowerMult > 1.001) {
    campaignLines.push({ label: 'Сила и длительность дронов', value: pct(bonuses.campaignDronePowerMult) });
  }
  if (bonuses.campaignBastionHpMult > 1.001) {
    campaignLines.push({ label: 'Макс. ОЗ Бастиона', value: pct(bonuses.campaignBastionHpMult) });
  }
  if (bonuses.campaignStartBarrierPct > 0) {
    campaignLines.push({ label: 'Стартовый барьер в бою', value: `${Math.round(bonuses.campaignStartBarrierPct * 100)}% ОЗ` });
  }
  if (bonuses.campaignShieldCapacityMult > 1.001) {
    campaignLines.push({ label: 'Прочность щита Бастиона', value: pct(bonuses.campaignShieldCapacityMult) });
  }
  if (bonuses.campaignDamageReduction > 0) {
    campaignLines.push({
      label: 'Снижение входящего урона (лимит 20%)',
      value: minusPct(bonuses.campaignDamageReduction),
      capped: bonuses.campaignDamageReduction >= MASTERY_MAX_DAMAGE_REDUCTION - 0.001,
    });
  }
  if (bonuses.campaignBastionRegenPctPer5s > 0) {
    campaignLines.push({
      label: 'Регенерация Бастиона каждые 5с',
      value: `+${Number((bonuses.campaignBastionRegenPctPer5s * 100).toFixed(1))}%`,
    });
  }
  if (bonuses.campaignBarrierHealMult > 1.001) {
    campaignLines.push({ label: 'Лечение «Барьера» и капсул', value: pct(bonuses.campaignBarrierHealMult) });
  }
  if (bonuses.campaignOverdriveGainMult > 1.001) {
    campaignLines.push({ label: 'Скорость набора Овердрайва', value: pct(bonuses.campaignOverdriveGainMult) });
  }
  if (bonuses.campaignStartOverdrive > 0) {
    campaignLines.push({ label: 'Стартовый заряд Овердрайва', value: `+${bonuses.campaignStartOverdrive}%` });
  }
  if (bonuses.campaignCombatGoldMult > 1.001) {
    campaignLines.push({ label: 'Боевое золото с врагов', value: pct(bonuses.campaignCombatGoldMult) });
  }
  if (bonuses.campaignTacticalUpgradeCostMult < 0.999) {
    campaignLines.push({
      label: 'Цена тактических апгрейдов',
      value: minusPct(1 - bonuses.campaignTacticalUpgradeCostMult),
    });
  }
  if (bonuses.campaignMissionAlloyMult > 1.001) {
    campaignLines.push({ label: 'Сплав в наградах миссий', value: pct(bonuses.campaignMissionAlloyMult) });
  }
  if (bonuses.campaignMissionPlasmaMult > 1.001) {
    campaignLines.push({ label: 'Плазма в наградах миссий', value: pct(bonuses.campaignMissionPlasmaMult) });
  }
  if (bonuses.campaignMissionNanitesMult > 1.001) {
    campaignLines.push({ label: 'Наниты в наградах миссий', value: pct(bonuses.campaignMissionNanitesMult) });
  }
  if (bonuses.campaignMissionCrystalsMult > 1.001) {
    campaignLines.push({ label: 'Кристаллы в наградах миссий', value: pct(bonuses.campaignMissionCrystalsMult) });
  }

  return { baseLines, campaignLines };
}
