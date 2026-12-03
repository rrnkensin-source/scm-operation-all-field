export type SheetTimestamp =
  | { toMillis: () => number; toDate?: () => Date }
  | string
  | number
  | null;

export const FB_PHOTO_SCHEME = 'gdrive://';

export enum RoleMode {
  SUPERVISOR = 'Supervisor',
  TEKNISI = 'Teknisi',
}

export enum WorkPositionStatus {
  KANTOR = 'Kantor',
  WORKSHOP = 'Workshop',
  LUAR_AREA_KERJA = 'Luar Area Kerja',
  DINAS_LUAR_KOTA = 'Dinas Luar Kota',
  CUTI = 'Cuti',
  SAKIT = 'Sakit',
  IZIN = 'Izin',
}

export const WORK_POSITION_META: Record<
  WorkPositionStatus,
  { label: WorkPositionStatus; requiresDestinationNote: boolean }
> = {
  [WorkPositionStatus.KANTOR]: { label: WorkPositionStatus.KANTOR, requiresDestinationNote: false },
  [WorkPositionStatus.WORKSHOP]: { label: WorkPositionStatus.WORKSHOP, requiresDestinationNote: false },
  [WorkPositionStatus.LUAR_AREA_KERJA]: { label: WorkPositionStatus.LUAR_AREA_KERJA, requiresDestinationNote: true },
  [WorkPositionStatus.DINAS_LUAR_KOTA]: { label: WorkPositionStatus.DINAS_LUAR_KOTA, requiresDestinationNote: true },
  [WorkPositionStatus.CUTI]: { label: WorkPositionStatus.CUTI, requiresDestinationNote: false },
  [WorkPositionStatus.SAKIT]: { label: WorkPositionStatus.SAKIT, requiresDestinationNote: false },
  [WorkPositionStatus.IZIN]: { label: WorkPositionStatus.IZIN, requiresDestinationNote: true },
};

export enum WorkOrderCategory {
  PM = 'Preventive Maintenance',
  CM = 'Corrective Maintenance',
  BREAKDOWN = 'Breakdown Report',
  PERSIAPAN = 'Persiapan',
  PEMBELIAN = 'Pembelian',
  FUNCTION_TEST = 'Function Test',
  INSTALASI = 'Instalasi',
  MEETING = 'Meeting',
  IZIN_KERJA = 'Izin Kerja',
  OTHER = 'Other',
}

export const WORK_ORDER_CATEGORY_SHORT: Record<WorkOrderCategory, string> = {
  [WorkOrderCategory.PM]: 'PM',
  [WorkOrderCategory.CM]: 'CM',
  [WorkOrderCategory.BREAKDOWN]: 'Breakdown',
  [WorkOrderCategory.PERSIAPAN]: 'Persiapan',
  [WorkOrderCategory.PEMBELIAN]: 'Pembelian',
  [WorkOrderCategory.FUNCTION_TEST]: 'Function Test',
  [WorkOrderCategory.INSTALASI]: 'Instalasi',
  [WorkOrderCategory.MEETING]: 'Meeting',
  [WorkOrderCategory.IZIN_KERJA]: 'Izin Kerja',
  [WorkOrderCategory.OTHER]: 'Other',
};

export enum WorkOrderStatus {
  OPEN = 'Open',
  IN_PROGRESS = 'In Progress',
  DONE = 'Done',
}

export enum ScmJobCategory {
  PURCHASE_REQUEST = 'Purchase Request',
  PENGIRIMAN_BARANG = 'Pengiriman Barang',
  PENERIMAAN_MATERIAL = 'Penerimaan Material',
  WAREHOUSE_LOGISTIK = 'Warehouse & Stok',
  MOB = 'Mob',
  DEMOB = 'Demob',
  PLAN = 'Plan',
  FORECAST = 'Forecast',
  MEETING = 'Meeting',
  OTHER = 'Other',
  INSTALASI = 'Instalasi',
  IZIN_KERJA = 'Izin Kerja',
  LIFTING = 'Lifting',
  DOKUMEN = 'Dokumen',
}

export const SCM_JOB_CATEGORY_SHORT: Record<ScmJobCategory, string> = {
  [ScmJobCategory.PURCHASE_REQUEST]: 'PR',
  [ScmJobCategory.PENGIRIMAN_BARANG]: 'Pengiriman',
  [ScmJobCategory.PENERIMAAN_MATERIAL]: 'Penerimaan',
  [ScmJobCategory.WAREHOUSE_LOGISTIK]: 'Warehouse',
  [ScmJobCategory.MOB]: 'Mob',
  [ScmJobCategory.DEMOB]: 'Demob',
  [ScmJobCategory.PLAN]: 'Plan',
  [ScmJobCategory.FORECAST]: 'Forecast',
  [ScmJobCategory.MEETING]: 'Meeting',
  [ScmJobCategory.OTHER]: 'Other',
  [ScmJobCategory.INSTALASI]: 'Instalasi',
  [ScmJobCategory.IZIN_KERJA]: 'Izin Kerja',
  [ScmJobCategory.LIFTING]: 'Lifting',
  [ScmJobCategory.DOKUMEN]: 'Dokumen',
};

export enum ScmJobStatus {
  OPEN = 'Open',
  PROSES = 'Proses',
  SELESAI = 'Selesai',
}

export enum DailyReportCategory {
  DAILY_INSPECTION = 'Daily Inspection',
  PREVENTIVE_MAINTENANCE = 'Preventive Maintenance',
  CORRECTIVE_MAINTENANCE = 'Corrective Maintenance',
  BREAKDOWN = 'Breakdown',
  CALIBRATION = 'Calibration',
  TROUBLESHOOTING = 'Troubleshooting',
  INSTALLATION = 'Installation',
  MODIFICATION = 'Modification',
  MEETING = 'Meeting',
  IZIN_KERJA = 'Izin Kerja',
  PENGIRIMAN = 'Pengiriman',
  PURCHASE_REQUEST = 'Purchase Request',
  OTHER_ACTIVITY = 'Other Activity',
}

export const DAILY_REPORT_CATEGORY_SHORT: Record<DailyReportCategory, string> = {
  [DailyReportCategory.DAILY_INSPECTION]: 'Daily Inspection',
  [DailyReportCategory.PREVENTIVE_MAINTENANCE]: 'Preventive',
  [DailyReportCategory.CORRECTIVE_MAINTENANCE]: 'Corrective',
  [DailyReportCategory.BREAKDOWN]: 'Breakdown',
  [DailyReportCategory.CALIBRATION]: 'Calibration',
  [DailyReportCategory.TROUBLESHOOTING]: 'Troubleshooting',
  [DailyReportCategory.INSTALLATION]: 'Installation',
  [DailyReportCategory.MODIFICATION]: 'Modification',
  [DailyReportCategory.MEETING]: 'Meeting',
  [DailyReportCategory.IZIN_KERJA]: 'Izin Kerja',
  [DailyReportCategory.PENGIRIMAN]: 'Pengiriman',
  [DailyReportCategory.PURCHASE_REQUEST]: 'Purchase Request',
  [DailyReportCategory.OTHER_ACTIVITY]: 'Other Activity',
};

export enum DailyReportStatus {
  OPEN = 'Open',
  PROSES = 'Proses',
  SELESAI = 'Selesai',
}

export enum UnitStatusState {
  RUNNING = 'Running',
  SHUTDOWN = 'Shutdown',
  STANDBY = 'Standby',
}

export interface UnitStatusRecord {
  id: string;
  workspaceId: string;
  userId: string;
  unitOrder: number;
  unitNumber: string;
  location: string;
  region: string;
  status: UnitStatusState;
  unitUser: string;
  notes: string;
  createdAt?: SheetTimestamp;
  updatedAt?: SheetTimestamp;
}

export const REGION_OPTIONS = [
  'Sumatera',
  'Kalimantan',
  'Jawa',
  'Sulawesi',
  'Offshore',
  'Papua',
  'Bali dan Nusa Tenggara',
  'Kepulauan Maluku',
] as const;

