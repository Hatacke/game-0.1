import {
  User,
  createUserWithEmailAndPassword,
  deleteUser,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import { Timestamp, deleteDoc, doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore/lite';
import { MISSIONS } from '../data/campaign';
import { formatActLevelLabel } from '../data/campaignActs';
import { saveEndlessProgress } from '../state/endlessPersistence';
import {
  getLocalUpdatedAt,
  importProgressJson,
  LOCAL_UPDATED_AT_KEY,
  setLocalUpdatedAt,
} from '../state/persistence';
import { EndlessProgress, PlayerProgress } from '../types/game';
import { auth, db, isFirebaseConfigured } from './firebase';

export { getLocalUpdatedAt, LOCAL_UPDATED_AT_KEY, setLocalUpdatedAt };

export const CLOUD_NEWER_THRESHOLD_MS = 5000;

export function isCloudSaveNewer(cloudUpdatedAt: number, localUpdatedAt: number): boolean {
  return (
    Number.isFinite(cloudUpdatedAt) &&
    cloudUpdatedAt > 0 &&
    cloudUpdatedAt - localUpdatedAt > CLOUD_NEWER_THRESHOLD_MS
  );
}

export interface CloudSaveSummary {
  hqLevel: number;
  actLevel: string;
  diamonds: number;
  updatedAt: number;
}

export interface CloudSaveRecord {
  payload: string;
  updatedAt: number;
  summary: CloudSaveSummary;
}

export function buildSaveSummary(
  progress: PlayerProgress,
  timestamp = Date.now()
): CloudSaveSummary {
  const ccItem = (progress.base?.gridItems || []).find((i) => i.defId === 'command_center');
  const hqLevel = Math.max(1, ccItem?.level || progress.base?.buildings?.command_center || 1);
  const idx = Math.max(0, Math.min(MISSIONS.length - 1, progress.unlockedMissionIndex || 0));
  const mission = MISSIONS[idx];
  const actLevel = mission ? formatActLevelLabel(mission, true) : 'Акт 1 · Ур. 1';
  const diamonds = Math.max(0, Math.floor(progress.diamonds || 0));
  return {
    hqLevel,
    actLevel,
    diamonds,
    updatedAt: timestamp,
  };
}

export function serializeCloudPayload(
  progress: PlayerProgress,
  endlessProgress: EndlessProgress
): string {
  return JSON.stringify({
    version: 1,
    progress,
    endlessProgress,
  });
}

export function applyCloudPayloadToLocal(
  payload: string,
  cloudUpdatedAt?: number
): { progress: PlayerProgress; endlessProgress?: EndlessProgress } | null {
  try {
    const parsed = JSON.parse(payload);
    if (!parsed || typeof parsed !== 'object') return null;

    const rawProgress =
      'progress' in parsed && parsed.progress && typeof parsed.progress === 'object'
        ? parsed.progress
        : parsed;

    const imported = importProgressJson(JSON.stringify(rawProgress));
    if (!imported) return null;

    let endlessProgress: EndlessProgress | undefined;
    if (
      'endlessProgress' in parsed &&
      parsed.endlessProgress &&
      typeof parsed.endlessProgress === 'object'
    ) {
      endlessProgress = parsed.endlessProgress as EndlessProgress;
      saveEndlessProgress(endlessProgress);
    }

    if (typeof cloudUpdatedAt === 'number' && Number.isFinite(cloudUpdatedAt) && cloudUpdatedAt > 0) {
      setLocalUpdatedAt(cloudUpdatedAt);
    } else {
      setLocalUpdatedAt(Date.now());
    }

    return { progress: imported, endlessProgress };
  } catch {
    return null;
  }
}

export function subscribeToAuth(callback: (user: User | null) => void): () => void {
  if (!isFirebaseConfigured || !auth) {
    callback(null);
    return () => {};
  }
  return onAuthStateChanged(auth, callback);
}

export async function signInWithEmail(email: string, password: string): Promise<User> {
  if (!auth) throw new Error('Облако не настроено');
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  return cred.user;
}

export async function registerWithEmail(email: string, password: string): Promise<User> {
  if (!auth) throw new Error('Облако не настроено');
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  return cred.user;
}

export async function sendPasswordReset(email: string): Promise<void> {
  if (!auth) throw new Error('Облако не настроено');
  await sendPasswordResetEmail(auth, email.trim());
}

export async function signOutAccount(): Promise<void> {
  if (!auth) return;
  await signOut(auth);
}

/**
 * Полностью удаляет облачное сохранение saves/{uid} и учётную запись Firebase Auth.
 * Обязательное требование RuStore и Google Play при наличии регистрации в приложении.
 */
export async function deleteCloudAccountAndData(): Promise<void> {
  if (!auth || !auth.currentUser) {
    throw new Error('Вы не вошли в облачный аккаунт');
  }
  const user = auth.currentUser;
  const uid = user.uid;

  // Сначала удаляем облачный документ сохранения (если он существует)
  if (db) {
    try {
      await deleteDoc(doc(db, 'saves', uid));
    } catch (err) {
      // Если документа не было или правила ещё не обновлены, пробуем удалить сам аккаунт
      console.warn('[cloudSave] deleteDoc warning:', err);
    }
  }

  // Удаляем учётную запись Firebase Auth
  try {
    await deleteUser(user);
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code || '')
        : '';
    if (code === 'auth/requires-recent-login') {
      throw new Error(
        'Для безопасности выйдите из аккаунта, войдите снова и повторите удаление.'
      );
    }
    throw err;
  }
}

export function isCloudNetworkError(err: unknown): boolean {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return true;
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  if (
    code === 'unavailable' ||
    code === 'deadline-exceeded' ||
    code === 'unknown' ||
    code === 'auth/network-request-failed'
  ) {
    return true;
  }
  const msg = err instanceof Error ? err.message : '';
  return /failed to fetch|networkerror|load failed|unavailable|no status/i.test(msg);
}

function isTransientNetworkError(err: unknown): boolean {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return false;
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  return code === 'unavailable' || code === 'deadline-exceeded' || code === 'aborted';
}

async function withTransientRetry<T>(operation: () => Promise<T>, maxRetries = 1): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await operation();
    } catch (err) {
      lastErr = err;
      if (attempt < maxRetries && isTransientNetworkError(err)) {
        await new Promise((resolve) => setTimeout(resolve, 900));
        continue;
      }
      throw err;
    }
  }
  throw lastErr;
}

