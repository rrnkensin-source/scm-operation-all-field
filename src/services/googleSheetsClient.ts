import { FIREBASE_API_KEY } from '../firebase/config';
import { sanitizePersonNameOnly } from '../models/eiModels';
import { clearExpiredAccessToken, ensureValidAccessToken } from './authService';

export const SPREADSHEET_TITLE = 'SCM & EII Field Database';
export const SPREADSHEET_ID_STORAGE_KEY = 'scm_eii_spreadsheet_id_v1';
export const LOCKED_SPREADSHEET_ID = '1O_VZrvJrwxQZBipTYPll9ltVAkmDgSDMYuJ3z1ipzG8';
export const SHEET_PHOTO_SCHEME = 'sheet-photo://';
const PHOTO_STORE_TAB = 'photo_assets';
const PHOTO_STORE_COLS = ['id', 'createdAt', 'chunk1', 'chunk2', 'chunk3'] as const;

export type SheetTabName =
  | 'profiles'
  | 'regions'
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
  | 'unit_statuses'
  | 'personnel_notes';

export const SHEET_COLUMNS: Record<SheetTabName, readonly string[]> = {
  profiles: [
    'userId',
    'email',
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
  regions: ['id', 'workspaceId', 'userId', 'name', 'description', 'sortOrder', 'createdAt', 'updatedAt'],
  work_placements: ['id', 'workspaceId', 'userId', 'name', 'description', 'sortOrder', 'createdAt', 'updatedAt'],
  team_members: [
    'id',
    'workspaceId',
    'userId',
    'email',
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
    'region',
    'canAdd',
    'canEdit',
    'canDelete',
    'canDownloadDb',
    'canExportDb',
    'canDownloadReport',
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
  personnel_notes: [
    'id',
    'workspaceId',
    'userId',
    'senderName',
    'recipientName',
    'unfinishedWork',
    'neededItems',
    'issueDescription',
    'workPlacement',
    'status',
    'createdAt',
    'updatedAt',
  ],
};

export const ALL_SHEET_TABS = Object.keys(SHEET_COLUMNS) as SheetTabName[];

const HEADER_KEY_ALIASES: Record<string, string> = {
  type: 'txType',
  tipe: 'txType',
  jenistransaksi: 'txType',
  movementtype: 'txType',
  txtype: 'txType',
  field: 'fieldName',
  fieldname: 'fieldName',
  lokasi: 'fieldName',
  penempatan: 'fieldName',
  fieldlocation: 'fieldLocation',
  itemid: 'itemId',
  kodebarang: 'itemNumber',
  nomorbarang: 'itemNumber',
  partnumber: 'itemNumber',
  itemnumber: 'itemNumber',
  namabarang: 'itemName',
  itemname: 'itemName',
  qty: 'quantity',
  jumlah: 'quantity',
  quantity: 'quantity',
  hargasatuan: 'unitPrice',
  unitprice: 'unitPrice',
  totalharga: 'totalPrice',
  totalprice: 'totalPrice',
  tujuan: 'destination',
  sumber: 'destination',
  sumberbarang: 'destination',
  destination: 'destination',
  pic: 'picName',
  picname: 'picName',
  petugas: 'picName',
  tanggal: 'txDate',
  txdate: 'txDate',
  date: 'txDate',
  catatan: 'notes',
  keterangan: 'notes',
  notes: 'notes',
  dailyreportcode: 'dailyReportCode',
  ref: 'dailyReportCode',
  nama: 'name',
  namalengkap: 'name',
  jabatan: 'role',
  posisi: 'role',
  wilayah: 'region',
  region: 'region',
  tambah: 'canAdd',
  canadd: 'canAdd',
  edit: 'canEdit',
  canedit: 'canEdit',
  hapus: 'canDelete',
  candelete: 'canDelete',
  downloaddatabase: 'canDownloadDb',
  candownloaddb: 'canDownloadDb',
  eksportdatabase: 'canExportDb',
  exportdatabase: 'canExportDb',
  canexportdb: 'canExportDb',
  downloadlaporan: 'canDownloadReport',
  candownloadreport: 'canDownloadReport',
  email: 'email',
  emailgoogle: 'email',
  akunemail: 'email',
  googleemail: 'email',
};

function normalizeHeaderKey(
  rawHeader: string,
  expectedCols: readonly string[],
  tabName: SheetTabName
): string {
  const trimmed = (rawHeader || '').trim();
  if (!trimmed) return '';
  if (expectedCols.includes(trimmed)) return trimmed;

  const stripped = trimmed.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (
    tabName === 'regions' &&
    (stripped === 'wilayah' || stripped === 'region' || stripped === 'namawilayah')
  ) {
    return 'name';
  }

  if (
    expectedCols.includes('workPlacement') &&
    !expectedCols.includes('fieldName') &&
    (stripped === 'penempatan' ||
      stripped === 'penempatankerja' ||
      stripped === 'lokasikerja' ||
      stripped === 'workplacement' ||
      stripped === 'site')
  ) {
    return 'workPlacement';
  }

  if (tabName === 'team_members') {
    if (
      stripped === 'nowa' ||
      stripped === 'whatsapp' ||
      stripped === 'nomerwa' ||
      stripped === 'nohp' ||
      stripped === 'hp' ||
      stripped === 'wa' ||
      stripped === 'nowhatsapp'
    ) {
      return 'whatsappNumber';
    }
    if (stripped === 'keahlian' || stripped === 'spesialisasi' || stripped === 'bidang') {
      return 'specialty';
    }
    if (stripped === 'uid' || stripped === 'userid') {
      return 'userId';
    }
  }

  const matchedCol = expectedCols.find(
    (col) => col.toLowerCase().replace(/[^a-z0-9]/g, '') === stripped
  );
  if (matchedCol) return matchedCol;

  const alias = HEADER_KEY_ALIASES[stripped];
  if (alias && expectedCols.includes(alias)) return alias;

  return trimmed;
}

export function getSavedSpreadsheetId(): string {
  try {
    localStorage.setItem(SPREADSHEET_ID_STORAGE_KEY, LOCKED_SPREADSHEET_ID);
  } catch {
    // ignore storage errors
  }
  return LOCKED_SPREADSHEET_ID;
}

export function saveSpreadsheetId(_spreadsheetId: string): void {
  try {
    localStorage.setItem(SPREADSHEET_ID_STORAGE_KEY, LOCKED_SPREADSHEET_ID);
  } catch {
    // ignore storage errors
  }
}

async function fetchWithTimeout(url: string, init: RequestInit = {}, timeoutMs = 9000): Promise<Response> {
  const controller = new AbortController();
  const timerId = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    window.clearTimeout(timerId);
  }
}

async function fetchSheetsAuthorized(
  url: string,
  makeInit: (token: string) => RequestInit,
  timeoutMs = 9000
): Promise<Response | null> {
  const token = await ensureValidAccessToken(false);
  if (!token) return null;

  const res = await fetchWithTimeout(url, makeInit(token), timeoutMs);
  if (res.status === 401) {
    clearExpiredAccessToken();
  }
  return res;
}

export type RawSheetRow = Record<string, string>;

function columnIndexToLetter(zeroBasedIndex: number): string {
  let n = zeroBasedIndex + 1;
  let col = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    col = String.fromCharCode(65 + rem) + col;
    n = Math.floor((n - 1) / 26);
  }
  return col || 'A';
}

function escapeSheetTitle(sheetName: string): string {
  return `'${sheetName.replace(/'/g, "''")}'`;
}

function parseSortableTimestampMs(raw?: string): number {
  const clean = (raw || '').trim();
  if (!clean) return 0;
  const parsed = Date.parse(clean);
  return Number.isNaN(parsed) ? 0 : parsed;
}

function isRowCompletedProfile(row: RawSheetRow): boolean {
  const clean = (row.profileCompleted || '').trim().toLowerCase();
  return clean === 'true' || clean === '1' || clean === 'yes' || clean === 'ya';
}