export type RegionOption = (typeof REGION_OPTIONS)[number];

export interface WorkspaceProfile {
  userId: string;
  email?: string;
  displayName: string;
  jobTitle: string;
  region?: string;
  workPlacement?: string;
  activeRole: string;
  activeMemberName: string;
  initialized: boolean;
  profileCompleted: boolean;
  createdAt?: SheetTimestamp;
  updatedAt?: SheetTimestamp;
}

export interface WorkPlacement {
  id: string;
  workspaceId: string;
  userId: string;
  name: string;
  description: string;
  sortOrder: number;
  createdAt?: SheetTimestamp;
  updatedAt?: SheetTimestamp;
}

export interface RegionItem {
  id: string;
  workspaceId: string;
  userId: string;
  name: string;
  description: string;
  sortOrder: number;
  createdAt?: SheetTimestamp;
  updatedAt?: SheetTimestamp;
}

export interface TeamMember {
  id: string;
  workspaceId: string;
  userId: string;
  email?: string;
  name: string;
  role: string;
  region?: string;
  specialty: string;
  whatsappNumber: string;
  workPlacement?: string;
  canAdd?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
  canDownloadDb?: boolean;
  canExportDb?: boolean;
  canDownloadReport?: boolean;
  status: string;
  workNote: string;
  lastTime: string;
  sortOrder: number;
  createdAt?: SheetTimestamp;
  updatedAt?: SheetTimestamp;
}

export interface UserAuthorizationFlags {
  canAdd: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canDownloadDb: boolean;
  canExportDb: boolean;
  canDownloadReport: boolean;
}

export interface PersonnelNote {
  id: string;
  workspaceId: string;
  userId: string;
  senderName: string;
  recipientName: string;
  unfinishedWork: string;
  neededItems: string;
  issueDescription: string;
  workPlacement?: string;
  status: 'OPEN' | 'DONE';
  createdAt?: SheetTimestamp;
  updatedAt?: SheetTimestamp;
}

export interface WorkOrder {
  id: string;
  workspaceId: string;
  userId: string;
  woCode: string;
  category: string;
  equipmentTag: string;
  technician: string;
  workPlacement?: string;
  description: string;
  status: string;
  reportDate: string;
  beforePhotoUri?: string | null;
  afterPhotoUri?: string | null;
  beforePhotoUris: string[];
  afterPhotoUris: string[];
  createdAt?: SheetTimestamp;
  updatedAt?: SheetTimestamp;
}

export interface WorkStatusLog {
  id: string;
  workspaceId: string;
  userId: string;
  personName: string;
  workStatus: string;
  destinationNote: string;
  timeLabel: string;
  createdAt?: SheetTimestamp;
  updatedAt?: SheetTimestamp;
}

export interface BriefingNotice {
  id: string;
  workspaceId: string;
  userId: string;
  badge: string;
  timeTag: string;
  title: string;
  summary: string;
  isSafetyAlert: boolean;
  sortOrder: number;
  createdAt?: SheetTimestamp;
  updatedAt?: SheetTimestamp;
}

export interface ScmJob {
  id: string;
  workspaceId: string;
  userId: string;
  jobCode: string;
  category: string;
  title: string;
  referenceNumber: string;
  picName: string;
  destinationOrVendor: string;
  workPlacement?: string;
  description: string;
  status: string;
  jobDate: string;
  beforePhotoUri?: string | null;
  afterPhotoUri?: string | null;
  beforePhotoUris: string[];
  afterPhotoUris: string[];
  createdAt?: SheetTimestamp;
  updatedAt?: SheetTimestamp;
}

export type InventoryMovementType = 'NONE' | 'IN' | 'OUT';

export interface DailyWorkReport {
  id: string;
  workspaceId: string;
  userId: string;
  reportCode: string;
  workDate: string;
  technicianName: string;
  workPlacement?: string;
  category: string;
  equipmentName: string;
  workLocation: string;
  activityDescription: string;
  startTime: string;
  endTime: string;
  workResult: string;
  status: string;
  issuesFound: string;
  photoUris: string[];
  inventoryMovementType?: InventoryMovementType;
  inventoryFieldName?: string;
  inventoryItemNumber?: string;
  inventoryItemName?: string;
  inventoryQty?: number;
  inventoryUnitPrice?: number;
  inventoryTotalPrice?: number;
  inventoryDestination?: string;
  createdAt?: SheetTimestamp;
  updatedAt?: SheetTimestamp;
}

export interface InventoryField {
  id: string;
  workspaceId: string;
  userId: string;
  name: string;
  description: string;
  sortOrder: number;
  createdAt?: SheetTimestamp;
  updatedAt?: SheetTimestamp;
}

export interface InventoryCatalogItem {
  id: string;
  workspaceId: string;
  userId: string;
  itemNumber: string;
  itemName: string;
  unit: string;
  unitPrice: number;
  qrCode: string;
  createdAt?: SheetTimestamp;
  updatedAt?: SheetTimestamp;
}

export interface InventoryItem {
  id: string;
  workspaceId: string;
  userId: string;
  catalogItemId?: string;
  fieldId: string;
  fieldName: string;
  fieldLocation?: string;
  itemNumber: string;
  itemName: string;
  initialStock: number;
  currentStock?: number;
  unitPrice: number;
  totalPrice: number;
  qrCode?: string;
  unit?: string;
  createdAt?: SheetTimestamp;
  updatedAt?: SheetTimestamp;
}

export interface InventoryTransaction {
  id: string;
  workspaceId: string;
  userId: string;
  txType: 'IN' | 'OUT';
  fieldId: string;
  fieldName: string;
  itemId: string;
  itemNumber: string;
  itemName: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  destination: string;
  picName: string;
  txDate: string;
  dailyReportCode?: string;
  notes?: string;
  createdAt?: SheetTimestamp;
  updatedAt?: SheetTimestamp;
}

export interface InventoryDestination {
  id: string;
  workspaceId: string;
  userId: string;
  name: string;
  description: string;
  sortOrder: number;
  createdAt?: SheetTimestamp;
  updatedAt?: SheetTimestamp;
}

export interface InventoryStockSummary {
  item: InventoryItem;
  fieldName: string;
  itemNumber: string;
  itemName: string;
  stockAwal: number;
  totalIn: number;
  totalOut: number;
  sisaStock: number;
  unitPrice: number;
  stockAwalTotalValue: number;
  totalInValue: number;
  totalOutValue: number;
  sisaTotalValue: number;
}

