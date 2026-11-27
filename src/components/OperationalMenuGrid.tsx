import {
  Activity,
  AlarmClockCheck,
  AlertTriangle,
  BarChart3,
  Boxes,
  CheckSquare,
  ClipboardCheck,
  FileSpreadsheet,
  FileText,
  MapPin,
  Plus,
  Users,
  Wrench,
} from 'lucide-react';

interface OperationalMenuGridProps {
  totalPersonnelCount: number;
  dailyReportCount: number;
  inventoryItemCount?: number;
  unitStatusCount?: number;
  canExport?: boolean;
  canEditActivity?: boolean;
  onOpenDailyReportTab: () => void;
  onOpenDailyReportInput: () => void;
  onOpenInventoryTab: () => void;
  onOpenUnitStatusTab: () => void;
  onOpenWaReminder: () => void;
  onOpenPm: () => void;
  onOpenCm: () => void;
  onOpenBreakdown: () => void;
  onOpenMonitoring: () => void;
  onOpenWorkStatus: () => void;
  onOpenTeamRoster: () => void;
  onExportExcel: () => void;
  onExportPdf: () => void;
  onExportInventoryExcel: () => void;
  onExportInventoryPdf: () => void;
}

export function OperationalMenuGrid({
  totalPersonnelCount,
  dailyReportCount,
  inventoryItemCount = 0,
  unitStatusCount = 0,
  canExport = true,
  canEditActivity = true,
  onOpenDailyReportTab,
  onOpenDailyReportInput,
  onOpenInventoryTab,
  onOpenUnitStatusTab,
  onOpenWaReminder,
  onOpenPm,
  onOpenCm,
  onOpenBreakdown,
  onOpenMonitoring,
  onOpenWorkStatus,
  onOpenTeamRoster,
  onExportExcel,
  onExportPdf,
  onExportInventoryExcel,
  onExportInventoryPdf,
}: OperationalMenuGridProps) {
  const baseShortcuts = [
    {
      key: 'inventory',
      label: `Inventory (${inventoryItemCount})`,
      icon: Boxes,
      iconColor: 'text-[#0F2C59]',
      bgColor: 'bg-[#E6EFFC]',
      onClick: onOpenInventoryTab,
    },
    {
      key: 'unit_status',
      label: `Status Unit (${unitStatusCount})`,
      icon: Activity,
      iconColor: 'text-[#0E9F8B]',
      bgColor: 'bg-[#E6FAF6]',
      onClick: onOpenUnitStatusTab,
    },
    {
      key: 'pm',
      label: 'Preventive (PM)',
      icon: CheckSquare,
      iconColor: 'text-[#1554B5]',
      bgColor: 'bg-[#EAF2FF]',
      onClick: onOpenPm,
    },
    {
      key: 'cm',
      label: 'Corrective (CM)',
      icon: Wrench,
      iconColor: 'text-[#D97706]',
      bgColor: 'bg-[#FFFBEB]',
      onClick: onOpenCm,
    },
    {
      key: 'breakdown',
      label: 'Breakdown Report',
      icon: AlertTriangle,
      iconColor: 'text-[#E11D48]',
      bgColor: 'bg-[#FFF1F2]',
      onClick: onOpenBreakdown,
    },
    {
      key: 'monitoring',
      label: 'Monitoring Kerja',
      icon: BarChart3,
      iconColor: 'text-[#4F46E5]',
      bgColor: 'bg-[#EEF2FF]',
      onClick: onOpenMonitoring,
    },
    {
      key: 'posisi',
      label: 'Status Posisi Kerja',
      icon: MapPin,
      iconColor: 'text-[#059669]',
      bgColor: 'bg-[#ECFDF5]',
      onClick: onOpenWorkStatus,
    },
    {
      key: 'personel',
      label: `Personel Team (${totalPersonnelCount})`,
      icon: Users,
      iconColor: 'text-[#0891B2]',
      bgColor: 'bg-[#ECFEFF]',
      onClick: onOpenTeamRoster,
    },
  ];

  const exportShortcuts = canExport
    ? [
        {
          key: 'excel',
          label: 'Export Report Excel',
          icon: FileSpreadsheet,
          iconColor: 'text-[#059669]',
          bgColor: 'bg-[#ECFDF5]',
          onClick: onExportExcel,
        },
        {
          key: 'pdf',
          label: 'Export Report PDF',
          icon: FileText,
          iconColor: 'text-[#7C3AED]',
          bgColor: 'bg-[#F5F3FF]',
          onClick: onExportPdf,
        },
      ]
    : [];

  const shortcuts = [...baseShortcuts, ...exportShortcuts];

  return (
    <section>
      {/* Header row */}
      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-extrabold text-[#162742]">Menu Operasional</h3>
          <p className="text-[11px] text-[#526684]">Akses cepat operasional harian, Status Unit &amp; Inventory</p>
        </div>

        <button
          type="button"
          onClick={onOpenWaReminder}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-1.5 text-xs font-bold text-[#059669] transition hover:bg-[#D1FAE5]"
        >
          <AlarmClockCheck className="h-3.5 w-3.5" />
          WA 16:00
        </button>
      </div>

      {/* Spotlight Daily Work Report Gradient Card */}
      <div
        onClick={onOpenDailyReportTab}
        className="mb-3 flex cursor-pointer items-center justify-between gap-3 rounded-[20px] bg-gradient-to-r from-[#1554B5] via-[#2573E8] to-[#0E9F8B] px-4 py-3.5 text-white shadow-md transition hover:shadow-lg"
      >
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] border border-white/30 bg-white/20">
            <ClipboardCheck className="h-5 w-5 text-white" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-extrabold text-white">
              Daily Work Report ({dailyReportCount})
            </p>
            <p className="truncate text-xs text-[#DBEAFE]">
              Catat aktivitas harian, jam kerja, hasil &amp; dokumentasi lapangan
            </p>
          </div>
        </div>

        {canEditActivity && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenDailyReportInput();
            }}
            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-3.5 py-1.5 text-xs font-extrabold text-[#1554B5] shadow-xs transition hover:bg-[#EAF2FF]"
          >
            <Plus className="h-3.5 w-3.5" />
            Isi
          </button>
        )}
      </div>

      {/* Export Inventory Quick Card on Beranda (Management only) */}
      {canExport && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-[#BFD5F8] bg-gradient-to-r from-[#EEF5FF] via-white to-[#ECFDF5] px-4 py-3 shadow-xs">
          <div
            onClick={onOpenInventoryTab}
            className="flex min-w-0 flex-1 cursor-pointer items-center gap-3"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-[#0F2C59] text-white">
              <Boxes className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-extrabold text-[#162742] sm:text-sm">
                Export Inventory (Stock + In - Out = Sisa Stock)
              </p>
              <p className="truncate text-[11px] text-[#526684]">
                {inventoryItemCount} item tercatat • Rapi per Field &amp; Total Harga Keseluruhan
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onExportInventoryExcel}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#059669] px-3 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-emerald-700"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              <span>Export Inventory Excel</span>
            </button>
            <button
              type="button"
              onClick={onExportInventoryPdf}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#7C3AED] px-3 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-violet-700"
            >
              <FileText className="h-3.5 w-3.5" />
              <span>Export Inventory PDF</span>
            </button>
          </div>
        </div>
      )}

      {/* Operational Shortcuts */}
      <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
        {shortcuts.map((item) => {
          const IconComp = item.icon;
          return (
            <button
              key={item.key}
              type="button"
              onClick={item.onClick}
              className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-[#D5E2F4] bg-white/95 p-3.5 text-center shadow-xs transition hover:border-[#2573E8]/50 hover:bg-[#EAF2FF]/40 hover:shadow-sm"
            >
              <div
                className={`flex h-11 w-11 items-center justify-center rounded-[14px] ${item.bgColor} ${item.iconColor}`}
              >
                <IconComp className="h-5 w-5" />
              </div>
              <span className="text-xs font-bold leading-tight text-[#162742]">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
