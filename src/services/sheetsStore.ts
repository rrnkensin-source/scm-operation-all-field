import { hasAccessToken } from './authService';
import {
  ALL_SHEET_TABS,
  createSpreadsheetInDrive,
  ensureAllTabsReady,
  extractSpreadsheetId,
  fetchAllSheetTabs,
  findExistingSpreadsheetInDrive,
  getSavedSpreadsheetId,
  saveSpreadsheetId,
  SPREADSHEET_TITLE,
  writeSheetTabs,
  type RawSheetRow,
  type SheetTabName,
} from './googleSheetsClient';

export type { RawSheetRow, SheetTabName };

const DATA_CACHE_KEY = 'scm_eii_sheets_data_cache_v1';

export interface SheetsSyncStatus {
  spreadsheetId: string | null;
  spreadsheetTitle: string;
  isSyncing: boolean;
  lastSyncedAt: string | null;
  syncError: string | null;
  isInitialized: boolean;
}

type TabListener = (rows: RawSheetRow[]) => void;
type StatusListener = (status: SheetsSyncStatus) => void;

function createEmptyTables(): Record<SheetTabName, RawSheetRow[]> {
  return {
    profiles: [],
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
  };
}

let tables: Record<SheetTabName, RawSheetRow[]> = createEmptyTables();
let syncStatus: SheetsSyncStatus = {
  spreadsheetId: getSavedSpreadsheetId(),
  spreadsheetTitle: SPREADSHEET_TITLE,
  isSyncing: false,
  lastSyncedAt: null,
  syncError: null,
  isInitialized: false,
};

const tabListeners: Record<SheetTabName, Set<TabListener>> = {
  profiles: new Set(),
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
};

const statusListeners = new Set<StatusListener>();
let writeChain: Promise<void> = Promise.resolve();
let activeInitPromise: Promise<string> | null = null;
let pollTimer: number | null = null;

