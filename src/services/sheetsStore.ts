import {
  defaultPermissionsForRole,
  EiSeedDefaults,
  formatTimeLabel,
  formatWorkPlacementList,
  parseWorkPlacementList,
  sanitizePersonNameOnly,
  WorkPositionStatus,
} from '../models/eiModels';
import { ensureValidAccessToken } from './authService';
import {
  ALL_SHEET_TABS,
  dedupeProfileSheetRows,
  dedupeTeamMemberSheetRows,
  deleteTeamMembersFromSheet,
  fetchAllSheetTabs,
  fetchLiveTeamMembersFromSheet,
  flushPendingPhotoUploads,
  getSavedSpreadsheetId,
  LOCKED_SPREADSHEET_ID,
  saveSpreadsheetId,
  SPREADSHEET_TITLE,
  upsertSingleProfileToSheet,
  upsertSingleTeamMemberToSheet,
  writeSheetTabs,
  type RawSheetRow,
  type SheetTabName,
} from './googleSheetsClient';

export type { RawSheetRow, SheetTabName };

const DATA_CACHE_KEY = 'scm_eii_sheets_data_cache_v1';
const DIRTY_TABS_KEY = 'scm_eii_dirty_tabs_v1';
const PENDING_ROW_OPS_KEY = 'scm_eii_pending_row_ops_v1';

export interface SheetsSyncStatus {
  spreadsheetId: string | null;
  spreadsheetTitle: string;
  isSyncing: boolean;
  lastSyncedAt: string | null;
  syncError: string | null;
  isInitialized: boolean;
  hasRemoteSynced: boolean;
  pendingSyncCount: number;
  isOffline: boolean;
}

type TabListener = (rows: RawSheetRow[]) => void;
type StatusListener = (status: SheetsSyncStatus) => void;

function createEmptyTables(): Record<SheetTabName, RawSheetRow[]> {
  return {
    profiles: [],
    regions: [],
    work_placements: [],
    team_members: [],
    work_orders: [],
    work_status_logs: [],
    briefings: [],
    scm_jobs: [],
    daily_work_reports: [],
    inventory_fields: [],
    inventory_catalog: [],
    inventory_items: [],
    inventory_transactions: [],
    inventory_destinations: [],
    unit_statuses: [],
    personnel_notes: [],
  };
}

