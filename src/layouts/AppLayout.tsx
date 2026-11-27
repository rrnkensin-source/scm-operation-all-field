import type { ReactNode } from 'react';
import {
  Activity,
  AlarmClockCheck,
  BarChart3,
  Boxes,
  FileSpreadsheet,
  FileText,
  Home,
  LogOut,
  MapPin,
  Users,
  Wrench,
} from 'lucide-react';
import logoSinerco from '../assets/logo_sinerco.png';
import { OfflineBanner, PWAInstallButton } from '../components/PWAInstallButton';

export type MainTab =
  | 'BERANDA'
  | 'AKTIVITAS'
  | 'INVENTORY'
  | 'UNIT_STATUS'
  | 'POSISI'
  | 'LAPORAN'
  | 'TIM';

interface AppLayoutProps {
  activeTab: MainTab;
  onSelectTab: (tab: MainTab) => void;
  displayName: string;
  jobTitle: string;
  region?: string;
  workPlacement?: string;
  activeWoCount: number;
  inventoryItemCount?: number;
  lastSyncedAt?: string | null;
  onOpenWaReminder: () => void;
  onOpenSpreadsheetSettings?: () => void;
  onSignOutClick: () => void;
  children: ReactNode;
}

const NAV_ITEMS: Array<{
  id: MainTab;
  label: string;
  mobileLabel: string;
  icon: typeof Home;
}> = [
  { id: 'BERANDA', label: 'Beranda', mobileLabel: 'Beranda', icon: Home },
  { id: 'AKTIVITAS', label: 'Aktivitas', mobileLabel: 'Aktivitas', icon: Wrench },
  { id: 'INVENTORY', label: 'Inventory', mobileLabel: 'Inventory', icon: Boxes },
  { id: 'UNIT_STATUS', label: 'Status Unit', mobileLabel: 'Unit', icon: Activity },
  { id: 'POSISI', label: 'Posisi', mobileLabel: 'Posisi', icon: MapPin },
  { id: 'LAPORAN', label: 'Laporan', mobileLabel: 'Laporan', icon: FileText },
  { id: 'TIM', label: 'Tim', mobileLabel: 'Tim', icon: Users },
];

export function AppLayout({
  activeTab,
  onSelectTab,
  displayName,
  jobTitle,
  region,
  workPlacement,
  activeWoCount,
  inventoryItemCount = 0,
  lastSyncedAt,
  onOpenWaReminder,
  onOpenSpreadsheetSettings,
  onSignOutClick,
  children,
}: AppLayoutProps) {
  return (
    <div className="min-h-screen bg-gradient-to-b from-[#F1F6FD] to-[#E5EFFC]">
      {/* Offline banner */}
      <OfflineBanner />

      {/* Desktop Left Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-[#D5E2F4] bg-white/95 backdrop-blur-md lg:flex">
        <div className="border-b border-[#EBF2FC] p-5">
          <div className="inline-flex rounded-xl border border-[#D5E2F4] bg-white px-2.5 py-1.5 shadow-2xs">
            <img src={logoSinerco} alt="Logo Sinerco" className="h-7 w-auto object-contain" />
          </div>
          <p className="mt-3 text-xs font-extrabold tracking-wide text-[#1554B5]">
            SCM Operation &amp; EII Team
          </p>
          <p className="text-[11px] font-semibold text-[#0E9F8B]">All Field Operations</p>
        </div>

        <nav className="flex-1 space-y-1.5 overflow-y-auto p-3.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`flex w-full items-center justify-between rounded-2xl px-3.5 py-3 text-sm font-bold transition ${
                  active
                    ? 'bg-[#1554B5] text-white shadow-sm'
                    : 'text-[#526684] hover:bg-[#EAF2FF] hover:text-[#1554B5]'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-4 w-4" />
                  {item.label}
                </span>
                {item.id === 'AKTIVITAS' && activeWoCount > 0 && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                      active ? 'bg-white/20 text-white' : 'bg-[#EAF2FF] text-[#1554B5]'
                    }`}
                  >
                    {activeWoCount}
                  </span>
                )}
                {item.id === 'INVENTORY' && inventoryItemCount > 0 && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                      active ? 'bg-white/20 text-white' : 'bg-[#ECFDF5] text-[#059669]'
                    }`}
                  >
                    {inventoryItemCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="space-y-2 border-t border-[#EBF2FC] p-4">
          <PWAInstallButton compact className="w-full" />

          {onOpenSpreadsheetSettings && (
            <button
              type="button"
              onClick={onOpenSpreadsheetSettings}
              className="flex w-full items-center justify-between gap-2 rounded-xl border border-[#D6E6FF] bg-[#EAF2FF] px-3 py-2 text-xs font-bold text-[#1554B5] transition hover:bg-[#D6E6FF]"
            >
              <span className="flex items-center gap-2">
                <FileSpreadsheet className="h-4 w-4 shrink-0" />
                Google Sheets
              </span>
              {lastSyncedAt && (
                <span className="text-[10px] font-semibold text-[#0E9F8B]">{lastSyncedAt}</span>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={onOpenWaReminder}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-2.5 text-xs font-bold text-[#059669] transition hover:bg-[#D1FAE5]"
          >
            <AlarmClockCheck className="h-4 w-4" />
            Reminder WA 16:00
          </button>

          <div className="flex items-center justify-between gap-2 rounded-2xl bg-[#F1F6FD] p-3">
            <div className="min-w-0">
              <p className="truncate text-xs font-extrabold text-[#162742]">{displayName}</p>
              <p className="truncate text-[11px] font-semibold text-[#1554B5]">{jobTitle}</p>
              {workPlacement && (
                <p className="truncate text-[10px] font-semibold text-[#0E9F8B]">
                  Penempatan: {workPlacement}
                </p>
              )}
              {region && <p className="truncate text-[10px] text-[#526684]">Wilayah: {region}</p>}
            </div>
            <button
              type="button"
              onClick={onSignOutClick}
              title="Keluar akun"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-[#526684] shadow-2xs hover:bg-[#FFF1F2] hover:text-[#E11D48]"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="lg:pl-64">
        <main className="mx-auto max-w-6xl px-0 pb-24 sm:px-6 sm:pt-5 lg:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile / Tablet Bottom 7-Tab Navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-[#D5E2F4] bg-white/95 backdrop-blur-md lg:hidden">
        <div className="mx-auto grid max-w-2xl grid-cols-7">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className="flex flex-col items-center justify-center gap-0.5 px-0.5 py-2 text-[9.5px] font-bold transition sm:text-[11px]"
              >
                <span
                  className={`flex h-7 w-9 items-center justify-center rounded-full transition sm:w-12 ${
                    active ? 'bg-[#EAF2FF] text-[#1554B5]' : 'text-[#526684]'
                  }`}
                >
                  {item.id === 'LAPORAN' ? (
                    <BarChart3 className="h-4 w-4" />
                  ) : (
                    <Icon className="h-4 w-4" />
                  )}
                </span>
                <span className={`truncate ${active ? 'text-[#1554B5]' : 'text-[#526684]'}`}>
                  {item.mobileLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
