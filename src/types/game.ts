export type SectorId =
  | 1
  | 2
  | 3
  | 4
  | 5
  | 6
  | 7
  | 8
  | 9
  | 10
  | 11
  | 12
  | 13
  | 14
  | 15
  | 16
  | 17
  | 18
  | 19
  | 20
  | 21
  | 22
  | 23
  | 24
  | 25
  | 26
  | 27
  | 28
  | 29
  | 30
  | 31
  | 32
  | 33
  | 34
  | 35
  | 36
  | 37
  | 38
  // Act III (5.0 "За Пределом")
  | 39
  | 40
  | 41
  | 42
  | 43
  | 44
  | 45
  | 46
  | 47
  | 48
  // Act IV–VI endgame sectors (49–60)
  | 49
  | 50
  | 51
  | 52
  | 53
  | 54
  | 55
  | 56
  | 57
  | 58
  | 59
  | 60
  // Acts 7–10 endgame sectors (61–100)
  | 61 | 62 | 63 | 64 | 65 | 66 | 67 | 68 | 69 | 70
  | 71 | 72 | 73 | 74 | 75 | 76 | 77 | 78 | 79 | 80
  | 81 | 82 | 83 | 84 | 85 | 86 | 87 | 88 | 89 | 90
  | 91 | 92 | 93 | 94 | 95 | 96 | 97 | 98 | 99 | 100;

export type EnemyType =
  | 'scout'
  | 'shieldbearer'
  | 'sapper'
  | 'phase_jumper'
  | 'medic'
  | 'juggernaut'
  | 'sniper'
  | 'carrier'
  // 12 new regular enemies (2.0)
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
  | 'commander'
  // 10 new regular enemies (4.0 Act II)
  | 'warper'
  | 'parasite'
  | 'cryo_drone'
  | 'siphon'
  | 'rammer'
  | 'reflector'
  | 'brood_queen'
  | 'linker'
  | 'volatile'
  | 'nexus_guard'
  // Original bosses (I–VIII) & legacy
  | 'boss_perimeter'
  | 'boss_engineer'
  | 'boss_core'
  | 'boss_cryo'
  | 'boss_architect'
  | 'boss_void'
  | 'boss_helios'
  | 'boss_omega'
  | 'boss_prism'
  | 'boss_singularity'
  | 'boss_magnetar'
  | 'boss_hydra'
  | 'boss_crimson'
  | 'boss_chronos'
  | 'boss_eternity'
  // 10 new bosses (IX–XVIII, 2.0)
  | 'boss_vulcan'
  | 'boss_stormbird'
  | 'boss_matriarch'
  | 'boss_corrosion_hydra'
  | 'boss_magnet_colossus'
  | 'boss_arsenal'
  | 'boss_chronos_x'
  | 'boss_megaconveyor'
  | 'boss_stardevourer'
  | 'boss_nexus_abs'
  // 10 new bosses (XIX–XXXVIII, 4.0 Act II)
  | 'boss_ice_leviathan'
  | 'boss_phantom_dreadnought'
  | 'boss_mirror_emperor'
  | 'boss_energy_devourer'
  | 'boss_titan_rammer'
  | 'boss_swarm_smith'
  | 'boss_triple_singularity'
  | 'boss_entropy_lord'
  | 'boss_high_inquisitor'
  | 'boss_primal_source'
  // 5 new regular enemies (5.0 Act III)
  | 'quantum_wraith'
  | 'void_weaver'
  | 'null_paladin'
  | 'rift_colossus'
  | 'chrono_archon'
  // 10 new bosses (XXXIX–XLVIII, 5.0 Act III)
  | 'boss_rift_sentinel'
  | 'boss_quantum_hydra'
  | 'boss_void_empress'
  | 'boss_tachyon_titan'
  | 'boss_astral_weaver'
  | 'boss_entropy_engine'
  | 'boss_eclipse_monarch'
  | 'boss_omega_prime'
  | 'boss_reality_eater'
  | 'boss_beyond_absolute'
  // 5 new regular enemies (6.0 Act IV)
  | 'astral_lancer'
  | 'singularity_orb'
  | 'entropy_sentinel'
  | 'abyssal_leecher'
  | 'cosmic_juggernaut'
  // 10 new bosses (XLIX–LVIII, 6.0 Act IV)
  | 'boss_abyss_warden'
  | 'boss_astral_seraph'
  | 'boss_gravity_archon'
  | 'boss_dark_forge_titan'
  | 'boss_prism_sovereign'
  | 'boss_pulsar_leviathan'
  | 'boss_chrono_nemesis'
  | 'boss_crimson_behemoth'
  | 'boss_supernova_avatar'
  | 'boss_eternal_horizon'
  | 'boss_astral_colossus'
  | 'boss_rift_overlord'
  // 8 new regular enemies (Acts 7–10)
  | 'grav_drifter'
  | 'corrosive_bomber'
  | 'chrono_stalker'
  | 'aegis_frigate'
  | 'prism_interceptor'
  | 'siege_breacher'
  | 'ew_saboteur'
  | 'reactor_kamikaze'
  // 40 new endgame bosses (Acts 7–10, Sectors 61–100)
  // Act 7: Осколки Горизонта (61–70)
  | 'boss_grav_horizon'
  | 'boss_debris_matriarch'
  | 'boss_orbital_shatter'
  | 'boss_vector_colossus'
  | 'boss_tidal_dreadnought'
  | 'boss_rift_bastion'
  | 'boss_apogee_warden'
  | 'boss_pulsar_cruiser'
  | 'boss_zero_g_archon'
  | 'boss_horizon_sovereign'
  // Act 8: Кузница Роя (71–80)
  | 'boss_forge_warden'
  | 'boss_acid_behemoth'
  | 'boss_slag_carrier'
  | 'boss_furnace_hydra'
  | 'boss_anvil_juggernaut'
  | 'boss_smelter_queen'
  | 'boss_molten_seraph'
  | 'boss_iron_leviathan'
  | 'boss_corrosive_overlord'
  | 'boss_swarm_foundry'
  // Act 9: Хроно-Сингулярность (81–90)
  | 'boss_chrono_sentinel'
  | 'boss_paradox_weaver'
  | 'boss_epoch_reaper'
  | 'boss_tachyon_monarch'
  | 'boss_dilation_titan'
  | 'boss_echo_empress'
  | 'boss_temporal_hydra'
  | 'boss_hourglass_colossus'
  | 'boss_entropy_chronos'
  | 'boss_singularity_prime'
  // Act 10: Предел Вечности (91–100)
  | 'boss_eternal_vanguard'
  | 'boss_void_harbinger'
  | 'boss_starfall_sovereign'
  | 'boss_astral_arbiter'
  | 'boss_nebula_emperor'
  | 'boss_omega_citadel'
  | 'boss_eclipse_seraphim'
  | 'boss_cosmic_architect'
  | 'boss_primal_absolute'
  | 'boss_eternity_apex';