function loadDirtyTabsSet(): Set<SheetTabName> {
  try {
    const raw = localStorage.getItem(DIRTY_TABS_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return new Set();
    const valid = new Set<SheetTabName>(ALL_SHEET_TABS);
    return new Set(arr.filter((t): t is SheetTabName => typeof t === 'string' && valid.has(t as SheetTabName)));
  } catch {
    return new Set();
  }
}

function saveDirtyTabsSet(dirty: Set<SheetTabName>): void {
  try {
    if (dirty.size === 0) {
      localStorage.removeItem(DIRTY_TABS_KEY);
    } else {
      localStorage.setItem(DIRTY_TABS_KEY, JSON.stringify(Array.from(dirty)));
    }
  } catch {
    // ignore storage errors
  }
}

interface PendingMemberDeleteTarget {
  id?: string;
  email?: string;
  userId?: string;
  name?: string;
}

interface PendingRowOps {
  teamMembers: RawSheetRow[];
  profiles: RawSheetRow[];
  deletedMembers: PendingMemberDeleteTarget[];
}

function loadPendingRowOps(): PendingRowOps {
  try {
    const raw = localStorage.getItem(PENDING_ROW_OPS_KEY);
    if (!raw) return { teamMembers: [], profiles: [], deletedMembers: [] };
    const parsed = JSON.parse(raw) as Partial<PendingRowOps>;
    return {
      teamMembers: Array.isArray(parsed.teamMembers) ? parsed.teamMembers : [],
      profiles: Array.isArray(parsed.profiles) ? parsed.profiles : [],
      deletedMembers: Array.isArray(parsed.deletedMembers) ? parsed.deletedMembers : [],
    };
  } catch {
    return { teamMembers: [], profiles: [], deletedMembers: [] };
  }
}

function savePendingRowOps(ops: PendingRowOps): void {
  try {
    const isEmpty =
      ops.teamMembers.length === 0 &&
      ops.profiles.length === 0 &&
      ops.deletedMembers.length === 0;
    if (isEmpty) {
      localStorage.removeItem(PENDING_ROW_OPS_KEY);
    } else {
      localStorage.setItem(PENDING_ROW_OPS_KEY, JSON.stringify(ops));
    }
  } catch {
    // ignore storage errors
  }
}

let tables: Record<SheetTabName, RawSheetRow[]> = createEmptyTables();
let dirtyTabsQueue: Set<SheetTabName> = loadDirtyTabsSet();
let pendingRowOps: PendingRowOps = loadPendingRowOps();

function countPendingRowOps(): number {
  return (
    pendingRowOps.teamMembers.length +
    pendingRowOps.profiles.length +
    pendingRowOps.deletedMembers.length
  );
}

let syncStatus: SheetsSyncStatus = {
  spreadsheetId: getSavedSpreadsheetId(),
  spreadsheetTitle: SPREADSHEET_TITLE,
  isSyncing: false,
  lastSyncedAt: null,
  syncError: null,
  isInitialized: true,
  hasRemoteSynced: false,
  pendingSyncCount: dirtyTabsQueue.size + countPendingRowOps(),
  isOffline: typeof navigator !== 'undefined' ? !navigator.onLine : false,
};

const tabListeners: Record<SheetTabName, Set<TabListener>> = {
  profiles: new Set(),
  regions: new Set(),
  work_placements: new Set(),
  team_members: new Set(),
  work_orders: new Set(),
  work_status_logs: new Set(),
  briefings: new Set(),
  scm_jobs: new Set(),
  daily_work_reports: new Set(),
  inventory_fields: new Set(),
  inventory_catalog: new Set(),
  inventory_items: new Set(),
  inventory_transactions: new Set(),
  inventory_destinations: new Set(),
  unit_statuses: new Set(),
  personnel_notes: new Set(),
};

const statusListeners = new Set<StatusListener>();
let writeChain: Promise<void> = Promise.resolve();
let activeInitPromise: Promise<string> | null = null;
let activeSyncPromise: Promise<void> | null = null;
let pollTimer: number | null = null;

function normalizeTabRowsForStore(tabName: SheetTabName, rows: RawSheetRow[]): RawSheetRow[] {
  if (tabName === 'profiles') return dedupeProfileSheetRows(rows);
  if (tabName === 'team_members') return dedupeTeamMemberSheetRows(rows);
  return rows;
}

function isLegacyDummyTeamCache(rows: RawSheetRow[]): boolean {
  if (!Array.isArray(rows) || rows.length === 0) return false;
  const names = new Set(rows.map((r) => (r.name || '').trim().toLowerCase()));
  return names.has('andi pratama') && names.has('budi santoso');
}

function loadLocalCache(): void {
  try {
    const raw = localStorage.getItem(DATA_CACHE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as {
      spreadsheetId?: string;
      spreadsheetTitle?: string;
      tables?: Partial<Record<SheetTabName, RawSheetRow[]>>;
    };
    if (parsed.spreadsheetId && parsed.spreadsheetId !== LOCKED_SPREADSHEET_ID) {
      return;
    }
    if (parsed.tables) {
      const next = createEmptyTables();
      ALL_SHEET_TABS.forEach((tab) => {
        if (Array.isArray(parsed.tables?.[tab])) {
          if (tab === 'team_members' && isLegacyDummyTeamCache(parsed.tables[tab]!)) {
            return;
          }
          next[tab] = normalizeTabRowsForStore(tab, parsed.tables[tab]!);
        }
      });
      tables = next;
    }
    if (parsed.spreadsheetTitle) {
      syncStatus = { ...syncStatus, spreadsheetTitle: parsed.spreadsheetTitle };
    }
  } catch {
    // ignore corrupt cache
  }
}

function saveLocalCache(): void {
  try {
    localStorage.setItem(
      DATA_CACHE_KEY,
      JSON.stringify({
        spreadsheetId: syncStatus.spreadsheetId || LOCKED_SPREADSHEET_ID,
        spreadsheetTitle: syncStatus.spreadsheetTitle,
        tables,
      })
    );
  } catch {
    // ignore quota issues
  }
}

loadLocalCache();
if (tables.profiles.length > 0) {
  const restoredFromCache = reconcileMissingMembersFromProfilesSync();
  if (restoredFromCache.length > 0) {
    restoredFromCache.forEach((row) => {
      pendingRowOps = {
        ...pendingRowOps,
        teamMembers: dedupeTeamMemberSheetRows([...pendingRowOps.teamMembers, { ...row }]),
      };
    });
    savePendingRowOps(pendingRowOps);
  }
}

function emitStatus(): void {
  const isOfflineNow = typeof navigator !== 'undefined' ? !navigator.onLine : false;
  syncStatus = {
    ...syncStatus,
    pendingSyncCount: dirtyTabsQueue.size + countPendingRowOps(),
    isOffline: isOfflineNow,
  };
  const snapshot = { ...syncStatus };
  statusListeners.forEach((cb) => cb(snapshot));
}

function emitTab(tab: SheetTabName): void {
  const rows = [...tables[tab]];
  tabListeners[tab].forEach((cb) => cb(rows));
}

function emitAllTabs(): void {
  ALL_SHEET_TABS.forEach((tab) => emitTab(tab));
}

function markTabsDirty(dirtyTabs: SheetTabName[]): void {
  if (dirtyTabs.length === 0) return;
  dirtyTabs.forEach((t) => dirtyTabsQueue.add(t));
  saveDirtyTabsSet(dirtyTabsQueue);
}

function clearDirtyTabs(syncedTabs: SheetTabName[]): void {
  if (syncedTabs.length === 0) return;
  syncedTabs.forEach((t) => dirtyTabsQueue.delete(t));
  saveDirtyTabsSet(dirtyTabsQueue);
}

export function enqueuePendingTeamMemberUpsert(row: RawSheetRow): void {
  pendingRowOps = {
    ...pendingRowOps,
    teamMembers: dedupeTeamMemberSheetRows([...pendingRowOps.teamMembers, { ...row }]),
  };
  savePendingRowOps(pendingRowOps);
  emitStatus();
}

export function enqueuePendingProfileUpsert(row: RawSheetRow): void {
  pendingRowOps = {
    ...pendingRowOps,
    profiles: dedupeProfileSheetRows([...pendingRowOps.profiles, { ...row }]),
  };
  savePendingRowOps(pendingRowOps);
  emitStatus();
}

export function enqueuePendingMemberDelete(target: PendingMemberDeleteTarget): void {
  const targetId = (target.id || '').trim();
  const targetEmail = (target.email || '').trim().toLowerCase();
  const targetUid = (target.userId || '').trim();
  const filteredMembers = pendingRowOps.teamMembers.filter((r) => {
    const rId = (r.id || '').trim();
    const rEmail = (r.email || '').trim().toLowerCase();
    return !(
      (targetId && rId === targetId) ||
      (targetEmail && rEmail === targetEmail)
    );
  });
  const filteredProfiles = pendingRowOps.profiles.filter((r) => {
    const rEmail = (r.email || '').trim().toLowerCase();
    const rUid = (r.userId || '').trim();
    return !(
      (targetEmail && rEmail === targetEmail) ||
      (targetUid && rUid === targetUid && !rEmail)
    );
  });
  pendingRowOps = {
    teamMembers: filteredMembers,
    profiles: filteredProfiles,
    deletedMembers: [...pendingRowOps.deletedMembers, target],
  };
  savePendingRowOps(pendingRowOps);
  emitStatus();
}

export function getPendingWriteCount(): number {
  return dirtyTabsQueue.size + countPendingRowOps();
}

export function getSyncStatus(): SheetsSyncStatus {
  return { ...syncStatus };
}

export function subscribeSyncStatus(listener: StatusListener): () => void {
  statusListeners.add(listener);
  listener({ ...syncStatus });
  return () => {
    statusListeners.delete(listener);
  };
}

export function subscribeTab(tab: SheetTabName, listener: TabListener): () => void {
  tabListeners[tab].add(listener);
  listener([...tables[tab]]);
  return () => {
    tabListeners[tab].delete(listener);
  };
}

export function getTabRows(tab: SheetTabName): RawSheetRow[] {
  return [...tables[tab]];
}

export function runOnSheetWriteChain<T>(fn: () => Promise<T>): Promise<T> {
  const task = writeChain.then(() => fn());
  writeChain = task.then(
    () => undefined,
    () => undefined
  );
  return task;
}

function reconcileMissingMembersFromProfilesSync(): RawSheetRow[] {
  if (!Array.isArray(tables.profiles) || tables.profiles.length === 0) {
    return [];
  }

  const deletedIds = new Set(
    pendingRowOps.deletedMembers.map((d) => (d.id || '').trim()).filter(Boolean)
  );
  const deletedEmails = new Set(
    pendingRowOps.deletedMembers
      .map((d) => (d.email || '').trim().toLowerCase())
      .filter(Boolean)
  );

  const currentMembers = dedupeTeamMemberSheetRows(tables.team_members);
  const existingEmails = new Set(
    currentMembers.map((m) => (m.email || '').trim().toLowerCase()).filter(Boolean)
  );
  const existingNames = new Set(
    currentMembers
      .map((m) => sanitizePersonNameOnly(m.name || '').trim().toLowerCase())
      .filter(Boolean)
  );
  const existingUids = new Set(
    currentMembers.map((m) => (m.userId || '').trim()).filter(Boolean)
  );

  const newlyRestored: RawSheetRow[] = [];
  let maxSort = currentMembers.reduce((max, r) => Math.max(max, parseNum(r.sortOrder, 0) + 1), 0);

  for (const prof of dedupeProfileSheetRows(tables.profiles)) {
    const isCompleted = parseBool(prof.profileCompleted, false);
    const cleanEmail = (prof.email || '').trim().toLowerCase();
    const cleanUid = (prof.userId || '').trim();
    const rawName = (
      prof.displayName ||
      prof.activeMemberName ||
      (cleanEmail ? cleanEmail.split('@')[0] : '')
    ).trim();
    const cleanName = sanitizePersonNameOnly(rawName).trim() || rawName;
    const cleanPlacement = formatWorkPlacementList(parseWorkPlacementList(prof.workPlacement));
    const hasIdentity = Boolean(cleanName) && Boolean(cleanEmail || cleanUid);
    const hasProfileDetails = Boolean(
      isCompleted || cleanPlacement || (prof.jobTitle || '').trim() || cleanEmail
    );
    if (!hasIdentity || !hasProfileDetails) continue;
    if (cleanEmail && deletedEmails.has(cleanEmail)) continue;

    const cleanNameLower = cleanName.toLowerCase();
    const hasEmailMatch = Boolean(cleanEmail && existingEmails.has(cleanEmail));
    const hasNameMatch = Boolean(cleanNameLower && existingNames.has(cleanNameLower));
    const hasUidAndNameMatch = Boolean(cleanUid && existingUids.has(cleanUid) && hasNameMatch);
    if (hasEmailMatch || hasNameMatch || hasUidAndNameMatch) continue;

    const role = (prof.jobTitle || '').trim() || EiSeedDefaults.DEFAULT_JOB_TITLE;
    const region = (prof.region || '').trim() || EiSeedDefaults.DEFAULT_REGION;
    const perms = defaultPermissionsForRole(role);
    const now = nowIsoString();
    const restoredId = generateRecordId('member');
    if (deletedIds.has(restoredId)) continue;

    const restoredRow = toSheetRow({
      id: restoredId,
      workspaceId: EiSeedDefaults.SHARED_WORKSPACE_ID,
      userId: cleanUid,
      email: cleanEmail,
      name: cleanName,
      role,
      specialty: `Operation ${region}`,
      whatsappNumber: '',
      workPlacement: cleanPlacement,
      status: WorkPositionStatus.KANTOR,
      workNote: '',
      lastTime: formatTimeLabel(new Date()),
      sortOrder: maxSort,
      createdAt: prof.createdAt || now,
      updatedAt: prof.updatedAt || now,
      region,
      canAdd: perms.canAdd,
      canEdit: perms.canEdit,
      canDelete: perms.canDelete,
      canDownloadDb: perms.canDownloadDb,
      canExportDb: perms.canExportDb,
      canDownloadReport: perms.canDownloadReport,
    });
    maxSort += 1;
    newlyRestored.push(restoredRow);
    if (cleanEmail) existingEmails.add(cleanEmail);
    if (cleanNameLower) existingNames.add(cleanNameLower);
    if (cleanUid) existingUids.add(cleanUid);
  }

  if (newlyRestored.length > 0) {
    tables = {
      ...tables,
      team_members: dedupeTeamMemberSheetRows([...currentMembers, ...newlyRestored]),
    };
    saveLocalCache();
    emitTab('team_members');
  }

  return newlyRestored;
}

async function flushPendingRowOpsInternal(): Promise<boolean> {
  const token = await ensureValidAccessToken(false).catch(() => null);
  if (!token) return false;

  let allOk = true;

  if (pendingRowOps.profiles.length > 0) {
    const remainingProfiles: RawSheetRow[] = [];
    for (const row of pendingRowOps.profiles) {
      const ok = await upsertSingleProfileToSheet(row).catch(() => false);
      if (!ok) {
        allOk = false;
        remainingProfiles.push(row);
      }
    }
    pendingRowOps = { ...pendingRowOps, profiles: remainingProfiles };
    savePendingRowOps(pendingRowOps);
  }

  if (pendingRowOps.teamMembers.length > 0) {
    const remainingMembers: RawSheetRow[] = [];
    for (const row of pendingRowOps.teamMembers) {
      const ok = await upsertSingleTeamMemberToSheet(row).catch(() => false);
      if (!ok) {
        allOk = false;
        remainingMembers.push(row);
      }
    }
    pendingRowOps = { ...pendingRowOps, teamMembers: remainingMembers };
    savePendingRowOps(pendingRowOps);
  }

  if (pendingRowOps.deletedMembers.length > 0) {
    const ok = await deleteTeamMembersFromSheet(pendingRowOps.deletedMembers).catch(() => false);
    if (ok) {
      pendingRowOps = { ...pendingRowOps, deletedMembers: [] };
      savePendingRowOps(pendingRowOps);
    } else {
      allOk = false;
    }
  }

  return allOk;
}

export async function flushPendingWrites(): Promise<boolean> {
  const task = writeChain.then(async () => {
    const isOnline = typeof navigator === 'undefined' || navigator.onLine;
    if (!isOnline) {
      emitStatus();
      return false;
    }

    await ensureValidAccessToken(false).catch(() => null);
    await flushPendingPhotoUploads().catch(() => 0);
    const rowOpsOk = await flushPendingRowOpsInternal();

    const tabsToFlush = Array.from(dirtyTabsQueue);
    if (tabsToFlush.length === 0) {
      emitStatus();
      return rowOpsOk;
    }

    const syncedRemote = await writeSheetTabs(
      LOCKED_SPREADSHEET_ID,
      tabsToFlush.map((tabName) => ({
        tabName,
        rows: tables[tabName],
      }))
    );

    if (syncedRemote) {
      clearDirtyTabs(tabsToFlush);
      syncStatus = {
        ...syncStatus,
        isSyncing: false,
        lastSyncedAt: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
        syncError: null,
        isInitialized: true,
      };
    }
    emitStatus();
    return syncedRemote && rowOpsOk;
  });

  writeChain = task.then(() => undefined, () => undefined);
  return task;
}

export async function ensureSpreadsheetConnected(): Promise<string> {
  if (activeInitPromise) return activeInitPromise;

  activeInitPromise = (async () => {
    const targetId = LOCKED_SPREADSHEET_ID;
    saveSpreadsheetId(targetId);

    syncStatus = { ...syncStatus, spreadsheetId: targetId, isSyncing: true, syncError: null };
    emitStatus();

    try {
      await flushPendingWrites();
      const fetched = await fetchAllSheetTabs(targetId);
      if (fetched) {
        const hasRemoteRows = ALL_SHEET_TABS.some((t) => fetched[t].length > 0);
        if (hasRemoteRows) {
          // Never overwrite locally queued dirty tabs that haven't pushed yet
          const merged = { ...tables };
          ALL_SHEET_TABS.forEach((tab) => {
            if (!dirtyTabsQueue.has(tab)) {
              merged[tab] = normalizeTabRowsForStore(tab, fetched[tab]);
            }
          });
          tables = merged;
          saveLocalCache();
          emitAllTabs();

          const restoredRows = reconcileMissingMembersFromProfilesSync();
          if (restoredRows.length > 0) {
            const token = await ensureValidAccessToken(false).catch(() => null);
            for (const row of restoredRows) {
              if (token) {
                const ok = await upsertSingleTeamMemberToSheet(row).catch(() => false);
                if (!ok) enqueuePendingTeamMemberUpsert(row);
              } else {
                enqueuePendingTeamMemberUpsert(row);
              }
            }
          }
        }
        syncStatus = {
          ...syncStatus,
          spreadsheetId: targetId,
          isSyncing: false,
          lastSyncedAt: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
          syncError: null,
          isInitialized: true,
          hasRemoteSynced: true,
        };
      } else {
        syncStatus = {
          ...syncStatus,
          spreadsheetId: targetId,
          isSyncing: false,
          syncError: null,
          isInitialized: true,
        };
      }
      emitStatus();
      return targetId;
    } catch {
      syncStatus = {
        ...syncStatus,
        spreadsheetId: targetId,
        isSyncing: false,
        syncError: null,
        isInitialized: true,
      };
      emitStatus();
      return targetId;
    } finally {
      activeInitPromise = null;
    }
  })();

  return activeInitPromise;
}

export async function syncFromSpreadsheet(): Promise<void> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    emitStatus();
    return;
  }

  if (activeSyncPromise) return activeSyncPromise;

  activeSyncPromise = (async () => {
    const spreadsheetId = LOCKED_SPREADSHEET_ID;
    syncStatus = { ...syncStatus, isSyncing: true, syncError: null };
    emitStatus();

    try {
      // 0. Silently ensure Google OAuth access token is active/refreshed before pushing or pulling
      await ensureValidAccessToken(false).catch(() => null);

      // 1. Always try to flush local offline changes FIRST (and wait for any serialized sheet upsert)
      await flushPendingWrites();

      const fetched = await fetchAllSheetTabs(spreadsheetId);
      if (fetched) {
        const hasRemoteRows = ALL_SHEET_TABS.some((t) => fetched[t].length > 0);
        if (hasRemoteRows) {
          const merged = { ...tables };
          ALL_SHEET_TABS.forEach((tab) => {
            if (!dirtyTabsQueue.has(tab)) {
              merged[tab] = normalizeTabRowsForStore(tab, fetched[tab]);
            }
          });
          tables = merged;
          saveLocalCache();
          emitAllTabs();

          const restoredRows = reconcileMissingMembersFromProfilesSync();
          if (restoredRows.length > 0) {
            const token = await ensureValidAccessToken(false).catch(() => null);
            for (const row of restoredRows) {
              if (token) {
                const ok = await upsertSingleTeamMemberToSheet(row).catch(() => false);
                if (!ok) enqueuePendingTeamMemberUpsert(row);
              } else {
                enqueuePendingTeamMemberUpsert(row);
              }
            }
          }
        }
        syncStatus = {
          ...syncStatus,
          isSyncing: false,
          lastSyncedAt: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
          syncError: null,
          isInitialized: true,
          hasRemoteSynced: true,
        };
      } else {
        syncStatus = {
          ...syncStatus,
          isSyncing: false,
          syncError: null,
          isInitialized: true,
        };
      }
      emitStatus();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menyinkronkan data Google Sheets.';
      syncStatus = { ...syncStatus, isSyncing: false, syncError: msg };
      emitStatus();
    } finally {
      activeSyncPromise = null;
    }
  })();

  return activeSyncPromise;
}