export const EiSeedDefaults = {
  SHARED_WORKSPACE_ID: 'scm_eii',
  MAX_PHOTOS_PER_SECTION: 4,
  DEFAULT_WA_SENDER: '08988319566',
  SUPERVISOR_NAME: 'Supervisor Team',
  TEKNISI_1_NAME: 'Andi Pratama',
  TEKNISI_2_NAME: 'Budi Santoso',
  TEKNISI_3_NAME: 'Candra Wijaya',
  TEKNISI_4_NAME: 'Khadam',
  TEKNISI_5_NAME: 'Ermizi',
  TEKNISI_6_NAME: 'Fajar Nugroho',
  DEFAULT_JOB_TITLE: 'Supervisor EII',
  DEFAULT_REGION: 'Sumatera',
  DEFAULT_WORK_PLACEMENT: 'Head Office',
  regionOptions: [...REGION_OPTIONS],
  defaultRegions: REGION_OPTIONS.map((name) => ({
    name,
    description: `Wilayah Operasional ${name}`,
  })),
  jobTitleOptions: [
    'General Manager',
    'Direktur',
    'Senior Manager',
    'Manager',
    'Ass. Manager',
    'Supervisor SCM',
    'Supervisor EII',
    'Supervisor Warehouse',
    'Admin Field',
    'Admin Head Office',
    'Leader Field',
    'Ass. Leader Field',
    'Teknisi',
    'Ass. Teknisi',
    'Operator',
    'Operator Harian',
    'Driver',
  ],
  defaultWorkPlacements: [
    { name: 'Head Office', description: 'Kantor Pusat (Akses Semua Penempatan)' },
    { name: 'Workshop Gunung Putri', description: 'Workshop Pusat Gunung Putri (Akses Semua Penempatan)' },
    { name: 'Medco Fariz', description: 'Site Operasional Medco Fariz' },
    { name: 'Medco Soka', description: 'Site Operasional Medco Soka' },
  ],
  defaultInventoryFields: [
    { name: 'Medco Fariz', description: 'Field Operasional Medco Fariz' },
    { name: 'Medco Soka', description: 'Field Operasional Medco Soka' },
  ],
  defaultInventoryDestinations: [
    { name: 'MP 7117', description: 'Unit / Lokasi MP 7117' },
    { name: 'MP 7111', description: 'Unit / Lokasi MP 7111' },
    { name: 'MP 7118', description: 'Unit / Lokasi MP 7118' },
  ],
  briefings: [
    {
      id: 'seed_brief_0',
      workspaceId: 'scm_eii',
      userId: '',
      badge: 'PREVENTIVE SCHEDULE',
      timeTag: 'Hari Ini',
      title: 'Kalibrasi Pressure Transmitter',
      summary: 'Cek loop 4-20mA & zero calibration pada Skid Compressor Unit 01 - 03.',
      isSafetyAlert: false,
      sortOrder: 0,
    },
    {
      id: 'seed_brief_1',
      workspaceId: 'scm_eii',
      userId: '',
      badge: 'SAFETY REMINDER',
      timeTag: 'Single Shift',
      title: 'Wajib LOTO Sebelum Kerja Panel',
      summary: 'Pastikan Lock Out Tag Out terpasang dan verifikasi zero voltage sebelum terminasi.',
      isSafetyAlert: true,
      sortOrder: 1,
    },
    {
      id: 'seed_brief_2',
      workspaceId: 'scm_eii',
      userId: '',
      badge: 'SHIFT BRIEFING',
      timeTag: '08:00 - 17:00',
      title: 'Target Penyelesaian Pekerjaan Prioritas',
      summary: 'Prioritaskan pemeriksaan motor MTR-204 & pengiriman spare module PLC Skid 02.',
      isSafetyAlert: false,
      sortOrder: 2,
    },
  ] as BriefingNotice[],
  scmJobs: [
    {
      category: ScmJobCategory.PURCHASE_REQUEST,
      title: 'Pengadaan Pressure Transmitter & Cable Gland',
      referenceNumber: 'PR-2026-041',
      picName: 'Admin Field',
      destinationOrVendor: 'PT Instrumentation Jaya',
      description: 'PR 2 unit Pressure Transmitter 4-20mA & 20 pcs cable gland Ex-d untuk Skid 02.',
      status: ScmJobStatus.PROSES,
    },
    {
      category: ScmJobCategory.PENGIRIMAN_BARANG,
      title: 'Pengiriman Panel Star-Delta & Spare MCB ke Site',
      referenceNumber: 'SJ-2026-109',
      picName: 'Supervisor SCM',
      destinationOrVendor: 'Area Compressor Plant B',
      description: 'Pengiriman 1 unit panel kontrol dan 6 pcs MCCB/MCB via armada logistik pagi.',
      status: ScmJobStatus.OPEN,
    },
    {
      category: ScmJobCategory.PENERIMAAN_MATERIAL,
      title: 'Kedatangan Kabel Instrument Belden 1 Pair',
      referenceNumber: 'GR-2026-088',
      picName: 'Supervisor Warehouse',
      destinationOrVendor: 'Gudang Utama SCM',
      description: 'Pengecekan fisik 3 roll kabel instrument 18 AWG & serah terima ke tim.',
      status: ScmJobStatus.SELESAI,
    },
  ],
};

export const FULL_ACCESS_WORK_PLACEMENTS = ['head office', 'workshop gunung putri'] as const;
export const ALL_WORK_PLACEMENTS_LABEL = 'Semua Penempatan Kerja';

const ALL_PLACEMENT_KEYWORDS = new Set([
  'semua penempatan kerja',
  'semua penempatan',
  'umum / semua penempatan',
  'semua field',
  'semua lokasi',
  'semua',
  'all',
  'all field',
  'all fields',
  'all placements',
  'umum',
]);

export function normalizeWorkPlacement(raw?: string | null): string {
  return (raw || '').trim().replace(/\s+/g, ' ');
}

export function isAllPlacementValue(raw?: string | null): boolean {
  const clean = normalizeWorkPlacement(raw).toLowerCase();
  if (!clean) return false;
  return ALL_PLACEMENT_KEYWORDS.has(clean);
}

export function parseWorkPlacementList(raw?: string | null): string[] {
  if (!raw) return [];
  const parts = raw
    .split(/[,;\n|]+/)
    .map((p) => normalizeWorkPlacement(p))
    .filter(Boolean);
  const seen = new Set<string>();
  const unique: string[] = [];
  for (const part of parts) {
    const key = part.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(part);
    }
  }
  return unique;
}

export function formatWorkPlacementList(list: string[]): string {
  const seen = new Set<string>();
  const unique: string[] = [];
  for (const raw of list) {
    const clean = normalizeWorkPlacement(raw);
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(clean);
    }
  }
  return unique.join(', ');
}

export function hasAllPlacementAccess(workPlacement?: string | null): boolean {
  const list = parseWorkPlacementList(workPlacement);
  return list.some(
    (wp) =>
      (FULL_ACCESS_WORK_PLACEMENTS as readonly string[]).includes(wp.toLowerCase()) ||
      isAllPlacementValue(wp)
  );
}

export function placementsIntersect(
  userPlacement?: string | null,
  recordPlacement?: string | null
): boolean {
  const userList = parseWorkPlacementList(userPlacement).map((p) => p.toLowerCase());
  const recordList = parseWorkPlacementList(recordPlacement).map((p) => p.toLowerCase());
  if (userList.length === 0 || recordList.length === 0) return false;
  if (recordList.some((r) => isAllPlacementValue(r))) return true;
  if (hasAllPlacementAccess(userPlacement)) return true;
  return recordList.some((r) => userList.includes(r));
}

export function isManagementRole(jobTitle?: string | null): boolean {
  const clean = (jobTitle || '').trim().toLowerCase().replace(/\s+/g, ' ');
  if (!clean) return false;
  return (
    clean.includes('supervisor') ||
    clean === 'spv' ||
    clean.includes('ass. manager') ||
    clean.includes('ass manager') ||
    clean.includes('asst. manager') ||
    clean.includes('asst manager') ||
    clean.includes('senior manager') ||
    clean.includes('sr. manager') ||
    clean.includes('sr manager') ||
    clean.includes('general manager') ||
    clean === 'gm' ||
    clean.includes('manager') ||
    clean.includes('direktur')
  );
}

export function canEditTeamAuthorizations(jobTitle?: string | null): boolean {
  const clean = (jobTitle || '').trim().toLowerCase().replace(/\s+/g, ' ');
  if (!clean) return false;
  if (
    clean.includes('supervisor') ||
    clean === 'spv' ||
    clean.includes('admin') ||
    clean.includes('leader') ||
    clean.includes('teknisi') ||
    clean.includes('operator') ||
    clean.includes('driver') ||
    clean.includes('senior manager') ||
    clean.includes('sr. manager') ||
    clean.includes('sr manager')
  ) {
    return false;
  }
  return (
    clean === 'ass. manager' ||
    clean === 'ass manager' ||
    clean === 'asst. manager' ||
    clean === 'asst manager' ||
    clean === 'assistant manager' ||
    clean === 'asisten manager' ||
    clean === 'manager' ||
    clean === 'general manager' ||
    clean === 'gm' ||
    clean === 'direktur' ||
    clean === 'director' ||
    clean.includes('ass. manager') ||
    clean.includes('ass manager') ||
    clean.includes('asst. manager') ||
    clean.includes('asst manager') ||
    clean.includes('general manager') ||
    clean.includes('direktur') ||
    /\bmanager\b/.test(clean)
  );
}