function mergeTwoProfileRows(a: RawSheetRow, b: RawSheetRow): RawSheetRow {
  const aCompleted = isRowCompletedProfile(a);
  const bCompleted = isRowCompletedProfile(b);
  const aTs = parseSortableTimestampMs(a.updatedAt) || parseSortableTimestampMs(a.createdAt);
  const bTs = parseSortableTimestampMs(b.updatedAt) || parseSortableTimestampMs(b.createdAt);

  const aWins =
    aCompleted !== bCompleted
      ? aCompleted
      : bTs !== aTs
      ? aTs >= bTs
      : Boolean((a.email || '').trim());

  const primary = aWins ? a : b;
  const secondary = aWins ? b : a;

  const pickNonEmpty = (key: string): string => {
    const pVal = (primary[key] || '').trim();
    if (pVal) return pVal;
    return (secondary[key] || '').trim();
  };

  const createdA = parseSortableTimestampMs(a.createdAt);
  const createdB = parseSortableTimestampMs(b.createdAt);
  let earliestCreated = (primary.createdAt || secondary.createdAt || '').trim();
  if (createdA && createdB) {
    earliestCreated = createdA <= createdB ? (a.createdAt || '').trim() : (b.createdAt || '').trim();
  }

  let latestUpdated = (primary.updatedAt || secondary.updatedAt || '').trim();
  if (aTs || bTs) {
    latestUpdated = aTs >= bTs ? (a.updatedAt || primary.updatedAt || '').trim() : (b.updatedAt || secondary.updatedAt || '').trim();
  }

  return {
    ...secondary,
    ...primary,
    userId: pickNonEmpty('userId'),
    email: pickNonEmpty('email').toLowerCase(),
    displayName: pickNonEmpty('displayName'),
    jobTitle: pickNonEmpty('jobTitle'),
    region: pickNonEmpty('region'),
    workPlacement: pickNonEmpty('workPlacement'),
    activeRole: pickNonEmpty('activeRole'),
    activeMemberName: pickNonEmpty('activeMemberName') || pickNonEmpty('displayName'),
    initialized: aCompleted || bCompleted || (primary.initialized || '').trim().toLowerCase() === 'true' ? 'true' : pickNonEmpty('initialized') || 'true',
    profileCompleted: aCompleted || bCompleted ? 'true' : pickNonEmpty('profileCompleted') || 'false',
    createdAt: earliestCreated,
    updatedAt: latestUpdated,
  };
}

export function dedupeProfileSheetRows(rows: RawSheetRow[]): RawSheetRow[] {
  const result: RawSheetRow[] = [];
  for (const rawRow of rows) {
    const email = (rawRow.email || '').trim().toLowerCase();
    const uid = (rawRow.userId || '').trim();
    const cleanName = sanitizePersonNameOnly(
      rawRow.displayName || rawRow.activeMemberName || ''
    )
      .trim()
      .toLowerCase();
    if (!email && !uid) continue;

    const normalizedRow: RawSheetRow = {
      ...rawRow,
      userId: uid,
      email,
    };

    const matchIdx = result.findIndex((existing) => {
      const exEmail = (existing.email || '').trim().toLowerCase();
      const exUid = (existing.userId || '').trim();
      const exName = sanitizePersonNameOnly(
        existing.displayName || existing.activeMemberName || ''
      )
        .trim()
        .toLowerCase();
      if (email && exEmail && email === exEmail) return true;
      if (
        uid &&
        exUid &&
        uid === exUid &&
        (!email || !exEmail || email === exEmail) &&
        (!cleanName || !exName || cleanName === exName)
      ) {
        return true;
      }
      return false;
    });

    if (matchIdx === -1) {
      result.push(normalizedRow);
    } else {
      result[matchIdx] = mergeTwoProfileRows(result[matchIdx], normalizedRow);
    }
  }
  return result;
}

function mergeTwoTeamMemberRows(a: RawSheetRow, b: RawSheetRow): RawSheetRow {
  const aScore =
    (a.email?.trim() ? 4 : 0) +
    (a.userId?.trim() ? 2 : 0) +
    (a.workPlacement?.trim() ? 1 : 0);
  const bScore =
    (b.email?.trim() ? 4 : 0) +
    (b.userId?.trim() ? 2 : 0) +
    (b.workPlacement?.trim() ? 1 : 0);
  const aTs = parseSortableTimestampMs(a.updatedAt) || parseSortableTimestampMs(a.createdAt);
  const bTs = parseSortableTimestampMs(b.updatedAt) || parseSortableTimestampMs(b.createdAt);

  const aWins =
    aTs !== bTs ? aTs > bTs : aScore >= bScore;

  const primary = aWins ? a : b;
  const secondary = aWins ? b : a;

  const pickNonEmpty = (key: string): string => {
    const pVal = (primary[key] || '').trim();
    if (pVal) return pVal;
    return (secondary[key] || '').trim();
  };

  const sortA = Number(a.sortOrder);
  const sortB = Number(b.sortOrder);
  const minSort =
    Number.isFinite(sortA) && Number.isFinite(sortB)
      ? String(Math.min(sortA, sortB))
      : pickNonEmpty('sortOrder') || '0';

  const createdA = parseSortableTimestampMs(a.createdAt);
  const createdB = parseSortableTimestampMs(b.createdAt);
  let earliestCreated = (primary.createdAt || secondary.createdAt || '').trim();
  if (createdA && createdB) {
    earliestCreated = createdA <= createdB ? (a.createdAt || '').trim() : (b.createdAt || '').trim();
  }

  return {
    ...secondary,
    ...primary,
    id: pickNonEmpty('id'),
    workspaceId: pickNonEmpty('workspaceId'),
    userId: pickNonEmpty('userId'),
    email: pickNonEmpty('email').toLowerCase(),
    name: sanitizePersonNameOnly(pickNonEmpty('name')) || pickNonEmpty('name'),
    role: pickNonEmpty('role'),
    specialty: pickNonEmpty('specialty'),
    whatsappNumber: pickNonEmpty('whatsappNumber'),
    workPlacement: pickNonEmpty('workPlacement'),
    status: pickNonEmpty('status'),
    workNote: pickNonEmpty('workNote'),
    lastTime: pickNonEmpty('lastTime'),
    sortOrder: minSort,
    region: pickNonEmpty('region'),
    canAdd: pickNonEmpty('canAdd'),
    canEdit: pickNonEmpty('canEdit'),
    canDelete: pickNonEmpty('canDelete'),
    canDownloadDb: pickNonEmpty('canDownloadDb'),
    canExportDb: pickNonEmpty('canExportDb'),
    canDownloadReport: pickNonEmpty('canDownloadReport'),
    createdAt: earliestCreated,
    updatedAt: aTs >= bTs ? (a.updatedAt || primary.updatedAt || '').trim() : (b.updatedAt || secondary.updatedAt || '').trim(),
  };
}

export function dedupeTeamMemberSheetRows(rows: RawSheetRow[]): RawSheetRow[] {
  const result: RawSheetRow[] = [];
  for (const rawRow of rows) {
    const id = (rawRow.id || '').trim();
    const uid = (rawRow.userId || '').trim();
    const email = (rawRow.email || '').trim().toLowerCase();
    const cleanName = sanitizePersonNameOnly(rawRow.name || '').trim().toLowerCase();
    if (!id && !uid && !email && !cleanName) continue;

    const normalizedRow: RawSheetRow = {
      ...rawRow,
      id,
      userId: uid,
      email,
    };

    const isSyntheticId = id.startsWith('sheet_');

    const matchIdx = result.findIndex((existing) => {
      const exId = (existing.id || '').trim();
      const exUid = (existing.userId || '').trim();
      const exEmail = (existing.email || '').trim().toLowerCase();
      const exName = sanitizePersonNameOnly(existing.name || '').trim().toLowerCase();
      const emailCompatible = !email || !exEmail || email === exEmail;
      const nameCompatible = !cleanName || !exName || cleanName === exName;
      const uidCompatible = !uid || !exUid || uid === exUid;

      if (!isSyntheticId && id && exId && !exId.startsWith('sheet_') && id === exId && emailCompatible) {
        return true;
      }
      if (email && exEmail && email === exEmail) return true;
      if (
        uid &&
        exUid &&
        uid === exUid &&
        emailCompatible &&
        Boolean(cleanName && exName && cleanName === exName)
      ) {
        return true;
      }
      if (
        cleanName &&
        exName &&
        cleanName === exName &&
        emailCompatible &&
        uidCompatible
      ) {
        return true;
      }
      return false;
    });

    if (matchIdx === -1) {
      result.push(normalizedRow);
    } else {
      result[matchIdx] = mergeTwoTeamMemberRows(result[matchIdx], normalizedRow);
    }
  }
  return result;
}

