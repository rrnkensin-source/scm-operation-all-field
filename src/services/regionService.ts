import { getActiveUserId } from './authService';
import {
  canManageWorkPlacements,
  EiSeedDefaults,
  normalizeWorkPlacement,
  type RegionItem,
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

export function subscribeRegions(
  onData: (regions: RegionItem[]) => void,
  onError: (err: Error) => void
): () => void {
  try {
    return subscribeTab('regions', (rows) => {
      const items: RegionItem[] = rows
        .map((d, idx) => ({
          id: d.id,
          workspaceId: d.workspaceId || EiSeedDefaults.SHARED_WORKSPACE_ID,
          userId: d.userId || '',
          name: normalizeWorkPlacement(d.name || ''),
          description: d.description || '',
          sortOrder: parseNum(d.sortOrder, idx),
          createdAt: d.createdAt || null,
          updatedAt: d.updatedAt || null,
        }))
        .filter((item) => Boolean(item.name));
      items.sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
      onData(items);
    });
  } catch (err) {
    onError(err instanceof Error ? err : new Error('Gagal membaca daftar wilayah.'));
    return () => {};
  }
}

export async function ensureRegionsSeeded(
  userId: string,
  jobTitle?: string | null
): Promise<void> {
  if (!canManageWorkPlacements(jobTitle)) return;
  const uid = requireUserId(userId);
  const now = nowIsoString();

  await mutateTab('regions', (rows) => {
    if (rows.length > 0) return rows;
    return EiSeedDefaults.defaultRegions.map((reg, idx) =>
      toSheetRow({
        id: `reg_seed_${idx}`,
        workspaceId: EiSeedDefaults.SHARED_WORKSPACE_ID,
        userId: uid,
        name: reg.name,
        description: reg.description,
        sortOrder: idx,
        createdAt: now,
        updatedAt: now,
      })
    );
  });
}

export async function addRegion(
  userId: string,
  params: { name: string; description?: string }
): Promise<RegionItem> {
  const uid = requireUserId(userId);
  const cleanName = normalizeWorkPlacement(params.name).slice(0, 80);
  const cleanDesc = (params.description || '').trim().slice(0, 300);
  if (!cleanName) throw new Error('Nama Wilayah wajib diisi.');

  const newId = generateRecordId('reg');
  const now = nowIsoString();
  let createdSortOrder = 0;

  await mutateTab('regions', (rows) => {
    const dup = rows.find(
      (r) => normalizeWorkPlacement(r.name || '').toLowerCase() === cleanName.toLowerCase()
    );
    if (dup) {
      throw new Error(`Wilayah "${cleanName}" sudah ada.`);
    }
    createdSortOrder = Math.max(0, Math.min(1000, rows.length));
    return [
      ...rows,
      toSheetRow({
        id: newId,
        workspaceId: EiSeedDefaults.SHARED_WORKSPACE_ID,
        userId: uid,
        name: cleanName,
        description: cleanDesc || `Wilayah Operasional ${cleanName}`,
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
    description: cleanDesc || `Wilayah Operasional ${cleanName}`,
    sortOrder: createdSortOrder,
  };
}

export async function deleteRegion(userId: string, regionId: string): Promise<void> {
  requireUserId(userId);
  if (!regionId) throw new Error('ID Wilayah tidak valid.');
  await mutateTab('regions', (rows) => rows.filter((r) => r.id !== regionId));
}
