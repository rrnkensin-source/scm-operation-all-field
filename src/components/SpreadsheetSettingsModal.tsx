import { useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  FileSpreadsheet,
  FolderPlus,
  Loader2,
  RefreshCw,
  Share2,
  X,
} from 'lucide-react';
import type { SheetsSyncStatus } from '../services/sheetsStore';

interface SpreadsheetSettingsModalProps {
  syncStatus: SheetsSyncStatus;
  onSyncNow: () => Promise<void>;
  onSwitchSpreadsheet: (idOrUrl: string) => Promise<void>;
  onCreateNewSpreadsheet: (title?: string) => Promise<void>;
  onClose: () => void;
  onToast: (msg: string) => void;
}

export function SpreadsheetSettingsModal({
  syncStatus,
  onSyncNow,
  onSwitchSpreadsheet,
  onCreateNewSpreadsheet,
  onClose,
  onToast,
}: SpreadsheetSettingsModalProps) {
  const [inputIdOrUrl, setInputIdOrUrl] = useState('');
  const [newSheetTitle, setNewSheetTitle] = useState('');
  const [busyAction, setBusyAction] = useState<'sync' | 'switch' | 'create' | null>(null);
  const [confirmCreate, setConfirmCreate] = useState(false);
  const [copiedKey, setCopiedKey] = useState<'id' | 'share' | null>(null);

  const sheetUrl = syncStatus.spreadsheetId
    ? `https://docs.google.com/spreadsheets/d/${syncStatus.spreadsheetId}/edit`
    : null;

  const shareAppUrl = syncStatus.spreadsheetId
    ? `${window.location.origin}${window.location.pathname}?sheetId=${encodeURIComponent(
        syncStatus.spreadsheetId
      )}`
    : null;

  const handleCopy = async (text: string, key: 'id' | 'share', label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      onToast(`${label} disalin ke clipboard.`);
      window.setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      onToast('Gagal menyalin ke clipboard.');
    }
  };

  const handleSync = async () => {
    setBusyAction('sync');
    try {
      await onSyncNow();
      onToast('Data berhasil disinkronkan dari Google Sheets.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal sinkronisasi.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleSwitch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputIdOrUrl.trim()) return;
    setBusyAction('switch');
    try {
      await onSwitchSpreadsheet(inputIdOrUrl.trim());
      setInputIdOrUrl('');
      onToast('Berhasil terhubung ke Google Spreadsheet pilihan Anda.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menghubungkan Spreadsheet.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleCreate = async () => {
    setBusyAction('create');
    try {
      await onCreateNewSpreadsheet(newSheetTitle.trim() || undefined);
      setNewSheetTitle('');
      setConfirmCreate(false);
      onToast('Google Spreadsheet baru berhasil dibuat & aktif.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal membuat Spreadsheet baru.');
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#162742]/60 p-0 backdrop-blur-xs sm:items-center sm:p-4">
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-[28px] border border-[#D5E2F4] bg-white p-5 shadow-2xl sm:rounded-3xl sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#ECFDF5] text-[#059669]">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-[#162742]">
                Database Google Spreadsheet
              </h2>
              <p className="text-xs text-[#526684]">
                Seluruh data aplikasi tersimpan langsung di Google Sheets Anda
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F1F6FD] text-[#526684] hover:bg-[#EAF2FF] hover:text-[#1554B5]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Active Spreadsheet Info */}
        <div className="mt-5 rounded-2xl border border-[#D5E2F4] bg-[#F1F6FD]/80 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold tracking-wide text-[#526684]">
              SPREADSHEET AKTIF
            </span>
            {syncStatus.lastSyncedAt && (
              <span className="text-[11px] font-semibold text-[#059669]">
                Sinkron: {syncStatus.lastSyncedAt}
              </span>
            )}
          </div>
          <p className="mt-1 text-sm font-extrabold text-[#162742]">
            {syncStatus.spreadsheetTitle || 'SCM & EII Field Database'}
          </p>
          {syncStatus.spreadsheetId ? (
            <p className="mt-1 truncate font-mono text-[11px] text-[#526684]">
              ID: {syncStatus.spreadsheetId}
            </p>
          ) : (
            <p className="mt-1 text-xs text-amber-700">Menunggu koneksi Spreadsheet...</p>
          )}

          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={handleSync}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1554B5] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#2573E8] disabled:opacity-60"
            >
              {busyAction === 'sync' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              Sinkronkan Sekarang
            </button>

            {sheetUrl && (
              <a
                href={sheetUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-3.5 py-2 text-xs font-bold text-[#059669] transition hover:bg-[#D1FAE5]"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Buka Google Sheets
              </a>
            )}

            {syncStatus.spreadsheetId && (
              <button
                type="button"
                onClick={() =>
                  void handleCopy(syncStatus.spreadsheetId!, 'id', 'ID Spreadsheet')
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#D5E2F4] bg-white px-3 py-2 text-xs font-bold text-[#526684] transition hover:bg-[#EAF2FF] hover:text-[#1554B5]"
              >
                {copiedKey === 'id' ? (
                  <Check className="h-3.5 w-3.5 text-[#059669]" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                Salin ID
              </button>
            )}
          </div>

          {shareAppUrl && (
            <div className="mt-3 border-t border-[#D5E2F4] pt-3">
              <p className="text-[11px] font-semibold text-[#526684]">
                Bagikan link ini ke tim Android agar langsung terhubung ke Spreadsheet yang sama:
              </p>
              <button
                type="button"
                onClick={() => void handleCopy(shareAppUrl, 'share', 'Link Tim Android')}
                className="mt-1.5 inline-flex items-center gap-1.5 rounded-xl border border-[#D6E6FF] bg-[#EAF2FF] px-3 py-1.5 text-xs font-bold text-[#1554B5] transition hover:bg-[#D6E6FF]"
              >
                {copiedKey === 'share' ? (
                  <Check className="h-3.5 w-3.5 text-[#059669]" />
                ) : (
                  <Share2 className="h-3.5 w-3.5" />
                )}
                Salin Link Tim (?sheetId=...)
              </button>
            </div>
          )}
        </div>

        {/* Connect Existing Spreadsheet */}
        <form onSubmit={handleSwitch} className="mt-4 rounded-2xl border border-[#D5E2F4] p-4">
          <label className="block text-xs font-extrabold text-[#162742]">
            Hubungkan Spreadsheet Lain (URL atau ID)
          </label>
          <p className="mt-0.5 text-[11px] text-[#526684]">
            Tempel URL Google Sheets yang dibagikan tim Anda (pastikan akun Google Anda memiliki izin Editor).
          </p>
          <div className="mt-2.5 flex gap-2">
            <input
              type="text"
              value={inputIdOrUrl}
              onChange={(e) => setInputIdOrUrl(e.target.value)}
              placeholder="https://docs.google.com/spreadsheets/d/..."
              className="min-w-0 flex-1 rounded-xl border border-[#D5E2F4] bg-[#F1F6FD]/60 px-3 py-2 text-xs text-[#162742] outline-none focus:border-[#2573E8] focus:bg-white"
            />
            <button
              type="submit"
              disabled={busyAction !== null || !inputIdOrUrl.trim()}
              className="shrink-0 rounded-xl bg-[#0E9F8B] px-4 py-2 text-xs font-bold text-white transition hover:bg-teal-700 disabled:opacity-50"
            >
              {busyAction === 'switch' ? 'Memuat...' : 'Hubungkan'}
            </button>
          </div>
        </form>

        {/* Create Brand New Spreadsheet */}
        <div className="mt-4 rounded-2xl border border-[#D5E2F4] p-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-extrabold text-[#162742]">Buat Spreadsheet Baru</p>
              <p className="text-[11px] text-[#526684]">
                Membuat file Google Sheets kosong baru dengan seluruh 13 tab struktur SCM &amp; EII
              </p>
            </div>
          </div>
          {confirmCreate ? (
            <div className="mt-3 space-y-2 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-3">
              <p className="text-xs font-semibold text-[#92400E]">
                Konfirmasi: Buat file Spreadsheet baru dan jadikan database aktif? (Spreadsheet lama Anda tetap aman di Google Drive.)
              </p>
              <input
                type="text"
                value={newSheetTitle}
                onChange={(e) => setNewSheetTitle(e.target.value)}
                placeholder="Nama Spreadsheet (opsional, default: SCM & EII Field Database)"
                className="w-full rounded-lg border border-[#FCD34D] bg-white px-3 py-1.5 text-xs text-[#162742] outline-none"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmCreate(false)}
                  className="rounded-lg border border-[#D5E2F4] bg-white px-3 py-1.5 text-xs font-bold text-[#526684]"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => void handleCreate()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#D97706] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-amber-700 disabled:opacity-60"
                >
                  {busyAction === 'create' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Ya, Buat Spreadsheet Baru
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmCreate(true)}
              className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-[#D5E2F4] bg-[#F1F6FD] px-3.5 py-2 text-xs font-bold text-[#162742] transition hover:bg-[#EAF2FF] hover:text-[#1554B5]"
            >
              <FolderPlus className="h-3.5 w-3.5" />
              Buat Spreadsheet Kosong Baru
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
