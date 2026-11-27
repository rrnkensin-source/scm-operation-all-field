import { auth } from '../firebase/config';
import {
  EiSeedDefaults,
  formatWorkPlacementList,
  normalizeWhatsappDisplay,
  normalizeWorkPlacement,
  parseWorkPlacementList,
  WorkPositionStatus,
  type TeamMember,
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
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Pengguna harus masuk dengan Google terlebih dahulu.');
  if (uid !== expectedUserId) throw new Error('Sesi akun berubah; operasi dibatalkan.');
  return uid;
}

export function subscribeTeamMembers(
  onData: (members: TeamMember[]) => void,
  onError: (err: Error) => void
): () => void {
  try {
    return subscribeTab('team_members', (rows) => {
      const items: TeamMember[] = rows.map((d) => ({
        id: d.id,
        workspaceId: d.workspaceId || EiSeedDefaults.SHARED_WORKSPACE_ID,
        userId: d.userId || '',
        name: d.name || '',
        role: d.role || 'Teknisi Electrical & Instrumentation',
        specialty: d.specialty || '',
        whatsappNumber: d.whatsappNumber || '',
        workPlacement: d.workPlacement || '',
        status: d.status || WorkPositionStatus.KANTOR,
        workNote: d.workNote || '',
        lastTime: d.lastTime || '-',
        sortOrder: parseNum(d.sortOrder, 0),
        createdAt: d.createdAt || null,
        updatedAt: d.updatedAt || null,
      }));
      items.sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
      onData(items);
    });
  } catch (err) {
    onError(err instanceof Error ? err : new Error('Gagal membaca anggota tim.'));
    return () => {};
  }
}

export async function addTeamMember(
  userId: string,
  name: string,
  role: string,
  specialty: string,
  whatsappNumber: string,
  nextSortOrder: number,
  workPlacement: string = ''
): Promise<void> {
  const uid = requireUserId(userId);
  const cleanName = name.trim().slice(0, 80);
  const cleanRole = role.trim().slice(0, 80) || EiSeedDefaults.jobTitleOptions[0];
  const cleanSpecialty = specialty.trim().slice(0, 100) || 'SCM & EII Team';
  const cleanWhatsapp = normalizeWhatsappDisplay(whatsappNumber);
  const cleanPlacement = formatWorkPlacementList(parseWorkPlacementList(workPlacement)).slice(0, 350);
  if (!cleanName) throw new Error('Nama anggota team wajib diisi.');

  const now = nowIsoString();
  await mutateTab('team_members', (rows) => [
    ...rows,
    toSheetRow({
      id: generateRecordId('member'),
      workspaceId: EiSeedDefaults.SHARED_WORKSPACE_ID,
      userId: uid,
      name: cleanName,
      role: cleanRole,
      specialty: cleanSpecialty,
      whatsappNumber: cleanWhatsapp,
      workPlacement: cleanPlacement,
      status: WorkPositionStatus.KANTOR,
      workNote: '',
      lastTime: '08:00',
      sortOrder: Math.max(0, Math.min(500, Math.round(nextSortOrder))),
      createdAt: now,
      updatedAt: now,
    }),
  ]);
}

export async function updateTeamMember(
  userId: string,
  memberId: string,
  name: string,
  role: string,
  specialty: string,
  whatsappNumber: string,
  workPlacement: string = ''
): Promise<void> {
  requireUserId(userId);
  if (!memberId) throw new Error('ID anggota team tidak valid.');
  const cleanName = name.trim().slice(0, 80);
  const cleanRole = role.trim().slice(0, 80) || EiSeedDefaults.jobTitleOptions[0];
  const cleanSpecialty = specialty.trim().slice(0, 100) || 'SCM & EII Team';
  const cleanWhatsapp = normalizeWhatsappDisplay(whatsappNumber);
  const cleanPlacement = formatWorkPlacementList(parseWorkPlacementList(workPlacement)).slice(0, 350);
  if (!cleanName) throw new Error('Nama anggota team wajib diisi.');

  const now = nowIsoString();
  await mutateTab('team_members', (rows) =>
    rows.map((r) =>
      r.id === memberId
        ? {
            ...r,
            name: cleanName,
            role: cleanRole,
            specialty: cleanSpecialty,
            whatsappNumber: cleanWhatsapp,
            workPlacement: cleanPlacement,
            updatedAt: now,
          }
        : r
    )
  );
}

export async function syncTeamMembersPlacementRename(
  userId: string,
  oldPlacementName: string,
  newPlacementName: string
): Promise<void> {
  requireUserId(userId);
  const cleanOld = normalizeWorkPlacement(oldPlacementName).toLowerCase();
  const cleanNew = normalizeWorkPlacement(newPlacementName).slice(0, 100);
  if (!cleanOld || !cleanNew || cleanOld === cleanNew.toLowerCase()) return;

  const now = nowIsoString();
  await mutateTab('team_members', (rows) =>
    rows.map((r) => {
      const list = parseWorkPlacementList(r.workPlacement || '');
      const hasMatch = list.some((item) => item.toLowerCase() === cleanOld);
      if (!hasMatch) return r;
      const updatedList = list.map((item) => (item.toLowerCase() === cleanOld ? cleanNew : item));
      return {
        ...r,
        workPlacement: formatWorkPlacementList(updatedList).slice(0, 350),
        updatedAt: now,
      };
    })
  );
}

export async function deleteTeamMember(userId: string, memberId: string): Promise<void> {
  requireUserId(userId);
  if (!memberId) throw new Error('ID anggota team tidak valid.');
  await mutateTab('team_members', (rows) => rows.filter((r) => r.id !== memberId));
}
