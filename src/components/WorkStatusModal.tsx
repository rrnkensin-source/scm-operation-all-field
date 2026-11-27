import { useEffect, useState, type FormEvent } from 'react';
import { Loader2, MapPin, X } from 'lucide-react';
import {
  EiSeedDefaults,
  parseWorkPositionStatus,
  sanitizePersonNameOnly,
  WORK_POSITION_META,
  WorkPositionStatus,
  type TeamMember,
  type WorkStatusLog,
} from '../models/eiModels';
import { getWorkPositionStyle } from './StatusStyles';

interface WorkStatusModalProps {
  teamMembers: TeamMember[];
  workStatusLogs: WorkStatusLog[];
  defaultPersonName: string;
  initialPersonName?: string | null;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (payload: {
    personName: string;
    workStatus: WorkPositionStatus;
    destinationNote: string;
  }) => Promise<void>;
}

export function WorkStatusModal({
  teamMembers,
  workStatusLogs,
  defaultPersonName,
  initialPersonName,
  isSubmitting,
  onClose,
  onSubmit,
}: WorkStatusModalProps) {
  const availableNames = (() => {
    const list: string[] = [];
    const addUnique = (raw?: string | null) => {
      const clean = sanitizePersonNameOnly(raw || '');
      if (clean && !list.some((x) => x.toLowerCase() === clean.toLowerCase())) {
        list.push(clean);
      }
    };
    addUnique(initialPersonName);
    addUnique(defaultPersonName);
    teamMembers.forEach((m) => addUnique(m.name));
    if (list.length === 0) list.push(EiSeedDefaults.SUPERVISOR_NAME);
    return list;
  })();

  const [selectedPerson, setSelectedPerson] = useState<string>(() => {
    const target = sanitizePersonNameOnly(initialPersonName || defaultPersonName);
    return (
      availableNames.find((n) => n.toLowerCase() === target.toLowerCase()) || availableNames[0]
    );
  });

  const matchingMember = teamMembers.find(
    (m) => sanitizePersonNameOnly(m.name).toLowerCase() === selectedPerson.toLowerCase()
  );

  const [selectedStatus, setSelectedStatus] = useState<WorkPositionStatus>(
    parseWorkPositionStatus(matchingMember?.status)
  );
  const [destinationNote, setDestinationNote] = useState(matchingMember?.workNote || '');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const member = teamMembers.find(
      (m) => sanitizePersonNameOnly(m.name).toLowerCase() === selectedPerson.toLowerCase()
    );
    setSelectedStatus(parseWorkPositionStatus(member?.status));
    setDestinationNote(member?.workNote || '');
    setError(null);
  }, [selectedPerson, teamMembers]);

  const requiresNote = WORK_POSITION_META[selectedStatus].requiresDestinationNote;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (requiresNote && !destinationNote.trim()) {
      setError(`Keterangan tujuan / alasan wajib diisi untuk status ${selectedStatus}.`);
      return;
    }
    setError(null);
    await onSubmit({
      personName: selectedPerson,
      workStatus: selectedStatus,
      destinationNote: destinationNote.trim(),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#162742]/60 p-0 backdrop-blur-xs sm:items-center sm:p-4">
      <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-[28px] border border-[#D5E2F4] bg-white p-5 shadow-2xl sm:rounded-[28px] sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-lg font-extrabold text-[#162742]">Status Posisi Kerja</h3>
            <p className="text-xs text-[#526684]">
              Laporkan posisi kerja terkini agar terpantau seluruh team.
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
            <label className="mb-1 block text-xs font-bold text-[#162742]">
              Nama Personel / PIC
            </label>
            <select
              value={selectedPerson}
              onChange={(e) => setSelectedPerson(e.target.value)}
              className="w-full rounded-xl border border-[#D5E2F4] bg-white px-3.5 py-2.5 text-sm font-semibold text-[#162742] focus:border-[#2573E8] focus:outline-none"
            >
              {availableNames.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-2 block text-xs font-bold text-[#162742]">
              Pilih Status Posisi Kerja
            </label>
            <div className="flex flex-wrap gap-2">
              {Object.values(WorkPositionStatus).map((st) => {
                const isSelected = selectedStatus === st;
                const style = getWorkPositionStyle(st);
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => {
                      setSelectedStatus(st);
                      setError(null);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-bold transition ${
                      isSelected
                        ? `${style.bg} ${style.text} ${style.border} ring-2 ring-[#1554B5]/30`
                        : 'border-[#D5E2F4] bg-[#F1F6FD] text-[#526684] hover:bg-[#EAF2FF]'
                    }`}
                  >
                    <MapPin className="h-3.5 w-3.5" />
                    {st}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#162742]">
              {requiresNote
                ? `Keterangan Tujuan / Kemana (${selectedStatus}) *`
                : 'Catatan Lokasi / Tugas (Opsional)'}
            </label>
            <input
              type="text"
              maxLength={200}
              value={destinationNote}
              onChange={(e) => {
                setDestinationNote(e.target.value);
                setError(null);
              }}
              placeholder={
                requiresNote
                  ? 'Contoh: Site Plant B / Dinas Balikpapan / Izin keluarga'
                  : 'Contoh: Panel MCC / Skid 02'
              }
              className="w-full rounded-xl border border-[#D5E2F4] bg-white px-3.5 py-2.5 text-sm text-[#162742] focus:border-[#2573E8] focus:outline-none"
            />
          </div>

          {error && (
            <p className="rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-3 py-2 text-xs font-semibold text-[#E11D48]">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 border-t border-[#EBF2FC] pt-3">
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
              Update Posisi Kerja
            </button>
          </div>
        </form>

        {workStatusLogs.length > 0 && (
          <div className="mt-5 border-t border-[#EBF2FC] pt-4">
            <p className="mb-2 text-xs font-bold text-[#162742]">Riwayat Update Terakhir</p>
            <div className="space-y-1.5">
              {workStatusLogs.slice(0, 5).map((log) => (
                <div
                  key={log.id}
                  className="flex items-center justify-between gap-2 rounded-xl bg-[#F1F6FD] px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-bold text-[#162742]">
                      {sanitizePersonNameOnly(log.personName)}
                    </span>
                    <span className="mx-1.5 text-[#7D90AC]">•</span>
                    <span className="font-semibold text-[#1554B5]">{log.workStatus}</span>
                    {log.destinationNote && (
                      <span className="ml-1 text-[#526684]">({log.destinationNote})</span>
                    )}
                  </div>
                  <span className="shrink-0 font-mono text-[10px] text-[#7D90AC]">
                    {log.timeLabel}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
