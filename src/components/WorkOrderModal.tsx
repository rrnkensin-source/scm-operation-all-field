import { useMemo, useState, type FormEvent } from 'react';
import { Calendar, Loader2, RefreshCw, Trash2, X } from 'lucide-react';
import {
  ALL_WORK_PLACEMENTS_LABEL,
  EiSeedDefaults,
  formatDisplayDate,
  formatWorkPlacementList,
  hasAllPlacementAccess,
  isAllPlacementValue,
  normalizeWorkPlacement,
  parseWorkOrderCategory,
  parseWorkOrderStatus,
  parseWorkPlacementList,
  resolveAfterPhotos,
  resolveBeforePhotos,
  sanitizePersonNameOnly,
  toDateInputValue,
  WorkOrderCategory,
  WorkOrderStatus,
  type TeamMember,
  type WorkOrder,
} from '../models/eiModels';
import { PhotoUploaderSection } from './PhotoUploaderSection';
import { PlacementMultiSelectField } from './PlacementMultiSelectField';

interface WorkOrderModalProps {
  mode: 'create' | 'edit' | 'photo';
  initialCategory: WorkOrderCategory;
  existingWorkOrder?: WorkOrder | null;
  teamMembers: TeamMember[];
  defaultTechnicianName: string;
  placementOptions?: string[];
  defaultWorkPlacement?: string;
  allowSelectPlacement?: boolean;
  allowAllWorkPlacements?: boolean;
  canEdit?: boolean;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (payload: {
    category: WorkOrderCategory;
    equipmentTag: string;
    technician: string;
    workPlacement?: string;
    description: string;
    status: WorkOrderStatus;
    reportDate: string;
    beforePhotoUris: string[];
    afterPhotoUris: string[];
  }) => Promise<void>;
  onUpdatePhotos?: (isBefore: boolean, photoUris: string[]) => Promise<void>;
  onCycleStatus?: () => Promise<void>;
  onSwitchToEdit?: () => void;
  onDelete?: () => Promise<void>;
  onPreviewImage: (url: string, caption: string) => void;
  onToast: (msg: string) => void;
}

