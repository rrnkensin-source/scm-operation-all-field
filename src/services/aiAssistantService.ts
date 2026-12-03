import {
  computeInventoryStockSummaries,
  DailyReportCategory,
  DailyReportStatus,
  formatDisplayDate,
  formatWorkPlacementList,
  normalizeWorkPlacement,
  parseDailyReportStatus,
  parseFlexibleDate,
  parseScmJobStatus,
  parseWorkOrderStatus,
  parseWorkPlacementList,
  placementsIntersect,
  sanitizePersonNameOnly,
  ScmJobCategory,
  ScmJobStatus,
  WorkOrderCategory,
  WorkOrderStatus,
  type DailyWorkReport,
  type InventoryDestination,
  type InventoryField,
  type InventoryItem,
  type InventoryStockSummary,
  type InventoryTransaction,
  type ScmJob,
  type UnitStatusRecord,
  type WorkOrder,
} from '../models/eiModels';
import {
  type AiAssistantApiResponse,
  type AiChatMessage,
  type AiExecutedAction,
  type AiTaskSummaryItem,
  type AiToolCallDescriptor,
  type AiToolResultPayload,
  type AiWorkspaceSnapshot,
} from '../types/aiAssistant';
import { matchesSmartSearch } from '../utils/voiceSearch';
import { refreshSheetsSessionOnGestureIfNeeded } from './authService';
import { addDailyWorkReport } from './dailyWorkReportService';
import { addInventoryTransactionsBatch } from './inventoryService';
import { addScmJob } from './scmJobService';
import { addWorkOrder } from './workOrderService';

export interface AiWorkspaceRuntimeContext {
  userId: string;
  displayName: string;
  jobTitle: string;
  region: string;
  userWorkPlacement: string;
  userPlacementList: string[];
  hasFullPlacement: boolean;
  canEditActivity: boolean;
  canEditInventory: boolean;
  allPlacements: string[];
  workOrders: WorkOrder[];
  dailyWorkReports: DailyWorkReport[];
  scmJobs: ScmJob[];
  inventoryFields: InventoryField[];
  inventoryItems: InventoryItem[];
  inventoryTransactions: InventoryTransaction[];
  inventoryDestinations: InventoryDestination[];
  unitStatuses: UnitStatusRecord[];
  nextWoCodeNumber: number;
  nextDwrCodeNumber: number;
  nextScmCodeNumber: number;
  onToast?: (msg: string) => void;
}

function getWibNow(): { date: Date; dateStr: string; timeStr: string; greeting: 'pagi' | 'siang' | 'sore' | 'malam' } {
  const now = new Date();
  const wibOffsetMs = 7 * 60 * 60 * 1000;
  const localOffsetMs = now.getTimezoneOffset() * 60 * 1000;
  const wibDate = new Date(now.getTime() + localOffsetMs + wibOffsetMs);

  const hour = wibDate.getHours();
  const minute = wibDate.getMinutes();
  let greeting: 'pagi' | 'siang' | 'sore' | 'malam' = 'pagi';
  if (hour >= 4 && hour < 11) greeting = 'pagi';
  else if (hour >= 11 && hour < 15) greeting = 'siang';
  else if (hour >= 15 && hour < 19) greeting = 'sore';
  else greeting = 'malam';

  return {
    date: wibDate,
    dateStr: formatDisplayDate(wibDate),
    timeStr: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')} WIB`,
    greeting,
  };
}

function isSameCalendarDay(rawDate: string | undefined, refDate: Date): boolean {
  const parsed = parseFlexibleDate(rawDate);
  if (!parsed) return false;
  return (
    parsed.getFullYear() === refDate.getFullYear() &&
    parsed.getMonth() === refDate.getMonth() &&
    parsed.getDate() === refDate.getDate()
  );
}

function isTaskOpenOrProgress(status: string): boolean {
  const clean = (status || '').trim().toLowerCase();
  return clean === 'open' || clean === 'in progress' || clean === 'progress' || clean === 'proses';
}

function collectAllTasks(ctx: AiWorkspaceRuntimeContext): AiTaskSummaryItem[] {
  const items: AiTaskSummaryItem[] = [];

  for (const wo of ctx.workOrders) {
    items.push({
      code: wo.woCode || 'WO',
      kind: 'EII_WO',
      title: `${wo.equipmentTag} (${wo.category})`,
      category: wo.category,
      pic: wo.technician,
      placement: wo.workPlacement || '-',
      date: wo.reportDate,
      status: parseWorkOrderStatus(wo.status),
      description: wo.description,
    });
  }

  for (const rep of ctx.dailyWorkReports) {
    items.push({
      code: rep.reportCode || 'DWR',
      kind: 'DAILY_REPORT',
      title: `${rep.equipmentName} — ${rep.workLocation || rep.category}`,
      category: rep.category,
      pic: rep.technicianName,
      placement: rep.workPlacement || rep.inventoryFieldName || '-',
      date: rep.workDate,
      status: parseDailyReportStatus(rep.status),
      description: rep.activityDescription,
    });
  }

  for (const scm of ctx.scmJobs) {
    items.push({
      code: scm.jobCode || 'SCM',
      kind: 'SCM_JOB',
      title: scm.title,
      category: scm.category,
      pic: scm.picName,
      placement: scm.workPlacement || scm.destinationOrVendor || '-',
      date: scm.jobDate,
      status: parseScmJobStatus(scm.status),
      description: scm.description,
    });
  }

  return items;
}

