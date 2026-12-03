import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Lock, MapPin, Plus, Search, X } from 'lucide-react';
import {
  DAILY_REPORT_CATEGORY_SHORT,
  DailyReportCategory,
  DailyReportStatus,
  EiSortHelpers,
  formatDisplayDate,
  isAllPlacementValue,
  normalizeWorkPlacement,
  parseWorkPlacementList,
  placementsIntersect,
  sanitizePersonNameOnly,
  SCM_JOB_CATEGORY_SHORT,
  ScmJobCategory,
  ScmJobStatus,
  WORK_ORDER_CATEGORY_SHORT,
  WorkOrderCategory,
  WorkOrderStatus,
  type BriefingNotice,
  type DailyWorkReport,
  type ScmJob,
  type TeamMember,
  type WorkOrder,
} from '../models/eiModels';
import { ActivityBriefingExpandableCard } from '../components/BriefingSection';
import { DailyWorkReportCard, DailyWorkReportTimelineTable } from '../components/DailyWorkReportCard';
import { ScmJobCard } from '../components/ScmJobCard';
import { WorkOrderCard } from '../components/WorkOrderCard';

export type ActivitySubTab = 'EII_WORK' | 'DAILY_REPORT' | 'SCM_LOGISTICS';

const DAILY_CARD_PAGE_SIZE_OPTIONS = [5, 10, 15, 25, 50, 100];

interface ActivityPageProps {
  selectedSubTab: ActivitySubTab;
  onSelectSubTab: (tab: ActivitySubTab) => void;
  workOrders: WorkOrder[];
  dailyWorkReports: DailyWorkReport[];
  scmJobs: ScmJob[];
  teamMembers: TeamMember[];
  briefings: BriefingNotice[];
  placementOptions?: string[];
  allowedPlacements?: string[] | null;
  selectedPlacementFilter?: string;
  onSelectPlacementFilter?: (placement: string) => void;
  restrictedPlacement?: string | null;
  selectedWoFilter: WorkOrderCategory | null;
  onSelectWoFilter: (cat: WorkOrderCategory | null) => void;
  selectedDailyCategoryFilter: DailyReportCategory | null;
  onSelectDailyCategoryFilter: (cat: DailyReportCategory | null) => void;
  selectedDailyTechFilter: string | null;
  onSelectDailyTechFilter: (tech: string | null) => void;
  selectedScmFilter: ScmJobCategory | null;
  onSelectScmFilter: (cat: ScmJobCategory | null) => void;
  canEdit?: boolean;
  canManageBriefings?: boolean;
  onNewWorkOrder: (category: WorkOrderCategory) => void;
  onCycleWorkOrderStatus: (wo: WorkOrder) => void;
  onOpenWorkOrderPhoto: (wo: WorkOrder) => void;
  onEditWorkOrder: (wo: WorkOrder) => void;
  onNewDailyReport: (category: DailyReportCategory) => void;
  onCycleDailyReportStatus: (rep: DailyWorkReport) => void;
  onOpenDailyReportPhoto: (rep: DailyWorkReport) => void;
  onEditDailyReport: (rep: DailyWorkReport) => void;
  onNewScmJob: (category: ScmJobCategory) => void;
  onCycleScmStatus: (scm: ScmJob) => void;
  onOpenScmPhoto: (scm: ScmJob) => void;
  onEditScmJob: (scm: ScmJob) => void;
  onAddBriefing: () => void;
  onEditBriefing: (notice: BriefingNotice) => void;
  onPreviewImage: (url: string, caption: string) => void;
}

