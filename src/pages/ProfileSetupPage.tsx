import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  AtSign,
  Building2,
  Check,
  ChevronDown,
  Loader2,
  LogOut,
  MapPin,
  Search,
  ShieldCheck,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import logoSinerco from '../assets/logo_sinerco.png';
import {
  canEditActivityData,
  EiSeedDefaults,
  formatWorkPlacementList,
  hasAllPlacementAccess,
  isManagementRole,
  normalizeWorkPlacement,
  parseWorkPlacementList,
  roleForJobTitle,
  sanitizePersonNameOnly,
  type TeamMember,
} from '../models/eiModels';

interface ProfileSetupPageProps {
  userEmail: string;
  initialName: string;
  initialJobTitle: string;
  initialRegion?: string;
  initialWorkPlacement?: string;
  teamMembers?: TeamMember[];
  placementOptions: string[];
  regionOptions?: string[];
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

function matchRegionOption(keyword: string, regionOptions: string[], fallback: string): string {
  const found = regionOptions.find((r) => r.trim().toLowerCase() === keyword.toLowerCase());
  return found || fallback;
}

function resolveMemberRegion(member: TeamMember, regionOptions: string[]): string {
  const direct = (member.region || '').trim();
  if (direct) return direct;
  const hints = `${member.specialty || ''} ${member.workPlacement || ''}`.toLowerCase();
  if (
    hints.includes('kalimantan') ||
    hints.includes('sangasanga') ||
    hints.includes('tarakan') ||
    hints.includes('semberah') ||
    hints.includes('karangan')
  ) {
    return matchRegionOption('Kalimantan', regionOptions, 'Kalimantan');
  }
  if (
    hints.includes('jawa') ||
    hints.includes('tambun') ||
    hints.includes('cilamaya') ||
    hints.includes('jati asri') ||
    hints.includes('gunung putri')
  ) {
    return matchRegionOption('Jawa', regionOptions, 'Jawa');
  }
  if (hints.includes('sulawesi')) return matchRegionOption('Sulawesi', regionOptions, 'Sulawesi');
  if (hints.includes('papua')) return matchRegionOption('Papua', regionOptions, 'Papua');
  if (hints.includes('offshore') || hints.includes('onwj')) {
    return matchRegionOption('Offshore', regionOptions, 'Offshore');
  }
  if (
    hints.includes('sumatera') ||
    hints.includes('abab') ||
    hints.includes('limau') ||
    hints.includes('prabumulih') ||
    hints.includes('adera') ||
    hints.includes('kampar') ||
    hints.includes('belimbing') ||
    hints.includes('gunung kemala') ||
    hints.includes('ogan') ||
    hints.includes('sindang') ||
    hints.includes('medco')
  ) {
    return matchRegionOption('Sumatera', regionOptions, 'Sumatera');
  }
  return regionOptions[0] || EiSeedDefaults.DEFAULT_REGION;
}

export function ProfileSetupPage({
  userEmail,
  initialName,
  initialJobTitle,
  initialRegion,
  initialWorkPlacement,
  teamMembers = [],
  placementOptions,
  regionOptions,
  isSubmitting,
  externalError,
  onSaveProfile,
  onSignOut,
}: ProfileSetupPageProps) {
  const resolvedRegionOptions = useMemo(
    () =>
      Array.from(
        new Set([
          ...(initialRegion?.trim() ? [initialRegion.trim()] : []),
          ...(regionOptions && regionOptions.length > 0
            ? regionOptions
            : EiSeedDefaults.regionOptions),
        ])
      ),
    [initialRegion, regionOptions]
  );

  const [workerName, setWorkerName] = useState(initialName);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [selectedRegion, setSelectedRegion] = useState(
    initialRegion?.trim() || resolvedRegionOptions[0] || EiSeedDefaults.DEFAULT_REGION
  );

  const normalizedOptions = useMemo(() => {
    const baseSource =
      placementOptions.length > 0
        ? placementOptions
        : EiSeedDefaults.defaultWorkPlacements.map((p) => p.name);
    return Array.from(
      new Set(baseSource.map((p) => normalizeWorkPlacement(p)).filter(Boolean))
    );
  }, [placementOptions]);

  const [selectedWorkPlacements, setSelectedWorkPlacements] = useState<string[]>(() =>
    parseWorkPlacementList(initialWorkPlacement)
  );
  const [selectedJobTitle, setSelectedJobTitle] = useState(
    EiSeedDefaults.jobTitleOptions.includes(initialJobTitle)
      ? initialJobTitle
      : EiSeedDefaults.DEFAULT_JOB_TITLE
  );
  const [error, setError] = useState<string | null>(null);
  const searchRef = useRef<HTMLDivElement | null>(null);

  const emailMatchedMember = useMemo(() => {
    const emailKey = userEmail.trim().toLowerCase();
    if (!emailKey) return null;
    return (
      teamMembers.find((m) => (m.email || '').trim().toLowerCase() === emailKey) || null
    );
  }, [teamMembers, userEmail]);

  const autoAppliedEmailMemberIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (!emailMatchedMember) return;
    if (autoAppliedEmailMemberIdRef.current === emailMatchedMember.id) return;
    const currentClean = workerName.trim().toLowerCase();
    const initialClean = initialName.trim().toLowerCase();
    if (!currentClean || currentClean === initialClean) {
      autoAppliedEmailMemberIdRef.current = emailMatchedMember.id;
      setWorkerName(emailMatchedMember.name);
    }
  }, [emailMatchedMember, workerName, initialName]);

  const matchedMember = useMemo(() => {
    const q = workerName.trim().toLowerCase();
    if (q) {
      const byName = teamMembers.find(
        (m) =>
          m.name.trim().toLowerCase() === q ||
          sanitizePersonNameOnly(m.name).toLowerCase() === q
      );
      if (byName) return byName;
    }
    if (emailMatchedMember) {
      const initialClean = initialName.trim().toLowerCase();
      if (!q || q === initialClean || q === emailMatchedMember.name.trim().toLowerCase()) {
        return emailMatchedMember;
      }
    }
    return null;
  }, [teamMembers, workerName, emailMatchedMember, initialName]);

  const filteredSuggestions = useMemo(() => {
    const q = workerName.trim().toLowerCase();
    const sorted = [...teamMembers].sort((a, b) => a.name.localeCompare(b.name));
    if (!q) return sorted.slice(0, 50);
    return sorted
      .filter(
        (m) =>
          m.name.toLowerCase().includes(q) ||
          (m.email || '').toLowerCase().includes(q) ||
          m.role.toLowerCase().includes(q) ||
          (m.workPlacement || '').toLowerCase().includes(q) ||
          (m.region || '').toLowerCase().includes(q)
      )
      .slice(0, 50);
  }, [teamMembers, workerName]);

  useEffect(() => {
    if (!matchedMember) return;
    setSelectedRegion(resolveMemberRegion(matchedMember, resolvedRegionOptions));
    const memberPlacements = parseWorkPlacementList(matchedMember.workPlacement);
    if (memberPlacements.length > 0) {
      setSelectedWorkPlacements(memberPlacements);
    }
    if (matchedMember.role?.trim()) {
      setSelectedJobTitle(matchedMember.role.trim());
    }
  }, [matchedMember, resolvedRegionOptions]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const jobTitleOptions = useMemo(
    () =>
      Array.from(
        new Set([
          ...(matchedMember?.role?.trim() ? [matchedMember.role.trim()] : []),
          ...EiSeedDefaults.jobTitleOptions,
        ])
      ),
    [matchedMember?.role]
  );

  const formattedPlacement = formatWorkPlacementList(selectedWorkPlacements);
  const derivedRole = roleForJobTitle(selectedJobTitle);
  const isManager = isManagementRole(selectedJobTitle);
  const hasFieldEdit = canEditActivityData(selectedJobTitle);
  const fullAccessPlacement = hasAllPlacementAccess(formattedPlacement);

  const togglePlacement = (wpName: string) => {
    const clean = normalizeWorkPlacement(wpName);
    if (!clean) return;
    setError(null);
    setSelectedWorkPlacements((prev) => {
      const exists = prev.some((p) => p.toLowerCase() === clean.toLowerCase());
      if (exists) return prev.filter((p) => p.toLowerCase() !== clean.toLowerCase());
      return [...prev, clean];
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanName = (matchedMember?.name || workerName).trim();
    if (!cleanName) {
      setError('Nama pekerja wajib diisi atau dipilih.');
      return;
    }
    if (!formattedPlacement) {
      setError('Pilih minimal 1 penempatan kerja sebelum masuk Dashboard.');
      return;
    }
    setError(null);
    try {
      await onSaveProfile(cleanName, selectedJobTitle, selectedRegion, formattedPlacement);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Gagal menyimpan profil pekerja. Silakan coba lagi.'
      );
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-gradient-to-b from-[#F1F6FD] to-[#E5EFFC] p-4 sm:p-5">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-56 rounded-b-[48px] bg-gradient-to-br from-[#1554B5] via-[#2573E8] to-[#0E9F8B] opacity-90" />

      <div className="relative z-10 w-full max-w-lg rounded-[28px] border border-[#D5E2F4] bg-white/95 p-6 shadow-2xl sm:p-7">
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
            Pilih nama Anda dari daftar Team Member atau tulis nama baru, lalu tentukan wilayah, penempatan kerja, dan jabatan.
          </p>
        </div>

        {userEmail && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-[#D6E6FF] bg-[#EAF2FF]/70 px-3.5 py-2.5 text-xs font-semibold text-[#1554B5]">
            <AtSign className="h-4 w-4 shrink-0" />
            <span className="truncate">{userEmail}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div ref={searchRef} className="relative">
            <label className="mb-1 flex items-center gap-1.5 text-xs font-bold text-[#162742]">
              <Search className="h-3.5 w-3.5 text-[#1554B5]" />
              <span>Nama Lengkap Pekerja *</span>
            </label>
            <div className="relative">
              <input
                type="text"
                maxLength={80}
                value={workerName}
                onFocus={() => setShowSuggestions(true)}
                onChange={(e) => {
                  setWorkerName(e.target.value);
                  setShowSuggestions(true);
                  setError(null);
                }}
                placeholder="Cari di daftar Team Member atau ketik nama baru..."
                className="w-full rounded-xl border border-[#D5E2F4] bg-white py-2.5 pr-16 pl-3.5 text-sm font-medium text-[#162742] focus:border-[#2573E8] focus:outline-none"
              />
              <div className="absolute inset-y-0 right-2 flex items-center gap-1">
                {workerName && (
                  <button
                    type="button"
                    onClick={() => {
                      setWorkerName('');
                      setSelectedWorkPlacements([]);
                      setError(null);
                    }}
                    className="rounded-md p-1 text-[#7D90AC] hover:bg-[#F1F6FD] hover:text-[#162742]"
                    title="Hapus"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowSuggestions((v) => !v)}
                  className="rounded-md p-1 text-[#526684] hover:bg-[#F1F6FD]"
                >
                  <ChevronDown className="h-4 w-4" />
                </button>
              </div>
            </div>

            {showSuggestions && filteredSuggestions.length > 0 && (
              <div className="absolute z-30 mt-1 max-h-52 w-full overflow-y-auto rounded-2xl border border-[#D5E2F4] bg-white p-1.5 shadow-xl">
                {filteredSuggestions.map((member) => {
                  const selected = member.name.trim().toLowerCase() === workerName.trim().toLowerCase();
                  return (
                    <button
                      key={member.id}
                      type="button"
                      onClick={() => {
                        setWorkerName(member.name);
                        setShowSuggestions(false);
                        setError(null);
                      }}
                      className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs transition ${
                        selected
                          ? 'bg-[#EAF2FF] font-bold text-[#1554B5]'
                          : 'text-[#162742] hover:bg-[#F1F6FD]'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="truncate font-bold">{member.name}</p>
                        <p className="truncate text-[10px] text-[#526684]">
                          {member.role} {member.workPlacement ? `• ${member.workPlacement}` : ''}
                          {member.email ? ` • ${member.email}` : ''}
                        </p>
                      </div>
                      {selected && <Check className="h-3.5 w-3.5 shrink-0 text-[#1554B5]" />}
                    </button>
                  );
                })}
              </div>
            )}

            {workerName.trim() && (
              <p className="mt-1 flex items-center gap-1 text-[11px] font-semibold">
                {matchedMember ? (
                  <>
                    <UserCheck className="h-3.5 w-3.5 text-[#059669]" />
                    <span className="text-[#059669]">
                      Data ditemukan di Team Member (wilayah &amp; penempatan otomatis terisi).
                    </span>
                  </>
                ) : (
                  <>
                    <UserPlus className="h-3.5 w-3.5 text-[#1554B5]" />
                    <span className="text-[#1554B5]">
                      Pendaftar baru — otomatis tercatat ke sheet team_members.
                    </span>
                  </>
                )}
              </p>
            )}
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
              {resolvedRegionOptions.map((reg) => (
                <option key={reg} value={reg}>
                  {reg}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between gap-2">
              <label className="flex items-center gap-1.5 text-xs font-bold text-[#162742]">
                <Building2 className="h-3.5 w-3.5 text-[#1554B5]" />
                <span>Lokasi / Penempatan Kerja *</span>
              </label>
              <span className="text-[10px] font-bold text-[#0E9F8B]">
                {selectedWorkPlacements.length} dipilih
              </span>
            </div>

            <div className="max-h-40 overflow-y-auto rounded-xl border border-[#D5E2F4] bg-[#F8FBFF] p-2">
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {normalizedOptions.map((wp) => {
                  const active = selectedWorkPlacements.some(
                    (s) => s.toLowerCase() === wp.toLowerCase()
                  );
                  return (
                    <button
                      key={wp}
                      type="button"
                      onClick={() => togglePlacement(wp)}
                      className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-left text-xs font-semibold transition ${
                        active
                          ? 'border-[#2573E8] bg-[#EAF2FF] text-[#1554B5]'
                          : 'border-[#D5E2F4] bg-white text-[#526684] hover:border-[#2573E8]/50'
                      }`}
                    >
                      <span className="truncate">{wp}</span>
                      {active && <Check className="h-3.5 w-3.5 shrink-0 text-[#1554B5]" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {formattedPlacement && (
              <div
                className={`mt-1.5 flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold ${
                  fullAccessPlacement
                    ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                    : 'border border-blue-200 bg-[#EAF2FF] text-[#1554B5]'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">
                  {fullAccessPlacement
                    ? 'Akses Penuh: Dapat melihat seluruh penempatan kerja & semua halaman.'
                    : `Penempatan aktif: ${formattedPlacement}`}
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
              {jobTitleOptions.map((opt) => (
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
            Simpan ke Google Sheets &amp; Masuk
          </button>

          <button
            type="button"
            onClick={() => void onSignOut()}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold text-[#526684] hover:bg-[#F1F6FD]"
          >
            <LogOut className="h-3.5 w-3.5" />
            Keluar / Ganti Akun Google
          </button>
        </form>
      </div>
    </div>
  );
}
