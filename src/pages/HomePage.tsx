import {
  Camera,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Clock,
  MapPin,
  Pencil,
  RefreshCw,
  Sparkles,
  User,
  Wrench,
} from 'lucide-react';
import {
  EiActivitySummaryHelpers,
  EiSortHelpers,
  formatDailyTimeRange,
  formatDisplayDate,
  normalizeWorkPlacement,
  parseDailyReportCategory,
  parseDailyReportStatus,
  resolveDailyReportPhotos,
  sanitizePersonNameOnly,
  WorkPositionStatus,
  type BriefingNotice,
  type DailyWorkReport,
  type ScmJob,
  type TeamMember,
  type WorkOrder,
} from '../models/eiModels';
import { BriefingSliderSection } from '../components/BriefingSection';
import { DashboardHeaderWithCards } from '../components/DashboardHeader';
import { OperationalMenuGrid } from '../components/OperationalMenuGrid';
import { ScmJobCard } from '../components/ScmJobCard';
import { getDailyCategoryStyle, getDailyStatusStyle } from '../components/StatusStyles';
import { WorkOrderCard } from '../components/WorkOrderCard';

interface HomePageProps {
  displayName: string;
  jobTitle: string;
  region?: string;
  workPlacement?: string;
  canEdit: boolean;
  canEditInventory?: boolean;
  canManageBriefings?: boolean;
  canExport?: boolean;
  currentWorkStatus: WorkPositionStatus;
  currentWorkNote: string;
  activeWoCount: number;
  openNotesCount?: number;
  inventoryItemCount: number;
  unitStatusCount?: number;
  teamMembers: TeamMember[];
  workOrders: WorkOrder[];
  dailyWorkReports: DailyWorkReport[];
  scmJobs: ScmJob[];
  briefings: BriefingNotice[];
  onNotificationClick: () => void;
  onOpenWaReminder: () => void;
  onOpenSpreadsheetSettings?: () => void;
  onSignOutClick: () => void;
  onOpenWorkStatus: () => void;
  onOpenActivityEii: () => void;
  onOpenActivityDaily: () => void;
  onOpenActivityScm: () => void;
  onOpenInventoryTab: () => void;
  onOpenInventoryInInput: () => void;
  onOpenInventoryOutInput: () => void;
  onOpenUnitStatusTab: () => void;
  onOpenPm: () => void;
  onOpenCm: () => void;
  onOpenBreakdown: () => void;
  onOpenPositionsTab: () => void;
  onOpenTeamTab: () => void;
  onExportExcel: () => void;
  onExportPdf: () => void;
  onEditBriefing: (notice: BriefingNotice) => void;
  onAddBriefing: () => void;
  onCycleWorkOrderStatus: (wo: WorkOrder) => void;
  onOpenWorkOrderPhoto: (wo: WorkOrder) => void;
  onEditWorkOrder: (wo: WorkOrder) => void;
  onCycleDailyReportStatus: (rep: DailyWorkReport) => void;
  onOpenDailyReportPhoto: (rep: DailyWorkReport) => void;
  onEditDailyReport: (rep: DailyWorkReport) => void;
  onCycleScmStatus: (scm: ScmJob) => void;
  onOpenScmPhoto: (scm: ScmJob) => void;
  onEditScmJob: (scm: ScmJob) => void;
  onPreviewImage: (url: string, caption: string) => void;
}

