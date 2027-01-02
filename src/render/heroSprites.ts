import { SupportHeroKind } from '../types/game';

export const AVAILABLE_HERO_SPRITES: ReadonlyArray<SupportHeroKind> = [
  'titan',
  'valkyrie',
  'nova',
];

const AVAILABLE_HERO_SET = new Set<string>(AVAILABLE_HERO_SPRITES);
const heroCache = new Map<string, HTMLImageElement>();
const failedHeroes = new Set<string>();

const walkSheetCache = new Map<string, HTMLImageElement>();
const failedWalkSheets = new Set<string>();
let preloaded = false;

export function getHeroSpriteUrl(kind: SupportHeroKind): string | null {
  if (!AVAILABLE_HERO_SET.has(kind) || failedHeroes.has(kind)) return null;
  const base = (import.meta.env.BASE_URL || './').replace(/\/?$/, '/');
  return `${base}assets/heroes/${kind}.webp`;
}

export function getHeroWalkSheetUrl(kind: SupportHeroKind): string | null {
  if (!AVAILABLE_HERO_SET.has(kind) || failedWalkSheets.has(kind)) return null;
  const base = (import.meta.env.BASE_URL || './').replace(/\/?$/, '/');
  return `${base}assets/heroes/hero_${kind}_walk.webp`;
}

function ensureHeroLoading(kind: SupportHeroKind): HTMLImageElement | null {
  if (typeof window === 'undefined' || typeof Image === 'undefined') return null;
  if (!AVAILABLE_HERO_SET.has(kind) || failedHeroes.has(kind)) return null;

  const existing = heroCache.get(kind);
  if (existing) return existing;

  const url = getHeroSpriteUrl(kind);
  if (!url) return null;

  const img = new Image();
  img.decoding = 'async';
  img.onerror = () => {
    failedHeroes.add(kind);
    heroCache.delete(kind);
  };
  img.src = url;
  heroCache.set(kind, img);
  return img;
}

function ensureWalkSheetLoading(kind: SupportHeroKind): HTMLImageElement | null {
  if (typeof window === 'undefined' || typeof Image === 'undefined') return null;
  if (!AVAILABLE_HERO_SET.has(kind) || failedWalkSheets.has(kind)) return null;

  const existing = walkSheetCache.get(kind);
  if (existing) return existing;

  const url = getHeroWalkSheetUrl(kind);
  if (!url) return null;

  const img = new Image();
  img.decoding = 'async';
  img.onerror = () => {
    failedWalkSheets.add(kind);
    walkSheetCache.delete(kind);
  };
  img.src = url;
  walkSheetCache.set(kind, img);
  return img;
}

export function preloadHeroSprites(): void {
  if (preloaded) return;
  preloaded = true;
  for (const kind of AVAILABLE_HERO_SPRITES) {
    ensureHeroLoading(kind);
    ensureWalkSheetLoading(kind);
  }
}

export function getHeroSprite(kind: SupportHeroKind): HTMLImageElement | null {
  if (!AVAILABLE_HERO_SET.has(kind) || failedHeroes.has(kind)) return null;
  const img = ensureHeroLoading(kind);
  if (img && img.complete && img.naturalWidth > 0) return img;
  return null;
}

export function getHeroWalkSheet(kind: SupportHeroKind): HTMLImageElement | null {
  if (!AVAILABLE_HERO_SET.has(kind) || failedWalkSheets.has(kind)) return null;
  const img = ensureWalkSheetLoading(kind);
  if (img && img.complete && img.naturalWidth > 0) return img;
  return null;
}
