import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { auth, googleProvider } from '../firebase/config';

// Strictly in-memory OAuth access token cache (never stored in localStorage/sessionStorage).
let cachedAccessToken: string | null = null;
let isSigningIn = false;
const tokenListeners = new Set<(token: string | null) => void>();

function notifyTokenListeners() {
  tokenListeners.forEach((cb) => cb(cachedAccessToken));
}

export function subscribeAccessToken(callback: (token: string | null) => void): () => void {
  tokenListeners.add(callback);
  callback(cachedAccessToken);
  return () => {
    tokenListeners.delete(callback);
  };
}

export function subscribeToAuthState(callback: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, (user) => {
    if (!user && !isSigningIn) {
      cachedAccessToken = null;
      notifyTokenListeners();
    }
    callback(user);
  });
}

export async function signInWithGoogle(): Promise<{ user: User; accessToken: string }> {
  try {
    isSigningIn = true;
    const cred = await signInWithPopup(auth, googleProvider);
    const oauthCred = GoogleAuthProvider.credentialFromResult(cred);
    if (!oauthCred?.accessToken) {
      throw new Error(
        'Token akses Google Sheets & Drive tidak diterima. Silakan izinkan akses Spreadsheet saat masuk.'
      );
    }
    cachedAccessToken = oauthCred.accessToken;
    notifyTokenListeners();
    return { user: cred.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
}

export async function getAccessToken(): Promise<string | null> {
  return cachedAccessToken;
}

export function hasAccessToken(): boolean {
  return Boolean(cachedAccessToken);
}

export function invalidateAccessToken(): void {
  if (cachedAccessToken !== null) {
    cachedAccessToken = null;
    notifyTokenListeners();
  }
}

export async function signOutAccount(): Promise<void> {
  cachedAccessToken = null;
  notifyTokenListeners();
  await signOut(auth);
}