export type SkillBranch =
  | 'assault'
  | 'control'
  | 'automation'
  | 'defense'
  | 'overclock'
  | 'tactics'
  | 'quantum';

export type SkillId =
  // 3 starter + 3 legacy unlockable (now in Lab Synthesis)
  | 'pulse_wave'
  | 'orbital_beam'
  | 'stasis_storm'
  | 'gravity_well'
  | 'interceptor_drone'
  | 'core_overcharge'
  // Branch 1: Штурм
  | 'plasma_barrage'
  | 'carpet_strike'
  | 'rail_salvo'
  | 'shrapnel_bomb'
  | 'solar_collapse'
  // Branch 2: Контроль
  | 'cryo_freeze'
  | 'emp_flash'
  | 'grav_rewind'
  | 'time_loop'
  | 'magnetic_trap'
  // Branch 3: Автоматизация
  | 'sentry_turret'
  | 'micro_drone_swarm'
  | 'laser_satellite'
  | 'demolition_drone'
  | 'auto_repair_drone'
  // Branch 4: Оборона
  | 'kinetic_barrier'
  | 'reflective_dome'
  | 'emergency_reset'
  | 'energy_absorption'
  | 'indestructibility'
  // Branch 5: Разгон
  | 'twin_barrel'
  | 'headhunter'
  | 'chain_resonance'
  | 'instant_intercept'
  | 'reactor_overdrive'
  // Branch 6: Тактика и Взлом
  | 'vulnerability_mark'
  | 'swarm_hack'
  | 'gold_impulse'
  | 'crystal_detonation'
  | 'acid_field'
  // Branch 7: Квантовый синтез (5.0)
  | 'quantum_singularity'
  | 'chrono_inversion'
  | 'photon_cataclysm'
  | 'aegis_protocol'
  | 'omega_resonance';

export type BuildingId =
  | 'command_center'
  | 'alloy_factory'
  | 'energy_reactor'
  | 'synthesis_lab'
  | 'turret_perimeter'
  | 'dome_generator'
  | 'weapon_forge'
  | 'radar_array';

export type GridStructureId =
  | BuildingId
  | 'plasma_synthesizer'
  | 'nano_incubator'
  | 'diamond_mine'
  | 'alloy_storage'
  | 'plasma_storage'
  | 'nanite_bunker'
  | 'expedition_hangar'
  | 'consumables_workshop'
  | 'laser_tower'
  | 'mortar_battery'
  | 'rail_tower'
  | 'flame_bunker'
  | 'cryo_tower'
  | 'tesla_coil'
  | 'inferno_emitter'
  | 'overclock_tower'
  | 'early_warning_radar'
  | 'energy_wall'
  | 'emp_mine'
  | 'cryo_trap'
  | 'hero_post_titan'
  | 'hero_post_valkyrie'
  | 'hero_post_nova';

export type GridCategory = 'economy' | 'defense' | 'walls' | 'infrastructure' | 'heroes';

export interface SpecializationOption {
  id: 'a' | 'b';
  name: string;
  effectSummary: string;
  coreCost: number;
}

export type SupportHeroKind = 'titan' | 'valkyrie' | 'nova';

export interface HeroPerkDef {
  level: 3 | 6 | 10;
  name: string;
  description: string;
}

export interface HeroPostInfo {
  heroKind: SupportHeroKind;
  heroName: string;
  roleTitle: string;
  skillName: string;
  skillCooldown: number;
  skillSummary: string;
  campaignSupportSummary?: string;
  perks?: HeroPerkDef[];
  hpBase: number;
  hpPerLevel: number;
  attackRange: number;
  attackDamage: number;
  attackRate: number;
}

export interface GridStructureDef {
  id: GridStructureId;
  category: GridCategory;
  name: string;
  shortName: string;
  role: string;
  description: string;
  bonusPerLevelLabel: string;
  accent: string;
  size: 1 | 2 | 3; // 3 = 3x3 Command Center, 2 = 2x2 major buildings & turrets, 1 = 1x1 walls/traps/radar
  maxLevel: number;
  baseAlloyCost: number;
  alloyCostStep: number;
  baseCrystalCost: number;
  crystalCostStep: number;
  plasmaCostFromLevel?: number;
  basePlasmaCost?: number;
  plasmaCostStep?: number;
  energyPerLevel: number; // negative = produces MW, positive = consumes MW
  hpBase: number;
  hpPerLevel: number;
  isWall?: boolean;
  isTrap?: boolean;
  isTurret?: boolean;
  isHeroPost?: boolean;
  heroInfo?: HeroPostInfo;
  attackRange?: number; // in grid cells
  attackDamage?: number;
  attackRate?: number;
  splashRadius?: number; // in grid cells
  overclockPlasmaCost: number;
  specializations: [SpecializationOption, SpecializationOption];
  syncsBuildingId?: BuildingId;
  unlockCcLevel?: number;
}

export type TurretFirePriority = 'nearest' | 'strongest' | 'fastest';

export interface BaseGridItem {
  uid: string;
  defId: GridStructureId;
  x: number; // 0..29
  y: number; // 0..29
  width: 1 | 2 | 3;
  height: 1 | 2 | 3;
  level: number;
  specId?: 'a' | 'b';
  overclockUntil?: number;
  buildEndsAt?: number;
  plasmaBoostsUsed?: number;
  priority?: TurretFirePriority;
  constructionEndTime?: number | null;
  constructionDuration?: number;
  constructionTargetLevel?: number;
  constructionSpent?: {
    alloy: number;
    crystals: number;
    plasma: number;
    nanites?: number;
    techData?: number;
    swarmCores?: number;
  };
  /** Independent accumulated resource inside a collector building (clamped to internal capacity). */
  storedAmount?: number;
  /** Wall-clock timestamp (ms) when this collector building's storedAmount was last synced or collected. */
  lastCollectedAt?: number;
}

