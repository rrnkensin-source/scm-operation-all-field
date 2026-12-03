import { useMemo, useState } from 'react';
import {
  Activity,
  ChevronLeft,
  ChevronRight,
  Download,
  Edit3,
  FileSpreadsheet,
  FileText,
  Lock,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  REGION_OPTIONS,
  sortUnitStatuses,
  UnitStatusState,
  type UnitStatusRecord,
} from '../models/eiModels';
import { getUnitStatusStyle } from '../components/StatusStyles';

const UNIT_PAGE_SIZE_OPTIONS = [5, 10, 15, 25, 50, 100];

interface UnitStatusPageProps {
  unitStatuses: UnitStatusRecord[];
  canManage: boolean;
  canAdd?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
  canExport?: boolean;
  canDownloadDb?: boolean;
  onAddUnit: () => void;
  onEditUnit: (unit: UnitStatusRecord) => void;
  onDeleteUnit: (unitId: string) => Promise<void>;
  onExportExcel: (filteredUnits: UnitStatusRecord[], filterLabel?: string) => void;
  onExportPdf: (filteredUnits: UnitStatusRecord[], filterLabel?: string) => void;
  onDownloadDatabase: (filteredUnits?: UnitStatusRecord[], filterLabel?: string) => void;
  onOpenImportModal: () => void;
}