export function buildWorkspaceSnapshot(ctx: AiWorkspaceRuntimeContext): AiWorkspaceSnapshot {
  const wib = getWibNow();
  const summaries = computeInventoryStockSummaries(ctx.inventoryItems, ctx.inventoryTransactions);
  const allTasks = collectAllTasks(ctx);
  const activeOrToday = allTasks
    .filter((t) => isTaskOpenOrProgress(t.status) || isSameCalendarDay(t.date, wib.date))
    .slice(0, 60);

  const destinationSet = new Set<string>();
  ctx.inventoryDestinations.forEach((d) => {
    if (d.name.trim()) destinationSet.add(d.name.trim());
  });
  ctx.unitStatuses.forEach((u) => {
    const num = (u.unitNumber || '').trim();
    if (num) destinationSet.add(num.toLowerCase().startsWith('unit') ? num : `Unit ${num}`);
  });

  const fieldNames = Array.from(
    new Set(
      [
        ...ctx.inventoryFields.map((f) => f.name.trim()),
        ...ctx.userPlacementList,
      ].filter(Boolean)
    )
  );

  return {
    currentDate: wib.dateStr,
    currentTimeWib: wib.timeStr,
    greetingTimeOfDay: wib.greeting,
    user: {
      displayName: ctx.displayName,
      jobTitle: ctx.jobTitle,
      region: ctx.region,
      workPlacement: ctx.userWorkPlacement,
      allowedPlacements: ctx.hasFullPlacement ? ctx.allPlacements : ctx.userPlacementList,
      canEditActivity: ctx.canEditActivity,
      canEditInventory: ctx.canEditInventory,
    },
    availableFields: fieldNames,
    availableDestinations: Array.from(destinationSet).slice(0, 50),
    todayTasksSummary: activeOrToday,
    inventorySummary: summaries.slice(0, 120).map((s) => ({
      itemId: s.item.id,
      itemNumber: s.itemNumber,
      itemName: s.itemName,
      fieldName: s.fieldName,
      unit: (s.item.unit || 'ea').trim() || 'ea',
      sisaStock: s.sisaStock,
      unitPrice: s.unitPrice,
    })),
  };
}

function resolveUserPlacementInput(rawPlacement: unknown, ctx: AiWorkspaceRuntimeContext): string {
  const allowedPool = ctx.hasFullPlacement
    ? ctx.allPlacements
    : ctx.userPlacementList.length > 0
      ? ctx.userPlacementList
      : ctx.allPlacements;

  const fallback = formatWorkPlacementList(
    ctx.userPlacementList.length > 0 ? ctx.userPlacementList : allowedPool.slice(0, 1)
  );

  const requestedStr = typeof rawPlacement === 'string' ? rawPlacement.trim() : '';
  if (!requestedStr) return fallback || ctx.userWorkPlacement || 'Head Office';

  const parsedReq = parseWorkPlacementList(requestedStr);
  if (ctx.hasFullPlacement) {
    return normalizeWorkPlacement(requestedStr) || fallback;
  }

  const valid = parsedReq.filter((p) => placementsIntersect(ctx.userWorkPlacement, p));
  if (valid.length > 0) {
    return formatWorkPlacementList(valid);
  }
  return fallback || ctx.userWorkPlacement;
}

function resolveDailyReportCategory(raw?: unknown): DailyReportCategory {
  const clean = String(raw || '').trim().toLowerCase();
  if (!clean) return DailyReportCategory.DAILY_INSPECTION;
  const exact = Object.values(DailyReportCategory).find((v) => v.toLowerCase() === clean);
  if (exact) return exact;
  if (clean.includes('preventive') || clean === 'pm') return DailyReportCategory.PREVENTIVE_MAINTENANCE;
  if (clean.includes('corrective') || clean === 'cm') return DailyReportCategory.CORRECTIVE_MAINTENANCE;
  if (clean.includes('breakdown')) return DailyReportCategory.BREAKDOWN;
  if (clean.includes('kalibrasi') || clean.includes('calibr')) return DailyReportCategory.CALIBRATION;
  if (clean.includes('trouble')) return DailyReportCategory.TROUBLESHOOTING;
  if (clean.includes('instal')) return DailyReportCategory.INSTALLATION;
  if (clean.includes('modif')) return DailyReportCategory.MODIFICATION;
  if (clean.includes('meeting') || clean.includes('rapat')) return DailyReportCategory.MEETING;
  if (clean.includes('izin') || clean.includes('permit')) return DailyReportCategory.IZIN_KERJA;
  if (clean.includes('kirim')) return DailyReportCategory.PENGIRIMAN;
  if (clean.includes('pr') || clean.includes('purchase')) return DailyReportCategory.PURCHASE_REQUEST;
  if (clean.includes('other') || clean.includes('lain')) return DailyReportCategory.OTHER_ACTIVITY;
  return DailyReportCategory.DAILY_INSPECTION;
}

function resolveDailyReportStatus(raw?: unknown): DailyReportStatus {
  const clean = String(raw || '').trim().toLowerCase();
  if (clean === 'done' || clean === 'selesai' || clean === 'complete' || clean === 'completed') {
    return DailyReportStatus.SELESAI;
  }
  if (clean === 'open' || clean === 'baru') {
    return DailyReportStatus.OPEN;
  }
  return DailyReportStatus.PROSES;
}