export type ConsumableId =
  | 'nano_repair'
  | 'emp_strike'
  | 'plasma_overcharge'
  | 'citadel_shield';

export interface ConsumableDef {
  id: ConsumableId;
  name: string;
  shortName: string;
  description: string;
  accent: string;
  naniteCost: number;
  plasmaCost: number;
  maxStack: number;
  workshopLevelReq: number;
}

export type ExpeditionId =
  | 'perimeter_scout'
  | 'debris_salvage'
  | 'deep_scan'
  | 'rift_sweep'
  | 'void_crystal_search';

export interface ExpeditionDef {
  id: ExpeditionId;
  name: string;
  description: string;
  durationSec: number;
  durationLabel: string;
  hangarLevelReq: number;
  accent: string;
  maxConcurrent?: number;
  isDiamondExpedition?: boolean;
  rewards: {
    crystals: number;
    alloy: number;
    techData: number;
    plasma: number;
    nanites: number;
    swarmCores: number;
    diamonds?: number;
  };
}

export interface ActiveExpedition {
  uid: string;
  expeditionId: ExpeditionId;
  slotIndex?: number;
  startedAt: number;
  endsAt: number;
}

export interface BaseDefenseOutcome {
  victory: boolean;
  defeatReason?: 'hq_destroyed' | 'hero_lives';
  siegeLevel: number;
  ccHpPercent: number;
  structuresIntact: number;
  structuresTotal: number;
  wallsIntact: boolean;
  enemiesDefeated: number;
  bossDefeated: boolean;
  alloyEarned: number;
  techDataEarned: number;
  nanitesEarned: number;
  crystalsEarned: number;
  swarmCoresEarned: number;
  consumedItems: Partial<Record<ConsumableId, number>>;
}

export interface BuildingDef {
  id: BuildingId;
  name: string;
  shortName: string;
  role: string;
  description: string;
  bonusPerLevelLabel: string;
  accent: string;
  maxLevel: number;
  baseAlloyCost: number;
  alloyCostStep: number;
  baseCrystalCost: number;
  crystalCostStep: number;
  energyPerLevel: number; // negative = produces energy, positive = consumes energy
  padCoords: { x: number; y: number }; // schematic position in SVG 0..360 x 0..300
}

export type BaseDefenseUltId =
  | 'circular_barrage'
  | 'stasis_dome'
  | 'aegis_ward'
  | 'orbital_burn'
  | 'tesla_storm'
  | 'carpet_salvo'
  | 'gravity_singularity'
  | 'intercept_squadron'
  | 'annihilation_beam'
  | 'supernova_collapse';

export interface BaseState {
  buildings: Record<BuildingId, number>;
  lastAlloyCollectAt: number;
  lastPlasmaCollectAt: number;
  lastNanitesCollectAt: number;
  lastDiamondsCollectAt?: number;
  siegeLevel: number;
  gridItems: BaseGridItem[];
  expeditions: ActiveExpedition[];
  consumables: Record<ConsumableId, number>;
  selectedBaseDefenseUlt?: BaseDefenseUltId;
  expansionStage?: 0 | 1 | 2 | 3 | 4;
  onboardingClaimed?: string[];
  migratedTo16?: boolean;
  migratedTo24?: boolean;
  migratedTo30?: boolean;
  migratedTurrets2x2?: boolean;
}

export interface SkillSynthesisReq {
  labLevel: number;
  buildingId: BuildingId;
  buildingLevel: number;
  alloyCost: number;
  techDataCost: number;
  swarmCoreCost?: number;
}

export type ContractMetric = 'interceptKills' | 'crystalsBroken' | 'perfectMissions';

export interface SkillDef {
  id: SkillId;
  name: string;
  branch: SkillBranch;
  tier: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  shortHint: string;
  description: string;
  tierBonusLabel?: string;
  accent: string;
  baseCooldown: number;
  cooldownStep: number;
  maxLevel: number;
  upgradeBaseCost: number; // crystals
  upgradeCostStep: number;
  upgradeAlloyCost?: number; // alloy per level
  upgradeBonusLabel: string;
  isQuantum?: boolean;
  synthesis: SkillSynthesisReq | null; // null = starter unlocked
  contract?: {
    metric: ContractMetric;
    target: number;
    label: string;
  } | null;
}

export type WeaponId =
  | 'pulse_rifle'
  | 'plasma_scatter'
  | 'rail_lance'
  | 'arc_projector'
  | 'void_resonator'
  // 10 new weapons (2.0)
  | 'twin_gatling'
  | 'cryo_blizzard'
  | 'ricochet_disc'
  | 'acid_launcher'
  | 'wasp_missiles'
  | 'prism_laser'
  | 'grav_mortar'
  | 'shadow_sniper'
  | 'nova_rifle'
  | 'quantum_splitter'
  // 5 exotic weapons (5.0)
  | 'singularity_cannon'
  | 'tachyon_lance'
  | 'astral_helix'
  | 'chrono_reaver'
  | 'beyond_catalyst'
  // 5 Act IV boss weapons (6.0)
  | 'abyss_disruptor'
  | 'dark_star_cannon'
  | 'pulsar_storm_gun'
  | 'crimson_eclipse_blade'
  | 'eternity_sovereign'
  // 5 Diamond Shop elite weapons
  | 'star_annihilator'
  | 'tesla_storm_mk4'
  | 'eclipse_prism'
  | 'cryo_reaper'
  | 'quantum_devastator'
  // 10 new trophy weapons (Acts 7–10)
  | 'grav_impulsor'
  | 'resonance_carbine'
  | 'acid_sprayer'
  | 'plasma_trident'
  | 'inferno_rail'
  | 'chrono_rifle'
  | 'phase_shotgun'
  | 'void_annihilator'
  | 'omega_star_gatling'
  | 'eternity_blade';

