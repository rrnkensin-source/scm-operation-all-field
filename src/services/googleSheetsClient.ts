import { getAccessToken, invalidateAccessToken } from './authService';

export const SPREADSHEET_TITLE = 'SCM & EII Field Database';
export const PHOTO_FOLDER_NAME = 'SCM & EII Field Photos';
export const SPREADSHEET_ID_STORAGE_KEY = 'scm_eii_spreadsheet_id_v1';

export type SheetTabName =
  | 'profiles'
  | 'work_placements'
  | 'team_members'
  | 'work_orders'
  | 'work_status_logs'
  | 'briefings'
  | 'scm_jobs'
  | 'daily_work_reports'
  | 'inventory_fields'
  | 'inventory_catalog'
  | 'inventory_items'
  | 'inventory_transactions'
  | 'inventory_destinations'
  | 'unit_statuses';

export const SHEET_COLUMNS: Record<SheetTabName, readonly string[]> = {
  profiles: [
    'userId',
    'displayName',
    'jobTitle',
    'region',
    'workPlacement',
    'activeRole',
    'activeMemberName',
    'initialized',
    'profileCompleted',
    'createdAt',
    'updatedAt',
  ],
  work_placements: ['id', 'workspaceId', 'userId', 'name', 'description', 'sortOrder', 'createdAt', 'updatedAt'],
  team_members: [
    'id',
    'workspaceId',
    'userId',
    'name',
    'role',
    'specialty',
    'whatsappNumber',
    'workPlacement',
    'status',
    'workNote',
    'lastTime',
    'sortOrder',
    'createdAt',
    'updatedAt',
  ],
  work_orders: [
    'id',
    'workspaceId',
    'userId',
    'woCode',
    'category',
    'equipmentTag',
    'technician',
    'workPlacement',
    'description',
    'status',
    'reportDate',
    'beforePhotoUri',
    'afterPhotoUri',
    'beforePhotoUris',
    'afterPhotoUris',
    'createdAt',
    'updatedAt',
  ],
  work_status_logs: [
    'id',
    'workspaceId',
    'userId',
    'personName',
    'workStatus',
    'destinationNote',
    'timeLabel',
    'createdAt',
    'updatedAt',
  ],
  briefings: [
    'id',
    'workspaceId',
    'userId',
    'badge',
    'timeTag',
    'title',
    'summary',
    'isSafetyAlert',
    'sortOrder',
    'createdAt',
    'updatedAt',
  ],
  scm_jobs: [
    'id',
    'workspaceId',
    'userId',
    'jobCode',
    'category',
    'title',
    'referenceNumber',
    'picName',
    'destinationOrVendor',
    'workPlacement',
    'description',
    'status',
    'jobDate',
    'beforePhotoUri',
    'afterPhotoUri',
    'beforePhotoUris',
    'afterPhotoUris',
    'createdAt',
    'updatedAt',
  ],
  daily_work_reports: [
    'id',
    'workspaceId',
    'userId',
    'reportCode',
    'workDate',
    'technicianName',
    'workPlacement',
    'category',
    'equipmentName',
    'workLocation',
    'activityDescription',
    'startTime',
    'endTime',
    'workResult',
    'status',
    'issuesFound',
    'photoUris',
    'inventoryMovementType',
    'inventoryFieldName',
    'inventoryItemNumber',
    'inventoryItemName',
    'inventoryQty',
    'inventoryUnitPrice',
    'inventoryTotalPrice',
    'inventoryDestination',
    'createdAt',
    'updatedAt',
  ],
  inventory_fields: ['id', 'workspaceId', 'userId', 'name', 'description', 'sortOrder', 'createdAt', 'updatedAt'],
  inventory_catalog: [
    'id',
    'workspaceId',
    'userId',
    'itemNumber',
    'itemName',
    'unit',
    'unitPrice',
    'qrCode',
    'createdAt',
    'updatedAt',
  ],
  inventory_items: [
    'id',
    'workspaceId',
    'userId',
    'catalogItemId',
    'fieldId',
    'fieldName',
    'fieldLocation',
    'itemNumber',
    'itemName',
    'initialStock',
    'currentStock',
    'unitPrice',
    'totalPrice',
    'qrCode',
    'unit',
    'createdAt',
    'updatedAt',
  ],
  inventory_transactions: [
    'id',
    'workspaceId',
    'userId',
    'txType',
    'fieldId',
    'fieldName',
    'itemId',
    'itemNumber',
    'itemName',
    'quantity',
    'unitPrice',
    'totalPrice',
    'destination',
    'picName',
    'txDate',
    'dailyReportCode',
    'notes',
    'createdAt',
    'updatedAt',
  ],
  inventory_destinations: [
    'id',
    'workspaceId',
    'userId',
    'name',
    'description',
    'sortOrder',
    'createdAt',
    'updatedAt',
  ],
  unit_statuses: [
    'id',
    'workspaceId',
    'userId',
    'unitOrder',
    'unitNumber',
    'location',
    'region',
    'status',
    'unitUser',
    'notes',
    'createdAt',
    'updatedAt',
  ],
};