function loadLocalCache(): void {
  try {
    const raw = localStorage.getItem(DATA_CACHE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as {
      spreadsheetId?: string;
      spreadsheetTitle?: string;
      tables?: Partial<Record<SheetTabName, RawSheetRow[]>>;
    };
    if (parsed.tables) {
      const next = createEmptyTables();
      ALL_SHEET_TABS.forEach((tab) => {
        if (Array.isArray(parsed.tables?.[tab])) {
          next[tab] = parsed.tables[tab]!;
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
        spreadsheetId: syncStatus.spreadsheetId,
        spreadsheetTitle: syncStatus.spreadsheetTitle,
        tables,
      })
    );
  } catch {
    // ignore quota issues
  }
}

loadLocalCache();

function emitStatus(): void {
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

export async function ensureSpreadsheetConnected(): Promise<string> {
  if (syncStatus.spreadsheetId && syncStatus.isInitialized) {
    return syncStatus.spreadsheetId;
  }
  if (activeInitPromise) return activeInitPromise;

  activeInitPromise = (async () => {
    if (!hasAccessToken()) {
      throw new Error('Belum terhubung dengan token Google Sheets.');
    }

    syncStatus = { ...syncStatus, isSyncing: true, syncError: null };
    emitStatus();

    try {
      let targetId = getSavedSpreadsheetId();
      let title = SPREADSHEET_TITLE;

      if (targetId) {
        try {
          const meta = await ensureAllTabsReady(targetId);
          title = meta.title;
        } catch (err) {
          if (!hasAccessToken()) {
            throw err;
          }
          targetId = null;
        }
      }

      if (!targetId) {
        const foundId = await findExistingSpreadsheetInDrive();
        if (foundId) {
          const meta = await ensureAllTabsReady(foundId);
          targetId = meta.spreadsheetId;
          title = meta.title;
        } else {
          const created = await createSpreadsheetInDrive(SPREADSHEET_TITLE);
          targetId = created.spreadsheetId;
          title = created.title;
        }
      }

      saveSpreadsheetId(targetId);
      const fetched = await fetchAllSheetTabs(targetId);
      tables = fetched;

      syncStatus = {
        spreadsheetId: targetId,
        spreadsheetTitle: title,
        isSyncing: false,
        lastSyncedAt: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
        syncError: null,
        isInitialized: true,
      };
      saveLocalCache();
      emitAllTabs();
      emitStatus();
      return targetId;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menghubungkan ke Google Spreadsheet.';
      syncStatus = { ...syncStatus, isSyncing: false, syncError: msg };
      emitStatus();
      throw err;
    } finally {
      activeInitPromise = null;
    }
  })();

  return activeInitPromise;
}

export async function syncFromSpreadsheet(): Promise<void> {
  if (!hasAccessToken()) return;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;

  const spreadsheetId = await ensureSpreadsheetConnected();
  syncStatus = { ...syncStatus, isSyncing: true, syncError: null };
  emitStatus();

  try {
    const fetched = await fetchAllSheetTabs(spreadsheetId);
    tables = fetched;
    syncStatus = {
      ...syncStatus,
      isSyncing: false,
      lastSyncedAt: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
      syncError: null,
      isInitialized: true,
    };
    saveLocalCache();
    emitAllTabs();
    emitStatus();
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Gagal menyinkronkan data Google Sheets.';
    syncStatus = { ...syncStatus, isSyncing: false, syncError: msg };
    emitStatus();
    throw err;
  }
}

export async function switchSpreadsheet(idOrUrl: string): Promise<void> {
  const extracted = extractSpreadsheetId(idOrUrl);
  if (!extracted) {
    throw new Error('URL atau ID Google Spreadsheet tidak valid.');
  }
  if (!hasAccessToken()) {
    throw new Error('Silakan masuk dengan Google terlebih dahulu.');
  }

  syncStatus = { ...syncStatus, isSyncing: true, syncError: null };
  emitStatus();

  try {
    const meta = await ensureAllTabsReady(extracted);
    saveSpreadsheetId(meta.spreadsheetId);
    const fetched = await fetchAllSheetTabs(meta.spreadsheetId);
    tables = fetched;
    syncStatus = {
      spreadsheetId: meta.spreadsheetId,
      spreadsheetTitle: meta.title,
      isSyncing: false,
      lastSyncedAt: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
      syncError: null,
      isInitialized: true,
    };
    saveLocalCache();
    emitAllTabs();
    emitStatus();
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Gagal menghubungkan ke Spreadsheet yang dipilih.';
    syncStatus = { ...syncStatus, isSyncing: false, syncError: msg };
    emitStatus();
    throw err;
  }
}

export async function createAndSwitchToNewSpreadsheet(customTitle?: string): Promise<string> {
  if (!hasAccessToken()) {
    throw new Error('Silakan masuk dengan Google terlebih dahulu.');
  }
  syncStatus = { ...syncStatus, isSyncing: true, syncError: null };
  emitStatus();
  try {
    const created = await createSpreadsheetInDrive(customTitle?.trim() || SPREADSHEET_TITLE);
    saveSpreadsheetId(created.spreadsheetId);
    tables = createEmptyTables();
    syncStatus = {
      spreadsheetId: created.spreadsheetId,
      spreadsheetTitle: created.title,
      isSyncing: false,
      lastSyncedAt: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
      syncError: null,
      isInitialized: true,
    };
    saveLocalCache();
    emitAllTabs();
    emitStatus();
    return created.spreadsheetId;
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Gagal membuat Spreadsheet baru.';
    syncStatus = { ...syncStatus, isSyncing: false, syncError: msg };
    emitStatus();
    throw err;
  }
}

export function startBackgroundSync(intervalMs = 25000): () => void {
  if (pollTimer !== null) {
    window.clearInterval(pollTimer);
  }
  pollTimer = window.setInterval(() => {
    if (document.visibilityState === 'visible' && hasAccessToken() && navigator.onLine) {
      void syncFromSpreadsheet().catch((err) => {
        console.warn('Background sync skipped:', err);
      });
    }
  }, intervalMs);
  return () => {
    if (pollTimer !== null) {
      window.clearInterval(pollTimer);
      pollTimer = null;
    }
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
  ) => SheetTabName[] | Promise<SheetTabName[]>
): Promise<void> {
  const task = writeChain.then(async () => {
    const spreadsheetId = await ensureSpreadsheetConnected();
    const draft = {} as Record<SheetTabName, RawSheetRow[]>;
    ALL_SHEET_TABS.forEach((tab) => {
      draft[tab] = tables[tab].map((row) => ({ ...row }));
    });

    const dirtyTabs = Array.from(new Set(await updater(draft)));
    if (dirtyTabs.length === 0) return;

    await writeSheetTabs(
      spreadsheetId,
      dirtyTabs.map((tabName) => ({
        tabName,
        rows: draft[tabName],
      }))
    );

    dirtyTabs.forEach((tab) => {
      tables[tab] = draft[tab];
      emitTab(tab);
    });

    syncStatus = {
      ...syncStatus,
      lastSyncedAt: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
      syncError: null,
    };
    saveLocalCache();
    emitStatus();
  });

  writeChain = task.catch(() => {});
  return task;
}

export async function mutateTab(
  tabName: SheetTabName,
  updater: (rows: RawSheetRow[]) => RawSheetRow[]
): Promise<void> {
  return mutateTabs((draft) => {
    draft[tabName] = updater(draft[tabName]);
    return [tabName];
  });
}

export function resetInMemorySheetSession(): void {
  syncStatus = {
    ...syncStatus,
    isInitialized: false,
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
  if (clean === 'true' || clean === '1' || clean === 'yes') return true;
  if (clean === 'false' || clean === '0' || clean === 'no') return false;
  return fallback;
}

export function parseNum(raw: string | undefined, fallback = 0): number {
  const n = Number(raw);
  return Number.isFinite(n) ? n : fallback;
}
