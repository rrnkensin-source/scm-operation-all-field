import { ChevronRight, Sparkles } from 'lucide-react';
import {
  EiActivitySummaryHelpers,
  EiSortHelpers,
  WorkPositionStatus,
  type BriefingNotice,
  type DailyWorkReport,
  type ScmJob,
  type TeamMember,
  type WorkOrder,
} from '../models/eiModels';
import { BriefingSliderSection } from '../components/BriefingSection';
import { DailyWorkReportCard } from '../components/DailyWorkReportCard';
import { DashboardHeaderWithCards } from '../components/DashboardHeader';
import { OperationalMenuGrid } from '../components/OperationalMenuGrid';
import { ScmJobCard } from '../components/ScmJobCard';
import { WorkOrderCard } from '../components/WorkOrderCard';

interface HomePageProps {
  displayName: string;
  jobTitle: string;
  region?: string;
  workPlacement?: string;
  canEdit: boolean;
  canManageBriefings?: boolean;
  canExport?: boolean;
  currentWorkStatus: WorkPositionStatus;
  currentWorkNote: string;
  activeWoCount: number;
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
  onOpenUnitStatusTab: () => void;
  onOpenDailyReportInput: () => void;
  onOpenPm: () => void;
  onOpenCm: () => void;
  onOpenBreakdown: () => void;
  onOpenPositionsTab: () => void;
  onOpenTeamTab: () => void;
  onExportExcel: () => void;
  onExportPdf: () => void;
  onExportInventoryExcel: () => void;
  onExportInventoryPdf: () => void;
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
  const recentDaily = EiSortHelpers.sortDailyWorkReports(props.dailyWorkReports).slice(0, 3);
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
        onNotificationClick={props.onNotificationClick}
        onWhatsAppReminderClick={props.onOpenWaReminder}
        onSpreadsheetClick={props.onOpenSpreadsheetSettings}
        onSignOutClick={props.onSignOutClick}
        onWorkStatusCardClick={props.onOpenWorkStatus}
        onWorkOrderCardClick={props.onOpenActivityEii}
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
        dailyReportCount={props.dailyWorkReports.length}
        inventoryItemCount={props.inventoryItemCount}
        unitStatusCount={props.unitStatusCount ?? 0}
        canExport={props.canExport ?? true}
        canEditActivity={props.canEdit}
        onOpenDailyReportTab={props.onOpenActivityDaily}
        onOpenDailyReportInput={props.onOpenDailyReportInput}
        onOpenInventoryTab={props.onOpenInventoryTab}
        onOpenUnitStatusTab={props.onOpenUnitStatusTab}
        onOpenWaReminder={props.onOpenWaReminder}
        onOpenPm={props.onOpenPm}
        onOpenCm={props.onOpenCm}
        onOpenBreakdown={props.onOpenBreakdown}
        onOpenMonitoring={props.onOpenActivityEii}
        onOpenWorkStatus={props.onOpenPositionsTab}
        onOpenTeamRoster={props.onOpenTeamTab}
        onExportExcel={props.onExportExcel}
        onExportPdf={props.onExportPdf}
        onExportInventoryExcel={props.onExportInventoryExcel}
        onExportInventoryPdf={props.onExportInventoryPdf}
      />

      {/* Info & Briefing Team Slider */}
      <BriefingSliderSection
        briefings={props.briefings}
        canEdit={props.canManageBriefings ?? props.canEdit}
        onEditBriefing={props.onEditBriefing}
        onAddBriefing={props.onAddBriefing}
        onViewAllClick={props.onOpenActivityEii}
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

      {/* 2. Daily Work Report Terbaru */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h3 className="text-base font-extrabold text-[#162742]">
              2. Daily Work Report Terbaru
            </h3>
            <span className="rounded-full bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-bold text-[#059669]">
              {props.dailyWorkReports.length} Harian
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

        {recentDaily.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#D5E2F4] bg-white/80 p-5 text-center text-xs text-[#526684]">
            Belum ada Daily Work Report tercatat.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
            {recentDaily.map((rep) => (
              <DailyWorkReportCard
                key={rep.id || rep.reportCode}
                report={rep}
                canEdit={props.canEdit}
                onCycleStatus={() => props.onCycleDailyReportStatus(rep)}
                onOpenPhotoModal={() => props.onOpenDailyReportPhoto(rep)}
                onEdit={() => props.onEditDailyReport(rep)}
                onPreviewImage={props.onPreviewImage}
              />
            ))}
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