export interface WeaponDef {
  id: WeaponId;
  name: string;
  tagline: string;
  description: string;
  isExotic?: boolean;
  unlockSource: 'starter' | 'forge' | 'boss' | 'diamond_shop';
  diamondPrice?: number;
  forgeUnlockLevel?: number; // 1..10 for Weapon Forge progression branch
  unlockBossId: EnemyType | null; // null = starter, forge or diamond_shop
  unlockBossName?: string; // Boss display name for UI badges and Arsenal
  unlockSectorId?: SectorId; // Campaign sector number for quick-jump
  unlockMissionId?: string; // Exact Campaign boss mission ID (e.g. '3-4', '38-5')
  unlockLabel: string;
  damageMult: number;
  fireRateMult: number;
  armorPierce: number; // 0..1
  pierceCount: number;
  splashRadius: number;
  splashMult: number;
  chainEveryNShots: number;
  chainTargetsCount?: number;
  chainArcDamageMult?: number;
  rampPerHit: number;
  rampMaxBonus: number;
  // 2.0 mechanics
  gatlingRampPerShot?: number;
  gatlingMaxBonus?: number;
  cryoSlowDuration?: number;
  cryoBonusVsSlowed?: number;
  guaranteedRicochetMult?: number;
  acidPoolDuration?: number;
  burnPoolDuration?: number;
  homingSalvoCount?: number;
  continuousBeamRamp?: number;
  knockbackPower?: number;
  baseCritBonus?: number;
  critDamageMult?: number;
  novaEveryNShots?: number;
  splitOnKillCount?: number;
  // 5.0 exotic mechanics
  singularityPull?: boolean;
  singularityPullMult?: number;
  burnDamageMult?: number;
  chainSlowPct?: number;
  executeThreshold?: number;
  cooldownRefundOnKill?: number;
  vulnerabilizeOnHit?: number;
  projectileColor: string;
}

export type HeroSkinId =
  | 'vanguard_default'
  | 'crimson_valkyrie'
  | 'cryo_seraph'
  | 'solar_archon'
  | 'void_phantom'
  | 'beyond_ascendant'
  // 10 Diamond Shop skins
  | 'cyber_ghost'
  | 'crimson_centurion'
  | 'arctic_wolf'
  | 'golden_praetorian'
  | 'toxic_reaper'
  | 'void_valkyrie'
  | 'solar_titan'
  | 'neon_ronin'
  | 'singularity_suit'
  | 'chrono_warden'
  // 3 Prestige Mode-Record skins (Abyss, Reflex Polygon, Deep Raid)
  | 'abyss_sovereign'
  | 'reflex_striker'
  | 'raid_vanguard';

export type CommanderTitleId =
  | 'recruit_perimeter'
  | 'abyss_walker'
  | 'abyss_legend'
  | 'reflex_ace'
  | 'reflex_lightning'
  | 'raid_raider'
  | 'raid_conqueror'
  | 'flagship_hunter'
  | 'codex_archivist'
  | 'flawless_tactician';

export interface CommanderTitleDef {
  id: CommanderTitleId;
  name: string;
  sourceLabel: string;
  requirementLabel: string;
  accentColor: string;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
}

export interface HeroSkinDef {
  id: HeroSkinId;
  name: string;
  tagline: string;
  description: string;
  unlockLabel: string;
  diamondPrice?: number;
  primaryColor: string;
  secondaryColor: string;
  coreColor: string;
  hullColor: string;
  trailColor?: string;
  wingStyle:
    | 'standard'
    | 'blade'
    | 'seraph'
    | 'crown'
    | 'phantom'
    | 'prismatic'
    | 'stealth'
    | 'centurion'
    | 'wolf'
    | 'praetorian'
    | 'toxic'
    | 'valkyrie'
    | 'titan'
    | 'ronin'
    | 'singularity'
    | 'chrono';
}

export type MusicThemeId = 'adaptive' | 'synthwave' | 'ambient';

export type DeepRaidMutatorId =
  | 'swift_swarm'
  | 'iron_carapace'
  | 'fragile_shield'
  | 'overclocked_foes'
  | 'elite_vanguard'
  | 'twin_boss';

export interface DeepRaidMutatorDef {
  id: DeepRaidMutatorId;
  name: string;
  description: string;
  rewardBonusPct: number;
  accent: string;
}

export interface DeepRaidRecord {
  id: string;
  dateIso: string;
  depth: number;
  score: number;
  sectorName: string;
  mutatorCount: number;
  victory: boolean;
  wavesCleared: number;
}

export interface DeepRaidProgress {
  bestDepth: number;
  bestScore: number;
  totalRating: number;
  totalRuns: number;
  victories: number;
  claimedRatingMilestones: number[];
  recentRuns: DeepRaidRecord[];
}

export type FieldObjectKind =
  | 'crystal'
  | 'emp_cell'
  | 'repair_pod'
  // 8 new interactive objects (2.0)
  | 'emp_mine'
  | 'plasma_barrel'
  | 'data_capsule'
  | 'repair_container'
  | 'overclock_beacon'
  | 'cooldown_reset'
  | 'grav_anchor'
  | 'gold_safe';

export type MissionObjectiveType =
  | 'survive_waves'
  | 'blitz_breakthrough'
  | 'collect_crystals'
  | 'destroy_shieldbearers'
  | 'destroy_medics'
  | 'timed_elimination'
  | 'defeat_miniboss'
  | 'defeat_boss'
  | 'endless_survival'
  | 'base_siege';

export type LocationModifierType =
  | 'none'
  | 'ion_storm'
  | 'overheat'
  | 'cryo_storm'
  | 'gravity_shift'
  | 'time_anomaly'
  | 'solar_flare'
  | 'quantum_resonance'
  | 'prism_overclock'
  | 'singularity_surge'
  | 'magnetic_pulse'
  | 'nanite_swarm'
  | 'crimson_overdrive'
  | 'chrono_rift'
  | 'eternity_collapse'
  // 10 new sector modifiers (IX–XVIII, 2.0)
  | 'lava_eruptions'
  | 'tailwind_storm'
  | 'digital_fog'
  | 'corrosion'
  | 'polarity_shift'
  | 'minefield'
  | 'duplication'
  | 'conveyor'
  | 'meteor_shower'
  | 'singularity_flux'
  // Act II modifiers (XIX–XXXVIII, 4.0)
  | 'act2_cryo_corona'
  | 'act2_fleet_wreckage'
  | 'act2_plasma_storm'
  | 'act2_mirror_prism'
  | 'act2_monolith_shadow'
  | 'act2_acid_belt'
  | 'act2_resonance_tunnel'
  | 'act2_sun_shard'
  | 'act2_cyber_necropolis'
  | 'act2_gravity_pit'
  | 'act2_titan_forge'
  | 'act2_echo_nebula'
  | 'act2_inquisition'
  | 'act2_quantum_seam'
  | 'act2_supernova'
  | 'act2_swarm_bastion'
  | 'act2_shadow_labyrinth'
  | 'act2_entropy_limit'
  | 'act2_architect_gate'
  | 'act2_singularity_source'
  // Act III modifiers (XXXIX–XLVIII, 5.0)
  | 'act3_quantum_drift'
  | 'act3_void_tides'
  | 'act3_tachyon_surge'
  | 'act3_null_field'
  | 'act3_astral_mirror'
  | 'act3_entropy_cascade'
  | 'act3_eclipse_corona'
  | 'act3_omega_nexus'
  | 'act3_reality_fracture'
  | 'act3_beyond_horizon'
  // Act IV modifiers (XLIX–LVIII, 6.0)
  | 'act4_abyss_rift'
  | 'act4_astral_storm'
  | 'act4_collapse_field'
  | 'act4_dark_forge'
  | 'act4_prism_horizon'
  | 'act4_pulsar_ring'
  | 'act4_eternity_edge'
  | 'act4_crimson_nebula'
  | 'act4_supernova_throne'
  | 'act4_eternal_nexus'
  | 'act4_astral_monolith'
  | 'act4_rift_heart';