export const ALL_SHEET_TABS = Object.keys(SHEET_COLUMNS) as SheetTabName[];

export function extractSpreadsheetId(input: string): string {
  const trimmed = (input || '').trim();
  if (!trimmed) return '';
  const urlMatch = /\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/.exec(trimmed);
  if (urlMatch?.[1]) return urlMatch[1];
  if (/^[a-zA-Z0-9-_]{20,}$/.test(trimmed)) return trimmed;
  return '';
}

export function getSavedSpreadsheetId(): string | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const fromQuery = extractSpreadsheetId(params.get('sheetId') || '');
    if (fromQuery) {
      localStorage.setItem(SPREADSHEET_ID_STORAGE_KEY, fromQuery);
      return fromQuery;
    }
    const stored = localStorage.getItem(SPREADSHEET_ID_STORAGE_KEY);
    return stored ? extractSpreadsheetId(stored) || null : null;
  } catch {
    return null;
  }
}

export function saveSpreadsheetId(spreadsheetId: string): void {
  try {
    localStorage.setItem(SPREADSHEET_ID_STORAGE_KEY, spreadsheetId);
  } catch {
    // ignore storage errors
  }
}

async function requireToken(): Promise<string> {
  const token = await getAccessToken();
  if (!token) {
    throw new Error('Sesi Google Sheets berakhir. Silakan klik "Masuk dengan Google" untuk menyambung ulang.');
  }
  return token;
}

async function googleFetch(url: string, init: RequestInit = {}, attempt = 0): Promise<Response> {
  const token = await requireToken();
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);

  const res = await fetch(url, { ...init, headers });

  if (res.status === 401) {
    invalidateAccessToken();
    throw new Error('Izin akses Google Sheets kedaluwarsa. Silakan masuk ulang dengan Google.');
  }

  if ((res.status === 429 || res.status >= 500) && attempt < 3) {
    const waitMs = 600 * Math.pow(2, attempt);
    await new Promise((r) => setTimeout(r, waitMs));
    return googleFetch(url, init, attempt + 1);
  }

  return res;
}

async function parseErrorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const json = await res.json();
    const msg = json?.error?.message;
    if (typeof msg === 'string' && msg.trim()) return msg;
  } catch {
    // ignore
  }
  return `${fallback} (HTTP ${res.status})`;
}

export interface SpreadsheetMetadataInfo {
  spreadsheetId: string;
  title: string;
  sheetTitles: string[];
  sheetMetaByTitle?: Record<string, { sheetId: number; columnCount: number }>;
}

