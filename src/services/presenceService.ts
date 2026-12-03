import {
  collection,
  doc,
  getDocFromServer,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { firebaseAuth, firestoreDb } from '../firebase/config';
import { sanitizePersonNameOnly, type TeamMember } from '../models/eiModels';
import { ensureValidAccessToken, subscribeAccessTokenState } from './authService';
import {
  fetchPresenceFromSheet,
  LOCKED_SPREADSHEET_ID,
  sendPresenceOfflineBeaconToSheet,
  upsertPresenceToSheet,
  type SheetPresenceRow,
} from './googleSheetsClient';

export interface OnlinePresenceUser {
  email: string;
  emailHash?: string;
  userId: string;
  name: string;
  lastSeenAt: number;
}

export interface PresenceIdentity {
  userId: string;
  email: string;
  name: string;
}

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const currentUser = firebaseAuth.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: currentUser?.uid,
      email: currentUser?.email,
      emailVerified: currentUser?.emailVerified,
      isAnonymous: currentUser?.isAnonymous,
      tenantId: currentUser?.tenantId,
      providerInfo:
        currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

type PresenceListener = (users: OnlinePresenceUser[]) => void;

const SERVER_ONLINE_TTL_MS = 45_000;
const FIRESTORE_ONLINE_TTL_MS = 65_000;
const FIRESTORE_HEARTBEAT_INTERVAL_MS = 20_000;
const SHEET_ONLINE_TTL_MS = 95_000;
const SHEET_HEARTBEAT_INTERVAL_MS = 25_000;
const PRESENCE_POLL_INTERVAL_MS = 12_000;

interface FirestorePresenceEntry {
  userId: string;
  name: string;
  emailHash: string;
  status: 'ONLINE' | 'OFFLINE';
  effectiveTs: number;
}

const listeners = new Set<PresenceListener>();
const emailHashCache = new Map<string, string>();
let currentOnlineUsers: OnlinePresenceUser[] = [];
let serverOnlineUsers: OnlinePresenceUser[] = [];
let firestorePresenceDocs: FirestorePresenceEntry[] = [];
let sheetPresenceRows: SheetPresenceRow[] = [];
let lastFirestoreHeartbeatAt = 0;
let lastFirestoreHeartbeatUid = '';
let knownFirestoreCreatedUid: string | null = null;
let firestoreWriteInFlight = false;
let lastSheetHeartbeatAt = 0;
let lastSheetHeartbeatIdentityKey = '';
let lastSheetFetchAt = 0;
let sheetWriteInFlight = false;
let sheetFetchInFlight = false;

async function sha256HexLower(emailRaw: string): Promise<{ hex: string; added: boolean }> {
  const clean = (emailRaw || '').trim().toLowerCase();
  if (!clean) return { hex: '', added: false };
  const cached = emailHashCache.get(clean);
  if (cached !== undefined) return { hex: cached, added: false };
  if (typeof crypto === 'undefined' || !crypto.subtle) return { hex: '', added: false };
  try {
    const bytes = new TextEncoder().encode(clean);
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    const hex = Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    emailHashCache.set(clean, hex);
    return { hex, added: true };
  } catch {
    return { hex: '', added: false };
  }
}

export async function prewarmPresenceEmailHashes(emails: string[]): Promise<void> {
  const unique = Array.from(
    new Set(emails.map((e) => (e || '').trim().toLowerCase()).filter(Boolean))
  );
  if (unique.length === 0) return;
  const results = await Promise.all(unique.map((email) => sha256HexLower(email)));
  if (results.some((r) => r.added)) {
    const snapshot = [...currentOnlineUsers];
    listeners.forEach((cb) => cb(snapshot));
  }
}

function buildPresenceIdentityKey(identity: { email?: string; userId?: string; name?: string }): string {
  const cleanEmail = (identity.email || '').trim().toLowerCase();
  if (cleanEmail) return `email:${cleanEmail}`;
  const cleanUid = (identity.userId || '').trim();
  if (cleanUid) return `uid:${cleanUid}`;
  const cleanName = sanitizePersonNameOnly(identity.name || '').trim().toLowerCase();
  if (cleanName) return `name:${cleanName}`;
  return '';
}

function parsePresenceTimestampMs(raw?: string): number {
  const clean = (raw || '').trim();
  if (!clean) return 0;
  const num = Number(clean);
  if (Number.isFinite(num) && num > 0) {
    if (num > 1_000_000_000_000) return num;
    if (num > 20_000 && num < 200_000) {
      return Math.round((num - 25569) * 86_400_000);
    }
  }
  const parsed = Date.parse(clean);
  return Number.isNaN(parsed) ? 0 : parsed;
}

function areOnlineListsEqual(a: OnlinePresenceUser[], b: OnlinePresenceUser[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (
      a[i].email !== b[i].email ||
      (a[i].emailHash || '') !== (b[i].emailHash || '') ||
      a[i].userId !== b[i].userId ||
      a[i].name !== b[i].name ||
      a[i].lastSeenAt !== b[i].lastSeenAt
    ) {
      return false;
    }
  }
  return true;
}

function notifyListeners(users: OnlinePresenceUser[]): void {
  if (areOnlineListsEqual(currentOnlineUsers, users)) return;
  currentOnlineUsers = users;
  const snapshot = [...users];
  listeners.forEach((cb) => cb(snapshot));
}

function matchesSamePerson(
  a: { email?: string; emailHash?: string; userId?: string; name?: string },
  b: { email?: string; emailHash?: string; userId?: string; name?: string }
): boolean {
  const aEmail = (a.email || '').trim().toLowerCase();
  const bEmail = (b.email || '').trim().toLowerCase();
  const aHash = (a.emailHash || (aEmail ? emailHashCache.get(aEmail) || '' : '')).trim();
  const bHash = (b.emailHash || (bEmail ? emailHashCache.get(bEmail) || '' : '')).trim();
  const aUid = (a.userId || '').trim();
  const bUid = (b.userId || '').trim();
  const aName = sanitizePersonNameOnly(a.name || '').trim().toLowerCase();
  const bName = sanitizePersonNameOnly(b.name || '').trim().toLowerCase();

  if (aEmail && bEmail) return aEmail === bEmail;
  if (aHash && bHash) return aHash === bHash;
  if (aUid && bUid) {
    if (aUid === bUid) return true;
    return false;
  }
  if (aName && bName && aName === bName && (!aEmail || !bEmail) && (!aHash || !bHash)) {
    return true;
  }
  return false;
}

function recomputeAndNotify(now = Date.now()): void {
  const offlineEntries: Array<{
    email: string;
    emailHash: string;
    userId: string;
    name: string;
    ts: number;
  }> = [];
  const candidateEntries: OnlinePresenceUser[] = [];

  for (const docEntry of firestorePresenceDocs) {
    if (!docEntry.effectiveTs) continue;
    if (docEntry.status === 'OFFLINE') {
      offlineEntries.push({
        email: '',
        emailHash: docEntry.emailHash,
        userId: docEntry.userId,
        name: docEntry.name,
        ts: docEntry.effectiveTs,
      });
    } else if (
      docEntry.status === 'ONLINE' &&
      now - docEntry.effectiveTs <= FIRESTORE_ONLINE_TTL_MS
    ) {
      candidateEntries.push({
        email: '',
        emailHash: docEntry.emailHash,
        userId: docEntry.userId,
        name: docEntry.name,
        lastSeenAt: docEntry.effectiveTs,
      });
    }
  }

  for (const row of sheetPresenceRows) {
    const ts = parsePresenceTimestampMs(row.lastSeenAt);
    if (!ts) continue;
    const status = (row.status || '').trim().toUpperCase();
    const cleanEmail = (row.email || '').trim().toLowerCase();
    const cleanUid = (row.userId || '').trim();
    const cleanName = sanitizePersonNameOnly(row.name || '').trim() || (row.name || '').trim();
    const cachedHash = cleanEmail ? emailHashCache.get(cleanEmail) || '' : '';
    if (!cleanEmail && !cleanUid && !cleanName) continue;

    if (status === 'OFFLINE') {
      offlineEntries.push({
        email: cleanEmail,
        emailHash: cachedHash,
        userId: cleanUid,
        name: cleanName,
        ts,
      });
    } else if (status === 'ONLINE' && now - ts <= SHEET_ONLINE_TTL_MS) {
      candidateEntries.push({
        email: cleanEmail,
        emailHash: cachedHash,
        userId: cleanUid,
        name: cleanName,
        lastSeenAt: ts,
      });
    }
  }

  for (const srv of serverOnlineUsers) {
    if (now - srv.lastSeenAt > SERVER_ONLINE_TTL_MS) continue;
    const cleanEmail = (srv.email || '').trim().toLowerCase();
    candidateEntries.push({
      email: cleanEmail,
      emailHash: cleanEmail ? emailHashCache.get(cleanEmail) || '' : '',
      userId: (srv.userId || '').trim(),
      name: sanitizePersonNameOnly(srv.name || '').trim() || (srv.name || '').trim(),
      lastSeenAt: srv.lastSeenAt,
    });
  }

  const merged: OnlinePresenceUser[] = [];
  for (const cand of candidateEntries) {
    const hasNewerOffline = offlineEntries.some(
      (off) => matchesSamePerson(cand, off) && off.ts >= cand.lastSeenAt + 1000
    );
    if (hasNewerOffline) continue;

    const existingIdx = merged.findIndex((item) => matchesSamePerson(item, cand));
    if (existingIdx === -1) {
      merged.push(cand);
    } else {
      const prev = merged[existingIdx];
      merged[existingIdx] = {
        email: prev.email || cand.email,
        emailHash: prev.emailHash || cand.emailHash,
        userId: prev.userId || cand.userId,
        name: prev.name || cand.name,
        lastSeenAt: Math.max(prev.lastSeenAt, cand.lastSeenAt),
      };
    }
  }

  merged.sort((a, b) =>
    `${a.userId}|${a.email}|${a.name}`.localeCompare(`${b.userId}|${b.email}|${b.name}`)
  );
  notifyListeners(merged);
}

export function subscribeTeamPresence(listener: PresenceListener): () => void {
  listeners.add(listener);
  listener([...currentOnlineUsers]);
  return () => {
    listeners.delete(listener);
  };
}

async function syncFirestorePresenceWrite(
  identity: PresenceIdentity,
  status: 'ONLINE' | 'OFFLINE',
  force = false
): Promise<boolean> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return false;
  const fbUser = firebaseAuth.currentUser;
  if (!fbUser || !fbUser.emailVerified) return false;

  const uid = fbUser.uid;
  const targetUid = identity.userId.trim();
  if (targetUid && targetUid !== uid) return false;

  const now = Date.now();
  if (status === 'ONLINE') {
    if (firestoreWriteInFlight) return false;
    const minCooldown = force ? 3_000 : FIRESTORE_HEARTBEAT_INTERVAL_MS;
    if (lastFirestoreHeartbeatUid === uid && now - lastFirestoreHeartbeatAt < minCooldown) {
      return false;
    }
  }

  firestoreWriteInFlight = true;
  const path = `presence/${uid}`;
  try {
    const { hex: emailHash } = await sha256HexLower(identity.email || fbUser.email || '');
    const cleanName = (
      sanitizePersonNameOnly(identity.name || '').trim() ||
      identity.name.trim() ||
      fbUser.displayName?.trim() ||
      'Anggota Tim'
    ).slice(0, 120);
    const docRef = doc(firestoreDb, 'presence', uid);
    const nowMs = Date.now();

    const createPresenceDoc = async () => {
      try {
        await setDoc(docRef, {
          userId: uid,
          workspaceId: LOCKED_SPREADSHEET_ID,
          name: cleanName,
          emailHash,
          status,
          lastSeenMs: nowMs,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        knownFirestoreCreatedUid = uid;
      } catch (createErr) {
        handleFirestoreError(createErr, OperationType.CREATE, path);
      }
    };

    const updatePresenceDoc = async () => {
      try {
        await updateDoc(docRef, {
          name: cleanName,
          emailHash,
          status,
          lastSeenMs: nowMs,
          updatedAt: serverTimestamp(),
        });
        knownFirestoreCreatedUid = uid;
      } catch (updateErr) {
        const code = (updateErr as { code?: string } | null)?.code || '';
        if (code === 'not-found') {
          knownFirestoreCreatedUid = null;
          await createPresenceDoc();
        } else if (code === 'permission-denied') {
          let existsNow = false;
          try {
            existsNow = (await getDocFromServer(docRef)).exists();
          } catch (checkErr) {
            const msg = checkErr instanceof Error ? checkErr.message : '';
            if (msg.includes('client is offline')) {
              return;
            }
            existsNow = true;
          }
          if (!existsNow) {
            knownFirestoreCreatedUid = null;
            await createPresenceDoc();
          } else {
            handleFirestoreError(updateErr, OperationType.UPDATE, path);
          }
        } else {
          handleFirestoreError(updateErr, OperationType.UPDATE, path);
        }
      }
    };

    const alreadyKnownFromSnapshot = firestorePresenceDocs.some((d) => d.userId === uid);
    if (knownFirestoreCreatedUid === uid || alreadyKnownFromSnapshot) {
      await updatePresenceDoc();
    } else {
      let docExists = false;
      try {
        const existingSnap = await getDocFromServer(docRef);
        docExists = existingSnap.exists();
      } catch (getErr) {
        const msg = getErr instanceof Error ? getErr.message : '';
        if (msg.includes('client is offline')) {
          return false;
        }
        handleFirestoreError(getErr, OperationType.GET, path);
      }
      if (docExists) {
        await updatePresenceDoc();
      } else {
        await createPresenceDoc();
      }
    }

    if (status === 'ONLINE') {
      lastFirestoreHeartbeatAt = Date.now();
      lastFirestoreHeartbeatUid = uid;
    }
    return true;
  } catch (err) {
    console.warn('Firestore presence sync warning:', err);
    return false;
  } finally {
    firestoreWriteInFlight = false;
  }
}

async function syncSheetPresenceRead(force = false): Promise<void> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;
  const now = Date.now();
  if (sheetFetchInFlight) return;
  if (!force && now - lastSheetFetchAt < 8_000) return;
  sheetFetchInFlight = true;
  try {
    const rows = await fetchPresenceFromSheet();
    if (rows !== null) {
      lastSheetFetchAt = Date.now();
      sheetPresenceRows = rows;
      recomputeAndNotify();
    }
  } catch {
    // ignore network errors
  } finally {
    sheetFetchInFlight = false;
  }
}

async function syncSheetPresenceWrite(
  identity: PresenceIdentity,
  status: 'ONLINE' | 'OFFLINE',
  force = false
): Promise<void> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;
  const token = await ensureValidAccessToken(false);
  if (!token) return;

  const cleanEmail = identity.email.trim().toLowerCase();
  const cleanUid = identity.userId.trim();
  const cleanName = sanitizePersonNameOnly(identity.name || '').trim() || identity.name.trim();
  const key = buildPresenceIdentityKey({ email: cleanEmail, userId: cleanUid, name: cleanName });
  if (!key) return;

  const now = Date.now();
  if (status === 'ONLINE') {
    if (sheetWriteInFlight) return;
    const sameIdentity = lastSheetHeartbeatIdentityKey === key;
    const minCooldown = force ? 3_000 : SHEET_HEARTBEAT_INTERVAL_MS;
    if (sameIdentity && now - lastSheetHeartbeatAt < minCooldown) {
      return;
    }
  }

  sheetWriteInFlight = true;
  const nowIso = new Date().toISOString();
  try {
    const ok = await upsertPresenceToSheet({
      key,
      email: cleanEmail,
      userId: cleanUid,
      name: cleanName,
      status,
      lastSeenAt: nowIso,
    });
    if (ok) {
      if (status === 'ONLINE') {
        lastSheetHeartbeatAt = Date.now();
        lastSheetHeartbeatIdentityKey = key;
      }
      const nextRow: SheetPresenceRow = {
        key,
        email: cleanEmail,
        userId: cleanUid,
        name: cleanName,
        status,
        lastSeenAt: nowIso,
      };
      const idx = sheetPresenceRows.findIndex((r) => matchesSamePerson(r, nextRow));
      if (idx === -1) {
        sheetPresenceRows = [...sheetPresenceRows, nextRow];
      } else {
        const nextRows = [...sheetPresenceRows];
        nextRows[idx] = nextRow;
        sheetPresenceRows = nextRows;
      }
      recomputeAndNotify();
    }
  } finally {
    sheetWriteInFlight = false;
  }
}