export interface SectorPalette {
  bgTop: string;
  bgBottom: string;
  laneFill: string;
  laneActiveFill: string;
  laneBorder: string;
  gridLine: string;
  allyPrimary: string;
  allySecondary: string;
  enemyPrimary: string;
  enemyAccent: string;
  accentHex: string;
  surfaceTint: string;
}

export interface SectorConfig {
  id: SectorId;
  roman: string;
  name: string;
  subtitle: string;
  modifierType: LocationModifierType;
  modifierName: string;
  modifierDescription: string;
  lore: string;
  palette: SectorPalette;
}

export type LaneIndex = 0 | 1 | 2 | 3;

export interface WaveSpawnEntry {
  type: EnemyType;
  count: number;
  interval: number;
  delay?: number;
  lanes?: LaneIndex[];
  elite?: boolean;
}

export interface WaveConfig {
  spawns: WaveSpawnEntry[];
  crystals?: number;
  empCells?: number;
  repairPods?: number;
  fieldItems?: Partial<Record<FieldObjectKind, number>>;
  iskraHint?: string;
}

export type MiniBossArchetype =
  | 'phantom_assassin'
  | 'swarm_leech'
  | 'mirror_warden'
  | 'tech_saboteur'
  | 'brood_catapult'
  | 'assault_sniper'
  // 6 new archetypes (Acts 7–10)
  | 'grav_centurion'
  | 'cryo_phantom'
  | 'plasma_inquisitor'
  | 'chrono_weaver'
  | 'brood_incubator'
  | 'obsidian_reaper';

export type MiniBossAbilityId =
  | 'evade_dash'
  | 'agile_roam'
  | 'ranged_burst'
  | 'melee_strike'
  | 'throw_minions'
  | 'stealth_cloak'
  | 'invuln_shell'
  | 'ally_siphon'
  | 'skill_jam'
  | 'damage_reflect';

export interface MiniBossConfig {
  id: string;
  name: string;
  archetype: MiniBossArchetype;
  archetypeLabel: string;
  accentColor: string;
  abilities: MiniBossAbilityId[];
  /** 0.35..0.45 of the sector's main Boss HP */
  hpRatioOfSectorBoss: number;
  /** 0.65..0.75 of standard scout movement speed */
  speedRatioOfScout: number;
  bonusGold: number;
  bonusAlloy: number;
  bonusCrystals: number;
}

export interface MissionConfig {
  id: string;
  index: number;
  sectorId: SectorId;
  numberInSector: 1 | 2 | 3 | 4 | 5;
  name: string;
  objectiveType: MissionObjectiveType;
  objectiveLabel: string;
  targetCount: number;
  timeLimitSec?: number;
  bossType?: EnemyType;
  bossIsOmega?: boolean;
  miniBoss?: MiniBossConfig;
  crystalRewardFirst: number;
  crystalRewardReplay: number;
  alloyReward?: number;
  techDataReward?: number;
  briefing: string;
  bossIntroLine?: string;
  bossPhaseTwoLine?: string;
  waves: WaveConfig[];
  isEndless?: boolean;
  isBaseSiege?: boolean;
  siegeLevel?: number;
  isDeepRaid?: boolean;
  deepRaidDepth?: number;
  deepRaidMutators?: DeepRaidMutatorId[];
  deepRaidRewardMult?: number;
  deepRaidSectorName?: string;
  laneCount?: 3 | 4;
  isBlitz?: boolean;
  blitzTotalEnemies?: number;
  isDailyRift?: boolean;
  dailyRift?: DailyRiftMissionData;
  /** Стартовая волна/комната (1-based) для быстрого телепорта из Режима Админа */
  adminStartWave?: number;
}

export type DailyRiftPrimaryId =
  | 'commander_hunt'
  | 'glass_cannon'
  | 'hyper_accel'
  | 'energy_storm'
  | 'overheat_mode'
  | 'sniper_range'
  | 'adrenaline_sprint'
  // New unique diamond challenges
  | 'bastion_corrosion'
  | 'elite_hunt';

export type DailyRiftTacticalId =
  | 'infected_lane'
  | 'chain_detonation'
  | 'swarm_shields'
  | 'phantom_vanguard'
  | 'vampiric_swarm'
  | 'arsenal_jam'
  | 'gravity_shift_rift'
  // New unique tactical debuffs
  | 'chrono_glitch'
  | 'stunning_storm'
  | 'shield_lockdown'
  | 'mirror_swarm';

export type DailyRiftDifficultyTier = 'hard' | 'extreme';

export interface DailyRiftProgress {
  lastCompletedDate: string | null;
  streak: number;
  totalCompleted: number;
}

export interface DailyRiftScalingProfile {
  effectiveDps: number;
  effectiveBastionHp: number;
  rawBastionMaxHp: number;
  squadPower: number;
  maxUnlockedSector: number;
  actIndex: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;
  modifierDifficultyFactor: number;
  baseMobHp: number;
  baseEliteHp: number;
  baseMiniBossHp: number;
  contactMobDamage: number;
  rangedBoltDamage: number;
  maxEnemySpeed: number;
  maxHeavySpeed: number;
  maxBoltSpeed: number;
  interWavePauseSec: number;
}

