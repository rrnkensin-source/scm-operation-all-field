import { getActiveUserId } from './authService';
import { EiSeedDefaults, type BriefingNotice } from '../models/eiModels';
import {
  generateRecordId,
  mutateTab,
  nowIsoString,
  parseBool,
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

export function subscribeBriefings(
  onData: (items: BriefingNotice[]) => void,
  onError: (err: Error) => void
): () => void {
  try {
    return subscribeTab('briefings', (rows) => {
      const items: BriefingNotice[] = rows.map((d) => ({
        id: d.id,
        workspaceId: d.workspaceId || EiSeedDefaults.SHARED_WORKSPACE_ID,
        userId: d.userId || '',
        badge: d.badge || 'SHIFT BRIEFING',
        timeTag: d.timeTag || 'Hari Ini',
        title: d.title || '',
        summary: d.summary || '',
        isSafetyAlert: parseBool(d.isSafetyAlert, false),
        sortOrder: parseNum(d.sortOrder, 0),
        createdAt: d.createdAt || null,
        updatedAt: d.updatedAt || null,
      }));
      items.sort((a, b) => a.sortOrder - b.sortOrder);
      onData(items);
    });
  } catch (err) {
    onError(err instanceof Error ? err : new Error('Gagal membaca info briefing.'));
    return () => {};
  }
}

export async function addBriefing(
  userId: string,
  params: {
    badge: string;
    timeTag: string;
    title: string;
    summary: string;
    isSafetyAlert: boolean;
    nextSortOrder: number;
  }
): Promise<void> {
  const uid = requireUserId(userId);
  const cleanBadge = params.badge.trim().slice(0, 40);
  const cleanTimeTag = params.timeTag.trim().slice(0, 40);
  const cleanTitle = params.title.trim().slice(0, 100);
  const cleanSummary = params.summary.trim().slice(0, 500);
  if (!cleanBadge) throw new Error('Badge label wajib diisi.');
  if (!cleanTimeTag) throw new Error('Waktu / Shift wajib diisi.');
  if (!cleanTitle) throw new Error('Judul briefing wajib diisi.');
  if (!cleanSummary) throw new Error('Isi briefing wajib diisi.');

  const now = nowIsoString();
  await mutateTab('briefings', (rows) => [
    ...rows,
    toSheetRow({
      id: generateRecordId('brief'),
      workspaceId: EiSeedDefaults.SHARED_WORKSPACE_ID,
      userId: uid,
      badge: cleanBadge,
      timeTag: cleanTimeTag,
      title: cleanTitle,
      summary: cleanSummary,
      isSafetyAlert: params.isSafetyAlert,
      sortOrder: Math.max(0, Math.min(500, Math.round(params.nextSortOrder))),
      createdAt: now,
      updatedAt: now,
    }),
  ]);
}

export async function updateBriefing(
  userId: string,
  briefingId: string,
  params: {
    badge: string;
    timeTag: string;
    title: string;
    summary: string;
    isSafetyAlert: boolean;
  }
): Promise<void> {
  requireUserId(userId);
  if (!briefingId) throw new Error('ID briefing tidak valid.');
  const cleanBadge = params.badge.trim().slice(0, 40);
  const cleanTimeTag = params.timeTag.trim().slice(0, 40);
  const cleanTitle = params.title.trim().slice(0, 100);
  const cleanSummary = params.summary.trim().slice(0, 500);
  if (!cleanBadge) throw new Error('Badge label wajib diisi.');
  if (!cleanTimeTag) throw new Error('Waktu / Shift wajib diisi.');
  if (!cleanTitle) throw new Error('Judul briefing wajib diisi.');
  if (!cleanSummary) throw new Error('Isi briefing wajib diisi.');

  const now = nowIsoString();
  await mutateTab('briefings', (rows) =>
    rows.map((r) =>
      r.id === briefingId
        ? {
            ...r,
            badge: cleanBadge,
            timeTag: cleanTimeTag,
            title: cleanTitle,
            summary: cleanSummary,
            isSafetyAlert: String(params.isSafetyAlert),
            updatedAt: now,
          }
        : r
    )
  );
}

export async function deleteBriefing(userId: string, briefingId: string): Promise<void> {
  requireUserId(userId);
  if (!briefingId) throw new Error('ID briefing tidak valid.');
  await mutateTab('briefings', (rows) => rows.filter((r) => r.id !== briefingId));
}