export async function sendPresenceHeartbeat(
  identity: PresenceIdentity,
  opts?: { forceSheet?: boolean; forceFirestore?: boolean }
): Promise<void> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;

  const firestorePromise = syncFirestorePresenceWrite(
    identity,
    'ONLINE',
    Boolean(opts?.forceFirestore ?? opts?.forceSheet)
  );

  const serverPromise = (async () => {
    try {
      const res = await fetch('/api/presence/heartbeat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: identity.userId.trim(),
          email: identity.email.trim().toLowerCase(),
          name: identity.name.trim(),
        }),
      });
      if (!res.ok) return;
      const data = (await res.json().catch(() => null)) as {
        onlineUsers?: OnlinePresenceUser[];
      } | null;
      if (Array.isArray(data?.onlineUsers)) {
        serverOnlineUsers = data.onlineUsers;
        recomputeAndNotify();
      }
    } catch {
      // ignore transient errors or APK localhost 404
    }
  })();

  const sheetWritePromise = syncSheetPresenceWrite(
    identity,
    'ONLINE',
    Boolean(opts?.forceSheet)
  );
  const sheetReadPromise = syncSheetPresenceRead(Boolean(opts?.forceSheet));

  await Promise.all([firestorePromise, serverPromise, sheetWritePromise, sheetReadPromise]);
}