export function HomePage(props: HomePageProps) {
  const picSummaries = EiActivitySummaryHelpers.buildPicTickerSummaries(
    props.workOrders,
    props.dailyWorkReports,
    props.scmJobs
  );
  const tickerText = EiActivitySummaryHelpers.formatPicTickerText(picSummaries);

  const recentWorkOrders = EiSortHelpers.sortWorkOrders(props.workOrders).slice(0, 3);
  const recentDailyReports = EiSortHelpers.sortDailyWorkReports(props.dailyWorkReports).slice(0, 3);
  const recentScm = EiSortHelpers.sortScmJobs(props.scmJobs).slice(0, 3);

  return (
    <div className="space-y-6 pb-8">
      <DashboardHeaderWithCards
        displayName={props.displayName}
        jobTitle={props.jobTitle}
        region={props.region}
        workPlacement={props.workPlacement}
        currentWorkStatus={props.currentWorkStatus}
        currentWorkNote={props.currentWorkNote}
        activeWoCount={props.activeWoCount}
        openNotesCount={props.openNotesCount ?? 0}
        onNotificationClick={props.onNotificationClick}
        onWhatsAppReminderClick={props.onOpenWaReminder}
        onSpreadsheetClick={props.onOpenSpreadsheetSettings}
        onSignOutClick={props.onSignOutClick}
        onWorkStatusCardClick={props.onOpenWorkStatus}
        onWorkOrderCardClick={props.onOpenActivityEii}
      />

      {/* Info & Briefing Team Slider */}
      <BriefingSliderSection
        briefings={props.briefings}
        canEdit={props.canManageBriefings ?? props.canEdit}
        onEditBriefing={props.onEditBriefing}
        onAddBriefing={props.onAddBriefing}
        onViewAllClick={props.onOpenActivityEii}
      />

      {/* PIC Activity Marquee Banner */}
      <button
        type="button"
        onClick={props.onOpenActivityEii}
        className="flex w-full items-center gap-3 overflow-hidden rounded-2xl border border-[#1554B5]/30 bg-[#EAF2FF]/90 px-3.5 py-2.5 text-left shadow-xs transition hover:bg-[#D6E6FF]/70"
      >
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#1554B5] px-2.5 py-1 text-[10px] font-extrabold text-white">
          <Sparkles className="h-3 w-3" />
          PIC ({picSummaries.length})
        </span>
        <div className="min-w-0 flex-1 overflow-hidden">
          <div className="animate-marquee-ticker text-xs font-bold text-[#1554B5]">
            <span className="pr-10">{tickerText}</span>
            <span className="pr-10" aria-hidden="true">
              {tickerText}
            </span>
          </div>
        </div>
        <ChevronRight className="h-4 w-4 shrink-0 text-[#1554B5]" />
      </button>

      {/* Operational Menu Grid */}
      <OperationalMenuGrid
        totalPersonnelCount={props.teamMembers.length}
        inventoryItemCount={props.inventoryItemCount}
        unitStatusCount={props.unitStatusCount ?? 0}
        openNotesCount={props.openNotesCount ?? 0}
        canExport={props.canExport ?? true}
        canEditInventory={props.canEditInventory ?? props.canEdit}
        onOpenInventoryInInput={props.onOpenInventoryInInput}
        onOpenInventoryOutInput={props.onOpenInventoryOutInput}
        onOpenInventoryTab={props.onOpenInventoryTab}
        onOpenUnitStatusTab={props.onOpenUnitStatusTab}
        onOpenWaReminder={props.onOpenWaReminder}
        onOpenPersonnelNotes={props.onNotificationClick}
        onOpenPm={props.onOpenPm}
        onOpenCm={props.onOpenCm}
        onOpenBreakdown={props.onOpenBreakdown}
        onOpenMonitoring={props.onOpenActivityEii}
        onOpenWorkStatus={props.onOpenPositionsTab}
        onOpenTeamRoster={props.onOpenTeamTab}
        onExportExcel={props.onExportExcel}
        onExportPdf={props.onExportPdf}
      />

      {/* 1. Pekerjaan EII Terbaru */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h3 className="text-base font-extrabold text-[#162742]">
              1. Pekerjaan EII Terbaru
            </h3>
            <span className="rounded-full bg-[#EAF2FF] px-2.5 py-0.5 text-[11px] font-bold text-[#1554B5]">
              {props.workOrders.length} WO
            </span>
          </div>
          <button
            type="button"
            onClick={props.onOpenActivityEii}
            className="text-xs font-bold text-[#1554B5] hover:underline"
          >
            Lihat Semua
          </button>
        </div>

        {recentWorkOrders.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#D5E2F4] bg-white/80 p-5 text-center text-xs text-[#526684]">
            Belum ada pekerjaan EII tercatat.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
            {recentWorkOrders.map((wo) => (
              <WorkOrderCard
                key={wo.id || wo.woCode}
                workOrder={wo}
                canEdit={props.canEdit}
                onCycleStatus={() => props.onCycleWorkOrderStatus(wo)}
                onOpenPhotoModal={() => props.onOpenWorkOrderPhoto(wo)}
                onEdit={() => props.onEditWorkOrder(wo)}
                onPreviewImage={props.onPreviewImage}
              />
            ))}
          </div>
        )}
      </section>

      {/* 2. Daily Work Report Terbaru (Highlight 3 List Item) */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-extrabold text-[#162742]">
              2. Daily Work Report Terbaru
            </h3>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#EAF2FF] px-2.5 py-0.5 text-[11px] font-bold text-[#1554B5]">
              <ClipboardList className="h-3 w-3" />
              {props.dailyWorkReports.length} Daily
            </span>
            <span className="rounded-full bg-[#ECFDF5] px-2.5 py-0.5 text-[10px] font-extrabold text-[#059669]">
              Highlight 3 Terbaru
            </span>
          </div>
          <button
            type="button"
            onClick={props.onOpenActivityDaily}
            className="text-xs font-bold text-[#1554B5] hover:underline"
          >
            Lihat Semua
          </button>
        </div>

        {recentDailyReports.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#D5E2F4] bg-white/80 p-5 text-center text-xs text-[#526684]">
            Belum ada Daily Work Report tercatat.
          </div>
        ) : (
          <div className="space-y-2.5 rounded-[22px] border border-[#BFD5F8] bg-gradient-to-br from-[#EEF5FF]/80 via-white to-[#ECFDF5]/60 p-3 shadow-xs sm:p-3.5">
            {recentDailyReports.map((rep, idx) => {
              const cat = parseDailyReportCategory(rep.category);
              const status = parseDailyReportStatus(rep.status);
              const catStyle = getDailyCategoryStyle(cat);
              const statusStyle = getDailyStatusStyle(status);
              const photos = resolveDailyReportPhotos(rep);
              const cleanTech = sanitizePersonNameOnly(rep.technicianName) || rep.technicianName;
              const placement = normalizeWorkPlacement(rep.workPlacement);

              return (
                <div
                  key={rep.id || rep.reportCode}
                  onClick={() => props.onOpenDailyReportPhoto(rep)}
                  className="cursor-pointer rounded-2xl border border-[#D5E2F4] bg-white p-3.5 shadow-2xs transition hover:border-[#0E9F8B]/60 hover:shadow-md"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-lg bg-[#1554B5] px-1.5 font-mono text-[11px] font-extrabold text-white">
                        #{idx + 1}
                      </span>
                      <span
                        className={`inline-flex items-center rounded-lg border px-2 py-0.5 text-[10px] font-bold ${catStyle.bg} ${catStyle.text} ${catStyle.border}`}
                      >
                        {rep.category}
                      </span>
                      {placement && (
                        <span className="inline-flex items-center gap-1 rounded-lg border border-[#BFD5F8] bg-[#EEF5FF] px-2 py-0.5 text-[10px] font-bold text-[#1554B5]">
                          <MapPin className="h-3 w-3" />
                          {placement}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                      {props.canEdit && (
                        <button
                          type="button"
                          onClick={() => props.onEditDailyReport(rep)}
                          className="inline-flex items-center gap-1 rounded-full border border-[#D6E6FF] bg-[#EAF2FF] px-2.5 py-1 text-[10px] font-bold text-[#1554B5] hover:bg-[#D6E6FF]"
                        >
                          <Pencil className="h-3 w-3" />
                          Edit
                        </button>
                      )}
                      {props.canEdit ? (
                        <button
                          type="button"
                          onClick={() => props.onCycleDailyReportStatus(rep)}
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold transition hover:opacity-85 ${statusStyle.bg} ${statusStyle.text}`}
                        >
                          {status}
                          <RefreshCw className="h-3 w-3" />
                        </button>
                      ) : (
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-1 text-[10px] font-bold ${statusStyle.bg} ${statusStyle.text}`}
                        >
                          {status}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 rounded-md bg-[#EAF2FF] px-2 py-0.5 font-mono text-[11px] font-bold text-[#1554B5]">
                      <Clock className="h-3 w-3" />
                      {formatDailyTimeRange(rep)} WIB
                    </span>
                    <span className="font-mono text-[11px] font-semibold text-[#526684]">
                      {rep.reportCode} • {rep.workDate ? formatDisplayDate(rep.workDate) : '-'}
                    </span>
                  </div>

                  <h4 className="mt-2 text-sm font-bold leading-snug text-[#162742]">
                    {rep.activityDescription}
                  </h4>

                  <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="inline-flex items-center gap-1 rounded-md bg-[#EBF2FC] px-2 py-0.5 font-semibold text-[#162742]">
                      <Wrench className="h-3 w-3 text-[#1554B5]" />
                      {rep.equipmentName}
                    </span>
                    {rep.workLocation && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-[#EBF2FC] px-2 py-0.5 text-[#526684]">
                        <MapPin className="h-3 w-3 text-[#059669]" />
                        {rep.workLocation}
                      </span>
                    )}
                    {rep.workResult && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-[#ECFDF5] px-2 py-0.5 text-[#059669]">
                        <CheckCircle2 className="h-3 w-3 shrink-0" />
                        <span className="line-clamp-1">{rep.workResult}</span>
                      </span>
                    )}
                  </div>

                  <div className="mt-2.5 flex items-center justify-between border-t border-[#EBF2FC] pt-2 text-[11px]">
                    <span className="inline-flex items-center gap-1 font-semibold text-[#162742]">
                      <User className="h-3.5 w-3.5 text-[#1554B5]" />
                      {cleanTech}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        props.onOpenDailyReportPhoto(rep);
                      }}
                      className="inline-flex items-center gap-1 rounded-full bg-[#EBF2FC] px-2.5 py-1 font-bold text-[#1554B5] hover:bg-[#D6E6FF]"
                    >
                      <Camera className="h-3 w-3" />
                      Foto ({photos.length}/4)
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 3. Aktivitas SCM Terbaru */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h3 className="text-base font-extrabold text-[#162742]">
              3. Aktivitas SCM Terbaru
            </h3>
            <span className="rounded-full bg-[#EAF2FF] px-2.5 py-0.5 text-[11px] font-bold text-[#1554B5]">
              {props.scmJobs.length} SCM
            </span>
          </div>
          <button
            type="button"
            onClick={props.onOpenActivityScm}
            className="text-xs font-bold text-[#1554B5] hover:underline"
          >
            Lihat Semua
          </button>
        </div>

        {recentScm.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#D5E2F4] bg-white/80 p-5 text-center text-xs text-[#526684]">
            Belum ada job SCM tercatat.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
            {recentScm.map((scm) => (
              <ScmJobCard
                key={scm.id || scm.jobCode}
                scmJob={scm}
                canEdit={props.canEdit}
                onCycleStatus={() => props.onCycleScmStatus(scm)}
                onOpenPhotoModal={() => props.onOpenScmPhoto(scm)}
                onEdit={() => props.onEditScmJob(scm)}
                onPreviewImage={props.onPreviewImage}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
