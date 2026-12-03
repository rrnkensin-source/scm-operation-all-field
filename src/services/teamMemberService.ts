import { getActiveUserId } from './authService';
import {
  defaultPermissionsForRole,
  EiSeedDefaults,
  formatTeamTimestampDisplay,
  formatTimeLabel,
  formatWorkPlacementList,
  normalizeWhatsappDisplay,
  normalizeWorkPlacement,
  parseWorkPlacementList,
  roleForJobTitle,
  sanitizePersonNameOnly,
  WorkPositionStatus,
  type TeamMember,
  type UserAuthorizationFlags,
} from '../models/eiModels';
import {
  dedupeProfileSheetRows,
  dedupeTeamMemberSheetRows,
  deleteTeamMembersFromSheet,
  upsertSingleProfileToSheet,
  upsertSingleTeamMemberToSheet,
  type RawSheetRow,
  type SheetTabName,
} from './googleSheetsClient';
import {
  enqueuePendingMemberDelete,
  enqueuePendingProfileUpsert,
  enqueuePendingTeamMemberUpsert,
  generateRecordId,
  getTabRows,
  mutateTab,
  mutateTabs,
  nowIsoString,
  parseBool,
  parseNum,
  runOnSheetWriteChain,
  subscribeTab,
  toSheetRow,
} from './sheetsStore';

function requireUserId(expectedUserId: string): string {
  const uid = getActiveUserId();
  if (!uid) throw new Error('Silakan masuk dengan akun Google terlebih dahulu.');
  if (uid !== expectedUserId) throw new Error('Sesi akun berubah; operasi dibatalkan.');
  return uid;
}

function parseOptionalBool(raw: string | undefined): boolean | undefined {
  const clean = (raw ?? '').trim().toLowerCase();
  if (!clean) return undefined;
  return parseBool(clean, false);
}

function syncMatchingProfileRowsInDraft(
  draft: Record<SheetTabName, RawSheetRow[]>,
  member: {
    userId?: string;
    email?: string;
    name: string;
    role: string;
    region: string;
    workPlacement: string;
  },
  now: string
): boolean {
  const mUid = (member.userId || '').trim();
  const mEmail = (member.email || '').trim().toLowerCase();
  const mNameClean = sanitizePersonNameOnly(member.name).trim().toLowerCase();
  const mPlacement = formatWorkPlacementList(parseWorkPlacementList(member.workPlacement));
  const mRole = member.role.trim();
  const mRegion = member.region.trim();
  const mDisplayName = sanitizePersonNameOnly(member.name).trim() || member.name.trim();

  let changed = false;
  const dedupedProfiles = dedupeProfileSheetRows(draft.profiles);
  if (dedupedProfiles.length !== draft.profiles.length) {
    changed = true;
  }

  draft.profiles = dedupeProfileSheetRows(
    dedupedProfiles.map((p) => {
      const pUid = (p.userId || '').trim();
      const pEmail = (p.email || '').trim().toLowerCase();
      const pNameClean = sanitizePersonNameOnly(p.displayName || p.activeMemberName || '')
        .trim()
        .toLowerCase();

      const sameEmail = Boolean(mEmail && pEmail && mEmail === pEmail);
      const emailCompatible = !mEmail || !pEmail || mEmail === pEmail;
      const sameUid = Boolean(mUid && pUid && mUid === pUid && emailCompatible);
      const sameNameFallback = Boolean(
        !mEmail &&
          !pEmail &&
          !mUid &&
          mNameClean &&
          pNameClean &&
          mNameClean === pNameClean
      );

      if (!sameEmail && !sameUid && !sameNameFallback) {
        return p;
      }

      const nextUid = mUid || pUid;
      const nextEmail = mEmail || pEmail;
      const nextDisplayName = mDisplayName || (p.displayName || '').trim();
      const nextJob = mRole || (p.jobTitle || '').trim();
      const nextRegion = mRegion || (p.region || '').trim();
      const nextPlacement = mPlacement || (p.workPlacement || '').trim();
      const nextActiveRole = nextJob ? roleForJobTitle(nextJob) : (p.activeRole || '').trim();

      const rowChanged =
        nextUid !== pUid ||
        nextEmail !== pEmail ||
        nextDisplayName !== (p.displayName || '').trim() ||
        nextDisplayName !== (p.activeMemberName || '').trim() ||
        nextJob !== (p.jobTitle || '').trim() ||
        nextRegion !== (p.region || '').trim() ||
        nextPlacement !== (p.workPlacement || '').trim();

      if (!rowChanged) return p;

      changed = true;
      return {
        ...p,
        userId: nextUid,
        email: nextEmail,
        displayName: nextDisplayName,
        activeMemberName: nextDisplayName,
        jobTitle: nextJob,
        region: nextRegion,
        workPlacement: nextPlacement,
        activeRole: nextActiveRole,
        updatedAt: now,
      };
    })
  );

  return changed;
}

