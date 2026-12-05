import { FirebaseApp, getApps, initializeApp } from 'firebase/app';
import { Auth, getAuth } from 'firebase/auth';
import { Firestore, getFirestore } from 'firebase/firestore';

const env = import.meta.env;

const firebaseConfig = {
  apiKey: (env.VITE_FIREBASE_API_KEY || '').trim(),
  authDomain: (env.VITE_FIREBASE_AUTH_DOMAIN || '').trim(),
  projectId: (env.VITE_FIREBASE_PROJECT_ID || '').trim(),
  storageBucket: (env.VITE_FIREBASE_STORAGE_BUCKET || '').trim(),
  messagingSenderId: (env.VITE_FIREBASE_MESSAGING_SENDER_ID || '').trim(),
  appId: (env.VITE_FIREBASE_APP_ID || '').trim(),
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.authDomain &&
    firebaseConfig.projectId &&
    firebaseConfig.appId
);

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;

if (isFirebaseConfigured) {
  try {
    app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
    auth = getAuth(app);
    db = getFirestore(app);
  } catch {
    app = null;
    auth = null;
    db = null;
  }
}

export { app, auth, db };

export function translateFirebaseError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Неверный email или пароль';
    case 'auth/email-already-in-use':
      return 'Этот email уже зарегистрирован';
    case 'auth/weak-password':
      return 'Слишком слабый пароль (минимум 6 символов)';
    case 'auth/invalid-email':
      return 'Некорректный формат email';
    case 'auth/missing-password':
      return 'Введите пароль';
    case 'auth/too-many-requests':
      return 'Слишком много попыток. Подождите и попробуйте снова';
    case 'auth/network-request-failed':
      return 'Нет подключения к сети. Проверьте интернет';
    case 'auth/user-disabled':
      return 'Этот аккаунт отключён';
    case 'auth/operation-not-allowed':
      return 'Вход по email и паролю не включён в проекте Firebase';
    case 'permission-denied':
      return 'Нет прав доступа к облачному сохранению (проверьте правила Firestore)';
    case 'unavailable':
      return 'Сервер облака временно недоступен. Попробуйте позже';
    default:
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        return 'Нет подключения к интернету (режим офлайн)';
      }
      return 'Ошибка облачной синхронизации. Попробуйте позже';
  }
}
