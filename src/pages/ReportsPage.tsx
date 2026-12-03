import { useMemo, useState } from 'react';
import {
  Boxes,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Download,
  FileSpreadsheet,
  FileText,
  Filter,
  Lock,
  RotateCcw,
  Square,
} from 'lucide-react';
import {
  computeInventoryStockSummaries,
  formatAtUnitPrice,
  formatDailyTimeRange,
  formatDisplayDate,
  formatRupiah,
  formatTotalCalc,
  isAllPlacementValue,
  parseWorkPlacementList,
  sanitizePersonNameOnly,
  sortInventoryFields,
  type BriefingNotice,
  type DailyWorkReport,
  type InventoryField,
  type InventoryItem,
  type InventoryTransaction,
  type ScmJob,
  type TeamMember,
  type WorkOrder,
} from '../models/eiModels';
import {
  filterActivityReportsForExport,
  filterInventoryForExport,
  type ReportEntityMatchMode,
} from '../utils/reportFilters';

const REPORTS_PAGE_SIZE_OPTIONS = [5, 10, 15, 25, 50, 100];

function toggleMultiValue(list: string[], value: string): string[] {
  const target = value.trim().toLowerCase();
  const exists = list.some((item) => item.trim().toLowerCase() === target);
  if (exists) {
    return list.filter((item) => item.trim().toLowerCase() !== target);
  }
  return [...list, value];
}

interface TablePaginationBarProps {
  total: number;
  page: number;
  pageSize: number;
  onPageChange: (next: number) => void;
  onPageSizeChange: (nextSize: number) => void;
}

