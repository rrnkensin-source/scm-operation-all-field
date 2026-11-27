import { useState } from 'react';
import { ChevronDown, ChevronUp, Megaphone, Pencil, Plus } from 'lucide-react';
import { EiSeedDefaults, type BriefingNotice } from '../models/eiModels';

interface BriefingSliderSectionProps {
  briefings: BriefingNotice[];
  canEdit?: boolean;
  onEditBriefing: (notice: BriefingNotice) => void;
  onAddBriefing: () => void;
  onViewAllClick: () => void;
}

export function BriefingSliderSection({
  briefings,
  canEdit = true,
  onEditBriefing,
  onAddBriefing,
  onViewAllClick,
}: BriefingSliderSectionProps) {
  const displayList =
    briefings.length > 0
      ? [...briefings].sort((a, b) => a.sortOrder - b.sortOrder)
      : EiSeedDefaults.briefings;

  return (
    <section>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-extrabold text-[#162742]">Info & Briefing Team</h3>
          <p className="text-[11px] text-[#526684]">
            Tersimpan di Aktivitas & ikut ter-export laporan
          </p>
        </div>
        <div className="flex items-center gap-2">
          {canEdit && (
            <button
              type="button"
              onClick={onAddBriefing}
              className="inline-flex items-center gap-1 rounded-full border border-[#D6E6FF] bg-[#EAF2FF] px-3 py-1.5 text-xs font-bold text-[#1554B5] transition hover:bg-[#D6E6FF]"
            >
              <Plus className="h-3.5 w-3.5" />
              Briefing
            </button>
          )}
          <button
            type="button"
            onClick={onViewAllClick}
            className="text-xs font-bold text-[#1554B5] hover:underline"
          >
            Lihat Semua
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
        {displayList.map((notice) => {
          const isSafety = notice.isSafetyAlert;
          return (
            <button
              key={notice.id || `${notice.badge}_${notice.title}`}
              type="button"
              onClick={() => onEditBriefing(notice)}
              className={`group flex overflow-hidden rounded-[20px] border bg-white text-left shadow-xs transition hover:shadow-md ${
                isSafety ? 'border-[#FECDD3]' : 'border-[#D6E6FF]'
              }`}
            >
              <div
                className={`w-1.5 shrink-0 ${isSafety ? 'bg-[#E11D48]' : 'bg-[#1554B5]'}`}
              />
              <div className="flex-1 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                      isSafety
                        ? 'bg-[#FFF1F2] text-[#E11D48]'
                        : 'bg-[#EAF2FF] text-[#1554B5]'
                    }`}
                  >
                    {notice.badge}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-medium text-[#526684]">
                      {notice.timeTag}
                    </span>
                    {canEdit && (
                      <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#EBF2FC] text-[#526684] group-hover:bg-[#EAF2FF] group-hover:text-[#1554B5]">
                        <Pencil className="h-3 w-3" />
                      </span>
                    )}
                  </div>
                </div>
                <h4 className="mt-2 text-sm font-bold text-[#162742] line-clamp-1">
                  {notice.title}
                </h4>
                <p className="mt-1 text-xs leading-relaxed text-[#526684] line-clamp-2">
                  {notice.summary}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}

interface ActivityBriefingExpandableCardProps {
  briefings: BriefingNotice[];
  canEdit?: boolean;
  onEditBriefing: (notice: BriefingNotice) => void;
  onAddBriefing: () => void;
}

export function ActivityBriefingExpandableCard({
  briefings,
  canEdit = true,
  onEditBriefing,
  onAddBriefing,
}: ActivityBriefingExpandableCardProps) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="rounded-2xl border border-[#D5E2F4] bg-white/95 p-3.5 shadow-xs">
      <div
        onClick={() => setExpanded((prev) => !prev)}
        className="flex cursor-pointer items-center justify-between gap-3"
      >
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EAF2FF] text-[#1554B5]">
            <Megaphone className="h-4 w-4" />
          </div>
          <div>
            <p className="text-xs font-extrabold text-[#162742]">
              Info & Briefing Team ({briefings.length})
            </p>
            <p className="text-[11px] text-[#526684]">
              Shift Briefing, Safety Reminder, Preventive Schedule
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
          {canEdit && (
            <button
              type="button"
              onClick={onAddBriefing}
              className="inline-flex items-center gap-1 rounded-full bg-[#1554B5] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#2573E8]"
            >
              <Plus className="h-3 w-3" />
              Info
            </button>
          )}
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[#EBF2FC] text-[#1554B5]"
          >
            {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="mt-3 space-y-2 border-t border-[#EBF2FC] pt-3">
          {briefings.length === 0 ? (
            <p className="text-xs text-[#526684]">
              Belum ada info & briefing tersimpan. Ketuk + Info untuk menambahkan.
            </p>
          ) : (
            [...briefings]
              .sort((a, b) => a.sortOrder - b.sortOrder)
              .map((notice) => (
                <button
                  key={notice.id || notice.title}
                  type="button"
                  onClick={() => onEditBriefing(notice)}
                  className="w-full rounded-xl border border-[#D5E2F4] bg-[#F1F6FD]/60 p-3 text-left transition hover:bg-[#EAF2FF]/60"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                        notice.isSafetyAlert
                          ? 'bg-[#FFF1F2] text-[#E11D48]'
                          : 'bg-[#EAF2FF] text-[#1554B5]'
                      }`}
                    >
                      {notice.badge}
                    </span>
                    <span className="text-[11px] text-[#526684]">{notice.timeTag}</span>
                  </div>
                  <p className="mt-1.5 text-xs font-bold text-[#162742]">{notice.title}</p>
                  <p className="mt-0.5 text-xs text-[#526684]">{notice.summary}</p>
                </button>
              ))
          )}
        </div>
      )}
    </div>
  );
}
