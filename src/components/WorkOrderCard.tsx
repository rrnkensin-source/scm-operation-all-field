import { Calendar, Camera, MapPin, Pencil, RefreshCw, User, Wrench } from 'lucide-react';
import {
  formatDisplayDate,
  normalizeWorkPlacement,
  parseWorkOrderCategory,
  parseWorkOrderStatus,
  resolveAfterPhotos,
  resolveBeforePhotos,
  sanitizePersonNameOnly,
  type WorkOrder,
} from '../models/eiModels';
import { CloudPhoto } from './CloudPhoto';
import { getWorkOrderCategoryStyle, getWorkOrderStatusStyle } from './StatusStyles';

interface WorkOrderCardProps {
  workOrder: WorkOrder;
  resolvedPlacement?: string;
  canEdit?: boolean;
  onCycleStatus: () => void;
  onOpenPhotoModal: () => void;
  onEdit: () => void;
  onPreviewImage: (url: string, caption: string) => void;
}

export function WorkOrderCard({
  workOrder,
  resolvedPlacement,
  canEdit = true,
  onCycleStatus,
  onOpenPhotoModal,
  onEdit,
  onPreviewImage,
}: WorkOrderCardProps) {
  const category = parseWorkOrderCategory(workOrder.category);
  const status = parseWorkOrderStatus(workOrder.status);
  const catStyle = getWorkOrderCategoryStyle(category);
  const statusStyle = getWorkOrderStatusStyle(status);

  const beforePhotos = resolveBeforePhotos(workOrder);
  const afterPhotos = resolveAfterPhotos(workOrder);
  const cleanTech = sanitizePersonNameOnly(workOrder.technician) || workOrder.technician;
  const placement = normalizeWorkPlacement(workOrder.workPlacement || resolvedPlacement);

  return (
    <div
      onClick={onOpenPhotoModal}
      className="cursor-pointer rounded-[18px] border border-[#D5E2F4] bg-white/95 p-4 shadow-xs transition hover:border-[#2573E8]/50 hover:shadow-md"
    >
      {/* Top row: Category + Edit & Status cycle */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={`inline-flex items-center rounded-lg border px-2.5 py-1 text-[11px] font-bold ${catStyle.bg} ${catStyle.text} ${catStyle.border}`}
          >
            {workOrder.category}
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
              className="inline-flex items-center gap-1 rounded-full border border-[#D6E6FF] bg-[#EAF2FF] px-2.5 py-1 text-[11px] font-bold text-[#1554B5] transition hover:bg-[#D6E6FF]"
            >
              <Pencil className="h-3 w-3" />
              Edit
            </button>
          )}
          {canEdit ? (
            <button
              type="button"
              onClick={onCycleStatus}
              title="Klik untuk ubah status pekerjaan"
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

      {/* Equipment tag + Code */}
      <div className="mt-2.5 flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#EAF2FF] text-[#1554B5]">
            <Wrench className="h-4 w-4" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-[#162742] leading-snug">
              {workOrder.equipmentTag}
            </h4>
            <p className="font-mono text-[11px] font-semibold text-[#526684]">
              {workOrder.woCode} • {workOrder.reportDate ? formatDisplayDate(workOrder.reportDate) : '-'}
            </p>
          </div>
        </div>
      </div>

      {/* Description */}
      <p className="mt-2.5 text-xs leading-relaxed text-[#526684]">{workOrder.description}</p>

      {/* Thumbnails preview if photos exist */}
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
                    key={`b_${i}`}
                    uri={uri}
                    alt="Foto Sebelum"
                    className="h-12 w-12 shrink-0 rounded-lg border border-[#D5E2F4]"
                    onClick={(url) => onPreviewImage(url, `${workOrder.woCode} - Sebelum #${i + 1}`)}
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
                    key={`a_${i}`}
                    uri={uri}
                    alt="Foto Sesudah"
                    className="h-12 w-12 shrink-0 rounded-lg border border-[#A7F3D0]"
                    onClick={(url) => onPreviewImage(url, `${workOrder.woCode} - Sesudah #${i + 1}`)}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Footer row: Technician & Photo CTA */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#EBF2FC] pt-2.5 text-[11px] text-[#526684]">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1 font-semibold text-[#162742]">
            <User className="h-3.5 w-3.5 text-[#1554B5]" />
            {cleanTech}
          </span>
          <span className="inline-flex items-center gap-1 font-mono">
            <Calendar className="h-3 w-3" />
            {workOrder.reportDate ? formatDisplayDate(workOrder.reportDate) : '-'}
          </span>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenPhotoModal();
          }}
          className="inline-flex items-center gap-1 rounded-full bg-[#EBF2FC] px-2.5 py-1 text-[11px] font-bold text-[#1554B5] hover:bg-[#D6E6FF]"
        >
          <Camera className="h-3 w-3" />
          Foto ({beforePhotos.length + afterPhotos.length})
        </button>
      </div>
    </div>
  );
}
