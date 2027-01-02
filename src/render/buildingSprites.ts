/**
 * Реестр доступных растровых 2.5D-спрайтов зданий в `public/assets/buildings/{id}.webp`.
 * Содержит только реально сгенерированные спрайты, чтобы не плодить 404-запросы в сети.
 */
export const AVAILABLE_BUILDING_SPRITES: ReadonlyArray<string> = [
  'command_center',
  'command_center_t2',
  'command_center_t3',
  'command_center_t4',
  'alloy_factory',
  'plasma_synthesizer',
  'nano_incubator',
  'energy_reactor',
  'synthesis_lab',
  'weapon_forge',
  'nanite_bunker',
  'alloy_storage',
  'plasma_storage',
  'diamond_mine',
  'expedition_hangar',
  'consumables_workshop',
  'radar_array',
  'early_warning_radar',
  'turret_perimeter',
  'mortar_battery',
  'laser_tower',
  'cryo_tower',
  'tesla_coil',
  'flame_bunker',
  'rail_tower',
  'inferno_emitter',
  'overclock_tower',
  'dome_generator',
  'hero_post_titan',
  'hero_post_valkyrie',
  'hero_post_nova',
  'energy_wall',
  'energy_wall_t2',
  'energy_wall_t3',
  'energy_wall_t4',
];

const AVAILABLE_SPRITE_SET = new Set<string>(AVAILABLE_BUILDING_SPRITES);

const spriteCache = new Map<string, HTMLImageElement>();
const failedSprites = new Set<string>();
const loadListeners = new Set<() => void>();
let preloaded = false;

export type BuildingVisualTier = 1 | 2 | 3 | 4;

export interface BuildingVisualTierMeta {
  tier: BuildingVisualTier;
  shortLabel: string;
  name: string;
  evolutionBanner: string;
}

/**
 * Единая шкала визуальных тиров всех зданий Базы:
 * Тир 1 (Ур. 1–4): Базовый
 * Тир 2 (Ур. 5–9): Усиленный
 * Тир 3 (Ур. 10–14): Мастер
 * Тир 4 (Ур. 15+): Омега
 */
export function getBuildingVisualTier(level: number): BuildingVisualTier {
  if (level >= 15) return 4;
  if (level >= 10) return 3;
  if (level >= 5) return 2;
  return 1;
}

export function getBuildingVisualTierMeta(level: number): BuildingVisualTierMeta {
  const tier = getBuildingVisualTier(level);
  switch (tier) {
    case 4:
      return {
        tier: 4,
        shortLabel: 'Омега',
        name: 'Омега',
        evolutionBanner: 'ЭВОЛЮЦИЯ: ОМЕГА!',
      };
    case 3:
      return {
        tier: 3,
        shortLabel: 'Тир III',
        name: 'Мастер',
        evolutionBanner: 'ЭВОЛЮЦИЯ: ТИР III',
      };
    case 2:
      return {
        tier: 2,
        shortLabel: 'Тир II',
        name: 'Усиленный',
        evolutionBanner: 'ЭВОЛЮЦИЯ: ТИР II',
      };
    default:
      return {
        tier: 1,
        shortLabel: 'Тир I',
        name: 'Базовый',
        evolutionBanner: '',
      };
  }
}

/**
 * Определяет ключ спрайта с учётом визуальной эволюции по уровню здания:
 * если в реестре AVAILABLE_BUILDING_SPRITES явно присутствует `{id}_t2` / `_t3` / `_t4`,
 * загружается и используется он; иначе — базовый `{id}.webp` (без лишних 404-запросов).
 */
export function resolveBuildingSpriteKey(id: string, level = 1): string {
  const tier = getBuildingVisualTier(level);
  if (tier >= 4) {
    const t4 = `${id}_t4`;
    if (AVAILABLE_SPRITE_SET.has(t4) && !failedSprites.has(t4)) return t4;
  }
  if (tier >= 3) {
    const t3 = `${id}_t3`;
    if (AVAILABLE_SPRITE_SET.has(t3) && !failedSprites.has(t3)) return t3;
  }
  if (tier >= 2) {
    const t2 = `${id}_t2`;
    if (AVAILABLE_SPRITE_SET.has(t2) && !failedSprites.has(t2)) return t2;
  }
  return id;
}

