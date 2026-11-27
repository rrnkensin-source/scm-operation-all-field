import { useState, type FormEvent } from 'react';
import { AtSign, Building2, Loader2, LogOut, MapPin, ShieldCheck, UserCheck } from 'lucide-react';
import logoSinerco from '../assets/logo_sinerco.png';
import {
  canEditActivityData,
  EiSeedDefaults,
  hasAllPlacementAccess,
  isManagementRole,
  normalizeWorkPlacement,
  roleForJobTitle,
} from '../models/eiModels';

interface ProfileSetupPageProps {
  userEmail: string;
  initialName: string;
  initialJobTitle: string;
  initialRegion?: string;
  initialWorkPlacement?: string;
  placementOptions: string[];
  isSubmitting: boolean;
  externalError?: string | null;
  onSaveProfile: (
    workerName: string,
    jobTitle: string,
    region: string,
    workPlacement: string
  ) => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function ProfileSetupPage({
  userEmail,
  initialName,
  initialJobTitle,
  initialRegion,
  initialWorkPlacement,
  placementOptions,
  isSubmitting,
  externalError,
  onSaveProfile,
  onSignOut,
}: ProfileSetupPageProps) {
  const [workerName, setWorkerName] = useState(initialName);
  const [selectedRegion, setSelectedRegion] = useState(
    initialRegion && (EiSeedDefaults.regionOptions as readonly string[]).includes(initialRegion)
      ? initialRegion
      : EiSeedDefaults.DEFAULT_REGION
  );
  const normalizedOptions = Array.from(
    new Set(
      [
        ...placementOptions,
        ...EiSeedDefaults.defaultWorkPlacements.map((p) => p.name),
      ]
        .map((p) => normalizeWorkPlacement(p))
        .filter(Boolean)
    )
  );
  const [selectedWorkPlacement, setSelectedWorkPlacement] = useState(() => {
    const cleanInit = normalizeWorkPlacement(initialWorkPlacement);
    if (!cleanInit) return '';
    const match = normalizedOptions.find((o) => o.toLowerCase() === cleanInit.toLowerCase());
    return match || cleanInit;
  });
  const [selectedJobTitle, setSelectedJobTitle] = useState(
    EiSeedDefaults.jobTitleOptions.includes(initialJobTitle)
      ? initialJobTitle
      : EiSeedDefaults.DEFAULT_JOB_TITLE
  );
  const [error, setError] = useState<string | null>(null);

  const derivedRole = roleForJobTitle(selectedJobTitle);
  const isManager = isManagementRole(selectedJobTitle);
  const hasFieldEdit = canEditActivityData(selectedJobTitle);
  const fullAccessPlacement = hasAllPlacementAccess(selectedWorkPlacement);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!workerName.trim()) {
      setError('Nama pekerja wajib diisi.');
      return;
    }
    if (!selectedWorkPlacement.trim()) {
      setError('Penempatan kerja wajib dipilih sebelum masuk Dashboard.');
      return;
    }
    setError(null);
    try {
      await onSaveProfile(
        workerName.trim(),
        selectedJobTitle,
        selectedRegion,
        selectedWorkPlacement.trim()
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Gagal menyimpan profil ke Google Sheets. Pastikan izin Google Sheets aktif.'
      );
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-gradient-to-b from-[#F1F6FD] to-[#E5EFFC] p-5">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-56 rounded-b-[48px] bg-gradient-to-br from-[#1554B5] via-[#2573E8] to-[#0E9F8B] opacity-90" />

      <div className="relative z-10 w-full max-w-md rounded-[28px] border border-[#D5E2F4] bg-white/95 p-7 shadow-2xl">
        <div className="text-center">
          <div className="mx-auto inline-flex rounded-2xl bg-white p-1.5">
            <img src={logoSinerco} alt="Logo Sinerco" className="h-12 w-auto object-contain" />
          </div>

          <h1 className="mt-3 text-lg font-extrabold tracking-tight text-[#1554B5]">
            SCM Operation &amp; EII Team
          </h1>
          <p className="text-[11px] font-bold tracking-[0.16em] text-[#0E9F8B] uppercase">
            All Field Operations
          </p>

          <h2 className="mt-3 text-lg font-extrabold text-[#162742]">
            Lengkapi Profil Pekerja
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-[#526684]">
            Isi nama, wilayah operasional, penempatan kerja, dan jabatan Anda agar halaman dan data tampil sesuai lokasi kerja.
          </p>
        </div>

        {userEmail && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-[#D6E6FF] bg-[#EAF2FF]/70 px-3.5 py-2.5 text-xs font-semibold text-[#1554B5]">
            <AtSign className="h-4 w-4 shrink-0" />
            <span className="truncate">{userEmail}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="mb-1 block text-xs font-bold text-[#162742]">
              Nama Lengkap Pekerja
            </label>
            <input
              type="text"
              maxLength={80}
              value={workerName}
              onChange={(e) => {
                setWorkerName(e.target.value);
                setError(null);
              }}
              placeholder="Contoh: Achmad Rohadi"
              className="w-full rounded-xl border border-[#D5E2F4] bg-white px-3.5 py-2.5 text-sm text-[#162742] focus:border-[#2573E8] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 flex items-center gap-1.5 text-xs font-bold text-[#162742]">
              <MapPin className="h-3.5 w-3.5 text-[#1554B5]" />
              <span>Wilayah Operasional</span>
            </label>
            <select
              value={selectedRegion}
              onChange={(e) => setSelectedRegion(e.target.value)}
              className="w-full rounded-xl border border-[#D5E2F4] bg-white px-3.5 py-2.5 text-sm font-medium text-[#162742] focus:border-[#2573E8] focus:outline-none"
            >
              {EiSeedDefaults.regionOptions.map((reg) => (
                <option key={reg} value={reg}>
                  {reg}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 flex items-center gap-1.5 text-xs font-bold text-[#162742]">
              <Building2 className="h-3.5 w-3.5 text-[#1554B5]" />
              <span>Penempatan Kerja *</span>
            </label>
            <select
              value={selectedWorkPlacement}
              onChange={(e) => {
                setSelectedWorkPlacement(e.target.value);
                setError(null);
              }}
              className="w-full rounded-xl border border-[#D5E2F4] bg-white px-3.5 py-2.5 text-sm font-semibold text-[#162742] focus:border-[#2573E8] focus:outline-none"
            >
              <option value="">-- Pilih Penempatan Kerja --</option>
              {normalizedOptions.map((wp) => (
                <option key={wp} value={wp}>
                  {wp}
                </option>
              ))}
            </select>
            {selectedWorkPlacement && (
              <div
                className={`mt-1.5 flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold ${
                  fullAccessPlacement
                    ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                    : 'border border-blue-200 bg-[#EAF2FF] text-[#1554B5]'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {fullAccessPlacement
                    ? 'Akses Penuh: Dapat melihat seluruh penempatan kerja & semua halaman.'
                    : `Akses Terfokus: Hanya melihat tim, aktivitas, laporan & inventory di ${selectedWorkPlacement}.`}
                </span>
              </div>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#162742]">Jabatan / Posisi</label>
            <select
              value={selectedJobTitle}
              onChange={(e) => setSelectedJobTitle(e.target.value)}
              className="w-full rounded-xl border border-[#D5E2F4] bg-white px-3.5 py-2.5 text-sm font-medium text-[#162742] focus:border-[#2573E8] focus:outline-none"
            >
              {EiSeedDefaults.jobTitleOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1 text-[11px] text-[#526684]">
              <span>
                Mode Role: <strong className="text-[#1554B5]">{derivedRole}</strong>
              </span>
              <span
                className={
                  isManager
                    ? 'font-semibold text-emerald-700'
                    : hasFieldEdit
                    ? 'font-semibold text-[#1554B5]'
                    : 'font-semibold text-amber-700'
                }
              >
                {isManager
                  ? 'Akses: Manajemen Penuh'
                  : hasFieldEdit
                  ? 'Akses: Aktivitas & Stock/In/Out'
                  : 'Akses: Lihat & Update Posisi'}
              </span>
            </div>
          </div>

          {(error || externalError) && (
            <p className="rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-3 py-2 text-xs font-semibold text-[#E11D48]">
              {error || externalError}
            </p>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#1554B5] px-5 py-3 text-sm font-bold text-white shadow-md transition hover:bg-[#2573E8] disabled:opacity-60"
          >
            {isSubmitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <UserCheck className="h-4 w-4" />
            )}
            Simpan &amp; Masuk Dashboard
          </button>

          <button
            type="button"
            onClick={onSignOut}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold text-[#526684] hover:bg-[#F1F6FD]"
          >
            <LogOut className="h-3.5 w-3.5" />
            Ganti Akun Google
          </button>
        </form>
      </div>
    </div>
  );
}