export async function saveToCloud(
  uid: string,
  progress: PlayerProgress,
  endlessProgress: EndlessProgress
): Promise<CloudSaveSummary> {
  if (!db) throw new Error('Облако не настроено');
  const now = Date.now();
  const summary = buildSaveSummary(progress, now);
  const payload = serializeCloudPayload(progress, endlessProgress);
  const ref = doc(db, 'saves', uid);
  await withTransientRetry(() =>
    setDoc(ref, {
      payload,
      updatedAt: serverTimestamp(),
      clientUpdatedAt: now,
      summary,
    })
  );
  setLocalUpdatedAt(now);
  return summary;
}

export async function loadFromCloud(uid: string): Promise<CloudSaveRecord | null> {
  if (!db) throw new Error('Облако не настроено');
  const ref = doc(db, 'saves', uid);
  const snap = await withTransientRetry(() => getDoc(ref));
  if (!snap.exists()) return null;

  const data = snap.data() as Record<string, unknown>;
  const payload = typeof data.payload === 'string' ? data.payload : '';
  if (!payload) return null;

  let updatedAt = Date.now();
  if (data.updatedAt instanceof Timestamp) {
    updatedAt = data.updatedAt.toMillis();
  } else if (typeof data.updatedAt === 'number' && Number.isFinite(data.updatedAt)) {
    updatedAt = data.updatedAt;
  } else if (typeof data.clientUpdatedAt === 'number' && Number.isFinite(data.clientUpdatedAt)) {
    updatedAt = data.clientUpdatedAt;
  }

  const rawSummary = (data.summary && typeof data.summary === 'object'
    ? data.summary
    : {}) as Partial<CloudSaveSummary>;

  const summary: CloudSaveSummary = {
    hqLevel:
      typeof rawSummary.hqLevel === 'number' && Number.isFinite(rawSummary.hqLevel)
        ? rawSummary.hqLevel
        : 1,
    actLevel: typeof rawSummary.actLevel === 'string' ? rawSummary.actLevel : 'Акт 1 · Ур. 1',
    diamonds:
      typeof rawSummary.diamonds === 'number' && Number.isFinite(rawSummary.diamonds)
        ? rawSummary.diamonds
        : 0,
    updatedAt:
      typeof rawSummary.updatedAt === 'number' && Number.isFinite(rawSummary.updatedAt)
        ? rawSummary.updatedAt
        : updatedAt,
  };

  return { payload, updatedAt, summary };
}

export type StartupCloudCheckResult =
  | { action: 'apply_cloud'; record: CloudSaveRecord }
  | { action: 'keep_local'; record: CloudSaveRecord; localIsNewer: boolean }
  | { action: 'no_cloud_save'; record: null };

export async function checkCloudSaveOnStartup(
  uid: string,
  localUpdatedAt = getLocalUpdatedAt()
): Promise<StartupCloudCheckResult> {
  const record = await loadFromCloud(uid);
  if (!record) {
    return { action: 'no_cloud_save', record: null };
  }
  if (isCloudSaveNewer(record.updatedAt, localUpdatedAt)) {
    return { action: 'apply_cloud', record };
  }
  const localIsNewer = localUpdatedAt - record.updatedAt > CLOUD_NEWER_THRESHOLD_MS;
  return { action: 'keep_local', record, localIsNewer };
}

export function formatCloudTime(ts: number): string {
  try {
    const d = new Date(ts);
    return d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export function formatCloudDateTime(ts: number): string {
  try {
    const d = new Date(ts);
    return d.toLocaleString('ru-RU', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '—';
  }
}
