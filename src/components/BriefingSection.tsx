import { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Megaphone,
  Pencil,
  Plus,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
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

  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const safeIndex = displayList.length > 0 ? activeIndex % displayList.length : 0;
  const activeNotice = displayList[safeIndex];

  useEffect(() => {
    if (displayList.length <= 1 || isPaused) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % displayList.length);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [displayList.length, isPaused]);

  const handlePrev = () => {
    if (displayList.length <= 1) return;
    setActiveIndex((prev) => (prev - 1 + displayList.length) % displayList.length);
  };

  const handleNext = () => {
    if (displayList.length <= 1) return;
    setActiveIndex((prev) => (prev + 1) % displayList.length);
  };

  return (
    <section
      className="space-y-3"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <motion.div
            animate={{ rotate: [0, -8, 8, -4, 0] }}
            transition={{ duration: 2.6, repeat: Infinity, repeatDelay: 3, ease: 'easeInOut' }}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#1554B5] to-[#0E9F8B] text-white shadow-sm"
          >
            <Megaphone className="h-4 w-4" />
          </motion.div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-extrabold text-[#162742]">Info &amp; Briefing Team</h3>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#EAF2FF] px-2 py-0.5 text-[10px] font-extrabold text-[#1554B5]">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#0E9F8B] opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-[#0E9F8B]" />
                </span>
                LIVE
              </span>
            </div>
            <p className="text-[11px] text-[#526684]">
              Sorotan informasi tim otomatis • tersimpan di Aktivitas &amp; laporan
            </p>
          </div>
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

      {/* Animated Spotlight Carousel */}
      {activeNotice && (
        <div
          className={`relative overflow-hidden rounded-[22px] p-[1.5px] shadow-md transition-colors ${
            activeNotice.isSafetyAlert
              ? 'bg-gradient-to-r from-[#E11D48] via-[#FB7185] to-[#F59E0B]'
              : 'bg-gradient-to-r from-[#1554B5] via-[#2573E8] to-[#0E9F8B]'
          }`}
        >
          <div
            className={`relative overflow-hidden rounded-[20.5px] px-4 py-4 text-white sm:px-5 ${
              activeNotice.isSafetyAlert
                ? 'bg-gradient-to-br from-[#9F1239] via-[#E11D48] to-[#BE123C]'
                : 'bg-gradient-to-br from-[#103E8C] via-[#1554B5] to-[#0E9F8B]'
            }`}
          >
            {/* Subtle Animated Shimmer Sweep */}
            <div className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/15 to-transparent animate-briefing-shimmer" />

            <div className="relative z-10 flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeNotice.id || `${activeNotice.badge}_${safeIndex}`}
                    initial={{ opacity: 0, x: 18 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -18 }}
                    transition={{ duration: 0.28, ease: 'easeOut' }}
                    onClick={() => onEditBriefing(activeNotice)}
                    className="cursor-pointer"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-2.5 py-0.5 text-[10px] font-extrabold tracking-wide text-white backdrop-blur-xs">
                        {activeNotice.isSafetyAlert ? (
                          <ShieldAlert className="h-3 w-3 animate-pulse" />
                        ) : (
                          <Sparkles className="h-3 w-3" />
                        )}
                        {activeNotice.badge}
                      </span>
                      <span className="rounded-full bg-black/20 px-2.5 py-0.5 text-[10px] font-bold text-white/90">
                        {activeNotice.timeTag}
                      </span>
                      <span className="text-[10px] font-semibold text-white/75">
                        #{safeIndex + 1} dari {displayList.length} Info
                      </span>
                    </div>

                    <h4 className="mt-2.5 text-base font-extrabold leading-snug text-white sm:text-lg">
                      {activeNotice.title}
                    </h4>
                    <p className="mt-1 text-xs leading-relaxed text-white/90 sm:text-[13px]">
                      {activeNotice.summary}
                    </p>
                  </motion.div>
                </AnimatePresence>
              </div>

              {displayList.length > 1 && (
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={handlePrev}
                    aria-label="Briefing sebelumnya"
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleNext}
                    aria-label="Briefing berikutnya"
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>

            {displayList.length > 1 && (
              <div className="relative z-10 mt-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {displayList.map((item, idx) => {
                    const isCurrent = idx === safeIndex;
                    return (
                      <button
                        key={item.id || idx}
                        type="button"
                        aria-label={`Pilih briefing ${idx + 1}`}
                        onClick={() => setActiveIndex(idx)}
                        className={`h-1.5 rounded-full transition-all duration-300 ${
                          isCurrent ? 'w-7 bg-white' : 'w-2 bg-white/40 hover:bg-white/70'
                        }`}
                      />
                    );
                  })}
                </div>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => onEditBriefing(activeNotice)}
                    className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 text-[10px] font-bold text-white transition hover:bg-white/25"
                  >
                    <Pencil className="h-2.5 w-2.5" />
                    Edit Info
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Staggered Interactive Cards */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
        {displayList.map((notice, idx) => {
          const isSafety = notice.isSafetyAlert;
          const isSpotlighted = idx === safeIndex;
          return (
            <motion.button
              key={notice.id || `${notice.badge}_${notice.title}`}
              type="button"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, delay: Math.min(idx * 0.06, 0.25) }}
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.985 }}
              onClick={() => {
                setActiveIndex(idx);
                onEditBriefing(notice);
              }}
              className={`group relative flex overflow-hidden rounded-[20px] border bg-white text-left shadow-xs transition hover:shadow-md ${
                isSafety
                  ? isSpotlighted
                    ? 'border-[#E11D48] ring-2 ring-[#FECDD3]'
                    : 'border-[#FECDD3]'
                  : isSpotlighted
                  ? 'border-[#2573E8] ring-2 ring-[#D6E6FF]'
                  : 'border-[#D6E6FF]'
              }`}
            >
              <div
                className={`w-1.5 shrink-0 ${
                  isSafety
                    ? 'bg-gradient-to-b from-[#E11D48] to-[#FB7185]'
                    : 'bg-gradient-to-b from-[#1554B5] to-[#0E9F8B]'
                }`}
              />
              <div className="flex-1 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold ${
                      isSafety
                        ? 'bg-[#FFF1F2] text-[#E11D48]'
                        : 'bg-[#EAF2FF] text-[#1554B5]'
                    }`}
                  >
                    {isSafety && (
                      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#E11D48]" />
                    )}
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
            </motion.button>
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
