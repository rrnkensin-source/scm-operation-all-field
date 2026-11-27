import { useState, type FormEvent } from 'react';
import { AlertTriangle, Loader2, Trash2, X } from 'lucide-react';
import type { BriefingNotice } from '../models/eiModels';

const PRESET_BRIEFING_BADGES = [
  'SHIFT BRIEFING',
  'SAFETY REMINDER',
  'PREVENTIVE SCHEDULE',
  'URGENT INFO',
  'SCM UPDATE',
];

interface BriefingModalProps {
  existingBriefing?: BriefingNotice | null;
  canEdit?: boolean;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (payload: {
    badge: string;
    timeTag: string;
    title: string;
    summary: string;
    isSafetyAlert: boolean;
  }) => Promise<void>;
  onDelete?: () => Promise<void>;
}

export function BriefingModal({
  existingBriefing,
  canEdit = true,
  isSubmitting,
  onClose,
  onSubmit,
  onDelete,
}: BriefingModalProps) {
  const isEditMode = Boolean(existingBriefing && existingBriefing.id && !existingBriefing.id.startsWith('seed_'));
  const isLocked = isEditMode && !canEdit;
  const [badge, setBadge] = useState(existingBriefing?.badge || 'SHIFT BRIEFING');
  const [timeTag, setTimeTag] = useState(existingBriefing?.timeTag || 'Hari Ini');
  const [title, setTitle] = useState(existingBriefing?.title || '');
  const [summary, setSummary] = useState(existingBriefing?.summary || '');
  const [isSafetyAlert, setIsSafetyAlert] = useState(existingBriefing?.isSafetyAlert || false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!badge.trim()) {
      setError('Badge label wajib diisi.');
      return;
    }
    if (!timeTag.trim()) {
      setError('Waktu / Shift wajib diisi.');
      return;
    }
    if (!title.trim()) {
      setError('Judul briefing wajib diisi.');
      return;
    }
    if (!summary.trim()) {
      setError('Isi / arahan briefing wajib diisi.');
      return;
    }
    setError(null);
    await onSubmit({ badge, timeTag, title, summary, isSafetyAlert });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#162742]/60 p-0 backdrop-blur-xs sm:items-center sm:p-4">
      <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-[28px] border border-[#D5E2F4] bg-white p-5 shadow-2xl sm:rounded-[28px] sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span
              className={`inline-block rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                isSafetyAlert
                  ? 'bg-[#FFF1F2] text-[#E11D48]'
                  : 'bg-[#EAF2FF] text-[#1554B5]'
              }`}
            >
              {isEditMode ? 'EDIT INFO BRIEFING' : 'TAMBAH INFO BRIEFING'}
            </span>
            <h3 className="mt-1.5 text-lg font-extrabold text-[#162742]">
              {isEditMode ? 'Ubah Info & Briefing Shift' : 'Buat Info Briefing Baru'}
            </h3>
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
            <label className="mb-1.5 block text-xs font-bold text-[#162742]">Kategori Label</label>
            <div className="flex flex-wrap gap-1.5">
              {PRESET_BRIEFING_BADGES.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setBadge(preset);
                    if (preset === 'SAFETY REMINDER' || preset === 'URGENT INFO') {
                      setIsSafetyAlert(true);
                    }
                  }}
                  className={`rounded-full px-3 py-1.5 text-[11px] font-bold transition ${
                    badge.toUpperCase() === preset
                      ? isSafetyAlert
                        ? 'bg-[#E11D48] text-white'
                        : 'bg-[#1554B5] text-white'
                      : 'border border-[#D5E2F4] bg-[#F1F6FD] text-[#526684]'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-[#162742]">Badge Label</label>
              <input
                type="text"
                maxLength={40}
                value={badge}
                onChange={(e) => {
                  setBadge(e.target.value);
                  setError(null);
                }}
                className="w-full rounded-xl border border-[#D5E2F4] bg-white px-3.5 py-2.5 text-sm text-[#162742] focus:border-[#2573E8] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[#162742]">Waktu / Shift</label>
              <input
                type="text"
                maxLength={40}
                value={timeTag}
                onChange={(e) => {
                  setTimeTag(e.target.value);
                  setError(null);
                }}
                className="w-full rounded-xl border border-[#D5E2F4] bg-white px-3.5 py-2.5 text-sm text-[#162742] focus:border-[#2573E8] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#162742]">Judul Briefing</label>
            <input
              type="text"
              maxLength={100}
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setError(null);
              }}
              placeholder="Contoh: Fokus Maintenance Compressor Unit 02"
              className="w-full rounded-xl border border-[#D5E2F4] bg-white px-3.5 py-2.5 text-sm text-[#162742] focus:border-[#2573E8] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#162742]">
              Isi / Arahan Briefing
            </label>
            <textarea
              rows={3}
              maxLength={500}
              value={summary}
              onChange={(e) => {
                setSummary(e.target.value);
                setError(null);
              }}
              placeholder="Tulis instruksi kerja, prioritas alat, atau pengingat safety..."
              className="w-full rounded-xl border border-[#D5E2F4] bg-white px-3.5 py-2.5 text-sm text-[#162742] focus:border-[#2573E8] focus:outline-none"
            />
          </div>

          <label
            className={`flex cursor-pointer items-center justify-between rounded-2xl border p-3.5 ${
              isSafetyAlert
                ? 'border-[#FECDD3] bg-[#FFF1F2]'
                : 'border-[#D5E2F4] bg-[#F1F6FD]/70'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <AlertTriangle
                className={`h-4 w-4 ${isSafetyAlert ? 'text-[#E11D48]' : 'text-[#526684]'}`}
              />
              <div>
                <p className="text-xs font-bold text-[#162742]">Tandai sebagai Safety Alert</p>
                <p className="text-[11px] text-[#526684]">
                  Menampilkan aksen merah agar lebih menonjol di Beranda & PDF.
                </p>
              </div>
            </div>
            <input
              type="checkbox"
              checked={isSafetyAlert}
              onChange={(e) => setIsSafetyAlert(e.target.checked)}
              className="h-4 w-4 accent-[#E11D48]"
            />
          </label>

          {error && (
            <p className="rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-3 py-2 text-xs font-semibold text-[#E11D48]">
              {error}
            </p>
          )}

          {isLocked && (
            <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">
              Mode baca saja — jabatan Anda tidak memiliki akses edit/hapus info briefing yang sudah ada.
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
                  Hapus Briefing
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
                  {isEditMode ? 'Simpan Perubahan' : 'Publikasikan Briefing'}
                </button>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
