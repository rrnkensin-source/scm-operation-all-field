import { getActiveUserId } from './authService';
import {
  DailyReportCategory,
  DailyReportStatus,
  EiSeedDefaults,
  formatIndonesianDate,
  formatWorkPlacementList,
  parseWorkPlacementList,
  roleForJobTitle,
  RoleMode,
  sanitizePersonNameOnly,
  WorkOrderCategory,
  WorkOrderStatus,
  WorkPositionStatus,
  type WorkspaceProfile,
} from '../models/eiModels';
import { dedupeProfileSheetRows, upsertSingleProfileToSheet } from './googleSheetsClient';
import {
  enqueuePendingProfileUpsert,
  ensureSpreadsheetConnected,
  generateRecordId,
  mutateTab,
  mutateTabs,
  nowIsoString,
  parseBool,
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

export function subscribeUserProfile(
  userId: string,
  onData: (profile: WorkspaceProfile | null) => void,
  onError: (err: Error) => void,
  userEmail?: string | null
): () => void {
  const cleanEmail = (userEmail || '').trim().toLowerCase();
  try {
    return subscribeTab('profiles', (rawRows) => {
      const rows = dedupeProfileSheetRows(rawRows);
      const row =
        (cleanEmail
          ? rows.find((r) => (r.email || '').trim().toLowerCase() === cleanEmail)
          : undefined) ||
        rows.find((r) => {
          if ((r.userId || '').trim() !== userId) return false;
          const rowEmail = (r.email || '').trim().toLowerCase();
          return !cleanEmail || !rowEmail || rowEmail === cleanEmail;
        });

      if (!row) {
        onData(null);
        return;
      }
      onData({
        userId: row.userId || userId,
        email: (row.email || '').trim().toLowerCase() || cleanEmail || undefined,
        displayName: row.displayName || EiSeedDefaults.SUPERVISOR_NAME,
        jobTitle: row.jobTitle || EiSeedDefaults.DEFAULT_JOB_TITLE,
        region: row.region || EiSeedDefaults.DEFAULT_REGION,
        workPlacement: row.workPlacement || '',
        activeRole: row.activeRole || RoleMode.SUPERVISOR,
        activeMemberName: row.activeMemberName || row.displayName || EiSeedDefaults.SUPERVISOR_NAME,
        initialized: parseBool(row.initialized, true),
        profileCompleted: parseBool(row.profileCompleted, false),
        createdAt: row.createdAt || null,
        updatedAt: row.updatedAt || null,
      });
    });
  } catch (err) {
    onError(err instanceof Error ? err : new Error('Gagal membaca profil pengguna.'));
    return () => {};
  }
}

export async function ensureWorkspaceSeeded(
  userId: string,
  displayName?: string | null
): Promise<void> {
  const uid = requireUserId(userId);
  await ensureSpreadsheetConnected();

  const cleanDisplayName = (displayName || '').trim().slice(0, 80) || EiSeedDefaults.SUPERVISOR_NAME;
  const now = nowIsoString();

  await mutateTabs((draft) => {
    const dirty: Array<keyof typeof draft> = [];

    // Seed shared workspace ONLY if work_orders and briefings are still completely empty
    const hasSeededWorkspace =
      draft.work_orders.length > 0 ||
      draft.briefings.length > 0;

    if (hasSeededWorkspace) {
      return dirty;
    }

    const wsId = EiSeedDefaults.SHARED_WORKSPACE_ID;

    const dateStr = formatIndonesianDate(new Date());
    const initialWorkOrders: Array<[string, WorkOrderCategory, string, string, string, WorkOrderStatus]> = [
      ['WO-001', WorkOrderCategory.PM, 'PT-101A (Suction Pressure)', cleanDisplayName, 'Cek kalibrasi 4-20mA dan pembersihan impulse line.', WorkOrderStatus.DONE],
      ['WO-002', WorkOrderCategory.BREAKDOWN, 'MTR-204 (Cooling Fan)', cleanDisplayName, 'Thermal overload trip, pengecekan megger insulasi motor & contactor.', WorkOrderStatus.IN_PROGRESS],
      ['WO-003', WorkOrderCategory.CM, 'PLC-S7-1200 Skid 02', cleanDisplayName, 'Penggantian module analog input SM1231 channel 2 rusak.', WorkOrderStatus.OPEN],
      ['WO-004', WorkOrderCategory.FUNCTION_TEST, 'PSV-301 & Solenoid Valve', cleanDisplayName, 'Inspeksi visual dan function test solenoid shutdown valve.', WorkOrderStatus.IN_PROGRESS],
    ];
    initialWorkOrders.forEach(([woCode, category, equipmentTag, technician, description, status], idx) => {
      draft.work_orders.push(
        toSheetRow({
          id: `wo_seed_${idx + 1}`,
          workspaceId: wsId,
          userId: uid,
          woCode,
          category,
          equipmentTag,
          technician,
          workPlacement: '',
          description,
          status,
          reportDate: dateStr,
          beforePhotoUri: '',
          afterPhotoUri: '',
          beforePhotoUris: [],
          afterPhotoUris: [],
          createdAt: now,
          updatedAt: now,
        })
      );
    });
    dirty.push('work_orders');

    const initialStatuses: Array<[string, WorkPositionStatus, string, string]> = [
      [EiSeedDefaults.TEKNISI_1_NAME, WorkPositionStatus.WORKSHOP, '', `08:00 • ${dateStr}`],
      [EiSeedDefaults.TEKNISI_6_NAME, WorkPositionStatus.KANTOR, '', `08:00 • ${dateStr}`],
    ];
    initialStatuses.forEach(([personName, workStatus, destinationNote, timeLabel], idx) => {
      draft.work_status_logs.push(
        toSheetRow({
          id: `ws_seed_${idx + 1}`,
          workspaceId: wsId,
          userId: uid,
          personName,
          workStatus,
          destinationNote,
          timeLabel: timeLabel.slice(0, 40),
          createdAt: now,
          updatedAt: now,
        })
      );
    });
    dirty.push('work_status_logs');

    EiSeedDefaults.briefings.forEach((notice, idx) => {
      draft.briefings.push(
        toSheetRow({
          id: `brief_seed_${idx + 1}`,
          workspaceId: wsId,
          userId: uid,
          badge: notice.badge,
          timeTag: notice.timeTag,
          title: notice.title,
          summary: notice.summary,
          isSafetyAlert: notice.isSafetyAlert,
          sortOrder: idx,
          createdAt: now,
          updatedAt: now,
        })
      );
    });
    dirty.push('briefings');

    EiSeedDefaults.scmJobs.forEach((scm, idx) => {
      const code = `SCM-${String(idx + 1).padStart(3, '0')}`;
      draft.scm_jobs.push(
        toSheetRow({
          id: `scm_seed_${idx + 1}`,
          workspaceId: wsId,
          userId: uid,
          jobCode: code,
          category: scm.category,
          title: scm.title,
          referenceNumber: scm.referenceNumber,
          picName: scm.picName,
          destinationOrVendor: scm.destinationOrVendor,
          workPlacement: '',
          description: scm.description,
          status: scm.status,
          jobDate: dateStr,
          beforePhotoUri: '',
          afterPhotoUri: '',
          beforePhotoUris: [],
          afterPhotoUris: [],
          createdAt: now,
          updatedAt: now,
        })
      );
    });
    dirty.push('scm_jobs');

    const seedDailyReports: Array<[string, string, string, DailyReportCategory, string, string, string, string, string, string, DailyReportStatus, string]> = [
      ['DWR-001', dateStr, EiSeedDefaults.TEKNISI_1_NAME, DailyReportCategory.OTHER_ACTIVITY, 'All Plant Area', 'Control Room / Workshop', 'Morning briefing & koordinasi safety harian', '08.00', '08.30', 'Rencana kerja shift disepakati seluruh personel', DailyReportStatus.SELESAI, '-'],
      ['DWR-002', dateStr, EiSeedDefaults.TEKNISI_1_NAME, DailyReportCategory.DAILY_INSPECTION, 'PT-101 Pressure Transmitter', 'Compressor Skid 01', 'Pemeriksaan pressure transmitter dan pengecekan impulse line', '08.30', '10.00', 'Zero drift normal, pembacaan 4-20mA akurat', DailyReportStatus.SELESAI, '-'],
      ['DWR-003', dateStr, EiSeedDefaults.TEKNISI_3_NAME, DailyReportCategory.CALIBRATION, 'TT-204 Temperature Transmitter', 'Process Line Area B', 'Kalibrasi temperature transmitter', '10.00', '12.00', 'Terkalibrasi 5 titik (0-150 C) deviasi < 0.2%', DailyReportStatus.SELESAI, '-'],
    ];

    seedDailyReports.forEach((row, idx) => {
      draft.daily_work_reports.push(
        toSheetRow({
          id: `dwr_seed_${idx + 1}`,
          workspaceId: wsId,
          userId: uid,
          reportCode: row[0],
          workDate: row[1],
          technicianName: row[2],
          workPlacement: '',
          category: row[3],
          equipmentName: row[4],
          workLocation: row[5],
          activityDescription: row[6],
          startTime: row[7],
          endTime: row[8],
          workResult: row[9],
          status: row[10],
          issuesFound: row[11],
          photoUris: [],
          createdAt: now,
          updatedAt: now,
        })
      );
    });
    dirty.push('daily_work_reports');

    void generateRecordId;
    return dirty;
  });
}

export async function completeWorkerProfile(
  userId: string,
  workerName: string,
  jobTitle: string,
  region: string = EiSeedDefaults.DEFAULT_REGION,
  workPlacement: string = EiSeedDefaults.DEFAULT_WORK_PLACEMENT,
  email: string = ''
): Promise<void> {
  const uid = requireUserId(userId);
  const cleanName =
    sanitizePersonNameOnly(workerName).trim().slice(0, 80) || workerName.trim().slice(0, 80);
  const cleanJob = (jobTitle || '').trim().slice(0, 80) || EiSeedDefaults.DEFAULT_JOB_TITLE;
  const cleanRegion = (region || '').trim().slice(0, 80) || EiSeedDefaults.DEFAULT_REGION;
  const cleanPlacement = formatWorkPlacementList(parseWorkPlacementList(workPlacement)).slice(0, 4000);
  const cleanEmail = (email || '').trim().toLowerCase().slice(0, 120);
  if (!cleanName) throw new Error('Nama pekerja wajib diisi.');
  if (!cleanPlacement) throw new Error('Penempatan kerja wajib dipilih.');

  const derivedRole = roleForJobTitle(cleanJob);
  const now = nowIsoString();
  let targetProfileRow: Record<string, unknown> | null = null;

  await mutateTab(
    'profiles',
    (rows) => {
      const deduped = dedupeProfileSheetRows(rows);
      const idxByEmail = cleanEmail
        ? deduped.findIndex((r) => (r.email || '').trim().toLowerCase() === cleanEmail)
        : -1;
      const idxByUid = deduped.findIndex((r) => {
        if ((r.userId || '').trim() !== uid) return false;
        const rowEmail = (r.email || '').trim().toLowerCase();
        return !cleanEmail || !rowEmail || rowEmail === cleanEmail;
      });
      const idx = idxByEmail >= 0 ? idxByEmail : idxByUid;

      if (idx >= 0) {
        const updated = {
          ...deduped[idx],
          userId: uid,
          email: cleanEmail || (deduped[idx].email || '').trim().toLowerCase(),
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
        targetProfileRow = updated;
        return dedupeProfileSheetRows(deduped.map((r, i) => (i === idx ? updated : r)));
      }

      const created = toSheetRow({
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
      targetProfileRow = created;
      return dedupeProfileSheetRows([...deduped, created]);
    },
    { skipRemoteWrite: true }
  );

  if (targetProfileRow) {
    const remoteOk = await runOnSheetWriteChain(() =>
      upsertSingleProfileToSheet(targetProfileRow!)
    ).catch(() => false);
    if (!remoteOk) {
      enqueuePendingProfileUpsert(targetProfileRow as Record<string, string>);
    }
  }
}

export async function syncProfileFromTeamMember(
  userId: string,
  params: {
    email?: string;
    displayName: string;
    jobTitle: string;
    region: string;
    workPlacement: string;
  }
): Promise<void> {
  const uid = requireUserId(userId);
  const cleanName =
    sanitizePersonNameOnly(params.displayName).trim().slice(0, 80) ||
    params.displayName.trim().slice(0, 80);
  const cleanEmail = (params.email || '').trim().toLowerCase().slice(0, 120);
  const cleanJob = (params.jobTitle || '').trim().slice(0, 80) || EiSeedDefaults.DEFAULT_JOB_TITLE;
  const cleanRegion = (params.region || '').trim().slice(0, 80) || EiSeedDefaults.DEFAULT_REGION;
  const cleanPlacement = formatWorkPlacementList(parseWorkPlacementList(params.workPlacement)).slice(0, 4000);
  if (!cleanName || !cleanPlacement) return;

  const derivedRole = roleForJobTitle(cleanJob);
  const now = nowIsoString();
  let targetProfileRow: Record<string, unknown> | null = null;
  let didChange = false;

  await mutateTab(
    'profiles',
    (rows) => {
      const deduped = dedupeProfileSheetRows(rows);
      const idxByEmail = cleanEmail
        ? deduped.findIndex((r) => (r.email || '').trim().toLowerCase() === cleanEmail)
        : -1;
      const idxByUid = deduped.findIndex((r) => {
        if ((r.userId || '').trim() !== uid) return false;
        const rowEmail = (r.email || '').trim().toLowerCase();
        return !cleanEmail || !rowEmail || rowEmail === cleanEmail;
      });
      const idx = idxByEmail >= 0 ? idxByEmail : idxByUid;

      if (idx >= 0) {
        const cur = deduped[idx];
        const nextEmail = cleanEmail || (cur.email || '').trim().toLowerCase();
        const unchanged =
          (cur.userId || '').trim() === uid &&
          (cur.email || '').trim().toLowerCase() === nextEmail &&
          (cur.displayName || '').trim() === cleanName &&
          (cur.activeMemberName || '').trim() === cleanName &&
          (cur.jobTitle || '').trim() === cleanJob &&
          (cur.region || '').trim() === cleanRegion &&
          formatWorkPlacementList(parseWorkPlacementList(cur.workPlacement)) === cleanPlacement &&
          parseBool(cur.profileCompleted, false);

        if (unchanged && deduped.length === rows.length) {
          return rows;
        }

        didChange = true;
        const updated = {
          ...cur,
          userId: uid,
          email: nextEmail,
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
        targetProfileRow = updated;
        return dedupeProfileSheetRows(deduped.map((r, i) => (i === idx ? updated : r)));
      }

      didChange = true;
      const created = toSheetRow({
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
      targetProfileRow = created;
      return dedupeProfileSheetRows([...deduped, created]);
    },
    { skipRemoteWrite: true }
  );

  if (didChange && targetProfileRow) {
    const remoteOk = await runOnSheetWriteChain(() =>
      upsertSingleProfileToSheet(targetProfileRow!)
    ).catch(() => false);
    if (!remoteOk) {
      enqueuePendingProfileUpsert(targetProfileRow as Record<string, string>);
    }
  }
}