export interface DailyRiftRewardPreview {
  diamonds: number;
  crystals: number;
  swarmCores: number;
  baseDiamonds: number;
  baseCrystals: number;
  baseSwarmCores: number;
  extremeBonusApplied: boolean;
  effectiveStreak: number;
  streakResourceBonusPct: number;
  streakDiamondBonus: number;
}

export interface DailyRiftMissionData {
  dateKey: string;
  title: string;
  primaryId: DailyRiftPrimaryId;
  tacticalId: DailyRiftTacticalId;
  difficultyTier: DailyRiftDifficultyTier;
  totalDifficultyWeight: number;
  scaling: DailyRiftScalingProfile;
  rewards: DailyRiftRewardPreview;
  alreadyCompletedToday: boolean;
  commanderMiniBosses?: MiniBossConfig[];
}

export interface DailyRiftHudState {
  primaryId: DailyRiftPrimaryId;
  tacticalId: DailyRiftTacticalId;
  difficultyTier: DailyRiftDifficultyTier;
  overheatRatio: number; // 0..1
  overheated: boolean;
  swapBoostTimer: number;
  adrenalineStacks: number;
  adrenalineTimer: number;
  infectedLane: LaneIndex | null;
  infectedLanes: LaneIndex[];
  infectedWarnTimer: number;
  infectedActiveTimer: number;
  gravWarnTimer: number;
  gravDir: -1 | 0 | 1;
  commandersDefeated: number;
  commandersTotal: number;
  nextCommanderTimer: number;
  glassCannon: boolean;
  jamDamageBoostActive: boolean;
  chronoGlitchActiveTimer?: number;
  stormWarnLane?: LaneIndex | null;
  stormWarnTimer?: number;
  corrosionKillsToHeal?: number;
}

export type GarrisonBranch = 'firepower' | 'armor' | 'tactical_ai' | 'nano_armor';

export interface GarrisonUpgradesState {
  firepowerLevel: number;
  armorLevel: number;
  tacticalAiLevel?: number;
  nanoArmorLevel?: number;
}

export type TechProtocolId =
  | 'build_optimization'
  | 'drone_logistics'
  | 'skill_sync'
  | 'crit_calibration'
  | 'combo_resonator'
  | 'module_breaker'
  | 'bastion_nano_regen'
  | 'perimeter_self_repair'
  | 'hero_nano_revive'
  | 'consumable_trap_amp'
  | 'quantum_collector';

export type TechProtocolsState = Record<TechProtocolId, number>;

export interface EnemyArchiveEntry {
  type: EnemyType;
  name: string;
  role: string;
  threatLevel: string;
  description: string;
  tactic: string;
  accentColor: string;
}

export interface FieldObjectArchiveEntry {
  kind: FieldObjectKind;
  name: string;
  role: string;
  effectSummary: string;
  description: string;
  tactic: string;
  accentColor: string;
}

export type DiscoveryId = EnemyType | FieldObjectKind;

export interface DiscoveryEvent {
  id: DiscoveryId;
  category: 'enemy' | 'boss' | 'item';
  enemyType?: EnemyType;
  itemKind?: FieldObjectKind;
}

export interface WaveBannerEvent {
  waveNumber: number;
  totalWaves: number | null;
  threatPercent: number;
  eliteChancePercent: number;
  isFinaleAssault: boolean;
  customTitle?: string;
  subtitle?: string;
  isBossWave?: boolean;
}

export interface RogueliteUpgrade {
  id: string;
  name: string;
  description: string;
  tag: string;
  maxStacks: number;
  icon:
    | 'ricochet'
    | 'crit'
    | 'slow'
    | 'turret'
    | 'cooldown'
    | 'pierce'
    | 'blast'
    | 'gold'
    | 'lightning'
    | 'overdrive'
    | 'frost';
}

export type MetaUpgradeKey = 'attack' | 'bastionHp' | 'goldIncome' | 'skillPower';

export interface MetaUpgradeDef {
  key: MetaUpgradeKey;
  name: string;
  description: string;
  maxLevel: number;
  baseCost: number;
  costStep: number;
  effectPerLevelLabel: string;
}

export type AchievementCategory =
  | 'campaign'
  | 'slayer'
  | 'bosses'
  | 'base_build'
  | 'base_defense'
  | 'arsenal'
  | 'lab_skills'
  | 'mastery'
  | 'field_objects'
  | 'economy';

export type AchievementId = string;

export interface PlayerStats {
  totalEnemiesDefeated: number;
  flawlessWinsCount: number;
  totalCrystalsDestroyed: number;
  totalSappersDefused: number;
  totalOverdrivesUsed: number;
  totalBossesDefeated: number;
  totalInterceptKills: number;
  maxBarrierShieldReached: boolean;
  // 2.0 expanded counters for 100 achievements
  totalEliteDefeated: number;
  enemiesByType: Partial<Record<EnemyType, number>>;
  // 7–10 Acts & Fatality / Daily Contract counters (optional for full backward compatibility)
  seenFatalities?: BossDefeatAnimType[];
  act7to10EnemiesDefeated?: number;
  dailyContractsCompleted?: number;
  miniBossesDefeated?: number;
  fourLaneDodges?: number;
  fieldObjectsByKind: Partial<Record<FieldObjectKind, number>>;
  bossModulesDestroyed: number;
  siegesWon: number;
  flawlessSieges: number;
  highestSiegeLevel: number;
  weaponsUsedWins: Partial<Record<WeaponId, number>>;
  skillsUsedTotal: number;
  tacticalUpgradesBought: number;
  damageBreakdown?: {
    weapon: number;
    skills: number;
    intercept: number;
    turrets: number;
  };
  goldSpentInCombat: number;
  goldEarnedTotal: number;
  streakFlawlessMissions: number;
  bestFlawlessStreak: number;
  alloyCollectedTotal: number;
  techDataCollectedTotal: number;
  // Expanded counters for 100 cross-mode missions (all optional for backward save compatibility)
  boss4LaneWins?: number;
  supportHeroCalls?: number;
  perfectDodges?: number;
  debuffsCleared?: number;
  comboResonances?: number;
  plasmaCollectedTotal?: number;
  nanitesCollectedTotal?: number;
  consumablesCraftedTotal?: number;
  expeditionsLaunchedTotal?: number;
  siegeBossesDefeated?: number;
  siegeSynergiesActivated?: number;
  raidArtifactsCollected?: number;
  raidNoHealWins?: number;
  raidWinStreak?: number;
  endlessBestRunEnemies?: number;
  endlessBestRunCrystals?: number;
}

