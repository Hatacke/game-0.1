import { APP_VERSION, GITHUB_OWNER, GITHUB_REPO } from '../config/appVersion';

export type UpdateCheckStatus = 'idle' | 'checking' | 'up-to-date' | 'available' | 'error';

export interface UpdateCheckResult {
  status: 'up-to-date' | 'available' | 'error';
  latestVersion?: string;
  releaseNotes?: string;
  downloadUrl?: string;
  isApkDirect?: boolean;
  errorMessage?: string;
}

const LAST_AUTO_CHECK_KEY = 'rubezh_last_update_check_at';
const CACHED_UPDATE_KEY = 'rubezh_cached_update_result';
const AUTO_CHECK_INTERVAL_MS = 12 * 60 * 60 * 1000; // 12 часов
const REQUEST_TIMEOUT_MS = 8000; // 8 секунд

/**
 * Очищает тег версии от ведущего префикса `v` / `V` и пробелов:
 * "v1.2.0" -> "1.2.0"
 */
export function normalizeVersionTag(tag: string): string {
  return tag.trim().replace(/^v/i, '');
}

/**
 * Корректное семантическое сравнение версий:
 * isNewerVersion('1.10.0', '1.2.0') === true
 * isNewerVersion('1.2.0', '1.2.0') === false
 */
export function isNewerVersion(latest: string, current: string): boolean {
  const parse = (v: string): number[] =>
    normalizeVersionTag(v)
      .split('-')[0]
      .split('.')
      .map((part) => {
        const n = parseInt(part, 10);
        return Number.isFinite(n) && n >= 0 ? n : 0;
      });

  const a = parse(latest);
  const b = parse(current);
  const len = Math.max(a.length, b.length, 3);

  for (let i = 0; i < len; i++) {
    const va = a[i] ?? 0;
    const vb = b[i] ?? 0;
    if (va > vb) return true;
    if (va < vb) return false;
  }
  return false;
}

interface GitHubReleaseAsset {
  name?: string;
  browser_download_url?: string;
}

interface GitHubLatestReleaseResponse {
  tag_name?: string;
  body?: string;
  html_url?: string;
  assets?: GitHubReleaseAsset[];
}

export async function checkForUpdates(): Promise<UpdateCheckResult> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return {
      status: 'error',
      errorMessage: 'Нет подключения к сети',
    };
  }

  if (!GITHUB_OWNER || !GITHUB_REPO) {
    return {
      status: 'error',
      errorMessage: 'Репозиторий обновлений не настроен',
    };
  }

  const url = `https://api.github.com/repos/${encodeURIComponent(GITHUB_OWNER)}/${encodeURIComponent(
    GITHUB_REPO
  )}/releases/latest`;

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/vnd.github+json',
      },
      signal: controller.signal,
    });

    if (res.status === 404) {
      // Релизов в репозитории ещё нет — считаем, что установлена актуальная версия
      return {
        status: 'up-to-date',
        latestVersion: APP_VERSION,
      };
    }

    if (res.status === 403 || res.status === 429) {
      return {
        status: 'error',
        errorMessage: 'Превышен лимит запросов к GitHub. Попробуйте позже',
      };
    }

    if (!res.ok) {
      return {
        status: 'error',
        errorMessage: 'Сервер обновлений временно недоступен',
      };
    }

    const data = (await res.json()) as GitHubLatestReleaseResponse;
    const rawTag = typeof data.tag_name === 'string' ? data.tag_name : '';
    if (!rawTag) {
      return {
        status: 'up-to-date',
        latestVersion: APP_VERSION,
      };
    }

    const latestVersion = normalizeVersionTag(rawTag);
    const releaseNotes = typeof data.body === 'string' ? data.body.trim() : '';

    const assets = Array.isArray(data.assets) ? data.assets : [];
    const validApks = assets.filter(
      (a) =>
        typeof a?.name === 'string' &&
        a.name.toLowerCase().endsWith('.apk') &&
        typeof a.browser_download_url === 'string' &&
        a.browser_download_url.length > 0
    );
    // Никогда не скачиваем *-rustore.apk через встроенный обновлятор GitHub-версии
    const apkAsset =
      validApks.find((a) => !a.name!.toLowerCase().includes('rustore')) || validApks[0];

    const downloadUrl =
      apkAsset?.browser_download_url ||
      (typeof data.html_url === 'string' && data.html_url) ||
      `https://github.com/${GITHUB_OWNER}/${GITHUB_REPO}/releases/latest`;

    const result: UpdateCheckResult = isNewerVersion(latestVersion, APP_VERSION)
      ? {
          status: 'available',
          latestVersion,
          releaseNotes,
          downloadUrl,
          isApkDirect: Boolean(apkAsset),
        }
      : {
          status: 'up-to-date',
          latestVersion,
          releaseNotes,
          downloadUrl,
          isApkDirect: Boolean(apkAsset),
        };

    saveCachedUpdateCheck(result);
    return result;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return {
        status: 'error',
        errorMessage: 'Превышено время ожидания ответа от GitHub',
      };
    }
    return {
      status: 'error',
      errorMessage: 'Нет подключения к сети',
    };
  } finally {
    window.clearTimeout(timeoutId);
  }
}

export function shouldRunAutoUpdateCheck(): boolean {
  try {
    const raw = localStorage.getItem(LAST_AUTO_CHECK_KEY);
    if (!raw) return true;
    const lastTs = Number(raw);
    if (!Number.isFinite(lastTs)) return true;
    return Date.now() - lastTs >= AUTO_CHECK_INTERVAL_MS;
  } catch {
    return true;
  }
}

export function loadCachedUpdateResult(): UpdateCheckResult | null {
  try {
    const raw = localStorage.getItem(CACHED_UPDATE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as UpdateCheckResult;
    if (!parsed || typeof parsed !== 'object') return null;
    if (parsed.status === 'available' && parsed.latestVersion) {
      // Перепроверяем против текущей APP_VERSION (вдруг пользователь уже обновился!)
      if (!isNewerVersion(parsed.latestVersion, APP_VERSION)) {
        return { status: 'up-to-date', latestVersion: APP_VERSION };
      }
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function saveCachedUpdateCheck(result: UpdateCheckResult): void {
  try {
    localStorage.setItem(LAST_AUTO_CHECK_KEY, String(Date.now()));
    if (result.status === 'available' || result.status === 'up-to-date') {
      localStorage.setItem(CACHED_UPDATE_KEY, JSON.stringify(result));
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function openUpdateDownloadUrl(url: string): void {
  try {
    // В Capacitor / Android WebView '_system' открывает системный браузер для скачивания APK
    const win = window.open(url, '_system');
    if (!win) {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  } catch {
    window.location.href = url;
  }
}