function parseCsvTextToMatrix(csvText: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i += 1) {
    const ch = csvText[i];
    if (inQuotes) {
      if (ch === '"') {
        if (csvText[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\r') {
      if (csvText[i + 1] === '\n') i += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else if (ch === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }

  return rows;
}

function doesGvizMatrixBelongToTab(tabName: SheetTabName, matrix: string[][]): boolean {
  if (!Array.isArray(matrix) || matrix.length === 0) return false;
  const headers = (matrix[0] || []).map((h) =>
    String(h ?? '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
  );
  if (headers.length === 0 || headers.every((h) => !h)) return false;

  const looksLikeProfiles = headers.includes('userid') && headers.includes('displayname');

  switch (tabName) {
    case 'profiles':
      return looksLikeProfiles;
    case 'team_members':
      return !looksLikeProfiles && (headers.includes('name') || headers.includes('nama')) && (headers.includes('role') || headers.includes('jabatan'));
    case 'regions':
      return (
        !looksLikeProfiles &&
        !headers.includes('role') &&
        !headers.includes('itemnumber') &&
        !headers.includes('wocode') &&
        !headers.includes('unitnumber') &&
        (headers.includes('name') || headers.includes('wilayah') || headers.includes('region') || headers.includes('namawilayah'))
      );
    case 'work_placements':
    case 'inventory_fields':
    case 'inventory_destinations':
      return (
        !looksLikeProfiles &&
        !headers.includes('role') &&
        !headers.includes('itemnumber') &&
        !headers.includes('wocode') &&
        !headers.includes('unitnumber') &&
        (headers.includes('name') || headers.includes('nama') || headers.includes('lokasi'))
      );
    case 'work_orders':
      return headers.includes('wocode') || headers.includes('equipmenttag');
    case 'work_status_logs':
      return headers.includes('personname') && headers.includes('workstatus');
    case 'briefings':
      return headers.includes('badge') && headers.includes('title');
    case 'scm_jobs':
      return headers.includes('jobcode');
    case 'daily_work_reports':
      return headers.includes('reportcode');
    case 'inventory_catalog':
      return headers.includes('itemnumber') && !headers.includes('initialstock') && !headers.includes('txtype');
    case 'inventory_items':
      return headers.includes('itemnumber') && (headers.includes('initialstock') || headers.includes('currentstock'));
    case 'inventory_transactions':
      return headers.includes('txtype') || headers.includes('jenistransaksi') || headers.includes('quantity');
    case 'unit_statuses':
      return headers.includes('unitnumber');
    case 'personnel_notes':
      return headers.includes('sendername') && headers.includes('recipientname');
    default:
      return !looksLikeProfiles;
  }
}

function parseRowsMatrixToObjects(
  tabName: SheetTabName,
  rows: unknown[][]
): RawSheetRow[] {
  if (!Array.isArray(rows) || rows.length === 0) return [];
  const headerRow = (rows[0] || []).map((cell) => String(cell ?? '').trim());
  const expectedCols = SHEET_COLUMNS[tabName];
  const colNames = headerRow.some(Boolean)
    ? headerRow.map((h) => normalizeHeaderKey(h, expectedCols, tabName))
    : [...expectedCols];

  const parsed: RawSheetRow[] = [];
  for (let r = 1; r < rows.length; r += 1) {
    const rowValues = rows[r] || [];
    if (rowValues.every((v) => v === '' || v === null || v === undefined)) continue;
    const obj: RawSheetRow = {};
    colNames.forEach((col, cIdx) => {
      if (!col) return;
      const rawVal = rowValues[cIdx];
      const nextStr = rawVal === null || rawVal === undefined ? '' : String(rawVal);
      if (!(col in obj) || obj[col] === '') {
        obj[col] = nextStr;
      }
    });
    if (expectedCols.includes('id') && !obj.id) {
      obj.id = `sheet_${tabName}_${r}`;
    }
    parsed.push(obj);
  }
  if (tabName === 'profiles') {
    return dedupeProfileSheetRows(parsed);
  }
  if (tabName === 'team_members') {
    return dedupeTeamMemberSheetRows(parsed);
  }
  return parsed;
}

async function fetchSpreadsheetTabTitles(spreadsheetId: string): Promise<string[]> {
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}?fields=sheets.properties.title`;
  const res = await fetchSheetsAuthorized(
    url,
    (token) => ({
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` },
    }),
    8000
  );
  if (!res || !res.ok) {
    throw new Error(`Sheets metadata error (${res?.status ?? 'no-token'})`);
  }
  const data = await res.json();
  const sheets: Array<{ properties?: { title?: string } }> = Array.isArray(data?.sheets)
    ? data.sheets
    : [];
  return sheets
    .map((s) => s?.properties?.title?.trim() || '')
    .filter(Boolean);
}

async function ensureTabsExistInSpreadsheet(
  spreadsheetId: string,
  requiredTabs: string[]
): Promise<Set<string>> {
  const existingTitles = await fetchSpreadsheetTabTitles(spreadsheetId);
  const existingSet = new Set(existingTitles);
  const missing = requiredTabs.filter((t) => !existingSet.has(t));

  if (missing.length > 0) {
    const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}:batchUpdate`;
    const res = await fetchSheetsAuthorized(
      url,
      (token) => ({
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          requests: missing.map((title) => ({
            addSheet: { properties: { title } },
          })),
        }),
      }),
      9000
    );
    if (res?.ok) {
      missing.forEach((t) => existingSet.add(t));
    }
  }
  return existingSet;
}

async function fetchSingleTabViaGvizCsv(
  spreadsheetId: string,
  tabName: SheetTabName,
  sheetAlias?: string,
  noCache = false
): Promise<RawSheetRow[]> {
  const targetSheet = sheetAlias || tabName;
  const url = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(
    spreadsheetId
  )}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(targetSheet)}`;
  const res = await fetchWithTimeout(
    url,
    { method: 'GET', cache: noCache ? 'no-store' : 'default' },
    8000
  );
  if (!res.ok) return [];
  const csvText = await res.text();
  if (!csvText || csvText.trimStart().startsWith('<!DOCTYPE') || csvText.trimStart().startsWith('<html')) {
    return [];
  }
  const matrix = parseCsvTextToMatrix(csvText);
  if (!doesGvizMatrixBelongToTab(tabName, matrix)) {
    return [];
  }
  return parseRowsMatrixToObjects(tabName, matrix);
}

export async function fetchLiveTeamMembersFromSheet(
  spreadsheetId: string = LOCKED_SPREADSHEET_ID
): Promise<RawSheetRow[] | null> {
  const accessToken = await ensureValidAccessToken(false);
  if (accessToken) {
    try {
      const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
        spreadsheetId
      )}/values/${encodeURIComponent("'team_members'!A1:AD")}?majorDimension=ROWS&valueRenderOption=UNFORMATTED_VALUE`;
      const res = await fetchSheetsAuthorized(
        url,
        (token) => ({
          method: 'GET',
          headers: { Authorization: `Bearer ${token}` },
        }),
        8000
      );
      if (res?.ok) {
        const data = await res.json();
        const values = Array.isArray(data?.values) ? data.values : [];
        if (values.length > 0) {
          return parseRowsMatrixToObjects('team_members', values);
        }
      }
    } catch {
      // fall through to public gviz CSV reader
    }
  }

  try {
    const rows = await fetchSingleTabViaGvizCsv(spreadsheetId, 'team_members', undefined, true);
    return rows.length > 0 ? rows : null;
  } catch {
    return null;
  }
}

export async function fetchAllSheetTabs(
  spreadsheetId: string = LOCKED_SPREADSHEET_ID
): Promise<Record<SheetTabName, RawSheetRow[]> | null> {
  const accessToken = await ensureValidAccessToken(false);

  // 1. Direct authenticated Google Sheets API v4 (supports private & shared spreadsheets cleanly)
  if (accessToken) {
    try {
      const existingTitles = await fetchSpreadsheetTabTitles(spreadsheetId);
      const titleSet = new Set(existingTitles);

      const resolvedTabTargets = ALL_SHEET_TABS.map((tabName) => {
        if (titleSet.has(tabName)) return { tabName, sheetTitle: tabName };
        if (tabName === 'regions' && titleSet.has('wilayah')) {
          return { tabName, sheetTitle: 'wilayah' };
        }
        return { tabName, sheetTitle: null as string | null };
      });

      const activeTargets = resolvedTabTargets.filter((t) => Boolean(t.sheetTitle));
      const result = {} as Record<SheetTabName, RawSheetRow[]>;
      ALL_SHEET_TABS.forEach((tab) => {
        result[tab] = [];
      });

      if (activeTargets.length > 0) {
        const rangesParam = activeTargets
          .map((t) => `ranges=${encodeURIComponent(`${escapeSheetTitle(t.sheetTitle!)}!A1:AD`)}`)
          .join('&');
        const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
          spreadsheetId
        )}/values:batchGet?${rangesParam}&majorDimension=ROWS&valueRenderOption=UNFORMATTED_VALUE`;
        const res = await fetchSheetsAuthorized(
          url,
          (token) => ({
            method: 'GET',
            headers: { Authorization: `Bearer ${token}` },
          }),
          10000
        );
        if (res?.ok) {
          const data = await res.json();
          const valueRanges: Array<{ values?: unknown[][] }> = Array.isArray(data.valueRanges)
            ? data.valueRanges
            : [];
          activeTargets.forEach((target, idx) => {
            const rows = Array.isArray(valueRanges[idx]?.values) ? valueRanges[idx].values! : [];
            result[target.tabName] = parseRowsMatrixToObjects(target.tabName, rows);
          });
          return result;
        }
      } else {
        return result;
      }
    } catch {
      // fall through to public gviz CSV reader
    }
  }

  // 2. Public Google Sheets gviz/tq CSV endpoint (works on read before re-auth)
  try {
    const entries = await Promise.all(
      ALL_SHEET_TABS.map(async (tabName) => {
        try {
          let rows = await fetchSingleTabViaGvizCsv(spreadsheetId, tabName);
          if (tabName === 'regions' && rows.length === 0) {
            rows = await fetchSingleTabViaGvizCsv(spreadsheetId, 'regions', 'wilayah');
          }
          return [tabName, rows] as const;
        } catch {
          return [tabName, [] as RawSheetRow[]] as const;
        }
      })
    );
    const result = {} as Record<SheetTabName, RawSheetRow[]>;
    entries.forEach(([tabName, rows]) => {
      result[tabName] = rows;
    });
    const hasAnyRows = ALL_SHEET_TABS.some((t) => result[t].length > 0);
    if (hasAnyRows) {
      return result;
    }
  } catch {
    // fall through to API key attempt
  }

  // 3. Fallback: public Google Sheets API v4 with API key (if sheet is public & Sheets API enabled)
  if (FIREBASE_API_KEY) {
    try {
      const rangesParam = ALL_SHEET_TABS.map((t) => `ranges=${encodeURIComponent(`'${t}'`)}`).join('&');
      const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
        spreadsheetId
      )}/values:batchGet?key=${encodeURIComponent(FIREBASE_API_KEY)}&${rangesParam}&majorDimension=ROWS&valueRenderOption=UNFORMATTED_VALUE`;
      const res = await fetchWithTimeout(url, { method: 'GET' }, 7000);
      if (res.ok) {
        const data = await res.json();
        const valueRanges: Array<{ values?: unknown[][] }> = Array.isArray(data.valueRanges)
          ? data.valueRanges
          : [];
        const result = {} as Record<SheetTabName, RawSheetRow[]>;
        ALL_SHEET_TABS.forEach((tabName, idx) => {
          const rows = Array.isArray(valueRanges[idx]?.values) ? valueRanges[idx].values! : [];
          result[tabName] = parseRowsMatrixToObjects(tabName, rows);
        });
        return result;
      }
    } catch {
      // fall through cleanly
    }
  }

  return null;
}

async function fetchAuthenticatedTabRowsForSafeMerge(
  spreadsheetId: string,
  sheetTitle: string,
  tabName: SheetTabName
): Promise<RawSheetRow[] | null> {
  try {
    const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}/values/${encodeURIComponent(`${escapeSheetTitle(sheetTitle)}!A1:AD`)}?majorDimension=ROWS&valueRenderOption=UNFORMATTED_VALUE`;
    const res = await fetchSheetsAuthorized(
      url,
      (token) => ({
        method: 'GET',
        headers: { Authorization: `Bearer ${token}` },
      }),
      8000
    );
    if (!res || !res.ok) return null;
    const data = await res.json();
    const values = Array.isArray(data?.values) ? data.values : [];
    return parseRowsMatrixToObjects(tabName, values);
  } catch {
    return null;
  }
}