export type DailyQuestId =
  | 'kill_50'
  | 'kill_120'
  | 'flawless_win'
  | 'win_2_missions'
  | 'three_stars'
  | 'break_crystals_5'
  | 'defuse_sappers_6'
  | 'use_overdrive_2'
  | 'use_skills_6'
  | 'defeat_boss_1';

export interface DailyQuestProgressItem {
  questId: DailyQuestId;
  progress: number;
  claimed: boolean;
}

export interface DailyQuestsState {
  dateKey: string;
  quests: DailyQuestProgressItem[];
  bonusClaimed: boolean;
}

export type TutorialStepId =
  | 'combat_controls'
  | 'combat_skill'
  | 'go_base'
  | 'base_forge'
  | 'go_hero_arsenal'
  | 'equip_weapon'
  | 'boss_dodge'
  | 'go_citadel_defense'
  | 'done';

export interface TutorialFlags {
  combatControlsSeen?: boolean;
  combatSkillSeen?: boolean;
  baseCollectSeen?: boolean;
  baseForgeSeen?: boolean;
  weaponEquipSeen?: boolean;
  bossDodgeSeen?: boolean;
  citadelDefenseSeen?: boolean;
}

export interface PlayerProgress {
  unlockedMissionIndex: number;
  missionStars: Record<string, number>;
  crystals: number;
  alloy: number;
  techData: number;
  plasma: number;
  nanites: number;
  swarmCores: number;
  diamonds: number;
  claimedBossDiamondIds: string[];
  garrison?: GarrisonUpgradesState;
  techProtocols?: TechProtocolsState;
  base: BaseState;
  metaUpgrades: Record<MetaUpgradeKey, number>;
  discoveredEnemies: EnemyType[];
  clearedSectors: SectorId[];
  campaignCompleted: boolean;
  muted: boolean;
  musicVolume: number;
  sfxVolume: number;
  stats: PlayerStats;
  claimedAchievements: AchievementId[];
  claimedMissions100?: string[];
  seenIntelIds: DiscoveryId[];
  dailyQuests: DailyQuestsState;
  selectedWeapon: WeaponId;
  unlockedWeapons: WeaponId[];
  equippedSkills: SkillId[];
  unlockedSkills: SkillId[];
  skillLevels: Record<SkillId, number>;
  // 5.0 Commander Profile, Skins, Titles, Deep Raid & UX settings
  commanderName: string;
  selectedTitle?: CommanderTitleId;
  selectedSkin: HeroSkinId;
  unlockedSkins: HeroSkinId[];
  hapticsEnabled: boolean;
  performanceMode: 'auto' | 'high_fps';
  musicTheme: MusicThemeId;
  deepRaid: DeepRaidProgress;
  selectedSupportHero?: SupportHeroKind | null;
  campaignGridV2?: boolean;
  campaignGridV3?: boolean;
  // Interactive Onboarding & Progressive Unlock State
  tutorialStep?: TutorialStepId;
  tutorialCompleted?: boolean;
  tutorialFlags?: TutorialFlags;
  storyOnboarding?: import('../systems/storyOnboarding').StoryOnboardingState;
  dailyRift?: DailyRiftProgress;
  buildingMasteryBuffs?: BuildingMasteryBuffsMap;
  diamondWeaponLevels?: Record<string, number>;
  loginStreak: LoginStreakState;
  reflexMode: ReflexModeState;
}

export interface ReflexLevelRecord {
  bestStars: number;
  bestScore: number;
  bestTime: number;
  bestCombo: number;
  claimed3StarBonus?: boolean;
}

export interface ReflexDailySprintState {
  lastDate: string;
  streak: number;
  bestRank: 'S' | 'A' | 'B' | 'C' | null;
  bestScore: number;
  claimedDates: string[];
}

export interface ReflexModeState {
  highestCompletedLevel: number;
  claimedDiamondMilestones: number[];
  levelRecords?: Record<number, ReflexLevelRecord>;
  dailySprint?: ReflexDailySprintState;
  expert8LBestScore?: number;
  expert8LClears?: number;
  totalPerfectDodges?: number;
  totalParries?: number;
  flawlessBossClears?: number;
}

export interface LoginStreakState {
  currentStreak: number;
  maxStreak: number;
  lastClaimDate: string | null;
  claimedMilestones: number[];
}

export interface BuildingMasteryEntry {
  lv10?: boolean;
  lv15?: boolean;
}

export type BuildingMasteryBuffsMap = Record<string, BuildingMasteryEntry>;

