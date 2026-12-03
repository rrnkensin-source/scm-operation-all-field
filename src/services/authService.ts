import {
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import { createGoogleAuthProvider, firebaseAuth } from '../firebase/config';

export interface ActiveSessionUser {
  uid: string;
  displayName: string;
  jobTitle: string;
  region: string;
  workPlacement: string;
  email: string | null;
  photoURL: string | null;
  createdAt: string;
  updatedAt: string;
}

interface StoredIdentityMetadata {
  uid: string;
  displayName: string;
  jobTitle: string;
  region: string;
  workPlacement: string;
  createdAt: string;
  updatedAt: string;
}

const IDENTITY_METADATA_STORAGE_KEY = 'scm_eii_google_user_meta_v2';
const LEGACY_LOCAL_SESSION_KEY = 'scm_eii_local_identity_session_v1';

// Access token MUST live exclusively in memory (never localStorage or sessionStorage)
let cachedAccessToken: string | null = null;
let cachedAccessTokenExpiresAt = 0;
let inFlightAutoRefresh: Promise<string | null> | null = null;
let lastAutoRefreshFailureAt = 0;
const AUTO_REFRESH_FAILURE_COOLDOWN_MS = 60_000;

let isSigningIn = false;
let redirectChecked = false;

let authReady = false;
let currentSessionUser: ActiveSessionUser | null = null;

const authListeners = new Set<(user: ActiveSessionUser | null, ready: boolean) => void>();
const tokenListeners = new Set<(hasToken: boolean) => void>();

function readIdentityMeta(): StoredIdentityMetadata | null {
  try {
    const raw = localStorage.getItem(IDENTITY_METADATA_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredIdentityMetadata>;
    if (typeof parsed.uid !== 'string' || !parsed.uid.trim()) return null;
    return {
      uid: parsed.uid.trim(),
      displayName: typeof parsed.displayName === 'string' ? parsed.displayName.trim() : '',
      jobTitle: typeof parsed.jobTitle === 'string' ? parsed.jobTitle.trim() : '',
      region: typeof parsed.region === 'string' ? parsed.region.trim() : '',
      workPlacement: typeof parsed.workPlacement === 'string' ? parsed.workPlacement.trim() : '',
      createdAt: typeof parsed.createdAt === 'string' ? parsed.createdAt : new Date().toISOString(),
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

function writeIdentityMeta(meta: StoredIdentityMetadata | null): void {
  try {
    if (!meta) {
      localStorage.removeItem(IDENTITY_METADATA_STORAGE_KEY);
    } else {
      localStorage.setItem(IDENTITY_METADATA_STORAGE_KEY, JSON.stringify(meta));
    }
    localStorage.removeItem(LEGACY_LOCAL_SESSION_KEY);
  } catch {
    // ignore storage quota errors
  }
}

function notifyAuthListeners(): void {
  authListeners.forEach((cb) => cb(currentSessionUser, authReady));
}

function setMemoryAccessToken(token: string | null, expiresInSeconds = 3500): void {
  const clean = token && token.trim() ? token.trim() : null;
  cachedAccessToken = clean;
  if (clean) {
    const safeSeconds =
      Number.isFinite(expiresInSeconds) && expiresInSeconds > 120 ? expiresInSeconds : 3500;
    cachedAccessTokenExpiresAt = Date.now() + safeSeconds * 1000;
  } else {
    cachedAccessTokenExpiresAt = 0;
  }
  const active = Boolean(cachedAccessToken);
  tokenListeners.forEach((cb) => cb(active));
}

export function clearExpiredAccessToken(): void {
  setMemoryAccessToken(null);
}

export function isAccessTokenExpiringSoon(bufferMs = 180_000): boolean {
  if (!cachedAccessToken) return true;
  if (!cachedAccessTokenExpiresAt) return false;
  return Date.now() + bufferMs >= cachedAccessTokenExpiresAt;
}

export async function ensureValidAccessToken(_forceRefresh = false): Promise<string | null> {
  if (!cachedAccessToken) return null;
  if (cachedAccessTokenExpiresAt && Date.now() >= cachedAccessTokenExpiresAt) {
    setMemoryAccessToken(null);
    return null;
  }
  return cachedAccessToken;
}

function buildActiveUserFromFirebase(fbUser: User): ActiveSessionUser {
  const meta = readIdentityMeta();
  const sameUser = meta && meta.uid === fbUser.uid ? meta : null;
  const now = new Date().toISOString();
  return {
    uid: fbUser.uid,
    displayName:
      sameUser?.displayName ||
      fbUser.displayName?.trim() ||
      fbUser.email?.split('@')[0] ||
      'Pengguna Google',
    jobTitle: sameUser?.jobTitle || '',
    region: sameUser?.region || '',
    workPlacement: sameUser?.workPlacement || '',
    email: fbUser.email || null,
    photoURL: fbUser.photoURL || null,
    createdAt: sameUser?.createdAt || fbUser.metadata.creationTime || now,
    updatedAt: sameUser?.updatedAt || now,
  };
}

let bootPromise: Promise<void> | null = null;
function ensureBootAuthListener(): void {
  if (bootPromise) return;

  bootPromise = (async () => {
    if (!redirectChecked) {
      redirectChecked = true;
      try {
        // Non-blocking check with short timeout in case a WebView used redirect fallback
        const redirectResult = await Promise.race([
          getRedirectResult(firebaseAuth),
          new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 2500)),
        ]);
        if (redirectResult) {
          const credential = GoogleAuthProvider.credentialFromResult(redirectResult);
          if (credential?.accessToken) {
            setMemoryAccessToken(credential.accessToken);
          }
        }
      } catch (err) {
        console.warn('Redirect result ignored cleanly to keep WebView responsive:', err);
      }
    }

    onAuthStateChanged(firebaseAuth, (fbUser) => {
      if (fbUser) {
        currentSessionUser = buildActiveUserFromFirebase(fbUser);
      } else {
        currentSessionUser = null;
        if (!isSigningIn) {
          setMemoryAccessToken(null);
        }
      }
      authReady = true;
      notifyAuthListeners();
    });
  })();
}

export function subscribeToAuthState(
  callback: (user: ActiveSessionUser | null, ready: boolean) => void
): () => void {
  ensureBootAuthListener();
  authListeners.add(callback);
  callback(currentSessionUser, authReady);
  return () => {
    authListeners.delete(callback);
  };
}

export function subscribeAccessTokenState(callback: (hasToken: boolean) => void): () => void {
  tokenListeners.add(callback);
  callback(Boolean(cachedAccessToken));
  return () => {
    tokenListeners.delete(callback);
  };
}

export function getActiveUser(): ActiveSessionUser | null {
  return currentSessionUser;
}

export function getActiveUserId(): string | null {
  return currentSessionUser?.uid ?? firebaseAuth.currentUser?.uid ?? null;
}

export async function getAccessToken(): Promise<string | null> {
  return ensureValidAccessToken(false);
}

export function hasGoogleSheetsAccessToken(): boolean {
  return Boolean(cachedAccessToken);
}

export function isPopupBlockedOrWebViewError(err: unknown): boolean {
  const code = (err as { code?: string } | null)?.code || '';
  const msg = err instanceof Error ? err.message.toLowerCase() : '';
  return (
    code === 'auth/popup-blocked' ||
    code === 'auth/operation-not-supported-in-this-environment' ||
    code === 'auth/web-storage-unsupported' ||
    msg.includes('popup-blocked') ||
    msg.includes('missing initial state')
  );
}

export function formatGoogleAuthErrorMessage(err: unknown): string {
  const code = (err as { code?: string } | null)?.code || '';
  switch (code) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Jendela login Google ditutup sebelum selesai. Silakan klik Masuk dengan Google lagi.';
    case 'auth/popup-blocked':
      return 'Pop-up login diblokir oleh browser / WebView Android. Izinkan pop-up atau gunakan tombol "Mode Alternatif WebView" di bawah.';
    case 'auth/network-request-failed':
      return 'Koneksi internet tidak stabil saat menghubungi Google. Periksa jaringan Anda lalu coba lagi.';
    case 'auth/unauthorized-domain':
      return 'Domain aplikasi belum diizinkan pada Firebase Authentication. Hubungi admin untuk menambahkan domain di Firebase Console.';
    case 'auth/operation-not-supported-in-this-environment':
    case 'auth/web-storage-unsupported':
      return 'WebView perangkat membatasi penyimpanan pop-up. Gunakan tombol "Mode Alternatif WebView" atau buka melalui Chrome.';
    default: {
      const raw = err instanceof Error ? err.message : '';
      if (raw.toLowerCase().includes('missing initial state')) {
        return 'Sesi browser WebView terpartisi oleh sistem Android. Klik "Masuk dengan Google" kembali.';
      }
      return raw || 'Gagal masuk dengan Google. Silakan coba lagi.';
    }
  }
}

export async function googleSignIn(
  loginHintEmail?: string | null
): Promise<{ user: ActiveSessionUser; accessToken: string }> {
  if (isSigningIn) {
    throw new Error('Proses login Google sedang berjalan. Mohon tunggu sebentar.');
  }
  isSigningIn = true;
  try {
    const provider = createGoogleAuthProvider(loginHintEmail || currentSessionUser?.email);
    const result = await signInWithPopup(firebaseAuth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Izin akses Google Sheets tidak diperoleh. Pastikan semua izin dicentang saat login Google.');
    }

    setMemoryAccessToken(credential.accessToken);
    const nextUser = buildActiveUserFromFirebase(result.user);
    currentSessionUser = nextUser;
    authReady = true;
    notifyAuthListeners();
    return { user: nextUser, accessToken: credential.accessToken };
  } finally {
    isSigningIn = false;
  }
}

export async function googleSignInWithRedirectFallback(): Promise<void> {
  isSigningIn = true;
  try {
    const provider = createGoogleAuthProvider(currentSessionUser?.email);
    await signInWithRedirect(firebaseAuth, provider);
  } finally {
    isSigningIn = false;
  }
}

export async function refreshGoogleSheetsAccessToken(): Promise<string> {
  const hint = currentSessionUser?.email || firebaseAuth.currentUser?.email || null;
  const { accessToken } = await googleSignIn(hint);
  lastAutoRefreshFailureAt = 0;
  return accessToken;
}

export async function refreshSheetsSessionOnGestureIfNeeded(
  force = false
): Promise<string | null> {
  const current = await ensureValidAccessToken(false);
  if (current && !isAccessTokenExpiringSoon(180_000)) {
    return current;
  }
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return current;
  }
  if (!currentSessionUser && !firebaseAuth.currentUser) {
    return current;
  }
  if (!force && lastAutoRefreshFailureAt > 0) {
    if (Date.now() - lastAutoRefreshFailureAt < AUTO_REFRESH_FAILURE_COOLDOWN_MS) {
      return current;
    }
  }
  if (inFlightAutoRefresh) {
    return inFlightAutoRefresh;
  }

  inFlightAutoRefresh = refreshGoogleSheetsAccessToken()
    .then((token) => token)
    .catch(() => {
      lastAutoRefreshFailureAt = Date.now();
      return current;
    })
    .finally(() => {
      inFlightAutoRefresh = null;
    });

  return inFlightAutoRefresh;
}

export function updateActiveUserMetadata(params: {
  uid: string;
  displayName: string;
  jobTitle: string;
  region: string;
  workPlacement: string;
}): ActiveSessionUser | null {
  const cleanName = params.displayName.trim().slice(0, 80);
  const cleanJob = params.jobTitle.trim().slice(0, 80);
  const cleanRegion = params.region.trim().slice(0, 80);
  const cleanPlacement = params.workPlacement.trim().slice(0, 4000);
  const now = new Date().toISOString();

  const prev = readIdentityMeta();
  const nextMeta: StoredIdentityMetadata = {
    uid: params.uid,
    displayName: cleanName || prev?.displayName || '',
    jobTitle: cleanJob || prev?.jobTitle || '',
    region: cleanRegion || prev?.region || '',
    workPlacement: cleanPlacement || prev?.workPlacement || '',
    createdAt: prev?.createdAt || now,
    updatedAt: now,
  };
  writeIdentityMeta(nextMeta);

  if (currentSessionUser && currentSessionUser.uid === params.uid) {
    currentSessionUser = {
      ...currentSessionUser,
      displayName: nextMeta.displayName || currentSessionUser.displayName,
      jobTitle: nextMeta.jobTitle,
      region: nextMeta.region,
      workPlacement: nextMeta.workPlacement,
      updatedAt: now,
    };
    notifyAuthListeners();
  }
  return currentSessionUser;
}

export async function signOutAccount(): Promise<void> {
  lastAutoRefreshFailureAt = 0;
  inFlightAutoRefresh = null;
  setMemoryAccessToken(null);
  currentSessionUser = null;
  writeIdentityMeta(null);
  try {
    await signOut(firebaseAuth);
  } catch (err) {
    console.warn('Sign out cleanup warning:', err);
  }
  notifyAuthListeners();
}
