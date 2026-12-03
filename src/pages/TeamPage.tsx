import { useMemo, useState } from 'react';
import {
  AlarmClockCheck,
  AtSign,
  Building2,
  Clock,
  Globe,
  MapPin,
  Phone,
  Plus,
  Search,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import {
  badgeCodeForRole,
  formatTeamTimestampDisplay,
  formatWhatsappWaId,
  hasAllPlacementAccess,
  normalizeWorkPlacement,
  parseWorkPlacementList,
  parseWorkPositionStatus,
  placementsIntersect,
  resolveUserPermissions,
  type RegionItem,
  type TeamMember,
  type WorkPlacement,
} from '../models/eiModels';
import { getWorkPositionStyle } from '../components/StatusStyles';
import { isMemberOnline, type OnlinePresenceUser } from '../services/presenceService';

interface TeamPageProps {
  teamMembers: TeamMember[];
  onlineUsers?: OnlinePresenceUser[];
  currentUser?: {
    uid?: string;
    email?: string | null;
    displayName?: string;
  } | null;
  workPlacements: WorkPlacement[];
  regions: RegionItem[];
  canAdd?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
  canManagePlacements?: boolean;
  userWorkPlacement: string;
  hasFullPlacementAccess: boolean;
  onAddMember: () => void;
  onEditMember: (member: TeamMember) => void;
  onDeleteMember?: (member: TeamMember) => Promise<void>;
  onAddWorkPlacement: (name: string, description: string) => Promise<WorkPlacement>;
  onDeleteWorkPlacement: (placementId: string, placementName: string) => Promise<void>;
  onAddRegion: (name: string, description: string) => Promise<RegionItem>;
  onDeleteRegion: (regionId: string, regionName: string) => Promise<void>;
  onOpenWorkStatus: () => void;
  onOpenWaReminder: () => void;
  onAddCustomJobTitle: (title: string) => boolean;
  onToast: (msg: string) => void;
}

export function TeamPage({
  teamMembers,
  onlineUsers = [],
  currentUser,
  workPlacements,
  regions,
  canAdd,
  canEdit = true,
  canDelete,
  canManagePlacements = false,
  userWorkPlacement,
  hasFullPlacementAccess,
  onAddMember,
  onEditMember,
  onDeleteMember,
  onAddWorkPlacement,
  onDeleteWorkPlacement,
  onAddRegion,
  onDeleteRegion,
  onOpenWorkStatus,
  onOpenWaReminder,
  onAddCustomJobTitle,
  onToast,
}: TeamPageProps) {
  const [showAddJobModal, setShowAddJobModal] = useState(false);
  const [newJobDraft, setNewJobDraft] = useState('');
  const [showPlacementModal, setShowPlacementModal] = useState(false);
  const [newPlacementName, setNewPlacementName] = useState('');
  const [newPlacementDesc, setNewPlacementDesc] = useState('');
  const [placementError, setPlacementError] = useState<string | null>(null);
  const [placementSubmitting, setPlacementSubmitting] = useState(false);
  const [confirmDeletePlacementId, setConfirmDeletePlacementId] = useState<string | null>(null);
  const [showRegionModal, setShowRegionModal] = useState(false);
  const [newRegionName, setNewRegionName] = useState('');
  const [newRegionDesc, setNewRegionDesc] = useState('');
  const [regionError, setRegionError] = useState<string | null>(null);
  const [regionSubmitting, setRegionSubmitting] = useState(false);
  const [confirmDeleteRegionId, setConfirmDeleteRegionId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [placementViewFilter, setPlacementViewFilter] = useState<'ALL' | 'MINE'>('ALL');
  const allowAdd = canAdd ?? canEdit;
  const allowDelete = canDelete ?? canEdit;

  const myPlacementCount = useMemo(() => {
    if (!userWorkPlacement || hasFullPlacementAccess) return teamMembers.length;
    return teamMembers.filter((m) => placementsIntersect(userWorkPlacement, m.workPlacement)).length;
  }, [teamMembers, userWorkPlacement, hasFullPlacementAccess]);

  const onlineCount = useMemo(
    () =>
      teamMembers.filter((member) => isMemberOnline(member, onlineUsers, currentUser)).length,
    [teamMembers, onlineUsers, currentUser]
  );

  const filteredMembers = useMemo(() => {
    const scopeMembers =
      placementViewFilter === 'MINE' && userWorkPlacement && !hasFullPlacementAccess
        ? teamMembers.filter((m) => placementsIntersect(userWorkPlacement, m.workPlacement))
        : teamMembers;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return scopeMembers;
    return scopeMembers.filter((m) =>
      [m.name, m.email, m.role, m.region, m.workPlacement, m.specialty]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }, [teamMembers, searchQuery, placementViewFilter, userWorkPlacement, hasFullPlacementAccess]);

  const handleSaveJobTitle = () => {
    const clean = newJobDraft.trim().slice(0, 80);
    if (!clean) return;
    const added = onAddCustomJobTitle(clean);
    onToast(
      added
        ? `Jabatan "${clean}" ditambahkan ke dropdown tim.`
        : `Jabatan "${clean}" sudah tersedia di daftar.`
    );
    setNewJobDraft('');
    setShowAddJobModal(false);
  };

  const handleCreatePlacement = async () => {
    const clean = normalizeWorkPlacement(newPlacementName);
    if (!clean || !canManagePlacements) return;
    setPlacementSubmitting(true);
    setPlacementError(null);
    try {
      await onAddWorkPlacement(clean, newPlacementDesc.trim());
      setNewPlacementName('');
      setNewPlacementDesc('');
    } catch (err) {
      setPlacementError(
        err instanceof Error ? err.message : 'Gagal menambahkan Penempatan Kerja.'
      );
    } finally {
      setPlacementSubmitting(false);
    }
  };

  const handleDeletePlacement = async (wp: WorkPlacement) => {
    if (!canManagePlacements) return;
    setPlacementSubmitting(true);
    setPlacementError(null);
    try {
      await onDeleteWorkPlacement(wp.id, wp.name);
      setConfirmDeletePlacementId(null);
    } catch (err) {
      setPlacementError(
        err instanceof Error ? err.message : 'Gagal menghapus Penempatan Kerja.'
      );
    } finally {
      setPlacementSubmitting(false);
    }
  };

  const handleCreateRegion = async () => {
    const clean = normalizeWorkPlacement(newRegionName);
    if (!clean || !canManagePlacements) return;
    setRegionSubmitting(true);
    setRegionError(null);
    try {
      await onAddRegion(clean, newRegionDesc.trim());
      setNewRegionName('');
      setNewRegionDesc('');
    } catch (err) {
      setRegionError(err instanceof Error ? err.message : 'Gagal menambahkan Wilayah.');
    } finally {
      setRegionSubmitting(false);
    }
  };

  const handleDeleteRegion = async (reg: RegionItem) => {
    if (!canManagePlacements) return;
    setRegionSubmitting(true);
    setRegionError(null);
    try {
      await onDeleteRegion(reg.id, reg.name);
      setConfirmDeleteRegionId(null);
    } catch (err) {
      setRegionError(err instanceof Error ? err.message : 'Gagal menghapus Wilayah.');
    } finally {
      setRegionSubmitting(false);
    }
  };

  return (
    <div className="space-y-4 pb-8">
      {/* Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-b-[24px] bg-gradient-to-r from-[#1554B5] via-[#2573E8] to-[#0E9F8B] px-5 py-5 text-white shadow-md sm:rounded-[24px]">
        <div>
          <h2 className="text-xl font-extrabold">SCM dan EII Team</h2>
          <p className="text-xs text-[#DBEAFE]">
            {teamMembers.length} Anggota • <strong className="text-emerald-200">{onlineCount} Online</strong> • Penempatan Anda:{' '}
            <strong className="text-white">{userWorkPlacement || '-'}</strong> (
            {hasFullPlacementAccess ? 'Akses Semua Penempatan' : 'Saling Lihat Daftar Tim'})
          </p>
        </div>
        {allowAdd && (
          <button
            type="button"
            onClick={onAddMember}
            className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-4 py-2 text-xs font-bold text-white transition hover:bg-white/30"
          >
            <Plus className="h-4 w-4" />
            Anggota
          </button>
        )}
      </div>

      {/* Action Pills */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2.5">
          <p className="text-xs font-bold text-[#526684]">Daftar Personel ({teamMembers.length})</p>
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#526684]">
            <span className="inline-block h-2 w-2 rounded-full bg-emerald-500" />
            Online ({onlineCount})
          </span>
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#526684]">
            <span className="inline-block h-2 w-2 rounded-full bg-rose-500" />
            Offline ({Math.max(0, teamMembers.length - onlineCount)})
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          {canManagePlacements && (
            <>
              <button
                type="button"
                onClick={() => {
                  setPlacementError(null);
                  setShowPlacementModal(true);
                }}
                className="inline-flex items-center gap-1 rounded-full border border-[#BFD5F8] bg-[#EEF5FF] px-3 py-1.5 text-xs font-bold text-[#1554B5] hover:bg-[#DDEAFF]"
              >
                <Building2 className="h-3.5 w-3.5" />
                Penempatan Kerja ({workPlacements.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setRegionError(null);
                  setShowRegionModal(true);
                }}
                className="inline-flex items-center gap-1 rounded-full border border-[#BFD5F8] bg-[#EEF5FF] px-3 py-1.5 text-xs font-bold text-[#1554B5] hover:bg-[#DDEAFF]"
              >
                <Globe className="h-3.5 w-3.5" />
                Wilayah ({regions.length})
              </button>
            </>
          )}
          {canEdit && (
            <button
              type="button"
              onClick={() => setShowAddJobModal(true)}
              className="inline-flex items-center gap-1 rounded-full border border-[#D6E6FF] bg-white px-3 py-1.5 text-xs font-bold text-[#1554B5] hover:bg-[#EAF2FF]"
            >
              <Plus className="h-3.5 w-3.5" />
              Jabatan
            </button>
          )}
          <button
            type="button"
            onClick={onOpenWorkStatus}
            className="inline-flex items-center gap-1 rounded-full border border-[#D6E6FF] bg-[#EAF2FF] px-3 py-1.5 text-xs font-bold text-[#1554B5] hover:bg-[#D6E6FF]"
          >
            <MapPin className="h-3.5 w-3.5" />
            Posisi Kerja
          </button>
          <button
            type="button"
            onClick={onOpenWaReminder}
            className="inline-flex items-center gap-1 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-1.5 text-xs font-bold text-[#059669] hover:bg-[#D1FAE5]"
          >
            <AlarmClockCheck className="h-3.5 w-3.5" />
            WA 16:00
          </button>
        </div>
      </div>

      {/* Search Member Input + Optional Placement Filter Toggle */}
      <div className="space-y-2">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#7D90AC]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama personil, email, jabatan, wilayah, atau penempatan kerja..."
            className="w-full rounded-2xl border border-[#D5E2F4] bg-white py-2.5 pr-9 pl-10 text-xs font-semibold text-[#162742] shadow-xs focus:border-[#2573E8] focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-full p-1 text-[#7D90AC] hover:bg-[#EBF2FC]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {!hasFullPlacementAccess && Boolean(userWorkPlacement) && (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPlacementViewFilter('ALL')}
              className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                placementViewFilter === 'ALL'
                  ? 'bg-[#1554B5] text-white shadow-2xs'
                  : 'border border-[#D5E2F4] bg-white text-[#526684] hover:bg-[#EAF2FF]'
              }`}
            >
              Semua Tim ({teamMembers.length})
            </button>
            <button
              type="button"
              onClick={() => setPlacementViewFilter('MINE')}
              className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                placementViewFilter === 'MINE'
                  ? 'bg-[#1554B5] text-white shadow-2xs'
                  : 'border border-[#D5E2F4] bg-white text-[#526684] hover:bg-[#EAF2FF]'
              }`}
            >
              Penempatan Saya ({myPlacementCount})
            </button>
          </div>
        )}
      </div>

      {/* Team Grid */}
      {filteredMembers.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#D5E2F4] bg-white/80 p-8 text-center text-xs text-[#526684]">
          {teamMembers.length === 0 ? (
            <>
              Belum ada anggota team terdaftar pada penempatan kerja <strong>{userWorkPlacement}</strong>.
              Ketuk <strong>+ Anggota</strong> untuk menambahkan personel atau minta Manager mengatur penempatan kerja anggota.
            </>
          ) : (
            <>Tidak ada personil yang cocok dengan pencarian &ldquo;{searchQuery}&rdquo;.</>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {filteredMembers.map((member) => {
            const roleCode = badgeCodeForRole(member.role);
            const badgeBg =
              roleCode === 'GM' || roleCode === 'SM'
                ? 'bg-[#4F46E5]'
                : roleCode === 'AM' || roleCode === 'MGR' || roleCode === 'SPV'
                ? 'bg-[#1554B5]'
                : roleCode === 'ADM'
                ? 'bg-[#059669]'
                : 'bg-[#2B5B9E]';
            const statusEnum = parseWorkPositionStatus(member.status);
            const statusStyle = getWorkPositionStyle(statusEnum);
            const waId = formatWhatsappWaId(member.whatsappNumber);
            const placementList = parseWorkPlacementList(member.workPlacement);
            const perms = resolveUserPermissions(member, member.role);
            const permBadges = [
              perms.canAdd && 'Tambah',
              perms.canEdit && 'Edit',
              perms.canDelete && 'Hapus',
              perms.canDownloadDb && 'DL DB',
              perms.canExportDb && 'Export DB',
              perms.canDownloadReport && 'Laporan',
            ].filter(Boolean) as string[];

            return (
              <div
                key={member.id || `${member.name}_${member.sortOrder}`}
                onClick={() => onEditMember(member)}
                className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-[#D5E2F4] bg-white/95 p-4 shadow-xs transition hover:border-[#2573E8]/60 hover:shadow-md"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <div
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-xs font-extrabold text-white ${badgeBg}`}
                  >
                    {roleCode}
                  </div>
                  <div className="min-w-0 flex-1">
                    {(() => {
                      const online = isMemberOnline(member, onlineUsers, currentUser);
                      return (
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span
                            title={online ? 'Online' : 'Offline'}
                            aria-label={online ? 'Online' : 'Offline'}
                            className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full ${
                              online
                                ? 'bg-emerald-500 ring-2 ring-emerald-200'
                                : 'bg-rose-500 ring-2 ring-rose-200'
                            }`}
                          />
                          <p className="truncate text-sm font-bold text-[#162742]">{member.name}</p>
                        </div>
                      );
                    })()}
                    <p className="truncate text-xs font-semibold text-[#1554B5]">{member.role}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-1">
                      {member.region && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-[#526684]">
                          <Globe className="h-2.5 w-2.5" />
                          {member.region}
                        </span>
                      )}
                      {placementList.length === 0 ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                          <Building2 className="h-2.5 w-2.5" />
                          Penempatan belum diisi
                        </span>
                      ) : (
                        placementList.map((wp) => {
                          const isFullWp = hasAllPlacementAccess(wp);
                          return (
                            <span
                              key={wp}
                              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold ${
                                isFullWp
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-[#EAF2FF] text-[#1554B5]'
                              }`}
                            >
                              <Building2 className="h-2.5 w-2.5" />
                              {wp}
                            </span>
                          );
                        })
                      )}
                    </div>
                    {member.email && (
                      <p className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-[#526684]">
                        <AtSign className="h-3 w-3 shrink-0 text-[#1554B5]" />
                        <span className="truncate">{member.email}</span>
                      </p>
                    )}
                    {member.specialty && member.specialty !== member.role && (
                      <p className="mt-0.5 truncate text-[11px] text-[#526684]">{member.specialty}</p>
                    )}
                    {waId && (
                      <p className="mt-0.5 flex items-center gap-1 font-mono text-[11px] text-[#059669]">
                        <Phone className="h-3 w-3" />
                        {member.whatsappNumber}
                      </p>
                    )}
                    {member.workNote && (
                      <p className={`mt-0.5 truncate text-[11px] ${statusStyle.text}`}>
                        Tujuan: {member.workNote}
                      </p>
                    )}
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {permBadges.length === 0 ? (
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-bold text-slate-600">
                          Hanya Lihat
                        </span>
                      ) : (
                        permBadges.map((label) => (
                          <span
                            key={label}
                            className="rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-bold text-[#526684]"
                          >
                            {label}
                          </span>
                        ))
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 flex-col items-end gap-1.5">
                  <div className="flex items-center gap-1.5">
                    {waId && (
                      <a
                        href={`https://wa.me/${waId}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        title={`Chat WhatsApp ${member.name}`}
                        className="inline-flex items-center gap-1 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-1 text-[11px] font-bold text-[#059669] hover:bg-[#D1FAE5]"
                      >
                        <Send className="h-3 w-3" />
                        WA
                      </a>
                    )}
                    <span
                      className={`inline-flex rounded-full border px-2.5 py-1 text-[11px] font-bold ${statusStyle.bg} ${statusStyle.text} ${statusStyle.border}`}
                    >
                      {statusEnum}
                    </span>
                    {allowDelete && onDeleteMember && member.id && (
                      confirmDeleteId === member.id ? (
                        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            disabled={deletingId === member.id}
                            onClick={async () => {
                              setDeletingId(member.id);
                              try {
                                await onDeleteMember(member);
                                setConfirmDeleteId(null);
                              } finally {
                                setDeletingId(null);
                              }
                            }}
                            className="rounded-lg bg-[#E11D48] px-2 py-1 text-[10px] font-bold text-white hover:bg-rose-700 disabled:opacity-50"
                          >
                            {deletingId === member.id ? '...' : 'Hapus?'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[10px] font-bold text-slate-600"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setConfirmDeleteId(member.id);
                          }}
                          title={`Hapus ${member.name}`}
                          className="inline-flex items-center rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-700 hover:bg-rose-100"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )
                    )}
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-md bg-[#F4F8FF] px-2 py-0.5 text-[10px] font-semibold text-[#526684]">
                    <Clock className="h-3 w-3 text-[#1554B5]" />
                    {formatTeamTimestampDisplay(member.lastTime, member.updatedAt || member.createdAt)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Manage Work Placements Modal (Manager-only) */}
      {showPlacementModal && canManagePlacements && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#162742]/60 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-[#D5E2F4] bg-white p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-extrabold text-[#162742]">
                  Kelola Penempatan Kerja
                </h3>
                <p className="mt-0.5 text-xs text-[#526684]">
                  Tambah (+) atau hapus Penempatan Kerja (khusus Supervisor, Ass. Manager, Manager, Senior Manager, Direktur, General Manager).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPlacementModal(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#EBF2FC] text-[#162742]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-2 rounded-2xl border border-[#D6E6FF] bg-[#F4F8FF] p-3.5">
              <div className="text-xs font-bold text-[#1554B5]">+ Tambah Penempatan Kerja Baru</div>
              <input
                type="text"
                maxLength={100}
                value={newPlacementName}
                onChange={(e) => {
                  setNewPlacementName(e.target.value);
                  setPlacementError(null);
                }}
                placeholder="Nama lokasi penempatan (contoh: Medco Rimau)"
                className="w-full rounded-xl border border-[#D5E2F4] bg-white px-3 py-2 text-xs font-semibold text-[#162742] focus:border-[#2573E8] focus:outline-none"
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={200}
                  value={newPlacementDesc}
                  onChange={(e) => setNewPlacementDesc(e.target.value)}
                  placeholder="Keterangan singkat (opsional)"
                  className="flex-1 rounded-xl border border-[#D5E2F4] bg-white px-3 py-2 text-xs text-[#162742] focus:border-[#2573E8] focus:outline-none"
                />
                <button
                  type="button"
                  disabled={placementSubmitting || !newPlacementName.trim()}
                  onClick={handleCreatePlacement}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#1554B5] px-4 py-2 text-xs font-bold text-white hover:bg-[#2573E8] disabled:opacity-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Tambah
                </button>
              </div>
              {placementError && (
                <p className="rounded-lg bg-[#FFF1F2] px-2.5 py-1.5 text-[11px] font-semibold text-[#E11D48]">
                  {placementError}
                </p>
              )}
            </div>

            <div className="mt-4 space-y-2">
              <div className="text-xs font-bold text-[#526684]">
                Daftar Penempatan Tersimpan ({workPlacements.length})
              </div>
              {workPlacements.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
                  Belum ada daftar penempatan kerja tersimpan.
                </p>
              ) : (
                workPlacements.map((wp) => {
                  const isFull = hasAllPlacementAccess(wp.name);
                  return (
                    <div
                      key={wp.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[#D5E2F4] bg-white px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-extrabold text-[#162742]">{wp.name}</span>
                          {isFull && (
                            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                              Akses Semua Data
                            </span>
                          )}
                        </div>
                        {wp.description && (
                          <p className="truncate text-[11px] text-[#526684]">{wp.description}</p>
                        )}
                      </div>

                      {confirmDeletePlacementId === wp.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={placementSubmitting}
                            onClick={() => handleDeletePlacement(wp)}
                            className="rounded-lg bg-[#E11D48] px-2.5 py-1 text-[11px] font-bold text-white"
                          >
                            Hapus?
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeletePlacementId(null)}
                            className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-bold text-slate-600"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeletePlacementId(wp.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-100"
                        >
                          <Trash2 className="h-3 w-3" />
                          Hapus
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Manage Regions Modal (Manager-only, synced with regions / wilayah tab) */}
      {showRegionModal && canManagePlacements && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#162742]/60 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-[#D5E2F4] bg-white p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-extrabold text-[#162742]">
                  Kelola Wilayah Operasional
                </h3>
                <p className="mt-0.5 text-xs text-[#526684]">
                  Tersinkronisasi dengan sheet <code className="rounded bg-[#EAF2FF] px-1">regions</code> di Google Spreadsheet sehingga dapat diedit dari sini maupun langsung di Spreadsheet.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowRegionModal(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#EBF2FC] text-[#162742]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-2 rounded-2xl border border-[#D6E6FF] bg-[#F4F8FF] p-3.5">
              <div className="text-xs font-bold text-[#1554B5]">+ Tambah Wilayah Baru</div>
              <input
                type="text"
                maxLength={80}
                value={newRegionName}
                onChange={(e) => {
                  setNewRegionName(e.target.value);
                  setRegionError(null);
                }}
                placeholder="Nama wilayah (contoh: Sumatera / Kalimantan / Jawa)"
                className="w-full rounded-xl border border-[#D5E2F4] bg-white px-3 py-2 text-xs font-semibold text-[#162742] focus:border-[#2573E8] focus:outline-none"
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={200}
                  value={newRegionDesc}
                  onChange={(e) => setNewRegionDesc(e.target.value)}
                  placeholder="Keterangan singkat (opsional)"
                  className="flex-1 rounded-xl border border-[#D5E2F4] bg-white px-3 py-2 text-xs text-[#162742] focus:border-[#2573E8] focus:outline-none"
                />
                <button
                  type="button"
                  disabled={regionSubmitting || !newRegionName.trim()}
                  onClick={handleCreateRegion}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#1554B5] px-4 py-2 text-xs font-bold text-white hover:bg-[#2573E8] disabled:opacity-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Tambah
                </button>
              </div>
              {regionError && (
                <p className="rounded-lg bg-[#FFF1F2] px-2.5 py-1.5 text-[11px] font-semibold text-[#E11D48]">
                  {regionError}
                </p>
              )}
            </div>

            <div className="mt-4 space-y-2">
              <div className="text-xs font-bold text-[#526684]">
                Daftar Wilayah Tersimpan ({regions.length})
              </div>
              {regions.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
                  Belum ada data wilayah di sheet <code className="rounded bg-slate-100 px-1">regions</code>.
                </p>
              ) : (
                regions.map((reg) => (
                  <div
                    key={reg.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#D5E2F4] bg-white px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <span className="text-xs font-extrabold text-[#162742]">{reg.name}</span>
                      {reg.description && (
                        <p className="truncate text-[11px] text-[#526684]">{reg.description}</p>
                      )}
                    </div>

                    {confirmDeleteRegionId === reg.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={regionSubmitting}
                          onClick={() => handleDeleteRegion(reg)}
                          className="rounded-lg bg-[#E11D48] px-2.5 py-1 text-[11px] font-bold text-white"
                        >
                          Hapus?
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteRegionId(null)}
                          className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-bold text-slate-600"
                        >
                          Batal
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteRegionId(reg.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-100"
                      >
                        <Trash2 className="h-3 w-3" />
                        Hapus
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Add Custom Job Title Dialog */}
      {showAddJobModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#162742]/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-[#D5E2F4] bg-white p-5 shadow-2xl">
            <h3 className="text-base font-extrabold text-[#162742]">Tambah Jabatan Manual</h3>
            <p className="mt-1 text-xs text-[#526684]">
              Jabatan yang ditambahkan otomatis masuk ke dropdown saat menambah atau mengedit anggota team.
            </p>
            <input
              type="text"
              maxLength={80}
              value={newJobDraft}
              onChange={(e) => setNewJobDraft(e.target.value)}
              placeholder="Contoh: Lead Instrument / QA/QC"
              className="mt-3 w-full rounded-xl border border-[#D5E2F4] px-3.5 py-2.5 text-sm text-[#162742] focus:border-[#2573E8] focus:outline-none"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowAddJobModal(false);
                  setNewJobDraft('');
                }}
                className="rounded-xl border border-[#D5E2F4] px-4 py-2 text-xs font-bold text-[#526684]"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={!newJobDraft.trim()}
                onClick={handleSaveJobTitle}
                className="rounded-xl bg-[#1554B5] px-4 py-2 text-xs font-bold text-white hover:bg-[#2573E8] disabled:opacity-50"
              >
                Simpan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