export async function refreshLiveTeamMembers(): Promise<RawSheetRow[] | null> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return null;
  }
  if (dirtyTabsQueue.has('team_members')) {
    return tables.team_members;
  }
  const liveRows = await fetchLiveTeamMembersFromSheet(LOCKED_SPREADSHEET_ID);
  if (liveRows && liveRows.length > 0) {
    const cleanRows = normalizeTabRowsForStore('team_members', liveRows);
    tables = {
      ...tables,
      team_members: cleanRows,
    };
    saveLocalCache();
    emitTab('team_members');
    return cleanRows;
  }
  return null;
}

export async function switchSpreadsheet(_idOrUrl?: string): Promise<void> {
  await syncFromSpreadsheet();
}

export async function createAndSwitchToNewSpreadsheet(): Promise<string> {
  throw new Error(
    `Spreadsheet dikunci permanen ke ${LOCKED_SPREADSHEET_ID} agar seluruh tim memakai 1 database yang sama.`
  );
}

export function startBackgroundSync(intervalMs = 10000): () => void {
  if (pollTimer !== null) {
    window.clearInterval(pollTimer);
  }

  let lastTriggerAt = 0;
  const triggerAutoSync = (forceImmediate = false) => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      emitStatus();
      return;
    }
    const now = Date.now();
    if (!forceImmediate && now - lastTriggerAt < 2000) {
      return;
    }
    lastTriggerAt = now;
    void syncFromSpreadsheet();
  };

  const handleOnline = () => {
    emitStatus();
    triggerAutoSync(true);
  };
  const handleOffline = () => {
    emitStatus();
  };
  const handleVisibility = () => {
    if (document.visibilityState === 'visible') {
      triggerAutoSync(false);
    }
  };
  const handleFocus = () => {
    triggerAutoSync(false);
  };

  window.addEventListener('online', handleOnline);
  window.addEventListener('offline', handleOffline);
  window.addEventListener('focus', handleFocus);
  window.addEventListener('pageshow', handleFocus);
  document.addEventListener('visibilitychange', handleVisibility);

  // Trigger an immediate sync right when the app or web page is opened
  triggerAutoSync(true);

  pollTimer = window.setInterval(() => {
    if (document.visibilityState === 'visible' && navigator.onLine) {
      triggerAutoSync(false);
    }
  }, intervalMs);

  return () => {
    if (pollTimer !== null) {
      window.clearInterval(pollTimer);
      pollTimer = null;
    }
    window.removeEventListener('online', handleOnline);
    window.removeEventListener('offline', handleOffline);
    window.removeEventListener('focus', handleFocus);
    window.removeEventListener('pageshow', handleFocus);
    document.removeEventListener('visibilitychange', handleVisibility);
  };
}

