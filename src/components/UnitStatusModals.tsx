import { useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckSquare,
  Download,
  FileSpreadsheet,
  Filter,
  Loader2,
  Square,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  REGION_OPTIONS,
  UnitStatusState,
  type UnitStatusRecord,
} from '../models/eiModels';
import type {
  ExcelImportUnitStatusRow,
  UnitImportBatchProgress,
} from '../services/unitStatusService';
import { parseUnitStatusesExcel } from '../utils/reportExporter';
import { getUnitStatusStyle } from './StatusStyles';

interface UnitStatusFormModalProps {
  existingUnit?: UnitStatusRecord | null;
  nextOrder: number;
  regionOptions?: string[];
  canEdit: boolean;
  isSubmitting: boolean;
  onSubmit: (payload: {
    unitOrder: number;
    unitNumber: string;
    location: string;
    region: string;
    status: UnitStatusState;
    unitUser: string;
    notes: string;
  }) => Promise<void>;
  onDelete?: () => Promise<void>;
  onClose: () => void;
}

export function UnitStatusFormModal({
  existingUnit,
  nextOrder,
  regionOptions,
  canEdit,
  isSubmitting,
  onSubmit,
  onDelete,
  onClose,
}: UnitStatusFormModalProps) {
  const isEdit = Boolean(existingUnit);
  const resolvedRegionOptions =
    regionOptions && regionOptions.length > 0 ? regionOptions : [...REGION_OPTIONS];
  const initialRegion = existingUnit?.region || resolvedRegionOptions[0] || REGION_OPTIONS[0];
  const isStandardRegion = resolvedRegionOptions.includes(initialRegion);

  const [unitOrder, setUnitOrder] = useState(String(existingUnit?.unitOrder ?? nextOrder));
  const [unitNumber, setUnitNumber] = useState(existingUnit?.unitNumber || '');
  const [location, setLocation] = useState(existingUnit?.location || '');
  const [regionSelect, setRegionSelect] = useState(isStandardRegion ? initialRegion : '__CUSTOM__');
  const [customRegion, setCustomRegion] = useState(isStandardRegion ? '' : initialRegion);
  const [status, setStatus] = useState<UnitStatusState>(
    existingUnit?.status ?? UnitStatusState.RUNNING
  );
  const [unitUser, setUnitUser] = useState(existingUnit?.unitUser || '');
  const [notes, setNotes] = useState(existingUnit?.notes || '');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    if (!unitNumber.trim()) {
      setError('Nomor Unit wajib diisi (contoh: MP 7111).');
      return;
    }
    const resolvedRegion =
      regionSelect === '__CUSTOM__'
        ? customRegion.trim() || REGION_OPTIONS[0]
        : regionSelect;
    const orderNum = Math.max(1, Math.round(Number(unitOrder) || 1));

    setError(null);
    await onSubmit({
      unitOrder: orderNum,
      unitNumber: unitNumber.trim(),
      location: location.trim(),
      region: resolvedRegion,
      status,
      unitUser: unitUser.trim(),
      notes: notes.trim(),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#162742]/60 p-0 backdrop-blur-xs sm:items-center sm:p-4">
      <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-[28px] border border-[#D5E2F4] bg-white p-5 shadow-2xl sm:rounded-[28px] sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EAF2FF] text-[#1554B5]">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-[#162742]">
                {isEdit ? `Edit Unit ${existingUnit?.unitNumber}` : 'Tambah Status Unit Baru'}
              </h3>
              <p className="text-xs text-[#526684]">
                Catat nomor unit, lokasi, wilayah, user, dan status operasional unit.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-[#EBF2FC] text-[#162742] hover:bg-[#D6E6FF]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-bold text-[#162742]">Nomor Urut</label>
              <input
                type="number"
                min={1}
                disabled={!canEdit}
                value={unitOrder}
                onChange={(e) => setUnitOrder(e.target.value)}
                className="w-full rounded-xl border border-[#D5E2F4] bg-white px-3.5 py-2.5 font-mono text-sm font-bold text-[#162742] focus:border-[#2573E8] focus:outline-none disabled:bg-slate-50"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-bold text-[#162742]">Nomor Unit *</label>
              <input
                type="text"
                maxLength={80}
                disabled={!canEdit}
                value={unitNumber}
                onChange={(e) => {
                  setUnitNumber(e.target.value);
                  setError(null);
                }}
                placeholder="Contoh: MP 7111"
                className="w-full rounded-xl border border-[#D5E2F4] bg-white px-3.5 py-2.5 text-sm font-bold text-[#162742] focus:border-[#2573E8] focus:outline-none disabled:bg-slate-50"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-[#162742]">Lokasi</label>
              <input
                type="text"
                maxLength={120}
                disabled={!canEdit}
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Contoh: Karangan"
                className="w-full rounded-xl border border-[#D5E2F4] bg-white px-3.5 py-2.5 text-sm text-[#162742] focus:border-[#2573E8] focus:outline-none disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[#162742]">Wilayah</label>
              <select
                disabled={!canEdit}
                value={regionSelect}
                onChange={(e) => setRegionSelect(e.target.value)}
                className="w-full rounded-xl border border-[#D5E2F4] bg-white px-3.5 py-2.5 text-sm font-semibold text-[#162742] focus:border-[#2573E8] focus:outline-none disabled:bg-slate-50"
              >
                {resolvedRegionOptions.map((reg) => (
                  <option key={reg} value={reg}>
                    {reg}
                  </option>
                ))}
                <option value="__CUSTOM__">Wilayah Lainnya (Ketik Manual)</option>
              </select>
              {regionSelect === '__CUSTOM__' && (
                <input
                  type="text"
                  maxLength={80}
                  disabled={!canEdit}
                  value={customRegion}
                  onChange={(e) => setCustomRegion(e.target.value)}
                  placeholder="Ketik nama wilayah..."
                  className="mt-2 w-full rounded-xl border border-[#D5E2F4] bg-white px-3.5 py-2 text-xs text-[#162742] focus:border-[#2573E8] focus:outline-none"
                />
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-bold text-[#162742]">Status Unit</label>
              <div className="flex flex-wrap gap-1.5">
                {Object.values(UnitStatusState).map((st) => {
                  const active = status === st;
                  const style = getUnitStatusStyle(st);
                  return (
                    <button
                      key={st}
                      type="button"
                      disabled={!canEdit}
                      onClick={() => setStatus(st)}
                      className={`rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
                        active
                          ? `${style.bg} ${style.text} border-current shadow-xs ring-2 ring-[#1554B5]/20`
                          : 'border-[#D5E2F4] bg-[#F8FAFD] text-[#526684] hover:bg-[#EAF2FF]'
                      } disabled:opacity-60`}
                    >
                      {st}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[#162742]">User / Client</label>
              <input
                type="text"
                maxLength={100}
                disabled={!canEdit}
                value={unitUser}
                onChange={(e) => setUnitUser(e.target.value)}
                placeholder="Contoh: Zona4"
                className="w-full rounded-xl border border-[#D5E2F4] bg-white px-3.5 py-2.5 text-sm text-[#162742] focus:border-[#2573E8] focus:outline-none disabled:bg-slate-50"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#162742]">Keterangan</label>
            <textarea
              rows={3}
              maxLength={500}
              disabled={!canEdit}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Contoh: Unit running normal, jadwal preventive minggu depan..."
              className="w-full rounded-xl border border-[#D5E2F4] bg-white px-3.5 py-2.5 text-sm text-[#162742] focus:border-[#2573E8] focus:outline-none disabled:bg-slate-50"
            />
          </div>

          {error && (
            <p className="rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-3 py-2 text-xs font-semibold text-[#E11D48]">
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EBF2FC] pt-3">
            {isEdit && canEdit && onDelete ? (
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
                  Hapus Unit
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
                {canEdit ? 'Batal' : 'Tutup'}
              </button>
              {canEdit && (
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#1554B5] px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#2573E8] disabled:opacity-60"
                >
                  {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  {isEdit ? 'Simpan Perubahan' : 'Simpan'}
                </button>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

interface UnitStatusImportModalProps {
  unitStatuses?: UnitStatusRecord[];
  onDownloadDatabase: (filteredUnits?: UnitStatusRecord[], filterLabel?: string) => void;
  onImportRows: (
    rows: ExcelImportUnitStatusRow[],
    onProgress: (p: UnitImportBatchProgress) => void
  ) => Promise<void>;
  onClose: () => void;
}

function toggleUnitFilterValue(list: string[], value: string): string[] {
  const key = value.trim().toLowerCase();
  const exists = list.some((item) => item.trim().toLowerCase() === key);
  return exists ? list.filter((item) => item.trim().toLowerCase() !== key) : [...list, value];
}

export function UnitStatusImportModal({
  unitStatuses = [],
  onDownloadDatabase,
  onImportRows,
  onClose,
}: UnitStatusImportModalProps) {
  const [fileName, setFileName] = useState('');
  const [parsedRows, setParsedRows] = useState<ExcelImportUnitStatusRow[]>([]);
  const [downloadRegions, setDownloadRegions] = useState<string[]>([]);
  const [downloadLocations, setDownloadLocations] = useState<string[]>([]);
  const [downloadUsers, setDownloadUsers] = useState<string[]>([]);
  const [importRegions, setImportRegions] = useState<string[]>([]);
  const [importLocations, setImportLocations] = useState<string[]>([]);
  const [importUsers, setImportUsers] = useState<string[]>([]);
  const [parseError, setParseError] = useState<string | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const [progress, setProgress] = useState<UnitImportBatchProgress | null>(null);

  const availableRegions = useMemo(
    () =>
      Array.from(new Set(unitStatuses.map((u) => (u.region || '').trim()).filter(Boolean))).sort(
        (a, b) => a.localeCompare(b, 'id', { sensitivity: 'base' })
      ),
    [unitStatuses]
  );
  const availableLocations = useMemo(
    () =>
      Array.from(new Set(unitStatuses.map((u) => (u.location || '').trim()).filter(Boolean))).sort(
        (a, b) => a.localeCompare(b, 'id', { sensitivity: 'base' })
      ),
    [unitStatuses]
  );
  const availableUsers = useMemo(
    () =>
      Array.from(new Set(unitStatuses.map((u) => (u.unitUser || '').trim()).filter(Boolean))).sort(
        (a, b) => a.localeCompare(b, 'id', { sensitivity: 'base' })
      ),
    [unitStatuses]
  );

  const filteredDownloadUnits = useMemo(() => {
    const rSet = new Set(downloadRegions.map((v) => v.trim().toLowerCase()));
    const lSet = new Set(downloadLocations.map((v) => v.trim().toLowerCase()));
    const uSet = new Set(downloadUsers.map((v) => v.trim().toLowerCase()));
    return unitStatuses.filter((u) => {
      if (rSet.size > 0 && !rSet.has((u.region || '').trim().toLowerCase())) return false;
      if (lSet.size > 0 && !lSet.has((u.location || '').trim().toLowerCase())) return false;
      if (uSet.size > 0 && !uSet.has((u.unitUser || '').trim().toLowerCase())) return false;
      return true;
    });
  }, [unitStatuses, downloadRegions, downloadLocations, downloadUsers]);

  const downloadFilterLabel = useMemo(() => {
    const parts: string[] = [];
    if (downloadRegions.length > 0) parts.push(`Wilayah: ${downloadRegions.join(', ')}`);
    if (downloadLocations.length > 0) parts.push(`Lokasi: ${downloadLocations.join(', ')}`);
    if (downloadUsers.length > 0) parts.push(`User: ${downloadUsers.join(', ')}`);
    return parts.join(' | ');
  }, [downloadRegions, downloadLocations, downloadUsers]);

  const uniqueParsedRegions = useMemo(
    () => Array.from(new Set(parsedRows.map((r) => r.region.trim()).filter(Boolean))),
    [parsedRows]
  );
  const uniqueParsedLocations = useMemo(
    () => Array.from(new Set(parsedRows.map((r) => r.location.trim()).filter(Boolean))),
    [parsedRows]
  );
  const uniqueParsedUsers = useMemo(
    () => Array.from(new Set(parsedRows.map((r) => r.unitUser.trim()).filter(Boolean))),
    [parsedRows]
  );

  const filteredParsedRows = useMemo(() => {
    const rSet = new Set(importRegions.map((v) => v.trim().toLowerCase()));
    const lSet = new Set(importLocations.map((v) => v.trim().toLowerCase()));
    const uSet = new Set(importUsers.map((v) => v.trim().toLowerCase()));
    return parsedRows.filter((r) => {
      if (rSet.size > 0 && !rSet.has(r.region.trim().toLowerCase())) return false;
      if (lSet.size > 0 && !lSet.has(r.location.trim().toLowerCase())) return false;
      if (uSet.size > 0 && !uSet.has(r.unitUser.trim().toLowerCase())) return false;
      return true;
    });
  }, [parsedRows, importRegions, importLocations, importUsers]);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setParseError(null);
    setParsedRows([]);
    setImportRegions(downloadRegions);
    setImportLocations(downloadLocations);
    setImportUsers(downloadUsers);
    try {
      const rows = await parseUnitStatusesExcel(file);
      if (rows.length === 0) {
        setParseError('Tidak ditemukan baris data Status Unit yang valid pada file Excel tersebut.');
      } else {
        setParsedRows(rows);
      }
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'Gagal membaca file Excel Status Unit.');
    }
  };

  const handleConfirmImport = async () => {
    if (filteredParsedRows.length === 0 || isImporting) return;
    setIsImporting(true);
    setParseError(null);
    try {
      await onImportRows(filteredParsedRows, setProgress);
      onClose();
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'Gagal import data Status Unit.');
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#162742]/60 p-0 backdrop-blur-xs sm:items-center sm:p-4">
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-[28px] border border-[#D5E2F4] bg-white p-5 shadow-2xl sm:rounded-[28px] sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-[#162742]">
                Import Database Excel Status Unit
              </h3>
              <p className="text-xs text-[#526684]">
                Pilih filter Wilayah, Lokasi, atau User sebelum download database &amp; sebelum import.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-[#EBF2FC] text-[#162742] hover:bg-[#D6E6FF]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-2.5 rounded-2xl border border-[#BFD5F8] bg-[#EEF5FF] p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-[#162742]">
              <p className="font-extrabold">1. Download Template / Database Status Unit</p>
              <p className="text-[11px] text-[#526684]">
                Kolom: No. Urut, Nomor Unit, Lokasi, Wilayah, Status, User, Keterangan.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                onDownloadDatabase(
                  downloadFilterLabel ? filteredDownloadUnits : undefined,
                  downloadFilterLabel || undefined
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1554B5] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#2573E8]"
            >
              <Download className="h-3.5 w-3.5" />
              <span>
                Download Database{' '}
                {downloadFilterLabel ? `(${filteredDownloadUnits.length} unit)` : '(Semua)'}
              </span>
            </button>
          </div>

          {(availableRegions.length > 0 ||
            availableLocations.length > 0 ||
            availableUsers.length > 0) && (
            <div className="space-y-2 rounded-xl border border-[#D5E2F4] bg-white p-2.5">
              <div className="flex items-center gap-1 text-[11px] font-extrabold text-[#162742]">
                <Filter className="h-3 w-3 text-[#1554B5]" />
                <span>Filter Download Database</span>
              </div>
              {availableRegions.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {availableRegions.map((reg) => {
                    const active = downloadRegions.some(
                      (v) => v.trim().toLowerCase() === reg.trim().toLowerCase()
                    );
                    return (
                      <button
                        key={reg}
                        type="button"
                        onClick={() =>
                          setDownloadRegions((prev) => toggleUnitFilterValue(prev, reg))
                        }
                        className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-bold ${
                          active
                            ? 'border-[#1554B5] bg-[#1554B5] text-white'
                            : 'border-slate-200 bg-slate-50 text-[#162742]'
                        }`}
                      >
                        {active ? <CheckSquare className="h-3 w-3" /> : <Square className="h-3 w-3 text-slate-400" />}
                        <span>Wilayah: {reg}</span>
                      </button>
                    );
                  })}
                </div>
              )}
              {availableLocations.length > 0 && (
                <div className="flex max-h-20 flex-wrap gap-1 overflow-y-auto">
                  {availableLocations.map((loc) => {
                    const active = downloadLocations.some(
                      (v) => v.trim().toLowerCase() === loc.trim().toLowerCase()
                    );
                    return (
                      <button
                        key={loc}
                        type="button"
                        onClick={() =>
                          setDownloadLocations((prev) => toggleUnitFilterValue(prev, loc))
                        }
                        className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-bold ${
                          active
                            ? 'border-emerald-600 bg-emerald-600 text-white'
                            : 'border-slate-200 bg-slate-50 text-[#162742]'
                        }`}
                      >
                        {active ? <CheckSquare className="h-3 w-3" /> : <Square className="h-3 w-3 text-slate-400" />}
                        <span>{loc}</span>
                      </button>
                    );
                  })}
                </div>
              )}
              {availableUsers.length > 0 && (
                <div className="flex max-h-20 flex-wrap gap-1 overflow-y-auto">
                  {availableUsers.map((usr) => {
                    const active = downloadUsers.some(
                      (v) => v.trim().toLowerCase() === usr.trim().toLowerCase()
                    );
                    return (
                      <button
                        key={usr}
                        type="button"
                        onClick={() =>
                          setDownloadUsers((prev) => toggleUnitFilterValue(prev, usr))
                        }
                        className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-bold ${
                          active
                            ? 'border-[#0E9F8B] bg-[#0E9F8B] text-white'
                            : 'border-slate-200 bg-slate-50 text-[#162742]'
                        }`}
                      >
                        {active ? <CheckSquare className="h-3 w-3" /> : <Square className="h-3 w-3 text-slate-400" />}
                        <span>User: {usr}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="mt-3">
          <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[#BFD5F8] bg-[#F8FAFD] px-4 py-6 text-center transition hover:border-[#1554B5] hover:bg-[#EEF5FF]/50">
            <Upload className="h-7 w-7 text-[#1554B5]" />
            <div>
              <p className="text-xs font-extrabold text-[#162742]">
                {fileName ? `File dipilih: ${fileName}` : '2. Pilih File Excel (.xlsx / .xls)'}
              </p>
              <p className="text-[11px] text-[#526684]">
                Data Nomor Unit yang sama akan otomatis diperbarui, unit baru ditambahkan.
              </p>
            </div>
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>
        </div>

        {parseError && (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{parseError}</span>
          </div>
        )}

        {parsedRows.length > 0 && (
          <div className="mt-4 space-y-2">
            {(uniqueParsedRegions.length > 1 ||
              uniqueParsedLocations.length > 1 ||
              uniqueParsedUsers.length > 1) && (
              <div className="space-y-1.5 rounded-xl border border-[#D5E2F4] bg-[#F8FAFD] p-2.5">
                <div className="text-[11px] font-extrabold text-[#162742]">
                  Filter Baris yang Akan Di-Import ({filteredParsedRows.length} dari {parsedRows.length})
                </div>
                {uniqueParsedRegions.length > 1 && (
                  <div className="flex flex-wrap gap-1">
                    {uniqueParsedRegions.map((reg) => {
                      const active = importRegions.some(
                        (v) => v.trim().toLowerCase() === reg.trim().toLowerCase()
                      );
                      return (
                        <button
                          key={reg}
                          type="button"
                          onClick={() =>
                            setImportRegions((prev) => toggleUnitFilterValue(prev, reg))
                          }
                          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-bold ${
                            active
                              ? 'border-[#1554B5] bg-[#1554B5] text-white'
                              : 'border-slate-200 bg-white text-[#162742]'
                          }`}
                        >
                          {active ? <CheckSquare className="h-3 w-3" /> : <Square className="h-3 w-3 text-slate-400" />}
                          <span>{reg}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
                {uniqueParsedLocations.length > 1 && (
                  <div className="flex max-h-20 flex-wrap gap-1 overflow-y-auto">
                    {uniqueParsedLocations.map((loc) => {
                      const active = importLocations.some(
                        (v) => v.trim().toLowerCase() === loc.trim().toLowerCase()
                      );
                      return (
                        <button
                          key={loc}
                          type="button"
                          onClick={() =>
                            setImportLocations((prev) => toggleUnitFilterValue(prev, loc))
                          }
                          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-bold ${
                            active
                              ? 'border-emerald-600 bg-emerald-600 text-white'
                              : 'border-slate-200 bg-white text-[#162742]'
                          }`}
                        >
                          {active ? <CheckSquare className="h-3 w-3" /> : <Square className="h-3 w-3 text-slate-400" />}
                          <span>{loc}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
                {uniqueParsedUsers.length > 1 && (
                  <div className="flex max-h-20 flex-wrap gap-1 overflow-y-auto">
                    {uniqueParsedUsers.map((usr) => {
                      const active = importUsers.some(
                        (v) => v.trim().toLowerCase() === usr.trim().toLowerCase()
                      );
                      return (
                        <button
                          key={usr}
                          type="button"
                          onClick={() =>
                            setImportUsers((prev) => toggleUnitFilterValue(prev, usr))
                          }
                          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-bold ${
                            active
                              ? 'border-[#0E9F8B] bg-[#0E9F8B] text-white'
                              : 'border-slate-200 bg-white text-[#162742]'
                          }`}
                        >
                          {active ? <CheckSquare className="h-3 w-3" /> : <Square className="h-3 w-3 text-slate-400" />}
                          <span>{usr}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            <div className="flex items-center justify-between text-xs font-bold text-[#162742]">
              <span>
                Pratinjau Data ({filteredParsedRows.length} dari {parsedRows.length} baris siap di-import)
              </span>
              {filteredParsedRows.length > 15 && (
                <span className="text-[11px] font-medium text-[#526684]">
                  Menampilkan 15 baris pertama
                </span>
              )}
            </div>
            <div className="max-h-56 overflow-auto rounded-xl border border-[#D5E2F4]">
              <table className="w-full text-left text-[11px]">
                <thead className="sticky top-0 bg-[#1554B5] text-white">
                  <tr>
                    <th className="px-2.5 py-2 font-bold">Urut</th>
                    <th className="px-2.5 py-2 font-bold">Nomor Unit</th>
                    <th className="px-2.5 py-2 font-bold">Lokasi</th>
                    <th className="px-2.5 py-2 font-bold">Wilayah</th>
                    <th className="px-2.5 py-2 font-bold">Status</th>
                    <th className="px-2.5 py-2 font-bold">User</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EBF2FC]">
                  {filteredParsedRows.slice(0, 15).map((r, i) => (
                    <tr key={`${r.unitNumber}_${i}`} className="bg-white">
                      <td className="px-2.5 py-1.5 font-mono font-bold text-[#1554B5]">{r.unitOrder}</td>
                      <td className="px-2.5 py-1.5 font-bold text-[#162742]">{r.unitNumber}</td>
                      <td className="px-2.5 py-1.5 text-[#526684]">{r.location || '-'}</td>
                      <td className="px-2.5 py-1.5 text-[#526684]">{r.region}</td>
                      <td className="px-2.5 py-1.5 font-bold text-[#162742]">{r.status}</td>
                      <td className="px-2.5 py-1.5 text-[#526684]">{r.unitUser || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {isImporting && progress && (
          <div className="mt-3 rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs">
            <div className="flex justify-between font-bold text-[#1554B5]">
              <span>Mengimpor data Status Unit ke Google Sheets...</span>
              <span>
                {progress.processed} / {progress.total}
              </span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-blue-200">
              <div
                className="h-full bg-[#1554B5] transition-all"
                style={{ width: `${Math.round((progress.processed / progress.total) * 100)}%` }}
              />
            </div>
          </div>
        )}

        <div className="mt-4 flex items-center justify-end gap-2 border-t border-[#EBF2FC] pt-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#D5E2F4] px-4 py-2.5 text-xs font-bold text-[#526684] hover:bg-[#F1F6FD]"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={filteredParsedRows.length === 0 || isImporting}
            onClick={handleConfirmImport}
            className="inline-flex items-center gap-2 rounded-xl bg-[#059669] px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
          >
            {isImporting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>Import ke Google Sheets ({filteredParsedRows.length})</span>
          </button>
        </div>
      </div>
    </div>
  );
}
