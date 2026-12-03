import { getActiveUserId } from './authService';
import {
  EiSeedDefaults,
  parseUnitStatusState,
  REGION_OPTIONS,
  sortUnitStatuses,
  UnitStatusState,
  type UnitStatusRecord,
} from '../models/eiModels';
import {
  generateRecordId,
  mutateTab,
  nowIsoString,
  parseNum,
  subscribeTab,
  toSheetRow,
} from './sheetsStore';

export interface ExcelImportUnitStatusRow {
  unitOrder: number;
  unitNumber: string;
  location: string;
  region: string;
  status: UnitStatusState;
  unitUser: string;
  notes: string;
}

export interface UnitImportBatchProgress {
  processed: number;
  total: number;
  createdCount: number;
  updatedCount: number;
}

function requireUserId(expectedUserId: string): string {
  const uid = getActiveUserId();
  if (!uid) throw new Error('Silakan isi identitas dan klik Masuk terlebih dahulu.');
  if (uid !== expectedUserId) throw new Error('Sesi akun berubah; operasi dibatalkan.');
  return uid;
}

export function subscribeUnitStatuses(
  onData: (records: UnitStatusRecord[]) => void,
  onError: (err: Error) => void
): () => void {
  try {
    return subscribeTab('unit_statuses', (rows) => {
      const items: UnitStatusRecord[] = rows.map((d, idx) => ({
        id: d.id,
        workspaceId: d.workspaceId || EiSeedDefaults.SHARED_WORKSPACE_ID,
        userId: d.userId || '',
        unitOrder: Math.max(1, Math.round(parseNum(d.unitOrder, idx + 1))),
        unitNumber: (d.unitNumber || '').trim(),
        location: (d.location || '').trim(),
        region: (d.region || REGION_OPTIONS[0]).trim(),
        status: parseUnitStatusState(d.status),
        unitUser: (d.unitUser || '').trim(),
        notes: (d.notes || '').trim(),
        createdAt: d.createdAt || null,
        updatedAt: d.updatedAt || null,
      }));
      onData(sortUnitStatuses(items));
    });
  } catch (err) {
    onError(err instanceof Error ? err : new Error('Gagal membaca data Status Unit.'));
    return () => {};
  }
}

export async function addUnitStatus(
  userId: string,
  params: {
    unitOrder: number;
    unitNumber: string;
    location: string;
    region: string;
    status: UnitStatusState;
    unitUser: string;
    notes: string;
  }
): Promise<UnitStatusRecord> {
  const uid = requireUserId(userId);
  const unitNumber = params.unitNumber.trim().slice(0, 80);
  const location = params.location.trim().slice(0, 120);
  const region = params.region.trim().slice(0, 80) || REGION_OPTIONS[0];
  const unitUser = params.unitUser.trim().slice(0, 100);
  const notes = params.notes.trim().slice(0, 500);
  const status = parseUnitStatusState(params.status);
  const unitOrder = Math.max(1, Math.round(Number(params.unitOrder) || 1));

  if (!unitNumber) throw new Error('Nomor Unit wajib diisi (contoh: MP 7111).');

  const now = nowIsoString();
  const id = generateRecordId('unit');
  const record: UnitStatusRecord = {
    id,
    workspaceId: EiSeedDefaults.SHARED_WORKSPACE_ID,
    userId: uid,
    unitOrder,
    unitNumber,
    location,
    region,
    status,
    unitUser,
    notes,
    createdAt: now,
    updatedAt: now,
  };

  await mutateTab('unit_statuses', (rows) => [...rows, toSheetRow({ ...record })]);
  return record;
}

export async function updateUnitStatus(
  userId: string,
  existing: UnitStatusRecord,
  params: {
    unitOrder: number;
    unitNumber: string;
    location: string;
    region: string;
    status: UnitStatusState;
    unitUser: string;
    notes: string;
  }
): Promise<void> {
  requireUserId(userId);
  const unitNumber = params.unitNumber.trim().slice(0, 80);
  const location = params.location.trim().slice(0, 120);
  const region = params.region.trim().slice(0, 80) || REGION_OPTIONS[0];
  const unitUser = params.unitUser.trim().slice(0, 100);
  const notes = params.notes.trim().slice(0, 500);
  const status = parseUnitStatusState(params.status);
  const unitOrder = Math.max(1, Math.round(Number(params.unitOrder) || 1));

  if (!unitNumber) throw new Error('Nomor Unit wajib diisi.');

  const now = nowIsoString();
  await mutateTab('unit_statuses', (rows) =>
    rows.map((r) =>
      r.id === existing.id
        ? {
            ...r,
            unitOrder: String(unitOrder),
            unitNumber,
            location,
            region,
            status,
            unitUser,
            notes,
            updatedAt: now,
          }
        : r
    )
  );
}

export async function deleteUnitStatus(userId: string, unitId: string): Promise<void> {
  requireUserId(userId);
  if (!unitId) throw new Error('ID Status Unit tidak valid.');
  await mutateTab('unit_statuses', (rows) => rows.filter((r) => r.id !== unitId));
}

export async function importUnitStatusesBatch(
  userId: string,
  params: {
    rows: ExcelImportUnitStatusRow[];
    onProgress?: (progress: UnitImportBatchProgress) => void;
  }
): Promise<{ createdCount: number; updatedCount: number }> {
  const uid = requireUserId(userId);
  const now = nowIsoString();
  let createdCount = 0;
  let updatedCount = 0;

  await mutateTab('unit_statuses', (existingRows) => {
    const draft = [...existingRows];
    const indexByUnitNumber = new Map<string, number>();
    draft.forEach((r, idx) => {
      const key = (r.unitNumber || '').trim().toLowerCase();
      if (key) indexByUnitNumber.set(key, idx);
    });

    const total = params.rows.length;
    params.rows.forEach((row, i) => {
      const unitNumber = row.unitNumber.trim().slice(0, 80);
      if (!unitNumber) return;
      const key = unitNumber.toLowerCase();
      const unitOrder = Math.max(1, Math.round(Number(row.unitOrder) || i + 1));
      const location = row.location.trim().slice(0, 120);
      const region = row.region.trim().slice(0, 80) || REGION_OPTIONS[0];
      const status = parseUnitStatusState(row.status);
      const unitUser = row.unitUser.trim().slice(0, 100);
      const notes = row.notes.trim().slice(0, 500);

      const existingIdx = indexByUnitNumber.get(key);
      if (existingIdx !== undefined) {
        draft[existingIdx] = {
          ...draft[existingIdx],
          unitOrder: String(unitOrder),
          unitNumber,
          location,
          region,
          status,
          unitUser,
          notes,
          updatedAt: now,
        };
        updatedCount += 1;
      } else {
        const newIdx = draft.length;
        draft.push(
          toSheetRow({
            id: generateRecordId('unit'),
            workspaceId: EiSeedDefaults.SHARED_WORKSPACE_ID,
            userId: uid,
            unitOrder,
            unitNumber,
            location,
            region,
            status,
            unitUser,
            notes,
            createdAt: now,
            updatedAt: now,
          })
        );
        indexByUnitNumber.set(key, newIdx);
        createdCount += 1;
      }

      if (params.onProgress && (i % 10 === 0 || i === total - 1)) {
        params.onProgress({
          processed: i + 1,
          total,
          createdCount,
          updatedCount,
        });
      }
    });

    return draft;
  });

  return { createdCount, updatedCount };
}
