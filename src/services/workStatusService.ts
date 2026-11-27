import { auth } from '../firebase/config';
import {
  EiSeedDefaults,
  EiSortHelpers,
  formatTimeLabel,
  WORK_POSITION_META,
  WorkPositionStatus,
  type WorkStatusLog,
} from '../models/eiModels';
import {
  generateRecordId,
  mutateTab,
  mutateTabs,
  nowIsoString,
  subscribeTab,
  toSheetRow,
} from './sheetsStore';

function requireUserId(expectedUserId: string): string {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Pengguna harus masuk dengan Google terlebih dahulu.');
  if (uid !== expectedUserId) throw new Error('Sesi akun berubah; operasi dibatalkan.');
  return uid;
}

export function subscribeWorkStatusLogs(
  onData: (logs: WorkStatusLog[]) => void,
  onError: (err: Error) => void
): () => void {
  try {
    return subscribeTab('work_status_logs', (rows) => {
      const items: WorkStatusLog[] = rows.map((d) => ({
        id: d.id,
        workspaceId: d.workspaceId || EiSeedDefaults.SHARED_WORKSPACE_ID,
        userId: d.userId || '',
        personName: d.personName || '',
        workStatus: d.workStatus || WorkPositionStatus.KANTOR,
        destinationNote: d.destinationNote || '',
        timeLabel: d.timeLabel || '',
        createdAt: d.createdAt || null,
        updatedAt: d.updatedAt || null,
      }));
      items.sort((a, b) => EiSortHelpers.timestampMillis(b.createdAt) - EiSortHelpers.timestampMillis(a.createdAt));
      onData(items);
    });
  } catch (err) {
    onError(err instanceof Error ? err : new Error('Gagal membaca log posisi kerja.'));
    return () => {};
  }
}

export async function submitWorkStatus(
  userId: string,
  personName: string,
  workStatus: WorkPositionStatus,
  destinationNote: string,
  matchingMemberId: string | null
): Promise<void> {
  const uid = requireUserId(userId);
  const cleanPerson = personName.trim().slice(0, 80);
  const cleanNote = destinationNote.trim().slice(0, 200);
  if (!cleanPerson) throw new Error('Nama personel wajib dipilih.');
  if (WORK_POSITION_META[workStatus].requiresDestinationNote && !cleanNote) {
    throw new Error(`Keterangan tujuan / kemana wajib diisi untuk ${workStatus}.`);
  }

  const timeLabel = formatTimeLabel(new Date());
  const now = nowIsoString();

  await mutateTabs((draft) => {
    draft.work_status_logs.push(
      toSheetRow({
        id: generateRecordId('ws'),
        workspaceId: EiSeedDefaults.SHARED_WORKSPACE_ID,
        userId: uid,
        personName: cleanPerson,
        workStatus,
        destinationNote: cleanNote,
        timeLabel,
        createdAt: now,
        updatedAt: now,
      })
    );

    const dirty: Array<'work_status_logs' | 'team_members'> = ['work_status_logs'];

    if (matchingMemberId) {
      draft.team_members = draft.team_members.map((m) =>
        m.id === matchingMemberId
          ? {
              ...m,
              status: workStatus,
              workNote: cleanNote,
              lastTime: timeLabel,
              updatedAt: now,
            }
          : m
      );
      dirty.push('team_members');
    }

    return dirty;
  });
}

export async function deleteWorkStatusLog(userId: string, logId: string): Promise<void> {
  requireUserId(userId);
  if (!logId) throw new Error('ID log posisi tidak valid.');
  await mutateTab('work_status_logs', (rows) => rows.filter((r) => r.id !== logId));
}

export async function deletePersonPositionsAndMember(
  userId: string,
  matchingMemberId: string | null,
  matchingLogIds: string[]
): Promise<void> {
  requireUserId(userId);
  const logIdSet = new Set(matchingLogIds.filter(Boolean));
  if (!matchingMemberId && logIdSet.size === 0) return;

  await mutateTabs((draft) => {
    const dirty: Array<'team_members' | 'work_status_logs'> = [];
    if (matchingMemberId) {
      draft.team_members = draft.team_members.filter((m) => m.id !== matchingMemberId);
      dirty.push('team_members');
    }
    if (logIdSet.size > 0) {
      draft.work_status_logs = draft.work_status_logs.filter((l) => !logIdSet.has(l.id));
      dirty.push('work_status_logs');
    }
    return dirty;
  });
}