function resolveWorkOrderCategory(raw?: unknown): WorkOrderCategory {
  const clean = String(raw || '').trim().toLowerCase();
  if (!clean) return WorkOrderCategory.PM;
  const exact = Object.values(WorkOrderCategory).find((v) => v.toLowerCase() === clean);
  if (exact) return exact;
  if (clean.includes('preventive') || clean === 'pm') return WorkOrderCategory.PM;
  if (clean.includes('corrective') || clean === 'cm') return WorkOrderCategory.CM;
  if (clean.includes('breakdown')) return WorkOrderCategory.BREAKDOWN;
  if (clean.includes('persiapan')) return WorkOrderCategory.PERSIAPAN;
  if (clean.includes('beli') || clean.includes('purchase')) return WorkOrderCategory.PEMBELIAN;
  if (clean.includes('function') || clean.includes('test')) return WorkOrderCategory.FUNCTION_TEST;
  if (clean.includes('instal')) return WorkOrderCategory.INSTALASI;
  if (clean.includes('meeting')) return WorkOrderCategory.MEETING;
  if (clean.includes('izin')) return WorkOrderCategory.IZIN_KERJA;
  return WorkOrderCategory.OTHER;
}

function resolveWorkOrderStatus(raw?: unknown): WorkOrderStatus {
  const clean = String(raw || '').trim().toLowerCase();
  if (clean === 'done' || clean === 'selesai' || clean === 'completed') return WorkOrderStatus.DONE;
  if (clean === 'open' || clean === 'baru') return WorkOrderStatus.OPEN;
  return WorkOrderStatus.IN_PROGRESS;
}

function resolveScmCategory(raw?: unknown): ScmJobCategory {
  const clean = String(raw || '').trim().toLowerCase();
  if (!clean) return ScmJobCategory.PURCHASE_REQUEST;
  const exact = Object.values(ScmJobCategory).find((v) => v.toLowerCase() === clean);
  if (exact) return exact;
  if (clean.includes('kirim')) return ScmJobCategory.PENGIRIMAN_BARANG;
  if (clean.includes('terima')) return ScmJobCategory.PENERIMAAN_MATERIAL;
  if (clean.includes('warehouse') || clean.includes('stok') || clean.includes('stock')) {
    return ScmJobCategory.WAREHOUSE_LOGISTIK;
  }
  if (clean === 'mob' || clean.includes('mobilisasi')) return ScmJobCategory.MOB;
  if (clean === 'demob') return ScmJobCategory.DEMOB;
  if (clean.includes('plan')) return ScmJobCategory.PLAN;
  if (clean.includes('forecast')) return ScmJobCategory.FORECAST;
  if (clean.includes('meeting')) return ScmJobCategory.MEETING;
  if (clean.includes('instal')) return ScmJobCategory.INSTALASI;
  if (clean.includes('izin')) return ScmJobCategory.IZIN_KERJA;
  if (clean.includes('lift')) return ScmJobCategory.LIFTING;
  if (clean.includes('dok')) return ScmJobCategory.DOKUMEN;
  return ScmJobCategory.PURCHASE_REQUEST;
}

function resolveScmStatus(raw?: unknown): ScmJobStatus {
  const clean = String(raw || '').trim().toLowerCase();
  if (clean === 'done' || clean === 'selesai' || clean === 'completed') return ScmJobStatus.SELESAI;
  if (clean === 'open' || clean === 'baru') return ScmJobStatus.OPEN;
  return ScmJobStatus.PROSES;
}

function findMatchingInventorySummaries(
  summaries: InventoryStockSummary[],
  query: string,
  fieldFilter?: string
): InventoryStockSummary[] {
  const cleanField = (fieldFilter || '').trim().toLowerCase();
  const fieldFiltered = cleanField
    ? summaries.filter(
        (s) =>
          s.fieldName.toLowerCase() === cleanField ||
          s.fieldName.toLowerCase().includes(cleanField)
      )
    : summaries;

  const q = query.trim();
  if (!q) return fieldFiltered;

  const exactNameOrCode = fieldFiltered.filter(
    (s) =>
      s.itemName.trim().toLowerCase() === q.toLowerCase() ||
      s.itemNumber.trim().toLowerCase() === q.toLowerCase()
  );
  if (exactNameOrCode.length > 0) return exactNameOrCode;

  const directMatches = fieldFiltered.filter((s) =>
    matchesSmartSearch(q, s.itemName, s.itemNumber, s.fieldName)
  );
  if (directMatches.length > 0) return directMatches;

  // Support compound queries like "coil dan busi" or "coil, busi" in a single lookup
  const subQueries = q
    .split(/\s*(?:,|\bdan\b|\&|\/|\+)\s*/i)
    .map((part) => part.trim())
    .filter((part) => part.length >= 2);
  if (subQueries.length > 1) {
    const seenIds = new Set<string>();
    const combined: InventoryStockSummary[] = [];
    for (const sub of subQueries) {
      for (const item of fieldFiltered) {
        if (seenIds.has(item.item.id)) continue;
        if (matchesSmartSearch(sub, item.itemName, item.itemNumber, item.fieldName)) {
          seenIds.add(item.item.id);
          combined.push(item);
        }
      }
    }
    if (combined.length > 0) return combined;
  }

  return [];
}

