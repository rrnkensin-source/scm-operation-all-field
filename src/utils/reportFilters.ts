import {
  EiSortHelpers,
  formatDisplayDate,
  isAllPlacementValue,
  normalizeWorkPlacement,
  parseWorkPlacementList,
  sanitizePersonNameOnly,
  UnitStatusState,
  type DailyWorkReport,
  type InventoryItem,
  type InventoryTransaction,
  type ScmJob,
  type TeamMember,
  type UnitStatusRecord,
  type WorkOrder,
} from '../models/eiModels';

export type ReportEntityMatchMode = 'AND' | 'OR';

export interface ReportActivityFilterCriteria {
  placements: string[];
  locations: string[];
  technicians: string[];
  dates: string[];
  statuses: Array<'Open' | 'In Progress' | 'Done'>;
  entityMatchMode?: ReportEntityMatchMode;
}

export const EMPTY_ACTIVITY_FILTER_CRITERIA: ReportActivityFilterCriteria = {
  placements: [],
  locations: [],
  technicians: [],
  dates: [],
  statuses: [],
  entityMatchMode: 'AND',
};

export interface InventoryExportFilterCriteria {
  placements: string[];
  destinations: string[];
  pics: string[];
}

export const EMPTY_INVENTORY_FILTER_CRITERIA: InventoryExportFilterCriteria = {
  placements: [],
  destinations: [],
  pics: [],
};

export interface UnitStatusFilterCriteria {
  regions: string[];
  locations: string[];
  unitUsers: string[];
  statuses: UnitStatusState[];
}

export const EMPTY_UNIT_STATUS_FILTER_CRITERIA: UnitStatusFilterCriteria = {
  regions: [],
  locations: [],
  unitUsers: [],
  statuses: [],
};

function normalizeToken(value?: string | null): string {
  return (value || '').trim().replace(/\s+/g, ' ').toLowerCase();
}

export function buildMemberPlacementLookup(teamMembers: TeamMember[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const member of teamMembers) {
    const key = normalizeToken(sanitizePersonNameOnly(member.name));
    const wp = normalizeWorkPlacement(member.workPlacement);
    if (key && wp) {
      map.set(key, wp);
    }
  }
  return map;
}

/**
 * Strict explicit placement matcher.
 * IMPORTANT: Unlike `placementsIntersect` (which treats "Head Office" as full access),
 * selecting "Head Office" here ONLY matches records that explicitly belong to "Head Office".
 */
export function matchesExplicitPlacement(
  candidateValues: Array<string | undefined | null>,
  selectedPlacements: string[],
  fallbackPlacement?: string | null
): boolean {
  if (selectedPlacements.length === 0) return true;
  const selectedSet = new Set(selectedPlacements.map((p) => normalizeToken(p)).filter(Boolean));
  if (selectedSet.size === 0) return true;

  const tokens: string[] = [];
  for (const raw of candidateValues) {
    const parsed = parseWorkPlacementList(raw);
    for (const part of parsed) {
      const clean = normalizeToken(part);
      if (clean && !isAllPlacementValue(clean)) {
        tokens.push(clean);
      }
    }
  }

  // Only fall back to person's assigned placement when the record itself has no explicit placement tokens
  if (tokens.length === 0 && fallbackPlacement) {
    const parsedFallback = parseWorkPlacementList(fallbackPlacement);
    for (const part of parsedFallback) {
      const clean = normalizeToken(part);
      if (clean && !isAllPlacementValue(clean)) {
        tokens.push(clean);
      }
    }
  }

  if (tokens.length === 0) return false;
  return tokens.some((tok) => selectedSet.has(tok));
}

function matchesTextSelection(
  candidateValues: Array<string | undefined | null>,
  selectedValues: string[]
): boolean {
  if (selectedValues.length === 0) return true;
  const selectedSet = new Set(selectedValues.map((v) => normalizeToken(v)).filter(Boolean));
  if (selectedSet.size === 0) return true;

  for (const raw of candidateValues) {
    const clean = normalizeToken(raw);
    if (!clean) continue;
    if (selectedSet.has(clean)) return true;
    for (const target of selectedSet) {
      if (clean.includes(target) || target.includes(clean)) {
        return true;
      }
    }
  }
  return false;
}

function matchesCanonicalStatus(
  statusRaw: string,
  selectedStatuses: Array<'Open' | 'In Progress' | 'Done'>
): boolean {
  if (selectedStatuses.length === 0) return true;
  const clean = normalizeToken(statusRaw);
  return selectedStatuses.some((target) => {
    if (target === 'Open') return clean === 'open';
    if (target === 'In Progress') return clean === 'in progress' || clean === 'proses';
    if (target === 'Done') return clean === 'done' || clean === 'selesai';
    return false;
  });
}