export async function fetchTeamPresence(): Promise<void> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;

  const serverRead = (async () => {
    try {
      const res = await fetch('/api/presence', { method: 'GET', cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json().catch(() => null)) as {
        onlineUsers?: OnlinePresenceUser[];
      } | null;
      if (Array.isArray(data?.onlineUsers)) {
        serverOnlineUsers = data.onlineUsers;
        recomputeAndNotify();
      }
    } catch {
      // ignore network errors
    }
  })();

  await Promise.all([serverRead, syncSheetPresenceRead(true)]);
}

export function sendPresenceOffline(identity: PresenceIdentity, useBeacon = false): void {
  const cleanEmail = identity.email.trim().toLowerCase();
  const cleanUid = identity.userId.trim();
  const cleanName = sanitizePersonNameOnly(identity.name || '').trim() || identity.name.trim();
  const key = buildPresenceIdentityKey({ email: cleanEmail, userId: cleanUid, name: cleanName });

  void syncFirestorePresenceWrite(identity, 'OFFLINE', true);

  const payload = JSON.stringify({
    userId: cleanUid,
    email: cleanEmail,
    name: cleanName,
  });

  if (useBeacon && typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
    try {
      const blob = new Blob([payload], { type: 'application/json' });
      navigator.sendBeacon('/api/presence/offline', blob);
    } catch {
      fetch('/api/presence/offline', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
        keepalive: true,
      }).catch(() => {});
    }
  } else {
    fetch('/api/presence/offline', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
      keepalive: true,
    }).catch(() => {});
  }

  if (key) {
    void sendPresenceOfflineBeaconToSheet({
      key,
      email: cleanEmail,
      userId: cleanUid,
      name: cleanName,
      lastSeenAt: new Date().toISOString(),
    });
  }
}

