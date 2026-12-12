/**
 * Текущая версия сборки «Рубеж: Хроники Разлома».
 * Увеличивайте вручную перед каждым новым релизом (например: '1.0.1', '1.1.0').
 */
export const APP_VERSION = '1.0.10';

/**
 * Флаг сторовской сборки (RuStore / Google Play).
 * При `VITE_STORE_BUILD=true` отключается встроенное скачивание APK с GitHub Releases,
 * чтобы соответствовать требованиям модерации магазинов приложений.
 */
export const IS_STORE_BUILD = import.meta.env.VITE_STORE_BUILD === 'true';

export const PRIVACY_POLICY_URL =
  'https://hatacke.github.io/game-0.1/privacy-policy.html';

export const GITHUB_OWNER = (import.meta.env.VITE_GITHUB_OWNER || 'Hatacke').trim();
export const GITHUB_REPO = (import.meta.env.VITE_GITHUB_REPO || 'game-0.1').trim();