export async function writeSheetTabs(
  spreadsheetId: string,
  updates: Array<{ tabName: SheetTabName; rows: Array<Record<string, unknown>> }>
): Promise<boolean> {
  if (updates.length === 0) return true;
  const accessToken = await ensureValidAccessToken(false);
  if (!accessToken) {
    return false;
  }

  try {
    const existingSet = await ensureTabsExistInSpreadsheet(
      spreadsheetId,
      updates.map((u) => u.tabName)
    );

    const resolveSheetName = (tabName: SheetTabName) => {
      if (tabName === 'regions' && !existingSet.has('regions') && existingSet.has('wilayah')) {
        return 'wilayah';
      }
      return tabName;
    };

    // Never allow a full-tab write of profiles or team_members to accidentally wipe existing remote colleagues
    const safeUpdates = await Promise.all(
      updates.map(async ({ tabName, rows }) => {
        if (tabName !== 'profiles' && tabName !== 'team_members') {
          return { tabName, rows };
        }
        const sheetTitle = resolveSheetName(tabName);
        if (!existingSet.has(sheetTitle)) {
          return { tabName, rows };
        }
        const remoteRows = await fetchAuthenticatedTabRowsForSafeMerge(
          spreadsheetId,
          sheetTitle,
          tabName
        );
        if (!remoteRows || remoteRows.length === 0) {
          return { tabName, rows };
        }
        const merged =
          tabName === 'profiles'
            ? dedupeProfileSheetRows([...remoteRows, ...(rows as RawSheetRow[])])
            : dedupeTeamMemberSheetRows([...remoteRows, ...(rows as RawSheetRow[])]);
        return { tabName, rows: merged };
      })
    );

    const rangesToClear = safeUpdates.map(
      (u) => `${escapeSheetTitle(resolveSheetName(u.tabName))}!A1:AD`
    );
    await fetchSheetsAuthorized(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
        spreadsheetId
      )}/values:batchClear`,
      (token) => ({
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ ranges: rangesToClear }),
      }),
      9000
    );

    const dataPayload = safeUpdates.map(({ tabName, rows }) => {
      const effectiveRows =
        tabName === 'profiles'
          ? dedupeProfileSheetRows(rows as RawSheetRow[])
          : tabName === 'team_members'
          ? dedupeTeamMemberSheetRows(rows as RawSheetRow[])
          : rows;
      const cols = SHEET_COLUMNS[tabName];
      const headerLabels = cols.map((col) => {
        if (tabName === 'team_members' && col === 'region') {
          return 'wilayah';
        }
        return col;
      });
      const matrix: (string | number | boolean)[][] = [headerLabels];
      for (const row of effectiveRows) {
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
        range: `${escapeSheetTitle(resolveSheetName(tabName))}!A1`,
        majorDimension: 'ROWS',
        values: matrix,
      };
    });

    const batchUpdateRes = await fetchSheetsAuthorized(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
        spreadsheetId
      )}/values:batchUpdate`,
      (token) => ({
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          valueInputOption: 'USER_ENTERED',
          data: dataPayload,
        }),
      }),
      10000
    );

    return Boolean(batchUpdateRes?.ok);
  } catch {
    return false;
  }
}

