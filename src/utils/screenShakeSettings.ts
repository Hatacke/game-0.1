const STORAGE_KEY = 'coreward_screen_shake_enabled';

let cachedEnabled: boolean | null = null;
const listeners = new Set<(enabled: boolean) => void>();

export function isScreenShakeEnabled(): boolean {
  if (cachedEnabled !== null) return cachedEnabled;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw === '0' || raw === 'false') {
        cachedEnabled = false;
        return false;
      }
    }
  } catch {
    // ignore storage errors
  }
  cachedEnabled = true;
  return true;
}

export function setScreenShakeEnabled(enabled: boolean): void {
  cachedEnabled = Boolean(enabled);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, cachedEnabled ? '1' : '0');
    }
  } catch {
    // ignore storage errors
  }
  for (const listener of listeners) {
    try {
      listener(cachedEnabled);
    } catch {
      // ignore
    }
  }
}

export function subscribeScreenShakeEnabled(listener: (enabled: boolean) => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
