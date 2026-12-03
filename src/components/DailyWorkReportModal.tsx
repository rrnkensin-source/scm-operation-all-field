import { useMemo, useState, type FormEvent } from 'react';
import {
  Calendar,
  Loader2,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import {
  ALL_WORK_PLACEMENTS_LABEL,
  DailyReportCategory,
  DailyReportStatus,
  EiSeedDefaults,
  formatDisplayDate,
  formatWorkPlacementList,
  hasAllPlacementAccess,
  isAllPlacementValue,
  normalizeWorkPlacement,
  parseDailyReportCategory,
  parseDailyReportStatus,
  parseWorkPlacementList,
  resolveDailyReportPhotos,
  sanitizePersonNameOnly,
  toDateInputValue,
  type DailyWorkReport,
  type InventoryMovementType,
  type TeamMember,
} from '../models/eiModels';
import { PhotoUploaderSection } from './PhotoUploaderSection';
import { PlacementMultiSelectField } from './PlacementMultiSelectField';

export interface DailyReportSubmitPayload {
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
  inventoryMovementType: InventoryMovementType;
}

interface DailyWorkReportModalProps {
  mode: 'create' | 'edit' | 'photo';
  initialCategory: DailyReportCategory;
  existingReport?: DailyWorkReport | null;
  teamMembers: TeamMember[];
  defaultTechnicianName: string;
  placementOptions?: string[];
  defaultWorkPlacement?: string;
  allowSelectPlacement?: boolean;
  allowAllWorkPlacements?: boolean;
  restrictedPlacement?: string | null;
  canEdit: boolean;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (payload: DailyReportSubmitPayload) => Promise<void>;
  onUpdatePhotos?: (photoUris: string[]) => Promise<void>;
  onCycleStatus?: () => Promise<void>;
  onSwitchToEdit?: () => void;
  onDelete?: () => Promise<void>;
  onPreviewImage: (url: string, caption: string) => void;
  onToast: (msg: string) => void;
}

export function DailyWorkReportModal({
  mode,
  initialCategory,
  existingReport,
  teamMembers,
  defaultTechnicianName,
  placementOptions = [],
  defaultWorkPlacement = '',
  allowSelectPlacement = true,
  allowAllWorkPlacements = true,
  restrictedPlacement = null,
  canEdit,
  isSubmitting,
  onClose,
  onSubmit,
  onUpdatePhotos,
  onCycleStatus,
  onSwitchToEdit,
  onDelete,
  onPreviewImage,
  onToast,
}: DailyWorkReportModalProps) {
  const isEditMode = mode === 'edit' && Boolean(existingReport);
  const isPhotoMode = mode === 'photo' && Boolean(existingReport);

  const techOptions = (() => {
    const names = teamMembers
      .map((m) => sanitizePersonNameOnly(m.name))
      .filter(Boolean);
    const unique = Array.from(new Set(names));
    const base =
      unique.length > 0
        ? unique
        : [
            EiSeedDefaults.TEKNISI_1_NAME,
            EiSeedDefaults.TEKNISI_2_NAME,
            EiSeedDefaults.TEKNISI_3_NAME,
            EiSeedDefaults.TEKNISI_4_NAME,
            EiSeedDefaults.TEKNISI_5_NAME,
            EiSeedDefaults.TEKNISI_6_NAME,
          ];
    const existingTech = existingReport
      ? sanitizePersonNameOnly(existingReport.technicianName)
      : '';
    if (existingTech && !base.some((x) => x.toLowerCase() === existingTech.toLowerCase())) {
      return [existingTech, ...base];
    }
    return base;
  })();

  const memberPlacementMap = useMemo(() => {
    const map = new Map<string, string>();
    teamMembers.forEach((m) => {
      const key = sanitizePersonNameOnly(m.name).toLowerCase();
      const wp = normalizeWorkPlacement(m.workPlacement);
      if (key && wp) map.set(key, wp);
    });
    return map;
  }, [teamMembers]);

  const initialTech = (() => {
    const existingTech = existingReport
      ? sanitizePersonNameOnly(existingReport.technicianName)
      : '';
    if (existingTech) return existingTech;
    const cleanDefault = sanitizePersonNameOnly(defaultTechnicianName);
    const match = techOptions.find((t) => t.toLowerCase() === cleanDefault.toLowerCase());
    return match || techOptions[0] || EiSeedDefaults.TEKNISI_1_NAME;
  })();

  const toTimeInputValue = (raw?: string | null, fallback = '08:00'): string => {
    const clean = (raw || '').trim().replace('.', ':');
    const match = /^(\d{1,2}):(\d{1,2})$/.exec(clean);
    if (!match) return fallback;
    const hh = String(Math.min(23, Math.max(0, parseInt(match[1], 10)))).padStart(2, '0');
    const mm = String(Math.min(59, Math.max(0, parseInt(match[2], 10)))).padStart(2, '0');
    return `${hh}:${mm}`;
  };

  const cleanPlacementOptions = useMemo(() => {
    const set = new Set<string>();
    placementOptions.forEach((opt) => {
      parseWorkPlacementList(opt).forEach((item) => {
        if (!isAllPlacementValue(item)) set.add(item);
      });
    });
    if (existingReport?.workPlacement) {
      parseWorkPlacementList(existingReport.workPlacement).forEach((item) => {
        if (!isAllPlacementValue(item)) set.add(item);
      });
    }
    return Array.from(set);
  }, [placementOptions, existingReport?.workPlacement]);

  const [workDateInput, setWorkDateInput] = useState(() =>
    toDateInputValue(existingReport?.workDate || new Date())
  );
  const [technicianName, setTechnicianName] = useState(initialTech);
  const [placementTouched, setPlacementTouched] = useState(
    Boolean(existingReport?.workPlacement?.trim())
  );
  const [workPlacement, setWorkPlacement] = useState(() => {
    const existingWp = normalizeWorkPlacement(existingReport?.workPlacement);
    if (existingWp) {
      if (isAllPlacementValue(existingWp)) return ALL_WORK_PLACEMENTS_LABEL;
      return formatWorkPlacementList(parseWorkPlacementList(existingWp)) || existingWp;
    }
    if (!allowSelectPlacement && (restrictedPlacement || defaultWorkPlacement)) {
      return restrictedPlacement || defaultWorkPlacement;
    }
    const initialMemberRaw =
      memberPlacementMap.get(sanitizePersonNameOnly(initialTech).toLowerCase()) || '';
    const initialMemberList = parseWorkPlacementList(initialMemberRaw);
    if (initialMemberList.length >= 1 && !initialMemberList.some((p) => hasAllPlacementAccess(p))) {
      return formatWorkPlacementList(initialMemberList);
    }
    if (defaultWorkPlacement && !hasAllPlacementAccess(defaultWorkPlacement)) {
      return formatWorkPlacementList(parseWorkPlacementList(defaultWorkPlacement)) || defaultWorkPlacement;
    }
    return allowAllWorkPlacements
      ? ALL_WORK_PLACEMENTS_LABEL
      : formatWorkPlacementList(cleanPlacementOptions);
  });

  const selectedMemberPlacement =
    memberPlacementMap.get(sanitizePersonNameOnly(technicianName).toLowerCase()) || '';
  const isPlacementLocked = !allowSelectPlacement;
  const effectivePlacement = isPlacementLocked
    ? normalizeWorkPlacement(
        restrictedPlacement || defaultWorkPlacement || selectedMemberPlacement || workPlacement
      )
    : isAllPlacementValue(workPlacement)
    ? ALL_WORK_PLACEMENTS_LABEL
    : formatWorkPlacementList(parseWorkPlacementList(workPlacement));

  const [category, setCategory] = useState<DailyReportCategory>(
    existingReport ? parseDailyReportCategory(existingReport.category) : initialCategory
  );
  const [equipmentName, setEquipmentName] = useState(existingReport?.equipmentName || '');
  const [workLocation, setWorkLocation] = useState(existingReport?.workLocation || '');
  const [activityDescription, setActivityDescription] = useState(
    existingReport?.activityDescription || ''
  );
  const [startTime, setStartTime] = useState(() =>
    toTimeInputValue(existingReport?.startTime, '08:00')
  );
  const [endTime, setEndTime] = useState(() =>
    toTimeInputValue(existingReport?.endTime, '09:00')
  );
  const [workResult, setWorkResult] = useState(existingReport?.workResult || '');
  const [status, setStatus] = useState<DailyReportStatus>(
    existingReport ? parseDailyReportStatus(existingReport.status) : DailyReportStatus.PROSES
  );
  const [issuesFound, setIssuesFound] = useState(existingReport?.issuesFound || '-');
  const [photoUris, setPhotoUris] = useState<string[]>(
    existingReport ? resolveDailyReportPhotos(existingReport) : []
  );

  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const handleTechnicianChange = (nextTech: string) => {
    setTechnicianName(nextTech);
    if (!allowSelectPlacement) {
      if (restrictedPlacement || defaultWorkPlacement) {
        setWorkPlacement(restrictedPlacement || defaultWorkPlacement);
      }
      return;
    }
    if (placementTouched) return;
    const memberWp = memberPlacementMap.get(sanitizePersonNameOnly(nextTech).toLowerCase()) || '';
    const nextList = parseWorkPlacementList(memberWp);
    if (nextList.length >= 1 && !nextList.some((p) => hasAllPlacementAccess(p))) {
      setWorkPlacement(formatWorkPlacementList(nextList));
    } else if (defaultWorkPlacement && !hasAllPlacementAccess(defaultWorkPlacement)) {
      setWorkPlacement(
        formatWorkPlacementList(parseWorkPlacementList(defaultWorkPlacement)) || defaultWorkPlacement
      );
    } else {
      setWorkPlacement(
        allowAllWorkPlacements
          ? ALL_WORK_PLACEMENTS_LABEL
          : formatWorkPlacementList(cleanPlacementOptions)
      );
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!technicianName.trim()) {
      setError('Nama teknisi wajib dipilih.');
      return;
    }
    if (!effectivePlacement) {
      setError('Penempatan Kerja / Field wajib dipilih minimal 1 lokasi.');
      return;
    }
    if (!equipmentName.trim()) {
      setError('Nama equipment wajib diisi.');
      return;
    }
    if (!workLocation.trim()) {
      setError('Lokasi pekerjaan wajib diisi.');
      return;
    }
    if (!activityDescription.trim()) {
      setError('Deskripsi aktivitas wajib diisi.');
      return;
    }
    if (!workResult.trim()) {
      setError('Hasil pekerjaan wajib diisi.');
      return;
    }

    setError(null);

    await onSubmit({
      workDate: formatDisplayDate(workDateInput),
      technicianName,
      workPlacement: effectivePlacement,
      category,
      equipmentName,
      workLocation,
      activityDescription,
      startTime: (startTime || '08:00').replace(':', '.'),
      endTime: (endTime || '09:00').replace(':', '.'),
      workResult,
      status,
      issuesFound,
      photoUris,
      inventoryMovementType: 'NONE',
    });
  };

  if (isPhotoMode && existingReport) {
    return (
      <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#162742]/60 p-0 backdrop-blur-xs sm:items-center sm:p-4">
        <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-[28px] border border-[#D5E2F4] bg-white p-5 shadow-2xl sm:rounded-[28px] sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="inline-block rounded-lg bg-[#EAF2FF] px-2.5 py-1 text-[11px] font-bold text-[#1554B5]">
                {existingReport.category} • {existingReport.reportCode}
              </span>
              <h3 className="mt-1.5 text-lg font-extrabold text-[#162742]">
                {existingReport.equipmentName}
              </h3>
              <p className="text-xs text-[#526684]">
                {sanitizePersonNameOnly(existingReport.technicianName)} •{' '}
                {formatDisplayDate(existingReport.workDate)} ({existingReport.startTime}–
                {existingReport.endTime} WIB)
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-[#EBF2FC] text-[#162742] hover:bg-[#D6E6FF]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-3 space-y-2 rounded-xl bg-[#F1F6FD] p-3 text-xs text-[#162742]">
            <p>
              <span className="font-bold">Aktivitas:</span> {existingReport.activityDescription}
            </p>
            <p>
              <span className="font-bold">Hasil:</span> {existingReport.workResult || '-'}
            </p>
            <p>
              <span className="font-bold">Lokasi:</span> {existingReport.workLocation}
            </p>
            <p>
              <span className="font-bold">Kendala:</span> {existingReport.issuesFound || '-'}
            </p>
          </div>

          {canEdit && (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {onCycleStatus && (
                <button
                  type="button"
                  onClick={onCycleStatus}
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#EAF2FF] px-3.5 py-2 text-xs font-bold text-[#1554B5] hover:bg-[#D6E6FF]"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Status: {existingReport.status} (Ubah)
                </button>
              )}
              {onSwitchToEdit && (
                <button
                  type="button"
                  onClick={onSwitchToEdit}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#D5E2F4] bg-white px-3.5 py-2 text-xs font-bold text-[#162742] hover:bg-[#F1F6FD]"
                >
                  Edit Laporan Harian
                </button>
              )}
            </div>
          )}

          <div className="mt-4">
            <PhotoUploaderSection
              title="Foto Dokumentasi Harian (maks 4)"
              photos={photoUris}
              disabled={isSubmitting || !canEdit}
              onChange={(next) => {
                if (!canEdit) return;
                setPhotoUris(next);
                onUpdatePhotos?.(next);
              }}
              onPreview={onPreviewImage}
              onToast={onToast}
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#162742]/60 p-0 backdrop-blur-xs sm:items-center sm:p-4">
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-[28px] border border-[#D5E2F4] bg-white p-5 shadow-2xl sm:rounded-[28px] sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="inline-block rounded-lg bg-[#EAF2FF] px-2.5 py-1 text-[11px] font-bold uppercase text-[#1554B5]">
              {category}
            </span>
            <h3 className="mt-1.5 text-lg font-extrabold text-[#162742]">
              {isEditMode ? `Edit ${existingReport?.reportCode}` : 'Daily Work Report'}
            </h3>
            <p className="text-xs text-[#526684]">
              Lengkapi laporan aktivitas harian, jam kerja, hasil &amp; dokumentasi lapangan.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-[#EBF2FC] text-[#162742] hover:bg-[#D6E6FF]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 flex items-center justify-between text-xs font-bold text-[#162742]">
                <span>1. Tanggal Pekerjaan</span>
                <span className="rounded bg-[#EEF5FF] px-1.5 py-0.5 text-[10px] font-extrabold text-[#1554B5]">
                  {formatDisplayDate(workDateInput)}
                </span>
              </label>
              <div className="relative">
                <Calendar className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#1554B5]" />
                <input
                  type="date"
                  value={workDateInput}
                  onChange={(e) => setWorkDateInput(e.target.value)}
                  className="w-full rounded-xl border border-[#D5E2F4] bg-white py-2.5 pr-3 pl-9 text-sm font-bold text-[#162742] focus:border-[#2573E8] focus:outline-none"
                  required
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[#162742]">
                2. Nama Teknisi
              </label>
              <select
                value={technicianName}
                onChange={(e) => handleTechnicianChange(e.target.value)}
                className="w-full rounded-xl border border-[#D5E2F4] bg-white px-3.5 py-2.5 text-sm text-[#162742] focus:border-[#2573E8] focus:outline-none"
              >
                {techOptions.map((n) => {
                  const wp = memberPlacementMap.get(n.toLowerCase());
                  return (
                    <option key={n} value={n}>
                      {wp ? `${n} (${wp})` : n}
                    </option>
                  );
                })}
              </select>
            </div>
          </div>

          <PlacementMultiSelectField
            isLocked={isPlacementLocked}
            lockedValue={effectivePlacement}
            options={cleanPlacementOptions}
            value={workPlacement}
            allowGlobalAllOption={allowAllWorkPlacements}
            onChange={(next) => {
              setPlacementTouched(true);
              setWorkPlacement(next);
              setError(null);
            }}
          />

          <div>
            <label className="mb-1.5 block text-xs font-bold text-[#162742]">
              3. Kategori Pekerjaan
            </label>
            <div className="flex flex-wrap gap-1.5">
              {Object.values(DailyReportCategory).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${
                    category === cat
                      ? 'bg-[#1554B5] text-white'
                      : 'border border-[#D5E2F4] bg-[#F1F6FD] text-[#526684] hover:bg-[#EAF2FF]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-[#162742]">
                4. Nama Equipment
              </label>
              <input
                type="text"
                maxLength={140}
                value={equipmentName}
                onChange={(e) => {
                  setEquipmentName(e.target.value);
                  setError(null);
                }}
                placeholder="Contoh: Pressure Transmitter PT-101"
                className="w-full rounded-xl border border-[#D5E2F4] bg-white px-3.5 py-2.5 text-sm text-[#162742] focus:border-[#2573E8] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[#162742]">
                5. Lokasi Pekerjaan
              </label>
              <input
                type="text"
                maxLength={140}
                value={workLocation}
                onChange={(e) => {
                  setWorkLocation(e.target.value);
                  setError(null);
                }}
                placeholder="Contoh: Compressor Area / Workshop"
                className="w-full rounded-xl border border-[#D5E2F4] bg-white px-3.5 py-2.5 text-sm text-[#162742] focus:border-[#2573E8] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#162742]">
              6. Deskripsi Aktivitas
            </label>
            <textarea
              rows={2}
              maxLength={1000}
              value={activityDescription}
              onChange={(e) => {
                setActivityDescription(e.target.value);
                setError(null);
              }}
              placeholder="Contoh: Pemeriksaan & kalibrasi zero-span transmitter 4-20mA"
              className="w-full rounded-xl border border-[#D5E2F4] bg-white px-3.5 py-2.5 text-sm text-[#162742] focus:border-[#2573E8] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-bold text-[#162742]">
                7. Jam Mulai (WIB)
              </label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full rounded-xl border border-[#D5E2F4] bg-white px-3.5 py-2.5 font-mono text-sm font-bold text-[#162742] focus:border-[#2573E8] focus:outline-none"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[#162742]">
                8. Jam Selesai (WIB)
              </label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full rounded-xl border border-[#D5E2F4] bg-white px-3.5 py-2.5 font-mono text-sm font-bold text-[#162742] focus:border-[#2573E8] focus:outline-none"
                required
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#162742]">
              9. Hasil Pekerjaan
            </label>
            <textarea
              rows={2}
              maxLength={500}
              value={workResult}
              onChange={(e) => {
                setWorkResult(e.target.value);
                setError(null);
              }}
              placeholder="Contoh: Transmitter terkalibrasi normal, deviasi < 0.2%"
              className="w-full rounded-xl border border-[#D5E2F4] bg-white px-3.5 py-2.5 text-sm text-[#162742] focus:border-[#2573E8] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-bold text-[#162742]">
                10. Status Pekerjaan
              </label>
              <div className="flex flex-wrap gap-2">
                {Object.values(DailyReportStatus).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatus(st)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                      status === st
                        ? 'bg-[#1554B5] text-white'
                        : 'border border-[#D5E2F4] bg-[#F1F6FD] text-[#526684]'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[#162742]">
                11. Kendala / Temuan
              </label>
              <input
                type="text"
                maxLength={500}
                value={issuesFound}
                onChange={(e) => setIssuesFound(e.target.value)}
                placeholder="Isi '-' jika tidak ada kendala"
                className="w-full rounded-xl border border-[#D5E2F4] bg-white px-3.5 py-2.5 text-sm text-[#162742] focus:border-[#2573E8] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-[#162742]">
              12. Foto Dokumentasi
            </label>
            <PhotoUploaderSection
              title="Foto Dokumentasi Harian (maks 4)"
              photos={photoUris}
              onChange={setPhotoUris}
              onPreview={onPreviewImage}
              onToast={onToast}
            />
          </div>

          {error && (
            <p className="rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-3 py-2 text-xs font-semibold text-[#E11D48]">
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EBF2FC] pt-3">
            {isEditMode && canEdit && onDelete ? (
              confirmDelete ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={onDelete}
                    className="inline-flex items-center gap-1 rounded-xl bg-[#E11D48] px-3.5 py-2 text-xs font-bold text-white hover:bg-rose-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Konfirmasi Hapus
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="rounded-xl px-3 py-2 text-xs font-semibold text-[#526684] hover:bg-[#F1F6FD]"
                  >
                    Batal
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-3.5 py-2 text-xs font-bold text-[#E11D48] hover:bg-rose-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Hapus Laporan
                </button>
              )
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-[#D5E2F4] px-4 py-2.5 text-xs font-bold text-[#526684] hover:bg-[#F1F6FD]"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex items-center gap-2 rounded-xl bg-[#1554B5] px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#2573E8] disabled:opacity-60"
              >
                {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                {isEditMode ? 'Simpan Perubahan' : 'Simpan Daily Report'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
