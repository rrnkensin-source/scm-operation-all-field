import { getActiveUserId } from './authService';
import {
  canManageWorkPlacements,
  EiSeedDefaults,
  normalizeWorkPlacement,
  type WorkPlacement,
} from '../models/eiModels';
import {
  generateRecordId,
  mutateTab,
  nowIsoString,
  parseNum,
  subscribeTab,
  toSheetRow,
} from './sheetsStore';

function requireUserId(expectedUserId: string): string {
  const uid = getActiveUserId();
  if (!uid) throw new Error('Silakan isi identitas dan klik Masuk terlebih dahulu.');
  if (uid !== expectedUserId) throw new Error('Sesi akun berubah; operasi dibatalkan.');
  return uid;
}

export function subscribeWorkPlacements(
  onData: (placements: WorkPlacement[]) => void,
  onError: (err: Error) => void
): () => void {
  try {
    return subscribeTab('work_placements', (rows) => {
      const items: WorkPlacement[] = rows.map((d) => ({
        id: d.id,
        workspaceId: d.workspaceId || EiSeedDefaults.SHARED_WORKSPACE_ID,
        userId: d.userId || '',
        name: d.name || '',
        description: d.description || '',
        sortOrder: parseNum(d.sortOrder, 0),
        createdAt: d.createdAt || null,
        updatedAt: d.updatedAt || null,
      }));
      onData(items);
    });
  } catch (err) {
    onError(err instanceof Error ? err : new Error('Gagal membaca penempatan kerja.'));
    return () => {};
  }
}

export async function ensureWorkPlacementsSeeded(
  userId: string,
  jobTitle?: string | null
): Promise<void> {
  if (!canManageWorkPlacements(jobTitle)) return;
  const uid = requireUserId(userId);
  const now = nowIsoString();

  await mutateTab('work_placements', (rows) => {
    if (rows.length > 0) return rows;
    return EiSeedDefaults.defaultWorkPlacements.map((wp, idx) =>
      toSheetRow({
        id: `wp_seed_${idx}`,
        workspaceId: EiSeedDefaults.SHARED_WORKSPACE_ID,
        userId: uid,
        name: wp.name,
        description: wp.description,
        sortOrder: idx,
        createdAt: now,
        updatedAt: now,
      })
    );
  });
}

export async function addWorkPlacement(
  userId: string,
  params: { name: string; description?: string }
): Promise<WorkPlacement> {
  const uid = requireUserId(userId);
  const cleanName = normalizeWorkPlacement(params.name).slice(0, 100);
  const cleanDesc = (params.description || '').trim().slice(0, 300);
  if (!cleanName) throw new Error('Nama Penempatan Kerja wajib diisi.');

  const newId = generateRecordId('wp');
  const now = nowIsoString();
  let createdSortOrder = 0;

  await mutateTab('work_placements', (rows) => {
    const dup = rows.find(
      (r) => normalizeWorkPlacement(r.name || '').toLowerCase() === cleanName.toLowerCase()
    );
    if (dup) {
      throw new Error(`Penempatan Kerja "${cleanName}" sudah ada.`);
    }
    createdSortOrder = Math.max(0, Math.min(1000, rows.length));
    return [
      ...rows,
      toSheetRow({
        id: newId,
        workspaceId: EiSeedDefaults.SHARED_WORKSPACE_ID,
        userId: uid,
        name: cleanName,
        description: cleanDesc,
        sortOrder: createdSortOrder,
        createdAt: now,
        updatedAt: now,
      }),
    ];
  });

  return {
    id: newId,
    workspaceId: EiSeedDefaults.SHARED_WORKSPACE_ID,
    userId: uid,
    name: cleanName,
    description: cleanDesc,
    sortOrder: createdSortOrder,
  };
}

export async function updateWorkPlacement(
  userId: string,
  existingPlacement: WorkPlacement,
  params: { name: string; description?: string }
): Promise<void> {
  requireUserId(userId);
  if (!existingPlacement.id) throw new Error('ID Penempatan Kerja tidak valid.');
  const cleanName = normalizeWorkPlacement(params.name).slice(0, 100);
  const cleanDesc = (params.description || '').trim().slice(0, 300);
  if (!cleanName) throw new Error('Nama Penempatan Kerja wajib diisi.');

  const now = nowIsoString();
  await mutateTab('work_placements', (rows) =>
    rows.map((r) =>
      r.id === existingPlacement.id
        ? {
            ...r,
            name: cleanName,
            description: cleanDesc,
            sortOrder: String(existingPlacement.sortOrder ?? 0),
            updatedAt: now,
          }
        : r
    )
  );
}

export async function deleteWorkPlacement(
  userId: string,
  placementId: string
): Promise<void> {
  requireUserId(userId);
  if (!placementId) throw new Error('ID Penempatan Kerja tidak valid.');
  await mutateTab('work_placements', (rows) => rows.filter((r) => r.id !== placementId));
}
