import React, { useState } from 'react';
import {
  Cloud,
  CloudDownload,
  CloudOff,
  CloudUpload,
  ExternalLink,
  Loader2,
  LogOut,
  Mail,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { PRIVACY_POLICY_URL } from '../config/appVersion';
import {
  deleteCloudAccountAndData,
  formatCloudTime,
  registerWithEmail,
  sendPasswordReset,
  signInWithEmail,
  signOutAccount,
} from '../services/cloudSave';
import { isFirebaseConfigured, translateFirebaseError } from '../services/firebase';

export type CloudSyncStatus = 'idle' | 'syncing' | 'synced' | 'offline' | 'error';

interface CloudAccountPanelProps {
  userEmail: string | null;
  syncStatus: CloudSyncStatus;
  lastSyncedAt: number | null;
  syncError: string | null;
  onManualUpload: () => Promise<void>;
  onManualDownload: () => Promise<void>;
  onPostRegister: (uid: string) => Promise<void>;
  onPostLogin: (uid: string) => Promise<void>;
}

export const CloudAccountPanel: React.FC<CloudAccountPanelProps> = ({
  userEmail,
  syncStatus,
  lastSyncedAt,
  syncError,
  onManualUpload,
  onManualDownload,
  onPostRegister,
  onPostLogin,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [busyAction, setBusyAction] = useState<'upload' | 'download' | 'logout' | 'delete' | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  if (!isFirebaseConfigured) {
    return (
      <div className="mt-3 rounded-xl border border-slate-800/90 bg-slate-900/60 p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CloudOff className="h-4 w-4 text-slate-400" />
            <span className="font-display text-xs font-semibold text-slate-200">
              Облачный аккаунт
            </span>
          </div>
          <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[11px] font-semibold text-slate-400">
            Облако не настроено
          </span>
        </div>
        <p className="mt-1.5 text-[11px] leading-snug text-slate-400">
          Прогресс надёжно сохраняется локально на этом устройстве. Для облачной синхронизации
          заполните ключи Firebase в файле <code className="text-slate-300">.env</code>.
        </p>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setErrorMsg('Введите корректный email');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Пароль должен содержать минимум 6 символов');
      return;
    }
    if (mode === 'register' && password !== confirmPassword) {
      setErrorMsg('Пароли не совпадают');
      return;
    }

    setBusy(true);
    soundEngine.uiClick();
    try {
      if (mode === 'register') {
        const user = await registerWithEmail(trimmedEmail, password);
        await onPostRegister(user.uid);
        setPassword('');
        setConfirmPassword('');
      } else {
        const user = await signInWithEmail(trimmedEmail, password);
        await onPostLogin(user.uid);
        setPassword('');
      }
    } catch (err) {
      setErrorMsg(translateFirebaseError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleForgotPassword = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setErrorMsg('Введите ваш email выше, чтобы получить письмо для сброса пароля');
      return;
    }
    setBusy(true);
    soundEngine.uiClick();
    try {
      await sendPasswordReset(trimmedEmail);
      setInfoMsg(`Письмо для сброса пароля отправлено на ${trimmedEmail}`);
    } catch (err) {
      setErrorMsg(translateFirebaseError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    setBusy(true);
    setBusyAction('logout');
    soundEngine.uiClick();
    try {
      await signOutAccount();
    } catch (err) {
      setErrorMsg(translateFirebaseError(err));
    } finally {
      setBusy(false);
      setBusyAction(null);
    }
  };

  const isOffline =
    syncStatus === 'offline' || (typeof navigator !== 'undefined' && !navigator.onLine);

  const statusText = isOffline
    ? 'Офлайн'
    : syncStatus === 'syncing'
      ? 'Синхронизация...'
      : syncStatus === 'error'
        ? syncError || 'Ошибка синхронизации'
        : lastSyncedAt
          ? `Синхронизировано в ${formatCloudTime(lastSyncedAt)}`
          : 'Подключено к облаку';

  if (userEmail) {
    return (
      <div className="mt-3 rounded-xl border border-teal-500/30 bg-slate-900/75 p-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <Cloud className="h-4 w-4 shrink-0 text-teal-400" />
              <span className="font-display text-xs font-semibold text-slate-100">
                Облачный аккаунт
              </span>
            </div>
            <div className="mt-1 flex items-center gap-1.5 truncate text-[11px] text-slate-300">
              <Mail className="h-3 w-3 shrink-0 text-slate-400" />
              <span className="truncate">{userEmail}</span>
            </div>
          </div>
          <span
            className={`shrink-0 rounded px-1.5 py-0.5 text-[11px] font-semibold ${
              isOffline
                ? 'bg-slate-800 text-slate-400'
                : syncStatus === 'error'
                  ? 'bg-rose-500/15 text-rose-300'
                  : syncStatus === 'syncing'
                    ? 'bg-sky-500/15 text-sky-300'
                    : 'bg-teal-500/15 text-teal-300'
            }`}
          >
            {statusText}
          </span>
        </div>

        <div className="mt-2.5 grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={busy || syncStatus === 'syncing' || isOffline}
            onClick={async () => {
              soundEngine.uiClick();
              setBusy(true);
              setBusyAction('upload');
              try {
                await onManualUpload();
              } finally {
                setBusy(false);
                setBusyAction(null);
              }
            }}
            className="flex items-center justify-center gap-1.5 rounded-lg border border-teal-400/40 bg-teal-500/20 px-2 py-1.5 text-[11px] font-semibold text-teal-200 transition-colors hover:bg-teal-500/30 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busyAction === 'upload' || (syncStatus === 'syncing' && busyAction !== 'download') ? (
              <RefreshCw className="h-3.5 w-3.5 shrink-0 animate-spin" />
            ) : (
              <CloudUpload className="h-3.5 w-3.5 shrink-0" />
            )}
            <span className="truncate">Сохранить в облако</span>
          </button>

          <button
            type="button"
            disabled={busy || syncStatus === 'syncing' || isOffline}
            onClick={async () => {
              soundEngine.uiClick();
              setBusy(true);
              setBusyAction('download');
              try {
                await onManualDownload();
              } finally {
                setBusy(false);
                setBusyAction(null);
              }
            }}
            className="flex items-center justify-center gap-1.5 rounded-lg border border-sky-400/40 bg-sky-500/20 px-2 py-1.5 text-[11px] font-semibold text-sky-200 transition-colors hover:bg-sky-500/30 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busyAction === 'download' ? (
              <RefreshCw className="h-3.5 w-3.5 shrink-0 animate-spin" />
            ) : (
              <CloudDownload className="h-3.5 w-3.5 shrink-0" />
            )}
            <span className="truncate">Загрузить из облака</span>
          </button>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={handleLogout}
          className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-950/70 px-2.5 py-1.5 text-[11px] font-semibold text-slate-300 transition-colors hover:border-rose-400/50 hover:text-rose-200 disabled:opacity-50"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Выйти из аккаунта</span>
        </button>

        {/* Удаление аккаунта и облачных данных (требование RuStore / Google Play) */}
        {!confirmDelete ? (
          <button
            type="button"
            disabled={busy || isOffline}
            onClick={() => {
              soundEngine.uiClick();
              setErrorMsg(null);
              setConfirmDelete(true);
            }}
            className="mt-1.5 flex w-full items-center justify-center gap-1.5 rounded-lg border border-rose-500/25 bg-rose-950/20 px-2.5 py-1.5 text-[11px] font-semibold text-rose-300/90 transition-colors hover:border-rose-400/50 hover:bg-rose-950/40 disabled:opacity-50"
          >
            <Trash2 className="h-3 w-3" />
            <span>Удалить аккаунт и облачные данные</span>
          </button>
        ) : (
          <div className="mt-2 rounded-lg border border-rose-500/50 bg-rose-950/40 p-2.5">
            <p className="text-[11px] leading-snug text-rose-200">
              Облачное сохранение и учётная запись будут удалены безвозвратно. Локальный прогресс на
              этом устройстве останется. Подтвердить?
            </p>
            <div className="mt-2 grid grid-cols-2 gap-1.5">
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  soundEngine.uiClick();
                  setConfirmDelete(false);
                }}
                className="rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] font-semibold text-slate-300"
              >
                Отмена
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  soundEngine.uiClick();
                  setBusy(true);
                  setBusyAction('delete');
                  setErrorMsg(null);
                  try {
                    await deleteCloudAccountAndData();
                    setConfirmDelete(false);
                    setInfoMsg('Аккаунт и облачные данные удалены.');
                  } catch (err) {
                    setErrorMsg(
                      err instanceof Error && err.message.startsWith('Для безопасности')
                        ? err.message
                        : translateFirebaseError(err)
                    );
                  } finally {
                    setBusy(false);
                    setBusyAction(null);
                  }
                }}
                className="flex items-center justify-center gap-1 rounded-md bg-rose-500 px-2 py-1 text-[11px] font-bold text-white disabled:opacity-50"
              >
                {busyAction === 'delete' && <Loader2 className="h-3 w-3 animate-spin" />}
                <span>Да, удалить</span>
              </button>
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="mt-2 rounded-lg border border-rose-500/40 bg-rose-950/40 px-2.5 py-1.5 text-[11px] text-rose-200">
            {errorMsg}
          </div>
        )}

        <div className="mt-2 flex justify-center">
          <a
            href={PRIVACY_POLICY_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[11px] text-slate-400 underline decoration-slate-600 underline-offset-2 hover:text-slate-200"
          >
            <span>Политика конфиденциальности</span>
            <ExternalLink className="h-2.5 w-2.5" />
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-3 rounded-xl border border-slate-800 bg-slate-900/70 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Cloud className="h-4 w-4 shrink-0 text-sky-400" />
          <span className="font-display text-xs font-semibold text-slate-100">
            Облачный аккаунт
          </span>
        </div>
        <div className="flex shrink-0 items-center rounded-lg bg-slate-950/90 p-0.5 text-[11px] font-semibold">
          <button
            type="button"
            onClick={() => {
              soundEngine.uiTab();
              setMode('login');
              setErrorMsg(null);
              setInfoMsg(null);
            }}
            className={`min-h-[36px] rounded-md px-2.5 py-1 whitespace-nowrap transition-colors ${
              mode === 'login' ? 'bg-slate-800 text-sky-300' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Вход
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.uiTab();
              setMode('register');
              setErrorMsg(null);
              setInfoMsg(null);
            }}
            className={`min-h-[36px] rounded-md px-2.5 py-1 whitespace-nowrap transition-colors ${
              mode === 'register'
                ? 'bg-slate-800 text-teal-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Регистрация
          </button>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="mt-2.5 space-y-2">
        <input
          type="email"
          autoComplete="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          disabled={busy}
          className="w-full rounded-lg border border-slate-700/80 bg-slate-950/90 px-2.5 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:border-sky-400 focus:outline-none"
        />
        <input
          type="password"
          autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
          placeholder="Пароль (минимум 6 символов)"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          disabled={busy}
          className="w-full rounded-lg border border-slate-700/80 bg-slate-950/90 px-2.5 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:border-sky-400 focus:outline-none"
        />
        {mode === 'register' && (
          <input
            type="password"
            autoComplete="new-password"
            placeholder="Повторите пароль"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            disabled={busy}
            className="w-full rounded-lg border border-slate-700/80 bg-slate-950/90 px-2.5 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:border-teal-400 focus:outline-none"
          />
        )}

        {errorMsg && (
          <div className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-2.5 py-1.5 text-[11px] text-rose-300">
            {errorMsg}
          </div>
        )}
        {infoMsg && (
          <div className="rounded-lg border border-teal-500/35 bg-teal-500/10 px-2.5 py-1.5 text-[11px] text-teal-200">
            {infoMsg}
          </div>
        )}

        <button
          type="submit"
          disabled={busy}
          className={`flex w-full items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold text-slate-950 transition-transform active:scale-[0.98] disabled:opacity-60 ${
            mode === 'register' ? 'bg-teal-400' : 'bg-sky-400'
          }`}
        >
          {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          <span>{mode === 'register' ? 'Создать аккаунт' : 'Войти'}</span>
        </button>

        {mode === 'login' && (
          <div className="text-center">
            <button
              type="button"
              disabled={busy}
              onClick={handleForgotPassword}
              className="text-[11px] text-slate-400 underline-offset-2 hover:text-sky-300 hover:underline disabled:opacity-50"
            >
              Забыли пароль?
            </button>
          </div>
        )}
      </form>
    </div>
  );
};