export async function sendPresenceOfflineAsync(identity: PresenceIdentity): Promise<void> {
  const cleanEmail = identity.email.trim().toLowerCase();
  const cleanUid = identity.userId.trim();
  const cleanName = sanitizePersonNameOnly(identity.name || '').trim() || identity.name.trim();

  const firestoreOffline = Promise.race([
    syncFirestorePresenceWrite(identity, 'OFFLINE', true),
    new Promise<void>((resolve) => window.setTimeout(resolve, 2000)),
  ]);

  const serverOffline = fetch('/api/presence/offline', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      userId: cleanUid,
      email: cleanEmail,
      name: cleanName,
    }),
    keepalive: true,
  }).catch(() => {});

  const sheetOffline = Promise.race([
    syncSheetPresenceWrite(identity, 'OFFLINE', true),
    new Promise<void>((resolve) => window.setTimeout(resolve, 2500)),
  ]);

  await Promise.all([firestoreOffline, serverOffline, sheetOffline]);
}

export function startPresenceSync(identity: PresenceIdentity): () => void {
  let unsubFirestore: (() => void) | null = null;
  const fbUser = firebaseAuth.currentUser;

  if (fbUser && fbUser.emailVerified) {
    const presenceQuery = query(
      collection(firestoreDb, 'presence'),
      where('workspaceId', '==', LOCKED_SPREADSHEET_ID)
    );
    unsubFirestore = onSnapshot(
      presenceQuery,
      (snapshot) => {
        const nextDocs: FirestorePresenceEntry[] = [];
        snapshot.docs.forEach((docSnap) => {
          const data = docSnap.data() as Record<string, unknown>;
          const uid = String(data.userId ?? docSnap.id ?? '').trim();
          const name = String(data.name ?? '').trim();
          const emailHash = String(data.emailHash ?? '').trim();
          const rawStatus = String(data.status ?? '').trim().toUpperCase();
          const status: 'ONLINE' | 'OFFLINE' = rawStatus === 'OFFLINE' ? 'OFFLINE' : 'ONLINE';
          const updatedAtObj = data.updatedAt as { toMillis?: () => number } | undefined;
          const serverUpdatedAtMs =
            updatedAtObj && typeof updatedAtObj.toMillis === 'function'
              ? updatedAtObj.toMillis()
              : 0;
          const fallbackMs = Number(data.lastSeenMs) || 0;
          const effectiveTs = serverUpdatedAtMs || fallbackMs;
          if (!uid || !effectiveTs) return;
          nextDocs.push({
            userId: uid,
            name,
            emailHash,
            status,
            effectiveTs,
          });
        });
        firestorePresenceDocs = nextDocs;
        recomputeAndNotify();
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'presence');
        } catch (wrappedErr) {
          console.warn('Firestore presence listener fallback:', wrappedErr);
        }
      }
    );
  }

  const runHeartbeatOrPoll = () => {
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
      return;
    }
    void sendPresenceHeartbeat(identity);
    recomputeAndNotify();
  };

  void sendPresenceHeartbeat(identity, { forceSheet: true, forceFirestore: true });
  void fetchTeamPresence();
  const timer = window.setInterval(runHeartbeatOrPoll, PRESENCE_POLL_INTERVAL_MS);

  const unsubToken = subscribeAccessTokenState((hasToken) => {
    if (hasToken) {
      void sendPresenceHeartbeat(identity, { forceSheet: true });
    }
  });

  const handleVisibility = () => {
    if (document.visibilityState === 'visible') {
      void sendPresenceHeartbeat(identity, { forceSheet: true, forceFirestore: true });
    }
  };
  const handleOnline = () => {
    void sendPresenceHeartbeat(identity, { forceSheet: true, forceFirestore: true });
  };
  const handleOffline = () => {
    sendPresenceOffline(identity, true);
  };
  const handlePageHide = () => {
    sendPresenceOffline(identity, true);
  };

  document.addEventListener('visibilitychange', handleVisibility);
  window.addEventListener('online', handleOnline);
  window.addEventListener('offline', handleOffline);
  window.addEventListener('pagehide', handlePageHide);
  window.addEventListener('beforeunload', handlePageHide);

  return () => {
    window.clearInterval(timer);
    unsubToken();
    if (unsubFirestore) unsubFirestore();
    document.removeEventListener('visibilitychange', handleVisibility);
    window.removeEventListener('online', handleOnline);
    window.removeEventListener('offline', handleOffline);
    window.removeEventListener('pagehide', handlePageHide);
    window.removeEventListener('beforeunload', handlePageHide);
  };
}

