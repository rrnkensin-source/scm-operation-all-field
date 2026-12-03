import React, { useMemo, useState } from 'react';
import {
  CheckSquare,
  Download,
  FileSpreadsheet,
  FileText,
  Filter,
  Lock,
  RotateCcw,
  Square,
  X,
} from 'lucide-react';
import {
  formatDisplayDate,
  isAllPlacementValue,
  parseWorkPlacementList,
  sanitizePersonNameOnly,
  type DailyWorkReport,
  type ScmJob,
  type TeamMember,
  type WorkOrder,
} from '../models/eiModels';
import {
  filterActivityReportsForExport,
  type ReportActivityFilterCriteria,
  type ReportEntityMatchMode,
} from '../utils/reportFilters';

interface ReportExportFilterModalProps {
  initialFormat: 'EXCEL' | 'PDF';
  workOrders: WorkOrder[];
  dailyWorkReports: DailyWorkReport[];
  scmJobs: ScmJob[];
  teamMembers: TeamMember[];
  placementOptions: string[];
  allowedPlacements?: string[] | null;
  restrictedPlacement?: string | null;
  initialCriteria?: Partial<ReportActivityFilterCriteria>;
  onExportExcel: (payload: {
    workOrders: WorkOrder[];
    scmJobs: ScmJob[];
    dailyWorkReports: DailyWorkReport[];
    filterLabel?: string;
  }) => void;
  onExportPdf: (payload: {
    workOrders: WorkOrder[];
    scmJobs: ScmJob[];
    dailyWorkReports: DailyWorkReport[];
    filterLabel?: string;
  }) => void;
  onClose: () => void;
}

function toggleValue(list: string[], value: string): string[] {
  const target = value.trim().toLowerCase();
  const exists = list.some((item) => item.trim().toLowerCase() === target);
  if (exists) {
    return list.filter((item) => item.trim().toLowerCase() !== target);
  }
  return [...list, value];
}