export async function getSpreadsheetMetadata(spreadsheetId: string): Promise<SpreadsheetMetadataInfo> {
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}?fields=spreadsheetId,properties.title,sheets.properties(sheetId,title,gridProperties.columnCount)`;
  const res = await googleFetch(url);
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Gagal membuka Google Spreadsheet'));
  }
  const data = await res.json();
  const sheetTitles: string[] = [];
  const sheetMetaByTitle: Record<string, { sheetId: number; columnCount: number }> = {};

  if (Array.isArray(data.sheets)) {
    data.sheets.forEach(
      (s: {
        properties?: {
          sheetId?: number;
          title?: string;
          gridProperties?: { columnCount?: number };
        };
      }) => {
        const title = s?.properties?.title || '';
        if (!title) return;
        sheetTitles.push(title);
        sheetMetaByTitle[title] = {
          sheetId: Number(s?.properties?.sheetId ?? 0),
          columnCount: Number(s?.properties?.gridProperties?.columnCount ?? 26),
        };
      }
    );
  }

  return {
    spreadsheetId: data.spreadsheetId || spreadsheetId,
    title: data.properties?.title || SPREADSHEET_TITLE,
    sheetTitles,
    sheetMetaByTitle,
  };
}

export async function findExistingSpreadsheetInDrive(): Promise<string | null> {
  const q = encodeURIComponent(
    `name = '${SPREADSHEET_TITLE}' and mimeType = 'application/vnd.google-apps.spreadsheet' and trashed = false`
  );
  const url = `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,modifiedTime)&orderBy=modifiedTime desc&pageSize=5`;
  const res = await googleFetch(url);
  if (!res.ok) return null;
  const data = await res.json();
  const first = Array.isArray(data.files) ? data.files[0] : null;
  return first?.id || null;
}

export async function createSpreadsheetInDrive(title: string = SPREADSHEET_TITLE): Promise<SpreadsheetMetadataInfo> {
  const res = await googleFetch('https://sheets.googleapis.com/v4/spreadsheets', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      properties: {
        title,
      },
      sheets: ALL_SHEET_TABS.map((tabName, idx) => ({
        properties: {
          title: tabName,
          index: idx,
          gridProperties: {
            rowCount: 1000,
            columnCount: Math.max(30, SHEET_COLUMNS[tabName].length + 4),
            frozenRowCount: 1,
          },
        },
      })),
    }),
  });

  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Gagal membuat Google Spreadsheet baru'));
  }

  const data = await res.json();
  const spreadsheetId: string = data.spreadsheetId;

  // Write column headers to row 1 of all tabs in a single batchUpdate
  await writeTabHeaders(spreadsheetId, ALL_SHEET_TABS);

  return {
    spreadsheetId,
    title: data.properties?.title || title,
    sheetTitles: [...ALL_SHEET_TABS],
  };
}

async function writeTabHeaders(spreadsheetId: string, tabs: SheetTabName[]): Promise<void> {
  if (tabs.length === 0) return;
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}/values:batchUpdate`;
  const res = await googleFetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      valueInputOption: 'RAW',
      data: tabs.map((tab) => ({
        range: `'${tab}'!A1`,
        majorDimension: 'ROWS',
        values: [[...SHEET_COLUMNS[tab]]],
      })),
    }),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Gagal menulis header kolom Spreadsheet'));
  }
}

export async function ensureAllTabsReady(spreadsheetId: string): Promise<SpreadsheetMetadataInfo> {
  const meta = await getSpreadsheetMetadata(spreadsheetId);
  const existingSet = new Set(meta.sheetTitles);
  const missingTabs = ALL_SHEET_TABS.filter((t) => !existingSet.has(t));

  const requests: Array<Record<string, unknown>> = [];

  for (const tab of missingTabs) {
    requests.push({
      addSheet: {
        properties: {
          title: tab,
          gridProperties: {
            rowCount: 1000,
            columnCount: Math.max(30, SHEET_COLUMNS[tab].length + 4),
            frozenRowCount: 1,
          },
        },
      },
    });
  }

  for (const tab of ALL_SHEET_TABS) {
    const existingInfo = meta.sheetMetaByTitle?.[tab];
    const neededCols = SHEET_COLUMNS[tab].length;
    if (existingInfo && existingInfo.columnCount < neededCols) {
      requests.push({
        updateSheetProperties: {
          properties: {
            sheetId: existingInfo.sheetId,
            gridProperties: {
              columnCount: Math.max(30, neededCols + 4),
            },
          },
          fields: 'gridProperties.columnCount',
        },
      });
    }
  }

  if (requests.length > 0) {
    const batchUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}:batchUpdate`;
    const addRes = await googleFetch(batchUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ requests }),
    });
    if (!addRes.ok) {
      throw new Error(await parseErrorMessage(addRes, 'Gagal menyiapkan struktur tab Spreadsheet'));
    }
    if (missingTabs.length > 0) {
      await writeTabHeaders(spreadsheetId, missingTabs);
    }
  }

  return {
    spreadsheetId: meta.spreadsheetId,
    title: meta.title,
    sheetTitles: [...new Set([...meta.sheetTitles, ...missingTabs])],
  };
}

export type RawSheetRow = Record<string, string>;

export async function fetchAllSheetTabs(
  spreadsheetId: string
): Promise<Record<SheetTabName, RawSheetRow[]>> {
  const rangesParam = ALL_SHEET_TABS.map((t) => `ranges=${encodeURIComponent(`'${t}'`)}`).join('&');
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}/values:batchGet?${rangesParam}&majorDimension=ROWS&valueRenderOption=UNFORMATTED_VALUE`;

  const res = await googleFetch(url);
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Gagal membaca data dari Google Sheets'));
  }

  const data = await res.json();
  const valueRanges: Array<{ range?: string; values?: unknown[][] }> = Array.isArray(data.valueRanges)
    ? data.valueRanges
    : [];

  const result = {} as Record<SheetTabName, RawSheetRow[]>;
  ALL_SHEET_TABS.forEach((tabName, idx) => {
    const vr = valueRanges[idx];
    const rows = Array.isArray(vr?.values) ? vr.values : [];
    if (rows.length === 0) {
      result[tabName] = [];
      return;
    }

    const headerRow = (rows[0] || []).map((cell) => String(cell ?? '').trim());
    const expectedCols = SHEET_COLUMNS[tabName];
    const colNames = headerRow.some(Boolean) ? headerRow : [...expectedCols];

    const parsed: RawSheetRow[] = [];
    for (let r = 1; r < rows.length; r += 1) {
      const rowValues = rows[r] || [];
      if (rowValues.every((v) => v === '' || v === null || v === undefined)) continue;
      const obj: RawSheetRow = {};
      colNames.forEach((col, cIdx) => {
        if (!col) return;
        const rawVal = rowValues[cIdx];
        obj[col] = rawVal === null || rawVal === undefined ? '' : String(rawVal);
      });
      parsed.push(obj);
    }
    result[tabName] = parsed;
  });

  return result;
}