/**
 * Возвращает true, если для данного здания на этом уровне используется выделенный тир-спрайт (`_t2.._t4`),
 * например у Командного Центра (`command_center`).
 */
export function hasCustomTierSprite(id: string, level = 1): boolean {
  const resolved = resolveBuildingSpriteKey(id, level);
  return resolved !== id;
}

export function hasBuildingSprite(id: string, level = 1): boolean {
  const key = resolveBuildingSpriteKey(id, level);
  return (
    (AVAILABLE_SPRITE_SET.has(key) && !failedSprites.has(key)) ||
    (AVAILABLE_SPRITE_SET.has(id) && !failedSprites.has(id))
  );
}

export function getBuildingSpriteUrl(id: string, level = 1): string | null {
  const key = resolveBuildingSpriteKey(id, level);
  const resolved =
    AVAILABLE_SPRITE_SET.has(key) && !failedSprites.has(key)
      ? key
      : AVAILABLE_SPRITE_SET.has(id) && !failedSprites.has(id)
        ? id
        : null;
  if (!resolved) return null;
  const base = (import.meta.env.BASE_URL || './').replace(/\/?$/, '/');
  return `${base}assets/buildings/${resolved}.webp`;
}

function notifySpriteLoaded(): void {
  for (const listener of loadListeners) {
    try {
      listener();
    } catch {
      // ignore listener errors
    }
  }
}

function ensureSpriteLoading(key: string): HTMLImageElement | null {
  if (typeof window === 'undefined' || typeof Image === 'undefined') return null;
  if (!AVAILABLE_SPRITE_SET.has(key) || failedSprites.has(key)) return null;

  const existing = spriteCache.get(key);
  if (existing) return existing;

  const base = (import.meta.env.BASE_URL || './').replace(/\/?$/, '/');
  const url = `${base}assets/buildings/${key}.webp`;

  const img = new Image();
  img.decoding = 'async';
  img.onload = () => {
    notifySpriteLoaded();
  };
  img.onerror = () => {
    failedSprites.add(key);
    spriteCache.delete(key);
  };
  img.src = url;
  spriteCache.set(key, img);
  return img;
}

/**
 * Ленивая предзагрузка всех зарегистрированных спрайтов зданий.
 */
export function preloadBuildingSprites(): void {
  if (preloaded) return;
  preloaded = true;
  for (const key of AVAILABLE_BUILDING_SPRITES) {
    ensureSpriteLoading(key);
  }
}

/**
 * Возвращает готовое изображение спрайта для здания и его уровня (только если complete && naturalWidth > 0).
 * Если высший тир ещё грузится, плавно подставляет базовый спрайт id; если нет и его — null (процедурный фоллбэк).
 */
export function getBuildingSprite(id: string, level = 1): HTMLImageElement | null {
  const key = resolveBuildingSpriteKey(id, level);
  if (AVAILABLE_SPRITE_SET.has(key) && !failedSprites.has(key)) {
    const img = ensureSpriteLoading(key);
    if (img && img.complete && img.naturalWidth > 0) return img;
  }
  if (key !== id && AVAILABLE_SPRITE_SET.has(id) && !failedSprites.has(id)) {
    const fallbackImg = ensureSpriteLoading(id);
    if (fallbackImg && fallbackImg.complete && fallbackImg.naturalWidth > 0) return fallbackImg;
  }
  return null;
}

/**
 * Подписка на завершение загрузки любого спрайта здания для мгновенной перерисовки Canvas/UI.
 */
export function onBuildingSpriteLoaded(listener: () => void): () => void {
  loadListeners.add(listener);
  return () => {
    loadListeners.delete(listener);
  };
}
