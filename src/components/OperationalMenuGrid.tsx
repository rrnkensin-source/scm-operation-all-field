import {
  Activity,
  AlarmClockCheck,
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  BellRing,
  Boxes,
  CheckSquare,
  FileSpreadsheet,
  FileText,
  MapPin,
  Users,
  Wrench,
} from 'lucide-react';

interface OperationalMenuGridProps {
  totalPersonnelCount: number;
  inventoryItemCount?: number;
  unitStatusCount?: number;
  openNotesCount?: number;
  canExport?: boolean;
  canEditInventory?: boolean;
  onOpenInventoryInInput: () => void;
  onOpenInventoryOutInput: () => void;
  onOpenInventoryTab: () => void;
  onOpenUnitStatusTab: () => void;
  onOpenWaReminder: () => void;
  onOpenPersonnelNotes: () => void;
  onOpenPm: () => void;
  onOpenCm: () => void;
  onOpenBreakdown: () => void;
  onOpenMonitoring: () => void;
  onOpenWorkStatus: () => void;
  onOpenTeamRoster: () => void;
  onExportExcel: () => void;
  onExportPdf: () => void;
}

export function OperationalMenuGrid({
  totalPersonnelCount,
  inventoryItemCount = 0,
  unitStatusCount = 0,
  openNotesCount = 0,
  canExport = true,
  canEditInventory = true,
  onOpenInventoryInInput,
  onOpenInventoryOutInput,
  onOpenInventoryTab,
  onOpenUnitStatusTab,
  onOpenWaReminder,
  onOpenPersonnelNotes,
  onOpenPm,
  onOpenCm,
  onOpenBreakdown,
  onOpenMonitoring,
  onOpenWorkStatus,
  onOpenTeamRoster,
  onExportExcel,
  onExportPdf,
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
      key: 'notes',
      label: openNotesCount > 0 ? `Catatan Tim (${openNotesCount})` : 'Catatan Personil',
      icon: BellRing,
      iconColor: 'text-[#E11D48]',
      bgColor: 'bg-[#FFF1F2]',
      onClick: onOpenPersonnelNotes,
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
          <p className="text-[11px] text-[#526684]">
            Input cepat barang masuk/keluar, status unit, &amp; koordinasi tim
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenWaReminder}
          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-1.5 text-xs font-bold text-[#059669] transition hover:bg-[#D1FAE5]"
        >
          <AlarmClockCheck className="h-3.5 w-3.5" />
          WA 16:00
        </button>
      </div>

      {/* Prominent Quick Action: Input Barang Masuk (IN) & Input Barang Keluar (OUT) */}
      <div className="mb-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <button
          type="button"
          onClick={canEditInventory ? onOpenInventoryInInput : onOpenInventoryTab}
          className="flex min-h-[60px] items-center justify-between gap-3 rounded-[20px] border border-[#A7F3D0] bg-gradient-to-r from-[#059669] to-[#0E9F8B] px-4 py-3 text-left text-white shadow-sm transition hover:shadow-md"
        >
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/20">
              <ArrowDownLeft className="h-5 w-5 text-white" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-extrabold">Input Barang Masuk (IN)</p>
              <p className="truncate text-[11px] text-emerald-50">
                Catat penerimaan multi-barang &amp; scan QR/Barcode
              </p>
            </div>
          </div>
          <span className="shrink-0 whitespace-nowrap rounded-full bg-white px-3 py-1 text-[11px] font-extrabold text-[#059669]">
            + IN
          </span>
        </button>

        <button
          type="button"
          onClick={canEditInventory ? onOpenInventoryOutInput : onOpenInventoryTab}
          className="flex min-h-[60px] items-center justify-between gap-3 rounded-[20px] border border-[#BFD5F8] bg-gradient-to-r from-[#1554B5] to-[#2573E8] px-4 py-3 text-left text-white shadow-sm transition hover:shadow-md"
        >
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/20">
              <ArrowUpRight className="h-5 w-5 text-white" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-extrabold">Input Barang Keluar (OUT)</p>
              <p className="truncate text-[11px] text-blue-50">
                Keluarkan barang ke 1 atau beberapa tujuan (MP)
              </p>
            </div>
          </div>
          <span className="shrink-0 whitespace-nowrap rounded-full bg-white px-3 py-1 text-[11px] font-extrabold text-[#1554B5]">
            - OUT
          </span>
        </button>
      </div>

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
