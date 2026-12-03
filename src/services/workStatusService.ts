import { getActiveUserId } from './authService';
import {
  EiSeedDefaults,
  EiSortHelpers,
  formatTimeLabel,
  WORK_POSITION_META,
  WorkPositionStatus,
  type WorkStatusLog,
} from '../models/eiModels';
import {
  deleteTeamMembersFromSheet,
  upsertSingleTeamMemberToSheet,
  type RawSheetRow,
} from './googleSheetsClient';
import {
  enqueuePendingMemberDelete,
  enqueuePendingTeamMemberUpsert,
  generateRecordId,
  getTabRows,
  mutateTab,
  nowIsoString,
  runOnSheetWriteChain,
  subscribeTab,
  toSheetRow,
} from './sheetsStore';

function requireUserId(expectedUserId: string): string {
  const uid = getActiveUserId();
  if (!uid) throw new Error('Silakan isi identitas dan klik Masuk terlebih dahulu.');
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

  await mutateTab('work_status_logs', (rows) => [
    ...rows,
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
    }),
  ]);

  if (matchingMemberId) {
    let updatedMemberRow: RawSheetRow | null = null;
    await mutateTab(
      'team_members',
      (rows) =>
        rows.map((m) => {
          if (m.id !== matchingMemberId) return m;
          updatedMemberRow = {
            ...m,
            status: workStatus,
            workNote: cleanNote,
            lastTime: timeLabel,
            updatedAt: now,
          };
          return updatedMemberRow;
        }),
      { skipRemoteWrite: true }
    );

    if (updatedMemberRow) {
      const ok = await runOnSheetWriteChain(() =>
        upsertSingleTeamMemberToSheet(updatedMemberRow!)
      ).catch(() => false);
      if (!ok) {
        enqueuePendingTeamMemberUpsert(updatedMemberRow);
      }
    }
  }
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

  if (logIdSet.size > 0) {
    await mutateTab('work_status_logs', (rows) => rows.filter((l) => !logIdSet.has(l.id)));
  }

  if (matchingMemberId) {
    const existing = getTabRows('team_members').find((r) => r.id === matchingMemberId);
    const deleteTarget = {
      id: matchingMemberId,
      email: (existing?.email || '').trim().toLowerCase(),
      userId: (existing?.userId || '').trim(),
      name: existing?.name || '',
    };

    await mutateTab(
      'team_members',
      (rows) => rows.filter((m) => m.id !== matchingMemberId),
      { skipRemoteWrite: true }
    );
    if (deleteTarget.email || deleteTarget.userId) {
      await mutateTab(
        'profiles',
        (rows) =>
          rows.filter((p) => {
            const pEmail = (p.email || '').trim().toLowerCase();
            const pUid = (p.userId || '').trim();
            return !(
              (deleteTarget.email && pEmail === deleteTarget.email) ||
              (deleteTarget.userId && pUid === deleteTarget.userId && !pEmail)
            );
          }),
        { skipRemoteWrite: true }
      );
    }

    const ok = await runOnSheetWriteChain(() =>
      deleteTeamMembersFromSheet([deleteTarget])
    ).catch(() => false);
    if (!ok) {
      enqueuePendingMemberDelete(deleteTarget);
    }
  }
}
