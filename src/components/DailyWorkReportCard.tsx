import { useState } from 'react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  User,
  Wrench,
} from 'lucide-react';
import {
  EiSortHelpers,
  formatDailyTimeRange,
  formatDisplayDate,
  normalizeWorkPlacement,
  parseDailyReportCategory,
  parseDailyReportStatus,
  resolveDailyReportPhotos,
  sanitizePersonNameOnly,
  type DailyWorkReport,
} from '../models/eiModels';
import { CloudPhoto } from './CloudPhoto';
import { getDailyCategoryStyle, getDailyStatusStyle } from './StatusStyles';

interface DailyWorkReportCardProps {
  report: DailyWorkReport;
  resolvedPlacement?: string;
  canEdit?: boolean;
  onCycleStatus: () => void;
  onOpenPhotoModal: () => void;
  onEdit: () => void;
  onPreviewImage: (url: string, caption: string) => void;
}

export function DailyWorkReportCard({
  report,
  resolvedPlacement,
  canEdit = true,
  onCycleStatus,
  onOpenPhotoModal,
  onEdit,
  onPreviewImage,
}: DailyWorkReportCardProps) {
  const category = parseDailyReportCategory(report.category);
  const status = parseDailyReportStatus(report.status);
  const catStyle = getDailyCategoryStyle(category);
  const statusStyle = getDailyStatusStyle(status);

  const photos = resolveDailyReportPhotos(report);
  const cleanTech = sanitizePersonNameOnly(report.technicianName) || report.technicianName;
  const placement = normalizeWorkPlacement(report.workPlacement || resolvedPlacement);

  return (
    <div
      onClick={onOpenPhotoModal}
      className="cursor-pointer rounded-[18px] border border-[#D5E2F4] bg-white/95 p-4 shadow-xs transition hover:border-[#0E9F8B]/50 hover:shadow-md"
    >
      {/* Header pills */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={`inline-flex items-center rounded-lg border px-2.5 py-1 text-[11px] font-bold ${catStyle.bg} ${catStyle.text} ${catStyle.border}`}
          >
            {report.category}
          </span>
          {placement && (
            <span className="inline-flex items-center gap-1 rounded-lg border border-[#BFD5F8] bg-[#EEF5FF] px-2 py-0.5 text-left text-[10px] font-bold text-[#1554B5] break-words">
              <MapPin className="h-3 w-3 shrink-0" />
              <span>{placement}</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
          {canEdit && (
            <button
              type="button"
              onClick={onEdit}
              className="inline-flex items-center gap-1 rounded-full border border-[#D6E6FF] bg-[#EAF2FF] px-2.5 py-1 text-[11px] font-bold text-[#1554B5] hover:bg-[#D6E6FF]"
            >
              <Pencil className="h-3 w-3" />
              Edit
            </button>
          )}
          {canEdit ? (
            <button
              type="button"
              onClick={onCycleStatus}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold transition hover:opacity-85 ${statusStyle.bg} ${statusStyle.text}`}
            >
              {status}
              <RefreshCw className="h-3 w-3" />
            </button>
          ) : (
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-bold ${statusStyle.bg} ${statusStyle.text}`}
            >
              {status}
            </span>
          )}
        </div>
      </div>

      {/* Time + Code */}
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1 rounded-md bg-[#EAF2FF] px-2 py-0.5 font-mono text-[11px] font-bold text-[#1554B5]">
          <Clock className="h-3 w-3" />
          {formatDailyTimeRange(report)} WIB
        </span>
        <span className="font-mono text-[11px] text-[#526684]">
          {report.reportCode} • {report.workDate ? formatDisplayDate(report.workDate) : '-'}
        </span>
      </div>

      {/* Activity */}
      <h4 className="mt-2 text-sm font-bold text-[#162742] leading-snug">
        {report.activityDescription}
      </h4>

      {/* Equipment & Location */}
      <div className="mt-2 flex flex-wrap gap-2">
        <span className="inline-flex items-center gap-1 rounded-md bg-[#EBF2FC] px-2 py-1 text-[11px] font-medium text-[#162742]">
          <Wrench className="h-3 w-3 text-[#1554B5]" />
          {report.equipmentName}
        </span>
        <span className="inline-flex items-center gap-1 rounded-md bg-[#EBF2FC] px-2 py-1 text-[11px] text-[#526684]">
          <MapPin className="h-3 w-3 text-[#059669]" />
          {report.workLocation}
        </span>
      </div>

      {/* Result & Issues */}
      <div className="mt-2.5 space-y-1.5 rounded-xl bg-[#F1F6FD] p-2.5 text-xs">
        <div className="flex items-start gap-1.5 text-[#162742]">
          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#059669]" />
          <div>
            <span className="font-bold">Hasil: </span>
            <span className="text-[#526684]">{report.workResult || '-'}</span>
          </div>
        </div>
        {report.issuesFound && report.issuesFound !== '-' && (
          <div className="flex items-start gap-1.5 text-[#E11D48]">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <div>
              <span className="font-bold">Kendala: </span>
              <span>{report.issuesFound}</span>
            </div>
          </div>
        )}
      </div>

      {/* Photos */}
      {photos.length > 0 && (
        <div className="mt-2.5 flex gap-1.5 overflow-x-auto no-scrollbar" onClick={(e) => e.stopPropagation()}>
          {photos.map((uri, i) => (
            <CloudPhoto
              key={`dwr_p_${i}`}
              uri={uri}
              alt={`Foto DWR ${i + 1}`}
              className="h-14 w-14 shrink-0 rounded-lg border border-[#D5E2F4]"
              onClick={(url) => onPreviewImage(url, `${report.reportCode} - Foto #${i + 1}`)}
            />
          ))}
        </div>
      )}

      {/* Footer */}
      <div className="mt-3 flex items-center justify-between border-t border-[#EBF2FC] pt-2.5 text-[11px]">
        <span className="inline-flex items-center gap-1 font-semibold text-[#162742]">
          <User className="h-3.5 w-3.5 text-[#1554B5]" />
          {cleanTech}
        </span>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenPhotoModal();
          }}
          className="inline-flex items-center gap-1 rounded-full bg-[#EBF2FC] px-2.5 py-1 font-bold text-[#1554B5] hover:bg-[#D6E6FF]"
        >
          <Camera className="h-3 w-3" />
          Foto ({photos.length}/4)
        </button>
      </div>
    </div>
  );
}

interface DailyWorkReportTimelineTableProps {
  reports: DailyWorkReport[];
  canEdit?: boolean;
  onRowClick: (report: DailyWorkReport) => void;
  onAddClick: () => void;
}

const DAILY_PAGE_SIZE_OPTIONS = [5, 10, 15, 25, 50, 100];

export function DailyWorkReportTimelineTable({
  reports,
  canEdit = true,
  onRowClick,
  onAddClick,
}: DailyWorkReportTimelineTableProps) {
  const [pageSize, setPageSize] = useState(5);
  const [currentPage, setCurrentPage] = useState(1);

  const sortedReports = EiSortHelpers.sortDailyWorkReports(reports);
  const totalPages = Math.max(1, Math.ceil(sortedReports.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const pagedReports = sortedReports.slice(startIdx, startIdx + pageSize);

  return (
    <div className="rounded-[18px] border border-[#D5E2F4] bg-white/95 p-4 shadow-xs">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-sm font-bold text-[#162742]">Tabel Daily Work Report</h4>
          <p className="text-[11px] text-[#526684]">
            Ringkasan kronologis Waktu • Aktivitas • Status
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={onAddClick}
            className="inline-flex items-center gap-1 rounded-full border border-[#D6E6FF] bg-[#EAF2FF] px-3 py-1.5 text-xs font-bold text-[#1554B5] hover:bg-[#D6E6FF]"
          >
            <Plus className="h-3.5 w-3.5" />
            Isi
          </button>
        )}
      </div>

      <div className="overflow-x-auto rounded-xl border border-[#D5E2F4]">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#1554B5] text-white">
            <tr>
              <th className="px-3 py-2.5 font-bold">Waktu &amp; Tgl</th>
              <th className="px-3 py-2.5 font-bold">Teknisi</th>
              <th className="px-3 py-2.5 font-bold">Aktivitas &amp; Equipment</th>
              <th className="px-3 py-2.5 font-bold">Hasil</th>
              <th className="px-3 py-2.5 font-bold text-right">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EBF2FC]">
            {pagedReports.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-3 py-6 text-center text-[#7D90AC]">
                  Belum ada aktivitas harian tercatat.
                </td>
              </tr>
            ) : (
              pagedReports.map((item, idx) => {
                const st = parseDailyReportStatus(item.status);
                const stStyle = getDailyStatusStyle(st);
                return (
                  <tr
                    key={item.id || item.reportCode}
                    onClick={() => onRowClick(item)}
                    className={`cursor-pointer transition hover:bg-[#EAF2FF]/60 ${
                      idx % 2 === 1 ? 'bg-[#F1F6FD]/60' : 'bg-white'
                    }`}
                  >
                    <td className="whitespace-nowrap px-3 py-2.5 font-mono text-[11px] text-[#1554B5]">
                      <div className="font-bold">{formatDailyTimeRange(item)}</div>
                      <div className="text-[10px] text-[#526684]">{item.workDate ? formatDisplayDate(item.workDate) : '-'}</div>
                    </td>
                    <td className="px-3 py-2.5 font-semibold text-[#162742]">
                      {sanitizePersonNameOnly(item.technicianName)}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-[#162742] line-clamp-1">
                        {item.activityDescription}
                      </div>
                      <div className="text-[11px] text-[#526684]">
                        {item.equipmentName} • {item.workLocation}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-[#526684] line-clamp-2 max-w-[200px]">
                      {item.workResult || '-'}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold ${stStyle.bg} ${stStyle.text}`}
                      >
                        {st}
                      </span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Bar */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#526684]">
        <span>
          Menampilkan{' '}
          <strong className="text-[#162742]">
            {sortedReports.length === 0 ? 0 : startIdx + 1}–
            {Math.min(startIdx + pageSize, sortedReports.length)}
          </strong>{' '}
          dari <strong className="text-[#162742]">{sortedReports.length}</strong> aktivitas
        </span>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5">
            <span>Tampilkan:</span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setCurrentPage(1);
              }}
              className="rounded-lg border border-[#D5E2F4] bg-[#F8FAFD] px-2 py-1 font-bold text-[#162742] focus:border-[#1554B5] focus:outline-none"
            >
              {DAILY_PAGE_SIZE_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#D5E2F4] bg-white text-[#162742] hover:bg-[#EAF2FF] disabled:opacity-40"
              aria-label="Halaman sebelumnya"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <span className="px-1.5 font-bold text-[#162742]">
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#D5E2F4] bg-white text-[#162742] hover:bg-[#EAF2FF] disabled:opacity-40"
              aria-label="Halaman berikutnya"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