export function canManageWorkPlacements(jobTitle?: string | null): boolean {
  return isManagementRole(jobTitle);
}

export function canManageAllData(jobTitle?: string | null): boolean {
  return isManagementRole(jobTitle);
}

export function canImportOrExportDatabase(jobTitle?: string | null): boolean {
  return isManagementRole(jobTitle);
}

export function canExportOrDownloadInventoryDatabase(jobTitle?: string | null): boolean {
  if (isManagementRole(jobTitle)) return true;
  const clean = (jobTitle || '').trim().toLowerCase().replace(/\s+/g, ' ');
  return clean.includes('teknisi');
}

export function canManageInventoryDestinations(jobTitle?: string | null): boolean {
  if (isManagementRole(jobTitle)) return true;
  const clean = (jobTitle || '').trim().toLowerCase().replace(/\s+/g, ' ');
  return clean.includes('teknisi');
}

export function canManageInventoryCatalog(jobTitle?: string | null): boolean {
  return isManagementRole(jobTitle);
}

export function canEditActivityData(jobTitle?: string | null): boolean {
  if (isManagementRole(jobTitle)) return true;
  const clean = (jobTitle || '').trim().toLowerCase().replace(/\s+/g, ' ');
  if (!clean) return false;
  return (
    clean.includes('teknisi') ||
    clean.includes('leader') ||
    clean === 'lead' ||
    clean.includes('operator') ||
    clean.includes('admin')
  );
}

export function canEditInventoryStockAndTx(jobTitle?: string | null): boolean {
  if (isManagementRole(jobTitle)) return true;
  const clean = (jobTitle || '').trim().toLowerCase().replace(/\s+/g, ' ');
  if (!clean) return false;
  return (
    clean.includes('teknisi') ||
    clean.includes('leader') ||
    clean === 'lead' ||
    clean.includes('operator')
  );
}

export function canEditOrDeleteData(jobTitle?: string | null): boolean {
  return isManagementRole(jobTitle);
}

export function defaultPermissionsForRole(jobTitle?: string | null): UserAuthorizationFlags {
  const isMgr = isManagementRole(jobTitle);
  const canField = canEditActivityData(jobTitle);
  const canInv = canEditInventoryStockAndTx(jobTitle);
  const canExportInv = canExportOrDownloadInventoryDatabase(jobTitle);
  return {
    canAdd: isMgr || canField || canInv,
    canEdit: isMgr || canField || canInv,
    canDelete: isMgr,
    canDownloadDb: isMgr || canExportInv,
    canExportDb: isMgr || canExportInv,
    canDownloadReport: isMgr || canField || canExportInv,
  };
}

export function resolveUserPermissions(
  member: Pick<
    TeamMember,
    'canAdd' | 'canEdit' | 'canDelete' | 'canDownloadDb' | 'canExportDb' | 'canDownloadReport'
  > | null | undefined,
  jobTitle?: string | null
): UserAuthorizationFlags {
  const defaults = defaultPermissionsForRole(jobTitle);
  if (!member) return defaults;
  return {
    canAdd: typeof member.canAdd === 'boolean' ? member.canAdd : defaults.canAdd,
    canEdit: typeof member.canEdit === 'boolean' ? member.canEdit : defaults.canEdit,
    canDelete: typeof member.canDelete === 'boolean' ? member.canDelete : defaults.canDelete,
    canDownloadDb:
      typeof member.canDownloadDb === 'boolean' ? member.canDownloadDb : defaults.canDownloadDb,
    canExportDb:
      typeof member.canExportDb === 'boolean' ? member.canExportDb : defaults.canExportDb,
    canDownloadReport:
      typeof member.canDownloadReport === 'boolean'
        ? member.canDownloadReport
        : defaults.canDownloadReport,
  };
}

export function roleForJobTitle(jobTitle: string): RoleMode {
  const clean = (jobTitle || '').trim().toLowerCase();
  if (
    clean.includes('teknisi') ||
    clean.includes('operator') ||
    clean.includes('driver') ||
    clean.includes('leader field')
  ) {
    return RoleMode.TEKNISI;
  }
  return RoleMode.SUPERVISOR;
}

export function badgeCodeForRole(role: string): string {
  const clean = role.trim().toLowerCase();
  if (clean.includes('direktur')) return 'DIR';
  if (clean.includes('general manager') || clean === 'gm') return 'GM';
  if (clean.includes('senior manager') || clean.includes('sr manager') || clean.includes('sr. manager')) return 'SM';
  if (clean.includes('ass. manager') || clean.includes('asst')) return 'AM';
  if (clean.includes('manager')) return 'MGR';
  if (clean.includes('supervisor') || clean === 'spv') return 'SPV';
  if (clean.includes('admin head office')) return 'AHO';
  if (clean.includes('admin field')) return 'AF';
  if (clean.includes('admin')) return 'ADM';
  if (clean.includes('ass. leader')) return 'ALF';
  if (clean.includes('leader')) return 'LF';
  if (clean.includes('ass. teknisi')) return 'AT';
  if (clean.includes('teknisi') || clean === 'tek') return 'TEK';
  if (clean.includes('operator harian')) return 'OH';
  if (clean.includes('operator')) return 'OPR';
  if (clean.includes('driver')) return 'DRV';
  if (!clean) return 'TM';
  const words = role.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return words[0].slice(0, 3).toUpperCase();
}

const ROLE_KEYWORDS = [
  'general manager',
  'direktur',
  'senior manager',
  'sr manager',
  'asst. manager',
  'asst manager',
  'manager',
  'supervisor',
  'admin',
  'teknisi',
  'spv',
  'warehouse',
];

export function sanitizePersonNameOnly(raw: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  const legacyPrefixParen = /^(Teknisi\s*\d+|Supervisor[^()]*)\s*\(([^)]+)\)$/i.exec(trimmed);
  if (legacyPrefixParen) {
    return legacyPrefixParen[2].trim();
  }
  const trailingParen = /^(.+?)\s*\(([^)]+)\)$/.exec(trimmed);
  if (trailingParen) {
    const left = trailingParen[1].trim();
    const inside = trailingParen[2].trim().toLowerCase();
    if (ROLE_KEYWORDS.some((kw) => inside.includes(kw))) {
      return left;
    }
  }
  const dashSplit = /^(.+?)\s*[-•|]\s*(.+)$/.exec(trimmed);
  if (dashSplit) {
    const left = dashSplit[1].trim();
    const right = dashSplit[2].trim().toLowerCase();
    if (ROLE_KEYWORDS.some((kw) => right.includes(kw))) {
      return left;
    }
  }
  return trimmed;
}

export function normalizeWhatsappDisplay(raw: string): string {
  return (raw || '').trim().replace(/[^0-9+]/g, '').slice(0, 30);
}

export function formatWhatsappWaId(raw: string): string {
  const digits = (raw || '').replace(/\D/g, '');
  if (digits.length < 8) return '';
  if (digits.startsWith('62')) return digits;
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('8')) return `62${digits}`;
  return digits;
}

export function parseWorkPositionStatus(raw?: string | null): WorkPositionStatus {
  const clean = (raw || '').trim().toLowerCase();
  const match = Object.values(WorkPositionStatus).find((v) => v.toLowerCase() === clean);
  return match ?? WorkPositionStatus.KANTOR;
}

export function parseWorkOrderCategory(raw?: string | null): WorkOrderCategory {
  const match = Object.values(WorkOrderCategory).find((v) => v === raw);
  return match ?? WorkOrderCategory.PM;
}

export function parseWorkOrderStatus(raw?: string | null): WorkOrderStatus {
  const match = Object.values(WorkOrderStatus).find((v) => v === raw);
  return match ?? WorkOrderStatus.OPEN;
}

