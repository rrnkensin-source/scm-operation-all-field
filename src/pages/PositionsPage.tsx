import { useMemo, useState } from 'react';
import { BellRing, Building2, Clock, MapPin, Plus, Trash2 } from 'lucide-react';
import {
  badgeCodeForRole,
  formatTeamTimestampDisplay,
  hasAllPlacementAccess,
  parseWorkPlacementList,
  parseWorkPositionStatus,
  sanitizePersonNameOnly,
  WorkPositionStatus,
  type PersonnelNote,
  type TeamMember,
  type WorkStatusLog,
} from '../models/eiModels';
import { getWorkPositionStyle } from '../components/StatusStyles';

interface PositionsPageProps {
  teamMembers: TeamMember[];
  workStatusLogs: WorkStatusLog[];
  personnelNotes?: PersonnelNote[];
  userWorkPlacement?: string;
  hasFullPlacementAccess?: boolean;
  canEdit?: boolean;
  onOpenUpdateStatus: (personName?: string | null) => void;
  onOpenPersonnelNotes?: () => void;
  onDeletePerson?: (
    personName: string,
    matchingMemberId: string | null,
    matchingLogIds: string[]
  ) => Promise<void>;
  onDeleteLog?: (logId: string) => Promise<void>;
}

interface ResolvedTeamPosition {
  id: string;
  key: string;
  memberId: string | null;
  logIds: string[];
  name: string;
  role: string;
  placements: string[];
  status: WorkPositionStatus;
  locationNote: string;
  lastTime: string;
}

