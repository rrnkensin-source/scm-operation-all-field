import { Building2, Camera, MapPin, Pencil, Receipt, RefreshCw, User } from 'lucide-react';
import {
  formatDisplayDate,
  normalizeWorkPlacement,
  parseScmJobCategory,
  parseScmJobStatus,
  resolveAfterPhotos,
  resolveBeforePhotos,
  sanitizePersonNameOnly,
  type ScmJob,
} from '../models/eiModels';
import { CloudPhoto } from './CloudPhoto';
import { getScmCategoryStyle, getScmStatusStyle } from './StatusStyles';

interface ScmJobCardProps {
  scmJob: ScmJob;
  resolvedPlacement?: string;
  canEdit?: boolean;
  onCycleStatus: () => void;
  onOpenPhotoModal: () => void;
  onEdit: () => void;
  onPreviewImage: (url: string, caption: string) => void;
}

export function ScmJobCard({
  scmJob,
  resolvedPlacement,
  canEdit = true,
  onCycleStatus,
  onOpenPhotoModal,
  onEdit,
  onPreviewImage,
}: ScmJobCardProps) {
  const category = parseScmJobCategory(scmJob.category);
  const status = parseScmJobStatus(scmJob.status);
  const catStyle = getScmCategoryStyle(category);
  const statusStyle = getScmStatusStyle(status);

  const beforePhotos = resolveBeforePhotos(scmJob);
  const afterPhotos = resolveAfterPhotos(scmJob);
  const cleanPic = sanitizePersonNameOnly(scmJob.picName) || scmJob.picName;
  const placement = normalizeWorkPlacement(scmJob.workPlacement || resolvedPlacement);

  return (
    <div
      onClick={onOpenPhotoModal}
      className="cursor-pointer rounded-[18px] border border-[#D5E2F4] bg-white/95 p-4 shadow-xs transition hover:border-[#0E9F8B]/50 hover:shadow-md"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={`inline-flex items-center rounded-lg border px-2.5 py-1 text-[11px] font-bold ${catStyle.bg} ${catStyle.text} ${catStyle.border}`}
          >
            {scmJob.category}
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

      <h4 className="mt-2.5 text-sm font-bold text-[#162742] leading-snug">{scmJob.title}</h4>

      {(scmJob.referenceNumber || scmJob.destinationOrVendor) && (
        <div className="mt-2 flex flex-wrap gap-2">
          {scmJob.referenceNumber && (
            <span className="inline-flex items-center gap-1 rounded-md bg-[#EBF2FC] px-2 py-1 font-mono text-[11px] font-medium text-[#162742]">
              <Receipt className="h-3 w-3 text-[#1554B5]" />
              Ref: {scmJob.referenceNumber}
            </span>
          )}
          {scmJob.destinationOrVendor && (
            <span className="inline-flex items-center gap-1 rounded-md bg-[#EBF2FC] px-2 py-1 text-[11px] text-[#526684]">
              <Building2 className="h-3 w-3 text-[#0E9F8B]" />
              {scmJob.destinationOrVendor}
            </span>
          )}
        </div>
      )}

      <p className="mt-2.5 text-xs leading-relaxed text-[#526684]">{scmJob.description}</p>

      {(beforePhotos.length > 0 || afterPhotos.length > 0) && (
        <div
          className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-[#F1F6FD] p-2"
          onClick={(e) => e.stopPropagation()}
        >
          {beforePhotos.length > 0 && (
            <div>
              <p className="mb-1 text-[10px] font-bold text-[#526684]">
                Sebelum ({beforePhotos.length}/4)
              </p>
              <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
                {beforePhotos.map((uri, i) => (
                  <CloudPhoto
                    key={`sb_${i}`}
                    uri={uri}
                    alt="SCM Sebelum"
                    className="h-12 w-12 shrink-0 rounded-lg border border-[#D5E2F4]"
                    onClick={(url) => onPreviewImage(url, `${scmJob.jobCode} - Sebelum #${i + 1}`)}
                  />
                ))}
              </div>
            </div>
          )}
          {afterPhotos.length > 0 && (
            <div>
              <p className="mb-1 text-[10px] font-bold text-[#059669]">
                Sesudah ({afterPhotos.length}/4)
              </p>
              <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
                {afterPhotos.map((uri, i) => (
                  <CloudPhoto
                    key={`sa_${i}`}
                    uri={uri}
                    alt="SCM Sesudah"
                    className="h-12 w-12 shrink-0 rounded-lg border border-[#A7F3D0]"
                    onClick={(url) => onPreviewImage(url, `${scmJob.jobCode} - Sesudah #${i + 1}`)}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#EBF2FC] pt-2.5 text-[11px] text-[#526684]">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1 font-semibold text-[#162742]">
            <User className="h-3.5 w-3.5 text-[#1554B5]" />
            {cleanPic}
          </span>
          <span className="font-mono">
            {scmJob.jobCode} • {scmJob.jobDate ? formatDisplayDate(scmJob.jobDate) : '-'}
          </span>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenPhotoModal();
          }}
          className="inline-flex items-center gap-1 rounded-full bg-[#EBF2FC] px-2.5 py-1 font-bold text-[#1554B5] hover:bg-[#D6E6FF]"
        >
          <Camera className="h-3 w-3" />
          Foto ({beforePhotos.length + afterPhotos.length})
        </button>
      </div>
    </div>
  );
}