export function ActivityPage(props: ActivityPageProps) {
  const [picQuery, setPicQuery] = useState('');
  const [dailyDateFilter, setDailyDateFilter] = useState<string>('');
  const [internalPlacementFilter, setInternalPlacementFilter] = useState<string>('ALL');
  const [dailyCardPageSize, setDailyCardPageSize] = useState<number>(5);
  const [dailyCardPage, setDailyCardPage] = useState<number>(1);

  const trimmedPicQuery = picQuery.trim().toLowerCase();
  const effectivePlacementFilter =
    props.restrictedPlacement?.trim() ||
    props.selectedPlacementFilter ||
    internalPlacementFilter;

  const handlePlacementFilterChange = (nextPlacement: string) => {
    setDailyCardPage(1);
    if (props.onSelectPlacementFilter) {
      props.onSelectPlacementFilter(nextPlacement);
    } else {
      setInternalPlacementFilter(nextPlacement);
    }
  };

  const memberPlacementMap = useMemo(() => {
    const map = new Map<string, string>();
    props.teamMembers.forEach((m) => {
      const key = sanitizePersonNameOnly(m.name).toLowerCase();
      const wp = normalizeWorkPlacement(m.workPlacement);
      if (key && wp) {
        map.set(key, wp);
      }
    });
    return map;
  }, [props.teamMembers]);

  const resolveWoPlacement = (wo: WorkOrder): string =>
    normalizeWorkPlacement(wo.workPlacement) ||
    memberPlacementMap.get(sanitizePersonNameOnly(wo.technician).toLowerCase()) ||
    '';

  const resolveDailyPlacement = (rep: DailyWorkReport): string =>
    normalizeWorkPlacement(rep.workPlacement) ||
    memberPlacementMap.get(sanitizePersonNameOnly(rep.technicianName).toLowerCase()) ||
    normalizeWorkPlacement(rep.inventoryFieldName) ||
    '';

  const resolveScmPlacement = (scm: ScmJob): string =>
    normalizeWorkPlacement(scm.workPlacement) ||
    memberPlacementMap.get(sanitizePersonNameOnly(scm.picName).toLowerCase()) ||
    '';

  const mergedPlacementOptions = useMemo(() => {
    if (props.allowedPlacements && props.allowedPlacements.length > 0) {
      return props.allowedPlacements;
    }
    const set = new Set<string>();
    (props.placementOptions ?? []).forEach((p) => {
      parseWorkPlacementList(p).forEach((item) => set.add(item));
    });
    props.teamMembers.forEach((m) => {
      parseWorkPlacementList(m.workPlacement).forEach((item) => set.add(item));
    });
    return Array.from(set);
  }, [props.allowedPlacements, props.placementOptions, props.teamMembers]);

  const matchesPlacement = (resolvedPlacement: string): boolean => {
    if (isAllPlacementValue(resolvedPlacement)) return true;
    if (!effectivePlacementFilter || effectivePlacementFilter === 'ALL') {
      if (props.allowedPlacements && props.allowedPlacements.length > 0) {
        return placementsIntersect(props.allowedPlacements.join(', '), resolvedPlacement);
      }
      return true;
    }
    return placementsIntersect(effectivePlacementFilter, resolvedPlacement);
  };

  // Quick PIC options collected from teamMembers + active records (respecting placement filter)
  const picChipOptions = useMemo(() => {
    const names = new Set<string>();
    props.teamMembers.forEach((m) => {
      const c = sanitizePersonNameOnly(m.name);
      if (c && matchesPlacement(normalizeWorkPlacement(m.workPlacement))) names.add(c);
    });
    props.workOrders.forEach((w) => {
      const c = sanitizePersonNameOnly(w.technician);
      if (c && matchesPlacement(resolveWoPlacement(w))) names.add(c);
    });
    props.dailyWorkReports.forEach((r) => {
      const c = sanitizePersonNameOnly(r.technicianName);
      if (c && matchesPlacement(resolveDailyPlacement(r))) names.add(c);
    });
    props.scmJobs.forEach((s) => {
      const c = sanitizePersonNameOnly(s.picName);
      if (c && matchesPlacement(resolveScmPlacement(s))) names.add(c);
    });
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [
    props.teamMembers,
    props.workOrders,
    props.dailyWorkReports,
    props.scmJobs,
    effectivePlacementFilter,
    props.allowedPlacements,
    memberPlacementMap,
  ]);

  const sortedWorkOrders = useMemo(() => EiSortHelpers.sortWorkOrders(props.workOrders), [props.workOrders]);
  const placementMatchedWo = useMemo(
    () => sortedWorkOrders.filter((wo) => matchesPlacement(resolveWoPlacement(wo))),
    [sortedWorkOrders, effectivePlacementFilter, props.allowedPlacements, memberPlacementMap]
  );
  const picMatchedWo = useMemo(() => {
    if (!trimmedPicQuery) return placementMatchedWo;
    return placementMatchedWo.filter((wo) => {
      const clean = sanitizePersonNameOnly(wo.technician).toLowerCase();
      return clean.includes(trimmedPicQuery) || wo.technician.toLowerCase().includes(trimmedPicQuery);
    });
  }, [placementMatchedWo, trimmedPicQuery]);
  const filteredWo = useMemo(() => {
    if (!props.selectedWoFilter) return picMatchedWo;
    return picMatchedWo.filter((wo) => wo.category === props.selectedWoFilter);
  }, [picMatchedWo, props.selectedWoFilter]);

  const sortedDaily = useMemo(
    () => EiSortHelpers.sortDailyWorkReports(props.dailyWorkReports),
    [props.dailyWorkReports]
  );
  const placementMatchedDaily = useMemo(
    () => sortedDaily.filter((rep) => matchesPlacement(resolveDailyPlacement(rep))),
    [sortedDaily, effectivePlacementFilter, props.allowedPlacements, memberPlacementMap]
  );
  const dailyDateOptions = useMemo(
    () =>
      Array.from(
        new Set(
          placementMatchedDaily
            .map((r) => (r.workDate ? formatDisplayDate(r.workDate) : ''))
            .filter(Boolean)
        )
      ),
    [placementMatchedDaily]
  );
  const filteredDaily = useMemo(() => {
    return placementMatchedDaily.filter((rep) => {
      const cleanTech = sanitizePersonNameOnly(rep.technicianName);
      const matchesPicQuery =
        !trimmedPicQuery ||
        cleanTech.toLowerCase().includes(trimmedPicQuery) ||
        rep.technicianName.toLowerCase().includes(trimmedPicQuery);
      const matchesTechChip =
        !props.selectedDailyTechFilter ||
        cleanTech.toLowerCase() === props.selectedDailyTechFilter.toLowerCase();
      const matchesCat =
        !props.selectedDailyCategoryFilter || rep.category === props.selectedDailyCategoryFilter;
      const repDateFormatted = rep.workDate ? formatDisplayDate(rep.workDate) : '';
      const matchesDate = !dailyDateFilter || repDateFormatted === dailyDateFilter;
      return matchesPicQuery && matchesTechChip && matchesCat && matchesDate;
    });
  }, [
    placementMatchedDaily,
    trimmedPicQuery,
    props.selectedDailyTechFilter,
    props.selectedDailyCategoryFilter,
    dailyDateFilter,
  ]);

  const dailyCardTotalPages = Math.max(1, Math.ceil(filteredDaily.length / dailyCardPageSize));
  const safeDailyCardPage = Math.min(dailyCardPage, dailyCardTotalPages);
  const dailyCardStartIdx = (safeDailyCardPage - 1) * dailyCardPageSize;
  const pagedDailyCards = filteredDaily.slice(dailyCardStartIdx, dailyCardStartIdx + dailyCardPageSize);

  const sortedScm = useMemo(() => EiSortHelpers.sortScmJobs(props.scmJobs), [props.scmJobs]);
  const placementMatchedScm = useMemo(
    () => sortedScm.filter((scm) => matchesPlacement(resolveScmPlacement(scm))),
    [sortedScm, effectivePlacementFilter, props.allowedPlacements, memberPlacementMap]
  );
  const picMatchedScm = useMemo(() => {
    if (!trimmedPicQuery) return placementMatchedScm;
    return placementMatchedScm.filter((scm) => {
      const clean = sanitizePersonNameOnly(scm.picName).toLowerCase();
      return clean.includes(trimmedPicQuery) || scm.picName.toLowerCase().includes(trimmedPicQuery);
    });
  }, [placementMatchedScm, trimmedPicQuery]);
  const filteredScm = useMemo(() => {
    if (!props.selectedScmFilter) return picMatchedScm;
    return picMatchedScm.filter((scm) => scm.category === props.selectedScmFilter);
  }, [picMatchedScm, props.selectedScmFilter]);

  const primaryActionLabel =
    props.selectedSubTab === 'EII_WORK'
      ? 'Work Order'
      : props.selectedSubTab === 'DAILY_REPORT'
      ? 'Daily Report'
      : 'Job SCM';

  const handlePrimaryAction = () => {
    if (props.selectedSubTab === 'EII_WORK') {
      props.onNewWorkOrder(props.selectedWoFilter || WorkOrderCategory.PM);
    } else if (props.selectedSubTab === 'DAILY_REPORT') {
      props.onNewDailyReport(props.selectedDailyCategoryFilter || DailyReportCategory.DAILY_INSPECTION);
    } else {
      props.onNewScmJob(props.selectedScmFilter || ScmJobCategory.PURCHASE_REQUEST);
    }
  };

  const allowEditActivity = props.canEdit ?? true;

  return (
    <div className="space-y-4 pb-8">
      {/* Top Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-b-[24px] bg-gradient-to-r from-[#1554B5] via-[#2573E8] to-[#0E9F8B] px-5 py-5 text-white shadow-md sm:rounded-[24px]">
        <div>
          <h2 className="text-xl font-extrabold">Aktivitas &amp; Monitoring Kerja</h2>
          <p className="text-xs text-[#DBEAFE]">
            EII Work ({placementMatchedWo.length}) • Daily Report ({placementMatchedDaily.length}) • SCM ({placementMatchedScm.length})
          </p>
        </div>
        {allowEditActivity && (
          <button
            type="button"
            onClick={handlePrimaryAction}
            className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-4 py-2 text-xs font-bold text-white backdrop-blur-xs transition hover:bg-white/30"
          >
            <Plus className="h-4 w-4" />
            {primaryActionLabel}
          </button>
        )}
      </div>

      {/* Sub-Tab Switcher */}
      <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-[#D5E2F4] bg-white p-1.5 shadow-xs">
        {(
          [
            { id: 'EII_WORK', label: `EII Work (${placementMatchedWo.length})` },
            { id: 'DAILY_REPORT', label: `Daily Report (${placementMatchedDaily.length})` },
            { id: 'SCM_LOGISTICS', label: `SCM (${placementMatchedScm.length})` },
          ] as const
        ).map((tab) => {
          const active = props.selectedSubTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => props.onSelectSubTab(tab.id)}
              className={`rounded-xl px-2 py-2.5 text-xs font-bold transition sm:text-sm ${
                active
                  ? 'bg-[#1554B5] text-white shadow-xs'
                  : 'text-[#526684] hover:bg-[#F1F6FD]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Penempatan Kerja Dropdown + PIC Search & Quick Filter */}
      <div className="space-y-2.5 rounded-2xl border border-[#D5E2F4] bg-white/95 p-3.5 shadow-xs">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
          <div className="relative sm:col-span-7">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#7D90AC]" />
            <input
              type="text"
              value={picQuery}
              onChange={(e) => {
                setPicQuery(e.target.value);
                setDailyCardPage(1);
              }}
              placeholder="Cari PIC / Teknisi (contoh: Achmad, Maradona, Yudi)..."
              className="w-full rounded-xl border border-[#D5E2F4] bg-[#F1F6FD]/60 py-2 pr-9 pl-10 text-xs font-medium text-[#162742] focus:border-[#2573E8] focus:bg-white focus:outline-none"
            />
            {picQuery && (
              <button
                type="button"
                onClick={() => {
                  setPicQuery('');
                  setDailyCardPage(1);
                }}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-full p-1 text-[#7D90AC] hover:bg-[#EBF2FC]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="sm:col-span-5">
            {props.restrictedPlacement ? (
              <div className="flex h-full items-center gap-1.5 rounded-xl border border-[#BFD5F8] bg-[#EEF5FF] px-3 py-2 text-xs font-bold text-[#1554B5]">
                <Lock className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Penempatan: {props.restrictedPlacement}</span>
              </div>
            ) : (
              <div className="relative">
                <MapPin className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#1554B5]" />
                <select
                  aria-label="Filter Penempatan Kerja"
                  value={effectivePlacementFilter}
                  onChange={(e) => handlePlacementFilterChange(e.target.value)}
                  className="w-full rounded-xl border border-[#BFD5F8] bg-[#EEF5FF]/70 py-2 pr-3 pl-8 text-xs font-bold text-[#162742] focus:border-[#2573E8] focus:bg-white focus:outline-none"
                >
                  <option value="ALL">
                    {props.allowedPlacements && props.allowedPlacements.length > 0
                      ? `Semua Penempatan Anda (${props.allowedPlacements.length})`
                      : 'Semua Penempatan Kerja'}
                  </option>
                  {mergedPlacementOptions.map((wp) => (
                    <option key={wp} value={wp}>
                      Penempatan: {wp}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          <button
            type="button"
            onClick={() => {
              setPicQuery('');
              setDailyCardPage(1);
            }}
            className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-bold transition ${
              !picQuery
                ? 'bg-[#1554B5] text-white'
                : 'border border-[#D5E2F4] bg-[#F1F6FD] text-[#526684]'
            }`}
          >
            Semua PIC
          </button>
          {picChipOptions.map((pic) => {
            const active = picQuery.trim().toLowerCase() === pic.toLowerCase();
            return (
              <button
                key={pic}
                type="button"
                onClick={() => {
                  setPicQuery(active ? '' : pic);
                  setDailyCardPage(1);
                }}
                className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-bold transition ${
                  active
                    ? 'bg-[#1554B5] text-white'
                    : 'border border-[#D5E2F4] bg-[#F1F6FD] text-[#526684] hover:bg-[#EAF2FF]'
                }`}
              >
                {pic}
              </button>
            );
          })}
        </div>
      </div>

      {/* Expandable Briefing Section */}
      <ActivityBriefingExpandableCard
        briefings={props.briefings}
        canEdit={props.canManageBriefings ?? allowEditActivity}
        onAddBriefing={props.onAddBriefing}
        onEditBriefing={props.onEditBriefing}
      />

      {/* SUB-TAB 1: EII WORK */}
      {props.selectedSubTab === 'EII_WORK' && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-2xl bg-[#EBF2FC] px-3 py-2.5 text-center">
              <p className="text-lg font-extrabold text-[#4B6488]">
                {picMatchedWo.filter((w) => w.status === WorkOrderStatus.OPEN).length}
              </p>
              <p className="text-[11px] font-bold text-[#526684]">Open</p>
            </div>
            <div className="rounded-2xl bg-[#EAF2FF] px-3 py-2.5 text-center">
              <p className="text-lg font-extrabold text-[#1554B5]">
                {picMatchedWo.filter((w) => w.status === WorkOrderStatus.IN_PROGRESS).length}
              </p>
              <p className="text-[11px] font-bold text-[#1554B5]">In Progress</p>
            </div>
            <div className="rounded-2xl bg-[#ECFDF5] px-3 py-2.5 text-center">
              <p className="text-lg font-extrabold text-[#059669]">
                {picMatchedWo.filter((w) => w.status === WorkOrderStatus.DONE).length}
              </p>
              <p className="text-[11px] font-bold text-[#059669]">Done</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => props.onSelectWoFilter(null)}
              className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${
                props.selectedWoFilter === null
                  ? 'bg-[#1554B5] text-white'
                  : 'border border-[#D5E2F4] bg-white text-[#526684]'
              }`}
            >
              Semua ({placementMatchedWo.length})
            </button>
            {Object.values(WorkOrderCategory).map((cat) => {
              const count = placementMatchedWo.filter((w) => w.category === cat).length;
              const active = props.selectedWoFilter === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => props.onSelectWoFilter(active ? null : cat)}
                  className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${
                    active
                      ? 'bg-[#1554B5] text-white'
                      : 'border border-[#D5E2F4] bg-white text-[#526684] hover:bg-[#EAF2FF]'
                  }`}
                >
                  {WORK_ORDER_CATEGORY_SHORT[cat]} ({count})
                </button>
              );
            })}
          </div>

          {filteredWo.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#D5E2F4] bg-white p-8 text-center">
              <p className="text-sm font-bold text-[#162742]">Belum ada pekerjaan pada filter ini</p>
              <p className="mt-1 text-xs text-[#526684]">
                Ketuk tombol + Work Order di atas untuk mencatat pekerjaan baru.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {filteredWo.map((wo) => (
                <WorkOrderCard
                  key={wo.id || wo.woCode}
                  workOrder={wo}
                  resolvedPlacement={resolveWoPlacement(wo)}
                  canEdit={allowEditActivity}
                  onCycleStatus={() => props.onCycleWorkOrderStatus(wo)}
                  onOpenPhotoModal={() => props.onOpenWorkOrderPhoto(wo)}
                  onEdit={() => props.onEditWorkOrder(wo)}
                  onPreviewImage={props.onPreviewImage}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 2: DAILY WORK REPORT */}
      {props.selectedSubTab === 'DAILY_REPORT' && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-2xl bg-[#EBF2FC] px-3 py-2.5 text-center">
              <p className="text-lg font-extrabold text-[#4B6488]">
                {filteredDaily.filter((r) => r.status === DailyReportStatus.OPEN).length}
              </p>
              <p className="text-[11px] font-bold text-[#526684]">Open</p>
            </div>
            <div className="rounded-2xl bg-[#EAF2FF] px-3 py-2.5 text-center">
              <p className="text-lg font-extrabold text-[#1554B5]">
                {filteredDaily.filter((r) => r.status === DailyReportStatus.PROSES).length}
              </p>
              <p className="text-[11px] font-bold text-[#1554B5]">Proses</p>
            </div>
            <div className="rounded-2xl bg-[#ECFDF5] px-3 py-2.5 text-center">
              <p className="text-lg font-extrabold text-[#059669]">
                {filteredDaily.filter((r) => r.status === DailyReportStatus.SELESAI).length}
              </p>
              <p className="text-[11px] font-bold text-[#059669]">Selesai</p>
            </div>
          </div>

          {/* Date + Tech + Category filters */}
          <div className="space-y-2 rounded-2xl border border-[#D5E2F4] bg-white p-3.5 shadow-xs">
            <div className="flex flex-wrap items-center gap-2">
              <label className="text-xs font-bold text-[#162742]">Filter Tanggal:</label>
              <select
                value={dailyDateFilter}
                onChange={(e) => {
                  setDailyDateFilter(e.target.value);
                  setDailyCardPage(1);
                }}
                className="rounded-xl border border-[#D5E2F4] bg-[#F1F6FD] px-3 py-1.5 text-xs font-semibold text-[#162742]"
              >
                <option value="">Semua Tanggal ({placementMatchedDaily.length})</option>
                {dailyDateOptions.map((dt) => (
                  <option key={dt} value={dt}>
                    {dt}
                  </option>
                ))}
              </select>

              {props.selectedDailyTechFilter && (
                <button
                  type="button"
                  onClick={() => props.onSelectDailyTechFilter(null)}
                  className="inline-flex items-center gap-1 rounded-full bg-[#EAF2FF] px-3 py-1 text-xs font-bold text-[#1554B5]"
                >
                  Teknisi: {props.selectedDailyTechFilter}
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => {
                  props.onSelectDailyCategoryFilter(null);
                  setDailyCardPage(1);
                }}
                className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                  props.selectedDailyCategoryFilter === null
                    ? 'bg-[#1554B5] text-white'
                    : 'border border-[#D5E2F4] bg-[#F1F6FD] text-[#526684]'
                }`}
              >
                Semua Kategori ({placementMatchedDaily.length})
              </button>
              {Object.values(DailyReportCategory).map((cat) => {
                const count = placementMatchedDaily.filter((r) => r.category === cat).length;
                const active = props.selectedDailyCategoryFilter === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      props.onSelectDailyCategoryFilter(active ? null : cat);
                      setDailyCardPage(1);
                    }}
                    className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                      active
                        ? 'bg-[#1554B5] text-white'
                        : 'border border-[#D5E2F4] bg-[#F1F6FD] text-[#526684]'
                    }`}
                  >
                    {DAILY_REPORT_CATEGORY_SHORT[cat]} ({count})
                  </button>
                );
              })}
            </div>
          </div>

          <DailyWorkReportTimelineTable
            reports={filteredDaily}
            canEdit={allowEditActivity}
            onRowClick={(rep) => props.onOpenDailyReportPhoto(rep)}
            onAddClick={() =>
              props.onNewDailyReport(
                props.selectedDailyCategoryFilter || DailyReportCategory.DAILY_INSPECTION
              )
            }
          />

          {filteredDaily.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#D5E2F4] bg-white p-8 text-center">
              <p className="text-sm font-bold text-[#162742]">Belum ada Daily Work Report</p>
              <p className="mt-1 text-xs text-[#526684]">
                Ketuk tombol Isi atau + Daily Report untuk mencatat aktivitas harian.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {pagedDailyCards.map((rep) => (
                  <DailyWorkReportCard
                    key={rep.id || rep.reportCode}
                    report={rep}
                    resolvedPlacement={resolveDailyPlacement(rep)}
                    canEdit={allowEditActivity}
                    onCycleStatus={() => props.onCycleDailyReportStatus(rep)}
                    onOpenPhotoModal={() => props.onOpenDailyReportPhoto(rep)}
                    onEdit={() => props.onEditDailyReport(rep)}
                    onPreviewImage={props.onPreviewImage}
                  />
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#D5E2F4] bg-white px-4 py-2.5 text-xs shadow-xs">
                <span className="font-semibold text-[#526684]">
                  Kartu Aktivitas:{' '}
                  <strong className="text-[#162742]">
                    {dailyCardStartIdx + 1}–
                    {Math.min(dailyCardStartIdx + dailyCardPageSize, filteredDaily.length)}
                  </strong>{' '}
                  dari <strong className="text-[#162742]">{filteredDaily.length}</strong>
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="flex items-center gap-1.5 text-[11px] font-semibold text-[#526684]">
                    <span>Tampilkan:</span>
                    <select
                      value={dailyCardPageSize}
                      onChange={(e) => {
                        setDailyCardPageSize(Number(e.target.value) || 5);
                        setDailyCardPage(1);
                      }}
                      className="rounded-lg border border-[#D5E2F4] bg-[#F8FAFD] px-2 py-1 text-xs font-bold text-[#162742]"
                    >
                      {DAILY_CARD_PAGE_SIZE_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      disabled={safeDailyCardPage <= 1}
                      onClick={() => setDailyCardPage((p) => Math.max(1, p - 1))}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#D5E2F4] bg-white text-[#162742] hover:bg-[#EAF2FF] disabled:opacity-40"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </button>
                    <span className="px-1.5 text-[11px] font-extrabold text-[#1554B5]">
                      {safeDailyCardPage} / {dailyCardTotalPages}
                    </span>
                    <button
                      type="button"
                      disabled={safeDailyCardPage >= dailyCardTotalPages}
                      onClick={() => setDailyCardPage((p) => Math.min(dailyCardTotalPages, p + 1))}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#D5E2F4] bg-white text-[#162742] hover:bg-[#EAF2FF] disabled:opacity-40"
                    >
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 3: SCM & LOGISTIK */}
      {props.selectedSubTab === 'SCM_LOGISTICS' && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-2xl bg-[#EBF2FC] px-3 py-2.5 text-center">
              <p className="text-lg font-extrabold text-[#4B6488]">
                {picMatchedScm.filter((s) => s.status === ScmJobStatus.OPEN).length}
              </p>
              <p className="text-[11px] font-bold text-[#526684]">Open</p>
            </div>
            <div className="rounded-2xl bg-[#EAF2FF] px-3 py-2.5 text-center">
              <p className="text-lg font-extrabold text-[#1554B5]">
                {picMatchedScm.filter((s) => s.status === ScmJobStatus.PROSES).length}
              </p>
              <p className="text-[11px] font-bold text-[#1554B5]">Proses</p>
            </div>
            <div className="rounded-2xl bg-[#ECFDF5] px-3 py-2.5 text-center">
              <p className="text-lg font-extrabold text-[#059669]">
                {picMatchedScm.filter((s) => s.status === ScmJobStatus.SELESAI).length}
              </p>
              <p className="text-[11px] font-bold text-[#059669]">Selesai</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => props.onSelectScmFilter(null)}
              className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${
                props.selectedScmFilter === null
                  ? 'bg-[#1554B5] text-white'
                  : 'border border-[#D5E2F4] bg-white text-[#526684]'
              }`}
            >
              Semua ({placementMatchedScm.length})
            </button>
            {Object.values(ScmJobCategory).map((cat) => {
              const count = placementMatchedScm.filter((s) => s.category === cat).length;
              const active = props.selectedScmFilter === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => props.onSelectScmFilter(active ? null : cat)}
                  className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${
                    active
                      ? 'bg-[#1554B5] text-white'
                      : 'border border-[#D5E2F4] bg-white text-[#526684] hover:bg-[#EAF2FF]'
                  }`}
                >
                  {SCM_JOB_CATEGORY_SHORT[cat]} ({count})
                </button>
              );
            })}
          </div>

          {filteredScm.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#D5E2F4] bg-white p-8 text-center">
              <p className="text-sm font-bold text-[#162742]">Belum ada job SCM</p>
              <p className="mt-1 text-xs text-[#526684]">
                Tambahkan daftar Purchase Request, pengiriman barang, atau penerimaan material.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {filteredScm.map((scm) => (
                <ScmJobCard
                  key={scm.id || scm.jobCode}
                  scmJob={scm}
                  resolvedPlacement={resolveScmPlacement(scm)}
                  canEdit={allowEditActivity}
                  onCycleStatus={() => props.onCycleScmStatus(scm)}
                  onOpenPhotoModal={() => props.onOpenScmPhoto(scm)}
                  onEdit={() => props.onEditScmJob(scm)}
                  onPreviewImage={props.onPreviewImage}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