function evaluateEntityFilters(params: {
  hasPlacementFilter: boolean;
  placementMatched: boolean;
  hasLocationFilter: boolean;
  locationMatched: boolean;
  hasTechFilter: boolean;
  techMatched: boolean;
  mode: ReportEntityMatchMode;
}): boolean {
  const activeChecks: boolean[] = [];
  if (params.hasPlacementFilter) activeChecks.push(params.placementMatched);
  if (params.hasLocationFilter) activeChecks.push(params.locationMatched);
  if (params.hasTechFilter) activeChecks.push(params.techMatched);
  if (activeChecks.length === 0) return true;
  return params.mode === 'OR'
    ? activeChecks.some(Boolean)
    : activeChecks.every(Boolean);
}

export function formatActivityFilterSummaryLabel(criteria: ReportActivityFilterCriteria): string {
  const parts: string[] = [];
  if (criteria.placements.length > 0) {
    parts.push(`Penempatan: ${criteria.placements.join(', ')}`);
  }
  if (criteria.locations.length > 0) {
    parts.push(`Lokasi/Tujuan: ${criteria.locations.join(', ')}`);
  }
  if (criteria.technicians.length > 0) {
    parts.push(`Teknisi/PIC: ${criteria.technicians.join(', ')}`);
  }
  if (criteria.dates.length > 0) {
    parts.push(`Tanggal: ${criteria.dates.join(', ')}`);
  }
  if (criteria.statuses.length > 0) {
    parts.push(`Status: ${criteria.statuses.join(', ')}`);
  }
  if (parts.length === 0) return '';
  const activeEntityCount =
    (criteria.placements.length > 0 ? 1 : 0) +
    (criteria.locations.length > 0 ? 1 : 0) +
    (criteria.technicians.length > 0 ? 1 : 0);
  if (activeEntityCount > 1 && criteria.entityMatchMode === 'OR') {
    parts.push('(Mode: Gabung Pilihan)');
  }
  return parts.join(' | ');
}

export function filterActivityReportsForExport(params: {
  workOrders: WorkOrder[];
  dailyWorkReports: DailyWorkReport[];
  scmJobs: ScmJob[];
  teamMembers?: TeamMember[];
  criteria: ReportActivityFilterCriteria;
}): {
  workOrders: WorkOrder[];
  dailyWorkReports: DailyWorkReport[];
  scmJobs: ScmJob[];
  filterSummaryLabel: string;
  hasActiveFilter: boolean;
} {
  const { criteria } = params;
  const memberPlacementMap = buildMemberPlacementLookup(params.teamMembers || []);
  const mode: ReportEntityMatchMode = criteria.entityMatchMode || 'AND';

  const hasPlacementFilter = criteria.placements.length > 0;
  const hasLocationFilter = criteria.locations.length > 0;
  const hasTechFilter = criteria.technicians.length > 0;
  const hasDateFilter = criteria.dates.length > 0;
  const hasStatusFilter = criteria.statuses.length > 0;
  const dateSet = new Set(criteria.dates.map((d) => d.trim()));

  const filteredWorkOrders = EiSortHelpers.sortWorkOrders(params.workOrders).filter((wo) => {
    const cleanTech = sanitizePersonNameOnly(wo.technician);
    const fallbackWp = memberPlacementMap.get(normalizeToken(cleanTech));

    const placementMatched = matchesExplicitPlacement(
      [wo.workPlacement],
      criteria.placements,
      fallbackWp
    );
    const locationMatched = matchesTextSelection(
      [wo.workPlacement, wo.equipmentTag],
      criteria.locations
    );
    const techMatched = matchesTextSelection([cleanTech, wo.technician], criteria.technicians);

    const entityOk = evaluateEntityFilters({
      hasPlacementFilter,
      placementMatched,
      hasLocationFilter,
      locationMatched,
      hasTechFilter,
      techMatched,
      mode,
    });
    if (!entityOk) return false;

    if (hasDateFilter && !dateSet.has(formatDisplayDate(wo.reportDate))) return false;
    if (hasStatusFilter && !matchesCanonicalStatus(wo.status, criteria.statuses)) return false;
    return true;
  });

  const filteredDailyWorkReports = EiSortHelpers.sortDailyWorkReports(
    params.dailyWorkReports
  ).filter((rep) => {
    const cleanTech = sanitizePersonNameOnly(rep.technicianName);
    const fallbackWp = memberPlacementMap.get(normalizeToken(cleanTech));

    const placementMatched = matchesExplicitPlacement(
      [rep.workPlacement, rep.inventoryFieldName],
      criteria.placements,
      fallbackWp
    );
    const locationMatched = matchesTextSelection(
      [rep.workLocation, rep.inventoryFieldName, rep.inventoryDestination],
      criteria.locations
    );
    const techMatched = matchesTextSelection(
      [cleanTech, rep.technicianName],
      criteria.technicians
    );

    const entityOk = evaluateEntityFilters({
      hasPlacementFilter,
      placementMatched,
      hasLocationFilter,
      locationMatched,
      hasTechFilter,
      techMatched,
      mode,
    });
    if (!entityOk) return false;

    if (hasDateFilter && !dateSet.has(formatDisplayDate(rep.workDate))) return false;
    if (hasStatusFilter && !matchesCanonicalStatus(rep.status, criteria.statuses)) return false;
    return true;
  });

  const filteredScmJobs = EiSortHelpers.sortScmJobs(params.scmJobs).filter((scm) => {
    const cleanPic = sanitizePersonNameOnly(scm.picName);
    const fallbackWp = memberPlacementMap.get(normalizeToken(cleanPic));

    const placementMatched = matchesExplicitPlacement(
      [scm.workPlacement],
      criteria.placements,
      fallbackWp
    );
    const locationMatched = matchesTextSelection(
      [scm.destinationOrVendor, scm.workPlacement],
      criteria.locations
    );
    const techMatched = matchesTextSelection([cleanPic, scm.picName], criteria.technicians);

    const entityOk = evaluateEntityFilters({
      hasPlacementFilter,
      placementMatched,
      hasLocationFilter,
      locationMatched,
      hasTechFilter,
      techMatched,
      mode,
    });
    if (!entityOk) return false;

    if (hasDateFilter && !dateSet.has(formatDisplayDate(scm.jobDate))) return false;
    if (hasStatusFilter && !matchesCanonicalStatus(scm.status, criteria.statuses)) return false;
    return true;
  });

  const filterSummaryLabel = formatActivityFilterSummaryLabel(criteria);
  return {
    workOrders: filteredWorkOrders,
    dailyWorkReports: filteredDailyWorkReports,
    scmJobs: filteredScmJobs,
    filterSummaryLabel,
    hasActiveFilter: Boolean(filterSummaryLabel),
  };
}

