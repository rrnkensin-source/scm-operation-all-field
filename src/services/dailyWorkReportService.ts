import { getActiveUserId } from './authService';
import {
  DailyReportCategory,
  DailyReportStatus,
  EiSeedDefaults,
  EiSortHelpers,
  formatDisplayDate,
  formatIndonesianDate,
  nextDailyReportStatus,
  normalizeWorkPlacement,
  parseDailyReportStatus,
  sanitizePersonNameOnly,
  sanitizePhotoList,
  type DailyWorkReport,
  type InventoryMovementType,
} from '../models/eiModels';
import {
  generateRecordId,
  mutateTab,
  nowIsoString,
  parseJsonStringArray,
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

export function subscribeDailyWorkReports(
  onData: (items: DailyWorkReport[]) => void,
  onError: (err: Error) => void
): () => void {
  try {
    return subscribeTab('daily_work_reports', (rows) => {
      const items: DailyWorkReport[] = rows.map((d) => {
        const moveRaw = d.inventoryMovementType;
        const inventoryMovementType: InventoryMovementType | undefined =
          moveRaw === 'IN' || moveRaw === 'OUT' || moveRaw === 'NONE' ? moveRaw : undefined;

        return {
          id: d.id,
          workspaceId: d.workspaceId || EiSeedDefaults.SHARED_WORKSPACE_ID,
          userId: d.userId || '',
          reportCode: d.reportCode || '',
          workDate: d.workDate ? formatDisplayDate(d.workDate) : '',
          technicianName: d.technicianName || '',
          workPlacement: d.workPlacement || '',
          category: d.category || DailyReportCategory.DAILY_INSPECTION,
          equipmentName: d.equipmentName || '',
          workLocation: d.workLocation || '',
          activityDescription: d.activityDescription || '',
          startTime: d.startTime || '08.00',
          endTime: d.endTime || '09.00',
          workResult: d.workResult || '',
          status: d.status || DailyReportStatus.PROSES,
          issuesFound: d.issuesFound || '-',
          photoUris: parseJsonStringArray(d.photoUris),
          inventoryMovementType,
          inventoryFieldName: d.inventoryFieldName || undefined,
          inventoryItemNumber: d.inventoryItemNumber || undefined,
          inventoryItemName: d.inventoryItemName || undefined,
          inventoryQty: d.inventoryQty ? parseNum(d.inventoryQty, 0) : undefined,
          inventoryUnitPrice: d.inventoryUnitPrice ? parseNum(d.inventoryUnitPrice, 0) : undefined,
          inventoryTotalPrice: d.inventoryTotalPrice ? parseNum(d.inventoryTotalPrice, 0) : undefined,
          inventoryDestination: d.inventoryDestination || undefined,
          createdAt: d.createdAt || null,
          updatedAt: d.updatedAt || null,
        };
      });
      onData(EiSortHelpers.sortDailyWorkReports(items));
    });
  } catch (err) {
    onError(err instanceof Error ? err : new Error('Gagal membaca Daily Work Report.'));
    return () => {};
  }
}

export async function addDailyWorkReport(
  userId: string,
  params: {
    workDate: string;
    technicianName: string;
    workPlacement?: string;
    category: DailyReportCategory;
    equipmentName: string;
    workLocation: string;
    activityDescription: string;
    startTime: string;
    endTime: string;
    workResult: string;
    status: DailyReportStatus;
    issuesFound: string;
    nextCodeNumber: number;
    photoUris?: string[];
    inventoryMovementType?: 'NONE' | 'IN' | 'OUT';
    inventoryFieldName?: string;
    inventoryItemNumber?: string;
    inventoryItemName?: string;
    inventoryQty?: number;
    inventoryUnitPrice?: number;
    inventoryTotalPrice?: number;
    inventoryDestination?: string;
  }
): Promise<string> {
  const uid = requireUserId(userId);
  const fallbackDate = formatIndonesianDate(new Date());
  const cleanDate =
    (params.workDate ? formatDisplayDate(params.workDate) : '').slice(0, 40) || fallbackDate;
  const cleanTech = (sanitizePersonNameOnly(params.technicianName) || params.technicianName.trim()).slice(0, 80);
  const cleanEquip = params.equipmentName.trim().slice(0, 140);
  const cleanLocation = params.workLocation.trim().slice(0, 140);
  const cleanActivity = params.activityDescription.trim().slice(0, 1000);
  const cleanStart = (params.startTime || '').trim().slice(0, 20) || '08.00';
  const cleanEnd = (params.endTime || '').trim().slice(0, 20) || '09.00';
  const cleanResult = params.workResult.trim().slice(0, 500);
  const cleanIssues = (params.issuesFound || '').trim().slice(0, 500) || '-';
  const cleanPhotos = sanitizePhotoList(params.photoUris || []);
  if (!cleanTech) throw new Error('Nama teknisi wajib dipilih.');
  if (!cleanEquip) throw new Error('Nama equipment wajib diisi.');
  if (!cleanLocation) throw new Error('Lokasi pekerjaan wajib diisi.');
  if (!cleanActivity) throw new Error('Deskripsi aktivitas wajib diisi.');
  if (!cleanResult) throw new Error('Hasil pekerjaan wajib diisi.');

  const reportCode = `DWR-${String(params.nextCodeNumber).padStart(3, '0')}`.slice(0, 30);
  const cleanPlacement = normalizeWorkPlacement(params.workPlacement).slice(0, 100);
  const now = nowIsoString();

  const hasInvMove = Boolean(params.inventoryMovementType && params.inventoryMovementType !== 'NONE');
  const qty = hasInvMove ? Math.max(0, Number(params.inventoryQty) || 0) : '';
  const unitPrice = hasInvMove ? Math.max(0, Number(params.inventoryUnitPrice) || 0) : '';
  const totalPrice = hasInvMove
    ? Math.max(0, Number(params.inventoryTotalPrice) || Number(qty) * Number(unitPrice))
    : '';

  await mutateTab('daily_work_reports', (rows) => [
    ...rows,
    toSheetRow({
      id: generateRecordId('dwr'),
      workspaceId: EiSeedDefaults.SHARED_WORKSPACE_ID,
      userId: uid,
      reportCode,
      workDate: cleanDate,
      technicianName: cleanTech,
      workPlacement: cleanPlacement,
      category: params.category,
      equipmentName: cleanEquip,
      workLocation: cleanLocation,
      activityDescription: cleanActivity,
      startTime: cleanStart,
      endTime: cleanEnd,
      workResult: cleanResult,
      status: params.status,
      issuesFound: cleanIssues,
      photoUris: cleanPhotos,
      inventoryMovementType: hasInvMove ? params.inventoryMovementType : '',
      inventoryFieldName: hasInvMove ? (params.inventoryFieldName || '').trim().slice(0, 120) : '',
      inventoryItemNumber: hasInvMove ? (params.inventoryItemNumber || '').trim().slice(0, 80) : '',
      inventoryItemName: hasInvMove ? (params.inventoryItemName || '').trim().slice(0, 140) : '',
      inventoryQty: qty,
      inventoryUnitPrice: unitPrice,
      inventoryTotalPrice: totalPrice,
      inventoryDestination: hasInvMove ? (params.inventoryDestination || '').trim().slice(0, 120) : '',
      createdAt: now,
      updatedAt: now,
    }),
  ]);

  return reportCode;
}

export async function updateDailyWorkReport(
  userId: string,
  existingReport: DailyWorkReport,
  params: {
    workDate: string;
    technicianName: string;
    workPlacement?: string;
    category: DailyReportCategory;
    equipmentName: string;
    workLocation: string;
    activityDescription: string;
    startTime: string;
    endTime: string;
    workResult: string;
    status: DailyReportStatus;
    issuesFound: string;
    photoUris: string[];
    inventoryMovementType?: 'NONE' | 'IN' | 'OUT';
    inventoryFieldName?: string;
    inventoryItemNumber?: string;
    inventoryItemName?: string;
    inventoryQty?: number;
    inventoryUnitPrice?: number;
    inventoryTotalPrice?: number;
    inventoryDestination?: string;
  }
): Promise<void> {
  requireUserId(userId);
  if (!existingReport.id) throw new Error('ID laporan harian tidak valid.');

  const fallbackDate = formatIndonesianDate(new Date());
  const cleanDate =
    (params.workDate ? formatDisplayDate(params.workDate) : '').slice(0, 40) || fallbackDate;
  const cleanTech = (sanitizePersonNameOnly(params.technicianName) || params.technicianName.trim()).slice(0, 80);
  const cleanEquip = params.equipmentName.trim().slice(0, 140);
  const cleanLocation = params.workLocation.trim().slice(0, 140);
  const cleanActivity = params.activityDescription.trim().slice(0, 1000);
  const cleanStart = (params.startTime || '').trim().slice(0, 20) || '08.00';
  const cleanEnd = (params.endTime || '').trim().slice(0, 20) || '09.00';
  const cleanResult = params.workResult.trim().slice(0, 500);
  const cleanIssues = (params.issuesFound || '').trim().slice(0, 500) || '-';
  const cleanPhotos = sanitizePhotoList(params.photoUris);

  if (!cleanTech) throw new Error('Nama teknisi wajib dipilih.');
  if (!cleanEquip) throw new Error('Nama equipment wajib diisi.');
  if (!cleanLocation) throw new Error('Lokasi pekerjaan wajib diisi.');
  if (!cleanActivity) throw new Error('Deskripsi aktivitas wajib diisi.');
  if (!cleanResult) throw new Error('Hasil pekerjaan wajib diisi.');

  const now = nowIsoString();

  await mutateTab('daily_work_reports', (rows) =>
    rows.map((r) => {
      if (r.id !== existingReport.id) return r;
      const qty = Math.max(0, Number(params.inventoryQty) || 0);
      const unitPrice = Math.max(0, Number(params.inventoryUnitPrice) || 0);
      const totalPrice = Math.max(0, Number(params.inventoryTotalPrice) || qty * unitPrice);

      return {
        ...r,
        workDate: cleanDate,
        technicianName: cleanTech,
        workPlacement:
          params.workPlacement !== undefined
            ? normalizeWorkPlacement(params.workPlacement).slice(0, 100)
            : r.workPlacement || '',
        category: params.category,
        equipmentName: cleanEquip,
        workLocation: cleanLocation,
        activityDescription: cleanActivity,
        startTime: cleanStart,
        endTime: cleanEnd,
        workResult: cleanResult,
        status: params.status,
        issuesFound: cleanIssues,
        photoUris: JSON.stringify(cleanPhotos),
        ...(params.inventoryMovementType
          ? {
              inventoryMovementType: params.inventoryMovementType,
              inventoryFieldName: (params.inventoryFieldName || '').trim().slice(0, 120),
              inventoryItemNumber: (params.inventoryItemNumber || '').trim().slice(0, 80),
              inventoryItemName: (params.inventoryItemName || '').trim().slice(0, 140),
              inventoryQty: String(qty),
              inventoryUnitPrice: String(unitPrice),
              inventoryTotalPrice: String(totalPrice),
              inventoryDestination: (params.inventoryDestination || '').trim().slice(0, 120),
            }
          : {}),
        updatedAt: now,
      };
    })
  );
}

export async function updateDailyWorkReportPhotos(
  userId: string,
  reportId: string,
  photoUris: string[]
): Promise<void> {
  requireUserId(userId);
  if (!reportId) throw new Error('ID laporan harian tidak valid.');
  const cleanPhotos = sanitizePhotoList(photoUris);
  const now = nowIsoString();

  await mutateTab('daily_work_reports', (rows) =>
    rows.map((r) =>
      r.id === reportId
        ? { ...r, photoUris: JSON.stringify(cleanPhotos), updatedAt: now }
        : r
    )
  );
}

export async function cycleDailyWorkReportStatus(
  userId: string,
  report: DailyWorkReport
): Promise<DailyReportStatus> {
  requireUserId(userId);
  if (!report.id) throw new Error('ID laporan harian tidak valid.');
  const nextStatus = nextDailyReportStatus(parseDailyReportStatus(report.status));
  const now = nowIsoString();

  await mutateTab('daily_work_reports', (rows) =>
    rows.map((r) => (r.id === report.id ? { ...r, status: nextStatus, updatedAt: now } : r))
  );
  return nextStatus;
}

export async function deleteDailyWorkReport(userId: string, reportId: string): Promise<void> {
  requireUserId(userId);
  if (!reportId) throw new Error('ID laporan harian tidak valid.');
  await mutateTab('daily_work_reports', (rows) => rows.filter((r) => r.id !== reportId));
}