export function nextWorkOrderStatus(status: WorkOrderStatus): WorkOrderStatus {
  const entries = [WorkOrderStatus.OPEN, WorkOrderStatus.IN_PROGRESS, WorkOrderStatus.DONE];
  const idx = entries.indexOf(status);
  return entries[(idx + 1) % entries.length];
}

export function parseScmJobCategory(raw?: string | null): ScmJobCategory {
  const match = Object.values(ScmJobCategory).find((v) => v === raw);
  return match ?? ScmJobCategory.PURCHASE_REQUEST;
}

export function parseScmJobStatus(raw?: string | null): ScmJobStatus {
  const match = Object.values(ScmJobStatus).find((v) => v === raw);
  return match ?? ScmJobStatus.OPEN;
}

export function nextScmJobStatus(status: ScmJobStatus): ScmJobStatus {
  const entries = [ScmJobStatus.OPEN, ScmJobStatus.PROSES, ScmJobStatus.SELESAI];
  const idx = entries.indexOf(status);
  return entries[(idx + 1) % entries.length];
}

export function parseDailyReportCategory(raw?: string | null): DailyReportCategory {
  const clean = (raw || '').trim().toLowerCase();
  const match = Object.values(DailyReportCategory).find((v) => v.toLowerCase() === clean);
  return match ?? DailyReportCategory.DAILY_INSPECTION;
}

export function parseDailyReportStatus(raw?: string | null): DailyReportStatus {
  const clean = (raw || '').trim().toLowerCase();
  const match = Object.values(DailyReportStatus).find((v) => v.toLowerCase() === clean);
  return match ?? DailyReportStatus.PROSES;
}

export function nextDailyReportStatus(status: DailyReportStatus): DailyReportStatus {
  const entries = [DailyReportStatus.OPEN, DailyReportStatus.PROSES, DailyReportStatus.SELESAI];
  const idx = entries.indexOf(status);
  return entries[(idx + 1) % entries.length];
}

export function resolveBeforePhotos(item: Pick<WorkOrder | ScmJob, 'beforePhotoUri' | 'beforePhotoUris'>): string[] {
  const combined = [...(item.beforePhotoUris || []), ...(item.beforePhotoUri ? [item.beforePhotoUri] : [])];
  return Array.from(new Set(combined.map((s) => (s || '').trim()).filter(Boolean))).slice(
    0,
    EiSeedDefaults.MAX_PHOTOS_PER_SECTION
  );
}

export function resolveAfterPhotos(item: Pick<WorkOrder | ScmJob, 'afterPhotoUri' | 'afterPhotoUris'>): string[] {
  const combined = [...(item.afterPhotoUris || []), ...(item.afterPhotoUri ? [item.afterPhotoUri] : [])];
  return Array.from(new Set(combined.map((s) => (s || '').trim()).filter(Boolean))).slice(
    0,
    EiSeedDefaults.MAX_PHOTOS_PER_SECTION
  );
}

export function resolveDailyReportPhotos(report: Pick<DailyWorkReport, 'photoUris'>): string[] {
  return Array.from(new Set((report.photoUris || []).map((s) => (s || '').trim()).filter(Boolean))).slice(
    0,
    EiSeedDefaults.MAX_PHOTOS_PER_SECTION
  );
}

export function formatDailyTimeRange(report: Pick<DailyWorkReport, 'startTime' | 'endTime'>): string {
  const s = (report.startTime || '').trim() || '-';
  const e = (report.endTime || '').trim() || '-';
  return `${s}–${e}`;
}

export function sanitizePhotoList(uris: string[]): string[] {
  return Array.from(
    new Set(
      uris
        .map((u) => (u || '').trim().slice(0, 500))
        .filter(Boolean)
    )
  ).slice(0, EiSeedDefaults.MAX_PHOTOS_PER_SECTION);
}

const MONTH_MAP: Record<string, number> = {
  jan: 1, januari: 1, january: 1,
  feb: 2, februari: 2, february: 2, peb: 2,
  mar: 3, maret: 3, march: 3,
  apr: 4, april: 4,
  mei: 5, may: 5,
  jun: 6, juni: 6, june: 6,
  jul: 7, juli: 7, july: 7,
  agu: 8, agt: 8, agustus: 8, aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  okt: 10, oktober: 10, oct: 10, october: 10,
  nov: 11, nop: 11, november: 11, nopember: 11,
  des: 12, desember: 12, dec: 12, december: 12,
};

const DISPLAY_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

export function parseFlexibleDate(raw?: string | number | Date | null): Date | null {
  if (raw === null || raw === undefined || raw === '') return null;
  if (raw instanceof Date) {
    return Number.isNaN(raw.getTime()) ? null : new Date(raw.getFullYear(), raw.getMonth(), raw.getDate());
  }
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    // Handle Excel/Sheets serial numbers (~20000..80000) or JS epoch ms
    if (raw > 20000 && raw < 90000) {
      const utcMs = Math.round((raw - 25569) * 86400 * 1000);
      const dt = new Date(utcMs);
      if (!Number.isNaN(dt.getTime())) {
        return new Date(dt.getUTCFullYear(), dt.getUTCMonth(), dt.getUTCDate());
      }
    }
    const dt = new Date(raw);
    if (!Number.isNaN(dt.getTime())) {
      return new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
    }
    return null;
  }

  const cleaned = String(raw).trim();
  if (!cleaned) return null;

  // Numeric serial string
  if (/^\d{5}(\.\d+)?$/.test(cleaned)) {
    const num = Number(cleaned);
    if (num > 20000 && num < 90000) {
      const utcMs = Math.round((num - 25569) * 86400 * 1000);
      const dt = new Date(utcMs);
      if (!Number.isNaN(dt.getTime())) {
        return new Date(dt.getUTCFullYear(), dt.getUTCMonth(), dt.getUTCDate());
      }
    }
  }

  // ISO date or ISO datetime e.g. 2026-09-05 or 2026-09-05T00:00:00.000Z
  const isoMatch = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T\s].*)?$/.exec(cleaned);
  if (isoMatch) {
    const y = parseInt(isoMatch[1], 10);
    const mo = Math.min(12, Math.max(1, parseInt(isoMatch[2], 10))) - 1;
    const d = Math.min(31, Math.max(1, parseInt(isoMatch[3], 10)));
    return new Date(y, mo, d);
  }

  // DD-MM-YYYY or DD/MM/YYYY
  const dmy = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/.exec(cleaned);
  if (dmy) {
    const d = Math.min(31, Math.max(1, parseInt(dmy[1], 10)));
    const mo = Math.min(12, Math.max(1, parseInt(dmy[2], 10))) - 1;
    const y = parseInt(dmy[3], 10);
    return new Date(y, mo, d);
  }

  // "8 Nov 2026" / "08 Nov 2026" / "8 November 2026"
  const tokens = cleaned.replace(/,/g, ' ').split(/\s+/).filter(Boolean);
  if (tokens.length >= 3) {
    const day = parseInt(tokens[0], 10);
    const month = MONTH_MAP[tokens[1].toLowerCase().replace(/\.+$/, '')];
    const year = parseInt(tokens[2], 10);
    if (!Number.isNaN(day) && month && !Number.isNaN(year)) {
      return new Date(year, month - 1, Math.min(31, Math.max(1, day)));
    }
  }

  const parsedMs = Date.parse(cleaned);
  if (!Number.isNaN(parsedMs)) {
    const dt = new Date(parsedMs);
    return new Date(dt.getUTCFullYear(), dt.getUTCMonth(), dt.getUTCDate());
  }
  return null;
}

export function formatDisplayDate(rawOrDate?: string | number | Date | null): string {
  if (rawOrDate === null || rawOrDate === undefined || rawOrDate === '') {
    const now = new Date();
    return `${now.getDate()} ${DISPLAY_MONTHS[now.getMonth()]} ${now.getFullYear()}`;
  }
  const dt = parseFlexibleDate(rawOrDate);
  if (!dt) return String(rawOrDate).trim();
  return `${dt.getDate()} ${DISPLAY_MONTHS[dt.getMonth()]} ${dt.getFullYear()}`;
}