export function isMemberOnline(
  member: TeamMember,
  onlineUsers: OnlinePresenceUser[],
  currentUser?: { uid?: string; email?: string | null; displayName?: string } | null
): boolean {
  const mEmail = (member.email || '').trim().toLowerCase();
  const mEmailHash = mEmail ? emailHashCache.get(mEmail) || '' : '';
  const mUid = (member.userId || '').trim();
  const mName = sanitizePersonNameOnly(member.name || '').trim().toLowerCase();

  if (currentUser) {
    const curEmail = (currentUser.email || '').trim().toLowerCase();
    const curUid = (currentUser.uid || '').trim();
    const curName = sanitizePersonNameOnly(currentUser.displayName || '').trim().toLowerCase();
    const isSelf =
      Boolean(curEmail && mEmail && curEmail === mEmail) ||
      Boolean(curUid && mUid && curUid === mUid) ||
      Boolean(curName && mName && curName === mName && (!curEmail || !mEmail));
    if (isSelf) {
      return typeof navigator === 'undefined' ? true : navigator.onLine;
    }
  }

  return onlineUsers.some((u) => {
    const uEmail = (u.email || '').trim().toLowerCase();
    const uEmailHash = (u.emailHash || '').trim();
    const uUid = (u.userId || '').trim();
    const uName = sanitizePersonNameOnly(u.name || '').trim().toLowerCase();
    if (mEmail && uEmail && mEmail === uEmail) return true;
    if (mEmailHash && uEmailHash && mEmailHash === uEmailHash) return true;
    if (mUid && uUid && mUid === uUid && (!mEmail || !uEmail || mEmail === uEmail)) {
      return true;
    }
    if (
      mName &&
      uName &&
      mName === uName &&
      (!mEmail || !uEmail || mEmail === uEmail) &&
      (!mUid || !uUid || mUid === uUid)
    ) {
      return true;
    }
    return false;
  });
}
