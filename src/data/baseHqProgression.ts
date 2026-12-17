import {
  BaseState,
  BuildingMasteryBuffsMap,
  GridCategory,
  GridStructureDef,
  GridStructureId,
} from '../types/game';
import { computeBuildingMasteryBonuses } from './buildingMasteryBuffs';

export const GRID_SIZE = 30;

export interface ExpansionStageDef {
  stage: 0 | 1 | 2 | 3 | 4;
  size: number;
  min: number;
  max: number;
  ccLevelReq: number;
  alloyCost: number;
  plasmaCost: number;
  label: string;
}

export const EXPANSION_STAGES: ExpansionStageDef[] = [
  { stage: 0, size: 16, min: 7, max: 22, ccLevelReq: 1, alloyCost: 0, plasmaCost: 0, label: '16×16' },
  { stage: 1, size: 20, min: 5, max: 24, ccLevelReq: 3, alloyCost: 60, plasmaCost: 12, label: '20×20' },
  { stage: 2, size: 24, min: 3, max: 26, ccLevelReq: 6, alloyCost: 130, plasmaCost: 28, label: '24×24' },
  { stage: 3, size: 28, min: 1, max: 28, ccLevelReq: 9, alloyCost: 220, plasmaCost: 52, label: '28×28' },
  { stage: 4, size: 30, min: 0, max: 29, ccLevelReq: 12, alloyCost: 340, plasmaCost: 85, label: '30×30' },
];

export function getUnlockedBounds(expansionStage = 0): { min: number; max: number; size: number } {
  const clamped = Math.max(0, Math.min(4, Math.floor(expansionStage))) as 0 | 1 | 2 | 3 | 4;
  const def = EXPANSION_STAGES[clamped] || EXPANSION_STAGES[0];
  return { min: def.min, max: def.max, size: def.size };
}

export function isCellUnlocked(cx: number, cy: number, expansionStage = 4): boolean {
  const { min, max } = getUnlockedBounds(expansionStage);
  return cx >= min && cx <= max && cy >= min && cy <= max;
}

export type BuildCatalogTabId = 'resources' | 'defense' | 'walls' | 'tech_heroes';

export interface BuildCatalogTabDef {
  id: BuildCatalogTabId;
  label: string;
  categories: GridCategory[];
}

export const BUILD_CATALOG_TABS: BuildCatalogTabDef[] = [
  { id: 'resources', label: 'Ресурсы', categories: ['economy'] },
  { id: 'defense', label: 'Оборона', categories: ['defense'] },
  { id: 'walls', label: 'Стены и Ловушки', categories: ['walls'] },
  { id: 'tech_heroes', label: 'Технологии и Герои', categories: ['infrastructure', 'heroes'] },
];

export function getCatalogTabForCategory(category: GridCategory): BuildCatalogTabId {
  if (category === 'economy') return 'resources';
  if (category === 'defense') return 'defense';
  if (category === 'walls') return 'walls';
  return 'tech_heroes';
}

export function getUnlockCcLevel(defId: GridStructureId): number {
  switch (defId) {
    case 'laser_tower':
      return 2;
    case 'cryo_tower':
      return 3;
    case 'flame_bunker':
      return 4;
    case 'rail_tower':
    case 'tesla_coil':
      return 5;
    case 'early_warning_radar':
      return 6;
    case 'overclock_tower':
      return 7;
    case 'inferno_emitter':
      return 9;
    default:
      return 1;
  }
}

