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
  parseScmJobCategory,
  parseScmJobStatus,
  parseWorkPlacementList,
  resolveAfterPhotos,
  resolveBeforePhotos,
  sanitizePersonNameOnly,
  ScmJobCategory,
  ScmJobStatus,
  toDateInputValue,
  type ScmJob,
  type TeamMember,
} from '../models/eiModels';
import { PhotoUploaderSection } from './PhotoUploaderSection';
import { PlacementMultiSelectField } from './PlacementMultiSelectField';

interface ScmJobModalProps {
  mode: 'create' | 'edit' | 'photo';
  initialCategory: ScmJobCategory;
  existingScmJob?: ScmJob | null;
  teamMembers: TeamMember[];
  defaultPicName: string;
  placementOptions?: string[];
  defaultWorkPlacement?: string;
  allowSelectPlacement?: boolean;
  allowAllWorkPlacements?: boolean;
  canEdit?: boolean;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (payload: {
    category: ScmJobCategory;
    title: string;
    referenceNumber: string;
    picName: string;
    destinationOrVendor: string;
    workPlacement?: string;
    description: string;
    status: ScmJobStatus;
    jobDate: string;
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

export function ScmJobModal({
  mode,
  initialCategory,
  existingScmJob,
  teamMembers,
  defaultPicName,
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
}: ScmJobModalProps) {
  const isEditMode = mode === 'edit' && Boolean(existingScmJob);
  const isPhotoMode = mode === 'photo' && Boolean(existingScmJob);

  const picOptions = (() => {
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
            EiSeedDefaults.TEKNISI_6_NAME,
          ];
    const existingPic = existingScmJob ? sanitizePersonNameOnly(existingScmJob.picName) : '';
    if (existingPic && !base.some((x) => x.toLowerCase() === existingPic.toLowerCase())) {
      return [existingPic, ...base];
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

  const initialPic = (() => {
    const existingPic = existingScmJob ? sanitizePersonNameOnly(existingScmJob.picName) : '';
    if (existingPic) return existingPic;
    const cleanDefault = sanitizePersonNameOnly(defaultPicName);
    const match = picOptions.find((t) => t.toLowerCase() === cleanDefault.toLowerCase());
    return match || picOptions[0] || EiSeedDefaults.TEKNISI_6_NAME;
  })();

  const cleanPlacementOptions = useMemo(() => {
    const set = new Set<string>();
    placementOptions.forEach((opt) => {
      parseWorkPlacementList(opt).forEach((item) => {
        if (!isAllPlacementValue(item)) set.add(item);
      });
    });
    if (existingScmJob?.workPlacement) {
      parseWorkPlacementList(existingScmJob.workPlacement).forEach((item) => {
        if (!isAllPlacementValue(item)) set.add(item);
      });
    }
    return Array.from(set);
  }, [placementOptions, existingScmJob?.workPlacement]);

  const [category, setCategory] = useState<ScmJobCategory>(
    existingScmJob ? parseScmJobCategory(existingScmJob.category) : initialCategory
  );
  const [jobDateInput, setJobDateInput] = useState(() =>
    toDateInputValue(existingScmJob?.jobDate || new Date())
  );
  const [title, setTitle] = useState(existingScmJob?.title || '');
  const [referenceNumber, setReferenceNumber] = useState(existingScmJob?.referenceNumber || '');
  const [picName, setPicName] = useState(initialPic);
  const [destinationOrVendor, setDestinationOrVendor] = useState(
    existingScmJob?.destinationOrVendor || ''
  );
  const [placementTouched, setPlacementTouched] = useState(
    Boolean(existingScmJob?.workPlacement?.trim())
  );
  const [workPlacement, setWorkPlacement] = useState(() => {
    const existingWp = normalizeWorkPlacement(existingScmJob?.workPlacement);
    if (existingWp) {
      if (isAllPlacementValue(existingWp)) return ALL_WORK_PLACEMENTS_LABEL;
      return formatWorkPlacementList(parseWorkPlacementList(existingWp)) || existingWp;
    }
    if (!allowSelectPlacement && defaultWorkPlacement) return defaultWorkPlacement;
    const initialMemberRaw =
      memberPlacementMap.get(sanitizePersonNameOnly(initialPic).toLowerCase()) || '';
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
  const [description, setDescription] = useState(existingScmJob?.description || '');
  const [status, setStatus] = useState<ScmJobStatus>(
    existingScmJob ? parseScmJobStatus(existingScmJob.status) : ScmJobStatus.OPEN
  );
  const [beforePhotos, setBeforePhotos] = useState<string[]>(
    existingScmJob ? resolveBeforePhotos(existingScmJob) : []
  );
  const [afterPhotos, setAfterPhotos] = useState<string[]>(
    existingScmJob ? resolveAfterPhotos(existingScmJob) : []
  );
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const selectedMemberPlacement =
    memberPlacementMap.get(sanitizePersonNameOnly(picName).toLowerCase()) || '';
  const isPlacementLocked = !allowSelectPlacement;
  const effectivePlacement = isPlacementLocked
    ? normalizeWorkPlacement(defaultWorkPlacement || selectedMemberPlacement || workPlacement)
    : isAllPlacementValue(workPlacement)
    ? ALL_WORK_PLACEMENTS_LABEL
    : formatWorkPlacementList(parseWorkPlacementList(workPlacement));

  const handlePicChange = (nextPic: string) => {
    setPicName(nextPic);
    if (!allowSelectPlacement) {
      if (defaultWorkPlacement) setWorkPlacement(defaultWorkPlacement);
      return;
    }
    if (placementTouched) return;
    const nextWp = memberPlacementMap.get(sanitizePersonNameOnly(nextPic).toLowerCase()) || '';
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
    if (!title.trim()) {
      setError('Judul job / nama barang wajib diisi.');
      return;
    }
    if (!picName.trim()) {
      setError('PIC / Pemohon wajib diisi.');
      return;
    }
    if (!effectivePlacement) {
      setError('Penempatan Kerja / Field wajib dipilih minimal 1 lokasi.');
      return;
    }
    if (!description.trim()) {
      setError('Rincian pekerjaan SCM wajib diisi.');
      return;
    }
    setError(null);
    await onSubmit({
      category,
      title,
      referenceNumber,
      picName,
      destinationOrVendor,
      workPlacement: effectivePlacement,
      description,
      status,
      jobDate: formatDisplayDate(jobDateInput),
      beforePhotoUris: beforePhotos,
      afterPhotoUris: afterPhotos,
    });
  };

  if (isPhotoMode && existingScmJob) {
    return (
      <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#162742]/60 p-0 backdrop-blur-xs sm:items-center sm:p-4">
        <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-[28px] border border-[#D5E2F4] bg-white p-5 shadow-2xl sm:rounded-[28px] sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="inline-block rounded-lg bg-[#EAF2FF] px-2.5 py-1 text-[11px] font-bold text-[#1554B5]">
                {existingScmJob.category} • {existingScmJob.jobCode}
              </span>
              <h3 className="mt-1.5 text-lg font-extrabold text-[#162742]">
                {existingScmJob.title}
              </h3>
              <p className="text-xs text-[#526684]">
                PIC: {sanitizePersonNameOnly(existingScmJob.picName)} •{' '}
                {existingScmJob.jobDate ? formatDisplayDate(existingScmJob.jobDate) : '-'}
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

          <div className="mt-3 space-y-1.5 rounded-xl bg-[#F1F6FD] p-3 text-xs text-[#526684]">
            {existingScmJob.referenceNumber && (
              <p>
                <span className="font-bold text-[#162742]">No. Referensi:</span>{' '}
                {existingScmJob.referenceNumber}
              </p>
            )}
            {existingScmJob.destinationOrVendor && (
              <p>
                <span className="font-bold text-[#162742]">Vendor / Tujuan:</span>{' '}
                {existingScmJob.destinationOrVendor}
              </p>
            )}
            <p>{existingScmJob.description}</p>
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
                  Status: {existingScmJob.status} (Ubah)
                </button>
              )}
              {onSwitchToEdit && (
                <button
                  type="button"
                  onClick={onSwitchToEdit}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#D5E2F4] bg-white px-3.5 py-2 text-xs font-bold text-[#162742] hover:bg-[#F1F6FD]"
                >
                  Edit Detail SCM
                </button>
              )}
            </div>
          )}

          <div className="mt-4 space-y-4">
            <PhotoUploaderSection
              title="Foto Sebelum (PR / Packing)"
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
              title="Foto Sesudah (Diterima / Terpasang)"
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
              {isEditMode ? `Edit ${existingScmJob?.jobCode}` : 'Tambah Job SCM'}
            </h3>
            <p className="text-xs text-[#526684]">
              Catat Purchase Request, pengiriman barang, penerimaan material, Mob/Demob, atau stok warehouse.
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
          <div>
            <label className="mb-1.5 block text-xs font-bold text-[#162742]">Kategori SCM</label>
            <div className="flex flex-wrap gap-1.5">
              {Object.values(ScmJobCategory).map((cat) => (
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
                <span>Tanggal Job</span>
                <span className="rounded bg-[#EEF5FF] px-1.5 py-0.5 text-[10px] font-extrabold text-[#1554B5]">
                  {formatDisplayDate(jobDateInput)}
                </span>
              </label>
              <div className="relative">
                <Calendar className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#1554B5]" />
                <input
                  type="date"
                  value={jobDateInput}
                  onChange={(e) => setJobDateInput(e.target.value)}
                  className="w-full rounded-xl border border-[#D5E2F4] bg-white py-2.5 pr-3 pl-9 text-sm font-bold text-[#162742] focus:border-[#2573E8] focus:outline-none"
                  required
                />
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-bold text-[#162742]">
                Judul Job / Nama Barang
              </label>
              <input
                type="text"
                maxLength={140}
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setError(null);
                }}
                placeholder="Contoh: Pengadaan Pressure Transmitter & Cable Gland"
                className="w-full rounded-xl border border-[#D5E2F4] bg-white px-3.5 py-2.5 text-sm text-[#162742] focus:border-[#2573E8] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-bold text-[#162742]">
                No. Referensi (PR/SJ/GR)
              </label>
              <input
                type="text"
                maxLength={80}
                value={referenceNumber}
                onChange={(e) => setReferenceNumber(e.target.value)}
                placeholder="PR-2026-041"
                className="w-full rounded-xl border border-[#D5E2F4] bg-white px-3.5 py-2.5 font-mono text-sm text-[#162742] focus:border-[#2573E8] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[#162742]">PIC / Pemohon</label>
              <select
                value={picName}
                onChange={(e) => handlePicChange(e.target.value)}
                className="w-full rounded-xl border border-[#D5E2F4] bg-white px-3.5 py-2.5 text-sm text-[#162742] focus:border-[#2573E8] focus:outline-none"
              >
                {picOptions.map((n) => {
                  const wp = memberPlacementMap.get(n.toLowerCase());
                  return (
                    <option key={n} value={n}>
                      {wp ? `${n} (${wp})` : n}
                    </option>
                  );
                })}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[#162742]">
                Vendor / Lokasi Tujuan
              </label>
              <input
                type="text"
                maxLength={120}
                value={destinationOrVendor}
                onChange={(e) => setDestinationOrVendor(e.target.value)}
                placeholder="Gudang Utama / Vendor"
                className="w-full rounded-xl border border-[#D5E2F4] bg-white px-3.5 py-2.5 text-sm text-[#162742] focus:border-[#2573E8] focus:outline-none"
              />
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
              Rincian Pekerjaan SCM
            </label>
            <textarea
              rows={3}
              maxLength={1000}
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                setError(null);
              }}
              placeholder="Detail item, qty, jadwal mobilisasi, atau keterangan gudang..."
              className="w-full rounded-xl border border-[#D5E2F4] bg-white px-3.5 py-2.5 text-sm text-[#162742] focus:border-[#2573E8] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-[#162742]">Status Job</label>
            <div className="flex flex-wrap gap-2">
              {Object.values(ScmJobStatus).map((st) => (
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
                  Hapus Job SCM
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
                  {isEditMode ? 'Simpan Perubahan' : 'Simpan Job SCM'}
                </button>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