export async function upsertSingleTeamMemberToSheet(
  memberRow: Record<string, unknown>,
  spreadsheetId: string = LOCKED_SPREADSHEET_ID
): Promise<boolean> {
  const accessToken = await ensureValidAccessToken(false);
  if (!accessToken) return false;

  try {
    await ensureTabsExistInSpreadsheet(spreadsheetId, ['team_members']);

    const readRes = await fetchSheetsAuthorized(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
        spreadsheetId
      )}/values/${encodeURIComponent("'team_members'!A1:AD")}?majorDimension=ROWS`,
      (token) => ({
        method: 'GET',
        headers: { Authorization: `Bearer ${token}` },
      }),
      9000
    );
    if (!readRes || !readRes.ok) return false;

    const readJson = await readRes.json();
    const existingRows: string[][] = Array.isArray(readJson?.values) ? readJson.values : [];

    const defaultHeaders = [...SHEET_COLUMNS.team_members].map((col) =>
      col === 'region' ? 'wilayah' : col
    );

    const headers =
      existingRows.length > 0 && existingRows[0].some((c) => String(c ?? '').trim())
        ? existingRows[0].map((h) => String(h ?? '').trim())
        : [...defaultHeaders];

    let headerChanged = existingRows.length === 0;
    const ensureHeader = (candidates: string[], preferred: string) => {
      const idx = headers.findIndex((h) => {
        const k = h.toLowerCase().replace(/[^a-z0-9]/g, '');
        return candidates.includes(k);
      });
      if (idx === -1) {
        headers.push(preferred);
        headerChanged = true;
      }
    };

    ensureHeader(['userid', 'uid'], 'userId');
    ensureHeader(['email', 'emailgoogle', 'akunemail', 'googleemail'], 'email');
    ensureHeader(['workplacement', 'penempatan', 'penempatankerja', 'lokasikerja'], 'workPlacement');
    ensureHeader(['wilayah', 'region'], 'wilayah');
    ensureHeader(['canadd', 'tambah'], 'canAdd');
    ensureHeader(['canedit', 'edit'], 'canEdit');
    ensureHeader(['candelete', 'hapus'], 'canDelete');
    ensureHeader(['candownloaddb', 'downloaddatabase'], 'canDownloadDb');
    ensureHeader(['canexportdb', 'eksportdatabase', 'exportdatabase'], 'canExportDb');
    ensureHeader(['candownloadreport', 'downloadlaporan'], 'canDownloadReport');

    if (headerChanged) {
      await fetchSheetsAuthorized(
        `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
          spreadsheetId
        )}/values/${encodeURIComponent(`'team_members'!A1:${columnIndexToLetter(headers.length - 1)}1`)}?valueInputOption=USER_ENTERED`,
        (token) => ({
          method: 'PUT',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ values: [headers] }),
        }),
        8000
      );
    }

    const idIdx = headers.findIndex((h) => h.toLowerCase().replace(/[^a-z0-9]/g, '') === 'id');
    const userIdIdx = headers.findIndex((h) => {
      const k = h.toLowerCase().replace(/[^a-z0-9]/g, '');
      return k === 'userid' || k === 'uid';
    });
    const emailIdx = headers.findIndex((h) => {
      const k = h.toLowerCase().replace(/[^a-z0-9]/g, '');
      return k === 'email' || k === 'emailgoogle' || k === 'akunemail' || k === 'googleemail';
    });
    const nameIdx = headers.findIndex((h) => {
      const k = h.toLowerCase().replace(/[^a-z0-9]/g, '');
      return k === 'name' || k === 'nama' || k === 'namalengkap';
    });
    const targetId = String(memberRow.id ?? '').trim();
    const targetUserId = String(memberRow.userId ?? '').trim();
    const targetEmail = String(memberRow.email ?? '').trim().toLowerCase();
    const targetNameRaw = String(memberRow.name ?? '').trim().toLowerCase();
    const targetNameSanitized = sanitizePersonNameOnly(String(memberRow.name ?? '')).trim().toLowerCase();

    const matchedSheetRowIndices: number[] = [];
    for (let r = 1; r < existingRows.length; r += 1) {
      const rowCells = existingRows[r] || [];
      if (rowCells.every((c) => !String(c ?? '').trim())) continue;

      const rowId = idIdx !== -1 ? String(rowCells[idIdx] ?? '').trim() : '';
      const rowEmail = emailIdx !== -1 ? String(rowCells[emailIdx] ?? '').trim().toLowerCase() : '';
      const rowUid = userIdIdx !== -1 ? String(rowCells[userIdIdx] ?? '').trim() : '';
      const rowNameRaw = nameIdx !== -1 ? String(rowCells[nameIdx] ?? '').trim() : '';
      const rowNameLower = rowNameRaw.toLowerCase();
      const rowNameSanitized = sanitizePersonNameOnly(rowNameRaw).trim().toLowerCase();

      const sameId = Boolean(
        targetId &&
          !targetId.startsWith('sheet_') &&
          rowId &&
          !rowId.startsWith('sheet_') &&
          rowId === targetId
      );
      const sameEmail = Boolean(targetEmail && rowEmail && rowEmail === targetEmail);
      const emailCompatible = !targetEmail || !rowEmail || rowEmail === targetEmail;
      const uidCompatible = !targetUserId || !rowUid || rowUid === targetUserId;
      const nameCompatible =
        !targetNameSanitized || !rowNameSanitized || rowNameSanitized === targetNameSanitized;
      const sameName = Boolean(
        emailCompatible &&
          uidCompatible &&
          ((targetNameRaw && rowNameLower === targetNameRaw) ||
            (targetNameSanitized && rowNameSanitized === targetNameSanitized))
      );
      const sameUid = Boolean(
        targetUserId &&
          rowUid &&
          rowUid === targetUserId &&
          emailCompatible &&
          Boolean(targetNameSanitized && rowNameSanitized && rowNameSanitized === targetNameSanitized)
      );

      if ((sameId && emailCompatible) || sameEmail || sameName || sameUid) {
        matchedSheetRowIndices.push(r + 1);
      }
    }

    const primaryRowNumber = matchedSheetRowIndices[0] ?? -1;

    const buildRowValuesFromSheet = (rowNumForFallback: number): string[] =>
      headers.map((h, cIdx) => {
        const k = h.toLowerCase().replace(/[^a-z0-9]/g, '');
        if (k === 'wilayah' || k === 'region') {
          const nextReg = String(memberRow.wilayah ?? memberRow.region ?? '').trim();
          if (nextReg) return nextReg;
        }
        const mappedKey = normalizeHeaderKey(h, SHEET_COLUMNS.team_members, 'team_members');
        const directVal = memberRow[mappedKey] ?? memberRow[h];
        if (directVal !== undefined && directVal !== null && String(directVal) !== '') {
          return String(directVal);
        }
        for (const matchedNum of matchedSheetRowIndices) {
          const fallbackCell = String(existingRows[matchedNum - 1]?.[cIdx] ?? '');
          if (fallbackCell !== '') return fallbackCell;
        }
        if (rowNumForFallback !== -1 && existingRows[rowNumForFallback - 1]?.[cIdx] !== undefined) {
          return String(existingRows[rowNumForFallback - 1][cIdx]);
        }
        return '';
      });

    // If duplicates already exist on the remote sheet, rewrite cleanly to collapse them
    if (matchedSheetRowIndices.length > 1) {
      const mergedValues = buildRowValuesFromSheet(primaryRowNumber);
      const duplicateRowSet = new Set(matchedSheetRowIndices.slice(1).map((n) => n - 1));
      const cleanMatrix: string[][] = [headers];
      for (let r = 1; r < existingRows.length; r += 1) {
        if (duplicateRowSet.has(r)) continue;
        if (r === primaryRowNumber - 1) {
          cleanMatrix.push(mergedValues);
        } else {
          const rowCells = existingRows[r] || [];
          if (rowCells.every((c) => !String(c ?? '').trim())) continue;
          cleanMatrix.push(headers.map((_, idx) => String(rowCells[idx] ?? '')));
        }
      }

      await fetchSheetsAuthorized(
        `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
          spreadsheetId
        )}/values:batchClear`,
        (token) => ({
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ ranges: ["'team_members'!A1:AD"] }),
        }),
        9000
      );

      const putCleanRes = await fetchSheetsAuthorized(
        `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
          spreadsheetId
        )}/values/${encodeURIComponent("'team_members'!A1")}?valueInputOption=USER_ENTERED`,
        (token) => ({
          method: 'PUT',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ values: cleanMatrix }),
        }),
        10000
      );
      return Boolean(putCleanRes?.ok);
    }

    const buildRowValues = buildRowValuesFromSheet(primaryRowNumber);

    if (primaryRowNumber !== -1) {
      const lastCol = columnIndexToLetter(buildRowValues.length - 1);
      const putRes = await fetchSheetsAuthorized(
        `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
          spreadsheetId
        )}/values/${encodeURIComponent(`'team_members'!A${primaryRowNumber}:${lastCol}${primaryRowNumber}`)}?valueInputOption=USER_ENTERED`,
        (token) => ({
          method: 'PUT',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ values: [buildRowValues] }),
        }),
        9000
      );
      return Boolean(putRes?.ok);
    }

    const appendRes = await fetchSheetsAuthorized(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
        spreadsheetId
      )}/values/${encodeURIComponent("'team_members'!A1")}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
      (token) => ({
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ values: [buildRowValues] }),
      }),
      9000
    );
    return Boolean(appendRes?.ok);
  } catch {
    return false;
  }
}

export async function deleteTeamMembersFromSheet(
  targets: Array<{ id?: string; email?: string; userId?: string; name?: string }>,
  spreadsheetId: string = LOCKED_SPREADSHEET_ID
): Promise<boolean> {
  if (targets.length === 0) return true;
  const accessToken = await ensureValidAccessToken(false);
  if (!accessToken) return false;

  const targetIds = new Set(targets.map((t) => (t.id || '').trim()).filter(Boolean));
  const targetEmails = new Set(
    targets.map((t) => (t.email || '').trim().toLowerCase()).filter(Boolean)
  );
  const targetUids = new Set(targets.map((t) => (t.userId || '').trim()).filter(Boolean));

  const deleteFromSingleTab = async (tabName: 'team_members' | 'profiles'): Promise<boolean> => {
    const readRes = await fetchSheetsAuthorized(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
        spreadsheetId
      )}/values/${encodeURIComponent(`'${tabName}'!A1:AD`)}?majorDimension=ROWS`,
      (token) => ({
        method: 'GET',
        headers: { Authorization: `Bearer ${token}` },
      }),
      9000
    );
    if (!readRes || !readRes.ok) return false;
    const readJson = await readRes.json();
    const existingRows: string[][] = Array.isArray(readJson?.values) ? readJson.values : [];
    if (existingRows.length <= 1) return true;

    const headers = existingRows[0].map((h) => String(h ?? '').trim());
    const idIdx = headers.findIndex((h) => h.toLowerCase().replace(/[^a-z0-9]/g, '') === 'id');
    const emailIdx = headers.findIndex((h) => {
      const k = h.toLowerCase().replace(/[^a-z0-9]/g, '');
      return k === 'email' || k === 'emailgoogle' || k === 'akunemail' || k === 'googleemail';
    });
    const uidIdx = headers.findIndex((h) => {
      const k = h.toLowerCase().replace(/[^a-z0-9]/g, '');
      return k === 'userid' || k === 'uid';
    });

    let removedCount = 0;
    const keptMatrix: string[][] = [headers];
    for (let r = 1; r < existingRows.length; r += 1) {
      const rowCells = existingRows[r] || [];
      if (rowCells.every((c) => !String(c ?? '').trim())) continue;

      const rowId = idIdx !== -1 ? String(rowCells[idIdx] ?? '').trim() : '';
      const rowEmail = emailIdx !== -1 ? String(rowCells[emailIdx] ?? '').trim().toLowerCase() : '';
      const rowUid = uidIdx !== -1 ? String(rowCells[uidIdx] ?? '').trim() : '';

      const matchesTeam =
        tabName === 'team_members' &&
        ((rowId && targetIds.has(rowId)) || (rowEmail && targetEmails.has(rowEmail)));
      const matchesProfile =
        tabName === 'profiles' &&
        ((rowEmail && targetEmails.has(rowEmail)) ||
          (rowUid && targetUids.has(rowUid) && !rowEmail));

      if (matchesTeam || matchesProfile) {
        removedCount += 1;
        continue;
      }
      keptMatrix.push(headers.map((_, idx) => String(rowCells[idx] ?? '')));
    }

    if (removedCount === 0) return true;

    await fetchSheetsAuthorized(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
        spreadsheetId
      )}/values:batchClear`,
      (token) => ({
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ ranges: [`'${tabName}'!A1:AD`] }),
      }),
      9000
    );

    const putRes = await fetchSheetsAuthorized(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
        spreadsheetId
      )}/values/${encodeURIComponent(`'${tabName}'!A1`)}?valueInputOption=USER_ENTERED`,
      (token) => ({
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ values: keptMatrix }),
      }),
      10000
    );
    return Boolean(putRes?.ok);
  };

  try {
    const teamOk = await deleteFromSingleTab('team_members');
    await deleteFromSingleTab('profiles').catch(() => false);
    return teamOk;
  } catch {
    return false;
  }
}

