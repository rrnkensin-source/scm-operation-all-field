import { getActiveUserId } from './authService';
import {
  EiSeedDefaults,
  EiSortHelpers,
  formatDisplayDate,
  formatIndonesianDate,
  nextWorkOrderStatus,
  normalizeWorkPlacement,
  parseWorkOrderStatus,
  sanitizePhotoList,
  WorkOrderCategory,
  WorkOrderStatus,
  type WorkOrder,
} from '../models/eiModels';
import {
  generateRecordId,
  mutateTab,
  nowIsoString,
  parseJsonStringArray,
  subscribeTab,
  toSheetRow,
} from './sheetsStore';

function requireUserId(expectedUserId: string): string {
  const uid = getActiveUserId();
  if (!uid) throw new Error('Silakan isi identitas dan klik Masuk terlebih dahulu.');
  if (uid !== expectedUserId) throw new Error('Sesi akun berubah; operasi dibatalkan.');
  return uid;
}

export function subscribeWorkOrders(
  onData: (items: WorkOrder[]) => void,
  onError: (err: Error) => void
): () => void {
  try {
    return subscribeTab('work_orders', (rows) => {
      const items: WorkOrder[] = rows.map((d) => ({
        id: d.id,
        workspaceId: d.workspaceId || EiSeedDefaults.SHARED_WORKSPACE_ID,
        userId: d.userId || '',
        woCode: d.woCode || '',
        category: d.category || WorkOrderCategory.PM,
        equipmentTag: d.equipmentTag || '',
        technician: d.technician || '',
        workPlacement: d.workPlacement || '',
        description: d.description || '',
        status: d.status || WorkOrderStatus.OPEN,
        reportDate: d.reportDate ? formatDisplayDate(d.reportDate) : '',
        beforePhotoUri: d.beforePhotoUri || null,
        afterPhotoUri: d.afterPhotoUri || null,
        beforePhotoUris: parseJsonStringArray(d.beforePhotoUris),
        afterPhotoUris: parseJsonStringArray(d.afterPhotoUris),
        createdAt: d.createdAt || null,
        updatedAt: d.updatedAt || null,
      }));
      onData(EiSortHelpers.sortWorkOrders(items));
    });
  } catch (err) {
    onError(err instanceof Error ? err : new Error('Gagal membaca Work Order.'));
    return () => {};
  }
}

export async function addWorkOrder(
  userId: string,
  params: {
    category: WorkOrderCategory;
    equipmentTag: string;
    technician: string;
    workPlacement?: string;
    description: string;
    status: WorkOrderStatus;
    reportDate?: string;
    nextCodeNumber: number;
    beforePhotoUris?: string[];
    afterPhotoUris?: string[];
  }
): Promise<void> {
  const uid = requireUserId(userId);
  const cleanEquip = params.equipmentTag.trim().slice(0, 120);
  const cleanTech = params.technician.trim().slice(0, 80);
  const cleanPlacement = normalizeWorkPlacement(params.workPlacement).slice(0, 100);
  const cleanDesc = params.description.trim().slice(0, 1000);
  const cleanBefore = sanitizePhotoList(params.beforePhotoUris || []);
  const cleanAfter = sanitizePhotoList(params.afterPhotoUris || []);
  if (!cleanEquip) throw new Error('Tag / Equipment wajib diisi.');
  if (!cleanTech) throw new Error('Teknisi wajib diisi.');
  if (!cleanDesc) throw new Error('Deskripsi pekerjaan wajib diisi.');

  const woCode = `WO-${String(params.nextCodeNumber).padStart(3, '0')}`.slice(0, 30);
  const reportDate = (
    params.reportDate ? formatDisplayDate(params.reportDate) : formatIndonesianDate(new Date())
  ).slice(0, 40);
  const now = nowIsoString();

  await mutateTab('work_orders', (rows) => [
    ...rows,
    toSheetRow({
      id: generateRecordId('wo'),
      workspaceId: EiSeedDefaults.SHARED_WORKSPACE_ID,
      userId: uid,
      woCode,
      category: params.category,
      equipmentTag: cleanEquip,
      technician: cleanTech,
      workPlacement: cleanPlacement,
      description: cleanDesc,
      status: params.status,
      reportDate,
      beforePhotoUri: cleanBefore[0] || '',
      afterPhotoUri: cleanAfter[0] || '',
      beforePhotoUris: cleanBefore,
      afterPhotoUris: cleanAfter,
      createdAt: now,
      updatedAt: now,
    }),
  ]);
}