export function UnitStatusPage({
  unitStatuses,
  canManage,
  canAdd,
  canEdit,
  canDelete,
  canExport,
  canDownloadDb,
  onAddUnit,
  onEditUnit,
  onDeleteUnit,
  onExportExcel,
  onExportPdf,
  onDownloadDatabase,
  onOpenImportModal,
}: UnitStatusPageProps) {
  const allowAdd = canAdd ?? canManage;
  const allowEdit = canEdit ?? canManage;
  const allowDelete = canDelete ?? canManage;
  const allowExport = canExport ?? canManage;
  const allowDownloadDb = canDownloadDb ?? canManage;
  const hasAnyTopAction = allowAdd || allowExport || allowDownloadDb;
  const [searchQuery, setSearchQuery] = useState('');
  const [regionFilter, setRegionFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | UnitStatusState>('ALL');
  const [pageSize, setPageSize] = useState<number>(50);
  const [page, setPage] = useState<number>(1);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const sortedUnits = useMemo(() => sortUnitStatuses(unitStatuses), [unitStatuses]);

  const regionOptions = useMemo(() => {
    const set = new Set<string>(REGION_OPTIONS);
    sortedUnits.forEach((u) => {
      if (u.region?.trim()) set.add(u.region.trim());
    });
    return Array.from(set);
  }, [sortedUnits]);

  const filteredUnits = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sortedUnits.filter((u) => {
      if (regionFilter !== 'ALL' && u.region.trim().toLowerCase() !== regionFilter.toLowerCase()) {
        return false;
      }
      if (statusFilter !== 'ALL' && u.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        u.unitNumber.toLowerCase().includes(q) ||
        u.location.toLowerCase().includes(q) ||
        u.region.toLowerCase().includes(q) ||
        u.unitUser.toLowerCase().includes(q) ||
        u.notes.toLowerCase().includes(q) ||
        String(u.unitOrder).includes(q)
      );
    });
  }, [sortedUnits, searchQuery, regionFilter, statusFilter]);

  const activeFilterLabel = useMemo(() => {
    const parts: string[] = [];
    if (regionFilter !== 'ALL') parts.push(`Wilayah: ${regionFilter}`);
    if (statusFilter !== 'ALL') parts.push(`Status: ${statusFilter}`);
    if (searchQuery.trim()) parts.push(`Cari: ${searchQuery.trim()}`);
    return parts.join(' | ');
  }, [regionFilter, statusFilter, searchQuery]);

  const summary = useMemo(() => {
    const running = filteredUnits.filter((u) => u.status === UnitStatusState.RUNNING).length;
    const shutdown = filteredUnits.filter((u) => u.status === UnitStatusState.SHUTDOWN).length;
    const standby = filteredUnits.filter((u) => u.status === UnitStatusState.STANDBY).length;
    return {
      total: filteredUnits.length,
      running,
      shutdown,
      standby,
    };
  }, [filteredUnits]);

  const totalPages = Math.max(1, Math.ceil(filteredUnits.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const pagedUnits = filteredUnits.slice(startIndex, startIndex + pageSize);

  return (
    <div className="space-y-4 pb-8">
      {/* Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-b-[24px] bg-gradient-to-r from-[#1554B5] via-[#2573E8] to-[#0E9F8B] px-5 py-5 text-white shadow-md sm:rounded-[24px]">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/15">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-xl font-extrabold">Status Unit Operasional</h2>
            <p className="text-xs text-[#DBEAFE]">
              Monitoring unit lapangan (Running / Shutdown / Standby) tersinkron ke Google Sheets.
            </p>
          </div>
        </div>

        {hasAnyTopAction ? (
          <div className="flex flex-wrap items-center gap-2">
            {allowExport && (
              <>
                <button
                  type="button"
                  onClick={() => onExportExcel(filteredUnits, activeFilterLabel || undefined)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-white/25"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  Export Excel
                </button>
                <button
                  type="button"
                  onClick={() => onExportPdf(filteredUnits, activeFilterLabel || undefined)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-white/25"
                >
                  <FileText className="h-3.5 w-3.5" />
                  Export PDF
                </button>
              </>
            )}
            {allowDownloadDb && (
              <button
                type="button"
                onClick={() =>
                  onDownloadDatabase(
                    activeFilterLabel ? filteredUnits : undefined,
                    activeFilterLabel || undefined
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-white/25"
              >
                <Download className="h-3.5 w-3.5" />
                Download DB
              </button>
            )}
            {allowAdd && (
              <>
                <button
                  type="button"
                  onClick={onOpenImportModal}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-white/25"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Import Excel
                </button>
                <button
                  type="button"
                  onClick={onAddUnit}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-1.5 text-xs font-extrabold text-[#1554B5] shadow-xs transition hover:bg-[#EAF2FF]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Tambah Unit
                </button>
              </>
            )}
          </div>
        ) : (
          <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-[11px] font-bold text-white">
            <Lock className="h-3.5 w-3.5" />
            <span>Mode Lihat • Otorisasi Kelola diatur di sheet team_members</span>
          </div>
        )}
      </div>

      {/* Filters & Search */}
      <div className="rounded-2xl border border-[#D5E2F4] bg-white/95 p-3.5 shadow-xs space-y-3">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#7D90AC]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Cari Nomor Unit (MP 7111), Lokasi (Karangan), User (Zona4), Keterangan..."
              className="w-full rounded-xl border border-[#D5E2F4] bg-[#F8FAFD] py-2 pr-3 pl-9 text-xs font-medium text-[#162742] focus:border-[#2573E8] focus:bg-white focus:outline-none"
            />
          </div>
          <select
            value={regionFilter}
            onChange={(e) => {
              setRegionFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-[#D5E2F4] bg-[#F8FAFD] px-3 py-2 text-xs font-bold text-[#162742] focus:border-[#2573E8] focus:outline-none"
          >
            <option value="ALL">Semua Wilayah</option>
            {regionOptions.map((reg) => (
              <option key={reg} value={reg}>
                {reg}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(['ALL', UnitStatusState.RUNNING, UnitStatusState.SHUTDOWN, UnitStatusState.STANDBY] as const).map(
            (st) => {
              const active = statusFilter === st;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => {
                    setStatusFilter(st);
                    setPage(1);
                  }}
                  className={`rounded-full border px-3 py-1 text-[11px] font-bold transition ${
                    active
                      ? 'border-[#1554B5] bg-[#1554B5] text-white'
                      : 'border-[#D5E2F4] bg-[#F8FAFD] text-[#526684] hover:bg-[#EAF2FF]'
                  }`}
                >
                  {st === 'ALL' ? 'Semua Status' : st}
                </button>
              );
            }
          )}
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-[#D5E2F4] bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead className="bg-[#1554B5] text-[11px] font-extrabold tracking-wide text-white uppercase">
              <tr>
                <th className="px-3.5 py-3 text-center">No. Urut</th>
                <th className="px-3.5 py-3">Nomor Unit</th>
                <th className="px-3.5 py-3">Lokasi</th>
                <th className="px-3.5 py-3">Wilayah</th>
                <th className="px-3.5 py-3">Status</th>
                <th className="px-3.5 py-3">User</th>
                <th className="px-3.5 py-3">Keterangan</th>
                {(allowEdit || allowDelete) && <th className="px-3.5 py-3 text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBF2FC]">
              {pagedUnits.length === 0 ? (
                <tr>
                  <td
                    colSpan={allowEdit || allowDelete ? 8 : 7}
                    className="px-4 py-10 text-center text-xs text-[#526684]"
                  >
                    {unitStatuses.length === 0
                      ? 'Belum ada data Status Unit tercatat.'
                      : 'Tidak ada data Status Unit yang cocok dengan filter.'}
                  </td>
                </tr>
              ) : (
                pagedUnits.map((unit, idx) => {
                  const style = getUnitStatusStyle(unit.status);
                  const isDeleting = deletingId === unit.id;
                  return (
                    <tr
                      key={unit.id || `${unit.unitNumber}_${idx}`}
                      className="transition hover:bg-[#F8FAFD]"
                    >
                      <td className="px-3.5 py-2.5 text-center font-mono font-extrabold text-[#1554B5]">
                        {unit.unitOrder}
                      </td>
                      <td className="px-3.5 py-2.5 font-extrabold text-[#162742]">
                        {unit.unitNumber}
                      </td>
                      <td className="px-3.5 py-2.5 font-medium text-[#162742]">
                        {unit.location || '-'}
                      </td>
                      <td className="px-3.5 py-2.5 text-[#526684]">{unit.region || '-'}</td>
                      <td className="px-3.5 py-2.5">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${style.bg} ${style.text} ${style.border}`}
                        >
                          {unit.status}
                        </span>
                      </td>
                      <td className="px-3.5 py-2.5 font-semibold text-[#1554B5]">
                        {unit.unitUser || '-'}
                      </td>
                      <td className="max-w-xs px-3.5 py-2.5 text-[#526684]">
                        <span className="line-clamp-2">{unit.notes || '-'}</span>
                      </td>
                      {(allowEdit || allowDelete) && (
                        <td className="px-3.5 py-2.5 text-right">
                          {allowDelete && confirmDeleteId === unit.id ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={isDeleting}
                                onClick={async () => {
                                  setDeletingId(unit.id);
                                  try {
                                    await onDeleteUnit(unit.id);
                                    setConfirmDeleteId(null);
                                  } finally {
                                    setDeletingId(null);
                                  }
                                }}
                                className="rounded-lg bg-[#E11D48] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-rose-700 disabled:opacity-50"
                              >
                                {isDeleting ? '...' : 'Hapus?'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-bold text-slate-600"
                              >
                                Batal
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1.5">
                              {allowEdit && (
                                <button
                                  type="button"
                                  onClick={() => onEditUnit(unit)}
                                  title={`Edit ${unit.unitNumber}`}
                                  className="inline-flex items-center gap-1 rounded-lg border border-[#D6E6FF] bg-[#EAF2FF] px-2.5 py-1 text-[11px] font-bold text-[#1554B5] hover:bg-[#D6E6FF]"
                                >
                                  <Edit3 className="h-3 w-3" />
                                  Edit
                                </button>
                              )}
                              {allowDelete && (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(unit.id)}
                                  title={`Hapus ${unit.unitNumber}`}
                                  className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-100"
                                >
                                  <Trash2 className="h-3 w-3" />
                                  Hapus
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        {filteredUnits.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EBF2FC] bg-[#F8FAFD] px-4 py-2.5 text-[11px] text-[#526684]">
            <span>
              Menampilkan{' '}
              <strong className="text-[#162742]">
                {startIndex + 1}–{Math.min(startIndex + pageSize, filteredUnits.length)}
              </strong>{' '}
              dari <strong className="text-[#162742]">{filteredUnits.length}</strong> unit
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-1.5">
                <span>Tampilkan:</span>
                <select
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value) || 50);
                    setPage(1);
                  }}
                  className="rounded-lg border border-[#D5E2F4] bg-white px-2 py-1 font-bold text-[#162742] focus:border-[#1554B5] focus:outline-none"
                >
                  {UNIT_PAGE_SIZE_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </label>
              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#D5E2F4] bg-white text-[#162742] hover:bg-[#EAF2FF] disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <span className="px-1.5 font-bold text-[#1554B5]">
                  {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#D5E2F4] bg-white text-[#162742] hover:bg-[#EAF2FF] disabled:opacity-40"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Ringkasan 4 KPI Tiles — Paling Bawah */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-[#D5E2F4] bg-white p-3.5 shadow-2xs">
          <p className="text-[11px] font-bold text-[#526684]">Total Unit</p>
          <p className="mt-1 text-2xl font-extrabold text-[#162742] tabular-nums">{summary.total}</p>
        </div>
        <div className="rounded-2xl border border-[#A7F3D0] bg-[#ECFDF5]/80 p-3.5 shadow-2xs">
          <p className="text-[11px] font-bold text-[#059669]">Running</p>
          <p className="mt-1 text-2xl font-extrabold text-[#059669] tabular-nums">{summary.running}</p>
        </div>
        <div className="rounded-2xl border border-[#FECDD3] bg-[#FFF1F2]/80 p-3.5 shadow-2xs">
          <p className="text-[11px] font-bold text-[#E11D48]">Shutdown</p>
          <p className="mt-1 text-2xl font-extrabold text-[#E11D48] tabular-nums">{summary.shutdown}</p>
        </div>
        <div className="rounded-2xl border border-[#FDE68A] bg-[#FFFBEB]/80 p-3.5 shadow-2xs">
          <p className="text-[11px] font-bold text-[#D97706]">Standby</p>
          <p className="mt-1 text-2xl font-extrabold text-[#D97706] tabular-nums">{summary.standby}</p>
        </div>
      </div>
    </div>
  );
}
