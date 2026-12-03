import { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  CloudOff,
  Copy,
  FileSpreadsheet,
  Loader2,
  Lock,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { LOCKED_SPREADSHEET_ID } from '../services/googleSheetsClient';
import { flushPendingWrites, type SheetsSyncStatus } from '../services/sheetsStore';

interface SpreadsheetSettingsModalProps {
  syncStatus: SheetsSyncStatus;
  userEmail?: string | null;
  hasSheetsToken: boolean;
  onSyncNow: () => Promise<void>;
  onClose: () => void;
  onToast: (msg: string) => void;
}

export function SpreadsheetSettingsModal({
  syncStatus,
  userEmail,
  hasSheetsToken,
  onSyncNow,
  onClose,
  onToast,
}: SpreadsheetSettingsModalProps) {
  const [copiedId, setCopiedId] = useState(false);

  const activeId = syncStatus.spreadsheetId || LOCKED_SPREADSHEET_ID;

  // Automatically flush & sync whenever the Spreadsheet status panel is opened
  useEffect(() => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    void flushPendingWrites()
      .then(() => onSyncNow())
      .catch(() => {});
  }, [onSyncNow]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeId);
      setCopiedId(true);
      onToast('ID Spreadsheet disalin ke clipboard.');
      window.setTimeout(() => setCopiedId(false), 2000);
    } catch {
      onToast('Gagal menyalin ke clipboard.');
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
                Sinkronisasi &amp; penyegaran sesi otomatis dua arah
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

        {/* Locked Spreadsheet Card */}
        <div className="mt-5 rounded-2xl border border-[#D5E2F4] bg-[#F1F6FD]/80 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-[#1554B5]">
              <Lock className="h-3.5 w-3.5" />
              SPREADSHEET TERKUNCI PERMANEN
            </span>
            {syncStatus.lastSyncedAt && (
              <span className="text-[11px] font-semibold text-[#059669]">
                Sinkron: {syncStatus.lastSyncedAt}
              </span>
            )}
          </div>
          <p className="mt-1.5 text-sm font-extrabold text-[#162742]">
            {syncStatus.spreadsheetTitle || 'SCM & EII Field Database'}
          </p>
          <p className="mt-1 break-all font-mono text-[11px] text-[#526684]">
            ID: {activeId}
          </p>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold ${
                syncStatus.isSyncing
                  ? 'border-[#BFD5F8] bg-[#EAF2FF] text-[#1554B5]'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-700'
              }`}
            >
              {syncStatus.isSyncing ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Menyinkronkan Otomatis...
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Sinkronisasi Otomatis Aktif
                </>
              )}
            </span>

            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#D5E2F4] bg-white px-3 py-1.5 text-xs font-bold text-[#526684] transition hover:bg-[#EAF2FF] hover:text-[#1554B5]"
            >
              {copiedId ? (
                <Check className="h-3.5 w-3.5 text-[#059669]" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              Salin ID
            </button>
          </div>
        </div>

        {/* Offline / Pending Queue Status */}
        {(syncStatus.isOffline || syncStatus.pendingSyncCount > 0) && (
          <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50/80 p-4">
            <div className="flex items-start gap-2.5">
              <CloudOff className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <div>
                <p className="text-xs font-extrabold text-[#162742]">
                  {syncStatus.isOffline
                    ? 'Mode Offline Aktif — Data Aman di Perangkat'
                    : `${syncStatus.pendingSyncCount} Antrean Perubahan Sedang Disinkronkan`}
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-[#526684]">
                  Semua perubahan dan foto tersimpan aman dan otomatis dikirim ke Google Sheets saat aplikasi dibuka maupun saat online kembali.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Direct Google Sheets OAuth Auto-Sync Status */}
        <div
          className={`mt-4 rounded-2xl border p-4 ${
            hasSheetsToken
              ? 'border-emerald-200 bg-emerald-50/70'
              : 'border-[#D5E2F4] bg-[#F1F6FD]/80'
          }`}
        >
          <div className="flex items-start gap-2.5">
            {hasSheetsToken ? (
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            ) : (
              <RefreshCw
                className={`mt-0.5 h-4 w-4 shrink-0 text-[#1554B5] ${
                  syncStatus.isSyncing ? 'animate-spin' : ''
                }`}
              />
            )}
            <div className="flex-1">
              <p className="text-xs font-extrabold text-[#162742]">
                {hasSheetsToken
                  ? 'Sesi & Sinkronisasi Otomatis Google Sheets Aktif'
                  : 'Sesi & Sinkronisasi Otomatis Berjalan'}
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-[#526684]">
                {userEmail ? `Akun Google aktif: ${userEmail}. ` : ''}
                Sesi Google Sheets disegarkan dan seluruh data (Inventory In/Out, Aktivitas, Team Member, Status Unit, Catatan Personil) disinkronkan secara otomatis saat aplikasi dibuka maupun saat sedang digunakan.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