export async function updateWorkOrder(
  userId: string,
  existingWorkOrder: WorkOrder,
  params: {
    category: WorkOrderCategory;
    equipmentTag: string;
    technician: string;
    workPlacement?: string;
    description: string;
    status: WorkOrderStatus;
    reportDate?: string;
    beforePhotoUris: string[];
    afterPhotoUris: string[];
  }
): Promise<void> {
  requireUserId(userId);
  if (!existingWorkOrder.id) throw new Error('ID Work Order tidak valid.');
  const cleanEquip = params.equipmentTag.trim().slice(0, 120);
  const cleanTech = params.technician.trim().slice(0, 80);
  const cleanDesc = params.description.trim().slice(0, 1000);
  const cleanBefore = sanitizePhotoList(params.beforePhotoUris);
  const cleanAfter = sanitizePhotoList(params.afterPhotoUris);
  if (!cleanEquip) throw new Error('Tag / Equipment wajib diisi.');
  if (!cleanTech) throw new Error('Teknisi wajib diisi.');
  if (!cleanDesc) throw new Error('Deskripsi pekerjaan wajib diisi.');

  const now = nowIsoString();
  await mutateTab('work_orders', (rows) =>
    rows.map((r) =>
      r.id === existingWorkOrder.id
        ? {
            ...r,
            category: params.category,
            equipmentTag: cleanEquip,
            technician: cleanTech,
            workPlacement:
              params.workPlacement !== undefined
                ? normalizeWorkPlacement(params.workPlacement).slice(0, 100)
                : r.workPlacement || '',
            description: cleanDesc,
            status: params.status,
            reportDate: params.reportDate
              ? formatDisplayDate(params.reportDate).slice(0, 40)
              : r.reportDate || formatIndonesianDate(new Date()),
            beforePhotoUri: cleanBefore[0] || '',
            afterPhotoUri: cleanAfter[0] || '',
            beforePhotoUris: JSON.stringify(cleanBefore),
            afterPhotoUris: JSON.stringify(cleanAfter),
            updatedAt: now,
          }
        : r
    )
  );
}

export async function updateWorkOrderPhotos(
  userId: string,
  existingWorkOrder: WorkOrder,
  isBeforePhoto: boolean,
  photoUris: string[]
): Promise<void> {
  requireUserId(userId);
  if (!existingWorkOrder.id) throw new Error('ID Work Order tidak valid.');
  const cleanList = sanitizePhotoList(photoUris);
  const now = nowIsoString();

  await mutateTab('work_orders', (rows) =>
    rows.map((r) => {
      if (r.id !== existingWorkOrder.id) return r;
      if (isBeforePhoto) {
        return {
          ...r,
          beforePhotoUri: cleanList[0] || '',
          beforePhotoUris: JSON.stringify(cleanList),
          updatedAt: now,
        };
      }
      return {
        ...r,
        afterPhotoUri: cleanList[0] || '',
        afterPhotoUris: JSON.stringify(cleanList),
        updatedAt: now,
      };
    })
  );
}

export async function cycleWorkOrderStatus(
  userId: string,
  workOrder: WorkOrder
): Promise<WorkOrderStatus> {
  requireUserId(userId);
  if (!workOrder.id) throw new Error('ID Work Order tidak valid.');
  const nextStatus = nextWorkOrderStatus(parseWorkOrderStatus(workOrder.status));
  const now = nowIsoString();

  await mutateTab('work_orders', (rows) =>
    rows.map((r) => (r.id === workOrder.id ? { ...r, status: nextStatus, updatedAt: now } : r))
  );
  return nextStatus;
}

export async function deleteWorkOrder(userId: string, workOrderId: string): Promise<void> {
  requireUserId(userId);
  if (!workOrderId) throw new Error('ID Work Order tidak valid.');
  await mutateTab('work_orders', (rows) => rows.filter((r) => r.id !== workOrderId));
}