export function formatInventoryFilterSummaryLabel(
  criteria: InventoryExportFilterCriteria
): string {
  const parts: string[] = [];
  if (criteria.placements.length > 0) {
    parts.push(`Penempatan/Field: ${criteria.placements.join(', ')}`);
  }
  if (criteria.destinations.length > 0) {
    parts.push(`Tujuan/Sumber: ${criteria.destinations.join(', ')}`);
  }
  if (criteria.pics.length > 0) {
    parts.push(`PIC: ${criteria.pics.join(', ')}`);
  }
  return parts.join(' | ');
}

export function filterInventoryForExport(params: {
  items: InventoryItem[];
  transactions: InventoryTransaction[];
  criteria: InventoryExportFilterCriteria;
}): {
  items: InventoryItem[];
  transactions: InventoryTransaction[];
  filterSummaryLabel: string;
  hasActiveFilter: boolean;
} {
  const { criteria } = params;
  const filteredItems = params.items.filter((item) =>
    matchesExplicitPlacement([item.fieldName], criteria.placements)
  );
  const filteredTransactions = params.transactions.filter((tx) => {
    if (!matchesExplicitPlacement([tx.fieldName], criteria.placements)) return false;
    if (!matchesTextSelection([tx.destination], criteria.destinations)) return false;
    if (!matchesTextSelection([tx.picName], criteria.pics)) return false;
    return true;
  });

  const filterSummaryLabel = formatInventoryFilterSummaryLabel(criteria);
  return {
    items: filteredItems,
    transactions: filteredTransactions,
    filterSummaryLabel,
    hasActiveFilter: Boolean(filterSummaryLabel),
  };
}

export function filterUnitStatusesForExport(
  unitStatuses: UnitStatusRecord[],
  criteria: UnitStatusFilterCriteria
): {
  unitStatuses: UnitStatusRecord[];
  filterSummaryLabel: string;
  hasActiveFilter: boolean;
} {
  const filtered = unitStatuses.filter((u) => {
    if (!matchesTextSelection([u.region], criteria.regions)) return false;
    if (!matchesTextSelection([u.location], criteria.locations)) return false;
    if (!matchesTextSelection([u.unitUser], criteria.unitUsers)) return false;
    if (criteria.statuses.length > 0 && !criteria.statuses.includes(u.status)) return false;
    return true;
  });

  const parts: string[] = [];
  if (criteria.regions.length > 0) parts.push(`Wilayah: ${criteria.regions.join(', ')}`);
  if (criteria.locations.length > 0) parts.push(`Lokasi: ${criteria.locations.join(', ')}`);
  if (criteria.unitUsers.length > 0) parts.push(`User: ${criteria.unitUsers.join(', ')}`);
  if (criteria.statuses.length > 0) parts.push(`Status: ${criteria.statuses.join(', ')}`);

  const filterSummaryLabel = parts.join(' | ');
  return {
    unitStatuses: filtered,
    filterSummaryLabel,
    hasActiveFilter: Boolean(filterSummaryLabel),
  };
}