export function generateRecordId(prefix: string): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${prefix}_${Date.now().toString(36)}_${hex}`;
}

export function nowIsoString(): string {
  return new Date().toISOString();
}

export async function mutateTabs(
  updater: (
    draft: Record<SheetTabName, RawSheetRow[]>
  ) => SheetTabName[] | Promise<SheetTabName[]>,
  options?: { skipRemoteWrite?: boolean }
): Promise<boolean> {
  const task = writeChain.then(async () => {
    const spreadsheetId = LOCKED_SPREADSHEET_ID;
    const draft = {} as Record<SheetTabName, RawSheetRow[]>;
    ALL_SHEET_TABS.forEach((tab) => {
      draft[tab] = tables[tab].map((row) => ({ ...row }));
    });

    const dirtyTabs = Array.from(new Set(await updater(draft)));
    if (dirtyTabs.length === 0) return true;

    // 1. Persist immediately in memory & localStorage so offline edits never fail
    dirtyTabs.forEach((tab) => {
      tables[tab] = normalizeTabRowsForStore(tab, draft[tab]);
      emitTab(tab);
    });
    saveLocalCache();

    if (options?.skipRemoteWrite) {
      emitStatus();
      return false;
    }

    // Add to persistent queue first in case network drops mid-request
    markTabsDirty(dirtyTabs);

    const isOnline = typeof navigator === 'undefined' || navigator.onLine;
    if (!isOnline) {
      syncStatus = {
        ...syncStatus,
        spreadsheetId,
        lastSyncedAt: syncStatus.lastSyncedAt || 'Tersimpan Offline',
        syncError: null,
        isInitialized: true,
      };
      emitStatus();
      return false;
    }

    // 2. Refresh OAuth token silently if needed & push directly to Google Sheets API v4
    await ensureValidAccessToken(false).catch(() => null);
    const allTabsToSync = Array.from(dirtyTabsQueue);
    const syncedRemote = await writeSheetTabs(
      spreadsheetId,
      allTabsToSync.map((tabName) => ({
        tabName,
        rows: tables[tabName],
      }))
    );

    if (syncedRemote) {
      clearDirtyTabs(allTabsToSync);
    }

    syncStatus = {
      ...syncStatus,
      spreadsheetId,
      lastSyncedAt: syncedRemote
        ? new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
        : syncStatus.lastSyncedAt || 'Tersimpan Offline',
      syncError: null,
      isInitialized: true,
    };
    emitStatus();
    return syncedRemote;
  });

  writeChain = task.then(() => undefined, () => undefined);
  return task;
}

export async function mutateTab(
  tabName: SheetTabName,
  updater: (rows: RawSheetRow[]) => RawSheetRow[],
  options?: { skipRemoteWrite?: boolean }
): Promise<boolean> {
  return mutateTabs((draft) => {
    draft[tabName] = updater(draft[tabName]);
    return [tabName];
  }, options);
}

export function resetInMemorySheetSession(): void {
  syncStatus = {
    ...syncStatus,
    isInitialized: true,
    isSyncing: false,
    syncError: null,
  };
  emitStatus();
}

export function toSheetRow(obj: Record<string, unknown>): RawSheetRow {
  const row: RawSheetRow = {};
  Object.entries(obj).forEach(([key, val]) => {
    if (val === null || val === undefined) {
      row[key] = '';
    } else if (Array.isArray(val)) {
      row[key] = JSON.stringify(val);
    } else {
      row[key] = String(val);
    }
  });
  return row;
}

export function parseJsonStringArray(raw: string | undefined): string[] {
  const trimmed = (raw || '').trim();
  if (!trimmed) return [];
  if (trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed.map((v) => String(v || '').trim()).filter(Boolean);
      }
    } catch {
      // fallback
    }
  }
  return trimmed
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export function parseBool(raw: string | undefined, fallback = false): boolean {
  const clean = (raw || '').trim().toLowerCase();
  if (clean === 'true' || clean === '1' || clean === 'yes' || clean === 'ya') return true;
  if (clean === 'false' || clean === '0' || clean === 'no' || clean === 'tidak') return false;
  return fallback;
}

export function parseNum(raw: string | undefined, fallback = 0): number {
  const cleaned = String(raw ?? '').trim();
  if (!cleaned) return fallback;
  const direct = Number(cleaned);
  if (Number.isFinite(direct)) return direct;
  const noCurrency = cleaned.replace(/rp\.?/gi, '').replace(/\s+/g, '');
  const numericOnly = Number(noCurrency.replace(/,/g, ''));
  return Number.isFinite(numericOnly) ? numericOnly : fallback;
}
