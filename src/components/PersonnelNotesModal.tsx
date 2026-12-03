import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  BellRing,
  CheckCircle2,
  ClipboardList,
  Loader2,
  Package,
  Plus,
  Send,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import {
  EiSeedDefaults,
  formatDisplayDate,
  sanitizePersonNameOnly,
  type PersonnelNote,
  type TeamMember,
} from '../models/eiModels';

interface PersonnelNotesModalProps {
  notes: PersonnelNote[];
  teamMembers: TeamMember[];
  currentUserName: string;
  userWorkPlacement: string;
  placementOptions: string[];
  canAdd?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
  isSubmitting?: boolean;
  onClose: () => void;
  onAddNote: (payload: {
    senderName: string;
    recipientName: string;
    unfinishedWork: string;
    neededItems: string;
    issueDescription: string;
    workPlacement?: string;
  }) => Promise<void>;
  onToggleStatus: (note: PersonnelNote) => Promise<void>;
  onDeleteNote: (noteId: string) => Promise<void>;
}

export function PersonnelNotesModal({
  notes,
  teamMembers,
  currentUserName,
  userWorkPlacement,
  placementOptions,
  canAdd = true,
  canEdit = true,
  canDelete = false,
  isSubmitting = false,
  onClose,
  onAddNote,
  onToggleStatus,
  onDeleteNote,
}: PersonnelNotesModalProps) {
  const [filterTab, setFilterTab] = useState<'OPEN' | 'FOR_ME' | 'ALL'>('OPEN');
  const [showCreateForm, setShowCreateForm] = useState(notes.length === 0 && canAdd);
  const [recipientName, setRecipientName] = useState('Semua Personil');
  const [workPlacement, setWorkPlacement] = useState(
    userWorkPlacement || placementOptions[0] || EiSeedDefaults.DEFAULT_WORK_PLACEMENT
  );
  const [unfinishedWork, setUnfinishedWork] = useState('');
  const [neededItems, setNeededItems] = useState('');
  const [issueDescription, setIssueDescription] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const cleanCurrentUser = sanitizePersonNameOnly(currentUserName).toLowerCase();

  const recipientOptions = useMemo(() => {
    const set = new Set<string>(['Semua Personil']);
    teamMembers.forEach((m) => {
      const n = sanitizePersonNameOnly(m.name);
      if (n) set.add(n);
    });
    return Array.from(set);
  }, [teamMembers]);

  const placementSelectOptions = useMemo(() => {
    const set = new Set<string>(
      [userWorkPlacement, ...placementOptions].map((s) => (s || '').trim()).filter(Boolean)
    );
    return Array.from(set);
  }, [userWorkPlacement, placementOptions]);

  const openNotesCount = useMemo(
    () => notes.filter((n) => n.status === 'OPEN').length,
    [notes]
  );

  const forMeCount = useMemo(
    () =>
      notes.filter((n) => {
        if (n.status !== 'OPEN') return false;
        const rec = n.recipientName.trim().toLowerCase();
        return rec === 'semua personil' || (cleanCurrentUser && rec === cleanCurrentUser);
      }).length,
    [notes, cleanCurrentUser]
  );

  const filteredNotes = useMemo(() => {
    if (filterTab === 'OPEN') return notes.filter((n) => n.status === 'OPEN');
    if (filterTab === 'FOR_ME') {
      return notes.filter((n) => {
        const rec = n.recipientName.trim().toLowerCase();
        return rec === 'semua personil' || (cleanCurrentUser && rec === cleanCurrentUser);
      });
    }
    return notes;
  }, [notes, filterTab, cleanCurrentUser]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!canAdd) return;
    if (!unfinishedWork.trim() && !neededItems.trim() && !issueDescription.trim()) {
      setError('Isi minimal satu poin: pekerjaan belum selesai, kebutuhan barang/alat, atau permasalahan.');
      return;
    }
    setError(null);
    await onAddNote({
      senderName: currentUserName || 'Personil',
      recipientName: recipientName.trim() || 'Semua Personil',
      unfinishedWork: unfinishedWork.trim(),
      neededItems: neededItems.trim(),
      issueDescription: issueDescription.trim(),
      workPlacement: workPlacement.trim(),
    });
    setUnfinishedWork('');
    setNeededItems('');
    setIssueDescription('');
    setShowCreateForm(false);
    setFilterTab('OPEN');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#162742]/60 p-0 backdrop-blur-xs sm:items-center sm:p-4">
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-[28px] border border-[#D5E2F4] bg-white shadow-2xl sm:rounded-[28px]">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#EBF2FC] bg-gradient-to-r from-[#1554B5] via-[#2573E8] to-[#0E9F8B] px-5 py-4 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/20">
              <BellRing className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold sm:text-lg">
                Catatan &amp; Notifikasi Antar Personil
              </h3>
              <p className="text-[11px] text-[#DBEAFE]">
                Info pekerjaan belum dikerjakan, kebutuhan material, &amp; kendala lapangan ({openNotesCount} aktif)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Filter Bar & New Button */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EBF2FC] bg-[#F8FAFD] px-5 py-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setFilterTab('OPEN')}
              className={`whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-bold transition ${
                filterTab === 'OPEN'
                  ? 'bg-[#1554B5] text-white'
                  : 'border border-[#D5E2F4] bg-white text-[#526684]'
              }`}
            >
              Aktif ({openNotesCount})
            </button>
            <button
              type="button"
              onClick={() => setFilterTab('FOR_ME')}
              className={`whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-bold transition ${
                filterTab === 'FOR_ME'
                  ? 'bg-[#0E9F8B] text-white'
                  : 'border border-[#D5E2F4] bg-white text-[#526684]'
              }`}
            >
              Untuk Saya ({forMeCount})
            </button>
            <button
              type="button"
              onClick={() => setFilterTab('ALL')}
              className={`whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-bold transition ${
                filterTab === 'ALL'
                  ? 'bg-[#162742] text-white'
                  : 'border border-[#D5E2F4] bg-white text-[#526684]'
              }`}
            >
              Semua ({notes.length})
            </button>
          </div>

          {canAdd && (
            <button
              type="button"
              onClick={() => setShowCreateForm((prev) => !prev)}
              className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#1554B5] px-3.5 py-2 text-xs font-extrabold text-white shadow-xs transition hover:bg-[#2573E8]"
            >
              <Plus className="h-3.5 w-3.5" />
              {showCreateForm ? 'Tutup Form' : 'Kirim Catatan Baru'}
            </button>
          )}
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {canAdd && showCreateForm && (
            <form
              onSubmit={handleSubmit}
              className="space-y-3 rounded-2xl border border-[#BFD5F8] bg-[#EEF5FF]/70 p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-extrabold text-[#1554B5]">
                  Buat Notifikasi / Handover ke Personil
                </p>
                <span className="text-[11px] font-semibold text-[#526684]">
                  Dari: <strong className="text-[#162742]">{currentUserName}</strong>
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-[#162742]">
                    Ditujukan Ke Personil
                  </label>
                  <select
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                    className="min-h-[42px] w-full rounded-xl border border-[#D5E2F4] bg-white px-3 py-2 text-xs font-semibold text-[#162742] focus:border-[#2573E8] focus:outline-none"
                  >
                    {recipientOptions.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-bold text-[#162742]">
                    Penempatan Kerja / Field
                  </label>
                  <select
                    value={workPlacement}
                    onChange={(e) => setWorkPlacement(e.target.value)}
                    className="min-h-[42px] w-full rounded-xl border border-[#D5E2F4] bg-white px-3 py-2 text-xs font-semibold text-[#162742] focus:border-[#2573E8] focus:outline-none"
                  >
                    {placementSelectOptions.map((wp) => (
                      <option key={wp} value={wp}>
                        {wp}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 flex items-center gap-1.5 text-[11px] font-bold text-[#162742]">
                  <ClipboardList className="h-3.5 w-3.5 text-[#1554B5]" />
                  <span>Apa yang Belum Dikerjakan / Lanjutan Kerja</span>
                </label>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={unfinishedWork}
                  onChange={(e) => {
                    setUnfinishedWork(e.target.value);
                    setError(null);
                  }}
                  placeholder="Contoh: Kalibrasi PT-102 di MP 7111 belum selesai, lanjut shift pagi..."
                  className="w-full rounded-xl border border-[#D5E2F4] bg-white px-3 py-2 text-xs text-[#162742] focus:border-[#2573E8] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 flex items-center gap-1.5 text-[11px] font-bold text-[#162742]">
                  <Package className="h-3.5 w-3.5 text-[#0E9F8B]" />
                  <span>Apa yang Dibutuhkan (Material / Tools / Support)</span>
                </label>
                <input
                  type="text"
                  maxLength={500}
                  value={neededItems}
                  onChange={(e) => {
                    setNeededItems(e.target.value);
                    setError(null);
                  }}
                  placeholder="Contoh: Butuh kabel NYY 4x4mm 20m & cable gland PG16..."
                  className="min-h-[42px] w-full rounded-xl border border-[#D5E2F4] bg-white px-3 py-2 text-xs text-[#162742] focus:border-[#2573E8] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 flex items-center gap-1.5 text-[11px] font-bold text-[#162742]">
                  <AlertCircle className="h-3.5 w-3.5 text-[#E11D48]" />
                  <span>Apa Permasalahan / Kendala Lapangan</span>
                </label>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={issueDescription}
                  onChange={(e) => {
                    setIssueDescription(e.target.value);
                    setError(null);
                  }}
                  placeholder="Contoh: Breaker panel 2 trip saat start kompresor, perlu pengecekan megger..."
                  className="w-full rounded-xl border border-[#D5E2F4] bg-white px-3 py-2 text-xs text-[#162742] focus:border-[#2573E8] focus:outline-none"
                />
              </div>

              {error && (
                <p className="rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-3 py-2 text-xs font-semibold text-[#E11D48]">
                  {error}
                </p>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateForm(false)}
                  className="rounded-xl border border-[#D5E2F4] bg-white px-4 py-2 text-xs font-bold text-[#526684]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#1554B5] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#2573E8] disabled:opacity-60"
                >
                  {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                  Kirim Catatan
                </button>
              </div>
            </form>
          )}

          {filteredNotes.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#D5E2F4] bg-[#F8FAFD] p-8 text-center text-xs text-[#526684]">
              Belum ada catatan antar personil pada filter ini.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredNotes.map((note) => {
                const isDone = note.status === 'DONE';
                const isBusy = busyId === note.id;
                const dateLabel = note.updatedAt || note.createdAt
                  ? formatDisplayDate(String(note.updatedAt || note.createdAt))
                  : 'Hari Ini';
                return (
                  <div
                    key={note.id}
                    className={`rounded-2xl border p-4 shadow-2xs transition ${
                      isDone
                        ? 'border-emerald-200 bg-emerald-50/40'
                        : 'border-[#D5E2F4] bg-white'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                            isDone
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-rose-100 text-rose-700'
                          }`}
                        >
                          {isDone ? 'SELESAI' : 'PERLU TINDAK LANJUT'}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#EAF2FF] px-2.5 py-0.5 text-[10px] font-bold text-[#1554B5]">
                          <UserCheck className="h-3 w-3" />
                          Dari: {note.senderName} → Ke: {note.recipientName}
                        </span>
                        {note.workPlacement && (
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                            {note.workPlacement}
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] font-semibold text-[#7D90AC]">{dateLabel}</span>
                    </div>

                    <div className="mt-3 space-y-2 text-xs">
                      {note.unfinishedWork && (
                        <div className="rounded-xl bg-[#F8FAFD] px-3 py-2">
                          <p className="text-[10px] font-extrabold tracking-wide text-[#1554B5] uppercase">
                            Belum Dikerjakan
                          </p>
                          <p className="mt-0.5 font-medium text-[#162742]">{note.unfinishedWork}</p>
                        </div>
                      )}
                      {note.neededItems && (
                        <div className="rounded-xl bg-[#ECFDF5]/60 px-3 py-2">
                          <p className="text-[10px] font-extrabold tracking-wide text-[#059669] uppercase">
                            Dibutuhkan
                          </p>
                          <p className="mt-0.5 font-medium text-[#162742]">{note.neededItems}</p>
                        </div>
                      )}
                      {note.issueDescription && (
                        <div className="rounded-xl bg-[#FFF1F2]/70 px-3 py-2">
                          <p className="text-[10px] font-extrabold tracking-wide text-[#E11D48] uppercase">
                            Permasalahan
                          </p>
                          <p className="mt-0.5 font-medium text-[#162742]">{note.issueDescription}</p>
                        </div>
                      )}
                    </div>

                    {(canEdit || canDelete) && (
                      <div className="mt-3 flex flex-wrap items-center justify-end gap-2 border-t border-[#EBF2FC] pt-2.5">
                        {canEdit && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={async () => {
                              setBusyId(note.id);
                              try {
                                await onToggleStatus(note);
                              } finally {
                                setBusyId(null);
                              }
                            }}
                            className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-[11px] font-bold transition ${
                              isDone
                                ? 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                                : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                            }`}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {isBusy ? 'Menyimpan...' : isDone ? 'Buka Lagi' : 'Tandai Selesai'}
                          </button>
                        )}
                        {canDelete && (
                          confirmDeleteId === note.id ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={async () => {
                                  setBusyId(note.id);
                                  try {
                                    await onDeleteNote(note.id);
                                    setConfirmDeleteId(null);
                                  } finally {
                                    setBusyId(null);
                                  }
                                }}
                                className="rounded-xl bg-[#E11D48] px-3 py-1.5 text-[11px] font-bold text-white"
                              >
                                Ya, Hapus
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="rounded-xl border border-slate-200 px-2.5 py-1.5 text-[11px] font-bold text-slate-600"
                              >
                                Batal
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(note.id)}
                              className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-[11px] font-bold text-rose-700 hover:bg-rose-100"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Hapus
                            </button>
                          )
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
