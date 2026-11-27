import { useState, type FormEvent } from 'react';
import { Building2, Check, Loader2, Plus, Trash2, X } from 'lucide-react';
import {
  EiSeedDefaults,
  formatWorkPlacementList,
  MAX_WORK_PLACEMENTS_PER_USER,
  normalizeWorkPlacement,
  parseWorkPlacementList,
  type TeamMember,
  type WorkPlacement,
} from '../models/eiModels';

interface TeamMemberModalProps {
  existingMember?: TeamMember | null;
  availableRoles: string[];
  workPlacements: WorkPlacement[];
  placementNames: string[];
  canEdit?: boolean;
  canManagePlacements?: boolean;
  restrictedPlacement?: string | null;
  isSubmitting: boolean;
  onClose: () => void;
  onAddCustomRole: (roleName: string) => void;
  onAddWorkPlacement: (name: string, description: string) => Promise<WorkPlacement>;
  onDeleteWorkPlacement: (placementId: string, placementName: string) => Promise<void>;
  onSubmit: (payload: {
    name: string;
    role: string;
    specialty: string;
    whatsappNumber: string;
    workPlacement: string;
  }) => Promise<void>;
  onDelete?: () => Promise<void>;
}

export function TeamMemberModal({
  existingMember,
  availableRoles,
  workPlacements,
  placementNames,
  canEdit = true,
  canManagePlacements = false,
  restrictedPlacement = null,
  isSubmitting,
  onClose,
  onAddCustomRole,
  onAddWorkPlacement,
  onDeleteWorkPlacement,
  onSubmit,
  onDelete,
}: TeamMemberModalProps) {
  const isEditMode = Boolean(existingMember);
  const isLocked = isEditMode ? !canEdit : !canEdit;
  const roleList = Array.from(
    new Set([
      ...(existingMember?.role ? [existingMember.role] : []),
      ...availableRoles,
      ...EiSeedDefaults.jobTitleOptions,
    ])
  );

  const existingPlacementList = parseWorkPlacementList(existingMember?.workPlacement);
  const allPlacementOptions = Array.from(
    new Set(
      [
        ...existingPlacementList,
        ...(restrictedPlacement ? parseWorkPlacementList(restrictedPlacement) : []),
        ...placementNames,
        ...EiSeedDefaults.defaultWorkPlacements.map((p) => p.name),
      ]
        .map((p) => normalizeWorkPlacement(p))
        .filter(Boolean)
    )
  );

  const [name, setName] = useState(existingMember?.name || '');
  const [selectedRole, setSelectedRole] = useState(
    existingMember?.role?.trim() || roleList[0] || EiSeedDefaults.DEFAULT_JOB_TITLE
  );
  const [selectedWorkPlacements, setSelectedWorkPlacements] = useState<string[]>(() => {
    if (existingPlacementList.length > 0) return existingPlacementList;
    if (restrictedPlacement) {
      const restrictedList = parseWorkPlacementList(restrictedPlacement);
      if (restrictedList.length > 0) return restrictedList;
    }
    return allPlacementOptions[0] ? [allPlacementOptions[0]] : [EiSeedDefaults.DEFAULT_WORK_PLACEMENT];
  });
  const [specialty, setSpecialty] = useState(existingMember?.specialty || '');
  const [whatsappNumber, setWhatsappNumber] = useState(existingMember?.whatsappNumber || '');
  const [showCustomRoleInput, setShowCustomRoleInput] = useState(false);
  const [customRoleDraft, setCustomRoleDraft] = useState('');
  const [showAddPlacementInput, setShowAddPlacementInput] = useState(false);
  const [newPlacementDraft, setNewPlacementDraft] = useState('');
  const [placementBusy, setPlacementBusy] = useState(false);
  const [placementToDelete, setPlacementToDelete] = useState<WorkPlacement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const togglePlacement = (wpName: string) => {
    if (isLocked || (Boolean(restrictedPlacement) && !canManagePlacements)) return;
    const clean = normalizeWorkPlacement(wpName);
    if (!clean) return;
    const exists = selectedWorkPlacements.some((p) => p.toLowerCase() === clean.toLowerCase());
    if (exists) {
      setSelectedWorkPlacements((prev) =>
        prev.filter((p) => p.toLowerCase() !== clean.toLowerCase())
      );
      setError(null);
      return;
    }
    if (selectedWorkPlacements.length >= MAX_WORK_PLACEMENTS_PER_USER) {
      setError(`Maksimal ${MAX_WORK_PLACEMENTS_PER_USER} lokasi Penempatan Kerja dapat dipilih.`);
      return;
    }
    setSelectedWorkPlacements((prev) => [...prev, clean]);
    setError(null);
  };

  const handleSaveCustomRole = () => {
    const clean = customRoleDraft.trim().slice(0, 80);
    if (!clean) return;
    onAddCustomRole(clean);
    setSelectedRole(clean);
    setCustomRoleDraft('');
    setShowCustomRoleInput(false);
  };

  const handleSaveNewPlacement = async () => {
    const clean = normalizeWorkPlacement(newPlacementDraft).slice(0, 100);
    if (!clean || !canManagePlacements) return;
    setPlacementBusy(true);
    setError(null);
    try {
      const created = await onAddWorkPlacement(clean, '');
      setSelectedWorkPlacements((prev) => {
        const exists = prev.some((p) => p.toLowerCase() === created.name.toLowerCase());
        if (exists || prev.length >= MAX_WORK_PLACEMENTS_PER_USER) return prev;
        return [...prev, created.name];
      });
      setNewPlacementDraft('');
      setShowAddPlacementInput(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menambah Penempatan Kerja.');
    } finally {
      setPlacementBusy(false);
    }
  };

  const handleDeletePlacement = async () => {
    if (!placementToDelete || !canManagePlacements) return;
    setPlacementBusy(true);
    setError(null);
    try {
      const deletedName = placementToDelete.name;
      await onDeleteWorkPlacement(placementToDelete.id, deletedName);
      setPlacementToDelete(null);
      setSelectedWorkPlacements((prev) =>
        prev.filter((p) => p.toLowerCase() !== deletedName.toLowerCase())
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus Penempatan Kerja.');
    } finally {
      setPlacementBusy(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isLocked) return;
    if (!name.trim()) {
      setError('Nama personel wajib diisi.');
      return;
    }
    const formattedPlacements = formatWorkPlacementList(selectedWorkPlacements);
    if (!formattedPlacements) {
      setError(`Pilih minimal 1 lokasi Penempatan Kerja (maksimal ${MAX_WORK_PLACEMENTS_PER_USER} lokasi).`);
      return;
    }
    setError(null);
    await onSubmit({
      name: name.trim(),
      role: selectedRole.trim(),
      specialty: specialty.trim(),
      whatsappNumber: whatsappNumber.trim(),
      workPlacement: formattedPlacements,
    });
  };

  const placementSelectionLocked =
    isLocked || (Boolean(restrictedPlacement) && !canManagePlacements);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#162742]/60 p-0 backdrop-blur-xs sm:items-center sm:p-4">
      <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-[28px] border border-[#D5E2F4] bg-white p-5 shadow-2xl sm:rounded-[28px] sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-lg font-extrabold text-[#162742]">
              {isEditMode ? 'Edit Anggota Team' : 'Tambah Anggota Team'}
            </h3>
            <p className="text-xs text-[#526684]">
              Atur nama, jabatan, dan hingga {MAX_WORK_PLACEMENTS_PER_USER} lokasi penempatan kerja personel.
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
            <label className="mb-1 block text-xs font-bold text-[#162742]">Nama Personel</label>
            <input
              type="text"
              maxLength={80}
              disabled={isLocked}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError(null);
              }}
              placeholder="Contoh: Achmad Rohadi"
              className="w-full rounded-xl border border-[#D5E2F4] bg-white px-3.5 py-2.5 text-sm text-[#162742] focus:border-[#2573E8] focus:outline-none disabled:bg-slate-50"
            />
          </div>

          <div>
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
              <label className="flex items-center gap-1.5 text-xs font-bold text-[#162742]">
                <Building2 className="h-3.5 w-3.5 text-[#1554B5]" />
                <span>Penempatan Kerja</span>
                <span className="rounded-full bg-[#EAF2FF] px-2 py-0.5 text-[10px] font-extrabold text-[#1554B5]">
                  {selectedWorkPlacements.length}/{MAX_WORK_PLACEMENTS_PER_USER} Lokasi
                </span>
              </label>
              {canManagePlacements && (
                <button
                  type="button"
                  onClick={() => {
                    setShowAddPlacementInput((prev) => !prev);
                    setPlacementToDelete(null);
                  }}
                  className="inline-flex items-center gap-1 rounded-full border border-[#D6E6FF] bg-[#EAF2FF] px-2.5 py-1 text-[11px] font-bold text-[#1554B5] hover:bg-[#D6E6FF]"
                >
                  <Plus className="h-3 w-3" />
                  {showAddPlacementInput ? 'Tutup' : 'Penempatan'}
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5 rounded-xl border border-[#D5E2F4] bg-[#F8FAFD] p-2.5">
              {allPlacementOptions.map((wp) => {
                const isSelected = selectedWorkPlacements.some(
                  (p) => p.toLowerCase() === wp.toLowerCase()
                );
                const persisted = canManagePlacements
                  ? workPlacements.find(
                      (item) => normalizeWorkPlacement(item.name).toLowerCase() === wp.toLowerCase()
                    )
                  : undefined;

                return (
                  <div key={wp} className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      disabled={placementSelectionLocked}
                      onClick={() => togglePlacement(wp)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                        isSelected
                          ? 'border-[#1554B5] bg-[#1554B5] text-white shadow-xs'
                          : 'border-[#D5E2F4] bg-white text-[#526684] hover:border-[#2573E8] hover:bg-[#EAF2FF]'
                      } disabled:cursor-not-allowed disabled:opacity-65`}
                    >
                      {isSelected && <Check className="h-3 w-3 shrink-0" />}
                      <span>{wp}</span>
                    </button>
                    {persisted && canManagePlacements && (
                      <button
                        type="button"
                        disabled={placementBusy}
                        onClick={() => setPlacementToDelete(persisted)}
                        title={`Hapus lokasi "${persisted.name}"`}
                        className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-[#FECDD3] bg-[#FFF1F2] text-[#E11D48] hover:bg-rose-100"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {selectedWorkPlacements.length > 0 && (
              <p className="mt-1.5 text-[11px] font-semibold text-[#1554B5]">
                Terpilih: {formatWorkPlacementList(selectedWorkPlacements)}
              </p>
            )}

            {canManagePlacements && placementToDelete && (
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-3 py-2 text-xs">
                <span className="font-semibold text-[#E11D48]">
                  Hapus penempatan &ldquo;{placementToDelete.name}&rdquo;?
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={placementBusy}
                    onClick={handleDeletePlacement}
                    className="rounded-lg bg-[#E11D48] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-rose-700 disabled:opacity-60"
                  >
                    {placementBusy ? 'Menghapus...' : 'Ya, Hapus'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPlacementToDelete(null)}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-600"
                  >
                    Batal
                  </button>
                </div>
              </div>
            )}

            {canManagePlacements && showAddPlacementInput && (
              <div className="mt-2 flex gap-2">
                <input
                  type="text"
                  maxLength={100}
                  value={newPlacementDraft}
                  onChange={(e) => setNewPlacementDraft(e.target.value)}
                  placeholder="Contoh: Medco Rimau / Workshop Balikpapan"
                  className="flex-1 rounded-xl border border-[#D5E2F4] bg-white px-3 py-2 text-xs text-[#162742] focus:border-[#2573E8] focus:outline-none"
                />
                <button
                  type="button"
                  disabled={placementBusy || !newPlacementDraft.trim()}
                  onClick={handleSaveNewPlacement}
                  className="rounded-xl bg-[#1554B5] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#2573E8] disabled:opacity-50"
                >
                  {placementBusy ? '...' : 'Simpan'}
                </button>
              </div>
            )}

            {!canManagePlacements && (
              <p className="mt-1 text-[11px] text-[#526684]">
                Tambah (+) dan hapus Penempatan Kerja hanya dapat dilakukan oleh Supervisor, Ass. Manager, Manager, Senior Manager, Direktur, atau General Manager.
              </p>
            )}
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-xs font-bold text-[#162742]">Jabatan / Posisi</label>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => setShowCustomRoleInput((prev) => !prev)}
                  className="inline-flex items-center gap-1 rounded-full border border-[#D6E6FF] bg-[#EAF2FF] px-2.5 py-1 text-[11px] font-bold text-[#1554B5] hover:bg-[#D6E6FF]"
                >
                  <Plus className="h-3 w-3" />
                  {showCustomRoleInput ? 'Tutup Input' : 'Jabatan Baru'}
                </button>
              )}
            </div>

            <select
              value={selectedRole}
              disabled={isLocked}
              onChange={(e) => setSelectedRole(e.target.value)}
              className="w-full rounded-xl border border-[#D5E2F4] bg-white px-3.5 py-2.5 text-sm text-[#162742] focus:border-[#2573E8] focus:outline-none disabled:bg-slate-50"
            >
              {roleList.map((roleOpt) => (
                <option key={roleOpt} value={roleOpt}>
                  {roleOpt}
                </option>
              ))}
            </select>

            {canEdit && showCustomRoleInput && (
              <div className="mt-2 flex gap-2">
                <input
                  type="text"
                  maxLength={80}
                  value={customRoleDraft}
                  onChange={(e) => setCustomRoleDraft(e.target.value)}
                  placeholder="Contoh: Lead Instrument / QA/QC"
                  className="flex-1 rounded-xl border border-[#D5E2F4] bg-white px-3 py-2 text-xs text-[#162742] focus:border-[#2573E8] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleSaveCustomRole}
                  className="rounded-xl bg-[#1554B5] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#2573E8]"
                >
                  Pakai
                </button>
              </div>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#162742]">
              Spesialisasi / Bidang Keahlian
            </label>
            <input
              type="text"
              maxLength={100}
              disabled={isLocked}
              value={specialty}
              onChange={(e) => setSpecialty(e.target.value)}
              placeholder="Contoh: Instrument & Calibration / Pengadaan SCM"
              className="w-full rounded-xl border border-[#D5E2F4] bg-white px-3.5 py-2.5 text-sm text-[#162742] focus:border-[#2573E8] focus:outline-none disabled:bg-slate-50"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#162742]">
              Nomor WhatsApp (untuk Reminder 16:00)
            </label>
            <input
              type="tel"
              maxLength={30}
              disabled={isLocked}
              value={whatsappNumber}
              onChange={(e) => setWhatsappNumber(e.target.value)}
              placeholder="Contoh: 081234567890 atau +6281234567890"
              className="w-full rounded-xl border border-[#D5E2F4] bg-white px-3.5 py-2.5 font-mono text-sm text-[#162742] focus:border-[#2573E8] focus:outline-none disabled:bg-slate-50"
            />
          </div>

          {error && (
            <p className="rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-3 py-2 text-xs font-semibold text-[#E11D48]">
              {error}
            </p>
          )}

          {isLocked && (
            <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">
              Mode baca saja — jabatan Anda tidak memiliki akses tambah/edit/hapus anggota team.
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
                    className="rounded-xl px-3 py-2 text-xs font-semibold text-[#526684]"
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
                  Hapus Anggota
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
                {isLocked ? 'Tutup' : 'Batal'}
              </button>
              {!isLocked && (
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#1554B5] px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#2573E8] disabled:opacity-60"
                >
                  {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  {isEditMode ? 'Simpan Perubahan' : 'Tambah Anggota'}
                </button>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