export function getMaxCountForHQ(defId: GridStructureId, hqLevel: number): number {
  const hq = Math.max(1, Math.min(15, Math.floor(hqLevel)));

  switch (defId) {
    case 'command_center':
      return 1;
    case 'diamond_mine':
      return 1;

    // Resource Producers
    case 'alloy_factory':
      return hq >= 12 ? 5 : hq >= 9 ? 4 : hq >= 6 ? 3 : hq >= 3 ? 2 : 1;
    case 'plasma_synthesizer':
      return hq >= 12 ? 4 : hq >= 8 ? 3 : hq >= 4 ? 2 : 1;
    case 'nano_incubator':
      return hq >= 10 ? 3 : hq >= 5 ? 2 : 1;
    case 'energy_reactor':
      return hq >= 14 ? 6 : hq >= 11 ? 5 : hq >= 8 ? 4 : hq >= 5 ? 3 : hq >= 3 ? 2 : 1;

    // Resource Storages
    case 'alloy_storage':
    case 'plasma_storage':
    case 'nanite_bunker':
      return hq >= 10 ? 3 : hq >= 5 ? 2 : 1;

    // Defense Turrets & Support Towers
    case 'turret_perimeter':
      return hq >= 12 ? 6 : hq >= 9 ? 5 : hq >= 6 ? 4 : hq >= 3 ? 3 : 2;
    case 'mortar_battery':
      return hq >= 10 ? 3 : hq >= 5 ? 2 : 1;
    case 'laser_tower':
      return hq < 2 ? 0 : hq >= 12 ? 3 : hq >= 7 ? 2 : 1;
    case 'cryo_tower':
      return hq < 3 ? 0 : hq >= 12 ? 3 : hq >= 7 ? 2 : 1;
    case 'flame_bunker':
      return hq < 4 ? 0 : hq >= 12 ? 3 : hq >= 8 ? 2 : 1;
    case 'tesla_coil':
      return hq < 5 ? 0 : hq >= 13 ? 3 : hq >= 9 ? 2 : 1;
    case 'rail_tower':
      return hq < 5 ? 0 : hq >= 13 ? 3 : hq >= 9 ? 2 : 1;
    case 'early_warning_radar':
      return hq < 6 ? 0 : hq >= 11 ? 2 : 1;
    case 'overclock_tower':
      return hq < 7 ? 0 : hq >= 12 ? 2 : 1;
    case 'inferno_emitter':
      return hq < 9 ? 0 : hq >= 13 ? 2 : 1;
    case 'dome_generator':
      return hq >= 6 ? 2 : 1;

    // Walls & Traps (Walls: 24 -> 140, Traps: 2+2=4 -> 10+10=20)
    case 'energy_wall':
      return 24 + Math.round(((hq - 1) * 116) / 14);
    case 'emp_mine':
    case 'cryo_trap':
      return 2 + Math.round(((hq - 1) * 8) / 14);

    // Infrastructure & Heroes
    case 'synthesis_lab':
    case 'expedition_hangar':
    case 'consumables_workshop':
    case 'weapon_forge':
    case 'radar_array':
    case 'hero_post_titan':
    case 'hero_post_valkyrie':
    case 'hero_post_nova':
      return 1;
  }
}

export function getStructureMaxCount(
  defId: GridStructureId,
  ccLevel: number,
  _expansionStage = 4
): number {
  return getMaxCountForHQ(defId, ccLevel);
}

export function getStructureUnlockHint(defId: GridStructureId): string | null {
  const req = getUnlockCcLevel(defId);
  if (req <= 1) return null;
  return `Нужен Штаб Ур. ${req}`;
}

export interface ResourceStorageCaps {
  alloy: number;
  plasma: number;
  nanites: number;
}

export type StorageBuildingId = 'alloy_storage' | 'plasma_storage' | 'nanite_bunker';

/**
 * Базовая вместимость склада Командного Центра (Штаба) на уровне 1..15.
 * Увеличена в ~1.8–2.8 раза под эндгейм-цены Штаба, Кузницы и алмазного оружия.
 */
export function getCommandCenterBaseStorage(ccLevel: number): ResourceStorageCaps {
  const cc = Math.max(1, Math.min(15, Math.floor(ccLevel || 1)));
  return {
    alloy: 2000 + cc * 550 + (cc > 5 ? (cc - 5) * 450 : 0),
    plasma: 800 + cc * 250,
    nanites: 800 + cc * 250,
  };
}

/**
 * Вместимость одного профильного склада (Склад Сплавов, Хранилище Плазмы, Бункер Нанитов)
 * на уровне 1..15 с учётом специализации «Б» (+40%).
 */
export function getStorageBuildingCapacity(
  defId: StorageBuildingId,
  level: number,
  specId?: 'a' | 'b'
): number {
  const lv = Math.max(1, Math.min(15, Math.floor(level || 1)));
  const mult = specId === 'b' ? 1.4 : 1.0;

  if (defId === 'alloy_storage') {
    const baseCap = lv <= 5 ? 1250 + (lv - 1) * 750 : 4250 + (lv - 5) * 1250;
    return Math.round(baseCap * mult);
  }
  if (defId === 'plasma_storage') {
    return Math.round((500 + (lv - 1) * 350) * mult);
  }
  return Math.round((550 + (lv - 1) * 325) * mult);
}