export function PositionsPage({
  teamMembers,
  workStatusLogs,
  personnelNotes = [],
  userWorkPlacement = '',
  hasFullPlacementAccess = false,
  canEdit = true,
  onOpenUpdateStatus,
  onOpenPersonnelNotes,
  onDeletePerson,
  onDeleteLog,
}: PositionsPageProps) {
  const openPersonnelNotes = useMemo(
    () => personnelNotes.filter((n) => n.status === 'OPEN'),
    [personnelNotes]
  );
  const [selectedFilter, setSelectedFilter] = useState<WorkPositionStatus | null>(null);
  const [confirmPersonKey, setConfirmPersonKey] = useState<string | null>(null);
  const [deletingKey, setDeletingKey] = useState<string | null>(null);

  const resolvedPositions = useMemo<ResolvedTeamPosition[]>(() => {
    const latestLogByPerson = new Map<string, WorkStatusLog>();
    const logIdsByPerson = new Map<string, string[]>();
    for (const log of workStatusLogs) {
      const clean = sanitizePersonNameOnly(log.personName).toLowerCase();
      if (!clean) continue;
      if (!latestLogByPerson.has(clean)) {
        latestLogByPerson.set(clean, log);
      }
      const existingIds = logIdsByPerson.get(clean) ?? [];
      if (log.id) existingIds.push(log.id);
      logIdsByPerson.set(clean, existingIds);
    }

    const seenKeys = new Set<string>();
    const list: ResolvedTeamPosition[] = [];

    for (const member of teamMembers) {
      const cleanName = sanitizePersonNameOnly(member.name) || member.name;
      const key = cleanName.toLowerCase();
      seenKeys.add(key);
      const log = latestLogByPerson.get(key);
      const resolvedStatus = parseWorkPositionStatus(log?.workStatus || member.status);
      const resolvedNote = log?.destinationNote?.trim() || member.workNote?.trim() || '';
      const resolvedTime = log?.timeLabel?.trim()
        ? formatTeamTimestampDisplay(log.timeLabel, log.updatedAt || log.createdAt)
        : formatTeamTimestampDisplay(member.lastTime, member.updatedAt || member.createdAt);

      list.push({
        id: member.id || cleanName,
        key,
        memberId: member.id || null,
        logIds: logIdsByPerson.get(key) ?? [],
        name: cleanName,
        role: member.role,
        placements: parseWorkPlacementList(member.workPlacement),
        status: resolvedStatus,
        locationNote: resolvedNote,
        lastTime: resolvedTime,
      });
    }

    latestLogByPerson.forEach((log, key) => {
      if (!seenKeys.has(key)) {
        const cleanName = sanitizePersonNameOnly(log.personName) || log.personName;
        list.push({
          id: `log_${key}`,
          key,
          memberId: null,
          logIds: logIdsByPerson.get(key) ?? [],
          name: cleanName,
          role: 'Personel (Log Posisi)',
          placements: [],
          status: parseWorkPositionStatus(log.workStatus),
          locationNote: log.destinationNote,
          lastTime: formatTeamTimestampDisplay(log.timeLabel, log.updatedAt || log.createdAt),
        });
      }
    });

    return list;
  }, [teamMembers, workStatusLogs]);

  const filteredPositions = useMemo(() => {
    if (!selectedFilter) return resolvedPositions;
    return resolvedPositions.filter((p) => p.status === selectedFilter);
  }, [resolvedPositions, selectedFilter]);

  const handleConfirmDeletePerson = async (person: ResolvedTeamPosition) => {
    if (!onDeletePerson) return;
    setDeletingKey(person.key);
    try {
      await onDeletePerson(person.name, person.memberId, person.logIds);
      setConfirmPersonKey(null);
    } finally {
      setDeletingKey(null);
    }
  };

  return (
    <div className="space-y-4 pb-8">
      {/* Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-b-[24px] bg-gradient-to-r from-[#1554B5] via-[#2573E8] to-[#0E9F8B] px-5 py-5 text-white shadow-md sm:rounded-[24px]">
        <div>
          <h2 className="text-xl font-extrabold">Posisi Kerja Team</h2>
          <p className="text-xs text-[#DBEAFE]">
            {resolvedPositions.length} Personel •{' '}
            {hasFullPlacementAccess
              ? 'Akses Semua Penempatan'
              : `Akses Penempatan: ${userWorkPlacement || '-'}`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {onOpenPersonnelNotes && (
            <button
              type="button"
              onClick={onOpenPersonnelNotes}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/30 bg-white/15 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-white/25"
            >
              <BellRing className="h-3.5 w-3.5" />
              Catatan Personil ({openPersonnelNotes.length})
            </button>
          )}
          <button
            type="button"
            onClick={() => onOpenUpdateStatus(null)}
            className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-4 py-2 text-xs font-bold text-white transition hover:bg-white/30"
          >
            <Plus className="h-4 w-4" />
            Isi Status
          </button>
        </div>
      </div>

      {/* Active Personnel Notes Banner */}
      {onOpenPersonnelNotes && (
        <div className="rounded-2xl border border-[#BFD5F8] bg-[#EEF5FF]/80 p-3.5 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BellRing className="h-4 w-4 text-[#1554B5]" />
              <span className="text-xs font-extrabold text-[#162742]">
                Notifikasi &amp; Catatan Antar Personil ({openPersonnelNotes.length} Aktif)
              </span>
            </div>
            <button
              type="button"
              onClick={onOpenPersonnelNotes}
              className="rounded-xl bg-[#1554B5] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#2573E8]"
            >
              Buka / Kirim Catatan
            </button>
          </div>
          {openPersonnelNotes.length > 0 && (
            <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {openPersonnelNotes.slice(0, 4).map((note) => (
                <button
                  key={note.id}
                  type="button"
                  onClick={onOpenPersonnelNotes}
                  className="rounded-xl border border-[#D5E2F4] bg-white px-3 py-2 text-left transition hover:border-[#2573E8]"
                >
                  <p className="text-[11px] font-extrabold text-[#1554B5]">
                    {note.senderName} → {note.recipientName}
                  </p>
                  <p className="mt-0.5 line-clamp-1 text-xs text-[#162742]">
                    {note.unfinishedWork || note.neededItems || note.issueDescription}
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Filter Chips */}
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => setSelectedFilter(null)}
          className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
            selectedFilter === null
              ? 'bg-[#1554B5] text-white'
              : 'border border-[#D5E2F4] bg-white text-[#526684]'
          }`}
        >
          Semua ({resolvedPositions.length})
        </button>
        {Object.values(WorkPositionStatus).map((st) => {
          const count = resolvedPositions.filter((p) => p.status === st).length;
          const active = selectedFilter === st;
          return (
            <button
              key={st}
              type="button"
              onClick={() => setSelectedFilter(active ? null : st)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                active
                  ? 'bg-[#1554B5] text-white'
                  : 'border border-[#D5E2F4] bg-white text-[#526684] hover:bg-[#EAF2FF]'
              }`}
            >
              {st} ({count})
            </button>
          );
        })}
      </div>

      {/* Team Position Cards */}
      {filteredPositions.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#D5E2F4] bg-white p-8 text-center text-xs text-[#526684]">
          Tidak ada personel pada filter posisi ini.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {filteredPositions.map((person) => {
            const stStyle = getWorkPositionStyle(person.status);
            const roleCode = badgeCodeForRole(person.role);
            const isConfirming = confirmPersonKey === person.key;
            const isDeleting = deletingKey === person.key;
            return (
              <div
                key={person.id}
                onClick={() => onOpenUpdateStatus(person.name)}
                className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-[#D5E2F4] bg-white/95 p-4 text-left shadow-xs transition hover:border-[#2573E8]/60 hover:shadow-md"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#1554B5] text-xs font-extrabold text-white">
                    {roleCode}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-[#162742]">{person.name}</p>
                    <p className="truncate text-xs font-medium text-[#1554B5]">{person.role}</p>
                    {person.placements.length > 0 && (
                      <div className="mt-1 flex flex-wrap items-center gap-1">
                        {person.placements.map((wp) => {
                          const isFullWp = hasAllPlacementAccess(wp);
                          return (
                            <span
                              key={wp}
                              className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                                isFullWp
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-[#EAF2FF] text-[#1554B5]'
                              }`}
                            >
                              <Building2 className="h-2.5 w-2.5" />
                              {wp}
                            </span>
                          );
                        })}
                      </div>
                    )}
                    {person.locationNote && (
                      <p className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-[#526684]">
                        <MapPin className="h-3 w-3 shrink-0" />
                        {person.locationNote}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 flex-col items-end gap-1.5">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-bold ${stStyle.bg} ${stStyle.text} ${stStyle.border}`}
                    >
                      {person.status}
                    </span>
                    {canEdit && onDeletePerson && (
                      isConfirming ? (
                        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            disabled={isDeleting}
                            onClick={() => void handleConfirmDeletePerson(person)}
                            className="rounded-lg bg-[#E11D48] px-2 py-1 text-[10px] font-bold text-white hover:bg-rose-700 disabled:opacity-50"
                          >
                            {isDeleting ? '...' : 'Hapus?'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmPersonKey(null)}
                            className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[10px] font-bold text-slate-600 hover:bg-slate-100"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setConfirmPersonKey(person.key);
                          }}
                          title={`Hapus ${person.name} dari Tim & Halaman Posisi`}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-100"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Hapus</span>
                        </button>
                      )
                    )}
                  </div>
                  <p className="flex items-center justify-end gap-1 font-mono text-[10px] text-[#7D90AC]">
                    <Clock className="h-3 w-3" />
                    {person.lastTime}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Recent Audit Log */}
      <div className="rounded-2xl border border-[#D5E2F4] bg-white/95 p-4 shadow-xs">
        <h3 className="text-sm font-extrabold text-[#162742]">Log Perubahan Posisi Terakhir</h3>
        <p className="mb-3 text-[11px] text-[#526684]">
          Sinkronisasi real-time dari Android &amp; Web ({workStatusLogs.length} log tercatat)
        </p>

        {workStatusLogs.length === 0 ? (
          <p className="text-xs text-[#7D90AC]">Belum ada riwayat perubahan posisi.</p>
        ) : (
          <div className="space-y-2">
            {workStatusLogs.slice(0, 12).map((log) => {
              const st = parseWorkPositionStatus(log.workStatus);
              const style = getWorkPositionStyle(st);
              return (
                <div
                  key={log.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#EBF2FC] bg-[#F1F6FD]/60 px-3.5 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-bold text-[#162742]">
                      {sanitizePersonNameOnly(log.personName)}
                    </span>
                    <span
                      className={`ml-2 inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold ${style.bg} ${style.text} ${style.border}`}
                    >
                      {log.workStatus}
                    </span>
                    {log.destinationNote && (
                      <span className="ml-2 text-[#526684]">— {log.destinationNote}</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] text-[#7D90AC]">
                      {formatTeamTimestampDisplay(log.timeLabel, log.updatedAt || log.createdAt)}
                    </span>
                    {canEdit && onDeleteLog && log.id && (
                      <button
                        type="button"
                        onClick={() => void onDeleteLog(log.id)}
                        title="Hapus Log Posisi"
                        className="rounded-md p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

