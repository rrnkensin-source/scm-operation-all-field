import {
  DailyReportCategory,
  DailyReportStatus,
  ScmJobCategory,
  ScmJobStatus,
  UnitStatusState,
  WorkOrderCategory,
  WorkOrderStatus,
  WorkPositionStatus,
} from '../models/eiModels';

export function getWorkPositionStyle(status: WorkPositionStatus): {
  bg: string;
  text: string;
  border: string;
} {
  switch (status) {
    case WorkPositionStatus.KANTOR:
      return { bg: 'bg-[#ECFDF5]', text: 'text-[#059669]', border: 'border-[#A7F3D0]' };
    case WorkPositionStatus.WORKSHOP:
      return { bg: 'bg-[#EAF2FF]', text: 'text-[#1554B5]', border: 'border-[#D6E6FF]' };
    case WorkPositionStatus.LUAR_AREA_KERJA:
      return { bg: 'bg-[#FFFBEB]', text: 'text-[#D97706]', border: 'border-[#FDE68A]' };
    case WorkPositionStatus.DINAS_LUAR_KOTA:
      return { bg: 'bg-[#EEF2FF]', text: 'text-[#4F46E5]', border: 'border-[#C7D2FE]' };
    case WorkPositionStatus.CUTI:
      return { bg: 'bg-[#F5F3FF]', text: 'text-[#7C3AED]', border: 'border-[#DDD6FE]' };
    case WorkPositionStatus.SAKIT:
      return { bg: 'bg-[#FFF1F2]', text: 'text-[#E11D48]', border: 'border-[#FECDD3]' };
    case WorkPositionStatus.IZIN:
      return { bg: 'bg-[#FFFBEB]', text: 'text-[#D97706]', border: 'border-[#FDE68A]' };
  }
}

export function getWorkOrderCategoryStyle(category: WorkOrderCategory): {
  bg: string;
  text: string;
  border: string;
} {
  switch (category) {
    case WorkOrderCategory.PM:
      return { bg: 'bg-[#EAF2FF]', text: 'text-[#1554B5]', border: 'border-[#D6E6FF]' };
    case WorkOrderCategory.CM:
      return { bg: 'bg-[#FFFBEB]', text: 'text-[#D97706]', border: 'border-[#FDE68A]' };
    case WorkOrderCategory.BREAKDOWN:
      return { bg: 'bg-[#FFF1F2]', text: 'text-[#E11D48]', border: 'border-[#FECDD3]' };
    case WorkOrderCategory.PERSIAPAN:
      return { bg: 'bg-[#EEF2FF]', text: 'text-[#4F46E5]', border: 'border-[#C7D2FE]' };
    case WorkOrderCategory.PEMBELIAN:
      return { bg: 'bg-[#F5F3FF]', text: 'text-[#7C3AED]', border: 'border-[#DDD6FE]' };
    case WorkOrderCategory.FUNCTION_TEST:
      return { bg: 'bg-[#ECFDF5]', text: 'text-[#059669]', border: 'border-[#A7F3D0]' };
    case WorkOrderCategory.INSTALASI:
      return { bg: 'bg-[#ECFEFF]', text: 'text-[#0891B2]', border: 'border-[#A5F3FC]' };
    case WorkOrderCategory.MEETING:
      return { bg: 'bg-[#EBF2FC]', text: 'text-[#2B5B9E]', border: 'border-[#D5E2F4]' };
    case WorkOrderCategory.IZIN_KERJA:
      return { bg: 'bg-[#FEF3C7]', text: 'text-[#B45309]', border: 'border-[#FDE68A]' };
    case WorkOrderCategory.OTHER:
      return { bg: 'bg-slate-100', text: 'text-slate-700', border: 'border-slate-300' };
  }
}

export function getWorkOrderStatusStyle(status: WorkOrderStatus): {
  bg: string;
  text: string;
} {
  switch (status) {
    case WorkOrderStatus.DONE:
      return { bg: 'bg-[#ECFDF5]', text: 'text-[#059669]' };
    case WorkOrderStatus.IN_PROGRESS:
      return { bg: 'bg-[#EAF2FF]', text: 'text-[#1554B5]' };
    case WorkOrderStatus.OPEN:
      return { bg: 'bg-[#EBF2FC]', text: 'text-[#4B6488]' };
  }
}

export function getScmCategoryStyle(category: ScmJobCategory): {
  bg: string;
  text: string;
  border: string;
} {
  switch (category) {
    case ScmJobCategory.PURCHASE_REQUEST:
      return { bg: 'bg-[#EAF2FF]', text: 'text-[#1554B5]', border: 'border-[#D6E6FF]' };
    case ScmJobCategory.PENGIRIMAN_BARANG:
      return { bg: 'bg-[#ECFDF5]', text: 'text-[#059669]', border: 'border-[#A7F3D0]' };
    case ScmJobCategory.PENERIMAAN_MATERIAL:
      return { bg: 'bg-[#F5F3FF]', text: 'text-[#7C3AED]', border: 'border-[#DDD6FE]' };
    case ScmJobCategory.WAREHOUSE_LOGISTIK:
      return { bg: 'bg-[#FFFBEB]', text: 'text-[#D97706]', border: 'border-[#FDE68A]' };
    case ScmJobCategory.MOB:
      return { bg: 'bg-[#ECFEFF]', text: 'text-[#0891B2]', border: 'border-[#A5F3FC]' };
    case ScmJobCategory.DEMOB:
      return { bg: 'bg-[#FFF1F2]', text: 'text-[#E11D48]', border: 'border-[#FECDD3]' };
    case ScmJobCategory.PLAN:
      return { bg: 'bg-[#EEF2FF]', text: 'text-[#4F46E5]', border: 'border-[#C7D2FE]' };
    case ScmJobCategory.FORECAST:
      return { bg: 'bg-[#FFFBEB]', text: 'text-[#D97706]', border: 'border-[#FDE68A]' };
    case ScmJobCategory.MEETING:
      return { bg: 'bg-[#EBF2FC]', text: 'text-[#2B5B9E]', border: 'border-[#D5E2F4]' };
    case ScmJobCategory.OTHER:
      return { bg: 'bg-slate-100', text: 'text-slate-700', border: 'border-slate-300' };
    case ScmJobCategory.INSTALASI:
      return { bg: 'bg-[#ECFEFF]', text: 'text-[#0891B2]', border: 'border-[#A5F3FC]' };
    case ScmJobCategory.IZIN_KERJA:
      return { bg: 'bg-[#FEF3C7]', text: 'text-[#B45309]', border: 'border-[#FDE68A]' };
    case ScmJobCategory.LIFTING:
      return { bg: 'bg-[#FFF1F2]', text: 'text-[#BE123C]', border: 'border-[#FECDD3]' };
    case ScmJobCategory.DOKUMEN:
      return { bg: 'bg-[#EEF2FF]', text: 'text-[#4338CA]', border: 'border-[#C7D2FE]' };
  }
}