export async function writeSheetTabs(
  spreadsheetId: string,
  updates: Array<{ tabName: SheetTabName; rows: Array<Record<string, unknown>> }>
): Promise<void> {
  if (updates.length === 0) return;

  // 1. Clear target tabs so deleted rows never leave trailing cells
  const clearUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}/values:batchClear`;
  const clearRes = await googleFetch(clearUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ranges: updates.map((u) => `'${u.tabName}'`),
    }),
  });
  if (!clearRes.ok) {
    throw new Error(await parseErrorMessage(clearRes, 'Gagal memperbarui rentang Google Sheets'));
  }

  // 2. Write header + all rows back cleanly
  const writeUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}/values:batchUpdate`;
  const data = updates.map(({ tabName, rows }) => {
    const cols = SHEET_COLUMNS[tabName];
    const matrix: (string | number | boolean)[][] = [[...cols]];
    for (const row of rows) {
      matrix.push(
        cols.map((col) => {
          const val = row[col];
          if (val === null || val === undefined) return '';
          if (Array.isArray(val)) return JSON.stringify(val);
          if (typeof val === 'boolean' || typeof val === 'number') return val;
          return String(val);
        })
      );
    }
    return {
      range: `'${tabName}'!A1`,
      majorDimension: 'ROWS',
      values: matrix,
    };
  });

  const writeRes = await googleFetch(writeUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      valueInputOption: 'RAW',
      data,
    }),
  });
  if (!writeRes.ok) {
    throw new Error(await parseErrorMessage(writeRes, 'Gagal menyimpan data ke Google Sheets'));
  }
}

let cachedPhotoFolderId: string | null = null;

async function ensureDrivePhotoFolder(): Promise<string | null> {
  if (cachedPhotoFolderId) return cachedPhotoFolderId;
  const q = encodeURIComponent(
    `name = '${PHOTO_FOLDER_NAME}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`
  );
  const searchRes = await googleFetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)&pageSize=1`
  );
  if (searchRes.ok) {
    const searchJson = await searchRes.json();
    const existing = Array.isArray(searchJson.files) ? searchJson.files[0] : null;
    if (existing?.id) {
      cachedPhotoFolderId = existing.id;
      return existing.id;
    }
  }

  const createRes = await googleFetch('https://www.googleapis.com/drive/v3/files', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: PHOTO_FOLDER_NAME,
      mimeType: 'application/vnd.google-apps.folder',
    }),
  });
  if (!createRes.ok) return null;
  const created = await createRes.json();
  cachedPhotoFolderId = created?.id || null;
  return cachedPhotoFolderId;
}

export async function uploadJpegToDrive(base64: string, fileName: string): Promise<string> {
  const folderId = await ensureDrivePhotoFolder();
  const metadata: Record<string, unknown> = {
    name: fileName,
    mimeType: 'image/jpeg',
  };
  if (folderId) {
    metadata.parents = [folderId];
  }

  const boundary = `scm_eii_${Date.now()}_${Math.random().toString(16).slice(2)}`;
  const body =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: image/jpeg\r\n` +
    `Content-Transfer-Encoding: base64\r\n\r\n` +
    `${base64}\r\n` +
    `--${boundary}--`;

  const res = await googleFetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name',
    {
      method: 'POST',
      headers: {
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body,
    }
  );

  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Gagal mengunggah foto ke Google Drive'));
  }
  const data = await res.json();
  if (!data?.id) {
    throw new Error('Google Drive tidak mengembalikan ID file foto.');
  }
  return String(data.id);
}

export async function downloadDriveFileAsDataUrl(fileId: string): Promise<string | null> {
  const res = await googleFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`
  );
  if (!res.ok) return null;
  const blob = await res.blob();
  return new Promise<string | null>((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(blob);
  });
}
