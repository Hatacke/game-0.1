import { FirebaseApp, getApps, initializeApp } from 'firebase/app';
import { Auth, getAuth } from 'firebase/auth';
import { Firestore, getFirestore, setLogLevel } from 'firebase/firestore/lite';

const env = import.meta.env;

// Public Firebase Web App config for «Рубеж: Хроники Разлома» (oblako-60fa5).
// Security is enforced by Firebase Auth + Firestore Security Rules (firestore.rules).
// Environment variables VITE_FIREBASE_* override these defaults when provided.
const DEFAULT_FIREBASE_CONFIG = {
  apiKey: 'AIzaSyDvHeb1oYCuLzvcg37CYrfn3Lfqrtvuj50',
  authDomain: 'oblako-60fa5.firebaseapp.com',
  projectId: 'oblako-60fa5',
  storageBucket: 'oblako-60fa5.firebasestorage.app',
  messagingSenderId: '628687625414',
  appId: '1:628687625414:web:bd4028a0934dab2e48cbc7',
};

const firebaseConfig = {
  apiKey: (env.VITE_FIREBASE_API_KEY || DEFAULT_FIREBASE_CONFIG.apiKey).trim(),
  authDomain: (env.VITE_FIREBASE_AUTH_DOMAIN || DEFAULT_FIREBASE_CONFIG.authDomain).trim(),
  projectId: (env.VITE_FIREBASE_PROJECT_ID || DEFAULT_FIREBASE_CONFIG.projectId).trim(),
  storageBucket: (env.VITE_FIREBASE_STORAGE_BUCKET || DEFAULT_FIREBASE_CONFIG.storageBucket).trim(),
  messagingSenderId: (
    env.VITE_FIREBASE_MESSAGING_SENDER_ID || DEFAULT_FIREBASE_CONFIG.messagingSenderId
  ).trim(),
  appId: (env.VITE_FIREBASE_APP_ID || DEFAULT_FIREBASE_CONFIG.appId).trim(),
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
    // All Firestore errors are caught and surfaced in UI via try/catch; silence raw SDK console noise on offline/aborted fetches.
    setLogLevel('silent');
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
    case 'deadline-exceeded':
    case 'unknown':
      return 'Нет подключения к серверу облака. Игра сохраняется локально';
    default:
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        return 'Нет подключения к интернету (режим офлайн)';
      }
      if (
        err instanceof TypeError &&
        /fetch|network/i.test(err.message || '')
      ) {
        return 'Нет подключения к сети. Проверьте интернет';
      }
      return 'Ошибка облачной синхронизации. Попробуйте позже';
  }
}