export async function upsertSingleProfileToSheet(
  profileRow: Record<string, unknown>,
  spreadsheetId: string = LOCKED_SPREADSHEET_ID
): Promise<boolean> {
  const accessToken = await ensureValidAccessToken(false);
  if (!accessToken) return false;

  try {
    await ensureTabsExistInSpreadsheet(spreadsheetId, ['profiles']);

    const readRes = await fetchSheetsAuthorized(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
        spreadsheetId
      )}/values/${encodeURIComponent("'profiles'!A1:AD")}?majorDimension=ROWS`,
      (token) => ({
        method: 'GET',
        headers: { Authorization: `Bearer ${token}` },
      }),
      9000
    );
    if (!readRes || !readRes.ok) return false;

    const readJson = await readRes.json();
    const existingRows: string[][] = Array.isArray(readJson?.values) ? readJson.values : [];

    const headers =
      existingRows.length > 0 && existingRows[0].some((c) => String(c ?? '').trim())
        ? existingRows[0].map((h) => String(h ?? '').trim())
        : [...SHEET_COLUMNS.profiles];

    let headerChanged = existingRows.length === 0;
    const ensureHeader = (candidates: string[], preferred: string) => {
      const idx = headers.findIndex((h) => {
        const k = h.toLowerCase().replace(/[^a-z0-9]/g, '');
        return candidates.includes(k);
      });
      if (idx === -1) {
        headers.push(preferred);
        headerChanged = true;
      }
    };

    for (const col of SHEET_COLUMNS.profiles) {
      ensureHeader([col.toLowerCase()], col);
    }

    if (headerChanged) {
      await fetchSheetsAuthorized(
        `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
          spreadsheetId
        )}/values/${encodeURIComponent(`'profiles'!A1:${columnIndexToLetter(headers.length - 1)}1`)}?valueInputOption=USER_ENTERED`,
        (token) => ({
          method: 'PUT',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ values: [headers] }),
        }),
        8000
      );
    }

    const userIdIdx = headers.findIndex((h) => {
      const k = h.toLowerCase().replace(/[^a-z0-9]/g, '');
      return k === 'userid' || k === 'uid';
    });
    const emailIdx = headers.findIndex((h) => {
      const k = h.toLowerCase().replace(/[^a-z0-9]/g, '');
      return k === 'email' || k === 'emailgoogle' || k === 'akunemail' || k === 'googleemail';
    });

    const targetUserId = String(profileRow.userId ?? '').trim();
    const targetEmail = String(profileRow.email ?? '').trim().toLowerCase();

    const matchedSheetRowIndices: number[] = [];
    for (let r = 1; r < existingRows.length; r += 1) {
      const rowCells = existingRows[r] || [];
      if (rowCells.every((c) => !String(c ?? '').trim())) continue;

      const rowUid = userIdIdx !== -1 ? String(rowCells[userIdIdx] ?? '').trim() : '';
      const rowEmail = emailIdx !== -1 ? String(rowCells[emailIdx] ?? '').trim().toLowerCase() : '';

      const sameEmail = Boolean(targetEmail && rowEmail && rowEmail === targetEmail);
      const emailCompatible = !targetEmail || !rowEmail || rowEmail === targetEmail;
      const sameUid = Boolean(targetUserId && rowUid && rowUid === targetUserId && emailCompatible);

      if (sameEmail || sameUid) {
        matchedSheetRowIndices.push(r + 1);
      }
    }

    const primaryRowNumber = matchedSheetRowIndices[0] ?? -1;

    const buildRowValues = headers.map((h, cIdx) => {
      const mappedKey = normalizeHeaderKey(h, SHEET_COLUMNS.profiles, 'profiles');
      const directVal = profileRow[mappedKey] ?? profileRow[h];
      if (directVal !== undefined && directVal !== null && String(directVal) !== '') {
        return String(directVal);
      }
      for (const matchedNum of matchedSheetRowIndices) {
        const fallbackCell = String(existingRows[matchedNum - 1]?.[cIdx] ?? '');
        if (fallbackCell !== '') return fallbackCell;
      }
      if (primaryRowNumber !== -1 && existingRows[primaryRowNumber - 1]?.[cIdx] !== undefined) {
        return String(existingRows[primaryRowNumber - 1][cIdx]);
      }
      return '';
    });

    if (matchedSheetRowIndices.length > 1) {
      const duplicateRowSet = new Set(matchedSheetRowIndices.slice(1).map((n) => n - 1));
      const cleanMatrix: string[][] = [headers];
      for (let r = 1; r < existingRows.length; r += 1) {
        if (duplicateRowSet.has(r)) continue;
        if (r === primaryRowNumber - 1) {
          cleanMatrix.push(buildRowValues);
        } else {
          const rowCells = existingRows[r] || [];
          if (rowCells.every((c) => !String(c ?? '').trim())) continue;
          cleanMatrix.push(headers.map((_, idx) => String(rowCells[idx] ?? '')));
        }
      }

      await fetchSheetsAuthorized(
        `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
          spreadsheetId
        )}/values:batchClear`,
        (token) => ({
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ ranges: ["'profiles'!A1:AD"] }),
        }),
        9000
      );

      const putCleanRes = await fetchSheetsAuthorized(
        `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
          spreadsheetId
        )}/values/${encodeURIComponent("'profiles'!A1")}?valueInputOption=USER_ENTERED`,
        (token) => ({
          method: 'PUT',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ values: cleanMatrix }),
        }),
        10000
      );
      return Boolean(putCleanRes?.ok);
    }

    if (primaryRowNumber !== -1) {
      const lastCol = columnIndexToLetter(buildRowValues.length - 1);
      const putRes = await fetchSheetsAuthorized(
        `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
          spreadsheetId
        )}/values/${encodeURIComponent(`'profiles'!A${primaryRowNumber}:${lastCol}${primaryRowNumber}`)}?valueInputOption=USER_ENTERED`,
        (token) => ({
          method: 'PUT',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ values: [buildRowValues] }),
        }),
        9000
      );
      return Boolean(putRes?.ok);
    }

    const appendRes = await fetchSheetsAuthorized(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
        spreadsheetId
      )}/values/${encodeURIComponent("'profiles'!A1")}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
      (token) => ({
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ values: [buildRowValues] }),
      }),
      9000
    );
    return Boolean(appendRes?.ok);
  } catch {
    return false;
  }
}

const sheetPhotoMemoryMap = new Map<string, string>();
const LOCAL_PHOTO_STORAGE_KEY = 'scm_eii_local_photos_v1';
const PENDING_PHOTO_UPLOADS_KEY = 'scm_eii_pending_photo_uploads_v1';

function readLocalPhotoMap(): Record<string, string> {
  try {
    const raw = localStorage.getItem(LOCAL_PHOTO_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function readPendingPhotoIds(): string[] {
  try {
    const raw = localStorage.getItem(PENDING_PHOTO_UPLOADS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string' && Boolean(v)) : [];
  } catch {
    return [];
  }
}

function writePendingPhotoIds(ids: string[]): void {
  try {
    const unique = Array.from(new Set(ids));
    if (unique.length === 0) {
      localStorage.removeItem(PENDING_PHOTO_UPLOADS_KEY);
    } else {
      localStorage.setItem(PENDING_PHOTO_UPLOADS_KEY, JSON.stringify(unique));
    }
  } catch {
    // ignore storage errors
  }
}

function enqueuePendingPhotoId(photoId: string): void {
  writePendingPhotoIds([...readPendingPhotoIds(), photoId]);
}

function dequeuePendingPhotoId(photoId: string): void {
  writePendingPhotoIds(readPendingPhotoIds().filter((id) => id !== photoId));
}

function saveLocalPhoto(photoId: string, dataUrl: string): void {
  sheetPhotoMemoryMap.set(photoId, dataUrl);
  try {
    const map = readLocalPhotoMap();
    map[photoId] = dataUrl;
    const keys = Object.keys(map);
    if (keys.length > 50) {
      const pendingSet = new Set(readPendingPhotoIds());
      for (const oldKey of keys.slice(0, keys.length - 50)) {
        if (!pendingSet.has(oldKey)) {
          delete map[oldKey];
        }
      }
    }
    localStorage.setItem(LOCAL_PHOTO_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

async function appendPhotoRowToSheet(
  photoId: string,
  dataUrl: string
): Promise<boolean> {
  const CHUNK_SIZE = 45_000;
  try {
    await ensureTabsExistInSpreadsheet(LOCKED_SPREADSHEET_ID, [PHOTO_STORE_TAB]);
    const headRes = await fetchSheetsAuthorized(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
        LOCKED_SPREADSHEET_ID
      )}/values/${encodeURIComponent(`'${PHOTO_STORE_TAB}'!A1:E1`)}`,
      (token) => ({
        method: 'GET',
        headers: { Authorization: `Bearer ${token}` },
      }),
      6000
    );
    const headJson = headRes?.ok ? await headRes.json() : null;
    const hasHeaders = Array.isArray(headJson?.values) && headJson.values.length > 0;
    const rowsToAppend: string[][] = [];
    if (!hasHeaders) {
      rowsToAppend.push([...PHOTO_STORE_COLS]);
    }
    rowsToAppend.push([
      photoId,
      new Date().toISOString(),
      dataUrl.slice(0, CHUNK_SIZE),
      dataUrl.slice(CHUNK_SIZE, CHUNK_SIZE * 2),
      dataUrl.slice(CHUNK_SIZE * 2, CHUNK_SIZE * 3),
    ]);

    const appendRes = await fetchSheetsAuthorized(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
        LOCKED_SPREADSHEET_ID
      )}/values/${encodeURIComponent(`'${PHOTO_STORE_TAB}'!A1`)}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
      (token) => ({
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ values: rowsToAppend }),
      }),
      10000
    );
    return Boolean(appendRes?.ok);
  } catch {
    return false;
  }
}

