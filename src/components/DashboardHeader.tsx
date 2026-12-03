import {
  AlarmClockCheck,
  Bell,
  ChevronRight,
  FileSpreadsheet,
  LogOut,
  MapPin,
  Wrench,
} from 'lucide-react';
import logoSinerco from '../assets/logo_sinerco.png';
import { EiSeedDefaults, WorkPositionStatus } from '../models/eiModels';
import { PWAInstallButton } from './PWAInstallButton';
import { getWorkPositionStyle } from './StatusStyles';

interface DashboardHeaderProps {
  displayName?: string | null;
  jobTitle?: string | null;
  region?: string | null;
  workPlacement?: string | null;
  currentWorkStatus: WorkPositionStatus;
  currentWorkNote: string;
  activeWoCount: number;
  openNotesCount?: number;
  onNotificationClick: () => void;
  onWhatsAppReminderClick: () => void;
  onSpreadsheetClick?: () => void;
  onSignOutClick: () => void;
  onWorkStatusCardClick: () => void;
  onWorkOrderCardClick: () => void;
}

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour >= 4 && hour <= 10) return 'Halo, Selamat Pagi';
  if (hour >= 11 && hour <= 14) return 'Halo, Selamat Siang';
  if (hour >= 15 && hour <= 17) return 'Halo, Selamat Sore';
  return 'Halo, Selamat Malam';
}

function computeInitials(name: string): string {
  const words = name
    .trim()
    .replace(/[()]/g, ' ')
    .split(/\s+/)
    .filter((w) => /[a-zA-Z0-9]/.test(w));
  if (words.length === 0) return 'EI';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

export function DashboardHeaderWithCards({
  displayName,
  jobTitle,
  region,
  workPlacement,
  currentWorkStatus,
  currentWorkNote,
  activeWoCount,
  openNotesCount = 0,
  onNotificationClick,
  onWhatsAppReminderClick,
  onSpreadsheetClick,
  onSignOutClick,
  onWorkStatusCardClick,
  onWorkOrderCardClick,
}: DashboardHeaderProps) {
  const greeting = getTimeGreeting();
  const userName = displayName?.trim() || EiSeedDefaults.SUPERVISOR_NAME;
  const savedJob = jobTitle?.trim() || EiSeedDefaults.DEFAULT_JOB_TITLE;
  const savedRegion = region?.trim() || EiSeedDefaults.DEFAULT_REGION;
  const savedPlacement = workPlacement?.trim();
  const subtitle = `${savedJob}${savedPlacement ? ` • Penempatan ${savedPlacement}` : ''} • Wilayah ${savedRegion}`;
  const initials = computeInitials(userName);

  const statusStyle = getWorkPositionStyle(currentWorkStatus);
  const statusDisplayValue = currentWorkNote.trim()
    ? `${currentWorkStatus} • ${currentWorkNote}`
    : currentWorkStatus;

  return (
    <div className="relative mb-6">
      {/* Cobalt -> Bright -> Sinerco Teal Gradient Hero */}
      <div className="relative overflow-hidden rounded-b-[28px] bg-gradient-to-br from-[#1554B5] via-[#2573E8] to-[#0E9F8B] px-5 pt-5 pb-16 text-white shadow-lg sm:rounded-[28px] sm:px-7">
        {/* Precision engineering subtle geometry circles */}
        <div className="pointer-events-none absolute -top-16 -right-12 h-56 w-56 rounded-full bg-white/10" />
        <div className="pointer-events-none absolute -bottom-16 left-6 h-36 w-36 rounded-full bg-white/5" />

        {/* Top Bar: Logo Sinerco + Team Pill + Installer + Sheets + WA 16:00 */}
        <div className="relative flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="rounded-xl bg-white px-2.5 py-1 shadow-sm">
              <img
                src={logoSinerco}
                alt="Logo Sinerco"
                className="h-6 w-auto object-contain"
              />
            </div>
            <span className="rounded-full border border-white/25 bg-white/15 px-3 py-1 text-[11px] font-bold tracking-wide text-white">
              SCM Operation &amp; EII Team • All Field
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <PWAInstallButton compact className="lg:hidden" />
            {onSpreadsheetClick && (
              <button
                type="button"
                onClick={onSpreadsheetClick}
                title="Pengaturan Database Google Sheets"
                className="inline-flex items-center gap-1.5 rounded-full border border-white/30 bg-white/15 px-3 py-1.5 text-[11px] font-bold text-white transition hover:bg-white/25 lg:hidden"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                Sheets
              </button>
            )}
            <button
              type="button"
              onClick={onWhatsAppReminderClick}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#34D399]/60 bg-[#34D399]/25 px-3 py-1.5 text-[11px] font-bold text-white transition hover:bg-[#34D399]/35"
            >
              <AlarmClockCheck className="h-3.5 w-3.5" />
              16:00 WA
            </button>
          </div>
        </div>

        {/* User Info & Action Buttons */}
        <div className="relative mt-5 flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-[#BFDBFE]">{greeting}</p>
            <h1 className="mt-0.5 truncate text-xl font-extrabold tracking-tight text-white sm:text-2xl">
              {userName}
            </h1>
            <p className="mt-0.5 truncate text-xs text-[#DBEAFE]">{subtitle}</p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onNotificationClick}
              title="Catatan & Notifikasi Antar Personil"
              className="relative flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-white/15 text-white transition hover:bg-white/25"
            >
              <Bell className="h-4 w-4" />
              {openNotesCount > 0 && (
                <span className="absolute -top-1 -right-1 flex min-w-[18px] items-center justify-center rounded-full border-2 border-[#2573E8] bg-[#E11D48] px-1 text-[9px] leading-none font-extrabold text-white tabular-nums">
                  {openNotesCount > 99 ? '99+' : openNotesCount}
                </span>
              )}
            </button>

            <div
              className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-white/70 bg-white/25 text-xs font-extrabold text-white"
              title={userName}
            >
              {initials}
            </div>

            <button
              type="button"
              onClick={onSignOutClick}
              title="Keluar akun"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-white/15 text-white transition hover:bg-[#E11D48]/80"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Overlapping 2 Elevated Status Cards */}
      <div className="relative z-10 -mt-10 grid grid-cols-1 gap-3 px-4 sm:grid-cols-2 sm:px-6">
        <button
          type="button"
          onClick={onWorkStatusCardClick}
          className="flex items-center gap-3 rounded-[20px] border border-[#D5E2F4] bg-white/95 p-3.5 text-left shadow-md transition hover:border-[#2573E8]"
        >
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-[13px] ${statusStyle.bg} ${statusStyle.text}`}
          >
            <MapPin className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-medium text-[#526684]">Status Posisi Kerja</p>
            <p className={`truncate text-sm font-extrabold ${statusStyle.text}`}>
              {statusDisplayValue}
            </p>
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-[#7D90AC]" />
        </button>

        <button
          type="button"
          onClick={onWorkOrderCardClick}
          className="flex items-center gap-3 rounded-[20px] border border-[#D5E2F4] bg-white/95 p-3.5 text-left shadow-md transition hover:border-[#2573E8]"
        >
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[13px] bg-[#EAF2FF] text-[#1554B5]">
            <Wrench className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-medium text-[#526684]">WO Aktif</p>
            <p className="truncate text-sm font-extrabold text-[#1554B5]">
              {activeWoCount} Pekerjaan
            </p>
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-[#7D90AC]" />
        </button>
      </div>
    </div>
  );
}