export function WorkOrderModal({
  mode,
  initialCategory,
  existingWorkOrder,
  teamMembers,
  defaultTechnicianName,
  placementOptions = [],
  defaultWorkPlacement = '',
  allowSelectPlacement = true,
  allowAllWorkPlacements = true,
  canEdit = true,
  isSubmitting,
  onClose,
  onSubmit,
  onUpdatePhotos,
  onCycleStatus,
  onSwitchToEdit,
  onDelete,
  onPreviewImage,
  onToast,
}: WorkOrderModalProps) {
  const isEditMode = mode === 'edit' && Boolean(existingWorkOrder);
  const isPhotoMode = mode === 'photo' && Boolean(existingWorkOrder);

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
    const existingTech = existingWorkOrder
      ? sanitizePersonNameOnly(existingWorkOrder.technician)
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
    const existingTech = existingWorkOrder
      ? sanitizePersonNameOnly(existingWorkOrder.technician)
      : '';
    if (existingTech) return existingTech;
    const cleanDefault = sanitizePersonNameOnly(defaultTechnicianName);
    const match = techOptions.find((t) => t.toLowerCase() === cleanDefault.toLowerCase());
    return match || techOptions[0] || EiSeedDefaults.TEKNISI_1_NAME;
  })();

  const [category, setCategory] = useState<WorkOrderCategory>(
    existingWorkOrder ? parseWorkOrderCategory(existingWorkOrder.category) : initialCategory
  );
  const [reportDateInput, setReportDateInput] = useState(() =>
    toDateInputValue(existingWorkOrder?.reportDate || new Date())
  );
  const [equipmentTag, setEquipmentTag] = useState(existingWorkOrder?.equipmentTag || '');
  const [technician, setTechnician] = useState(initialTech);

  const cleanPlacementOptions = useMemo(() => {
    const set = new Set<string>();
    placementOptions.forEach((opt) => {
      parseWorkPlacementList(opt).forEach((item) => {
        if (!isAllPlacementValue(item)) set.add(item);
      });
    });
    if (existingWorkOrder?.workPlacement) {
      parseWorkPlacementList(existingWorkOrder.workPlacement).forEach((item) => {
        if (!isAllPlacementValue(item)) set.add(item);
      });
    }
    return Array.from(set);
  }, [placementOptions, existingWorkOrder?.workPlacement]);

  const [placementTouched, setPlacementTouched] = useState(
    Boolean(existingWorkOrder?.workPlacement?.trim())
  );
  const [workPlacement, setWorkPlacement] = useState(() => {
    const existingWp = normalizeWorkPlacement(existingWorkOrder?.workPlacement);
    if (existingWp) {
      if (isAllPlacementValue(existingWp)) return ALL_WORK_PLACEMENTS_LABEL;
      return formatWorkPlacementList(parseWorkPlacementList(existingWp)) || existingWp;
    }
    if (!allowSelectPlacement && defaultWorkPlacement) return defaultWorkPlacement;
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

  const [description, setDescription] = useState(existingWorkOrder?.description || '');
  const [status, setStatus] = useState<WorkOrderStatus>(
    existingWorkOrder ? parseWorkOrderStatus(existingWorkOrder.status) : WorkOrderStatus.OPEN
  );
  const [beforePhotos, setBeforePhotos] = useState<string[]>(
    existingWorkOrder ? resolveBeforePhotos(existingWorkOrder) : []
  );
  const [afterPhotos, setAfterPhotos] = useState<string[]>(
    existingWorkOrder ? resolveAfterPhotos(existingWorkOrder) : []
  );
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const selectedMemberPlacement =
    memberPlacementMap.get(sanitizePersonNameOnly(technician).toLowerCase()) || '';
  const isPlacementLocked = !allowSelectPlacement;
  const effectivePlacement = isPlacementLocked
    ? normalizeWorkPlacement(defaultWorkPlacement || selectedMemberPlacement || workPlacement)
    : isAllPlacementValue(workPlacement)
    ? ALL_WORK_PLACEMENTS_LABEL
    : formatWorkPlacementList(parseWorkPlacementList(workPlacement));

  const handleTechnicianChange = (nextTech: string) => {
    setTechnician(nextTech);
    if (!allowSelectPlacement) {
      if (defaultWorkPlacement) setWorkPlacement(defaultWorkPlacement);
      return;
    }
    if (placementTouched) return;
    const nextWp = memberPlacementMap.get(sanitizePersonNameOnly(nextTech).toLowerCase()) || '';
    const nextList = parseWorkPlacementList(nextWp);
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
    if (!equipmentTag.trim()) {
      setError('Tag Number / Pekerjaan wajib diisi.');
      return;
    }
    if (!technician.trim()) {
      setError('Teknisi / PIC pelaksana wajib dipilih.');
      return;
    }
    if (!effectivePlacement) {
      setError('Penempatan Kerja / Field wajib dipilih minimal 1 lokasi.');
      return;
    }
    if (!description.trim()) {
      setError('Deskripsi temuan / pekerjaan wajib diisi.');
      return;
    }
    setError(null);
    await onSubmit({
      category,
      equipmentTag,
      technician,
      workPlacement: effectivePlacement,
      description,
      status,
      reportDate: formatDisplayDate(reportDateInput),
      beforePhotoUris: beforePhotos,
      afterPhotoUris: afterPhotos,
    });
  };

  if (isPhotoMode && existingWorkOrder) {
    return (
      <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#162742]/60 p-0 backdrop-blur-xs sm:items-center sm:p-4">
        <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-[28px] border border-[#D5E2F4] bg-white p-5 shadow-2xl sm:rounded-[28px] sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="inline-block rounded-lg bg-[#EAF2FF] px-2.5 py-1 text-[11px] font-bold text-[#1554B5]">
                {existingWorkOrder.category} • {existingWorkOrder.woCode}
              </span>
              <h3 className="mt-1.5 text-lg font-extrabold text-[#162742]">
                {existingWorkOrder.equipmentTag}
              </h3>
              <p className="text-xs text-[#526684]">
                PIC: {sanitizePersonNameOnly(existingWorkOrder.technician)} •{' '}
                {existingWorkOrder.reportDate
                  ? formatDisplayDate(existingWorkOrder.reportDate)
                  : '-'}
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

          <p className="mt-3 rounded-xl bg-[#F1F6FD] p-3 text-xs leading-relaxed text-[#526684]">
            {existingWorkOrder.description}
          </p>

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
                  Status: {existingWorkOrder.status} (Ubah)
                </button>
              )}
              {onSwitchToEdit && (
                <button
                  type="button"
                  onClick={onSwitchToEdit}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#D5E2F4] bg-white px-3.5 py-2 text-xs font-bold text-[#162742] hover:bg-[#F1F6FD]"
                >
                  Edit Detail Work Order
                </button>
              )}
            </div>
          )}

          <div className="mt-4 space-y-4">
            <PhotoUploaderSection
              title="Foto Sebelum Pekerjaan"
              photos={beforePhotos}
              disabled={isSubmitting || !canEdit}
              onChange={(next) => {
                if (!canEdit) return;
                setBeforePhotos(next);
                onUpdatePhotos?.(true, next);
              }}
              onPreview={onPreviewImage}
              onToast={onToast}
            />
            <PhotoUploaderSection
              title="Foto Sesudah Pekerjaan"
              photos={afterPhotos}
              disabled={isSubmitting || !canEdit}
              onChange={(next) => {
                if (!canEdit) return;
                setAfterPhotos(next);
                onUpdatePhotos?.(false, next);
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
              {isEditMode ? `Edit ${existingWorkOrder?.woCode}` : 'Buat Work Order / Aktivitas EII'}
            </h3>
            <p className="text-xs text-[#526684]">
              Tersinkronisasi langsung dengan aplikasi Android E&I Team.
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

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* Category Pills */}
          <div>
            <label className="mb-1.5 block text-xs font-bold text-[#162742]">
              Kategori Pekerjaan
            </label>
            <div className="flex flex-wrap gap-1.5">
              {Object.values(WorkOrderCategory).map((cat) => (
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

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 flex items-center justify-between text-xs font-bold text-[#162742]">
                <span>Tanggal WO</span>
                <span className="rounded bg-[#EEF5FF] px-1.5 py-0.5 text-[10px] font-extrabold text-[#1554B5]">
                  {formatDisplayDate(reportDateInput)}
                </span>
              </label>
              <div className="relative">
                <Calendar className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#1554B5]" />
                <input
                  type="date"
                  value={reportDateInput}
                  onChange={(e) => setReportDateInput(e.target.value)}
                  className="w-full rounded-xl border border-[#D5E2F4] bg-white py-2.5 pr-3 pl-9 text-sm font-bold text-[#162742] focus:border-[#2573E8] focus:outline-none"
                  required
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[#162742]">
                Tag Number / Nama Pekerjaan
              </label>
              <input
                type="text"
                maxLength={120}
                value={equipmentTag}
                onChange={(e) => {
                  setEquipmentTag(e.target.value);
                  setError(null);
                }}
                placeholder="Contoh: PT-101A / Motor MTR-204"
                className="w-full rounded-xl border border-[#D5E2F4] bg-white px-3.5 py-2.5 text-sm text-[#162742] focus:border-[#2573E8] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[#162742]">
                Teknisi / PIC Pelaksana
              </label>
              <select
                value={technician}
                onChange={(e) => handleTechnicianChange(e.target.value)}
                className="w-full rounded-xl border border-[#D5E2F4] bg-white px-3.5 py-2.5 text-sm text-[#162742] focus:border-[#2573E8] focus:outline-none"
              >
                {techOptions.map((name) => {
                  const wp = memberPlacementMap.get(name.toLowerCase());
                  return (
                    <option key={name} value={name}>
                      {wp ? `${name} (${wp})` : name}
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
            <label className="mb-1 block text-xs font-bold text-[#162742]">
              Deskripsi Temuan / Rincian Pekerjaan
            </label>
            <textarea
              rows={3}
              maxLength={1000}
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                setError(null);
              }}
              placeholder="Jelaskan kondisi alat, langkah perbaikan, atau catatan koordinasi..."
              className="w-full rounded-xl border border-[#D5E2F4] bg-white px-3.5 py-2.5 text-sm text-[#162742] focus:border-[#2573E8] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-[#162742]">Status Pekerjaan</label>
            <div className="flex flex-wrap gap-2">
              {Object.values(WorkOrderStatus).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatus(st)}
                  className={`rounded-full px-4 py-1.5 text-xs font-bold transition ${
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

          <PhotoUploaderSection
            title="Foto Sebelum (Opsional, maks 4)"
            photos={beforePhotos}
            onChange={setBeforePhotos}
            onPreview={onPreviewImage}
            onToast={onToast}
          />

          <PhotoUploaderSection
            title="Foto Sesudah (Opsional, maks 4)"
            photos={afterPhotos}
            onChange={setAfterPhotos}
            onPreview={onPreviewImage}
            onToast={onToast}
          />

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
                  Hapus WO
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
              {(!isEditMode || canEdit) && (
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#1554B5] px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#2573E8] disabled:opacity-60"
                >
                  {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  {isEditMode ? 'Simpan Perubahan' : 'Simpan Work Order'}
                </button>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