export async function uploadCompressedPhotoToSheet(dataUrl: string): Promise<string> {
  const photoId = `sp_${Date.now()}_${Math.random().toString(16).slice(2, 8)}`;
  saveLocalPhoto(photoId, dataUrl);

  const isOnline = typeof navigator === 'undefined' || navigator.onLine;
  const accessToken = isOnline ? await ensureValidAccessToken(false) : null;
  if (accessToken) {
    const ok = await appendPhotoRowToSheet(photoId, dataUrl);
    if (!ok) {
      enqueuePendingPhotoId(photoId);
    }
  } else {
    enqueuePendingPhotoId(photoId);
  }

  return photoId;
}

export async function flushPendingPhotoUploads(): Promise<number> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return 0;
  const pendingIds = readPendingPhotoIds();
  if (pendingIds.length === 0) return 0;
  const accessToken = await ensureValidAccessToken(false);
  if (!accessToken) return 0;

  const localMap = readLocalPhotoMap();
  let uploadedCount = 0;
  for (const photoId of pendingIds) {
    const dataUrl = sheetPhotoMemoryMap.get(photoId) || localMap[photoId];
    if (!dataUrl) {
      dequeuePendingPhotoId(photoId);
      continue;
    }
    const ok = await appendPhotoRowToSheet(photoId, dataUrl);
    if (ok) {
      dequeuePendingPhotoId(photoId);
      uploadedCount += 1;
    }
  }
  return uploadedCount;
}

export async function downloadSheetPhotoAsDataUrl(photoId: string): Promise<string | null> {
  const cached = sheetPhotoMemoryMap.get(photoId);
  if (cached) return cached;

  const localMap = readLocalPhotoMap();
  if (localMap[photoId]) {
    sheetPhotoMemoryMap.set(photoId, localMap[photoId]);
    return localMap[photoId];
  }

  const accessToken = await ensureValidAccessToken(false);
  if (accessToken) {
    try {
      const res = await fetchSheetsAuthorized(
        `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
          LOCKED_SPREADSHEET_ID
        )}/values/${encodeURIComponent(`'${PHOTO_STORE_TAB}'!A1:E`)}`,
        (token) => ({
          method: 'GET',
          headers: { Authorization: `Bearer ${token}` },
        }),
        7000
      );
      if (res?.ok) {
        const json = await res.json();
        const rows: string[][] = Array.isArray(json?.values) ? json.values : [];
        for (let r = 1; r < rows.length; r += 1) {
          const row = rows[r] || [];
          const id = String(row[0] ?? '').trim();
          if (!id) continue;
          const joined = `${String(row[2] ?? '')}${String(row[3] ?? '')}${String(row[4] ?? '')}`.trim();
          if (joined) sheetPhotoMemoryMap.set(id, joined);
        }
        if (sheetPhotoMemoryMap.has(photoId)) {
          return sheetPhotoMemoryMap.get(photoId) || null;
        }
      }
    } catch {
      // fall through to gviz CSV
    }
  }

  try {
    const url = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(
      LOCKED_SPREADSHEET_ID
    )}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(PHOTO_STORE_TAB)}`;
    const res = await fetchWithTimeout(url, { method: 'GET' }, 7000);
    if (res.ok) {
      const csvText = await res.text();
      const rows = parseCsvTextToMatrix(csvText);
      const headers = (rows[0] || []).map((c) => String(c ?? '').trim().toLowerCase());
      if (headers[0] === 'id' && headers[2] === 'chunk1') {
        for (let r = 1; r < rows.length; r += 1) {
          const row = rows[r] || [];
          const id = String(row[0] ?? '').trim();
          if (!id) continue;
          const joined = `${String(row[2] ?? '')}${String(row[3] ?? '')}${String(row[4] ?? '')}`.trim();
          if (joined) {
            sheetPhotoMemoryMap.set(id, joined);
          }
        }
        return sheetPhotoMemoryMap.get(photoId) || null;
      }
    }
  } catch {
    return null;
  }

  return null;
}

export const PRESENCE_TAB = 'presence';
export const PRESENCE_COLS = ['key', 'email', 'userId', 'name', 'status', 'lastSeenAt'] as const;

export interface SheetPresenceRow {
  key: string;
  email: string;
  userId: string;
  name: string;
  status: string;
  lastSeenAt: string;
}

let presenceTabEnsuredForSpreadsheet: string | null = null;
let cachedSelfPresenceRow: { spreadsheetId: string; key: string; rowNumber: number } | null = null;

function parsePresenceMatrixToRows(rows: unknown[][]): SheetPresenceRow[] {
  if (!Array.isArray(rows) || rows.length === 0) return [];
  const headerRow = (rows[0] || []).map((c) => String(c ?? '').trim());
  const normalizedHeaders = headerRow.map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
  if (!normalizedHeaders.includes('status') || !normalizedHeaders.includes('lastseenat')) {
    return [];
  }

  const colIdx = {
    key: normalizedHeaders.indexOf('key'),
    email: normalizedHeaders.indexOf('email'),
    userId: normalizedHeaders.findIndex((h) => h === 'userid' || h === 'uid'),
    name: normalizedHeaders.findIndex((h) => h === 'name' || h === 'nama'),
    status: normalizedHeaders.indexOf('status'),
    lastSeenAt: normalizedHeaders.indexOf('lastseenat'),
  };

  const result: SheetPresenceRow[] = [];
  for (let r = 1; r < rows.length; r += 1) {
    const rowCells = rows[r] || [];
    if (rowCells.every((c) => c === '' || c === null || c === undefined)) continue;
    const readCell = (idx: number) => (idx !== -1 ? String(rowCells[idx] ?? '').trim() : '');
    const key = readCell(colIdx.key);
    const email = readCell(colIdx.email).toLowerCase();
    const userId = readCell(colIdx.userId);
    const name = readCell(colIdx.name);
    const status = readCell(colIdx.status).toUpperCase();
    const lastSeenAt = readCell(colIdx.lastSeenAt);
    if (!key && !email && !userId && !name) continue;
    result.push({
      key,
      email,
      userId,
      name,
      status,
      lastSeenAt,
    });
  }
  return result;
}

export async function fetchPresenceFromSheet(
  spreadsheetId: string = LOCKED_SPREADSHEET_ID
): Promise<SheetPresenceRow[] | null> {
  const accessToken = await ensureValidAccessToken(false);

  if (accessToken) {
    try {
      const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
        spreadsheetId
      )}/values/${encodeURIComponent(`'${PRESENCE_TAB}'!A1:F`)}?majorDimension=ROWS&valueRenderOption=UNFORMATTED_VALUE`;
      const res = await fetchSheetsAuthorized(
        url,
        (token) => ({
          method: 'GET',
          cache: 'no-store',
          headers: { Authorization: `Bearer ${token}` },
        }),
        7000
      );
      if (res?.ok) {
        const data = await res.json();
        const values = Array.isArray(data?.values) ? data.values : [];
        return parsePresenceMatrixToRows(values);
      }
      if (res && (res.status === 400 || res.status === 404)) {
        return [];
      }
    } catch {
      // fall through cleanly
    }
  }

  if (FIREBASE_API_KEY) {
    try {
      const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
        spreadsheetId
      )}/values/${encodeURIComponent(`'${PRESENCE_TAB}'!A1:F`)}?key=${encodeURIComponent(
        FIREBASE_API_KEY
      )}&majorDimension=ROWS&valueRenderOption=UNFORMATTED_VALUE`;
      const res = await fetchWithTimeout(url, { method: 'GET', cache: 'no-store' }, 6500);
      if (res.ok) {
        const data = await res.json();
        const values = Array.isArray(data?.values) ? data.values : [];
        return parsePresenceMatrixToRows(values);
      }
    } catch {
      // fall through to public gviz CSV
    }
  }

  try {
    const url = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(
      spreadsheetId
    )}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(PRESENCE_TAB)}`;
    const res = await fetchWithTimeout(url, { method: 'GET', cache: 'no-store' }, 6500);
    if (!res.ok) return null;
    const csvText = await res.text();
    if (!csvText || csvText.trimStart().startsWith('<!DOCTYPE') || csvText.trimStart().startsWith('<html')) {
      return null;
    }
    const matrix = parseCsvTextToMatrix(csvText);
    return parsePresenceMatrixToRows(matrix);
  } catch {
    return null;
  }
}