export function toDateInputValue(rawOrDate?: string | number | Date | null): string {
  const dt = parseFlexibleDate(rawOrDate) || new Date();
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function daysSinceDate(raw?: string | number | Date | null, refDate: Date = new Date()): number | null {
  const dt = parseFlexibleDate(raw);
  if (!dt) return null;
  const refDay = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate());
  return Math.floor((refDay.getTime() - dt.getTime()) / (24 * 60 * 60 * 1000));
}

export const EiSortHelpers = {
  parseDateSortKey(raw: string): number {
    const dt = parseFlexibleDate(raw);
    if (!dt) return 0;
    return dt.getFullYear() * 10000 + (dt.getMonth() + 1) * 100 + dt.getDate();
  },

  parseTimeMinutes(raw: string): number {
    const cleaned = (raw || '').trim().replace(':', '.');
    const parts = cleaned.split('.');
    const hDigits = (parts[0] || '').replace(/\D/g, '');
    const mDigits = (parts[1] || '').replace(/\D/g, '');
    const h = hDigits ? Math.min(23, Math.max(0, parseInt(hDigits, 10))) : 0;
    const m = mDigits ? Math.min(59, Math.max(0, parseInt(mDigits, 10))) : 0;
    return h * 60 + m;
  },

  parseCodeNumber(code: string): number {
    const afterDash = (code || '').includes('-') ? code.slice(code.lastIndexOf('-') + 1) : code || '';
    const digits = afterDash.replace(/\D/g, '');
    return digits ? parseInt(digits, 10) : 0;
  },

  timestampMillis(ts?: SheetTimestamp): number {
    if (!ts) return 0;
    if (typeof ts === 'number') return Number.isFinite(ts) ? ts : 0;
    if (typeof ts === 'string') {
      const parsed = Date.parse(ts);
      return Number.isNaN(parsed) ? 0 : parsed;
    }
    try {
      return ts.toMillis();
    } catch {
      return 0;
    }
  },

  sortDailyWorkReports(reports: DailyWorkReport[]): DailyWorkReport[] {
    return [...reports].sort((a, b) => {
      const dateDiff = this.parseDateSortKey(b.workDate) - this.parseDateSortKey(a.workDate);
      if (dateDiff !== 0) return dateDiff;
      const startDiff = this.parseTimeMinutes(a.startTime) - this.parseTimeMinutes(b.startTime);
      if (startDiff !== 0) return startDiff;
      const endDiff = this.parseTimeMinutes(a.endTime) - this.parseTimeMinutes(b.endTime);
      if (endDiff !== 0) return endDiff;
      const tsB = this.timestampMillis(b.updatedAt) || this.timestampMillis(b.createdAt);
      const tsA = this.timestampMillis(a.updatedAt) || this.timestampMillis(a.createdAt);
      if (tsB !== tsA) return tsB - tsA;
      return this.parseCodeNumber(b.reportCode) - this.parseCodeNumber(a.reportCode);
    });
  },

  sortWorkOrders(workOrders: WorkOrder[]): WorkOrder[] {
    return [...workOrders].sort((a, b) => {
      const dateDiff = this.parseDateSortKey(b.reportDate) - this.parseDateSortKey(a.reportDate);
      if (dateDiff !== 0) return dateDiff;
      const tsB = this.timestampMillis(b.updatedAt) || this.timestampMillis(b.createdAt);
      const tsA = this.timestampMillis(a.updatedAt) || this.timestampMillis(a.createdAt);
      if (tsB !== tsA) return tsB - tsA;
      return this.parseCodeNumber(b.woCode) - this.parseCodeNumber(a.woCode);
    });
  },

  sortScmJobs(scmJobs: ScmJob[]): ScmJob[] {
    return [...scmJobs].sort((a, b) => {
      const dateDiff = this.parseDateSortKey(b.jobDate) - this.parseDateSortKey(a.jobDate);
      if (dateDiff !== 0) return dateDiff;
      const tsB = this.timestampMillis(b.updatedAt) || this.timestampMillis(b.createdAt);
      const tsA = this.timestampMillis(a.updatedAt) || this.timestampMillis(a.createdAt);
      if (tsB !== tsA) return tsB - tsA;
      return this.parseCodeNumber(b.jobCode) - this.parseCodeNumber(a.jobCode);
    });
  },
};

export interface PicActivitySummary {
  picName: string;
  openCount: number;
  progressCount: number;
  doneCount: number;
}

export const EiActivitySummaryHelpers = {
  buildPicTickerSummaries(
    workOrders: WorkOrder[],
    dailyWorkReports: DailyWorkReport[],
    scmJobs: ScmJob[]
  ): PicActivitySummary[] {
    const buckets = new Map<string, PicActivitySummary>();
    const bucketFor = (rawName: string): PicActivitySummary | null => {
      const clean = sanitizePersonNameOnly(rawName);
      if (!clean) return null;
      const key = clean.toLowerCase();
      let bucket = buckets.get(key);
      if (!bucket) {
        bucket = { picName: clean, openCount: 0, progressCount: 0, doneCount: 0 };
        buckets.set(key, bucket);
      }
      return bucket;
    };

    for (const wo of workOrders) {
      const b = bucketFor(wo.technician);
      if (!b) continue;
      const st = parseWorkOrderStatus(wo.status);
      if (st === WorkOrderStatus.OPEN) b.openCount += 1;
      else if (st === WorkOrderStatus.IN_PROGRESS) b.progressCount += 1;
      else b.doneCount += 1;
    }

    for (const rep of dailyWorkReports) {
      const b = bucketFor(rep.technicianName);
      if (!b) continue;
      const st = parseDailyReportStatus(rep.status);
      if (st === DailyReportStatus.OPEN) b.openCount += 1;
      else if (st === DailyReportStatus.PROSES) b.progressCount += 1;
      else b.doneCount += 1;
    }

    for (const scm of scmJobs) {
      const b = bucketFor(scm.picName);
      if (!b) continue;
      const st = parseScmJobStatus(scm.status);
      if (st === ScmJobStatus.OPEN) b.openCount += 1;
      else if (st === ScmJobStatus.PROSES) b.progressCount += 1;
      else b.doneCount += 1;
    }

    return Array.from(buckets.values()).sort((a, b) => {
      const activeDiff = b.openCount + b.progressCount - (a.openCount + a.progressCount);
      if (activeDiff !== 0) return activeDiff;
      return a.picName.toLowerCase().localeCompare(b.picName.toLowerCase());
    });
  },

  formatPicTickerText(summaries: PicActivitySummary[]): string {
    if (summaries.length === 0) {
      return 'Belum ada aktivitas PIC di halaman Aktivitas (EII, Harian, SCM)';
    }
    return summaries
      .map((s) => `${s.picName} Open (${s.openCount}) Progress (${s.progressCount})`)
      .join('   •   ');
  },
};

export function formatIndonesianDate(date: Date = new Date()): string {
  return formatDisplayDate(date);
}