export function subscribeTeamMembers(
  onData: (members: TeamMember[]) => void,
  onError: (err: Error) => void
): () => void {
  try {
    return subscribeTab('team_members', (rawRows) => {
      const rows = dedupeTeamMemberSheetRows(rawRows);
      const items: TeamMember[] = rows.map((d) => {
        const role = d.role || 'Teknisi Electrical & Instrumentation';
        const defaults = defaultPermissionsForRole(role);
        return {
          id: d.id,
          workspaceId: d.workspaceId || EiSeedDefaults.SHARED_WORKSPACE_ID,
          userId: d.userId || '',
          email: (d.email || '').trim().toLowerCase(),
          name: d.name || '',
          role,
          region: (d.region || '').trim(),
          specialty: d.specialty || '',
          whatsappNumber: d.whatsappNumber || '',
          workPlacement: d.workPlacement || '',
          canAdd: parseOptionalBool(d.canAdd) ?? defaults.canAdd,
          canEdit: parseOptionalBool(d.canEdit) ?? defaults.canEdit,
          canDelete: parseOptionalBool(d.canDelete) ?? defaults.canDelete,
          canDownloadDb: parseOptionalBool(d.canDownloadDb) ?? defaults.canDownloadDb,
          canExportDb: parseOptionalBool(d.canExportDb) ?? defaults.canExportDb,
          canDownloadReport:
            parseOptionalBool(d.canDownloadReport) ?? defaults.canDownloadReport,
          status: d.status || WorkPositionStatus.KANTOR,
          workNote: d.workNote || '',
          lastTime: formatTeamTimestampDisplay(d.lastTime, d.updatedAt || d.createdAt),
          sortOrder: parseNum(d.sortOrder, 0),
          createdAt: d.createdAt || null,
          updatedAt: d.updatedAt || null,
        };
      });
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
  workPlacement: string = '',
  region: string = EiSeedDefaults.DEFAULT_REGION,
  permissions?: Partial<UserAuthorizationFlags>,
  email: string = ''
): Promise<void> {
  requireUserId(userId);
  const cleanName = name.trim().slice(0, 80);
  const cleanRole = role.trim().slice(0, 80) || EiSeedDefaults.jobTitleOptions[0];
  const cleanRegion = (region || '').trim().slice(0, 80) || EiSeedDefaults.DEFAULT_REGION;
  const cleanSpecialty = specialty.trim().slice(0, 100) || `Operation ${cleanRegion}`;
  const cleanWhatsapp = normalizeWhatsappDisplay(whatsappNumber);
  const cleanPlacement = formatWorkPlacementList(parseWorkPlacementList(workPlacement)).slice(0, 4000);
  const cleanEmail = (email || '').trim().toLowerCase().slice(0, 120);
  if (!cleanName) throw new Error('Nama anggota team wajib diisi.');

  const resolvedPerms = {
    ...defaultPermissionsForRole(cleanRole),
    ...permissions,
  };

  const now = nowIsoString();
  let targetMemberRow: RawSheetRow | null = null;
  let targetProfileRow: RawSheetRow | null = null;
  let profileUpdated = false;

  await mutateTabs(
    (draft) => {
      const dedupedMembers = dedupeTeamMemberSheetRows(draft.team_members);
      const existingIdx = cleanEmail
        ? dedupedMembers.findIndex((r) => (r.email || '').trim().toLowerCase() === cleanEmail)
        : -1;

      if (existingIdx >= 0) {
        const existing = dedupedMembers[existingIdx];
        const updated = {
          ...existing,
          email: cleanEmail,
          name: cleanName,
          role: cleanRole,
          region: cleanRegion,
          specialty: cleanSpecialty,
          whatsappNumber: cleanWhatsapp || existing.whatsappNumber || '',
          workPlacement: cleanPlacement,
          canAdd: String(resolvedPerms.canAdd),
          canEdit: String(resolvedPerms.canEdit),
          canDelete: String(resolvedPerms.canDelete),
          canDownloadDb: String(resolvedPerms.canDownloadDb),
          canExportDb: String(resolvedPerms.canExportDb),
          canDownloadReport: String(resolvedPerms.canDownloadReport),
          lastTime: formatTimeLabel(new Date()),
          updatedAt: now,
        };
        targetMemberRow = updated;
        draft.team_members = dedupeTeamMemberSheetRows(
          dedupedMembers.map((r, i) => (i === existingIdx ? updated : r))
        );
      } else {
        const created = toSheetRow({
          id: generateRecordId('member'),
          workspaceId: EiSeedDefaults.SHARED_WORKSPACE_ID,
          userId: '',
          email: cleanEmail,
          name: cleanName,
          role: cleanRole,
          specialty: cleanSpecialty,
          whatsappNumber: cleanWhatsapp,
          workPlacement: cleanPlacement,
          status: WorkPositionStatus.KANTOR,
          workNote: '',
          lastTime: formatTimeLabel(new Date()),
          sortOrder: Math.max(0, Math.min(500, Math.round(nextSortOrder))),
          createdAt: now,
          updatedAt: now,
          region: cleanRegion,
          canAdd: resolvedPerms.canAdd,
          canEdit: resolvedPerms.canEdit,
          canDelete: resolvedPerms.canDelete,
          canDownloadDb: resolvedPerms.canDownloadDb,
          canExportDb: resolvedPerms.canExportDb,
          canDownloadReport: resolvedPerms.canDownloadReport,
        });
        targetMemberRow = created;
        draft.team_members = dedupeTeamMemberSheetRows([...dedupedMembers, created]);
      }

      profileUpdated = syncMatchingProfileRowsInDraft(
        draft,
        {
          userId: targetMemberRow?.userId || '',
          email: cleanEmail,
          name: cleanName,
          role: cleanRole,
          region: cleanRegion,
          workPlacement: cleanPlacement,
        },
        now
      );

      if (profileUpdated && cleanEmail) {
        targetProfileRow =
          draft.profiles.find((p) => (p.email || '').trim().toLowerCase() === cleanEmail) || null;
      }

      return profileUpdated ? ['team_members', 'profiles'] : ['team_members'];
    },
    { skipRemoteWrite: true }
  );

  const remoteOk = targetMemberRow
    ? await runOnSheetWriteChain(async () => {
        const memberOk = await upsertSingleTeamMemberToSheet(targetMemberRow!);
        if (!memberOk) return false;
        if (targetProfileRow) {
          const pOk = await upsertSingleProfileToSheet(targetProfileRow);
          if (!pOk) enqueuePendingProfileUpsert(targetProfileRow);
        }
        return true;
      }).catch(() => false)
    : false;

  if (!remoteOk) {
    if (targetMemberRow) enqueuePendingTeamMemberUpsert(targetMemberRow);
    if (profileUpdated && targetProfileRow) enqueuePendingProfileUpsert(targetProfileRow);
  }
}

export async function upsertRegisteredTeamMember(
  userId: string,
  params: {
    name: string;
    email?: string;
    role: string;
    region: string;
    workPlacement: string;
    preserveExisting?: boolean;
  }
): Promise<{ syncedRemote: boolean }> {
  const uid = requireUserId(userId);
  const cleanName = sanitizePersonNameOnly(params.name).trim().slice(0, 80) || params.name.trim().slice(0, 80);
  const cleanEmail = (params.email || '').trim().toLowerCase().slice(0, 120);
  const cleanRole = params.role.trim().slice(0, 80) || EiSeedDefaults.DEFAULT_JOB_TITLE;
  const cleanRegion = params.region.trim().slice(0, 80) || EiSeedDefaults.DEFAULT_REGION;
  const cleanPlacement = formatWorkPlacementList(parseWorkPlacementList(params.workPlacement)).slice(0, 4000);
  if (!cleanName) throw new Error('Nama lengkap wajib diisi.');

  const defaultPerms = defaultPermissionsForRole(cleanRole);
  const now = nowIsoString();
  const targetLower = cleanName.toLowerCase();
  let targetRowForSheet: RawSheetRow | null = null;
  let targetProfileForSheet: RawSheetRow | null = null;
  let shouldSyncRow = false;
  let shouldSyncProfile = false;

  await mutateTabs(
    (draft) => {
      const rows = dedupeTeamMemberSheetRows(draft.team_members);
      const existingIdxByEmail = cleanEmail
        ? rows.findIndex((r) => (r.email || '').trim().toLowerCase() === cleanEmail)
        : -1;
      const existingIdxByName = rows.findIndex((r) => {
        if (sanitizePersonNameOnly(r.name || '').trim().toLowerCase() !== targetLower) return false;
        const rowEmail = (r.email || '').trim().toLowerCase();
        const rowUid = (r.userId || '').trim();
        return (!rowEmail || !cleanEmail || rowEmail === cleanEmail) && (!rowUid || rowUid === uid);
      });
      const uidMatches = uid ? rows.filter((r) => (r.userId || '').trim() === uid) : [];
      const existingIdxByUid =
        uidMatches.length === 1
          ? rows.findIndex((r) => {
              if ((r.userId || '').trim() !== uid) return false;
              const rowEmail = (r.email || '').trim().toLowerCase();
              if (cleanEmail && rowEmail && rowEmail !== cleanEmail) return false;
              const rowName = sanitizePersonNameOnly(r.name || '').trim().toLowerCase();
              return !rowName || rowName === targetLower || !rowEmail;
            })
          : -1;

      const existingIdx =
        existingIdxByEmail >= 0
          ? existingIdxByEmail
          : existingIdxByName >= 0
          ? existingIdxByName
          : existingIdxByUid;

      let resolvedMemberRow: RawSheetRow;

      if (existingIdx >= 0) {
        const existing = rows[existingIdx];
        const nextUserId = uid || (existing.userId || '').trim();
        const nextEmail = cleanEmail || (existing.email || '').trim().toLowerCase();

        if (params.preserveExisting) {
          const nextRole = (existing.role || '').trim() || cleanRole;
          const nextRegion = (existing.region || '').trim() || cleanRegion;
          const nextSpecialty = (existing.specialty || '').trim() || `Operation ${nextRegion}`;
          const nextPlacement =
            formatWorkPlacementList(parseWorkPlacementList(existing.workPlacement)) || cleanPlacement;
          const nextPerms = defaultPermissionsForRole(nextRole);
          const nextCanAdd = (existing.canAdd || '').trim() || String(nextPerms.canAdd);
          const nextCanEdit = (existing.canEdit || '').trim() || String(nextPerms.canEdit);
          const nextCanDelete = (existing.canDelete || '').trim() || String(nextPerms.canDelete);
          const nextCanDownloadDb =
            (existing.canDownloadDb || '').trim() || String(nextPerms.canDownloadDb);
          const nextCanExportDb =
            (existing.canExportDb || '').trim() || String(nextPerms.canExportDb);
          const nextCanDownloadReport =
            (existing.canDownloadReport || '').trim() || String(nextPerms.canDownloadReport);

          const changed =
            nextUserId !== (existing.userId || '').trim() ||
            nextEmail !== (existing.email || '').trim().toLowerCase() ||
            nextRole !== (existing.role || '').trim() ||
            nextRegion !== (existing.region || '').trim() ||
            nextSpecialty !== (existing.specialty || '').trim() ||
            nextPlacement !== (existing.workPlacement || '').trim() ||
            nextCanAdd !== (existing.canAdd || '').trim() ||
            nextCanEdit !== (existing.canEdit || '').trim() ||
            nextCanDelete !== (existing.canDelete || '').trim() ||
            nextCanDownloadDb !== (existing.canDownloadDb || '').trim() ||
            nextCanExportDb !== (existing.canExportDb || '').trim() ||
            nextCanDownloadReport !== (existing.canDownloadReport || '').trim();

          resolvedMemberRow = changed
            ? {
                ...existing,
                userId: nextUserId,
                email: nextEmail,
                role: nextRole,
                region: nextRegion,
                specialty: nextSpecialty,
                workPlacement: nextPlacement,
                canAdd: nextCanAdd,
                canEdit: nextCanEdit,
                canDelete: nextCanDelete,
                canDownloadDb: nextCanDownloadDb,
                canExportDb: nextCanExportDb,
                canDownloadReport: nextCanDownloadReport,
                updatedAt: now,
              }
            : existing;

          if (changed || rows.length !== draft.team_members.length) {
            targetRowForSheet = resolvedMemberRow;
            shouldSyncRow = changed;
            draft.team_members = dedupeTeamMemberSheetRows(
              rows.map((r, idx) => (idx === existingIdx ? resolvedMemberRow : r))
            );
          }
        } else {
          resolvedMemberRow = {
            ...existing,
            userId: nextUserId,
            email: nextEmail,
            name: cleanName,
            role: cleanRole,
            region: cleanRegion,
            specialty: existing.specialty || `Operation ${cleanRegion}`,
            workPlacement: cleanPlacement || existing.workPlacement || '',
            lastTime:
              existing.lastTime && existing.lastTime !== '-'
                ? formatTeamTimestampDisplay(existing.lastTime, existing.updatedAt || existing.createdAt || now)
                : formatTimeLabel(new Date()),
            canAdd: existing.canAdd || String(defaultPerms.canAdd),
            canEdit: existing.canEdit || String(defaultPerms.canEdit),
            canDelete: existing.canDelete || String(defaultPerms.canDelete),
            canDownloadDb: existing.canDownloadDb || String(defaultPerms.canDownloadDb),
            canExportDb: existing.canExportDb || String(defaultPerms.canExportDb),
            canDownloadReport:
              existing.canDownloadReport || String(defaultPerms.canDownloadReport),
            updatedAt: now,
          };
          targetRowForSheet = resolvedMemberRow;
          shouldSyncRow = true;
          draft.team_members = dedupeTeamMemberSheetRows(
            rows.map((r, idx) => (idx === existingIdx ? resolvedMemberRow : r))
          );
        }
      } else {
        shouldSyncRow = true;
        const maxSort = rows.reduce((max, r) => Math.max(max, parseNum(r.sortOrder, 0) + 1), 0);
        resolvedMemberRow = toSheetRow({
          id: generateRecordId('member'),
          workspaceId: EiSeedDefaults.SHARED_WORKSPACE_ID,
          userId: uid,
          email: cleanEmail,
          name: cleanName,
          role: cleanRole,
          specialty: `Operation ${cleanRegion}`,
          whatsappNumber: '',
          workPlacement: cleanPlacement,
          status: WorkPositionStatus.KANTOR,
          workNote: '',
          lastTime: formatTimeLabel(new Date()),
          sortOrder: Math.max(rows.length, maxSort),
          createdAt: now,
          updatedAt: now,
          region: cleanRegion,
          canAdd: defaultPerms.canAdd,
          canEdit: defaultPerms.canEdit,
          canDelete: defaultPerms.canDelete,
          canDownloadDb: defaultPerms.canDownloadDb,
          canExportDb: defaultPerms.canExportDb,
          canDownloadReport: defaultPerms.canDownloadReport,
        });
        targetRowForSheet = resolvedMemberRow;
        draft.team_members = dedupeTeamMemberSheetRows([...rows, resolvedMemberRow]);
      }

      shouldSyncProfile = syncMatchingProfileRowsInDraft(
        draft,
        {
          userId: resolvedMemberRow.userId || uid,
          email: resolvedMemberRow.email || cleanEmail,
          name: resolvedMemberRow.name || cleanName,
          role: resolvedMemberRow.role || cleanRole,
          region: resolvedMemberRow.region || cleanRegion,
          workPlacement: resolvedMemberRow.workPlacement || cleanPlacement,
        },
        now
      );

      if (shouldSyncProfile) {
        targetProfileForSheet =
          draft.profiles.find(
            (p) =>
              (cleanEmail && (p.email || '').trim().toLowerCase() === cleanEmail) ||
              (p.userId || '').trim() === uid
          ) || null;
      }

      const dirty: SheetTabName[] = [];
      if (shouldSyncRow || rows.length !== draft.team_members.length) {
        dirty.push('team_members');
      }
      if (shouldSyncProfile) {
        dirty.push('profiles');
      }
      return dirty;
    },
    { skipRemoteWrite: true }
  );

  let remoteOk = true;
  if ((targetRowForSheet && shouldSyncRow) || (targetProfileForSheet && shouldSyncProfile)) {
    remoteOk = await runOnSheetWriteChain(async () => {
      let ok = true;
      if (targetRowForSheet && shouldSyncRow) {
        const mOk = await upsertSingleTeamMemberToSheet(targetRowForSheet);
        if (!mOk) ok = false;
      }
      if (targetProfileForSheet && shouldSyncProfile) {
        const pOk = await upsertSingleProfileToSheet(targetProfileForSheet);
        if (!pOk) ok = false;
      }
      return ok;
    }).catch(() => false);

    if (!remoteOk) {
      if (targetRowForSheet && shouldSyncRow) {
        enqueuePendingTeamMemberUpsert(targetRowForSheet);
      }
      if (targetProfileForSheet && shouldSyncProfile) {
        enqueuePendingProfileUpsert(targetProfileForSheet);
      }
    }
  }

  return { syncedRemote: remoteOk };
}

export async function registerOrSyncProfileAndTeamMember(
  userId: string,
  params: {
    name: string;
    email?: string;
    jobTitle: string;
    region: string;
    workPlacement: string;
  }
): Promise<{ syncedRemote: boolean }> {
  const uid = requireUserId(userId);
  const cleanName = sanitizePersonNameOnly(params.name).trim().slice(0, 80) || params.name.trim().slice(0, 80);
  const cleanEmail = (params.email || '').trim().toLowerCase().slice(0, 120);
  const cleanJob = params.jobTitle.trim().slice(0, 80) || EiSeedDefaults.DEFAULT_JOB_TITLE;
  const cleanRegion = params.region.trim().slice(0, 80) || EiSeedDefaults.DEFAULT_REGION;
  const cleanPlacement = formatWorkPlacementList(parseWorkPlacementList(params.workPlacement)).slice(0, 4000);
  if (!cleanName) throw new Error('Nama lengkap wajib diisi.');
  if (!cleanPlacement) throw new Error('Penempatan kerja wajib dipilih.');

  const derivedRole = roleForJobTitle(cleanJob);
  const defaultPerms = defaultPermissionsForRole(cleanJob);
  const now = nowIsoString();
  const targetLower = cleanName.toLowerCase();

  let targetProfileRow: RawSheetRow | null = null;
  let targetMemberRow: RawSheetRow | null = null;

  await mutateTabs(
    (draft) => {
      // 1. Dedupe & upsert single canonical row in team_members
      const members = dedupeTeamMemberSheetRows(draft.team_members);
      const existingIdxByEmail = cleanEmail
        ? members.findIndex((r) => (r.email || '').trim().toLowerCase() === cleanEmail)
        : -1;
      const existingIdxByName = members.findIndex((r) => {
        if (sanitizePersonNameOnly(r.name || '').trim().toLowerCase() !== targetLower) return false;
        const rowEmail = (r.email || '').trim().toLowerCase();
        const rowUid = (r.userId || '').trim();
        return (!rowEmail || !cleanEmail || rowEmail === cleanEmail) && (!rowUid || rowUid === uid);
      });
      const existingIdxByUid = members.findIndex((r) => {
        if ((r.userId || '').trim() !== uid) return false;
        const rowEmail = (r.email || '').trim().toLowerCase();
        return !cleanEmail || !rowEmail || rowEmail === cleanEmail;
      });
      const memberIdx =
        existingIdxByEmail >= 0
          ? existingIdxByEmail
          : existingIdxByName >= 0
          ? existingIdxByName
          : existingIdxByUid;

      if (memberIdx >= 0) {
        const existing = members[memberIdx];
        targetMemberRow = {
          ...existing,
          userId: uid,
          email: cleanEmail || (existing.email || '').trim().toLowerCase(),
          name: cleanName,
          role: cleanJob,
          region: cleanRegion,
          specialty: existing.specialty || `Operation ${cleanRegion}`,
          workPlacement: cleanPlacement,
          lastTime:
            existing.lastTime && existing.lastTime !== '-'
              ? formatTeamTimestampDisplay(existing.lastTime, existing.updatedAt || existing.createdAt || now)
              : formatTimeLabel(new Date()),
          canAdd: existing.canAdd || String(defaultPerms.canAdd),
          canEdit: existing.canEdit || String(defaultPerms.canEdit),
          canDelete: existing.canDelete || String(defaultPerms.canDelete),
          canDownloadDb: existing.canDownloadDb || String(defaultPerms.canDownloadDb),
          canExportDb: existing.canExportDb || String(defaultPerms.canExportDb),
          canDownloadReport: existing.canDownloadReport || String(defaultPerms.canDownloadReport),
          updatedAt: now,
        };
        draft.team_members = dedupeTeamMemberSheetRows(
          members.map((r, i) => (i === memberIdx ? targetMemberRow! : r))
        );
      } else {
        const maxSort = members.reduce((max, r) => Math.max(max, parseNum(r.sortOrder, 0) + 1), 0);
        targetMemberRow = toSheetRow({
          id: generateRecordId('member'),
          workspaceId: EiSeedDefaults.SHARED_WORKSPACE_ID,
          userId: uid,
          email: cleanEmail,
          name: cleanName,
          role: cleanJob,
          specialty: `Operation ${cleanRegion}`,
          whatsappNumber: '',
          workPlacement: cleanPlacement,
          status: WorkPositionStatus.KANTOR,
          workNote: '',
          lastTime: formatTimeLabel(new Date()),
          sortOrder: Math.max(members.length, maxSort),
          createdAt: now,
          updatedAt: now,
          region: cleanRegion,
          canAdd: defaultPerms.canAdd,
          canEdit: defaultPerms.canEdit,
          canDelete: defaultPerms.canDelete,
          canDownloadDb: defaultPerms.canDownloadDb,
          canExportDb: defaultPerms.canExportDb,
          canDownloadReport: defaultPerms.canDownloadReport,
        });
        draft.team_members = dedupeTeamMemberSheetRows([...members, targetMemberRow]);
      }

      // 2. Dedupe & upsert single canonical synchronized row in profiles
      const profiles = dedupeProfileSheetRows(draft.profiles);
      const profIdxByEmail = cleanEmail
        ? profiles.findIndex((r) => (r.email || '').trim().toLowerCase() === cleanEmail)
        : -1;
      const profIdxByUid = profiles.findIndex((r) => {
        if ((r.userId || '').trim() !== uid) return false;
        const rowEmail = (r.email || '').trim().toLowerCase();
        return !cleanEmail || !rowEmail || rowEmail === cleanEmail;
      });
      const profIdx = profIdxByEmail >= 0 ? profIdxByEmail : profIdxByUid;

      if (profIdx >= 0) {
        const existingProf = profiles[profIdx];
        targetProfileRow = {
          ...existingProf,
          userId: uid,
          email: cleanEmail || (existingProf.email || '').trim().toLowerCase(),
          displayName: cleanName,
          jobTitle: cleanJob,
          region: cleanRegion,
          workPlacement: cleanPlacement,
          activeRole: derivedRole,
          activeMemberName: cleanName,
          initialized: 'true',
          profileCompleted: 'true',
          updatedAt: now,
        };
        draft.profiles = dedupeProfileSheetRows(
          profiles.map((r, i) => (i === profIdx ? targetProfileRow! : r))
        );
      } else {
        targetProfileRow = toSheetRow({
          userId: uid,
          email: cleanEmail,
          displayName: cleanName,
          jobTitle: cleanJob,
          region: cleanRegion,
          workPlacement: cleanPlacement,
          activeRole: derivedRole,
          activeMemberName: cleanName,
          initialized: true,
          profileCompleted: true,
          createdAt: now,
          updatedAt: now,
        });
        draft.profiles = dedupeProfileSheetRows([...profiles, targetProfileRow]);
      }

      return ['profiles', 'team_members'];
    },
    { skipRemoteWrite: true }
  );

  const remoteOk = await runOnSheetWriteChain(async () => {
    const memberOk = targetMemberRow ? await upsertSingleTeamMemberToSheet(targetMemberRow) : true;
    const profileOk = targetProfileRow ? await upsertSingleProfileToSheet(targetProfileRow) : true;
    return memberOk && profileOk;
  }).catch(() => false);

  if (!remoteOk) {
    if (targetProfileRow) enqueuePendingProfileUpsert(targetProfileRow);
    if (targetMemberRow) enqueuePendingTeamMemberUpsert(targetMemberRow);
  }

  return { syncedRemote: remoteOk };
}

export async function updateTeamMember(
  userId: string,
  memberId: string,
  name: string,
  role: string,
  specialty: string,
  whatsappNumber: string,
  workPlacement: string = '',
  region?: string,
  permissions?: Partial<UserAuthorizationFlags>,
  email?: string,
  allowEditPermissions: boolean = true
): Promise<void> {
  requireUserId(userId);
  if (!memberId) throw new Error('ID anggota team tidak valid.');
  const cleanName = name.trim().slice(0, 80);
  const cleanRole = role.trim().slice(0, 80) || EiSeedDefaults.jobTitleOptions[0];
  const cleanSpecialty = specialty.trim().slice(0, 100) || 'SCM & EII Team';
  const cleanWhatsapp = normalizeWhatsappDisplay(whatsappNumber);
  const cleanPlacement = formatWorkPlacementList(parseWorkPlacementList(workPlacement)).slice(0, 4000);
  const cleanEmail = email !== undefined ? email.trim().toLowerCase().slice(0, 120) : undefined;
  if (!cleanName) throw new Error('Nama anggota team wajib diisi.');

  const roleDefaults = defaultPermissionsForRole(cleanRole);
  const now = nowIsoString();

  let updatedMember: RawSheetRow | null = null;
  let updatedProfile: RawSheetRow | null = null;

  await mutateTabs(
    (draft) => {
      const dedupedMembers = dedupeTeamMemberSheetRows(draft.team_members);

      draft.team_members = dedupeTeamMemberSheetRows(
        dedupedMembers.map((r) => {
          if (r.id !== memberId) return r;
          const effectivePerms = allowEditPermissions
            ? {
                canAdd: permissions?.canAdd ?? parseOptionalBool(r.canAdd) ?? roleDefaults.canAdd,
                canEdit: permissions?.canEdit ?? parseOptionalBool(r.canEdit) ?? roleDefaults.canEdit,
                canDelete:
                  permissions?.canDelete ?? parseOptionalBool(r.canDelete) ?? roleDefaults.canDelete,
                canDownloadDb:
                  permissions?.canDownloadDb ??
                  parseOptionalBool(r.canDownloadDb) ??
                  roleDefaults.canDownloadDb,
                canExportDb:
                  permissions?.canExportDb ??
                  parseOptionalBool(r.canExportDb) ??
                  roleDefaults.canExportDb,
                canDownloadReport:
                  permissions?.canDownloadReport ??
                  parseOptionalBool(r.canDownloadReport) ??
                  roleDefaults.canDownloadReport,
              }
            : {
                canAdd: parseOptionalBool(r.canAdd) ?? roleDefaults.canAdd,
                canEdit: parseOptionalBool(r.canEdit) ?? roleDefaults.canEdit,
                canDelete: parseOptionalBool(r.canDelete) ?? roleDefaults.canDelete,
                canDownloadDb: parseOptionalBool(r.canDownloadDb) ?? roleDefaults.canDownloadDb,
                canExportDb: parseOptionalBool(r.canExportDb) ?? roleDefaults.canExportDb,
                canDownloadReport:
                  parseOptionalBool(r.canDownloadReport) ?? roleDefaults.canDownloadReport,
              };

          updatedMember = {
            ...r,
            ...(cleanEmail !== undefined ? { email: cleanEmail } : {}),
            name: cleanName,
            role: cleanRole,
            region:
              region !== undefined
                ? region.trim().slice(0, 80) || EiSeedDefaults.DEFAULT_REGION
                : r.region || EiSeedDefaults.DEFAULT_REGION,
            specialty: cleanSpecialty,
            whatsappNumber: cleanWhatsapp,
            workPlacement: cleanPlacement,
            canAdd: String(effectivePerms.canAdd),
            canEdit: String(effectivePerms.canEdit),
            canDelete: String(effectivePerms.canDelete),
            canDownloadDb: String(effectivePerms.canDownloadDb),
            canExportDb: String(effectivePerms.canExportDb),
            canDownloadReport: String(effectivePerms.canDownloadReport),
            lastTime: formatTimeLabel(new Date()),
            updatedAt: now,
          };
          return updatedMember;
        })
      );

      let profileUpdated = false;
      if (updatedMember) {
        const targetMember = updatedMember as RawSheetRow;
        profileUpdated = syncMatchingProfileRowsInDraft(
          draft,
          {
            userId: targetMember.userId || '',
            email: targetMember.email || '',
            name: targetMember.name || cleanName,
            role: targetMember.role || cleanRole,
            region: targetMember.region || EiSeedDefaults.DEFAULT_REGION,
            workPlacement: targetMember.workPlacement || cleanPlacement,
          },
          now
        );
        if (profileUpdated) {
          const mEmail = (targetMember.email || '').trim().toLowerCase();
          const mUid = (targetMember.userId || '').trim();
          updatedProfile =
            draft.profiles.find(
              (p) =>
                (mEmail && (p.email || '').trim().toLowerCase() === mEmail) ||
                (mUid && (p.userId || '').trim() === mUid)
            ) || null;
        }
      }

      return profileUpdated ? ['team_members', 'profiles'] : ['team_members'];
    },
    { skipRemoteWrite: true }
  );

  if (updatedMember) {
    const memberOk = await runOnSheetWriteChain(() =>
      upsertSingleTeamMemberToSheet(updatedMember!)
    ).catch(() => false);
    if (!memberOk) {
      enqueuePendingTeamMemberUpsert(updatedMember);
    }
  }
  if (updatedProfile) {
    const profOk = await runOnSheetWriteChain(() =>
      upsertSingleProfileToSheet(updatedProfile!)
    ).catch(() => false);
    if (!profOk) {
      enqueuePendingProfileUpsert(updatedProfile);
    }
  }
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
  await mutateTabs((draft) => {
    const renamePlacement = (raw: string | undefined) => {
      const list = parseWorkPlacementList(raw || '');
      const hasMatch = list.some((item) => item.toLowerCase() === cleanOld);
      if (!hasMatch) return null;
      const updatedList = list.map((item) => (item.toLowerCase() === cleanOld ? cleanNew : item));
      return formatWorkPlacementList(updatedList).slice(0, 4000);
    };

    const dirty: SheetTabName[] = [];
    let teamChanged = false;
    draft.team_members = dedupeTeamMemberSheetRows(
      draft.team_members.map((r) => {
        const nextWp = renamePlacement(r.workPlacement);
        if (nextWp === null) return r;
        teamChanged = true;
        return { ...r, workPlacement: nextWp, updatedAt: now };
      })
    );
    if (teamChanged) dirty.push('team_members');

    let profileChanged = false;
    draft.profiles = dedupeProfileSheetRows(
      draft.profiles.map((p) => {
        const nextWp = renamePlacement(p.workPlacement);
        if (nextWp === null) return p;
        profileChanged = true;
        return { ...p, workPlacement: nextWp, updatedAt: now };
      })
    );
    if (profileChanged) dirty.push('profiles');

    return dirty;
  });
}

export async function deleteTeamMember(userId: string, memberId: string): Promise<void> {
  requireUserId(userId);
  if (!memberId) throw new Error('ID anggota team tidak valid.');
  const existing = getTabRows('team_members').find((r) => r.id === memberId);
  const deleteTarget = {
    id: memberId,
    email: (existing?.email || '').trim().toLowerCase(),
    userId: (existing?.userId || '').trim(),
    name: existing?.name || '',
  };

  await mutateTabs(
    (draft) => {
      draft.team_members = draft.team_members.filter((r) => r.id !== memberId);
      if (deleteTarget.email || deleteTarget.userId) {
        draft.profiles = draft.profiles.filter((p) => {
          const pEmail = (p.email || '').trim().toLowerCase();
          const pUid = (p.userId || '').trim();
          return !(
            (deleteTarget.email && pEmail === deleteTarget.email) ||
            (deleteTarget.userId && pUid === deleteTarget.userId && !pEmail)
          );
        });
        return ['team_members', 'profiles'];
      }
      return ['team_members'];
    },
    { skipRemoteWrite: true }
  );

  const remoteOk = await runOnSheetWriteChain(() =>
    deleteTeamMembersFromSheet([deleteTarget])
  ).catch(() => false);
  if (!remoteOk) {
    enqueuePendingMemberDelete(deleteTarget);
  }
}