export function getResourceStorageCaps(
  base: BaseState | undefined,
  masteryBuffs?: BuildingMasteryBuffsMap
): ResourceStorageCaps {
  const items = base?.gridItems || [];
  const ccLv = items.find((i) => i.defId === 'command_center')?.level || base?.buildings?.command_center || 1;

  const baseCaps = getCommandCenterBaseStorage(ccLv);
  let alloy = baseCaps.alloy;
  let plasma = baseCaps.plasma;
  let nanites = baseCaps.nanites;

  for (const item of items) {
    if (item.level <= 0) continue;
    if (item.defId === 'alloy_storage') {
      alloy += getStorageBuildingCapacity('alloy_storage', item.level, item.specId);
    } else if (item.defId === 'plasma_storage') {
      plasma += getStorageBuildingCapacity('plasma_storage', item.level, item.specId);
    } else if (item.defId === 'nanite_bunker') {
      nanites += getStorageBuildingCapacity('nanite_bunker', item.level, item.specId);
    }
  }

  if (masteryBuffs) {
    const m = computeBuildingMasteryBonuses(masteryBuffs);
    alloy = Math.round(alloy * m.baseAlloyStorageMult);
    plasma = Math.round(plasma * m.basePlasmaStorageMult);
    nanites = Math.round(nanites * m.baseNanitesStorageMult);
  }

  return { alloy, plasma, nanites };
}

/**
 * Maximum storage capacity achievable at a given HQ level (base CC + max number of
 * storages upgraded to that HQ level, without mastery buffs or Spec B bonus).
 * Used to guarantee upgrade costs can never softlock a player against storage caps.
 */
export function getTheoreticalMaxStorageCapsForHq(hqLevel: number): ResourceStorageCaps {
  const hq = Math.max(1, Math.min(15, Math.floor(hqLevel)));
  const alloyCount = getMaxCountForHQ('alloy_storage', hq);
  const plasmaCount = getMaxCountForHQ('plasma_storage', hq);
  const naniteCount = getMaxCountForHQ('nanite_bunker', hq);
  const baseCaps = getCommandCenterBaseStorage(hq);

  const alloy = baseCaps.alloy + alloyCount * getStorageBuildingCapacity('alloy_storage', hq);
  const plasma = baseCaps.plasma + plasmaCount * getStorageBuildingCapacity('plasma_storage', hq);
  const nanites = baseCaps.nanites + naniteCount * getStorageBuildingCapacity('nanite_bunker', hq);

  return { alloy, plasma, nanites };
}

export interface HqLimitDeltaItem {
  def: GridStructureDef;
  prevMax: number;
  nextMax: number;
  delta: number;
}

export interface HqUpgradePreview {
  currentHqLevel: number;
  nextHqLevel: number;
  newlyUnlocked: GridStructureDef[];
  limitIncreases: HqLimitDeltaItem[];
  unlockedExpansion: ExpansionStageDef | null;
}

export function getHqUpgradePreview(
  currentHqLevel: number,
  structures: GridStructureDef[]
): HqUpgradePreview | null {
  if (currentHqLevel >= 15) return null;
  const nextHqLevel = currentHqLevel + 1;
  const newlyUnlocked: GridStructureDef[] = [];
  const limitIncreases: HqLimitDeltaItem[] = [];

  for (const def of structures) {
    if (def.id === 'command_center') continue;
    const prevMax = getMaxCountForHQ(def.id, currentHqLevel);
    const nextMax = getMaxCountForHQ(def.id, nextHqLevel);
    if (prevMax === 0 && nextMax > 0) {
      newlyUnlocked.push(def);
    } else if (nextMax > prevMax) {
      limitIncreases.push({
        def,
        prevMax,
        nextMax,
        delta: nextMax - prevMax,
      });
    }
  }

  const unlockedExpansion =
    EXPANSION_STAGES.find((st) => st.ccLevelReq === nextHqLevel) || null;

  return {
    currentHqLevel,
    nextHqLevel,
    newlyUnlocked,
    limitIncreases,
    unlockedExpansion,
  };
}