export function formatTimeLabel(date: Date = new Date()): string {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${formatDisplayDate(date)} • ${hh}:${mm}`;
}

function sheetTimestampToDate(ts?: SheetTimestamp): Date | null {
  if (!ts) return null;
  if (typeof ts === 'number') {
    if (!Number.isFinite(ts)) return null;
    if (ts > 20000 && ts < 90000) {
      const utcMs = Math.round((ts - 25569) * 86400 * 1000);
      const dt = new Date(utcMs);
      return Number.isNaN(dt.getTime()) ? null : dt;
    }
    const dt = new Date(ts);
    return Number.isNaN(dt.getTime()) ? null : dt;
  }
  if (typeof ts === 'string') {
    const trimmed = ts.trim();
    if (!trimmed) return null;
    if (/^\d{5}(\.\d+)?$/.test(trimmed)) {
      const serial = Number(trimmed);
      if (serial > 20000 && serial < 90000) {
        const utcMs = Math.round((serial - 25569) * 86400 * 1000);
        const dt = new Date(utcMs);
        return Number.isNaN(dt.getTime()) ? null : dt;
      }
    }
    const parsed = Date.parse(trimmed);
    if (!Number.isNaN(parsed)) {
      return new Date(parsed);
    }
    const flex = parseFlexibleDate(trimmed);
    return flex;
  }
  try {
    if (typeof ts.toDate === 'function') {
      const dt = ts.toDate();
      return Number.isNaN(dt.getTime()) ? null : dt;
    }
    const ms = ts.toMillis();
    const dt = new Date(ms);
    return Number.isNaN(dt.getTime()) ? null : dt;
  } catch {
    return null;
  }
}

export function formatTeamTimestampDisplay(
  raw?: string | number | null,
  fallbackTs?: SheetTimestamp
): string {
  const fallbackDate = sheetTimestampToDate(fallbackTs);
  const formatDateAndTime = (dt: Date, useUtcTime = false): string => {
    const dayDate = useUtcTime
      ? new Date(dt.getUTCFullYear(), dt.getUTCMonth(), dt.getUTCDate())
      : new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
    const hh = String(useUtcTime ? dt.getUTCHours() : dt.getHours()).padStart(2, '0');
    const mm = String(useUtcTime ? dt.getUTCMinutes() : dt.getMinutes()).padStart(2, '0');
    return `${formatDisplayDate(dayDate)} • ${hh}:${mm}`;
  };

  const str = raw === null || raw === undefined ? '' : String(raw).trim();
  if (!str || str === '-') {
    return fallbackDate ? formatDateAndTime(fallbackDate) : '-';
  }

  // 1. Numeric / Sheets serial string
  if (/^\d+(\.\d+)?$/.test(str)) {
    const num = Number(str);
    if (Number.isFinite(num)) {
      // Pure time fraction of a day from Google Sheets (e.g. 0.3333333 for 08:00)
      if (num >= 0 && num < 1) {
        const totalMins = Math.round(num * 24 * 60) % 1440;
        const hh = String(Math.floor(totalMins / 60)).padStart(2, '0');
        const mm = String(totalMins % 60).padStart(2, '0');
        return fallbackDate
          ? `${formatDisplayDate(fallbackDate)} • ${hh}:${mm}`
          : `${hh}:${mm}`;
      }
      // Excel/Sheets serial date (+ optional fractional time)
      if (num > 20000 && num < 90000) {
        const wholeDays = Math.floor(num);
        const frac = num - wholeDays;
        const utcMs = Math.round((wholeDays - 25569) * 86400 * 1000);
        const dt = new Date(utcMs);
        if (!Number.isNaN(dt.getTime())) {
          const dateLabel = formatDisplayDate(
            new Date(dt.getUTCFullYear(), dt.getUTCMonth(), dt.getUTCDate())
          );
          if (frac > 0.0005) {
            const totalMins = Math.round(frac * 24 * 60) % 1440;
            const hh = String(Math.floor(totalMins / 60)).padStart(2, '0');
            const mm = String(totalMins % 60).padStart(2, '0');
            return `${dateLabel} • ${hh}:${mm}`;
          }
          return dateLabel;
        }
      }
    }
  }

  // 2. Time-only e.g. "08:00" or "08.00"
  const timeOnly = /^(\d{1,2})[:.](\d{2})(?::\d{2})?$/.exec(str);
  if (timeOnly) {
    const hh = String(Math.min(23, parseInt(timeOnly[1], 10))).padStart(2, '0');
    const mm = String(Math.min(59, parseInt(timeOnly[2], 10))).padStart(2, '0');
    return fallbackDate
      ? `${formatDisplayDate(fallbackDate)} • ${hh}:${mm}`
      : `${hh}:${mm}`;
  }

  // 3. Legacy "HH:mm • DD Mon" (no year)
  const legacyBullet = /^(\d{1,2})[:.](\d{2})\s*[•\-|,]\s*(\d{1,2})\s+([A-Za-z]+)(?:\s+(\d{4}))?$/.exec(
    str
  );
  if (legacyBullet) {
    const hh = String(Math.min(23, parseInt(legacyBullet[1], 10))).padStart(2, '0');
    const mm = String(Math.min(59, parseInt(legacyBullet[2], 10))).padStart(2, '0');
    const day = Math.min(31, Math.max(1, parseInt(legacyBullet[3], 10)));
    const mon = MONTH_MAP[legacyBullet[4].toLowerCase()];
    const year = legacyBullet[5]
      ? parseInt(legacyBullet[5], 10)
      : (fallbackDate || new Date()).getFullYear();
    if (mon) {
      return `${formatDisplayDate(new Date(year, mon - 1, day))} • ${hh}:${mm}`;
    }
  }

  // 4. Already "DD Mon YYYY • HH:mm" or "DD Mon YYYY, HH:mm"
  const dateFirstTime = /^(.+?)\s*[•,]\s*(\d{1,2})[:.](\d{2})$/.exec(str);
  if (dateFirstTime) {
    const parsedDate = parseFlexibleDate(dateFirstTime[1]);
    if (parsedDate) {
      const hh = String(Math.min(23, parseInt(dateFirstTime[2], 10))).padStart(2, '0');
      const mm = String(Math.min(59, parseInt(dateFirstTime[3], 10))).padStart(2, '0');
      return `${formatDisplayDate(parsedDate)} • ${hh}:${mm}`;
    }
  }

  // 5. ISO datetime with T (e.g. 2026-11-30T10:04:56.000Z)
  if (/^\d{4}-\d{2}-\d{2}T/.test(str)) {
    const ms = Date.parse(str);
    if (!Number.isNaN(ms)) {
      return formatDateAndTime(new Date(ms));
    }
  }

  // 6. Date-only string
  const flexDate = parseFlexibleDate(str);
  if (flexDate) {
    if (fallbackDate) {
      const hh = String(fallbackDate.getHours()).padStart(2, '0');
      const mm = String(fallbackDate.getMinutes()).padStart(2, '0');
      return `${formatDisplayDate(flexDate)} • ${hh}:${mm}`;
    }
    return formatDisplayDate(flexDate);
  }

  return fallbackDate ? `${formatDisplayDate(fallbackDate)} • ${str}` : str;
}

export function formatRupiah(amount: number): string {
  const value = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatDotNumber(amount: number): string {
  const value = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatAtUnitPrice(amount: number): string {
  return `@${formatDotNumber(amount)}`;
}

export function formatTotalCalc(qty: number, unitPrice: number, total: number): string {
  const safeQty = Number.isFinite(qty) ? qty : 0;
  if (safeQty > 1) {
    return `${safeQty} x ${formatDotNumber(unitPrice)} (${formatDotNumber(total)})`;
  }
  return formatDotNumber(total);
}

const naturalCompare = (a: string, b: string): number =>
  (a || '').trim().localeCompare((b || '').trim(), 'id', {
    numeric: true,
    sensitivity: 'base',
  });

export function sortInventoryFields(fields: InventoryField[]): InventoryField[] {
  return [...fields].sort((a, b) => {
    const nameDiff = naturalCompare(a.name, b.name);
    if (nameDiff !== 0) return nameDiff;
    return (a.sortOrder ?? 0) - (b.sortOrder ?? 0);
  });
}

export function sortWorkPlacements(placements: WorkPlacement[]): WorkPlacement[] {
  return [...placements].sort((a, b) => {
    const aFull = hasAllPlacementAccess(a.name) ? 0 : 1;
    const bFull = hasAllPlacementAccess(b.name) ? 0 : 1;
    if (aFull !== bFull) return aFull - bFull;
    const nameDiff = naturalCompare(a.name, b.name);
    if (nameDiff !== 0) return nameDiff;
    return (a.sortOrder ?? 0) - (b.sortOrder ?? 0);
  });
}

export function sortInventoryDestinations(destinations: InventoryDestination[]): InventoryDestination[] {
  return [...destinations].sort((a, b) => {
    const nameDiff = naturalCompare(a.name, b.name);
    if (nameDiff !== 0) return nameDiff;
    return (a.sortOrder ?? 0) - (b.sortOrder ?? 0);
  });
}

export function sortInventoryCatalog(items: InventoryCatalogItem[]): InventoryCatalogItem[] {
  return [...items].sort((a, b) => {
    const numDiff = naturalCompare(a.itemNumber, b.itemNumber);
    if (numDiff !== 0) return numDiff;
    return naturalCompare(a.itemName, b.itemName);
  });
}

export function sortInventoryItems(items: InventoryItem[]): InventoryItem[] {
  return [...items].sort((a, b) => {
    const fieldDiff = naturalCompare(a.fieldLocation || a.fieldName, b.fieldLocation || b.fieldName);
    if (fieldDiff !== 0) return fieldDiff;
    const numDiff = naturalCompare(a.itemNumber, b.itemNumber);
    if (numDiff !== 0) return numDiff;
    return naturalCompare(a.itemName, b.itemName);
  });
}

export function buildUnifiedInventoryCatalog(
  catalogDocs: InventoryCatalogItem[],
  rawFieldItems: InventoryItem[]
): InventoryCatalogItem[] {
  const byNumber = new Map<string, InventoryCatalogItem>();
  for (const cat of catalogDocs) {
    const key = (cat.itemNumber || '').trim().toLowerCase();
    if (key) byNumber.set(key, cat);
  }
  for (const raw of rawFieldItems) {
    const num = (raw.itemNumber || '').trim();
    const key = num.toLowerCase();
    if (!key || byNumber.has(key)) continue;
    const name = (raw.itemName || '').trim();
    if (!name) continue;
    byNumber.set(key, {
      id: raw.catalogItemId || `legacy_cat_${key.replace(/[^a-z0-9]+/g, '_')}`,
      workspaceId: raw.workspaceId || EiSeedDefaults.SHARED_WORKSPACE_ID,
      userId: raw.userId || '',
      itemNumber: num,
      itemName: name,
      unit: (raw.unit || 'ea').trim() || 'ea',
      unitPrice: Math.max(0, Number(raw.unitPrice) || 0),
      qrCode: (raw.qrCode || num).trim(),
      createdAt: raw.createdAt ?? null,
      updatedAt: raw.updatedAt ?? null,
    });
  }
  return sortInventoryCatalog(Array.from(byNumber.values()));
}

export function hydrateInventoryItemsWithCatalog(
  rawFieldItems: InventoryItem[],
  catalogItems: InventoryCatalogItem[]
): InventoryItem[] {
  const catalogById = new Map<string, InventoryCatalogItem>();
  const catalogByNumber = new Map<string, InventoryCatalogItem>();
  for (const cat of catalogItems) {
    if (cat.id) catalogById.set(cat.id, cat);
    const key = (cat.itemNumber || '').trim().toLowerCase();
    if (key && !catalogByNumber.has(key)) catalogByNumber.set(key, cat);
  }

  return sortInventoryItems(
    rawFieldItems.map((raw) => {
      const cat =
        (raw.catalogItemId ? catalogById.get(raw.catalogItemId) : undefined) ||
        catalogByNumber.get((raw.itemNumber || '').trim().toLowerCase());
      const resolvedFieldName = (raw.fieldLocation || raw.fieldName || '').trim();
      const resolvedNumber = (cat?.itemNumber || raw.itemNumber || '').trim();
      const resolvedName = (cat?.itemName || raw.itemName || resolvedNumber).trim();
      const resolvedUnit = (cat?.unit || raw.unit || 'ea').trim() || 'ea';
      const resolvedUnitPrice = Math.max(0, cat?.unitPrice ?? (Number(raw.unitPrice) || 0));
      const resolvedQr = (cat?.qrCode || raw.qrCode || resolvedNumber).trim();
      const initialStock = Math.max(0, Number(raw.initialStock) || 0);
      return {
        ...raw,
        catalogItemId: raw.catalogItemId || cat?.id,
        fieldName: resolvedFieldName,
        fieldLocation: resolvedFieldName,
        itemNumber: resolvedNumber,
        itemName: resolvedName,
        unit: resolvedUnit,
        unitPrice: resolvedUnitPrice,
        totalPrice: initialStock * resolvedUnitPrice,
        qrCode: resolvedQr,
      };
    })
  );
}

export function sortInventoryTransactions(txs: InventoryTransaction[]): InventoryTransaction[] {
  return [...txs].sort((a, b) => {
    const dateDiff = EiSortHelpers.parseDateSortKey(b.txDate) - EiSortHelpers.parseDateSortKey(a.txDate);
    if (dateDiff !== 0) return dateDiff;
    const tsB = EiSortHelpers.timestampMillis(b.updatedAt) || EiSortHelpers.timestampMillis(b.createdAt);
    const tsA = EiSortHelpers.timestampMillis(a.updatedAt) || EiSortHelpers.timestampMillis(a.createdAt);
    if (tsB !== tsA) return tsB - tsA;
    const fieldDiff = naturalCompare(a.fieldName, b.fieldName);
    if (fieldDiff !== 0) return fieldDiff;
    const numDiff = naturalCompare(a.itemNumber, b.itemNumber);
    if (numDiff !== 0) return numDiff;
    return naturalCompare(a.itemName, b.itemName);
  });
}

export function computeInventoryStockSummaries(
  items: InventoryItem[],
  transactions: InventoryTransaction[]
): InventoryStockSummary[] {
  const inByItemId = new Map<string, number>();
  const outByItemId = new Map<string, number>();

  for (const tx of transactions) {
    const qty = Math.max(0, Number(tx.quantity) || 0);
    if (tx.txType === 'IN') {
      inByItemId.set(tx.itemId, (inByItemId.get(tx.itemId) ?? 0) + qty);
    } else if (tx.txType === 'OUT') {
      outByItemId.set(tx.itemId, (outByItemId.get(tx.itemId) ?? 0) + qty);
    }
  }

  return sortInventoryItems(items).map((item) => {
    const stockAwal = Math.max(0, Number(item.initialStock) || 0);
    const totalIn = inByItemId.get(item.id) ?? 0;
    const totalOut = outByItemId.get(item.id) ?? 0;
    const sisaStock = stockAwal + totalIn - totalOut;
    const unitPrice = Math.max(0, Number(item.unitPrice) || 0);
    return {
      item,
      fieldName: item.fieldName,
      itemNumber: item.itemNumber,
      itemName: item.itemName,
      stockAwal,
      totalIn,
      totalOut,
      sisaStock,
      unitPrice,
      stockAwalTotalValue: stockAwal * unitPrice,
      totalInValue: totalIn * unitPrice,
      totalOutValue: totalOut * unitPrice,
      sisaTotalValue: sisaStock * unitPrice,
    };
  });
}

export function parseUnitStatusState(raw?: string | null): UnitStatusState {
  const clean = (raw || '').trim().toLowerCase();
  if (clean === 'shutdown' || clean === 'shut down' || clean === 'off' || clean === 'mati') {
    return UnitStatusState.SHUTDOWN;
  }
  if (clean === 'standby' || clean === 'stand by' || clean === 'ready' || clean === 'siap') {
    return UnitStatusState.STANDBY;
  }
  return UnitStatusState.RUNNING;
}

export function sortUnitStatuses(records: UnitStatusRecord[]): UnitStatusRecord[] {
  return [...records].sort((a, b) => {
    const orderDiff = (a.unitOrder || 0) - (b.unitOrder || 0);
    if (orderDiff !== 0) return orderDiff;
    return naturalCompare(a.unitNumber, b.unitNumber);
  });
}
