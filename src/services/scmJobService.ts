import { getActiveUserId } from './authService';
import {
  EiSeedDefaults,
  EiSortHelpers,
  formatDisplayDate,
  formatIndonesianDate,
  nextScmJobStatus,
  normalizeWorkPlacement,
  parseScmJobStatus,
  sanitizePhotoList,
  ScmJobCategory,
  ScmJobStatus,
  type ScmJob,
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

export function subscribeScmJobs(
  onData: (items: ScmJob[]) => void,
  onError: (err: Error) => void
): () => void {
  try {
    return subscribeTab('scm_jobs', (rows) => {
      const items: ScmJob[] = rows.map((d) => ({
        id: d.id,
        workspaceId: d.workspaceId || EiSeedDefaults.SHARED_WORKSPACE_ID,
        userId: d.userId || '',
        jobCode: d.jobCode || '',
        category: d.category || ScmJobCategory.PURCHASE_REQUEST,
        title: d.title || '',
        referenceNumber: d.referenceNumber || '',
        picName: d.picName || '',
        destinationOrVendor: d.destinationOrVendor || '',
        workPlacement: d.workPlacement || '',
        description: d.description || '',
        status: d.status || ScmJobStatus.OPEN,
        jobDate: d.jobDate ? formatDisplayDate(d.jobDate) : '',
        beforePhotoUri: d.beforePhotoUri || null,
        afterPhotoUri: d.afterPhotoUri || null,
        beforePhotoUris: parseJsonStringArray(d.beforePhotoUris),
        afterPhotoUris: parseJsonStringArray(d.afterPhotoUris),
        createdAt: d.createdAt || null,
        updatedAt: d.updatedAt || null,
      }));
      onData(EiSortHelpers.sortScmJobs(items));
    });
  } catch (err) {
    onError(err instanceof Error ? err : new Error('Gagal membaca job SCM.'));
    return () => {};
  }
}

export async function addScmJob(
  userId: string,
  params: {
    category: ScmJobCategory;
    title: string;
    referenceNumber: string;
    picName: string;
    destinationOrVendor: string;
    workPlacement?: string;
    description: string;
    status: ScmJobStatus;
    jobDate?: string;
    nextCodeNumber: number;
    beforePhotoUris?: string[];
    afterPhotoUris?: string[];
  }
): Promise<void> {
  const uid = requireUserId(userId);
  const cleanTitle = params.title.trim().slice(0, 140);
  const cleanRef = params.referenceNumber.trim().slice(0, 80);
  const cleanPic = params.picName.trim().slice(0, 80);
  const cleanDest = params.destinationOrVendor.trim().slice(0, 120);
  const cleanPlacement = normalizeWorkPlacement(params.workPlacement).slice(0, 100);
  const cleanDesc = params.description.trim().slice(0, 1000);
  const cleanBefore = sanitizePhotoList(params.beforePhotoUris || []);
  const cleanAfter = sanitizePhotoList(params.afterPhotoUris || []);
  if (!cleanTitle) throw new Error('Judul job / nama barang wajib diisi.');
  if (!cleanPic) throw new Error('PIC / Pemohon wajib diisi.');
  if (!cleanDesc) throw new Error('Rincian pekerjaan SCM wajib diisi.');

  const jobCode = `SCM-${String(params.nextCodeNumber).padStart(3, '0')}`.slice(0, 30);
  const jobDate = (
    params.jobDate ? formatDisplayDate(params.jobDate) : formatIndonesianDate(new Date())
  ).slice(0, 40);
  const now = nowIsoString();

  await mutateTab('scm_jobs', (rows) => [
    ...rows,
    toSheetRow({
      id: generateRecordId('scm'),
      workspaceId: EiSeedDefaults.SHARED_WORKSPACE_ID,
      userId: uid,
      jobCode,
      category: params.category,
      title: cleanTitle,
      referenceNumber: cleanRef,
      picName: cleanPic,
      destinationOrVendor: cleanDest,
      workPlacement: cleanPlacement,
      description: cleanDesc,
      status: params.status,
      jobDate,
      beforePhotoUri: cleanBefore[0] || '',
      afterPhotoUri: cleanAfter[0] || '',
      beforePhotoUris: cleanBefore,
      afterPhotoUris: cleanAfter,
      createdAt: now,
      updatedAt: now,
    }),
  ]);
}

export async function updateScmJob(
  userId: string,
  existingScmJob: ScmJob,
  params: {
    category: ScmJobCategory;
    title: string;
    referenceNumber: string;
    picName: string;
    destinationOrVendor: string;
    workPlacement?: string;
    description: string;
    status: ScmJobStatus;
    jobDate?: string;
    beforePhotoUris: string[];
    afterPhotoUris: string[];
  }
): Promise<void> {
  requireUserId(userId);
  if (!existingScmJob.id) throw new Error('ID job SCM tidak valid.');
  const cleanTitle = params.title.trim().slice(0, 140);
  const cleanRef = params.referenceNumber.trim().slice(0, 80);
  const cleanPic = params.picName.trim().slice(0, 80);
  const cleanDest = params.destinationOrVendor.trim().slice(0, 120);
  const cleanDesc = params.description.trim().slice(0, 1000);
  const cleanBefore = sanitizePhotoList(params.beforePhotoUris);
  const cleanAfter = sanitizePhotoList(params.afterPhotoUris);
  if (!cleanTitle) throw new Error('Judul job / nama barang wajib diisi.');
  if (!cleanPic) throw new Error('PIC / Pemohon wajib diisi.');
  if (!cleanDesc) throw new Error('Rincian pekerjaan SCM wajib diisi.');

  const now = nowIsoString();
  await mutateTab('scm_jobs', (rows) =>
    rows.map((r) =>
      r.id === existingScmJob.id
        ? {
            ...r,
            category: params.category,
            title: cleanTitle,
            referenceNumber: cleanRef,
            picName: cleanPic,
            destinationOrVendor: cleanDest,
            workPlacement:
              params.workPlacement !== undefined
                ? normalizeWorkPlacement(params.workPlacement).slice(0, 100)
                : r.workPlacement || '',
            description: cleanDesc,
            status: params.status,
            jobDate: params.jobDate
              ? formatDisplayDate(params.jobDate).slice(0, 40)
              : r.jobDate || formatIndonesianDate(new Date()),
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

export async function updateScmJobPhotos(
  userId: string,
  existingScmJob: ScmJob,
  isBeforePhoto: boolean,
  photoUris: string[]
): Promise<void> {
  requireUserId(userId);
  if (!existingScmJob.id) throw new Error('ID job SCM tidak valid.');
  const cleanList = sanitizePhotoList(photoUris);
  const now = nowIsoString();

  await mutateTab('scm_jobs', (rows) =>
    rows.map((r) => {
      if (r.id !== existingScmJob.id) return r;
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

export async function cycleScmJobStatus(userId: string, scmJob: ScmJob): Promise<ScmJobStatus> {
  requireUserId(userId);
  if (!scmJob.id) throw new Error('ID job SCM tidak valid.');
  const nextStatus = nextScmJobStatus(parseScmJobStatus(scmJob.status));
  const now = nowIsoString();

  await mutateTab('scm_jobs', (rows) =>
    rows.map((r) => (r.id === scmJob.id ? { ...r, status: nextStatus, updatedAt: now } : r))
  );
  return nextStatus;
}

export async function deleteScmJob(userId: string, scmJobId: string): Promise<void> {
  requireUserId(userId);
  if (!scmJobId) throw new Error('ID job SCM tidak valid.');
  await mutateTab('scm_jobs', (rows) => rows.filter((r) => r.id !== scmJobId));
}