function TablePaginationBar({
  total,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
}: TablePaginationBarProps) {
  if (total === 0) return null;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * pageSize;
  const end = Math.min(start + pageSize, total);

  return (
    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#526684]">
      <span>
        Menampilkan{' '}
        <strong className="text-[#162742]">
          {start + 1}–{end}
        </strong>{' '}
        dari <strong className="text-[#162742]">{total}</strong> baris
      </span>
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-1.5">
          <span>Tampilkan:</span>
          <select
            value={pageSize}
            onChange={(e) => {
              onPageSizeChange(Number(e.target.value) || 5);
              onPageChange(1);
            }}
            className="rounded-lg border border-[#D5E2F4] bg-[#F8FAFD] px-2 py-1 font-bold text-[#162742] focus:border-[#1554B5] focus:outline-none"
          >
            {REPORTS_PAGE_SIZE_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </label>
        <div className="inline-flex items-center gap-1">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => onPageChange(Math.max(1, safePage - 1))}
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#D5E2F4] bg-white text-[#162742] hover:bg-[#EAF2FF] disabled:opacity-40"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <span className="px-1.5 font-bold text-[#1554B5]">
            {safePage} / {totalPages}
          </span>
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => onPageChange(Math.min(totalPages, safePage + 1))}
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#D5E2F4] bg-white text-[#162742] hover:bg-[#EAF2FF] disabled:opacity-40"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

interface ReportsPageProps {
  workOrders: WorkOrder[];
  scmJobs: ScmJob[];
  dailyWorkReports: DailyWorkReport[];
  briefings: BriefingNotice[];
  teamMembers?: TeamMember[];
  placementOptions?: string[];
  inventoryFields: InventoryField[];
  inventoryItems: InventoryItem[];
  inventoryTransactions: InventoryTransaction[];
  canExport?: boolean;
  restrictedPlacement?: string | null;
  allowedPlacements?: string[] | null;
  onExportExcel: (filtered?: {
    workOrders: WorkOrder[];
    scmJobs: ScmJob[];
    dailyWorkReports: DailyWorkReport[];
    filterLabel?: string;
  }) => void;
  onExportPdf: (filtered?: {
    workOrders: WorkOrder[];
    scmJobs: ScmJob[];
    dailyWorkReports: DailyWorkReport[];
    filterLabel?: string;
  }) => void;
  onExportInventoryExcel: (
    filteredItems?: InventoryItem[],
    filteredTxs?: InventoryTransaction[],
    fieldLabel?: string
  ) => void;
  onExportInventoryPdf: (
    filteredItems?: InventoryItem[],
    filteredTxs?: InventoryTransaction[],
    fieldLabel?: string
  ) => void;
}

export function ReportsPage({
  workOrders,
  scmJobs,
  dailyWorkReports,
  briefings,
  teamMembers = [],
  placementOptions = [],
  inventoryFields,
  inventoryItems,
  inventoryTransactions,
  canExport = true,
  restrictedPlacement = null,
  allowedPlacements = null,
  onExportExcel,
  onExportPdf,
  onExportInventoryExcel,
  onExportInventoryPdf,
}: ReportsPageProps) {
  const [selectedPlacements, setSelectedPlacements] = useState<string[]>(() =>
    restrictedPlacement?.trim() ? [restrictedPlacement.trim()] : []
  );
  const [selectedLocations, setSelectedLocations] = useState<string[]>([]);
  const [selectedTechs, setSelectedTechs] = useState<string[]>([]);
  const [filterDate, setFilterDate] = useState('');
  const [filterStatus, setFilterStatus] = useState<'' | 'Open' | 'In Progress' | 'Done'>('');
  const [entityMatchMode, setEntityMatchMode] = useState<ReportEntityMatchMode>('AND');

  const [selectedInvFields, setSelectedInvFields] = useState<string[]>(() =>
    restrictedPlacement?.trim() ? [restrictedPlacement.trim()] : []
  );
  const [selectedInvDestinations, setSelectedInvDestinations] = useState<string[]>([]);
  const [selectedInvPics, setSelectedInvPics] = useState<string[]>([]);

  const [woPage, setWoPage] = useState(1);
  const [woPageSize, setWoPageSize] = useState(5);
  const [dwrPage, setDwrPage] = useState(1);
  const [dwrPageSize, setDwrPageSize] = useState(5);
  const [scmPage, setScmPage] = useState(1);
  const [scmPageSize, setScmPageSize] = useState(5);
  const [invPage, setInvPage] = useState(1);
  const [invPageSize, setInvPageSize] = useState(5);

  const resetActivityPages = () => {
    setWoPage(1);
    setDwrPage(1);
    setScmPage(1);
  };

  const allPlacements = useMemo(() => {
    const map = new Map<string, string>();
    const addToken = (raw?: string | null) => {
      for (const part of parseWorkPlacementList(raw)) {
        const key = part.trim().toLowerCase();
        if (!key || isAllPlacementValue(key)) continue;
        if (!map.has(key)) map.set(key, part.trim());
      }
    };
    placementOptions.forEach(addToken);
    teamMembers.forEach((m) => addToken(m.workPlacement));
    workOrders.forEach((w) => addToken(w.workPlacement));
    dailyWorkReports.forEach((r) => {
      addToken(r.workPlacement);
      addToken(r.inventoryFieldName);
    });
    scmJobs.forEach((j) => addToken(j.workPlacement));

    let list = Array.from(map.values());
    if (allowedPlacements && allowedPlacements.length > 0) {
      const allowedSet = new Set(allowedPlacements.map((p) => p.trim().toLowerCase()));
      list = list.filter((p) => allowedSet.has(p.trim().toLowerCase()));
    }
    return list.sort((a, b) => a.localeCompare(b, 'id', { sensitivity: 'base' }));
  }, [placementOptions, teamMembers, workOrders, dailyWorkReports, scmJobs, allowedPlacements]);

  const allLocations = useMemo(() => {
    const map = new Map<string, string>();
    const addLoc = (raw?: string | null) => {
      const clean = (raw || '').trim();
      if (!clean || clean === '-') return;
      const key = clean.toLowerCase();
      if (!map.has(key)) map.set(key, clean);
    };
    dailyWorkReports.forEach((r) => {
      addLoc(r.workLocation);
      addLoc(r.inventoryFieldName);
      addLoc(r.inventoryDestination);
    });
    scmJobs.forEach((j) => addLoc(j.destinationOrVendor));
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b, 'id', { sensitivity: 'base' }));
  }, [dailyWorkReports, scmJobs]);

  const allTechs = useMemo(() => {
    const map = new Map<string, string>();
    const addTech = (raw?: string | null) => {
      const n = sanitizePersonNameOnly(raw || '');
      if (!n || n === '-') return;
      const key = n.toLowerCase();
      if (!map.has(key)) map.set(key, n);
    };
    teamMembers.forEach((m) => addTech(m.name));
    workOrders.forEach((w) => addTech(w.technician));
    dailyWorkReports.forEach((r) => addTech(r.technicianName));
    scmJobs.forEach((j) => addTech(j.picName));
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b, 'id', { sensitivity: 'base' }));
  }, [teamMembers, workOrders, dailyWorkReports, scmJobs]);

  const allDates = useMemo(() => {
    const s = new Set<string>();
    workOrders.forEach((w) => w.reportDate && s.add(formatDisplayDate(w.reportDate)));
    dailyWorkReports.forEach((r) => r.workDate && s.add(formatDisplayDate(r.workDate)));
    scmJobs.forEach((j) => j.jobDate && s.add(formatDisplayDate(j.jobDate)));
    return Array.from(s);
  }, [workOrders, dailyWorkReports, scmJobs]);

  const effectivePlacements = restrictedPlacement?.trim()
    ? [restrictedPlacement.trim()]
    : selectedPlacements;

  const activityFilterResult = useMemo(
    () =>
      filterActivityReportsForExport({
        workOrders,
        dailyWorkReports,
        scmJobs,
        teamMembers,
        criteria: {
          placements: effectivePlacements,
          locations: selectedLocations,
          technicians: selectedTechs,
          dates: filterDate ? [filterDate] : [],
          statuses: filterStatus ? [filterStatus] : [],
          entityMatchMode,
        },
      }),
    [
      workOrders,
      dailyWorkReports,
      scmJobs,
      teamMembers,
      effectivePlacements,
      selectedLocations,
      selectedTechs,
      filterDate,
      filterStatus,
      entityMatchMode,
    ]
  );

  const filteredWo = activityFilterResult.workOrders;
  const filteredDwr = activityFilterResult.dailyWorkReports;
  const filteredScm = activityFilterResult.scmJobs;

  const activeEntityGroupCount =
    (effectivePlacements.length > 0 ? 1 : 0) +
    (selectedLocations.length > 0 ? 1 : 0) +
    (selectedTechs.length > 0 ? 1 : 0);

  const sortedInvFields = useMemo(() => {
    const base = sortInventoryFields(inventoryFields);
    if (allowedPlacements && allowedPlacements.length > 0) {
      const allowedSet = new Set(allowedPlacements.map((p) => p.trim().toLowerCase()));
      return base.filter((f) => allowedSet.has(f.name.trim().toLowerCase()));
    }
    return base;
  }, [inventoryFields, allowedPlacements]);

  const allInvDestinations = useMemo(() => {
    const map = new Map<string, string>();
    inventoryTransactions.forEach((tx) => {
      const clean = (tx.destination || '').trim();
      if (!clean || clean === '-') return;
      const key = clean.toLowerCase();
      if (!map.has(key)) map.set(key, clean);
    });
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b, 'id', { sensitivity: 'base' }));
  }, [inventoryTransactions]);

  const allInvPics = useMemo(() => {
    const map = new Map<string, string>();
    inventoryTransactions.forEach((tx) => {
      const clean = sanitizePersonNameOnly(tx.picName || '');
      if (!clean || clean === '-') return;
      const key = clean.toLowerCase();
      if (!map.has(key)) map.set(key, clean);
    });
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b, 'id', { sensitivity: 'base' }));
  }, [inventoryTransactions]);

  const effectiveInvPlacements = useMemo(() => {
    if (restrictedPlacement?.trim()) return [restrictedPlacement.trim()];
    if (selectedInvFields.length > 0) return selectedInvFields;
    if (allowedPlacements && allowedPlacements.length > 0) return allowedPlacements;
    return [];
  }, [restrictedPlacement, selectedInvFields, allowedPlacements]);

  const invFilterResult = useMemo(
    () =>
      filterInventoryForExport({
        items: inventoryItems,
        transactions: inventoryTransactions,
        criteria: {
          placements: effectiveInvPlacements,
          destinations: selectedInvDestinations,
          pics: selectedInvPics,
        },
      }),
    [inventoryItems, inventoryTransactions, effectiveInvPlacements, selectedInvDestinations, selectedInvPics]
  );

  const filteredInvItems = invFilterResult.items;
  const filteredInvTxs = invFilterResult.transactions;

  const inventorySummaries = useMemo(
    () => computeInventoryStockSummaries(filteredInvItems, filteredInvTxs),
    [filteredInvItems, filteredInvTxs]
  );

  const totalInventorySisaValue = useMemo(
    () => inventorySummaries.reduce((acc, row) => acc + row.sisaTotalValue, 0),
    [inventorySummaries]
  );

  const pagedWo = useMemo(() => {
    const totalPages = Math.max(1, Math.ceil(filteredWo.length / woPageSize));
    const safePage = Math.min(woPage, totalPages);
    const start = (safePage - 1) * woPageSize;
    return filteredWo.slice(start, start + woPageSize);
  }, [filteredWo, woPage, woPageSize]);

  const pagedDwr = useMemo(() => {
    const totalPages = Math.max(1, Math.ceil(filteredDwr.length / dwrPageSize));
    const safePage = Math.min(dwrPage, totalPages);
    const start = (safePage - 1) * dwrPageSize;
    return filteredDwr.slice(start, start + dwrPageSize);
  }, [filteredDwr, dwrPage, dwrPageSize]);

  const pagedScm = useMemo(() => {
    const totalPages = Math.max(1, Math.ceil(filteredScm.length / scmPageSize));
    const safePage = Math.min(scmPage, totalPages);
    const start = (safePage - 1) * scmPageSize;
    return filteredScm.slice(start, start + scmPageSize);
  }, [filteredScm, scmPage, scmPageSize]);

  const pagedInv = useMemo(() => {
    const totalPages = Math.max(1, Math.ceil(inventorySummaries.length / invPageSize));
    const safePage = Math.min(invPage, totalPages);
    const start = (safePage - 1) * invPageSize;
    return inventorySummaries.slice(start, start + invPageSize);
  }, [inventorySummaries, invPage, invPageSize]);

  const hasFilter = activityFilterResult.hasActiveFilter;
  const invScopeLabel = invFilterResult.filterSummaryLabel || 'Semua Field';
  const hasInvSubFilter =
    selectedInvFields.length > 0 ||
    selectedInvDestinations.length > 0 ||
    selectedInvPics.length > 0;

  return (
    <div className="space-y-5 pb-8">
      {/* Banner */}
      <div className="rounded-b-[24px] bg-gradient-to-r from-[#1554B5] via-[#2573E8] to-[#0E9F8B] px-5 py-5 text-white shadow-md sm:rounded-[24px]">
        <h2 className="text-xl font-extrabold">Rekap Laporan Departemen &amp; Inventory</h2>
        <p className="text-xs text-[#DBEAFE]">
          Rekap {filteredWo.length} EII, {filteredScm.length} SCM, {filteredDwr.length} Harian,{' '}
          {briefings.length} Briefing &amp; {inventorySummaries.length} Item Inventory
        </p>
      </div>

      {!canExport && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-800">
          <Lock className="h-4 w-4 shrink-0" />
          <span>
            Fitur Export Excel &amp; PDF khusus untuk Supervisor, Ass. Manager, Manager, Senior Manager, Direktur, dan General Manager. Anda tetap dapat meninjau tabel rekap di bawah.
          </span>
        </div>
      )}

      {/* Filter Bar — Multi-Select Penempatan, Lokasi/Tujuan, Teknisi/PIC, Tanggal & Status */}
      <div className="space-y-3.5 rounded-2xl border border-[#D5E2F4] bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-extrabold text-[#162742]">
            <Filter className="h-4 w-4 text-[#1554B5]" />
            <span>Filter Cetak &amp; Rekap Laporan Aktivitas (Multi-Pilih)</span>
          </div>
          {hasFilter && (
            <button
              type="button"
              onClick={() => {
                if (!restrictedPlacement) setSelectedPlacements([]);
                setSelectedLocations([]);
                setSelectedTechs([]);
                setFilterDate('');
                setFilterStatus('');
                setEntityMatchMode('AND');
                resetActivityPages();
              }}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#1554B5] hover:underline"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Filter
            </button>
          )}
        </div>

        {/* 1. Multi-select Penempatan Kerja / Field */}
        <div className="rounded-xl border border-[#D5E2F4] bg-[#F8FAFD] p-3">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-extrabold text-[#162742]">
              Penempatan Kerja / Field ({effectivePlacements.length > 0 ? `${effectivePlacements.length} dipilih` : 'Semua'})
            </span>
            {!restrictedPlacement && selectedPlacements.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSelectedPlacements([]);
                  resetActivityPages();
                }}
                className="text-[11px] font-bold text-[#1554B5] hover:underline"
              >
                Kosongkan Penempatan
              </button>
            )}
          </div>
          {restrictedPlacement ? (
            <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#1554B5] px-3 py-1.5 text-xs font-bold text-white">
              <Lock className="h-3.5 w-3.5" />
              {restrictedPlacement}
            </span>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {allPlacements.map((wp) => {
                const active = selectedPlacements.some(
                  (p) => p.trim().toLowerCase() === wp.trim().toLowerCase()
                );
                return (
                  <button
                    key={wp}
                    type="button"
                    onClick={() => {
                      setSelectedPlacements((prev) => toggleMultiValue(prev, wp));
                      resetActivityPages();
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition ${
                      active
                        ? 'border-[#1554B5] bg-[#1554B5] text-white shadow-2xs'
                        : 'border-[#D5E2F4] bg-white text-[#162742] hover:bg-[#EEF5FF]'
                    }`}
                  >
                    {active ? <CheckSquare className="h-3.5 w-3.5" /> : <Square className="h-3.5 w-3.5 text-slate-400" />}
                    <span>{wp}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* 2 & 3: Multi-select Lokasi/Tujuan & Teknisi/PIC */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="rounded-xl border border-[#D5E2F4] bg-[#F8FAFD] p-3">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <span className="text-[11px] font-extrabold text-[#162742]">
                Lokasi / Tujuan ({selectedLocations.length > 0 ? `${selectedLocations.length} dipilih` : 'Semua'})
              </span>
              {selectedLocations.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedLocations([]);
                    resetActivityPages();
                  }}
                  className="text-[11px] font-bold text-[#1554B5] hover:underline"
                >
                  Reset
                </button>
              )}
            </div>
            <div className="flex max-h-24 flex-wrap gap-1.5 overflow-y-auto">
              {allLocations.map((loc) => {
                const active = selectedLocations.some(
                  (l) => l.trim().toLowerCase() === loc.trim().toLowerCase()
                );
                return (
                  <button
                    key={loc}
                    type="button"
                    onClick={() => {
                      setSelectedLocations((prev) => toggleMultiValue(prev, loc));
                      resetActivityPages();
                    }}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-bold transition ${
                      active
                        ? 'border-emerald-600 bg-emerald-600 text-white'
                        : 'border-slate-200 bg-white text-[#162742] hover:bg-emerald-50'
                    }`}
                  >
                    {active ? <CheckSquare className="h-3 w-3" /> : <Square className="h-3 w-3 text-slate-400" />}
                    <span>{loc}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-xl border border-[#D5E2F4] bg-[#F8FAFD] p-3">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <span className="text-[11px] font-extrabold text-[#162742]">
                Teknisi / PIC ({selectedTechs.length > 0 ? `${selectedTechs.length} dipilih` : 'Semua'})
              </span>
              {selectedTechs.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedTechs([]);
                    resetActivityPages();
                  }}
                  className="text-[11px] font-bold text-[#1554B5] hover:underline"
                >
                  Reset
                </button>
              )}
            </div>
            <div className="flex max-h-24 flex-wrap gap-1.5 overflow-y-auto">
              {allTechs.map((tech) => {
                const active = selectedTechs.some(
                  (t) => t.trim().toLowerCase() === tech.trim().toLowerCase()
                );
                return (
                  <button
                    key={tech}
                    type="button"
                    onClick={() => {
                      setSelectedTechs((prev) => toggleMultiValue(prev, tech));
                      resetActivityPages();
                    }}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-bold transition ${
                      active
                        ? 'border-[#0E9F8B] bg-[#0E9F8B] text-white'
                        : 'border-slate-200 bg-white text-[#162742] hover:bg-teal-50'
                    }`}
                  >
                    {active ? <CheckSquare className="h-3 w-3" /> : <Square className="h-3 w-3 text-slate-400" />}
                    <span>{tech}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {activeEntityGroupCount > 1 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs">
            <span className="font-bold text-amber-900">Mode Gabungan Filter:</span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setEntityMatchMode('AND');
                  resetActivityPages();
                }}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                  entityMatchMode === 'AND'
                    ? 'bg-[#1554B5] text-white'
                    : 'border border-amber-200 bg-white text-[#162742]'
                }`}
              >
                Harus Cocok Semua (DAN)
              </button>
              <button
                type="button"
                onClick={() => {
                  setEntityMatchMode('OR');
                  resetActivityPages();
                }}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                  entityMatchMode === 'OR'
                    ? 'bg-emerald-600 text-white'
                    : 'border border-amber-200 bg-white text-[#162742]'
                }`}
              >
                Gabung Pilihan (ATAU)
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <select
            value={filterDate}
            onChange={(e) => {
              setFilterDate(e.target.value);
              resetActivityPages();
            }}
            className="rounded-xl border border-[#D5E2F4] bg-[#F1F6FD]/60 px-3 py-2 text-xs font-semibold text-[#162742]"
          >
            <option value="">Semua Tanggal</option>
            {allDates.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <select
            value={filterStatus}
            onChange={(e) => {
              setFilterStatus(e.target.value as '' | 'Open' | 'In Progress' | 'Done');
              resetActivityPages();
            }}
            className="rounded-xl border border-[#D5E2F4] bg-[#F1F6FD]/60 px-3 py-2 text-xs font-semibold text-[#162742]"
          >
            <option value="">Semua Status</option>
            <option value="Open">Open</option>
            <option value="In Progress">In Progress / Proses</option>
            <option value="Done">Done / Selesai</option>
          </select>
        </div>

        {hasFilter && (
          <div className="rounded-xl border border-[#BFD5F8] bg-[#EEF5FF] px-3 py-2 text-[11px] font-semibold text-[#1554B5]">
            Filter aktif: <strong>{activityFilterResult.filterSummaryLabel}</strong>
          </div>
        )}
      </div>

      {/* Export Cards: Laporan Aktivitas (Excel + PDF) */}
      {canExport && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* Excel Card */}
          <div className="rounded-[20px] border border-[#A7F3D0] bg-[#ECFDF5] p-5 shadow-xs">
            <div className="flex items-start gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] bg-[#059669] text-white">
                <FileSpreadsheet className="h-6 w-6" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-[#162742]">Laporan Aktivitas Excel (.xlsx)</h3>
                <p className="mt-0.5 text-xs text-[#526684]">
                  4 Sheet: {filteredWo.length} EII Work, {filteredScm.length} SCM, {filteredDwr.length} Daily Report &amp; Briefing.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                onExportExcel({
                  workOrders: filteredWo,
                  scmJobs: filteredScm,
                  dailyWorkReports: filteredDwr,
                  filterLabel: activityFilterResult.filterSummaryLabel || undefined,
                })
              }
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#059669] px-4 py-3 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700"
            >
              <Download className="h-4 w-4" />
              Download Laporan .xlsx {hasFilter ? '(Sesuai Filter)' : '(Semua Data)'}
            </button>
          </div>

          {/* PDF Card */}
          <div className="rounded-[20px] border border-[#DDD6FE] bg-[#F5F3FF] p-5 shadow-xs">
            <div className="flex items-start gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] bg-[#7C3AED] text-white">
                <FileText className="h-6 w-6" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-[#162742]">Laporan Aktivitas PDF (.pdf)</h3>
                <p className="mt-0.5 text-xs text-[#526684]">
                  Rekap {filteredWo.length} EII, {filteredScm.length} SCM &amp; {filteredDwr.length} Daily Work Report.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                onExportPdf({
                  workOrders: filteredWo,
                  scmJobs: filteredScm,
                  dailyWorkReports: filteredDwr,
                  filterLabel: activityFilterResult.filterSummaryLabel || undefined,
                })
              }
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#7C3AED] px-4 py-3 text-xs font-bold text-white shadow-sm transition hover:bg-violet-700"
            >
              <Download className="h-4 w-4" />
              Download Laporan .pdf {hasFilter ? '(Sesuai Filter)' : '(Semua Data)'}
            </button>
          </div>
        </div>
      )}

      {/* Export Inventory Section (PDF & Excel) — Multi-Select */}
      <div className="space-y-3 rounded-[20px] border border-[#BFD5F8] bg-gradient-to-r from-[#EEF5FF] via-white to-[#ECFDF5] p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] bg-[#0F2C59] text-white">
              <Boxes className="h-6 w-6" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-[#162742]">
                Filter &amp; Rekap Inventory (Multi-Field, Tujuan &amp; PIC)
              </h3>
              <p className="mt-0.5 text-xs text-[#526684]">
                Pilih satu atau beberapa Field/Penempatan, Tujuan, atau PIC untuk mencetak data Inventory tertentu saja.
              </p>
            </div>
          </div>

          {!restrictedPlacement && hasInvSubFilter && (
            <button
              type="button"
              onClick={() => {
                setSelectedInvFields([]);
                setSelectedInvDestinations([]);
                setSelectedInvPics([]);
                setInvPage(1);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-[#BFD5F8] bg-white px-2.5 py-1.5 text-xs font-bold text-[#1554B5] hover:bg-[#EAF2FF]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Filter Inventory
            </button>
          )}
        </div>

        {/* Multi-select Field */}
        <div className="rounded-xl border border-[#D5E2F4] bg-white p-3">
          <div className="mb-1.5 text-[11px] font-extrabold text-[#162742]">
            Penempatan / Field ({effectiveInvPlacements.length > 0 ? `${effectiveInvPlacements.length} dipilih` : 'Semua Field'})
          </div>
          {restrictedPlacement ? (
            <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#1554B5] px-3 py-1.5 text-xs font-bold text-white">
              <Lock className="h-3.5 w-3.5" />
              {restrictedPlacement}
            </span>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {sortedInvFields.map((f) => {
                const active = selectedInvFields.some(
                  (s) => s.trim().toLowerCase() === f.name.trim().toLowerCase()
                );
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      setSelectedInvFields((prev) => toggleMultiValue(prev, f.name));
                      setInvPage(1);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition ${
                      active
                        ? 'border-[#1554B5] bg-[#1554B5] text-white'
                        : 'border-[#D5E2F4] bg-[#F8FAFD] text-[#162742] hover:bg-[#EEF5FF]'
                    }`}
                  >
                    {active ? <CheckSquare className="h-3.5 w-3.5" /> : <Square className="h-3.5 w-3.5 text-slate-400" />}
                    <span>{f.name}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {(allInvDestinations.length > 0 || allInvPics.length > 0) && (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {allInvDestinations.length > 0 && (
              <div className="rounded-xl border border-[#D5E2F4] bg-white p-3">
                <div className="mb-1.5 text-[11px] font-extrabold text-[#162742]">
                  Tujuan / Sumber Transaksi ({selectedInvDestinations.length > 0 ? `${selectedInvDestinations.length} dipilih` : 'Semua'})
                </div>
                <div className="flex max-h-24 flex-wrap gap-1.5 overflow-y-auto">
                  {allInvDestinations.map((dest) => {
                    const active = selectedInvDestinations.some(
                      (d) => d.trim().toLowerCase() === dest.trim().toLowerCase()
                    );
                    return (
                      <button
                        key={dest}
                        type="button"
                        onClick={() => {
                          setSelectedInvDestinations((prev) => toggleMultiValue(prev, dest));
                          setInvPage(1);
                        }}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-bold ${
                          active
                            ? 'border-emerald-600 bg-emerald-600 text-white'
                            : 'border-slate-200 bg-slate-50 text-[#162742] hover:bg-emerald-50'
                        }`}
                      >
                        {active ? <CheckSquare className="h-3 w-3" /> : <Square className="h-3 w-3 text-slate-400" />}
                        <span>{dest}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {allInvPics.length > 0 && (
              <div className="rounded-xl border border-[#D5E2F4] bg-white p-3">
                <div className="mb-1.5 text-[11px] font-extrabold text-[#162742]">
                  PIC Transaksi ({selectedInvPics.length > 0 ? `${selectedInvPics.length} dipilih` : 'Semua'})
                </div>
                <div className="flex max-h-24 flex-wrap gap-1.5 overflow-y-auto">
                  {allInvPics.map((pic) => {
                    const active = selectedInvPics.some(
                      (p) => p.trim().toLowerCase() === pic.trim().toLowerCase()
                    );
                    return (
                      <button
                        key={pic}
                        type="button"
                        onClick={() => {
                          setSelectedInvPics((prev) => toggleMultiValue(prev, pic));
                          setInvPage(1);
                        }}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-bold ${
                          active
                            ? 'border-[#0E9F8B] bg-[#0E9F8B] text-white'
                            : 'border-slate-200 bg-slate-50 text-[#162742] hover:bg-teal-50'
                        }`}
                      >
                        {active ? <CheckSquare className="h-3 w-3" /> : <Square className="h-3 w-3 text-slate-400" />}
                        <span>{pic}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {canExport && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => onExportInventoryExcel(filteredInvItems, filteredInvTxs, invScopeLabel)}
              className="flex items-center justify-center gap-2 rounded-xl bg-[#059669] px-4 py-3 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700"
            >
              <FileSpreadsheet className="h-4 w-4" />
              Export Inventory Excel (.xlsx) ({inventorySummaries.length} item)
            </button>
            <button
              type="button"
              onClick={() => onExportInventoryPdf(filteredInvItems, filteredInvTxs, invScopeLabel)}
              className="flex items-center justify-center gap-2 rounded-xl bg-[#7C3AED] px-4 py-3 text-xs font-bold text-white shadow-sm transition hover:bg-violet-700"
            >
              <FileText className="h-4 w-4" />
              Export Inventory PDF (.pdf) ({inventorySummaries.length} item)
            </button>
          </div>
        )}
      </div>

      {/* Preview Table 1: EII Work */}
      <div className="rounded-2xl border border-[#D5E2F4] bg-white p-4 shadow-xs">
        <h4 className="mb-2.5 text-sm font-extrabold text-[#162742]">
          1. Rekap EII Work ({filteredWo.length})
        </h4>
        <div className="overflow-x-auto rounded-xl border border-[#D5E2F4]">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#1554B5] text-white">
              <tr>
                <th className="px-3 py-2">ID</th>
                <th className="px-3 py-2">Kategori</th>
                <th className="px-3 py-2">Equipment / Tag</th>
                <th className="px-3 py-2">PIC</th>
                <th className="px-3 py-2">Penempatan</th>
                <th className="px-3 py-2">Tanggal</th>
                <th className="px-3 py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBF2FC]">
              {pagedWo.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-3 py-4 text-center text-[#7D90AC]">
                    Tidak ada data EII Work pada filter ini.
                  </td>
                </tr>
              ) : (
                pagedWo.map((w) => (
                  <tr key={w.id || w.woCode} className="hover:bg-[#F1F6FD]/60">
                    <td className="px-3 py-2 font-mono font-bold text-[#1554B5]">{w.woCode}</td>
                    <td className="px-3 py-2">{w.category}</td>
                    <td className="px-3 py-2 font-semibold">{w.equipmentTag}</td>
                    <td className="px-3 py-2">{sanitizePersonNameOnly(w.technician)}</td>
                    <td className="px-3 py-2 text-[#1554B5] font-semibold">{w.workPlacement || '-'}</td>
                    <td className="px-3 py-2 font-mono">{w.reportDate ? formatDisplayDate(w.reportDate) : '-'}</td>
                    <td className="px-3 py-2 font-bold">{w.status}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <TablePaginationBar
          total={filteredWo.length}
          page={woPage}
          pageSize={woPageSize}
          onPageChange={setWoPage}
          onPageSizeChange={setWoPageSize}
        />
      </div>

      {/* Preview Table 2: Daily Work Report */}
      <div className="rounded-2xl border border-[#D5E2F4] bg-white p-4 shadow-xs">
        <h4 className="mb-2.5 text-sm font-extrabold text-[#162742]">
          2. Rekap Daily Work Report ({filteredDwr.length})
        </h4>
        <div className="overflow-x-auto rounded-xl border border-[#D5E2F4]">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#059669] text-white">
              <tr>
                <th className="px-3 py-2">Waktu &amp; Tgl</th>
                <th className="px-3 py-2">Teknisi</th>
                <th className="px-3 py-2">Penempatan</th>
                <th className="px-3 py-2">Equipment &amp; Lokasi</th>
                <th className="px-3 py-2">Aktivitas</th>
                <th className="px-3 py-2">Hasil</th>
                <th className="px-3 py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBF2FC]">
              {pagedDwr.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-3 py-4 text-center text-[#7D90AC]">
                    Tidak ada Daily Work Report pada filter ini.
                  </td>
                </tr>
              ) : (
                pagedDwr.map((r) => (
                  <tr key={r.id || r.reportCode} className="hover:bg-[#ECFDF5]/40">
                    <td className="whitespace-nowrap px-3 py-2 font-mono">
                      {formatDailyTimeRange(r)} • {r.workDate ? formatDisplayDate(r.workDate) : '-'}
                    </td>
                    <td className="px-3 py-2 font-semibold">
                      {sanitizePersonNameOnly(r.technicianName)}
                    </td>
                    <td className="px-3 py-2 font-semibold text-[#1554B5]">
                      {r.workPlacement || r.inventoryFieldName || '-'}
                    </td>
                    <td className="px-3 py-2">
                      {r.equipmentName} ({r.workLocation})
                    </td>
                    <td className="px-3 py-2">{r.activityDescription}</td>
                    <td className="px-3 py-2">{r.workResult || '-'}</td>
                    <td className="px-3 py-2 font-bold">{r.status}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <TablePaginationBar
          total={filteredDwr.length}
          page={dwrPage}
          pageSize={dwrPageSize}
          onPageChange={setDwrPage}
          onPageSizeChange={setDwrPageSize}
        />
      </div>

      {/* Preview Table 3: SCM & Logistics */}
      <div className="rounded-2xl border border-[#D5E2F4] bg-white p-4 shadow-xs">
        <h4 className="mb-2.5 text-sm font-extrabold text-[#162742]">
          3. Rekap SCM &amp; Logistik ({filteredScm.length})
        </h4>
        <div className="overflow-x-auto rounded-xl border border-[#D5E2F4]">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#0E9F8B] text-white">
              <tr>
                <th className="px-3 py-2">ID</th>
                <th className="px-3 py-2">Kategori</th>
                <th className="px-3 py-2">Judul &amp; Ref</th>
                <th className="px-3 py-2">PIC</th>
                <th className="px-3 py-2">Penempatan</th>
                <th className="px-3 py-2">Vendor / Tujuan</th>
                <th className="px-3 py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBF2FC]">
              {pagedScm.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-3 py-4 text-center text-[#7D90AC]">
                    Tidak ada aktivitas SCM pada filter ini.
                  </td>
                </tr>
              ) : (
                pagedScm.map((s) => (
                  <tr key={s.id || s.jobCode} className="hover:bg-[#E6FAF6]/40">
                    <td className="px-3 py-2 font-mono font-bold text-[#0E9F8B]">
                      <div>{s.jobCode}</div>
                      {s.jobDate && (
                        <div className="text-[10px] font-medium text-[#526684]">
                          {formatDisplayDate(s.jobDate)}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2">{s.category}</td>
                    <td className="px-3 py-2 font-semibold">
                      {s.title}
                      {s.referenceNumber ? ` (${s.referenceNumber})` : ''}
                    </td>
                    <td className="px-3 py-2">{sanitizePersonNameOnly(s.picName)}</td>
                    <td className="px-3 py-2 font-semibold text-[#1554B5]">{s.workPlacement || '-'}</td>
                    <td className="px-3 py-2">{s.destinationOrVendor || '-'}</td>
                    <td className="px-3 py-2 font-bold">{s.status}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <TablePaginationBar
          total={filteredScm.length}
          page={scmPage}
          pageSize={scmPageSize}
          onPageChange={setScmPage}
          onPageSizeChange={setScmPageSize}
        />
      </div>

      {/* Preview Table 4: Inventory Sisa Stock */}
      <div className="rounded-2xl border border-[#D5E2F4] bg-white p-4 shadow-xs">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-sm font-extrabold text-[#162742]">
            4. Rekap Inventory Sisa Stock ({inventorySummaries.length} item)
          </h4>
          <span className="rounded-xl bg-[#ECFDF5] px-3 py-1 text-xs font-extrabold text-emerald-700">
            Total Harga Keseluruhan: {formatRupiah(totalInventorySisaValue)}
          </span>
        </div>
        <div className="overflow-x-auto rounded-xl border border-[#D5E2F4]">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#0F2C59] text-white">
              <tr>
                <th className="px-3 py-2">Field</th>
                <th className="px-3 py-2">Nomor Barang</th>
                <th className="px-3 py-2">Nama Barang</th>
                <th className="px-3 py-2 text-right">Jumlah (Sisa)</th>
                <th className="px-3 py-2 text-right">Harga Satuan</th>
                <th className="px-3 py-2 text-right">Total Harga</th>
                <th className="px-3 py-2 text-right">Stock</th>
                <th className="px-3 py-2 text-right">In</th>
                <th className="px-3 py-2 text-right">Out</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBF2FC]">
              {pagedInv.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-3 py-4 text-center text-[#7D90AC]">
                    Belum ada data Inventory pada filter Field ini.
                  </td>
                </tr>
              ) : (
                pagedInv.map((row) => {
                  const unitLabel = row.item.unit || 'ea';
                  return (
                    <tr key={row.item.id} className="hover:bg-[#F1F6FD]/60">
                      <td className="px-3 py-2 font-bold text-[#1554B5]">{row.fieldName}</td>
                      <td className="px-3 py-2 font-mono font-bold text-[#162742]">{row.itemNumber}</td>
                      <td className="px-3 py-2 font-semibold">{row.itemName}</td>
                      <td className="px-3 py-2 text-right font-extrabold text-[#1554B5]">
                        {row.sisaStock} {unitLabel}
                      </td>
                      <td className="px-3 py-2 text-right">{formatAtUnitPrice(row.unitPrice)}</td>
                      <td className="px-3 py-2 text-right font-extrabold text-emerald-700">
                        Total: {formatTotalCalc(row.sisaStock, row.unitPrice, row.sisaTotalValue)}
                      </td>
                      <td className="px-3 py-2 text-right">{row.stockAwal}</td>
                      <td className="px-3 py-2 text-right text-emerald-700">+{row.totalIn}</td>
                      <td className="px-3 py-2 text-right font-bold text-[#1554B5]">-{row.totalOut}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <TablePaginationBar
          total={inventorySummaries.length}
          page={invPage}
          pageSize={invPageSize}
          onPageChange={setInvPage}
          onPageSizeChange={setInvPageSize}
        />
      </div>
    </div>
  );
}