function resolveDestinationLabel(rawDest: string, ctx: AiWorkspaceRuntimeContext): string {
  const clean = rawDest.trim();
  if (!clean) return '';
  const lower = clean.toLowerCase();
  const compact = lower.replace(/[^a-z0-9]/g, '');

  const exactDest = ctx.inventoryDestinations.find((d) => d.name.trim().toLowerCase() === lower);
  if (exactDest) return exactDest.name.trim();

  const partialDest = ctx.inventoryDestinations.find((d) => {
    const dComp = d.name.toLowerCase().replace(/[^a-z0-9]/g, '');
    return dComp === compact || dComp.includes(compact) || compact.includes(dComp);
  });
  if (partialDest) return partialDest.name.trim();

  const matchedUnit = ctx.unitStatuses.find((u) => {
    const uComp = (u.unitNumber || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    return uComp && (uComp === compact || compact.includes(uComp) || uComp.includes(compact));
  });
  if (matchedUnit) {
    const num = matchedUnit.unitNumber.trim();
    return num.toLowerCase().startsWith('unit') ? num : `Unit ${num}`;
  }

  return clean;
}

async function executeSingleToolCall(
  call: AiToolCallDescriptor,
  ctx: AiWorkspaceRuntimeContext,
  codeCounters: { wo: number; dwr: number; scm: number }
): Promise<{ result: Record<string, unknown>; action?: AiExecutedAction }> {
  const name = call.name;
  const args = call.args || {};
  const wib = getWibNow();

  if (name === 'get_my_tasks') {
    const scope = typeof args.scope === 'string' ? args.scope : 'today';
    const includeCompleted = Boolean(args.include_completed);
    const userFirstKey = sanitizePersonNameOnly(ctx.displayName).toLowerCase();

    const allTasks = collectAllTasks(ctx);
    const matchesMine = (pic: string) => {
      const pKey = sanitizePersonNameOnly(pic).toLowerCase();
      if (!userFirstKey || !pKey) return false;
      return pKey === userFirstKey || pKey.includes(userFirstKey) || userFirstKey.includes(pKey);
    };

    const filtered = allTasks.filter((t) => {
      if (!includeCompleted && !isTaskOpenOrProgress(t.status)) {
        if (!(scope === 'today' && isSameCalendarDay(t.date, wib.date))) {
          return false;
        }
      }
      if (scope === 'today') {
        return isTaskOpenOrProgress(t.status) || isSameCalendarDay(t.date, wib.date);
      }
      return true;
    });

    const myTasks = filtered.filter((t) => matchesMine(t.pic));
    const fieldTasks = filtered.filter((t) => !matchesMine(t.pic));

    return {
      result: {
        currentDate: wib.dateStr,
        greetingTimeOfDay: wib.greeting,
        userName: ctx.displayName,
        workPlacement: ctx.userWorkPlacement,
        myTasksCount: myTasks.length,
        myTasks: myTasks.slice(0, 20),
        teamFieldTasksCount: fieldTasks.length,
        teamFieldTasks: fieldTasks.slice(0, 20),
        note: 'Daftar pekerjaan lengkap sudah tersedia di sini. Segera jawab pengguna secara langsung dan jangan memanggil get_my_tasks ulang.',
      },
    };
  }

  if (name === 'check_inventory_stock') {
    const query = typeof args.query === 'string' ? args.query.trim() : '';
    const fieldName = typeof args.fieldName === 'string' ? args.fieldName.trim() : '';
    const summaries = computeInventoryStockSummaries(ctx.inventoryItems, ctx.inventoryTransactions);
    const matched = findMatchingInventorySummaries(summaries, query, fieldName);

    return {
      result: {
        query,
        fieldFilter: fieldName || 'Semua penempatan akses pengguna',
        matchCount: matched.length,
        items: matched.slice(0, 25).map((s) => ({
          itemId: s.item.id,
          itemNumber: s.itemNumber,
          itemName: s.itemName,
          fieldName: s.fieldName,
          unit: (s.item.unit || 'ea').trim() || 'ea',
          stockAwal: s.stockAwal,
          totalIn: s.totalIn,
          totalOut: s.totalOut,
          sisaStock: s.sisaStock,
        })),
        note:
          matched.length === 0
            ? 'Barang tidak ditemukan pada daftar stok. Sampaikan hasil ini secara jujur kepada pengguna tanpa mengulang pencarian yang sama.'
            : 'Hasil stok sudah tersedia. Langsung jawab pengguna dengan rincian stok yang ditemukan.',
      },
    };
  }

  if (name === 'create_daily_work_report') {
    if (!ctx.canEditActivity) {
      return {
        result: {
          success: false,
          error: 'Akun Anda tidak memiliki otorisasi untuk membuat atau mengedit Laporan Kerja Harian.',
        },
        action: {
          id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          type: 'DAILY_REPORT',
          title: 'Izin Ditolak',
          detail: 'Akun ini tidak memiliki izin Tambah/Edit aktivitas.',
          status: 'blocked',
        },
      };
    }

    const equipmentName = String(args.equipmentName || '').trim();
    const activityDescription = String(args.activityDescription || '').trim();
    const workResult = String(args.workResult || '').trim();
    const workPlacement = resolveUserPlacementInput(args.workPlacement, ctx);
    const workLocation = String(args.workLocation || '').trim() || workPlacement || 'Area Field';
    const technicianName = String(args.technicianName || '').trim() || ctx.displayName;
    const category = resolveDailyReportCategory(args.category);
    const status = resolveDailyReportStatus(args.status);
    const workDate = String(args.workDate || '').trim() || wib.dateStr;
    const startTime = String(args.startTime || '').trim() || '08.00';
    const endTime = String(args.endTime || '').trim() || '12.00';
    const issuesFound = String(args.issuesFound || '').trim() || '-';

    if (!equipmentName || !activityDescription || !workResult) {
      return {
        result: {
          success: false,
          error: 'Equipment, rincian aktivitas, dan hasil pekerjaan harus terisi sebelum menyimpan laporan.',
        },
      };
    }

    try {
      if (typeof navigator === 'undefined' || navigator.onLine) {
        await refreshSheetsSessionOnGestureIfNeeded(false);
      }
      const assignedCodeNum = codeCounters.dwr;
      codeCounters.dwr += 1;

      const reportCode = await addDailyWorkReport(ctx.userId, {
        workDate,
        technicianName,
        workPlacement,
        category,
        equipmentName,
        workLocation,
        activityDescription,
        startTime,
        endTime,
        workResult,
        status,
        issuesFound,
        nextCodeNumber: assignedCodeNum,
      });

      ctx.onToast?.(`AI menyimpan Laporan Harian ${reportCode} ke Google Sheets.`);

      return {
        result: {
          success: true,
          reportCode,
          workDate,
          technicianName,
          workPlacement,
          category,
          equipmentName,
          workLocation,
          status,
        },
        action: {
          id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          type: 'DAILY_REPORT',
          title: `Laporan Harian ${reportCode} (${status})`,
          detail: `${equipmentName} • ${workPlacement} • ${technicianName}`,
          status: 'success',
        },
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menyimpan laporan harian.';
      return {
        result: { success: false, error: msg },
        action: {
          id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          type: 'DAILY_REPORT',
          title: 'Gagal Simpan Laporan Harian',
          detail: msg,
          status: 'error',
        },
      };
    }
  }

  if (name === 'create_work_order') {
    if (!ctx.canEditActivity) {
      return {
        result: {
          success: false,
          error: 'Akun Anda tidak memiliki otorisasi untuk membuat Work Order EII.',
        },
        action: {
          id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          type: 'WORK_ORDER',
          title: 'Izin Ditolak',
          detail: 'Akun ini tidak memiliki izin Tambah/Edit Work Order.',
          status: 'blocked',
        },
      };
    }

    const equipmentTag = String(args.equipmentTag || '').trim();
    const description = String(args.description || '').trim();
    const technician = String(args.technician || '').trim() || ctx.displayName;
    const workPlacement = resolveUserPlacementInput(args.workPlacement, ctx);
    const category = resolveWorkOrderCategory(args.category);
    const status = resolveWorkOrderStatus(args.status);
    const reportDate = String(args.reportDate || '').trim() || wib.dateStr;

    if (!equipmentTag || !description) {
      return {
        result: { success: false, error: 'Tag equipment dan deskripsi pekerjaan wajib diisi.' },
      };
    }

    try {
      if (typeof navigator === 'undefined' || navigator.onLine) {
        await refreshSheetsSessionOnGestureIfNeeded(false);
      }
      const assignedNum = codeCounters.wo;
      codeCounters.wo += 1;
      const woCode = `WO-${String(assignedNum).padStart(3, '0')}`;

      await addWorkOrder(ctx.userId, {
        category,
        equipmentTag,
        technician,
        workPlacement,
        description,
        status,
        reportDate,
        nextCodeNumber: assignedNum,
      });

      ctx.onToast?.(`AI membuat Work Order ${woCode} ke Google Sheets.`);

      return {
        result: {
          success: true,
          woCode,
          equipmentTag,
          category,
          status,
          workPlacement,
          technician,
        },
        action: {
          id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          type: 'WORK_ORDER',
          title: `Work Order ${woCode} (${status})`,
          detail: `${equipmentTag} • ${workPlacement}`,
          status: 'success',
        },
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menyimpan Work Order.';
      return {
        result: { success: false, error: msg },
        action: {
          id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          type: 'WORK_ORDER',
          title: 'Gagal Buat Work Order',
          detail: msg,
          status: 'error',
        },
      };
    }
  }

  if (name === 'create_scm_job') {
    if (!ctx.canEditActivity) {
      return {
        result: {
          success: false,
          error: 'Akun Anda tidak memiliki otorisasi untuk membuat Job SCM.',
        },
        action: {
          id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          type: 'SCM_JOB',
          title: 'Izin Ditolak',
          detail: 'Akun ini tidak memiliki izin Tambah/Edit Job SCM.',
          status: 'blocked',
        },
      };
    }

    const title = String(args.title || '').trim();
    const description = String(args.description || '').trim();
    const referenceNumber = String(args.referenceNumber || '').trim() || '-';
    const picName = String(args.picName || '').trim() || ctx.displayName;
    const workPlacement = resolveUserPlacementInput(args.workPlacement, ctx);
    const destinationOrVendor = String(args.destinationOrVendor || '').trim() || workPlacement;
    const category = resolveScmCategory(args.category);
    const status = resolveScmStatus(args.status);
    const jobDate = String(args.jobDate || '').trim() || wib.dateStr;

    if (!title || !description) {
      return {
        result: { success: false, error: 'Judul dan rincian job SCM wajib diisi.' },
      };
    }

    try {
      if (typeof navigator === 'undefined' || navigator.onLine) {
        await refreshSheetsSessionOnGestureIfNeeded(false);
      }
      const assignedNum = codeCounters.scm;
      codeCounters.scm += 1;
      const jobCode = `SCM-${String(assignedNum).padStart(3, '0')}`;

      await addScmJob(ctx.userId, {
        category,
        title,
        referenceNumber,
        picName,
        destinationOrVendor,
        workPlacement,
        description,
        status,
        jobDate,
        nextCodeNumber: assignedNum,
      });

      ctx.onToast?.(`AI membuat Job SCM ${jobCode} ke Google Sheets.`);

      return {
        result: {
          success: true,
          jobCode,
          title,
          category,
          status,
          workPlacement,
          picName,
        },
        action: {
          id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          type: 'SCM_JOB',
          title: `Job SCM ${jobCode} (${status})`,
          detail: `${title} • ${workPlacement}`,
          status: 'success',
        },
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menyimpan Job SCM.';
      return {
        result: { success: false, error: msg },
        action: {
          id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          type: 'SCM_JOB',
          title: 'Gagal Buat Job SCM',
          detail: msg,
          status: 'error',
        },
      };
    }
  }

  if (name === 'record_inventory_movement') {
    if (!ctx.canEditInventory) {
      return {
        result: {
          success: false,
          error: 'Akun Anda tidak memiliki otorisasi untuk mencatat transaksi Barang Masuk / Keluar.',
        },
        action: {
          id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          type: 'INVENTORY_MOVEMENT',
          title: 'Izin Ditolak',
          detail: 'Akun ini tidak memiliki izin mencatat transaksi Inventory.',
          status: 'blocked',
        },
      };
    }

    const rawTxType = String(args.txType || 'OUT').trim().toUpperCase();
    const txType: 'IN' | 'OUT' = rawTxType === 'IN' ? 'IN' : 'OUT';
    const rawDest = String(args.destination || '').trim();
    const defaultFieldArg = String(args.fieldName || '').trim();
    const txDate = String(args.txDate || '').trim() || wib.dateStr;
    const notes = String(args.notes || '').trim() || 'Dicatat via SINERCO AI ASSISTANT';
    const rawLines = Array.isArray(args.lines) ? args.lines : [];

    const destination =
      txType === 'OUT'
        ? resolveDestinationLabel(rawDest, ctx)
        : resolveDestinationLabel(rawDest || 'Warehouse Pusat', ctx);

    if (txType === 'OUT' && !destination) {
      return {
        result: {
          success: false,
          error: 'Tujuan pemakaian unit/MP wajib disebutkan untuk transaksi Barang Keluar.',
        },
      };
    }

    if (rawLines.length === 0) {
      return {
        result: {
          success: false,
          error: 'Daftar barang dan jumlahnya belum disebutkan.',
        },
      };
    }

    const summaries = computeInventoryStockSummaries(ctx.inventoryItems, ctx.inventoryTransactions);
    const resolvedGroups = new Map<
      string,
      {
        fieldId: string;
        fieldName: string;
        lines: Array<{
          itemId: string;
          itemNumber: string;
          itemName: string;
          quantity: number;
          unit: string;
          unitPrice: number;
          qrCode?: string;
        }>;
      }
    >();

    const unresolvedErrors: string[] = [];

    for (const lineObj of rawLines) {
      const l = (lineObj && typeof lineObj === 'object' ? lineObj : {}) as Record<string, unknown>;
      const itemQuery = String(l.itemQuery || '').trim();
      const qty = Math.max(0, Number(l.quantity) || 0);
      const preferredField = String(l.fieldName || defaultFieldArg || '').trim();

      if (!itemQuery || qty <= 0) {
        unresolvedErrors.push(`Item "${itemQuery || '?'}" memiliki jumlah tidak valid (${qty}).`);
        continue;
      }

      const candidates = findMatchingInventorySummaries(summaries, itemQuery, preferredField);
      if (candidates.length === 0) {
        unresolvedErrors.push(
          `Barang "${itemQuery}" tidak ditemukan di database inventory penempatan Anda.`
        );
        continue;
      }

      // Prefer candidate in user's first placement and with enough stock for OUT
      const primaryPlacementLower = (ctx.userPlacementList[0] || '').toLowerCase();
      const sortedCandidates = [...candidates].sort((a, b) => {
        if (txType === 'OUT') {
          const aEnough = a.sisaStock >= qty ? 1 : 0;
          const bEnough = b.sisaStock >= qty ? 1 : 0;
          if (aEnough !== bEnough) return bEnough - aEnough;
        }
        const aPrimary = a.fieldName.toLowerCase() === primaryPlacementLower ? 1 : 0;
        const bPrimary = b.fieldName.toLowerCase() === primaryPlacementLower ? 1 : 0;
        if (aPrimary !== bPrimary) return bPrimary - aPrimary;
        return b.sisaStock - a.sisaStock;
      });

      const chosen = sortedCandidates[0];

      if (txType === 'OUT' && chosen.sisaStock < qty) {
        unresolvedErrors.push(
          `Stok "${chosen.itemName}" di Field ${chosen.fieldName} hanya tersisa ${chosen.sisaStock} ${chosen.item.unit || 'pcs'}, tidak cukup untuk pengeluaran ${qty}.`
        );
        continue;
      }

      const fKey = chosen.fieldName.trim().toLowerCase();
      let group = resolvedGroups.get(fKey);
      if (!group) {
        const matchedFieldObj = ctx.inventoryFields.find(
          (f) => f.name.trim().toLowerCase() === fKey
        );
        group = {
          fieldId:
            (matchedFieldObj && !matchedFieldObj.id.startsWith('placement_')
              ? matchedFieldObj.id
              : chosen.item.fieldId) || '',
          fieldName: chosen.fieldName,
          lines: [],
        };
        resolvedGroups.set(fKey, group);
      }

      group.lines.push({
        itemId: chosen.item.id,
        itemNumber: chosen.itemNumber,
        itemName: chosen.itemName,
        quantity: qty,
        unit: (chosen.item.unit || 'pcs').trim() || 'pcs',
        unitPrice: chosen.unitPrice,
        qrCode: chosen.item.qrCode,
      });
    }

    if (unresolvedErrors.length > 0) {
      return {
        result: {
          success: false,
          error: unresolvedErrors.join(' '),
        },
        action: {
          id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          type: 'INVENTORY_MOVEMENT',
          title: txType === 'OUT' ? 'Barang Keluar Dibatalkan' : 'Barang Masuk Dibatalkan',
          detail: unresolvedErrors.join(' '),
          status: 'error',
        },
      };
    }

    try {
      if (typeof navigator === 'undefined' || navigator.onLine) {
        await refreshSheetsSessionOnGestureIfNeeded(false);
      }

      const recordedItems: Array<{
        fieldName: string;
        itemNumber: string;
        itemName: string;
        quantity: number;
        unit: string;
      }> = [];

      for (const group of resolvedGroups.values()) {
        await addInventoryTransactionsBatch(ctx.userId, {
          txType,
          fieldId: group.fieldId,
          fieldName: group.fieldName,
          destination,
          picName: ctx.displayName,
          txDate,
          notes,
          lines: group.lines,
        });
        for (const l of group.lines) {
          recordedItems.push({
            fieldName: group.fieldName,
            itemNumber: l.itemNumber,
            itemName: l.itemName,
            quantity: l.quantity,
            unit: l.unit,
          });
        }
      }

      const summaryDetail = recordedItems
        .map((r) => `${r.itemName} (${r.quantity} ${r.unit})`)
        .join(', ');

      ctx.onToast?.(
        `AI mencatat ${recordedItems.length} barang ${txType === 'OUT' ? 'Keluar' : 'Masuk'} (${destination}) ke Google Sheets.`
      );

      return {
        result: {
          success: true,
          txType,
          destination,
          txDate,
          picName: ctx.displayName,
          recordedItems,
        },
        action: {
          id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          type: 'INVENTORY_MOVEMENT',
          title:
            txType === 'OUT'
              ? `Barang Keluar -> ${destination}`
              : `Barang Masuk <- ${destination}`,
          detail: summaryDetail,
          status: 'success',
        },
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal mencatat transaksi inventory.';
      return {
        result: { success: false, error: msg },
        action: {
          id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          type: 'INVENTORY_MOVEMENT',
          title: 'Gagal Catat Transaksi Inventory',
          detail: msg,
          status: 'error',
        },
      };
    }
  }

  return {
    result: {
      success: false,
      error: `Aksi "${name}" tidak diizinkan atau tidak tersedia.`,
    },
  };
}

function buildFallbackReplyFromToolResults(
  lastToolResults: AiToolResultPayload[],
  collectedActions: AiExecutedAction[],
  ctx: AiWorkspaceRuntimeContext
): string {
  if (collectedActions.length > 0) {
    const summary = collectedActions.map((a) => `${a.title}: ${a.detail}`).join('. ');
    return `Perintah Anda sudah diproses ke sistem. ${summary}`;
  }

  const lines: string[] = [];
  for (const tr of lastToolResults) {
    const res = tr.response || {};
    if (tr.name === 'get_my_tasks') {
      const myTasks = Array.isArray(res.myTasks) ? (res.myTasks as Array<Record<string, unknown>>) : [];
      const teamTasks = Array.isArray(res.teamFieldTasks)
        ? (res.teamFieldTasks as Array<Record<string, unknown>>)
        : [];
      if (myTasks.length === 0 && teamTasks.length === 0) {
        lines.push(
          `Saat ini belum ada pekerjaan Open/Progress atau jadwal hari ini atas nama ${ctx.displayName} di area ${ctx.userWorkPlacement || 'Anda'}.`
        );
      } else {
        if (myTasks.length > 0) {
          const list = myTasks
            .slice(0, 5)
            .map((t) => `${String(t.code || '')} ${String(t.title || '')} (${String(t.status || '')})`)
            .join('; ');
          lines.push(`Pekerjaan Anda (${myTasks.length}): ${list}.`);
        }
        if (teamTasks.length > 0) {
          lines.push(`Selain itu terdapat ${teamTasks.length} aktivitas tim aktif di penempatan Anda.`);
        }
      }
    } else if (tr.name === 'check_inventory_stock') {
      const query = String(res.query || '').trim();
      const items = Array.isArray(res.items) ? (res.items as Array<Record<string, unknown>>) : [];
      if (items.length === 0) {
        lines.push(`Stok untuk "${query || 'barang tersebut'}" tidak ditemukan pada database penempatan Anda.`);
      } else {
        const list = items
          .slice(0, 5)
          .map(
            (it) =>
              `${String(it.itemName || '')} di ${String(it.fieldName || '')}: ${String(it.sisaStock ?? 0)} ${String(it.unit || 'pcs')}`
          )
          .join('; ');
        lines.push(`Hasil cek stok: ${list}.`);
      }
    } else if (typeof res.error === 'string' && res.error.trim()) {
      lines.push(res.error.trim());
    }
  }

  if (lines.length > 0) {
    return lines.join(' ');
  }

  return 'Maaf, permintaan belum dapat diselesaikan dengan jelas. Coba sebutkan detail pekerjaan atau nama barang secara spesifik.';
}

export function getAiApiUrl(apiPath: string): string {
  const cleanPath = apiPath.startsWith('/') ? apiPath : `/${apiPath}`;
  const rawBase =
    typeof import.meta !== 'undefined' &&
    import.meta.env &&
    typeof import.meta.env.VITE_AI_API_BASE_URL === 'string'
      ? import.meta.env.VITE_AI_API_BASE_URL.trim().replace(/\/+$/, '')
      : '';
  return rawBase ? `${rawBase}${cleanPath}` : cleanPath;
}

export async function runAiAssistantConversationTurn(
  history: AiChatMessage[],
  ctx: AiWorkspaceRuntimeContext
): Promise<{
  reply: string;
  actions: AiExecutedAction[];
  blocked?: boolean;
}> {
  const snapshot = buildWorkspaceSnapshot(ctx);
  const collectedActions: AiExecutedAction[] = [];
  let lastToolResults: AiToolResultPayload[] = [];
  const codeCounters = {
    wo: ctx.nextWoCodeNumber,
    dwr: ctx.nextDwrCodeNumber,
    scm: ctx.nextScmCodeNumber,
  };

  let nextPayload: Record<string, unknown> = {
    messages: history.map((m) => ({ role: m.role, text: m.text })),
    snapshot,
  };

  const seenToolResults = new Map<string, Record<string, unknown>>();
  const MAX_TOOL_STEPS = 4;
  for (let step = 0; step < MAX_TOOL_STEPS; step += 1) {
    const controller = new AbortController();
    const timeoutId =
      typeof window !== 'undefined'
        ? window.setTimeout(() => controller.abort(), 45_000)
        : setTimeout(() => controller.abort(), 45_000);

    let response: Response;
    try {
      response = await fetch(getAiApiUrl('/api/ai-assistant'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(nextPayload),
        signal: controller.signal,
      });
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        if (lastToolResults.length > 0 || collectedActions.length > 0) {
          return {
            reply: buildFallbackReplyFromToolResults(lastToolResults, collectedActions, ctx),
            actions: collectedActions,
          };
        }
        throw new Error('Server AI membutuhkan waktu terlalu lama untuk merespons. Silakan coba kirim ulang.');
      }
      throw err;
    } finally {
      clearTimeout(timeoutId);
    }

    const contentType = (response.headers.get('content-type') || '').toLowerCase();
    if (!contentType.includes('application/json')) {
      throw new Error(
        'Fitur SINERCO AI Assistant tidak aktif pada link hosting web statis ini. Silakan buka aplikasi melalui link deploy utama (AI Studio / Cloud Run) agar asisten AI dapat memproses perintah Anda.'
      );
    }

    const data = (await response.json().catch(() => ({}))) as Partial<AiAssistantApiResponse> & {
      error?: string;
    };

    if (!response.ok) {
      throw new Error(data.error || 'Gagal menghubungi SINERCO AI ASSISTANT.');
    }

    if (data.status === 'final') {
      return {
        reply: data.reply || 'Baik, ada lagi yang bisa saya bantu?',
        actions: collectedActions,
        blocked: data.blocked,
      };
    }

    if (data.status === 'tool_calls' && Array.isArray(data.toolCalls) && data.toolCalls.length > 0) {
      const toolResults: AiToolResultPayload[] = [];
      let allRepeatedCalls = true;
      let onlyReadTools = true;

      for (const call of data.toolCalls) {
        if (call.name !== 'get_my_tasks' && call.name !== 'check_inventory_stock') {
          onlyReadTools = false;
        }
        const sig = `${call.name}::${JSON.stringify(call.args || {})}`;
        const prevResult = seenToolResults.get(sig);
        if (prevResult) {
          toolResults.push({
            id: call.id,
            name: call.name,
            response: prevResult,
          });
          continue;
        }

        allRepeatedCalls = false;
        const executed = await executeSingleToolCall(call, ctx, codeCounters);
        seenToolResults.set(sig, executed.result);
        if (executed.action) {
          collectedActions.push(executed.action);
        }
        toolResults.push({
          id: call.id,
          name: call.name,
          response: executed.result,
        });
      }

      lastToolResults = toolResults;
      const forceFinalTextNext =
        allRepeatedCalls ||
        step >= MAX_TOOL_STEPS - 2 ||
        (step >= 1 && onlyReadTools);
      nextPayload = {
        conversationContents: data.conversationContents,
        toolResults,
        snapshot,
        ...(forceFinalTextNext ? { disableTools: true } : {}),
      };
      continue;
    }

    break;
  }

  return {
    reply: buildFallbackReplyFromToolResults(lastToolResults, collectedActions, ctx),
    actions: collectedActions,
  };
}

let clientTtsCooldownUntilMs = 0;

export async function fetchAiSpeechAudio(
  text: string
): Promise<{ audioBase64: string; mimeType: string } | null> {
  const clean = (text || '').trim();
  if (!clean) return null;

  if (Date.now() < clientTtsCooldownUntilMs) {
    return null;
  }

  try {
    const response = await fetch(getAiApiUrl('/api/ai-speak'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: clean }),
    });

    if (!response.ok) {
      if (response.status === 429 || response.status === 503) {
        clientTtsCooldownUntilMs = Date.now() + 30 * 60 * 1000;
      }
      return null;
    }

    const data = (await response.json().catch(() => ({}))) as {
      audioBase64?: string;
      mimeType?: string;
      fallbackToClientSpeech?: boolean;
      reason?: string;
    };

    if (data.fallbackToClientSpeech || !data.audioBase64) {
      if (data.reason === 'quota_exceeded' || data.reason === 'quota_cooldown') {
        clientTtsCooldownUntilMs = Date.now() + 30 * 60 * 1000;
      }
      return null;
    }

    return {
      audioBase64: data.audioBase64,
      mimeType: data.mimeType || 'audio/wav',
    };
  } catch {
    return null;
  }
}