export const ReportExportFilterModal: React.FC<ReportExportFilterModalProps> = ({
  initialFormat,
  workOrders,
  dailyWorkReports,
  scmJobs,
  teamMembers,
  placementOptions,
  allowedPlacements = null,
  restrictedPlacement = null,
  initialCriteria,
  onExportExcel,
  onExportPdf,
  onClose,
}) => {
  const [selectedPlacements, setSelectedPlacements] = useState<string[]>(() => {
    if (restrictedPlacement?.trim()) return [restrictedPlacement.trim()];
    return initialCriteria?.placements ? [...initialCriteria.placements] : [];
  });
  const [selectedLocations, setSelectedLocations] = useState<string[]>(
    () => (initialCriteria?.locations ? [...initialCriteria.locations] : [])
  );
  const [selectedTechnicians, setSelectedTechnicians] = useState<string[]>(
    () => (initialCriteria?.technicians ? [...initialCriteria.technicians] : [])
  );
  const [selectedDates, setSelectedDates] = useState<string[]>(
    () => (initialCriteria?.dates ? [...initialCriteria.dates] : [])
  );
  const [selectedStatuses, setSelectedStatuses] = useState<Array<'Open' | 'In Progress' | 'Done'>>(
    () => (initialCriteria?.statuses ? [...initialCriteria.statuses] : [])
  );
  const [entityMatchMode, setEntityMatchMode] = useState<ReportEntityMatchMode>(
    initialCriteria?.entityMatchMode || 'AND'
  );
  const [locationSearch, setLocationSearch] = useState('');
  const [techSearch, setTechSearch] = useState('');

  const availablePlacements = useMemo(() => {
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
    scmJobs.forEach((s) => addToken(s.workPlacement));

    let list = Array.from(map.values());
    if (allowedPlacements && allowedPlacements.length > 0) {
      const allowedSet = new Set(allowedPlacements.map((p) => p.trim().toLowerCase()));
      list = list.filter((p) => allowedSet.has(p.trim().toLowerCase()));
    }
    return list.sort((a, b) => a.localeCompare(b, 'id', { sensitivity: 'base' }));
  }, [placementOptions, teamMembers, workOrders, dailyWorkReports, scmJobs, allowedPlacements]);

  const availableLocations = useMemo(() => {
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
    scmJobs.forEach((s) => addLoc(s.destinationOrVendor));
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b, 'id', { sensitivity: 'base' }));
  }, [dailyWorkReports, scmJobs]);

  const availableTechnicians = useMemo(() => {
    const map = new Map<string, string>();
    const addPerson = (raw?: string | null) => {
      const clean = sanitizePersonNameOnly(raw || '');
      if (!clean || clean === '-') return;
      const key = clean.toLowerCase();
      if (!map.has(key)) map.set(key, clean);
    };
    teamMembers.forEach((m) => addPerson(m.name));
    workOrders.forEach((w) => addPerson(w.technician));
    dailyWorkReports.forEach((r) => addPerson(r.technicianName));
    scmJobs.forEach((s) => addPerson(s.picName));
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b, 'id', { sensitivity: 'base' }));
  }, [teamMembers, workOrders, dailyWorkReports, scmJobs]);

  const availableDates = useMemo(() => {
    const set = new Set<string>();
    workOrders.forEach((w) => w.reportDate && set.add(formatDisplayDate(w.reportDate)));
    dailyWorkReports.forEach((r) => r.workDate && set.add(formatDisplayDate(r.workDate)));
    scmJobs.forEach((s) => s.jobDate && set.add(formatDisplayDate(s.jobDate)));
    return Array.from(set);
  }, [workOrders, dailyWorkReports, scmJobs]);

  const visibleLocations = useMemo(() => {
    const q = locationSearch.trim().toLowerCase();
    if (!q) return availableLocations;
    return availableLocations.filter((l) => l.toLowerCase().includes(q));
  }, [availableLocations, locationSearch]);

  const visibleTechnicians = useMemo(() => {
    const q = techSearch.trim().toLowerCase();
    if (!q) return availableTechnicians;
    return availableTechnicians.filter((t) => t.toLowerCase().includes(q));
  }, [availableTechnicians, techSearch]);

  const effectivePlacements = restrictedPlacement?.trim()
    ? [restrictedPlacement.trim()]
    : selectedPlacements;

  const activeCriteria: ReportActivityFilterCriteria = useMemo(
    () => ({
      placements: effectivePlacements,
      locations: selectedLocations,
      technicians: selectedTechnicians,
      dates: selectedDates,
      statuses: selectedStatuses,
      entityMatchMode,
    }),
    [
      effectivePlacements,
      selectedLocations,
      selectedTechnicians,
      selectedDates,
      selectedStatuses,
      entityMatchMode,
    ]
  );

  const filteredResult = useMemo(
    () =>
      filterActivityReportsForExport({
        workOrders,
        dailyWorkReports,
        scmJobs,
        teamMembers,
        criteria: activeCriteria,
      }),
    [workOrders, dailyWorkReports, scmJobs, teamMembers, activeCriteria]
  );

  const totalFilteredCount =
    filteredResult.workOrders.length +
    filteredResult.dailyWorkReports.length +
    filteredResult.scmJobs.length;

  const activeEntityGroupCount =
    (effectivePlacements.length > 0 ? 1 : 0) +
    (selectedLocations.length > 0 ? 1 : 0) +
    (selectedTechnicians.length > 0 ? 1 : 0);

  const hasAnyFilter =
    effectivePlacements.length > 0 ||
    selectedLocations.length > 0 ||
    selectedTechnicians.length > 0 ||
    selectedDates.length > 0 ||
    selectedStatuses.length > 0;

  const handleReset = () => {
    if (!restrictedPlacement?.trim()) {
      setSelectedPlacements([]);
    }
    setSelectedLocations([]);
    setSelectedTechnicians([]);
    setSelectedDates([]);
    setSelectedStatuses([]);
    setEntityMatchMode('AND');
    setLocationSearch('');
    setTechSearch('');
  };

  const handleExport = (targetFormat: 'EXCEL' | 'PDF') => {
    const payload = {
      workOrders: filteredResult.workOrders,
      scmJobs: filteredResult.scmJobs,
      dailyWorkReports: filteredResult.dailyWorkReports,
      filterLabel: filteredResult.filterSummaryLabel || undefined,
    };
    if (targetFormat === 'EXCEL') {
      onExportExcel(payload);
    } else {
      onExportPdf(payload);
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#162742]/60 p-0 backdrop-blur-xs sm:items-center sm:p-4">
      <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-t-[28px] border border-[#D5E2F4] bg-white p-5 shadow-2xl sm:rounded-[28px] sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                initialFormat === 'EXCEL'
                  ? 'bg-emerald-50 text-emerald-600'
                  : 'bg-violet-50 text-violet-600'
              }`}
            >
              <Filter className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-[#162742]">
                Filter Cetak &amp; Export Laporan ({initialFormat === 'EXCEL' ? 'Excel' : 'PDF'})
              </h3>
              <p className="text-xs text-[#526684]">
                Pilih Penempatan, Lokasi/Tujuan, atau Teknisi/PIC agar hanya data yang dipilih yang terdownload.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EBF2FC] text-[#162742] hover:bg-[#D6E6FF]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          {/* 1. Multi-select Penempatan Kerja */}
          <div className="rounded-2xl border border-[#D5E2F4] bg-[#F8FAFD] p-3.5">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-extrabold text-[#162742]">
                  1. Penempatan Kerja / Field ({effectivePlacements.length > 0 ? `${effectivePlacements.length} dipilih` : 'Semua'})
                </p>
                <p className="text-[11px] text-[#526684]">
                  Contoh: pilih hanya <strong>Head Office</strong>, atau centang beberapa seperti <strong>Head Office</strong> + <strong>Medco Soka</strong> + <strong>Medco Fariz</strong>.
                </p>
              </div>
              {!restrictedPlacement && availablePlacements.length > 0 && (
                <div className="flex items-center gap-1.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setSelectedPlacements([...availablePlacements])}
                    className="rounded-lg border border-[#BFD5F8] bg-white px-2.5 py-1 font-bold text-[#1554B5] hover:bg-[#EAF2FF]"
                  >
                    Pilih Semua
                  </button>
                  {selectedPlacements.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedPlacements([])}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-bold text-slate-600 hover:bg-slate-100"
                    >
                      Reset
                    </button>
                  )}
                </div>
              )}
            </div>

            {restrictedPlacement ? (
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#1554B5] px-3 py-1.5 text-xs font-bold text-white">
                <Lock className="h-3.5 w-3.5" />
                {restrictedPlacement}
              </span>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {availablePlacements.map((wp) => {
                  const selected = selectedPlacements.some(
                    (s) => s.trim().toLowerCase() === wp.trim().toLowerCase()
                  );
                  return (
                    <button
                      key={wp}
                      type="button"
                      onClick={() => setSelectedPlacements((prev) => toggleValue(prev, wp))}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                        selected
                          ? 'border-[#1554B5] bg-[#1554B5] text-white shadow-xs'
                          : 'border-[#D5E2F4] bg-white text-[#162742] hover:border-[#1554B5] hover:bg-[#EEF5FF]'
                      }`}
                    >
                      {selected ? <CheckSquare className="h-3.5 w-3.5" /> : <Square className="h-3.5 w-3.5 text-slate-400" />}
                      <span>{wp}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* 2 & 3: Multi-select Lokasi/Tujuan & Teknisi/PIC */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {/* Lokasi / Tujuan */}
            <div className="rounded-2xl border border-[#D5E2F4] bg-white p-3.5">
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="text-xs font-extrabold text-[#162742]">
                  2. Lokasi / Tujuan ({selectedLocations.length > 0 ? `${selectedLocations.length} dipilih` : 'Semua'})
                </p>
                {selectedLocations.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedLocations([])}
                    className="text-[11px] font-bold text-[#1554B5] hover:underline"
                  >
                    Hapus pilihan
                  </button>
                )}
              </div>
              <input
                type="text"
                value={locationSearch}
                onChange={(e) => setLocationSearch(e.target.value)}
                placeholder="Cari lokasi (misal: Medco Soka)..."
                className="mb-2 w-full rounded-xl border border-[#D5E2F4] bg-[#F8FAFD] px-3 py-1.5 text-xs text-[#162742] focus:border-[#1554B5] focus:bg-white focus:outline-none"
              />
              <div className="flex max-h-32 flex-wrap gap-1.5 overflow-y-auto pr-1">
                {visibleLocations.length === 0 ? (
                  <span className="text-[11px] text-slate-400">Tidak ada lokasi cocok</span>
                ) : (
                  visibleLocations.map((loc) => {
                    const selected = selectedLocations.some(
                      (s) => s.trim().toLowerCase() === loc.trim().toLowerCase()
                    );
                    return (
                      <button
                        key={loc}
                        type="button"
                        onClick={() => setSelectedLocations((prev) => toggleValue(prev, loc))}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                          selected
                            ? 'border-emerald-600 bg-emerald-600 text-white'
                            : 'border-slate-200 bg-slate-50 text-[#162742] hover:bg-emerald-50'
                        }`}
                      >
                        {selected ? <CheckSquare className="h-3 w-3" /> : <Square className="h-3 w-3 text-slate-400" />}
                        <span>{loc}</span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {/* Teknisi / PIC */}
            <div className="rounded-2xl border border-[#D5E2F4] bg-white p-3.5">
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="text-xs font-extrabold text-[#162742]">
                  3. Teknisi / PIC ({selectedTechnicians.length > 0 ? `${selectedTechnicians.length} dipilih` : 'Semua'})
                </p>
                {selectedTechnicians.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedTechnicians([])}
                    className="text-[11px] font-bold text-[#1554B5] hover:underline"
                  >
                    Hapus pilihan
                  </button>
                )}
              </div>
              <input
                type="text"
                value={techSearch}
                onChange={(e) => setTechSearch(e.target.value)}
                placeholder="Cari nama teknisi / PIC..."
                className="mb-2 w-full rounded-xl border border-[#D5E2F4] bg-[#F8FAFD] px-3 py-1.5 text-xs text-[#162742] focus:border-[#1554B5] focus:bg-white focus:outline-none"
              />
              <div className="flex max-h-32 flex-wrap gap-1.5 overflow-y-auto pr-1">
                {visibleTechnicians.length === 0 ? (
                  <span className="text-[11px] text-slate-400">Tidak ada nama cocok</span>
                ) : (
                  visibleTechnicians.map((tech) => {
                    const selected = selectedTechnicians.some(
                      (s) => s.trim().toLowerCase() === tech.trim().toLowerCase()
                    );
                    return (
                      <button
                        key={tech}
                        type="button"
                        onClick={() => setSelectedTechnicians((prev) => toggleValue(prev, tech))}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                          selected
                            ? 'border-[#0E9F8B] bg-[#0E9F8B] text-white'
                            : 'border-slate-200 bg-slate-50 text-[#162742] hover:bg-teal-50'
                        }`}
                      >
                        {selected ? <CheckSquare className="h-3 w-3" /> : <Square className="h-3 w-3 text-slate-400" />}
                        <span>{tech}</span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* Match mode toggle when multiple category groups are active */}
          {activeEntityGroupCount > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs">
              <span className="font-bold text-amber-900">
                Kombinasi Filter Penempatan + Lokasi + Teknisi:
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setEntityMatchMode('AND')}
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
                  onClick={() => setEntityMatchMode('OR')}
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

          {/* 4. Tanggal & Status */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-[#D5E2F4] bg-white p-3.5">
              <div className="mb-2 flex items-center justify-between">
                <p className="text-xs font-extrabold text-[#162742]">
                  4. Tanggal ({selectedDates.length > 0 ? `${selectedDates.length} dipilih` : 'Semua'})
                </p>
                {selectedDates.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedDates([])}
                    className="text-[11px] font-bold text-[#1554B5] hover:underline"
                  >
                    Reset
                  </button>
                )}
              </div>
              <div className="flex max-h-24 flex-wrap gap-1.5 overflow-y-auto">
                {availableDates.slice(0, 30).map((d) => {
                  const selected = selectedDates.includes(d);
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setSelectedDates((prev) => toggleValue(prev, d))}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold ${
                        selected
                          ? 'border-[#1554B5] bg-[#1554B5] text-white'
                          : 'border-slate-200 bg-slate-50 text-[#162742] hover:bg-[#EEF5FF]'
                      }`}
                    >
                      {d}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-2xl border border-[#D5E2F4] bg-white p-3.5">
              <div className="mb-2 flex items-center justify-between">
                <p className="text-xs font-extrabold text-[#162742]">
                  5. Status ({selectedStatuses.length > 0 ? `${selectedStatuses.length} dipilih` : 'Semua'})
                </p>
                {selectedStatuses.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedStatuses([])}
                    className="text-[11px] font-bold text-[#1554B5] hover:underline"
                  >
                    Reset
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(['Open', 'In Progress', 'Done'] as const).map((st) => {
                  const selected = selectedStatuses.includes(st);
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() =>
                        setSelectedStatuses((prev) =>
                          prev.includes(st) ? prev.filter((x) => x !== st) : [...prev, st]
                        )
                      }
                      className={`rounded-lg border px-3 py-1.5 text-[11px] font-bold ${
                        selected
                          ? 'border-[#1554B5] bg-[#1554B5] text-white'
                          : 'border-slate-200 bg-slate-50 text-[#162742] hover:bg-[#EEF5FF]'
                      }`}
                    >
                      {st === 'In Progress' ? 'In Progress / Proses' : st === 'Done' ? 'Done / Selesai' : 'Open'}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Live Summary Banner */}
          <div className="rounded-2xl border border-[#BFD5F8] bg-[#EEF5FF] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-extrabold text-[#1554B5]">
                  Data Siap Download: {filteredResult.workOrders.length} EII Work •{' '}
                  {filteredResult.dailyWorkReports.length} Daily Report •{' '}
                  {filteredResult.scmJobs.length} SCM &amp; Logistik
                </p>
                <p className="mt-0.5 text-[11px] text-[#526684]">
                  {filteredResult.filterSummaryLabel || 'Belum ada filter dipilih — semua data di scope Anda akan diunduh.'}
                </p>
              </div>
              {hasAnyFilter && (
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#BFD5F8] bg-white px-2.5 py-1 text-[11px] font-bold text-[#1554B5] hover:bg-[#EAF2FF]"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset Semua
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-[#EBF2FC] pt-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#D5E2F4] px-4 py-2.5 text-xs font-bold text-[#526684] hover:bg-[#F1F6FD]"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={totalFilteredCount === 0}
            onClick={() => handleExport('EXCEL')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold text-white shadow-sm transition disabled:opacity-50 ${
              initialFormat === 'EXCEL'
                ? 'bg-[#059669] hover:bg-emerald-700 ring-2 ring-emerald-200'
                : 'bg-emerald-600/90 hover:bg-emerald-700'
            }`}
          >
            <FileSpreadsheet className="h-4 w-4" />
            <Download className="h-3.5 w-3.5" />
            <span>Download Excel ({totalFilteredCount})</span>
          </button>
          <button
            type="button"
            disabled={totalFilteredCount === 0}
            onClick={() => handleExport('PDF')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold text-white shadow-sm transition disabled:opacity-50 ${
              initialFormat === 'PDF'
                ? 'bg-[#7C3AED] hover:bg-violet-700 ring-2 ring-violet-200'
                : 'bg-violet-600/90 hover:bg-violet-700'
            }`}
          >
            <FileText className="h-4 w-4" />
            <Download className="h-3.5 w-3.5" />
            <span>Download PDF ({totalFilteredCount})</span>
          </button>
        </div>
      </div>
    </div>
  );
};
