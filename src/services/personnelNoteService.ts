import { getActiveUserId } from './authService';
import { EiSeedDefaults, type PersonnelNote } from '../models/eiModels';
import {
  generateRecordId,
  mutateTab,
  nowIsoString,
  subscribeTab,
  toSheetRow,
} from './sheetsStore';

function requireUserId(expectedUserId: string): string {
  const uid = getActiveUserId();
  if (!uid) throw new Error('Silakan masuk dengan akun Google terlebih dahulu.');
  if (uid !== expectedUserId) throw new Error('Sesi akun berubah; operasi dibatalkan.');
  return uid;
}

export function subscribePersonnelNotes(
  onData: (notes: PersonnelNote[]) => void,
  onError: (err: Error) => void
): () => void {
  try {
    return subscribeTab('personnel_notes', (rows) => {
      const notes: PersonnelNote[] = rows.map((d) => ({
        id: d.id,
        workspaceId: d.workspaceId || EiSeedDefaults.SHARED_WORKSPACE_ID,
        userId: d.userId || '',
        senderName: (d.senderName || '').trim(),
        recipientName: (d.recipientName || 'Semua Personil').trim(),
        unfinishedWork: (d.unfinishedWork || '').trim(),
        neededItems: (d.neededItems || '').trim(),
        issueDescription: (d.issueDescription || '').trim(),
        workPlacement: (d.workPlacement || '').trim(),
        status: (d.status || '').trim().toUpperCase() === 'DONE' ? 'DONE' : 'OPEN',
        createdAt: d.createdAt || null,
        updatedAt: d.updatedAt || null,
      }));
      notes.sort((a, b) => {
        if (a.status !== b.status) return a.status === 'OPEN' ? -1 : 1;
        const tsB = Date.parse(String(b.updatedAt || b.createdAt || '')) || 0;
        const tsA = Date.parse(String(a.updatedAt || a.createdAt || '')) || 0;
        return tsB - tsA;
      });
      onData(notes);
    });
  } catch (err) {
    onError(err instanceof Error ? err : new Error('Gagal membaca catatan antar personil.'));
    return () => {};
  }
}

export async function addPersonnelNote(
  userId: string,
  params: {
    senderName: string;
    recipientName: string;
    unfinishedWork: string;
    neededItems: string;
    issueDescription: string;
    workPlacement?: string;
  }
): Promise<PersonnelNote> {
  const uid = requireUserId(userId);
  const senderName = params.senderName.trim().slice(0, 80);
  const recipientName = params.recipientName.trim().slice(0, 80) || 'Semua Personil';
  const unfinishedWork = params.unfinishedWork.trim().slice(0, 500);
  const neededItems = params.neededItems.trim().slice(0, 500);
  const issueDescription = params.issueDescription.trim().slice(0, 500);
  const workPlacement = (params.workPlacement || '').trim().slice(0, 120);

  if (!senderName) throw new Error('Nama pengirim wajib terisi.');
  if (!unfinishedWork && !neededItems && !issueDescription) {
    throw new Error('Isi minimal satu catatan (belum dikerjakan, kebutuhan, atau permasalahan).');
  }

  const now = nowIsoString();
  const id = generateRecordId('pnote');
  const row = toSheetRow({
    id,
    workspaceId: EiSeedDefaults.SHARED_WORKSPACE_ID,
    userId: uid,
    senderName,
    recipientName,
    unfinishedWork,
    neededItems,
    issueDescription,
    workPlacement,
    status: 'OPEN',
    createdAt: now,
    updatedAt: now,
  });

  await mutateTab('personnel_notes', (rows) => [row, ...rows]);

  return {
    id,
    workspaceId: EiSeedDefaults.SHARED_WORKSPACE_ID,
    userId: uid,
    senderName,
    recipientName,
    unfinishedWork,
    neededItems,
    issueDescription,
    workPlacement,
    status: 'OPEN',
    createdAt: now,
    updatedAt: now,
  };
}

export async function togglePersonnelNoteStatus(
  userId: string,
  note: PersonnelNote
): Promise<'OPEN' | 'DONE'> {
  requireUserId(userId);
  const nextStatus: 'OPEN' | 'DONE' = note.status === 'DONE' ? 'OPEN' : 'DONE';
  const now = nowIsoString();
  await mutateTab('personnel_notes', (rows) =>
    rows.map((r) => (r.id === note.id ? { ...r, status: nextStatus, updatedAt: now } : r))
  );
  return nextStatus;
}

export async function deletePersonnelNote(userId: string, noteId: string): Promise<void> {
  requireUserId(userId);
  if (!noteId) return;
  await mutateTab('personnel_notes', (rows) => rows.filter((r) => r.id !== noteId));
}
