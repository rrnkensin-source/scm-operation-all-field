import { auth } from '../firebase/config';
import {
  DailyReportCategory,
  DailyReportStatus,
  EiSeedDefaults,
  formatIndonesianDate,
  roleForJobTitle,
  RoleMode,
  WorkOrderCategory,
  WorkOrderStatus,
  WorkPositionStatus,
  type WorkspaceProfile,
} from '../models/eiModels';
import {
  ensureSpreadsheetConnected,
  generateRecordId,
  mutateTabs,
  nowIsoString,
  parseBool,
  subscribeTab,
  toSheetRow,
} from './sheetsStore';

function requireUserId(expectedUserId: string): string {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Pengguna harus masuk dengan Google terlebih dahulu.');
  if (uid !== expectedUserId) throw new Error('Sesi akun berubah; operasi dibatalkan.');
  return uid;
}

export function subscribeUserProfile(
  userId: string,
  onData: (profile: WorkspaceProfile | null) => void,
  onError: (err: Error) => void
): () => void {
  try {
    return subscribeTab('profiles', (rows) => {
      const row = rows.find((r) => r.userId === userId);
      if (!row) {
        onData(null);
        return;
      }
      onData({
        userId: row.userId || userId,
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

    // 1. Ensure current user profile row exists
    const existingProfile = draft.profiles.find((r) => r.userId === uid);
    if (!existingProfile) {
      draft.profiles.push(
        toSheetRow({
          userId: uid,
          displayName: cleanDisplayName,
          jobTitle: EiSeedDefaults.DEFAULT_JOB_TITLE,
          region: EiSeedDefaults.DEFAULT_REGION,
          workPlacement: '',
          activeRole: RoleMode.SUPERVISOR,
          activeMemberName: cleanDisplayName,
          initialized: true,
          profileCompleted: false,
          createdAt: now,
          updatedAt: now,
        })
      );
      dirty.push('profiles');
    }

    // 2. Seed shared workspace ONLY if team_members and work_orders are still completely empty
    const hasSeededWorkspace =
      draft.team_members.length > 0 ||
      draft.work_orders.length > 0 ||
      draft.briefings.length > 0;

    if (hasSeededWorkspace) {
      return dirty;
    }

    const wsId = EiSeedDefaults.SHARED_WORKSPACE_ID;

    const initialTeam: Array<[string, string, string, WorkPositionStatus, string]> = [
      [EiSeedDefaults.SUPERVISOR_NAME, 'Supervisor EII', 'Lead SCM & Electrical Instrumentation', WorkPositionStatus.KANTOR, '08:00'],
      [EiSeedDefaults.TEKNISI_1_NAME, 'Teknisi', 'Instrument & Calibration', WorkPositionStatus.WORKSHOP, '08:00'],
      [EiSeedDefaults.TEKNISI_2_NAME, 'Teknisi', 'Electrical Power & Motor', WorkPositionStatus.WORKSHOP, '08:00'],
      [EiSeedDefaults.TEKNISI_3_NAME, 'Ass. Teknisi', 'Instrument & Transmitter', WorkPositionStatus.KANTOR, '08:00'],
      [EiSeedDefaults.TEKNISI_4_NAME, 'Leader Field', 'Electrical Panel & Wiring', WorkPositionStatus.WORKSHOP, '08:00'],
      [EiSeedDefaults.TEKNISI_5_NAME, 'Teknisi', 'Rotating & PLC Skid', WorkPositionStatus.WORKSHOP, '08:00'],
      [EiSeedDefaults.TEKNISI_6_NAME, 'Admin Field', 'Pengadaan & Logistik', WorkPositionStatus.KANTOR, '08:00'],
    ];

    initialTeam.forEach(([name, role, specialty, status, lastTime], idx) => {
      draft.team_members.push(
        toSheetRow({
          id: `member_${idx}`,
          workspaceId: wsId,
          userId: uid,
          name,
          role,
          specialty,
          whatsappNumber: '',
          workPlacement: '',
          status,
          workNote: '',
          lastTime,
          sortOrder: idx,
          createdAt: now,
          updatedAt: now,
        })
      );
    });
    dirty.push('team_members');

    const dateStr = formatIndonesianDate(new Date());
    const initialWorkOrders: Array<[string, WorkOrderCategory, string, string, string, WorkOrderStatus]> = [
      ['WO-001', WorkOrderCategory.PM, 'PT-101A (Suction Pressure)', EiSeedDefaults.TEKNISI_1_NAME, 'Cek kalibrasi 4-20mA dan pembersihan impulse line.', WorkOrderStatus.DONE],
      ['WO-002', WorkOrderCategory.BREAKDOWN, 'MTR-204 (Cooling Fan)', EiSeedDefaults.TEKNISI_2_NAME, 'Thermal overload trip, pengecekan megger insulasi motor & contactor.', WorkOrderStatus.IN_PROGRESS],
      ['WO-003', WorkOrderCategory.CM, 'PLC-S7-1200 Skid 02', EiSeedDefaults.TEKNISI_5_NAME, 'Penggantian module analog input SM1231 channel 2 rusak.', WorkOrderStatus.OPEN],
      ['WO-004', WorkOrderCategory.FUNCTION_TEST, 'PSV-301 & Solenoid Valve', EiSeedDefaults.TEKNISI_3_NAME, 'Inspeksi visual dan function test solenoid shutdown valve.', WorkOrderStatus.IN_PROGRESS],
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
  workPlacement: string = EiSeedDefaults.DEFAULT_WORK_PLACEMENT
): Promise<void> {
  const uid = requireUserId(userId);
  const cleanName = workerName.trim().slice(0, 80);
  const cleanJob = (jobTitle || '').trim().slice(0, 80) || EiSeedDefaults.DEFAULT_JOB_TITLE;
  const cleanRegion = (region || '').trim().slice(0, 80) || EiSeedDefaults.DEFAULT_REGION;
  const cleanPlacement = (workPlacement || '').trim().slice(0, 350);
  if (!cleanName) throw new Error('Nama pekerja wajib diisi.');
  if (!cleanPlacement) throw new Error('Penempatan kerja wajib dipilih.');

  const derivedRole = roleForJobTitle(cleanJob);
  const now = nowIsoString();

  await mutateTabs((draft) => {
    const idx = draft.profiles.findIndex((r) => r.userId === uid);
    if (idx >= 0) {
      draft.profiles[idx] = {
        ...draft.profiles[idx],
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
    } else {
      draft.profiles.push(
        toSheetRow({
          userId: uid,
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
        })
      );
    }
    return ['profiles'];
  });
}