export function getScmStatusStyle(status: ScmJobStatus): {
  bg: string;
  text: string;
} {
  switch (status) {
    case ScmJobStatus.SELESAI:
      return { bg: 'bg-[#ECFDF5]', text: 'text-[#059669]' };
    case ScmJobStatus.PROSES:
      return { bg: 'bg-[#EAF2FF]', text: 'text-[#1554B5]' };
    case ScmJobStatus.OPEN:
      return { bg: 'bg-[#EBF2FC]', text: 'text-[#4B6488]' };
  }
}

export function getDailyCategoryStyle(category: DailyReportCategory): {
  bg: string;
  text: string;
  border: string;
} {
  switch (category) {
    case DailyReportCategory.DAILY_INSPECTION:
      return { bg: 'bg-[#EAF2FF]', text: 'text-[#1554B5]', border: 'border-[#D6E6FF]' };
    case DailyReportCategory.PREVENTIVE_MAINTENANCE:
      return { bg: 'bg-[#ECFDF5]', text: 'text-[#059669]', border: 'border-[#A7F3D0]' };
    case DailyReportCategory.CORRECTIVE_MAINTENANCE:
      return { bg: 'bg-[#FFFBEB]', text: 'text-[#D97706]', border: 'border-[#FDE68A]' };
    case DailyReportCategory.BREAKDOWN:
      return { bg: 'bg-[#FFF1F2]', text: 'text-[#E11D48]', border: 'border-[#FECDD3]' };
    case DailyReportCategory.CALIBRATION:
      return { bg: 'bg-[#EEF2FF]', text: 'text-[#4F46E5]', border: 'border-[#C7D2FE]' };
    case DailyReportCategory.TROUBLESHOOTING:
      return { bg: 'bg-[#ECFEFF]', text: 'text-[#0891B2]', border: 'border-[#A5F3FC]' };
    case DailyReportCategory.INSTALLATION:
      return { bg: 'bg-[#F5F3FF]', text: 'text-[#7C3AED]', border: 'border-[#DDD6FE]' };
    case DailyReportCategory.MODIFICATION:
      return { bg: 'bg-[#FFFBEB]', text: 'text-[#D97706]', border: 'border-[#FDE68A]' };
    case DailyReportCategory.MEETING:
      return { bg: 'bg-[#EBF2FC]', text: 'text-[#2B5B9E]', border: 'border-[#D5E2F4]' };
    case DailyReportCategory.IZIN_KERJA:
      return { bg: 'bg-[#FEF3C7]', text: 'text-[#B45309]', border: 'border-[#FDE68A]' };
    case DailyReportCategory.PENGIRIMAN:
      return { bg: 'bg-[#ECFDF5]', text: 'text-[#047857]', border: 'border-[#A7F3D0]' };
    case DailyReportCategory.PURCHASE_REQUEST:
      return { bg: 'bg-[#EAF2FF]', text: 'text-[#1D4ED8]', border: 'border-[#BFDBFE]' };
    case DailyReportCategory.OTHER_ACTIVITY:
      return { bg: 'bg-[#EBF2FC]', text: 'text-[#2B5B9E]', border: 'border-[#D5E2F4]' };
  }
}

export function getDailyStatusStyle(status: DailyReportStatus): {
  bg: string;
  text: string;
} {
  switch (status) {
    case DailyReportStatus.SELESAI:
      return { bg: 'bg-[#ECFDF5]', text: 'text-[#059669]' };
    case DailyReportStatus.PROSES:
      return { bg: 'bg-[#EAF2FF]', text: 'text-[#1554B5]' };
    case DailyReportStatus.OPEN:
      return { bg: 'bg-[#EBF2FC]', text: 'text-[#4B6488]' };
  }
}

export function getUnitStatusStyle(status: UnitStatusState): {
  bg: string;
  text: string;
  border: string;
} {
  switch (status) {
    case UnitStatusState.RUNNING:
      return { bg: 'bg-[#ECFDF5]', text: 'text-[#059669]', border: 'border-[#A7F3D0]' };
    case UnitStatusState.SHUTDOWN:
      return { bg: 'bg-[#FFF1F2]', text: 'text-[#E11D48]', border: 'border-[#FECDD3]' };
    case UnitStatusState.STANDBY:
      return { bg: 'bg-[#FFFBEB]', text: 'text-[#D97706]', border: 'border-[#FDE68A]' };
  }
}