export interface HudSnapshot {
  bastionHp: number;
  bastionMaxHp: number;
  bastionShield: number;
  bastionMaxShield: number;
  baseWallHp: number;
  baseWallMaxHp: number;
  isBaseSiege: boolean;
  siegeLevel: number;
  stasisTimer: number;
  stasisMaxTimer: number;
  overdriveCharge: number;
  overdriveActiveTimer: number;
  overdriveMaxTimer: number;
  gold: number;
  waveIndex: number;
  totalWaves: number | null;
  isEndless: boolean;
  endlessScore: number;
  wavesCleared: number;
  currentSectorId: SectorId;
  objectiveCurrent: number;
  objectiveTarget: number;
  objectiveText: string;
  timeRemaining: number | null;
  activeLane: LaneIndex;
  laneCount: 3 | 4;
  laneExpandProgress: number;
  modifierState: {
    type: LocationModifierType;
    active: boolean;
    countdown: number;
    specialLane: LaneIndex | null;
  };
  equippedSkills: SkillId[];
  skills: Record<
    SkillId,
    {
      cooldown: number;
      maxCooldown: number;
      ready: boolean;
      level: number;
    }
  >;
  coreOverchargeTimer: number;
  interceptorDroneTimer: number;
  activeSkillBuffs: {
    twinBarrel: number;
    headhunter: number;
    chainResonance: number;
    instantIntercept: number;
    reflectiveDome: number;
    energyAbsorption: number;
    indestructibility: number;
    goldImpulse: number;
    overclockBeacon: number;
  };
  tacticalLevels: {
    damage: number;
    speed: number;
    repairCount: number;
    turretBoost: number;
  };
  tacticalCosts: {
    damage: number;
    speed: number;
    repair: number;
    turretBoost: number;
  };
  boss: {
    name: string;
    hp: number;
    maxHp: number;
    phase: 1 | 2 | 3;
    phaseTransition?: boolean;
    telegraphLane: LaneIndex | null;
    telegraphProgress: number;
    castLabel: string | null;
    castProgress: number;
    castInterruptible?: boolean;
    castInterruptRatio?: number;
    invulnerable?: boolean;
    vulnerableLane?: LaneIndex | null;
    overheatTimer?: number;
    warningText?: string | null;
    warningColor?: string;
    phaseBannerText?: string | null;
  } | null;
  bossSlowFireTimer?: number;
  heroDebuffs: HeroDebuffHudItem[];
  jammedSkill?: {
    skillId: SkillId;
    remaining: number;
    duration: number;
  } | null;
  laneSwitchDelay: number;
  equippedWeaponId: WeaponId;
  activeUpgrades: Record<string, number>;
  supportHero?: {
    kind: SupportHeroKind;
    name: string;
    accent: string;
    cooldown: number;
    maxCooldown: number;
    activeTimer: number;
    duration: number;
    ready: boolean;
    charges: number;
    maxCharges: number;
    used: boolean;
  } | null;
  bossDefeatCinematic?: BossDefeatCinematicHud | null;
  nextWaveBreather?: {
    nextWave: number;
    totalWaves: number | null;
    remainingSec: number;
    totalSec: number;
  } | null;
  dailyRift?: DailyRiftHudState | null;
  blitz?: {
    defeated: number;
    total: number;
    phase: 1 | 2 | 3;
  } | null;
}

export type BossDefeatAnimType =
  | 'chain_detonation'
  | 'reactor_collapse'
  | 'rift_collapse'
  | 'cryo_shatter'
  | 'orbital_annihilation'
  | 'plasma_bisection'
  | 'singularity_implosion'
  | 'emp_execution'
  | 'solar_meltdown'
  // 5 new fatalities (Acts 7–10, total 14)
  | 'chrono_fracture'
  | 'antimatter_collapse'
  | 'orbital_barrage'
  | 'acid_dissolve'
  | 'quantum_vaporize'
  // 6 new sci-fi fatalities (total 20, shuffled across Acts 1–10)
  | 'gravity_crush'
  | 'sonic_shatter'
  | 'nano_swarm_consume'
  | 'hyperdrive_overload'
  | 'laser_grid_slice'
  | 'fusion_corona';

export interface BossDefeatCinematicHud {
  active: boolean;
  progress: number;
  bannerVisible: boolean;
  bannerTitle: string;
  bossName: string;
  finisherLabel: string;
  animType: BossDefeatAnimType;
  accentColor: string;
}

export type HeroDebuffType = 'stun' | 'slow' | 'weaken' | 'skill_lock' | 'aim_glitch';

export interface HeroDebuffHudItem {
  type: HeroDebuffType;
  label: string;
  remaining: number;
  duration: number;
  color: string;
}

export type TacticalNotifTone = 'gold' | 'cyan' | 'crimson' | 'violet';

export type TacticalNotifIcon =
  | 'overdrive'
  | 'support'
  | 'combo'
  | 'wave'
  | 'cleanse'
  | 'bonus'
  | 'anomaly'
  | 'alert';

export interface TacticalNotificationEvent {
  tone: TacticalNotifTone;
  icon: TacticalNotifIcon;
  text: string;
  durationMs?: number;
  priority?: number;
}

export interface CinematicAlertEvent {
  title: string;
  subtitle?: string;
  accentColor?: string;
  tone?: 'crimson' | 'amber' | 'violet';
  durationMs?: number;
}

export interface MissionOutcome {
  victory: boolean;
  stars: number;
  crystalsEarned: number;
  alloyEarned: number;
  techDataEarned: number;
  hpPercent: number;
  enemiesDefeated: number;
  eliteDefeated: number;
  isFirstClear: boolean;
  isFinalCampaignVictory: boolean;
  newlyDiscoveredEnemies: EnemyType[];
  flawlessBastion: boolean;
  crystalsDestroyed: number;
  sappersDefused: number;
  overdrivesUsed: number;
  skillsUsed: number;
  reachedMaxShield: boolean;
  bossDefeated: boolean;
  bossModulesDestroyed: number;
  isEndless?: boolean;
  isBaseSiege?: boolean;
  isDeepRaid?: boolean;
  deepRaidDepth?: number;
  deepRaidScore?: number;
  deepRaidSectorName?: string;
  deepRaidMutatorCount?: number;
  plasmaEarned?: number;
  swarmCoresEarned?: number;
  diamondsEarned?: number;
  siegeLevel?: number;
  wallsIntact?: boolean;
  waveReached?: number;
  wavesCleared?: number;
  endlessScore?: number;
  bossesDefeatedCount?: number;
  durationSec?: number;
  highestSectorTier?: number;
  newlyUnlockedWeapon?: WeaponId | null;
  interceptKills: number;
  newlyUnlockedSkills?: SkillId[];
  enemiesKilledByType: Partial<Record<EnemyType, number>>;
  fieldObjectsByKind: Partial<Record<FieldObjectKind, number>>;
  tacticalUpgradesBought: number;
  damageBreakdown?: {
    weapon: number;
    skills: number;
    intercept: number;
    turrets: number;
  };
  goldSpent: number;
  goldEarned: number;
  weaponId: WeaponId;
  isDailyRift?: boolean;
  dailyRiftDateKey?: string;
  dailyRiftFirstClearToday?: boolean;
  dailyRiftStreakAfter?: number;
  fatalitySeen?: BossDefeatAnimType;
  miniBossDefeated?: boolean;
}

export interface EndlessRunRecord {
  id: string;
  dateIso: string;
  waveReached: number;
  wavesCleared: number;
  score: number;
  enemiesDefeated: number;
  bossesDefeated: number;
  durationSec: number;
  crystalsEarned: number;
}

export interface EndlessProgress {
  bestWave: number;
  bestScore: number;
  totalRuns: number;
  totalWavesCleared: number;
  totalEnemiesDefeated: number;
  totalBossesDefeated: number;
  bestRunDurationSec: number;
  highestCycleReached: number;
  claimedMilestones: number[];
  recentRuns: EndlessRunRecord[];
}