export async function upsertPresenceToSheet(
  entry: {
    key: string;
    email: string;
    userId: string;
    name: string;
    status: 'ONLINE' | 'OFFLINE';
    lastSeenAt: string;
  },
  spreadsheetId: string = LOCKED_SPREADSHEET_ID
): Promise<boolean> {
  const accessToken = await ensureValidAccessToken(false);
  if (!accessToken) return false;

  const cleanKey = entry.key.trim();
  const cleanEmail = entry.email.trim().toLowerCase();
  const cleanUserId = entry.userId.trim();
  const cleanName = sanitizePersonNameOnly(entry.name || '') || entry.name.trim();
  if (!cleanKey && !cleanEmail && !cleanUserId && !cleanName) return false;

  try {
    if (presenceTabEnsuredForSpreadsheet !== spreadsheetId) {
      await ensureTabsExistInSpreadsheet(spreadsheetId, [PRESENCE_TAB]);
      presenceTabEnsuredForSpreadsheet = spreadsheetId;
    }

    let readRes = await fetchSheetsAuthorized(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
        spreadsheetId
      )}/values/${encodeURIComponent(`'${PRESENCE_TAB}'!A1:F`)}?majorDimension=ROWS&valueRenderOption=UNFORMATTED_VALUE`,
      (token) => ({
        method: 'GET',
        cache: 'no-store',
        headers: { Authorization: `Bearer ${token}` },
      }),
      7000
    );

    if (readRes && (readRes.status === 400 || readRes.status === 404)) {
      presenceTabEnsuredForSpreadsheet = null;
      await ensureTabsExistInSpreadsheet(spreadsheetId, [PRESENCE_TAB]);
      presenceTabEnsuredForSpreadsheet = spreadsheetId;
      readRes = await fetchSheetsAuthorized(
        `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
          spreadsheetId
        )}/values/${encodeURIComponent(`'${PRESENCE_TAB}'!A1:F`)}?majorDimension=ROWS&valueRenderOption=UNFORMATTED_VALUE`,
        (token) => ({
          method: 'GET',
          cache: 'no-store',
          headers: { Authorization: `Bearer ${token}` },
        }),
        7000
      );
    }

    if (!readRes || !readRes.ok) return false;
    const readJson = await readRes.json();
    const existingRows: unknown[][] = Array.isArray(readJson?.values) ? readJson.values : [];

    const existingHeaders =
      existingRows.length > 0 && existingRows[0].some((c) => String(c ?? '').trim())
        ? existingRows[0].map((h) => String(h ?? '').trim())
        : [...PRESENCE_COLS];

    const normalizedHeaders = existingHeaders.map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
    const hasExpectedHeaders =
      normalizedHeaders.includes('key') &&
      normalizedHeaders.includes('status') &&
      normalizedHeaders.includes('lastseenat');

    const headers = hasExpectedHeaders ? existingHeaders : [...PRESENCE_COLS];

    if (existingRows.length === 0 || !hasExpectedHeaders) {
      await fetchSheetsAuthorized(
        `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
          spreadsheetId
        )}/values/${encodeURIComponent(`'${PRESENCE_TAB}'!A1:F1`)}?valueInputOption=RAW`,
        (token) => ({
          method: 'PUT',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ values: [headers] }),
        }),
        6000
      );
    }

    const colKeyIdx = headers.findIndex((h) => h.toLowerCase().replace(/[^a-z0-9]/g, '') === 'key');
    const colEmailIdx = headers.findIndex((h) => h.toLowerCase().replace(/[^a-z0-9]/g, '') === 'email');
    const colUidIdx = headers.findIndex((h) => {
      const k = h.toLowerCase().replace(/[^a-z0-9]/g, '');
      return k === 'userid' || k === 'uid';
    });
    const colNameIdx = headers.findIndex((h) => {
      const k = h.toLowerCase().replace(/[^a-z0-9]/g, '');
      return k === 'name' || k === 'nama';
    });

    const targetNameLower = cleanName.toLowerCase();
    let matchedRowNumber = -1;
    for (let r = 1; r < existingRows.length; r += 1) {
      const rowCells = existingRows[r] || [];
      if (rowCells.every((c) => !String(c ?? '').trim())) continue;

      const rKey = colKeyIdx !== -1 ? String(rowCells[colKeyIdx] ?? '').trim() : '';
      const rEmail = colEmailIdx !== -1 ? String(rowCells[colEmailIdx] ?? '').trim().toLowerCase() : '';
      const rUid = colUidIdx !== -1 ? String(rowCells[colUidIdx] ?? '').trim() : '';
      const rName =
        colNameIdx !== -1
          ? sanitizePersonNameOnly(String(rowCells[colNameIdx] ?? '')).trim().toLowerCase()
          : '';

      const emailCompat = !cleanEmail || !rEmail || cleanEmail === rEmail;
      if (
        (cleanKey && rKey && rKey === cleanKey) ||
        (cleanEmail && rEmail && rEmail === cleanEmail) ||
        (cleanUserId && rUid && rUid === cleanUserId && emailCompat) ||
        (targetNameLower && rName && rName === targetNameLower && emailCompat && (!cleanUserId || !rUid || cleanUserId === rUid))
      ) {
        matchedRowNumber = r + 1;
        break;
      }
    }

    const rowPayload: Record<string, string> = {
      key: cleanKey,
      email: cleanEmail,
      userId: cleanUserId,
      name: cleanName,
      status: entry.status,
      lastSeenAt: entry.lastSeenAt,
    };

    const orderedRowValues = headers.map((h) => {
      const k = h.toLowerCase().replace(/[^a-z0-9]/g, '');
      if (k === 'key') return rowPayload.key;
      if (k === 'email') return rowPayload.email;
      if (k === 'userid' || k === 'uid') return rowPayload.userId;
      if (k === 'name' || k === 'nama') return rowPayload.name;
      if (k === 'status') return rowPayload.status;
      if (k === 'lastseenat') return rowPayload.lastSeenAt;
      return '';
    });

    if (matchedRowNumber !== -1) {
      cachedSelfPresenceRow = {
        spreadsheetId,
        key: cleanKey,
        rowNumber: matchedRowNumber,
      };
      const lastCol = columnIndexToLetter(orderedRowValues.length - 1);
      const putRes = await fetchSheetsAuthorized(
        `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
          spreadsheetId
        )}/values/${encodeURIComponent(`'${PRESENCE_TAB}'!A${matchedRowNumber}:${lastCol}${matchedRowNumber}`)}?valueInputOption=RAW`,
        (token) => ({
          method: 'PUT',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ values: [orderedRowValues] }),
        }),
        7000
      );
      return Boolean(putRes?.ok);
    }

    const appendRes = await fetchSheetsAuthorized(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
        spreadsheetId
      )}/values/${encodeURIComponent(`'${PRESENCE_TAB}'!A1`)}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
      (token) => ({
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ values: [orderedRowValues] }),
      }),
      7000
    );
    if (appendRes?.ok) {
      const appendJson = await appendRes.json().catch(() => null);
      const updatedRange = String(appendJson?.updates?.updatedRange || '');
      const rowMatch = updatedRange.match(/!A(\d+)/i);
      if (rowMatch) {
        const parsedRowNum = Number(rowMatch[1]);
        if (Number.isFinite(parsedRowNum) && parsedRowNum >= 2) {
          cachedSelfPresenceRow = {
            spreadsheetId,
            key: cleanKey,
            rowNumber: parsedRowNum,
          };
        }
      }
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export async function sendPresenceOfflineBeaconToSheet(
  entry: {
    key: string;
    email: string;
    userId: string;
    name: string;
    lastSeenAt: string;
  },
  spreadsheetId: string = LOCKED_SPREADSHEET_ID
): Promise<void> {
  if (
    !cachedSelfPresenceRow ||
    cachedSelfPresenceRow.spreadsheetId !== spreadsheetId ||
    cachedSelfPresenceRow.key !== entry.key.trim()
  ) {
    return;
  }
  const accessToken = await ensureValidAccessToken(false);
  if (!accessToken) return;

  const rowNumber = cachedSelfPresenceRow.rowNumber;
  const cleanName = sanitizePersonNameOnly(entry.name || '') || entry.name.trim();
  const values = [[
    entry.key.trim(),
    entry.email.trim().toLowerCase(),
    entry.userId.trim(),
    cleanName,
    'OFFLINE',
    entry.lastSeenAt,
  ]];

  fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}/values/${encodeURIComponent(`'${PRESENCE_TAB}'!A${rowNumber}:F${rowNumber}`)}?valueInputOption=RAW`,
    {
      method: 'PUT',
      keepalive: true,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ values }),
    }
  ).catch(() => {});
}

