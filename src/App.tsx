import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlarmClockCheck,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  LogOut,
  X,
} from 'lucide-react';
import logoSinerco from './assets/logo_sinerco.png';
import { BriefingModal } from './components/BriefingModal';
import { PhotoLightboxModal } from './components/CloudPhoto';
import { DailyWorkReportModal } from './components/DailyWorkReportModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PersonnelNotesModal } from './components/PersonnelNotesModal';
import { ReportExportFilterModal } from './components/ReportExportFilterModal';
import { ScmJobModal } from './components/ScmJobModal';
import { SinercoAiAssistant } from './components/SinercoAiAssistant';
import { SpreadsheetSettingsModal } from './components/SpreadsheetSettingsModal';
import { TeamMemberModal } from './components/TeamMemberModal';
import { UnitStatusFormModal, UnitStatusImportModal } from './components/UnitStatusModals';
import { WhatsAppReminderModal } from './components/WhatsAppReminderModal';
import { WorkOrderModal } from './components/WorkOrderModal';
import { WorkStatusModal } from './components/WorkStatusModal';
import { useEiWorkspace } from './hooks/useEiWorkspace';
import { AppLayout, type MainTab } from './layouts/AppLayout';
import type { AiWorkspaceRuntimeContext } from './services/aiAssistantService';
import {
  canEditTeamAuthorizations,
  canManageAllData,
  canManageInventoryCatalog,
  canManageInventoryDestinations,
  canManageWorkPlacements,
  DailyReportCategory,
  defaultPermissionsForRole,
  EiSeedDefaults,
  EiSortHelpers,
  formatWorkPlacementList,
  hasAllPlacementAccess,
  nextDailyReportStatus,
  nextScmJobStatus,
  nextWorkOrderStatus,
  normalizeWorkPlacement,
  parseDailyReportStatus,
  parseScmJobStatus,
  parseWorkOrderStatus,
  parseWorkPlacementList,
  parseWorkPositionStatus,
  placementsIntersect,
  resolveUserPermissions,
  sanitizePersonNameOnly,
  ScmJobCategory,
  sortInventoryFields,
  WorkOrderCategory,
  WorkOrderStatus,
  WorkPositionStatus,
  type BriefingNotice,
  type DailyWorkReport,
  type InventoryCatalogItem,
  type InventoryField,
  type InventoryItem,
  type InventoryTransaction,
  type ScmJob,
  type TeamMember,
  type UnitStatusRecord,
  type WorkOrder,
} from './models/eiModels';
import { ActivityPage, type ActivitySubTab } from './pages/ActivityPage';
import { AuthPage } from './pages/AuthPage';
import { HomePage } from './pages/HomePage';
import { InventoryPage } from './pages/InventoryPage';
import { PositionsPage } from './pages/PositionsPage';
import { ProfileSetupPage } from './pages/ProfileSetupPage';
import { ReportsPage } from './pages/ReportsPage';
import { TeamPage } from './pages/TeamPage';
import { UnitStatusPage } from './pages/UnitStatusPage';
import {
  refreshSheetsSessionOnGestureIfNeeded,
  signOutAccount,
  updateActiveUserMetadata,
} from './services/authService';
import { addBriefing, deleteBriefing, updateBriefing } from './services/briefingService';
import {
  addDailyWorkReport,
  cycleDailyWorkReportStatus,
  deleteDailyWorkReport,
  updateDailyWorkReport,
  updateDailyWorkReportPhotos,
} from './services/dailyWorkReportService';
import {
  addCatalogItem,
  addInventoryDestination,
  addInventoryField,
  addInventoryItem,
  addInventoryTransaction,
  addInventoryTransactionsBatch,
  deleteCatalogItem,
  deleteInventoryDestination,
  deleteInventoryField,
  deleteInventoryItem,
  deleteInventoryTransaction,
  ensureInventoryDefaultsSeeded,
  importInventoryDatabaseBatch,
  importInventoryTransactionsBatch,
  updateCatalogItem,
  updateInventoryDestination,
  updateInventoryField,
  updateInventoryItem,
  updateInventoryTransaction,
} from './services/inventoryService';
import {
  addPersonnelNote,
  deletePersonnelNote,
  togglePersonnelNoteStatus,
} from './services/personnelNoteService';
import {
  fetchTeamPresence,
  prewarmPresenceEmailHashes,
  sendPresenceOfflineAsync,
  startPresenceSync,
  subscribeTeamPresence,
  type OnlinePresenceUser,
} from './services/presenceService';
import {
  addRegion,
  deleteRegion,
} from './services/regionService';
import {
  addScmJob,
  cycleScmJobStatus,
  deleteScmJob,
  updateScmJob,
  updateScmJobPhotos,
} from './services/scmJobService';
import { flushPendingWrites, syncFromSpreadsheet } from './services/sheetsStore';
import {
  addTeamMember,
  registerOrSyncProfileAndTeamMember,
  syncTeamMembersPlacementRename,
  updateTeamMember,
  upsertRegisteredTeamMember,
} from './services/teamMemberService';
import {
  addUnitStatus,
  deleteUnitStatus,
  importUnitStatusesBatch,
  updateUnitStatus,
} from './services/unitStatusService';
import { ensureWorkspaceSeeded, syncProfileFromTeamMember } from './services/userProfileService';
import {
  addWorkOrder,
  cycleWorkOrderStatus,
  deleteWorkOrder,
  updateWorkOrder,
  updateWorkOrderPhotos,
} from './services/workOrderService';
import {
  addWorkPlacement,
  deleteWorkPlacement,
  updateWorkPlacement,
} from './services/workPlacementService';
import {
  deletePersonPositionsAndMember,
  deleteWorkStatusLog,
  submitWorkStatus,
} from './services/workStatusService';
import { useCustomJobTitles } from './utils/customJobTitles';
import {
  exportInventoryDatabaseTemplate,
  exportInventoryToExcel,
  exportInventoryToPdf,
  exportInventoryTransactionsDatabase,
  exportReportsToExcel,
  exportReportsToPdf,
  exportUnitStatusesDatabaseTemplate,
  exportUnitStatusesToExcel,
  exportUnitStatusesToPdf,
  type InventoryExportScopeTab,
} from './utils/reportExporter';
import {
  formatSenderLabel,
  resolveSender,
  sendBrowserReminderNotification,
  shouldFire1600WibReminderNow,
} from './utils/whatsappReminder';

type ActiveModal =
  | {
      type: 'WORK_ORDER';
      mode: 'create' | 'edit' | 'photo';
      category: WorkOrderCategory;
      workOrder?: WorkOrder | null;
    }
  | {
      type: 'DAILY_REPORT';
      mode: 'create' | 'edit' | 'photo';
      category: DailyReportCategory;
      report?: DailyWorkReport | null;
    }
  | {
      type: 'SCM_JOB';
      mode: 'create' | 'edit' | 'photo';
      category: ScmJobCategory;
      scmJob?: ScmJob | null;
    }
  | { type: 'WORK_STATUS'; initialPersonName?: string | null }
  | { type: 'BRIEFING'; briefing?: BriefingNotice | null }
  | { type: 'TEAM_MEMBER'; member?: TeamMember | null }
  | { type: 'UNIT_STATUS'; unit?: UnitStatusRecord | null }
  | { type: 'UNIT_STATUS_IMPORT' }
  | { type: 'REPORT_EXPORT_FILTER'; format: 'EXCEL' | 'PDF' }
  | { type: 'PERSONNEL_NOTES' }
  | { type: 'WA_REMINDER' }
  | { type: 'SPREADSHEET_SETTINGS' }
  | { type: 'SIGN_OUT_CONFIRM' }
  | null;

interface ConfirmDialogState {
  title: string;
  message: string;
  confirmLabel: string;
  tone?: 'danger' | 'primary';
  onConfirm: () => Promise<void>;
}

function PortalContent() {
  const workspace = useEiWorkspace();
  const {
    authReady,
    user,
    needsAuth,
    hasSheetsToken,
    syncStatus,
    profile,
    regions,
    regionOptions,
    teamMembers,
    teamMembersLoaded,
    workPlacements,
    workOrders,
    workStatusLogs,
    briefings,
    scmJobs,
    dailyWorkReports,
    inventoryFields,
    inventoryCatalog,
    inventoryItems,
    inventoryTransactions,
    inventoryDestinations,
    unitStatuses,
    personnelNotes,
    isLoadingData,
    errorMessage,
  } = workspace;

  const { allJobTitles, addCustomJobTitle } = useCustomJobTitles();

  const [activeTab, setActiveTab] = useState<MainTab>('BERANDA');
  const [activitySubTab, setActivitySubTab] = useState<ActivitySubTab>('EII_WORK');
  const [inventoryInitialAction, setInventoryInitialAction] = useState<'IN' | 'OUT' | null>(null);
  const [selectedWoFilter, setSelectedWoFilter] = useState<WorkOrderCategory | null>(null);
  const [selectedDailyCategoryFilter, setSelectedDailyCategoryFilter] =
    useState<DailyReportCategory | null>(null);
  const [selectedDailyTechFilter, setSelectedDailyTechFilter] = useState<string | null>(null);
  const [selectedScmFilter, setSelectedScmFilter] = useState<ScmJobCategory | null>(null);
  const [selectedActivityPlacementFilter, setSelectedActivityPlacementFilter] =
    useState<string>('ALL');

  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState | null>(null);
  const [lightbox, setLightbox] = useState<{ url: string; caption: string } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toast, setToast] = useState<{ message: string; isReminder?: boolean } | null>(null);
  const [onlineUsers, setOnlineUsers] = useState<OnlinePresenceUser[]>([]);

  useEffect(() => {
    return subscribeTeamPresence((users) => {
      setOnlineUsers(users);
    });
  }, []);

  useEffect(() => {
    if (teamMembers.length === 0) return;
    void prewarmPresenceEmailHashes(teamMembers.map((m) => m.email || ''));
  }, [teamMembers]);

  const showToast = useCallback((message: string, isReminder = false) => {
    setToast({ message, isReminder });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), toast.isReminder ? 9000 : 3800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const displayName = useMemo(() => {
    const raw =
      profile?.activeMemberName ||
      profile?.displayName ||
      user?.displayName ||
      EiSeedDefaults.SUPERVISOR_NAME;
    return sanitizePersonNameOnly(raw) || raw;
  }, [profile, user]);

  useEffect(() => {
    if (!user) return;
    return startPresenceSync({
      userId: user.uid,
      email: (user.email || '').trim().toLowerCase(),
      name: displayName,
    });
  }, [user?.uid, user?.email, displayName]);

  useEffect(() => {
    if (user && activeTab === 'TIM') {
      void fetchTeamPresence();
    }
  }, [user, activeTab]);

  const matchedUserMember = useMemo(() => {
    const emailKey = (user?.email || '').trim().toLowerCase();
    if (emailKey) {
      const byEmail = teamMembers.find(
        (m) => (m.email || '').trim().toLowerCase() === emailKey
      );
      if (byEmail) return byEmail;
    }
    const targetKey = sanitizePersonNameOnly(displayName).toLowerCase();
    if (user?.uid) {
      const uidMatches = teamMembers.filter((m) => (m.userId || '').trim() === user.uid);
      if (targetKey) {
        const exactUidName = uidMatches.find(
          (m) => sanitizePersonNameOnly(m.name).toLowerCase() === targetKey
        );
        if (exactUidName) return exactUidName;
      }
      if (uidMatches.length === 1) {
        const candidate = uidMatches[0];
        const candEmail = (candidate.email || '').trim().toLowerCase();
        if (!emailKey || !candEmail || candEmail === emailKey) {
          return candidate;
        }
      }
    }
    if (!targetKey) return undefined;
    return teamMembers.find(
      (m) => sanitizePersonNameOnly(m.name).toLowerCase() === targetKey
    );
  }, [user?.uid, user?.email, displayName, teamMembers]);

  const jobTitle =
    matchedUserMember?.role?.trim() || profile?.jobTitle || EiSeedDefaults.DEFAULT_JOB_TITLE;
  const region =
    matchedUserMember?.region?.trim() || profile?.region || EiSeedDefaults.DEFAULT_REGION;
  const profileWorkPlacement =
    formatWorkPlacementList(parseWorkPlacementList(profile?.workPlacement)) ||
    normalizeWorkPlacement(profile?.workPlacement);
  const teamMemberWorkPlacement = formatWorkPlacementList(
    parseWorkPlacementList(matchedUserMember?.workPlacement)
  );
  const userWorkPlacement = teamMemberWorkPlacement || profileWorkPlacement;
  const userPlacementList = useMemo(
    () => parseWorkPlacementList(userWorkPlacement),
    [userWorkPlacement]
  );
  const hasFullPlacement = hasAllPlacementAccess(userWorkPlacement);
  const restrictedPlacement = hasFullPlacement
    ? null
    : userPlacementList.length === 1
    ? userPlacementList[0]
    : null;
  const allowedUserPlacements = hasFullPlacement
    ? null
    : userPlacementList.length > 1
    ? userPlacementList
    : null;

  const userPermissions = useMemo(
    () => resolveUserPermissions(matchedUserMember, jobTitle),
    [matchedUserMember, jobTitle]
  );
  const canAddAny = userPermissions.canAdd;
  const canEditAny = userPermissions.canEdit;
  const canDeleteAny = userPermissions.canDelete;
  const canDownloadDbAny = userPermissions.canDownloadDb;
  const canExportDbAny = userPermissions.canExportDb;
  const canDownloadReportAny = userPermissions.canDownloadReport;

  const canManageAll = canManageAllData(jobTitle);
  const canEditActivity = canAddAny || canEditAny;
  const canEditInventory = canAddAny || canEditAny;
  const canManageCatalog = canManageInventoryCatalog(jobTitle) || canEditAny;
  const canImportExport = canExportDbAny || canDownloadDbAny;
  const canDownloadExportInventory = canDownloadReportAny || canDownloadDbAny || canExportDbAny;
  const canManageDestinations = canManageInventoryDestinations(jobTitle) || canAddAny;
  const canManagePlacements = canManageWorkPlacements(jobTitle);
  const canEditTeamAuth = canEditTeamAuthorizations(jobTitle);

  const isSavingProfileRef = useRef(false);
  const autoSyncedTeamUidRef = useRef<string | null>(null);
  const autoSyncedProfileKeyRef = useRef<string | null>(null);
  useEffect(() => {
    if (
      !user ||
      !profile?.profileCompleted ||
      !teamMembersLoaded ||
      !syncStatus.hasRemoteSynced ||
      isSavingProfileRef.current
    ) {
      return;
    }
    const userEmailLower = (user.email || '').trim().toLowerCase();
    const memberUid = (matchedUserMember?.userId || '').trim();
    const memberEmail = (matchedUserMember?.email || '').trim().toLowerCase();
    const needsLink =
      !matchedUserMember ||
      memberUid !== user.uid ||
      (Boolean(userEmailLower) && memberEmail !== userEmailLower);
    if (!needsLink) return;
    const syncKey = `${user.uid}:${userEmailLower}:${displayName}:${matchedUserMember?.id || 'new'}`;
    if (autoSyncedTeamUidRef.current === syncKey) return;
    autoSyncedTeamUidRef.current = syncKey;
    upsertRegisteredTeamMember(user.uid, {
      name: matchedUserMember?.name || displayName,
      email: userEmailLower,
      role: jobTitle,
      region,
      workPlacement: userWorkPlacement,
      preserveExisting: true,
    }).catch(() => {});
  }, [
    user,
    profile?.profileCompleted,
    teamMembersLoaded,
    syncStatus.hasRemoteSynced,
    matchedUserMember,
    displayName,
    jobTitle,
    region,
    userWorkPlacement,
  ]);

  useEffect(() => {
    if (
      !user ||
      !matchedUserMember ||
      !profile?.profileCompleted ||
      !syncStatus.hasRemoteSynced ||
      isSavingProfileRef.current
    ) {
      return;
    }
    const nextName = matchedUserMember.name?.trim() || user.displayName;
    const nextRole = matchedUserMember.role?.trim() || user.jobTitle;
    const nextRegion = matchedUserMember.region?.trim() || user.region;
    const nextPlacement = teamMemberWorkPlacement || user.workPlacement;
    if (
      nextName !== user.displayName ||
      nextRole !== user.jobTitle ||
      nextRegion !== user.region ||
      nextPlacement !== user.workPlacement
    ) {
      updateActiveUserMetadata({
        uid: user.uid,
        displayName: nextName,
        jobTitle: nextRole,
        region: nextRegion,
        workPlacement: nextPlacement,
      });
    }

    const userEmailLower = (user.email || '').trim().toLowerCase();
    const profileNeedsSync =
      sanitizePersonNameOnly(nextName) !== sanitizePersonNameOnly(profile.displayName || '') ||
      nextRole !== (profile.jobTitle || '').trim() ||
      nextRegion !== (profile.region || '').trim() ||
      nextPlacement !== profileWorkPlacement ||
      (Boolean(userEmailLower) && (profile.email || '').trim().toLowerCase() !== userEmailLower);

    if (profileNeedsSync && nextPlacement) {
      const pKey = `${user.uid}:${userEmailLower}:${nextName}:${nextRole}:${nextRegion}:${nextPlacement}`;
      if (autoSyncedProfileKeyRef.current !== pKey) {
        autoSyncedProfileKeyRef.current = pKey;
        syncProfileFromTeamMember(user.uid, {
          email: userEmailLower,
          displayName: nextName,
          jobTitle: nextRole,
          region: nextRegion,
          workPlacement: nextPlacement,
        }).catch(() => {});
      }
    }
  }, [
    user,
    matchedUserMember,
    profile?.profileCompleted,
    profile?.displayName,
    profile?.jobTitle,
    profile?.region,
    profile?.email,
    syncStatus.hasRemoteSynced,
    profileWorkPlacement,
    teamMemberWorkPlacement,
  ]);

  const openPersonnelNotesCount = useMemo(
    () => personnelNotes.filter((n) => n.status === 'OPEN').length,
    [personnelNotes]
  );

  const allUnifiedInventoryFields = useMemo<InventoryField[]>(() => {
    const basePlacements =
      workPlacements.length > 0
        ? workPlacements
        : inventoryFields.length > 0
        ? []
        : EiSeedDefaults.defaultWorkPlacements.map((p, idx) => ({
            id: `seed_wp_${idx}`,
            workspaceId: EiSeedDefaults.SHARED_WORKSPACE_ID,
            userId: '',
            name: p.name,
            description: p.description,
            sortOrder: idx,
          }));

    const existingFieldByName = new Map<string, InventoryField>();
    inventoryFields.forEach((f) => {
      const key = normalizeWorkPlacement(f.name).toLowerCase();
      if (key && !existingFieldByName.has(key)) {
        existingFieldByName.set(key, f);
      }
    });

    const seenKeys = new Set<string>();
    const merged: InventoryField[] = [];

    basePlacements.forEach((wp, idx) => {
      const cleanName = normalizeWorkPlacement(wp.name);
      if (!cleanName) return;
      const key = cleanName.toLowerCase();
      if (seenKeys.has(key)) return;
      seenKeys.add(key);

      const matched = existingFieldByName.get(key);
      if (matched) {
        merged.push(matched);
      } else {
        merged.push({
          id: `placement_${key.replace(/[^a-z0-9]+/g, '_')}`,
          workspaceId: EiSeedDefaults.SHARED_WORKSPACE_ID,
          userId: '',
          name: cleanName,
          description: wp.description || `Penempatan Kerja ${cleanName}`,
          sortOrder: wp.sortOrder ?? idx,
        });
      }
    });

    inventoryFields.forEach((f) => {
      const cleanName = normalizeWorkPlacement(f.name);
      if (!cleanName) return;
      const key = cleanName.toLowerCase();
      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        merged.push(f);
      }
    });

    return sortInventoryFields(merged);
  }, [workPlacements, inventoryFields]);

  const placementOptions = useMemo(
    () => allUnifiedInventoryFields.map((f) => f.name).filter(Boolean),
    [allUnifiedInventoryFields]
  );

  const isAdminRole = jobTitle.toLowerCase().includes('admin');
  const canChooseAnyPlacementInForms = hasFullPlacement || canManageAll || isAdminRole;
  const modalPlacementOptions = useMemo(
    () =>
      canChooseAnyPlacementInForms
        ? placementOptions
        : userPlacementList.length > 0
        ? userPlacementList
        : placementOptions,
    [canChooseAnyPlacementInForms, placementOptions, userPlacementList]
  );

  const {
    scopedTeamMembers,
    scopedWorkStatusLogs,
    scopedWorkOrders,
    scopedDailyReports,
    scopedScmJobs,
    scopedInventoryFields,
    scopedInventoryItems,
    scopedInventoryTransactions,
  } = useMemo(() => {
    if (hasFullPlacement || userPlacementList.length === 0) {
      return {
        scopedTeamMembers: teamMembers,
        scopedWorkStatusLogs: workStatusLogs,
        scopedWorkOrders: workOrders,
        scopedDailyReports: dailyWorkReports,
        scopedScmJobs: scmJobs,
        scopedInventoryFields: allUnifiedInventoryFields,
        scopedInventoryItems: inventoryItems,
        scopedInventoryTransactions: inventoryTransactions,
      };
    }

    const memberPlacementByName = new Map<string, string>();
    const allowedPartnerNames = new Set<string>();
    const currentUserKey = sanitizePersonNameOnly(displayName).toLowerCase();
    if (currentUserKey) {
      allowedPartnerNames.add(currentUserKey);
    }

    teamMembers.forEach((m) => {
      const nameKey = sanitizePersonNameOnly(m.name).toLowerCase();
      const rawWp = formatWorkPlacementList(parseWorkPlacementList(m.workPlacement));
      if (nameKey && rawWp) {
        memberPlacementByName.set(nameKey, rawWp);
      }
      if (nameKey && placementsIntersect(userWorkPlacement, m.workPlacement)) {
        allowedPartnerNames.add(nameKey);
      }
    });

    return {
      scopedTeamMembers: teamMembers.filter((m) =>
        placementsIntersect(userWorkPlacement, m.workPlacement)
      ),
      scopedWorkStatusLogs: workStatusLogs.filter((l) =>
        allowedPartnerNames.has(sanitizePersonNameOnly(l.personName).toLowerCase())
      ),
      scopedWorkOrders: workOrders.filter((wo) => {
        if (normalizeWorkPlacement(wo.workPlacement)) {
          return placementsIntersect(userWorkPlacement, wo.workPlacement);
        }
        const techWp = memberPlacementByName.get(sanitizePersonNameOnly(wo.technician).toLowerCase());
        return placementsIntersect(userWorkPlacement, techWp);
      }),
      scopedDailyReports: dailyWorkReports.filter((rep) => {
        if (normalizeWorkPlacement(rep.workPlacement)) {
          return placementsIntersect(userWorkPlacement, rep.workPlacement);
        }
        if (normalizeWorkPlacement(rep.inventoryFieldName)) {
          return placementsIntersect(userWorkPlacement, rep.inventoryFieldName);
        }
        const techWp = memberPlacementByName.get(
          sanitizePersonNameOnly(rep.technicianName).toLowerCase()
        );
        return placementsIntersect(userWorkPlacement, techWp);
      }),
      scopedScmJobs: scmJobs.filter((scm) => {
        if (normalizeWorkPlacement(scm.workPlacement)) {
          return placementsIntersect(userWorkPlacement, scm.workPlacement);
        }
        const picWp = memberPlacementByName.get(sanitizePersonNameOnly(scm.picName).toLowerCase());
        if (picWp && placementsIntersect(userWorkPlacement, picWp)) return true;
        return placementsIntersect(userWorkPlacement, scm.destinationOrVendor);
      }),
      scopedInventoryFields: allUnifiedInventoryFields.filter((f) =>
        placementsIntersect(userWorkPlacement, f.name)
      ),
      scopedInventoryItems: inventoryItems.filter((it) =>
        placementsIntersect(userWorkPlacement, it.fieldName)
      ),
      scopedInventoryTransactions: inventoryTransactions.filter((tx) =>
        placementsIntersect(userWorkPlacement, tx.fieldName)
      ),
    };
  }, [
    hasFullPlacement,
    userPlacementList,
    userWorkPlacement,
    displayName,
    teamMembers,
    workStatusLogs,
    workOrders,
    dailyWorkReports,
    scmJobs,
    allUnifiedInventoryFields,
    inventoryItems,
    inventoryTransactions,
  ]);

  const teamMembersForPage = teamMembers;

  const activeWoCount = useMemo(
    () =>
      scopedWorkOrders.filter((w) => parseWorkOrderStatus(w.status) !== WorkOrderStatus.DONE)
        .length,
    [scopedWorkOrders]
  );

  const { currentWorkStatus, currentWorkNote } = useMemo(() => {
    const targetKey = sanitizePersonNameOnly(displayName).toLowerCase();
    const latestLog = workStatusLogs.find(
      (log) => sanitizePersonNameOnly(log.personName).toLowerCase() === targetKey
    );
    const matchedMember = teamMembers.find(
      (m) => sanitizePersonNameOnly(m.name).toLowerCase() === targetKey
    );

    if (latestLog) {
      return {
        currentWorkStatus: parseWorkPositionStatus(latestLog.workStatus),
        currentWorkNote: latestLog.destinationNote || matchedMember?.workNote || '',
      };
    }
    if (matchedMember) {
      return {
        currentWorkStatus: parseWorkPositionStatus(matchedMember.status),
        currentWorkNote: matchedMember.workNote || '',
      };
    }
    return {
      currentWorkStatus: WorkPositionStatus.KANTOR,
      currentWorkNote: '',
    };
  }, [displayName, teamMembers, workStatusLogs]);

  const nextWoCodeNumber = useMemo(() => {
    const maxCode = workOrders.reduce(
      (max, w) => Math.max(max, EiSortHelpers.parseCodeNumber(w.woCode)),
      0
    );
    return Math.max(workOrders.length, maxCode) + 1;
  }, [workOrders]);

  const nextScmCodeNumber = useMemo(() => {
    const maxCode = scmJobs.reduce(
      (max, s) => Math.max(max, EiSortHelpers.parseCodeNumber(s.jobCode)),
      0
    );
    return Math.max(scmJobs.length, maxCode) + 1;
  }, [scmJobs]);

  const nextDwrCodeNumber = useMemo(() => {
    const maxCode = dailyWorkReports.reduce(
      (max, d) => Math.max(max, EiSortHelpers.parseCodeNumber(d.reportCode)),
      0
    );
    return Math.max(dailyWorkReports.length, maxCode) + 1;
  }, [dailyWorkReports]);

  const nextTeamSortOrder = useMemo(() => {
    const maxSort = teamMembers.reduce((max, m) => Math.max(max, m.sortOrder + 1), 0);
    return Math.max(teamMembers.length, maxSort);
  }, [teamMembers]);

  const nextBriefingSortOrder = useMemo(() => {
    const maxSort = briefings.reduce((max, b) => Math.max(max, b.sortOrder + 1), 0);
    return Math.max(briefings.length, maxSort);
  }, [briefings]);

  const nextUnitOrder = useMemo(() => {
    const maxOrder = unitStatuses.reduce((max, u) => Math.max(max, u.unitOrder || 0), 0);
    return Math.max(unitStatuses.length, maxOrder) + 1;
  }, [unitStatuses]);

  useEffect(() => {
    if (!user || !profile?.profileCompleted) return;
    const checkReminder = () => {
      if (shouldFire1600WibReminderNow(new Date())) {
        const sender = resolveSender(displayName, teamMembers);
        const senderLabel = formatSenderLabel(sender.senderName, sender.senderNumber);
        sendBrowserReminderNotification(senderLabel, () => setActiveModal({ type: 'WA_REMINDER' }));
        showToast(
          `Reminder 16:00 WIB: Waktunya kirim rekap aktivitas tim ke WhatsApp (${senderLabel}).`,
          true
        );
      }
    };
    checkReminder();
    const interval = window.setInterval(checkReminder, 30_000);
    return () => window.clearInterval(interval);
  }, [user, profile?.profileCompleted, displayName, teamMembers, showToast]);

  const openSpreadsheetSettings = useCallback(() => {
    setActiveModal({ type: 'SPREADSHEET_SETTINGS' });
    if (typeof navigator === 'undefined' || navigator.onLine) {
      void (async () => {
        await refreshSheetsSessionOnGestureIfNeeded(true);
        await flushPendingWrites();
        await syncFromSpreadsheet();
      })();
    }
  }, []);

  const runAction = async (
    fn: () => Promise<void>,
    successMessage?: string,
    opts?: { rethrow?: boolean }
  ) => {
    setIsSubmitting(true);
    try {
      if (typeof navigator === 'undefined' || navigator.onLine) {
        await refreshSheetsSessionOnGestureIfNeeded(false);
      }
      await fn();
      if (successMessage) showToast(successMessage);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Terjadi kesalahan saat menyimpan ke Google Sheets.';
      showToast(msg);
      if (opts?.rethrow) {
        throw err instanceof Error ? err : new Error(msg);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleExportExcel = (filtered?: {
    workOrders: WorkOrder[];
    scmJobs: ScmJob[];
    dailyWorkReports: DailyWorkReport[];
    filterLabel?: string;
  }) => {
    try {
      const fileName = exportReportsToExcel({
        workOrders: filtered?.workOrders ?? scopedWorkOrders,
        scmJobs: filtered?.scmJobs ?? scopedScmJobs,
        dailyWorkReports: filtered?.dailyWorkReports ?? scopedDailyReports,
        briefings,
        filterLabel: filtered?.filterLabel,
      });
      showToast(`File Excel berhasil diunduh: ${fileName}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal membuat file Excel.');
    }
  };

  const handleExportPdf = (filtered?: {
    workOrders: WorkOrder[];
    scmJobs: ScmJob[];
    dailyWorkReports: DailyWorkReport[];
    filterLabel?: string;
  }) => {
    try {
      const fileName = exportReportsToPdf({
        workOrders: filtered?.workOrders ?? scopedWorkOrders,
        scmJobs: filtered?.scmJobs ?? scopedScmJobs,
        dailyWorkReports: filtered?.dailyWorkReports ?? scopedDailyReports,
        briefings,
        filterLabel: filtered?.filterLabel,
      });
      showToast(`File PDF berhasil diunduh: ${fileName}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal membuat file PDF.');
    }
  };

  const handleExportInventoryExcel = (
    filteredItems?: InventoryItem[],
    filteredTxs?: InventoryTransaction[],
    fieldScopeLabel?: string,
    activeTabScope: InventoryExportScopeTab = 'ALL',
    catalogItemsScope?: InventoryCatalogItem[]
  ) => {
    try {
      const fileName = exportInventoryToExcel({
        items: filteredItems ?? scopedInventoryItems,
        transactions: filteredTxs ?? scopedInventoryTransactions,
        fieldScopeLabel,
        activeTab: activeTabScope,
        catalogItems: catalogItemsScope ?? inventoryCatalog,
      });
      showToast(`Export Inventory Excel berhasil diunduh: ${fileName}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal membuat Export Inventory Excel.');
    }
  };

  const handleExportInventoryPdf = (
    filteredItems?: InventoryItem[],
    filteredTxs?: InventoryTransaction[],
    fieldScopeLabel?: string,
    activeTabScope: InventoryExportScopeTab = 'ALL',
    catalogItemsScope?: InventoryCatalogItem[]
  ) => {
    try {
      const fileName = exportInventoryToPdf({
        items: filteredItems ?? scopedInventoryItems,
        transactions: filteredTxs ?? scopedInventoryTransactions,
        fieldScopeLabel,
        activeTab: activeTabScope,
        catalogItems: catalogItemsScope ?? inventoryCatalog,
      });
      showToast(`Export Inventory PDF berhasil diunduh: ${fileName}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal membuat Export Inventory PDF.');
    }
  };

  const handleDownloadInventoryDatabase = (fieldFilters?: string[]) => {
    try {
      const fileName = exportInventoryDatabaseTemplate({
        fields: scopedInventoryFields,
        items: scopedInventoryItems,
        fieldFilters,
        restrictedPlacement,
      });
      showToast(`Database Excel Stock berhasil diunduh: ${fileName}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal membuat template database Excel.');
    }
  };

  const handleDownloadInventoryTransactionsDatabase = (
    txType: 'IN' | 'OUT',
    fieldFilter?: string,
    extraFilters?: {
      fieldFilters?: string[];
      destinationFilters?: string[];
      picFilters?: string[];
    }
  ) => {
    try {
      const fileName = exportInventoryTransactionsDatabase({
        txType,
        fields: scopedInventoryFields,
        items: scopedInventoryItems,
        transactions: scopedInventoryTransactions,
        restrictedPlacement,
        fieldFilter,
        fieldFilters: extraFilters?.fieldFilters,
        destinationFilters: extraFilters?.destinationFilters,
        picFilters: extraFilters?.picFilters,
      });
      showToast(
        `Database Excel ${txType === 'IN' ? 'Barang Masuk (In)' : 'Barang Keluar (Out)'} berhasil diunduh: ${fileName}`
      );
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : `Gagal membuat database Excel ${txType === 'IN' ? 'In' : 'Out'}.`
      );
    }
  };

  const handleExportUnitStatusesExcel = (
    filteredUnits?: UnitStatusRecord[],
    filterLabel?: string
  ) => {
    try {
      const fileName = exportUnitStatusesToExcel({
        unitStatuses: filteredUnits ?? unitStatuses,
        filterLabel,
      });
      showToast(`Status Unit Excel berhasil diunduh: ${fileName}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal membuat file Excel Status Unit.');
    }
  };

  const handleExportUnitStatusesPdf = (
    filteredUnits?: UnitStatusRecord[],
    filterLabel?: string
  ) => {
    try {
      const fileName = exportUnitStatusesToPdf({
        unitStatuses: filteredUnits ?? unitStatuses,
        filterLabel,
      });
      showToast(`Status Unit PDF berhasil diunduh: ${fileName}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal membuat file PDF Status Unit.');
    }
  };

  const handleDownloadUnitStatusesDatabase = (
    filteredUnits?: UnitStatusRecord[],
    filterLabel?: string
  ) => {
    try {
      const fileName = exportUnitStatusesDatabaseTemplate({
        unitStatuses: filteredUnits ?? unitStatuses,
        filterLabel,
      });
      showToast(`Database Excel Status Unit berhasil diunduh: ${fileName}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal membuat template Status Unit.');
    }
  };

  // Brief check while local session resolves synchronously
  if (!authReady) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-[#F1F6FD] to-[#E5EFFC] p-6 text-center">
        <div className="rounded-3xl border border-[#D5E2F4] bg-white px-8 py-7 shadow-xl">
          <img
            src={logoSinerco}
            alt="Logo Sinerco"
            className="mx-auto h-12 w-auto object-contain"
          />
          <div className="mt-4 flex items-center justify-center gap-2 text-sm font-bold text-[#1554B5]">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Memuat Portal SCM &amp; EII...</span>
          </div>
          <p className="mt-1 text-xs font-semibold text-[#526684]">
            SCM Operation &amp; EII Team • All Field
          </p>
        </div>
      </div>
    );
  }

  // Gate 1: Google Sign-In (Firebase Auth + Google Sheets OAuth)
  if (needsAuth || !user) {
    return (
      <AuthPage
        onSignedIn={async () => {
          await syncFromSpreadsheet();
        }}
      />
    );
  }

  // Gate 2: Worker Profile Setup (Pick from Team Member or register new member to Google Sheets)
  if (!profile || !profile.profileCompleted || !userWorkPlacement) {
    return (
      <ProfileSetupPage
        userEmail={user.email || ''}
        initialName={profile?.displayName || user.displayName || ''}
        initialJobTitle={profile?.jobTitle || user.jobTitle || EiSeedDefaults.DEFAULT_JOB_TITLE}
        initialRegion={profile?.region || user.region || EiSeedDefaults.DEFAULT_REGION}
        initialWorkPlacement={profile?.workPlacement || user.workPlacement || ''}
        teamMembers={teamMembers}
        placementOptions={placementOptions}
        regionOptions={regionOptions}
        isSubmitting={isSubmitting}
        externalError={errorMessage || syncStatus.syncError}
        onSaveProfile={async (workerName, selectedJob, selectedRegion, selectedPlacement) => {
          isSavingProfileRef.current = true;
          setIsSubmitting(true);
          try {
            if (typeof navigator === 'undefined' || navigator.onLine) {
              await refreshSheetsSessionOnGestureIfNeeded(false);
            }
            await ensureWorkspaceSeeded(user.uid, workerName);
            await ensureInventoryDefaultsSeeded(user.uid);
            const regRes = await registerOrSyncProfileAndTeamMember(user.uid, {
              name: workerName,
              email: user.email || '',
              jobTitle: selectedJob,
              region: selectedRegion,
              workPlacement: selectedPlacement,
            });
            updateActiveUserMetadata({
              uid: user.uid,
              displayName: workerName,
              jobTitle: selectedJob,
              region: selectedRegion,
              workPlacement: selectedPlacement,
            });
            showToast(
              regRes.syncedRemote
                ? `Profil ${workerName} tersimpan sinkron ke Google Sheets. Selamat datang!`
                : `Profil ${workerName} aktif dan otomatis disinkronkan ke Google Sheets.`
            );
          } finally {
            isSavingProfileRef.current = false;
            setIsSubmitting(false);
          }
        }}
        onSignOut={async () => {
          await signOutAccount();
        }}
      />
    );
  }

  const effectiveBriefings = briefings.length > 0 ? briefings : EiSeedDefaults.briefings;

  const resolveRealInventoryField = async (rawFieldId: string, rawFieldName: string) => {
    const cleanName = normalizeWorkPlacement(rawFieldName);
    const existingField = inventoryFields.find(
      (f) => f.name.trim().toLowerCase() === cleanName.toLowerCase()
    );
    if (existingField) {
      return { fieldId: existingField.id, fieldName: existingField.name };
    }
    if (!rawFieldId || rawFieldId.startsWith('placement_') || rawFieldId === 'general') {
      const createdField = await addInventoryField(user.uid, {
        name: cleanName,
        description: `Field ${cleanName}`,
      });
      return { fieldId: createdField.id, fieldName: createdField.name };
    }
    return { fieldId: rawFieldId, fieldName: cleanName };
  };

  const handleAddUnifiedPlacementAndField = async (name: string, description: string) => {
    const cleanName = normalizeWorkPlacement(name);
    const existingWp = workPlacements.find(
      (wp) => normalizeWorkPlacement(wp.name).toLowerCase() === cleanName.toLowerCase()
    );
    const placement =
      existingWp ?? (await addWorkPlacement(user.uid, { name: cleanName, description }));

    const existingField = inventoryFields.find(
      (f) => normalizeWorkPlacement(f.name).toLowerCase() === cleanName.toLowerCase()
    );
    const field =
      existingField ?? (await addInventoryField(user.uid, { name: cleanName, description }));

    return { placement, field };
  };

  const handleUpdateUnifiedField = async (
    existing: InventoryField,
    params: { name: string; description: string }
  ) => {
    const cleanName = normalizeWorkPlacement(params.name);
    const oldKey = normalizeWorkPlacement(existing.name).toLowerCase();

    if (existing.id.startsWith('placement_')) {
      const matchedReal = inventoryFields.find(
        (f) => normalizeWorkPlacement(f.name).toLowerCase() === oldKey
      );
      if (matchedReal) {
        await updateInventoryField(user.uid, matchedReal, {
          name: cleanName,
          description: params.description,
        });
      } else {
        await addInventoryField(user.uid, {
          name: cleanName,
          description: params.description,
        });
      }
    } else {
      await updateInventoryField(user.uid, existing, {
        name: cleanName,
        description: params.description,
      });
    }

    const matchingWp = workPlacements.find(
      (wp) => normalizeWorkPlacement(wp.name).toLowerCase() === oldKey
    );
    if (matchingWp) {
      await updateWorkPlacement(user.uid, matchingWp, {
        name: cleanName,
        description: params.description,
      });
    } else if (canManagePlacements) {
      await addWorkPlacement(user.uid, {
        name: cleanName,
        description: params.description,
      });
    }

    if (oldKey !== cleanName.toLowerCase()) {
      await syncTeamMembersPlacementRename(user.uid, existing.name, cleanName);
    }
  };

  const handleDeleteUnifiedPlacementOrField = async (opts: {
    placementId?: string;
    fieldId?: string;
    name?: string;
  }) => {
    const targetFromField = opts.fieldId
      ? allUnifiedInventoryFields.find((f) => f.id === opts.fieldId)
      : undefined;
    const targetFromWp = opts.placementId
      ? workPlacements.find((wp) => wp.id === opts.placementId)
      : undefined;
    const targetName = normalizeWorkPlacement(
      opts.name || targetFromField?.name || targetFromWp?.name || ''
    );
    const targetKey = targetName.toLowerCase();

    const wpIds = new Set<string>();
    if (opts.placementId && !opts.placementId.startsWith('placement_') && !opts.placementId.startsWith('seed_')) {
      wpIds.add(opts.placementId);
    }
    if (targetKey) {
      workPlacements
        .filter((wp) => normalizeWorkPlacement(wp.name).toLowerCase() === targetKey)
        .forEach((wp) => wpIds.add(wp.id));
    }

    const fieldIds = new Set<string>();
    if (opts.fieldId && !opts.fieldId.startsWith('placement_')) {
      fieldIds.add(opts.fieldId);
    }
    if (targetKey) {
      inventoryFields
        .filter((f) => normalizeWorkPlacement(f.name).toLowerCase() === targetKey)
        .forEach((f) => fieldIds.add(f.id));
    }

    for (const wpId of wpIds) {
      await deleteWorkPlacement(user.uid, wpId);
    }
    for (const fId of fieldIds) {
      await deleteInventoryField(user.uid, fId);
    }
  };

  const confirmAndCycleWorkOrder = (wo: WorkOrder) => {
    const nextStatus = nextWorkOrderStatus(parseWorkOrderStatus(wo.status));
    setConfirmDialog({
      title: `Ubah Status ${wo.woCode}?`,
      message: `Status Work Order "${wo.equipmentTag}" akan diperbarui di Google Sheets menjadi "${nextStatus}".`,
      confirmLabel: `Ubah ke ${nextStatus}`,
      tone: 'primary',
      onConfirm: async () => {
        await runAction(async () => {
          const next = await cycleWorkOrderStatus(user.uid, wo);
          showToast(`${wo.woCode} diubah ke status ${next}.`);
        });
      },
    });
  };

  const confirmAndCycleDailyReport = (rep: DailyWorkReport) => {
    const nextStatus = nextDailyReportStatus(parseDailyReportStatus(rep.status));
    setConfirmDialog({
      title: `Ubah Status ${rep.reportCode}?`,
      message: `Status Daily Report "${rep.equipmentName}" akan diperbarui di Google Sheets menjadi "${nextStatus}".`,
      confirmLabel: `Ubah ke ${nextStatus}`,
      tone: 'primary',
      onConfirm: async () => {
        await runAction(async () => {
          const next = await cycleDailyWorkReportStatus(user.uid, rep);
          showToast(`${rep.reportCode} diubah ke status ${next}.`);
        });
      },
    });
  };

  const confirmAndCycleScmJob = (scm: ScmJob) => {
    const nextStatus = nextScmJobStatus(parseScmJobStatus(scm.status));
    setConfirmDialog({
      title: `Ubah Status ${scm.jobCode}?`,
      message: `Status Job SCM "${scm.title}" akan diperbarui di Google Sheets menjadi "${nextStatus}".`,
      confirmLabel: `Ubah ke ${nextStatus}`,
      tone: 'primary',
      onConfirm: async () => {
        await runAction(async () => {
          const next = await cycleScmJobStatus(user.uid, scm);
          showToast(`${scm.jobCode} diubah ke status ${next}.`);
        });
      },
    });
  };

  const aiRuntimeContext: AiWorkspaceRuntimeContext = {
    userId: user.uid,
    displayName,
    jobTitle,
    region,
    userWorkPlacement,
    userPlacementList,
    hasFullPlacement,
    canEditActivity,
    canEditInventory,
    allPlacements: placementOptions,
    workOrders: scopedWorkOrders,
    dailyWorkReports: scopedDailyReports,
    scmJobs: scopedScmJobs,
    inventoryFields: scopedInventoryFields,
    inventoryItems: scopedInventoryItems,
    inventoryTransactions: scopedInventoryTransactions,
    inventoryDestinations,
    unitStatuses,
    nextWoCodeNumber,
    nextDwrCodeNumber,
    nextScmCodeNumber,
    onToast: (msg) => showToast(msg),
  };

  return (
    <AppLayout
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      displayName={displayName}
      jobTitle={jobTitle}
      region={region}
      workPlacement={userWorkPlacement}
      activeWoCount={activeWoCount}
      inventoryItemCount={scopedInventoryItems.length}
      lastSyncedAt={syncStatus.lastSyncedAt}
      onOpenWaReminder={() => setActiveModal({ type: 'WA_REMINDER' })}
      onOpenSpreadsheetSettings={openSpreadsheetSettings}
      onSignOutClick={() => setActiveModal({ type: 'SIGN_OUT_CONFIRM' })}
    >
      {/* Google Sheets Sync Error Banner (if any) */}
      {(errorMessage || syncStatus.syncError) && (
        <div className="mx-3 mt-3 flex items-center justify-between gap-2 rounded-2xl border border-[#FECDD3] bg-[#FFF1F2] px-4 py-3 text-xs font-semibold text-[#E11D48] sm:mx-0">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMessage || syncStatus.syncError}</span>
          </div>
          <button
            type="button"
            onClick={openSpreadsheetSettings}
            className="shrink-0 rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-[#1554B5] shadow-2xs"
          >
            Cek Sheets
          </button>
        </div>
      )}

      {/* Subtle Initial Data Sync Indicator */}
      {isLoadingData && teamMembers.length === 0 && (
        <div className="mx-3 mt-3 flex items-center gap-2 rounded-2xl border border-[#D6E6FF] bg-[#EAF2FF] px-4 py-2.5 text-xs font-semibold text-[#1554B5] sm:mx-0">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Menyinkronkan data dari Google Spreadsheet...</span>
        </div>
      )}

      {/* Main 7 Tabs */}
      {activeTab === 'BERANDA' && (
        <HomePage
          displayName={displayName}
          jobTitle={jobTitle}
          region={region}
          workPlacement={userWorkPlacement}
          canEdit={canEditActivity}
          canEditInventory={canEditInventory}
          canManageBriefings={canManageAll}
          canExport={canDownloadReportAny || canExportDbAny}
          currentWorkStatus={currentWorkStatus}
          currentWorkNote={currentWorkNote}
          activeWoCount={activeWoCount}
          openNotesCount={openPersonnelNotesCount}
          inventoryItemCount={scopedInventoryItems.length}
          unitStatusCount={unitStatuses.length}
          teamMembers={scopedTeamMembers}
          workOrders={scopedWorkOrders}
          dailyWorkReports={scopedDailyReports}
          scmJobs={scopedScmJobs}
          briefings={effectiveBriefings}
          onNotificationClick={() => setActiveModal({ type: 'PERSONNEL_NOTES' })}
          onOpenWaReminder={() => setActiveModal({ type: 'WA_REMINDER' })}
          onOpenSpreadsheetSettings={openSpreadsheetSettings}
          onSignOutClick={() => setActiveModal({ type: 'SIGN_OUT_CONFIRM' })}
          onOpenWorkStatus={() =>
            setActiveModal({ type: 'WORK_STATUS', initialPersonName: displayName })
          }
          onOpenActivityEii={() => {
            setSelectedWoFilter(null);
            setActivitySubTab('EII_WORK');
            setActiveTab('AKTIVITAS');
          }}
          onOpenActivityDaily={() => {
            setActivitySubTab('DAILY_REPORT');
            setActiveTab('AKTIVITAS');
          }}
          onOpenActivityScm={() => {
            setActivitySubTab('SCM_LOGISTICS');
            setActiveTab('AKTIVITAS');
          }}
          onOpenInventoryTab={() => setActiveTab('INVENTORY')}
          onOpenInventoryInInput={() => {
            setInventoryInitialAction('IN');
            setActiveTab('INVENTORY');
          }}
          onOpenInventoryOutInput={() => {
            setInventoryInitialAction('OUT');
            setActiveTab('INVENTORY');
          }}
          onOpenUnitStatusTab={() => setActiveTab('UNIT_STATUS')}
          onOpenPm={() => {
            setSelectedWoFilter(WorkOrderCategory.PM);
            setActivitySubTab('EII_WORK');
            setActiveTab('AKTIVITAS');
          }}
          onOpenCm={() => {
            setSelectedWoFilter(WorkOrderCategory.CM);
            setActivitySubTab('EII_WORK');
            setActiveTab('AKTIVITAS');
          }}
          onOpenBreakdown={() => {
            setSelectedWoFilter(WorkOrderCategory.BREAKDOWN);
            setActivitySubTab('EII_WORK');
            setActiveTab('AKTIVITAS');
          }}
          onOpenPositionsTab={() => setActiveTab('POSISI')}
          onOpenTeamTab={() => setActiveTab('TIM')}
          onExportExcel={() => setActiveModal({ type: 'REPORT_EXPORT_FILTER', format: 'EXCEL' })}
          onExportPdf={() => setActiveModal({ type: 'REPORT_EXPORT_FILTER', format: 'PDF' })}
          onEditBriefing={(notice) => setActiveModal({ type: 'BRIEFING', briefing: notice })}
          onAddBriefing={() => setActiveModal({ type: 'BRIEFING', briefing: null })}
          onCycleWorkOrderStatus={confirmAndCycleWorkOrder}
          onOpenWorkOrderPhoto={(wo) =>
            setActiveModal({
              type: 'WORK_ORDER',
              mode: 'photo',
              category: WorkOrderCategory.PM,
              workOrder: wo,
            })
          }
          onEditWorkOrder={(wo) =>
            setActiveModal({
              type: 'WORK_ORDER',
              mode: 'edit',
              category: WorkOrderCategory.PM,
              workOrder: wo,
            })
          }
          onCycleDailyReportStatus={confirmAndCycleDailyReport}
          onOpenDailyReportPhoto={(rep) =>
            setActiveModal({
              type: 'DAILY_REPORT',
              mode: 'photo',
              category: DailyReportCategory.DAILY_INSPECTION,
              report: rep,
            })
          }
          onEditDailyReport={(rep) =>
            setActiveModal({
              type: 'DAILY_REPORT',
              mode: 'edit',
              category: DailyReportCategory.DAILY_INSPECTION,
              report: rep,
            })
          }
          onCycleScmStatus={confirmAndCycleScmJob}
          onOpenScmPhoto={(scm) =>
            setActiveModal({
              type: 'SCM_JOB',
              mode: 'photo',
              category: ScmJobCategory.PURCHASE_REQUEST,
              scmJob: scm,
            })
          }
          onEditScmJob={(scm) =>
            setActiveModal({
              type: 'SCM_JOB',
              mode: 'edit',
              category: ScmJobCategory.PURCHASE_REQUEST,
              scmJob: scm,
            })
          }
          onPreviewImage={(url, caption) => setLightbox({ url, caption })}
        />
      )}

      {activeTab === 'AKTIVITAS' && (
        <ActivityPage
          selectedSubTab={activitySubTab}
          onSelectSubTab={setActivitySubTab}
          workOrders={scopedWorkOrders}
          dailyWorkReports={scopedDailyReports}
          scmJobs={scopedScmJobs}
          teamMembers={scopedTeamMembers}
          briefings={effectiveBriefings}
          placementOptions={placementOptions}
          allowedPlacements={allowedUserPlacements}
          selectedPlacementFilter={selectedActivityPlacementFilter}
          onSelectPlacementFilter={setSelectedActivityPlacementFilter}
          restrictedPlacement={restrictedPlacement}
          selectedWoFilter={selectedWoFilter}
          onSelectWoFilter={setSelectedWoFilter}
          selectedDailyCategoryFilter={selectedDailyCategoryFilter}
          onSelectDailyCategoryFilter={setSelectedDailyCategoryFilter}
          selectedDailyTechFilter={selectedDailyTechFilter}
          onSelectDailyTechFilter={setSelectedDailyTechFilter}
          selectedScmFilter={selectedScmFilter}
          onSelectScmFilter={setSelectedScmFilter}
          canEdit={canEditActivity}
          canManageBriefings={canManageAll}
          onNewWorkOrder={(cat) =>
            setActiveModal({ type: 'WORK_ORDER', mode: 'create', category: cat })
          }
          onCycleWorkOrderStatus={confirmAndCycleWorkOrder}
          onOpenWorkOrderPhoto={(wo) =>
            setActiveModal({
              type: 'WORK_ORDER',
              mode: 'photo',
              category: WorkOrderCategory.PM,
              workOrder: wo,
            })
          }
          onEditWorkOrder={(wo) =>
            setActiveModal({
              type: 'WORK_ORDER',
              mode: 'edit',
              category: WorkOrderCategory.PM,
              workOrder: wo,
            })
          }
          onNewDailyReport={(cat) =>
            setActiveModal({ type: 'DAILY_REPORT', mode: 'create', category: cat })
          }
          onCycleDailyReportStatus={confirmAndCycleDailyReport}
          onOpenDailyReportPhoto={(rep) =>
            setActiveModal({
              type: 'DAILY_REPORT',
              mode: 'photo',
              category: DailyReportCategory.DAILY_INSPECTION,
              report: rep,
            })
          }
          onEditDailyReport={(rep) =>
            setActiveModal({
              type: 'DAILY_REPORT',
              mode: 'edit',
              category: DailyReportCategory.DAILY_INSPECTION,
              report: rep,
            })
          }
          onNewScmJob={(cat) =>
            setActiveModal({ type: 'SCM_JOB', mode: 'create', category: cat })
          }
          onCycleScmStatus={confirmAndCycleScmJob}
          onOpenScmPhoto={(scm) =>
            setActiveModal({
              type: 'SCM_JOB',
              mode: 'photo',
              category: ScmJobCategory.PURCHASE_REQUEST,
              scmJob: scm,
            })
          }
          onEditScmJob={(scm) =>
            setActiveModal({
              type: 'SCM_JOB',
              mode: 'edit',
              category: ScmJobCategory.PURCHASE_REQUEST,
              scmJob: scm,
            })
          }
          onAddBriefing={() => setActiveModal({ type: 'BRIEFING', briefing: null })}
          onEditBriefing={(notice) => setActiveModal({ type: 'BRIEFING', briefing: notice })}
          onPreviewImage={(url, caption) => setLightbox({ url, caption })}
        />
      )}

      {activeTab === 'INVENTORY' && (
        <InventoryPage
          fields={scopedInventoryFields}
          catalogItems={inventoryCatalog}
          items={scopedInventoryItems}
          transactions={scopedInventoryTransactions}
          destinations={inventoryDestinations}
          defaultPicName={displayName}
          preferredDefaultField={userPlacementList[0] || ''}
          initialOpenAction={inventoryInitialAction}
          onConsumeInitialAction={() => setInventoryInitialAction(null)}
          canAdd={canAddAny}
          canEdit={canEditAny}
          canDelete={canDeleteAny}
          canManageCatalog={canManageCatalog}
          canImportExport={canImportExport}
          canDownloadExport={canDownloadExportInventory}
          canManageDestinations={canManageDestinations}
          canManagePlacements={canManagePlacements}
          restrictedPlacement={restrictedPlacement}
          allowedPlacements={allowedUserPlacements}
          onAddField={async (params) => {
            const { field } = await handleAddUnifiedPlacementAndField(
              params.name,
              params.description
            );
            showToast(`Penempatan / Field "${field.name}" berhasil ditambahkan ke Tim & Inventory.`);
            return field;
          }}
          onUpdateField={async (existing, params) => {
            await runAction(
              () => handleUpdateUnifiedField(existing, params),
              `Penempatan / Field "${params.name}" berhasil diperbarui di Tim & Inventory.`,
              { rethrow: true }
            );
          }}
          onDeleteField={async (fieldId) => {
            setConfirmDialog({
              title: 'Hapus Penempatan / Field?',
              message: 'Data Field akan dihapus dari daftar Tim & Inventory di Google Sheets.',
              confirmLabel: 'Hapus Field',
              tone: 'danger',
              onConfirm: () =>
                runAction(
                  () => handleDeleteUnifiedPlacementOrField({ fieldId }),
                  'Penempatan / Field berhasil dihapus dari Tim & Inventory.'
                ),
            });
          }}
          onAddCatalogItem={async (params) => {
            const created = await addCatalogItem(user.uid, params);
            showToast(`Katalog "${created.itemNumber} - ${created.itemName}" ditambahkan ke Master.`);
            return created;
          }}
          onUpdateCatalogItem={async (existing, params) => {
            await runAction(
              async () => {
                await updateCatalogItem(user.uid, existing, params);
              },
              `Katalog "${params.itemNumber}" diperbarui untuk seluruh Field.`,
              { rethrow: true }
            );
          }}
          onDeleteCatalogItem={async (catalogId) => {
            setConfirmDialog({
              title: 'Hapus Item Katalog Master?',
              message: 'Item katalog ini akan dihapus dari Google Sheets.',
              confirmLabel: 'Hapus Katalog',
              tone: 'danger',
              onConfirm: () =>
                runAction(
                  () => deleteCatalogItem(user.uid, catalogId),
                  'Item Katalog Master dihapus.'
                ),
            });
          }}
          onAddItem={async (params) => {
            const resolvedField = await resolveRealInventoryField(params.fieldId, params.fieldName);
            const created = await addInventoryItem(user.uid, {
              ...params,
              fieldId: resolvedField.fieldId,
              fieldName: resolvedField.fieldName,
            });
            showToast(`Barang "${created.itemNumber} - ${created.itemName}" disimpan ke Google Sheets.`);
            return created;
          }}
          onUpdateItem={async (existing, params) => {
            await runAction(
              () => updateInventoryItem(user.uid, existing, params),
              `Stock "${params.itemNumber}" berhasil diperbarui.`,
              { rethrow: true }
            );
          }}
          onDeleteItem={async (itemId) => {
            setConfirmDialog({
              title: 'Hapus Item Stock?',
              message: 'Item stock ini akan dihapus dari Google Sheets.',
              confirmLabel: 'Hapus Stock',
              tone: 'danger',
              onConfirm: () =>
                runAction(
                  () => deleteInventoryItem(user.uid, itemId),
                  'Item stock berhasil dihapus.'
                ),
            });
          }}
          onAddTransaction={async (params) => {
            await runAction(
              () => addInventoryTransaction(user.uid, params),
              `Transaksi barang ${params.txType === 'IN' ? 'Masuk (In)' : 'Keluar (Out)'} tersimpan ke Google Sheets.`,
              { rethrow: true }
            );
          }}
          onAddTransactionsBatch={async (params) => {
            await runAction(
              async () => {
                await addInventoryTransactionsBatch(user.uid, params);
              },
              `${params.lines.length} barang ${params.txType === 'IN' ? 'Masuk (In)' : 'Keluar (Out)'} tersimpan ke Google Sheets.`,
              { rethrow: true }
            );
          }}
          onUpdateTransaction={async (existing, params) => {
            await runAction(
              () => updateInventoryTransaction(user.uid, existing, params),
              'Transaksi inventory berhasil diperbarui.',
              { rethrow: true }
            );
          }}
          onDeleteTransaction={async (txId) => {
            setConfirmDialog({
              title: 'Hapus Transaksi Inventory?',
              message: 'Transaksi ini akan dihapus dan sisa stok akan dihitung ulang di Google Sheets.',
              confirmLabel: 'Hapus Transaksi',
              tone: 'danger',
              onConfirm: () =>
                runAction(
                  () => deleteInventoryTransaction(user.uid, txId),
                  'Transaksi inventory berhasil dihapus.'
                ),
            });
          }}
          onAddDestination={async (params) => {
            const created = await addInventoryDestination(user.uid, params);
            showToast(`Tujuan "${created.name}" ditambahkan.`);
            return created;
          }}
          onUpdateDestination={async (existing, params) => {
            await runAction(
              () => updateInventoryDestination(user.uid, existing, params),
              `Tujuan "${params.name}" diperbarui.`
            );
          }}
          onDeleteDestination={async (destId) => {
            setConfirmDialog({
              title: 'Hapus Tujuan Pemakaian?',
              message: 'Daftar tujuan pemakaian ini akan dihapus dari Google Sheets.',
              confirmLabel: 'Hapus Tujuan',
              tone: 'danger',
              onConfirm: () =>
                runAction(
                  () => deleteInventoryDestination(user.uid, destId),
                  'Tujuan pemakaian dihapus.'
                ),
            });
          }}
          onExportInventoryExcel={(itemsArg, txsArg, fieldLabel, activeTabScope, catalogArg) =>
            handleExportInventoryExcel(itemsArg, txsArg, fieldLabel, activeTabScope, catalogArg)
          }
          onExportInventoryPdf={(itemsArg, txsArg, fieldLabel, activeTabScope, catalogArg) =>
            handleExportInventoryPdf(itemsArg, txsArg, fieldLabel, activeTabScope, catalogArg)
          }
          onDownloadDatabase={handleDownloadInventoryDatabase}
          onImportDatabase={async (params) => {
            const res = await importInventoryDatabaseBatch(user.uid, params);
            showToast(
              `Import ke Google Sheets selesai: ${res.createdCount} barang baru, ${res.updatedCount} diperbarui, ${res.createdFieldsCount} Field baru.`
            );
            return res;
          }}
          onDownloadTransactionDatabase={handleDownloadInventoryTransactionsDatabase}
          onImportTransactionDatabase={async (params) => {
            const res = await importInventoryTransactionsBatch(user.uid, {
              ...params,
              defaultPicName: displayName,
              restrictedPlacement,
            });
            const skippedNote =
              res.skippedCount > 0 ? `, ${res.skippedCount} baris dilewati` : '';
            showToast(
              `Import ${params.txType === 'IN' ? 'Barang Masuk (In)' : 'Barang Keluar (Out)'} ke Google Sheets selesai: ${res.createdTxCount} transaksi dicatat, ${res.createdItemsCount} item baru, ${res.createdFieldsCount} Field baru${skippedNote}.`
            );
            return res;
          }}
        />
      )}

      {activeTab === 'UNIT_STATUS' && (
        <UnitStatusPage
          unitStatuses={unitStatuses}
          canManage={canManageAll}
          canAdd={canAddAny}
          canEdit={canEditAny}
          canDelete={canDeleteAny}
          canExport={canDownloadReportAny || canExportDbAny}
          canDownloadDb={canDownloadDbAny}
          onAddUnit={() => setActiveModal({ type: 'UNIT_STATUS', unit: null })}
          onEditUnit={(unit) => setActiveModal({ type: 'UNIT_STATUS', unit })}
          onDeleteUnit={async (unitId) => {
            const target = unitStatuses.find((u) => u.id === unitId);
            await runAction(
              () => deleteUnitStatus(user.uid, unitId),
              `Status Unit ${target?.unitNumber || ''} berhasil dihapus dari Google Sheets.`
            );
          }}
          onExportExcel={handleExportUnitStatusesExcel}
          onExportPdf={handleExportUnitStatusesPdf}
          onDownloadDatabase={handleDownloadUnitStatusesDatabase}
          onOpenImportModal={() => setActiveModal({ type: 'UNIT_STATUS_IMPORT' })}
        />
      )}

      {activeTab === 'POSISI' && (
        <PositionsPage
          teamMembers={scopedTeamMembers}
          workStatusLogs={scopedWorkStatusLogs}
          personnelNotes={personnelNotes}
          userWorkPlacement={userWorkPlacement}
          hasFullPlacementAccess={hasFullPlacement}
          canEdit={canEditAny || canAddAny}
          onOpenUpdateStatus={(personName) =>
            setActiveModal({
              type: 'WORK_STATUS',
              initialPersonName: personName || displayName,
            })
          }
          onOpenPersonnelNotes={() => setActiveModal({ type: 'PERSONNEL_NOTES' })}
          onDeletePerson={
            canDeleteAny
              ? async (personName, matchingMemberId, matchingLogIds) => {
                  setConfirmDialog({
                    title: `Hapus ${personName}?`,
                    message: `Data personel ${personName} dan seluruh riwayat posisinya akan dihapus dari Google Sheets.`,
                    confirmLabel: 'Ya, Hapus Personel',
                    tone: 'danger',
                    onConfirm: () =>
                      runAction(
                        () =>
                          deletePersonPositionsAndMember(user.uid, matchingMemberId, matchingLogIds),
                        `${personName} berhasil dihapus dari Posisi Kerja & Tim.`
                      ),
                  });
                }
              : undefined
          }
          onDeleteLog={
            canDeleteAny
              ? async (logId) => {
                  setConfirmDialog({
                    title: 'Hapus Log Posisi?',
                    message: 'Riwayat log posisi ini akan dihapus dari Google Sheets.',
                    confirmLabel: 'Hapus Log',
                    tone: 'danger',
                    onConfirm: () =>
                      runAction(
                        () => deleteWorkStatusLog(user.uid, logId),
                        'Riwayat log posisi berhasil dihapus.'
                      ),
                  });
                }
              : undefined
          }
        />
      )}

      {activeTab === 'LAPORAN' && (
        <ReportsPage
          workOrders={scopedWorkOrders}
          scmJobs={scopedScmJobs}
          dailyWorkReports={scopedDailyReports}
          briefings={effectiveBriefings}
          teamMembers={scopedTeamMembers}
          placementOptions={placementOptions}
          inventoryFields={scopedInventoryFields}
          inventoryItems={scopedInventoryItems}
          inventoryTransactions={scopedInventoryTransactions}
          canExport={canDownloadReportAny || canExportDbAny}
          restrictedPlacement={restrictedPlacement}
          allowedPlacements={allowedUserPlacements}
          onExportExcel={handleExportExcel}
          onExportPdf={handleExportPdf}
          onExportInventoryExcel={(itemsArg, txsArg, fieldLabel) =>
            handleExportInventoryExcel(itemsArg, txsArg, fieldLabel)
          }
          onExportInventoryPdf={(itemsArg, txsArg, fieldLabel) =>
            handleExportInventoryPdf(itemsArg, txsArg, fieldLabel)
          }
        />
      )}

      {activeTab === 'TIM' && (
        <TeamPage
          teamMembers={teamMembersForPage}
          onlineUsers={onlineUsers}
          currentUser={{
            uid: user.uid,
            email: user.email,
            displayName,
          }}
          workPlacements={workPlacements}
          regions={regions}
          canAdd={canAddAny}
          canEdit={canEditAny}
          canDelete={canDeleteAny}
          canManagePlacements={canManagePlacements}
          userWorkPlacement={userWorkPlacement}
          hasFullPlacementAccess={hasFullPlacement}
          onAddMember={() => setActiveModal({ type: 'TEAM_MEMBER', member: null })}
          onEditMember={(member) => setActiveModal({ type: 'TEAM_MEMBER', member })}
          onDeleteMember={async (member) => {
            const targetKey = sanitizePersonNameOnly(member.name).toLowerCase();
            const matchingLogIds = workStatusLogs
              .filter((l) => sanitizePersonNameOnly(l.personName).toLowerCase() === targetKey)
              .map((l) => l.id)
              .filter(Boolean);
            setConfirmDialog({
              title: `Hapus Anggota ${member.name}?`,
              message: 'Data anggota tim beserta riwayat posisinya akan dihapus dari Google Sheets.',
              confirmLabel: 'Hapus Anggota',
              tone: 'danger',
              onConfirm: () =>
                runAction(
                  () => deletePersonPositionsAndMember(user.uid, member.id, matchingLogIds),
                  `Anggota ${member.name} dihapus dari Tim & Halaman Posisi.`
                ),
            });
          }}
          onAddWorkPlacement={async (name, description) => {
            const { placement } = await handleAddUnifiedPlacementAndField(name, description);
            showToast(`Penempatan Kerja "${placement.name}" berhasil ditambahkan ke Tim & Inventory.`);
            return placement;
          }}
          onDeleteWorkPlacement={async (placementId, placementName) => {
            setConfirmDialog({
              title: `Hapus Penempatan "${placementName}"?`,
              message: 'Penempatan kerja & field terkait akan dihapus dari Google Sheets.',
              confirmLabel: 'Hapus Penempatan',
              tone: 'danger',
              onConfirm: () =>
                runAction(
                  () =>
                    handleDeleteUnifiedPlacementOrField({
                      placementId,
                      name: placementName,
                    }),
                  `Penempatan Kerja "${placementName}" berhasil dihapus dari Tim & Inventory.`
                ),
            });
          }}
          onAddRegion={async (name, description) => {
            const created = await addRegion(user.uid, { name, description });
            showToast(`Wilayah "${created.name}" berhasil ditambahkan ke Google Sheets.`);
            return created;
          }}
          onDeleteRegion={async (regionId, regionName) => {
            setConfirmDialog({
              title: `Hapus Wilayah "${regionName}"?`,
              message: 'Data wilayah ini akan dihapus dari sheet regions di Google Sheets.',
              confirmLabel: 'Hapus Wilayah',
              tone: 'danger',
              onConfirm: () =>
                runAction(
                  () => deleteRegion(user.uid, regionId),
                  `Wilayah "${regionName}" berhasil dihapus.`
                ),
            });
          }}
          onOpenWorkStatus={() =>
            setActiveModal({ type: 'WORK_STATUS', initialPersonName: displayName })
          }
          onOpenWaReminder={() => setActiveModal({ type: 'WA_REMINDER' })}
          onAddCustomJobTitle={addCustomJobTitle}
          onToast={(msg) => showToast(msg)}
        />
      )}

      {/* MODALS */}
      {activeModal?.type === 'WORK_ORDER' && (
        <WorkOrderModal
          mode={activeModal.mode}
          initialCategory={activeModal.category}
          existingWorkOrder={activeModal.workOrder}
          teamMembers={canChooseAnyPlacementInForms ? teamMembers : scopedTeamMembers}
          defaultTechnicianName={displayName}
          placementOptions={modalPlacementOptions}
          defaultWorkPlacement={
            hasFullPlacement ? '' : userPlacementList.length === 1 ? userPlacementList[0] : ''
          }
          allowSelectPlacement={canChooseAnyPlacementInForms || userPlacementList.length > 1}
          allowAllWorkPlacements={canChooseAnyPlacementInForms}
          canEdit={canEditActivity}
          isSubmitting={isSubmitting}
          onClose={() => setActiveModal(null)}
          onSubmit={async (payload) => {
            const existing = activeModal.workOrder;
            await runAction(async () => {
              if (activeModal.mode === 'edit' && existing) {
                await updateWorkOrder(user.uid, existing, payload);
                showToast(`Work Order ${existing.woCode} berhasil diperbarui di Google Sheets.`);
              } else {
                await addWorkOrder(user.uid, {
                  ...payload,
                  nextCodeNumber: nextWoCodeNumber,
                });
                showToast('Work Order baru berhasil disimpan ke Google Sheets.');
              }
              setActiveModal(null);
            });
          }}
          onUpdatePhotos={
            activeModal.workOrder
              ? async (isBefore, photoUris) => {
                  const wo = activeModal.workOrder!;
                  await runAction(
                    () => updateWorkOrderPhotos(user.uid, wo, isBefore, photoUris),
                    `Foto ${isBefore ? 'Sebelum' : 'Sesudah'} ${wo.woCode} disimpan.`
                  );
                }
              : undefined
          }
          onCycleStatus={
            activeModal.workOrder
              ? async () => {
                  const wo = activeModal.workOrder!;
                  await runAction(async () => {
                    const next = await cycleWorkOrderStatus(user.uid, wo);
                    setActiveModal({
                      ...activeModal,
                      workOrder: { ...wo, status: next },
                    });
                    showToast(`${wo.woCode} diubah ke status ${next}.`);
                  });
                }
              : undefined
          }
          onSwitchToEdit={
            activeModal.workOrder
              ? () =>
                  setActiveModal({
                    type: 'WORK_ORDER',
                    mode: 'edit',
                    category: activeModal.category,
                    workOrder: activeModal.workOrder,
                  })
              : undefined
          }
          onDelete={
            activeModal.workOrder
              ? async () => {
                  const wo = activeModal.workOrder!;
                  await runAction(async () => {
                    await deleteWorkOrder(user.uid, wo.id);
                    setActiveModal(null);
                    showToast(`${wo.woCode} berhasil dihapus.`);
                  });
                }
              : undefined
          }
          onPreviewImage={(url, caption) => setLightbox({ url, caption })}
          onToast={(msg) => showToast(msg)}
        />
      )}

      {activeModal?.type === 'DAILY_REPORT' && (
        <DailyWorkReportModal
          mode={activeModal.mode}
          initialCategory={activeModal.category}
          existingReport={activeModal.report}
          teamMembers={canChooseAnyPlacementInForms ? teamMembers : scopedTeamMembers}
          defaultTechnicianName={displayName}
          placementOptions={modalPlacementOptions}
          defaultWorkPlacement={
            hasFullPlacement ? '' : userPlacementList.length === 1 ? userPlacementList[0] : ''
          }
          allowSelectPlacement={canChooseAnyPlacementInForms || userPlacementList.length > 1}
          allowAllWorkPlacements={canChooseAnyPlacementInForms}
          restrictedPlacement={canChooseAnyPlacementInForms ? null : restrictedPlacement}
          canEdit={canEditActivity}
          isSubmitting={isSubmitting}
          onClose={() => setActiveModal(null)}
          onSubmit={async (payload) => {
            const existing = activeModal.report;
            await runAction(async () => {
              const isEdit = activeModal.mode === 'edit' && Boolean(existing);
              const reportCode =
                isEdit && existing
                  ? (await updateDailyWorkReport(user.uid, existing, payload), existing.reportCode)
                  : await addDailyWorkReport(user.uid, {
                      ...payload,
                      nextCodeNumber: nextDwrCodeNumber,
                    });
              showToast(
                isEdit
                  ? `Daily Report ${reportCode} berhasil diperbarui.`
                  : `Daily Work Report ${reportCode} berhasil disimpan ke Google Sheets.`
              );
              setActiveModal(null);
            });
          }}
          onUpdatePhotos={
            activeModal.report
              ? async (photoUris) => {
                  const rep = activeModal.report!;
                  await runAction(
                    () => updateDailyWorkReportPhotos(user.uid, rep.id, photoUris),
                    `Foto dokumentasi ${rep.reportCode} diperbarui.`
                  );
                }
              : undefined
          }
          onCycleStatus={
            activeModal.report
              ? async () => {
                  const rep = activeModal.report!;
                  await runAction(async () => {
                    const next = await cycleDailyWorkReportStatus(user.uid, rep);
                    setActiveModal({
                      ...activeModal,
                      report: { ...rep, status: next },
                    });
                    showToast(`${rep.reportCode} diubah ke status ${next}.`);
                  });
                }
              : undefined
          }
          onSwitchToEdit={
            activeModal.report
              ? () =>
                  setActiveModal({
                    type: 'DAILY_REPORT',
                    mode: 'edit',
                    category: activeModal.category,
                    report: activeModal.report,
                  })
              : undefined
          }
          onDelete={
            activeModal.report
              ? async () => {
                  const rep = activeModal.report!;
                  await runAction(async () => {
                    await deleteDailyWorkReport(user.uid, rep.id);
                    setActiveModal(null);
                    showToast(`${rep.reportCode} berhasil dihapus.`);
                  });
                }
              : undefined
          }
          onPreviewImage={(url, caption) => setLightbox({ url, caption })}
          onToast={(msg) => showToast(msg)}
        />
      )}

      {activeModal?.type === 'SCM_JOB' && (
        <ScmJobModal
          mode={activeModal.mode}
          initialCategory={activeModal.category}
          existingScmJob={activeModal.scmJob}
          teamMembers={canChooseAnyPlacementInForms ? teamMembers : scopedTeamMembers}
          defaultPicName={displayName}
          placementOptions={modalPlacementOptions}
          defaultWorkPlacement={
            hasFullPlacement ? '' : userPlacementList.length === 1 ? userPlacementList[0] : ''
          }
          allowSelectPlacement={canChooseAnyPlacementInForms || userPlacementList.length > 1}
          allowAllWorkPlacements={canChooseAnyPlacementInForms}
          canEdit={canEditActivity}
          isSubmitting={isSubmitting}
          onClose={() => setActiveModal(null)}
          onSubmit={async (payload) => {
            const existing = activeModal.scmJob;
            await runAction(async () => {
              if (activeModal.mode === 'edit' && existing) {
                await updateScmJob(user.uid, existing, payload);
                showToast(`Job SCM ${existing.jobCode} berhasil diperbarui.`);
              } else {
                await addScmJob(user.uid, {
                  ...payload,
                  nextCodeNumber: nextScmCodeNumber,
                });
                showToast('Job SCM baru berhasil disimpan ke Google Sheets.');
              }
              setActiveModal(null);
            });
          }}
          onUpdatePhotos={
            activeModal.scmJob
              ? async (isBefore, photoUris) => {
                  const scm = activeModal.scmJob!;
                  await runAction(
                    () => updateScmJobPhotos(user.uid, scm, isBefore, photoUris),
                    `Foto ${isBefore ? 'Sebelum' : 'Sesudah'} ${scm.jobCode} disimpan.`
                  );
                }
              : undefined
          }
          onCycleStatus={
            activeModal.scmJob
              ? async () => {
                  const scm = activeModal.scmJob!;
                  await runAction(async () => {
                    const next = await cycleScmJobStatus(user.uid, scm);
                    setActiveModal({
                      ...activeModal,
                      scmJob: { ...scm, status: next },
                    });
                    showToast(`${scm.jobCode} diubah ke status ${next}.`);
                  });
                }
              : undefined
          }
          onSwitchToEdit={
            activeModal.scmJob
              ? () =>
                  setActiveModal({
                    type: 'SCM_JOB',
                    mode: 'edit',
                    category: activeModal.category,
                    scmJob: activeModal.scmJob,
                  })
              : undefined
          }
          onDelete={
            activeModal.scmJob
              ? async () => {
                  const scm = activeModal.scmJob!;
                  await runAction(async () => {
                    await deleteScmJob(user.uid, scm.id);
                    setActiveModal(null);
                    showToast(`${scm.jobCode} berhasil dihapus.`);
                  });
                }
              : undefined
          }
          onPreviewImage={(url, caption) => setLightbox({ url, caption })}
          onToast={(msg) => showToast(msg)}
        />
      )}

      {activeModal?.type === 'WORK_STATUS' && (
        <WorkStatusModal
          teamMembers={scopedTeamMembers}
          workStatusLogs={scopedWorkStatusLogs}
          defaultPersonName={displayName}
          initialPersonName={activeModal.initialPersonName}
          isSubmitting={isSubmitting}
          onClose={() => setActiveModal(null)}
          onSubmit={async ({ personName, workStatus, destinationNote }) => {
            const matchedMember = teamMembers.find(
              (m) =>
                sanitizePersonNameOnly(m.name).toLowerCase() ===
                sanitizePersonNameOnly(personName).toLowerCase()
            );
            await runAction(async () => {
              await submitWorkStatus(
                user.uid,
                personName,
                workStatus,
                destinationNote,
                matchedMember?.id ?? null
              );
              setActiveModal(null);
              showToast(`Posisi kerja ${personName} diperbarui ke ${workStatus} di Google Sheets.`);
            });
          }}
        />
      )}

      {activeModal?.type === 'BRIEFING' && (
        <BriefingModal
          existingBriefing={activeModal.briefing}
          canEdit={canManageAll}
          isSubmitting={isSubmitting}
          onClose={() => setActiveModal(null)}
          onSubmit={async (payload) => {
            const existing = activeModal.briefing;
            const isPersistedEdit = Boolean(
              existing && existing.id && !existing.id.startsWith('seed_')
            );
            await runAction(async () => {
              if (isPersistedEdit && existing) {
                await updateBriefing(user.uid, existing.id, payload);
                showToast('Info briefing berhasil diperbarui.');
              } else {
                await addBriefing(user.uid, {
                  ...payload,
                  nextSortOrder: nextBriefingSortOrder,
                });
                showToast('Info briefing baru berhasil dipublikasikan ke Google Sheets.');
              }
              setActiveModal(null);
            });
          }}
          onDelete={
            activeModal.briefing && !activeModal.briefing.id.startsWith('seed_')
              ? async () => {
                  const br = activeModal.briefing!;
                  await runAction(async () => {
                    await deleteBriefing(user.uid, br.id);
                    setActiveModal(null);
                    showToast('Info briefing berhasil dihapus.');
                  });
                }
              : undefined
          }
        />
      )}

      {activeModal?.type === 'TEAM_MEMBER' && (
        <TeamMemberModal
          existingMember={activeModal.member}
          availableRoles={allJobTitles}
          workPlacements={workPlacements}
          placementNames={placementOptions}
          regionOptions={regionOptions}
          canEdit={activeModal.member ? canEditAny : canAddAny}
          canDelete={canDeleteAny}
          canEditAuthorizations={canEditTeamAuth}
          canManagePlacements={canManagePlacements}
          restrictedPlacement={restrictedPlacement}
          isSubmitting={isSubmitting}
          onClose={() => setActiveModal(null)}
          onAddCustomRole={(roleName) => addCustomJobTitle(roleName)}
          onAddWorkPlacement={async (name, description) => {
            const { placement } = await handleAddUnifiedPlacementAndField(name, description);
            showToast(`Penempatan Kerja "${placement.name}" berhasil ditambahkan ke Tim & Inventory.`);
            return placement;
          }}
          onDeleteWorkPlacement={async (placementId, placementName) => {
            await runAction(
              () =>
                handleDeleteUnifiedPlacementOrField({
                  placementId,
                  name: placementName,
                }),
              `Penempatan Kerja "${placementName}" berhasil dihapus dari Tim & Inventory.`
            );
          }}
          onSubmit={async ({
            name,
            email,
            role,
            region: memberRegion,
            specialty,
            whatsappNumber,
            workPlacement,
            permissions,
          }) => {
            const existing = activeModal.member;
            await runAction(async () => {
              if (existing) {
                await updateTeamMember(
                  user.uid,
                  existing.id,
                  name,
                  role,
                  specialty,
                  whatsappNumber,
                  workPlacement,
                  memberRegion,
                  permissions,
                  email,
                  canEditTeamAuth
                );
                showToast(`Data anggota ${name} berhasil diperbarui.`);
              } else {
                await addTeamMember(
                  user.uid,
                  name,
                  role,
                  specialty,
                  whatsappNumber,
                  nextTeamSortOrder,
                  workPlacement,
                  memberRegion,
                  canEditTeamAuth ? permissions : defaultPermissionsForRole(role),
                  email
                );
                showToast(`Anggota baru ${name} ditambahkan ke tim.`);
              }
              setActiveModal(null);
            });
          }}
          onDelete={
            activeModal.member && canDeleteAny
              ? async () => {
                  const member = activeModal.member!;
                  const targetKey = sanitizePersonNameOnly(member.name).toLowerCase();
                  const matchingLogIds = workStatusLogs
                    .filter((l) => sanitizePersonNameOnly(l.personName).toLowerCase() === targetKey)
                    .map((l) => l.id)
                    .filter(Boolean);
                  await runAction(async () => {
                    await deletePersonPositionsAndMember(user.uid, member.id, matchingLogIds);
                    setActiveModal(null);
                    showToast(`Anggota ${member.name} dihapus dari Tim & Halaman Posisi.`);
                  });
                }
              : undefined
          }
        />
      )}

      {activeModal?.type === 'UNIT_STATUS' && (
        <UnitStatusFormModal
          existingUnit={activeModal.unit}
          nextOrder={nextUnitOrder}
          regionOptions={regionOptions}
          canEdit={activeModal.unit ? canEditAny : canAddAny}
          isSubmitting={isSubmitting}
          onClose={() => setActiveModal(null)}
          onSubmit={async (payload) => {
            const existing = activeModal.unit;
            await runAction(async () => {
              if (existing) {
                await updateUnitStatus(user.uid, existing, payload);
                showToast(`Status Unit ${payload.unitNumber} diperbarui di Google Sheets.`);
              } else {
                await addUnitStatus(user.uid, payload);
                showToast(`Status Unit ${payload.unitNumber} ditambahkan ke Google Sheets.`);
              }
              setActiveModal(null);
            });
          }}
          onDelete={
            activeModal.unit && canDeleteAny
              ? async () => {
                  const target = activeModal.unit!;
                  await runAction(async () => {
                    await deleteUnitStatus(user.uid, target.id);
                    setActiveModal(null);
                    showToast(`Status Unit ${target.unitNumber} berhasil dihapus.`);
                  });
                }
              : undefined
          }
        />
      )}

      {activeModal?.type === 'UNIT_STATUS_IMPORT' && (
        <UnitStatusImportModal
          unitStatuses={unitStatuses}
          onDownloadDatabase={handleDownloadUnitStatusesDatabase}
          onImportRows={async (rows, onProgress) => {
            const res = await importUnitStatusesBatch(user.uid, {
              rows,
              onProgress,
            });
            showToast(
              `Import Status Unit selesai: ${res.createdCount} unit baru, ${res.updatedCount} diperbarui di Google Sheets.`
            );
          }}
          onClose={() => setActiveModal(null)}
        />
      )}

      {activeModal?.type === 'REPORT_EXPORT_FILTER' && (
        <ReportExportFilterModal
          initialFormat={activeModal.format}
          workOrders={scopedWorkOrders}
          dailyWorkReports={scopedDailyReports}
          scmJobs={scopedScmJobs}
          teamMembers={scopedTeamMembers}
          placementOptions={placementOptions}
          allowedPlacements={allowedUserPlacements}
          restrictedPlacement={restrictedPlacement}
          onExportExcel={handleExportExcel}
          onExportPdf={handleExportPdf}
          onClose={() => setActiveModal(null)}
        />
      )}

      {activeModal?.type === 'WA_REMINDER' && (
        <WhatsAppReminderModal
          currentUserName={displayName}
          teamMembers={scopedTeamMembers}
          workOrders={scopedWorkOrders}
          dailyWorkReports={scopedDailyReports}
          scmJobs={scopedScmJobs}
          briefings={effectiveBriefings}
          onClose={() => setActiveModal(null)}
          onEditMember={(member) => setActiveModal({ type: 'TEAM_MEMBER', member })}
          onToast={(msg) => showToast(msg)}
        />
      )}

      {activeModal?.type === 'PERSONNEL_NOTES' && (
        <PersonnelNotesModal
          notes={personnelNotes}
          teamMembers={teamMembers}
          currentUserName={displayName}
          userWorkPlacement={userWorkPlacement}
          placementOptions={placementOptions}
          canAdd={canAddAny}
          canEdit={canEditAny}
          canDelete={canDeleteAny || canManageAll}
          isSubmitting={isSubmitting}
          onClose={() => setActiveModal(null)}
          onAddNote={async (payload) => {
            await runAction(
              async () => {
                await addPersonnelNote(user.uid, payload);
              },
              `Catatan personil untuk "${payload.recipientName}" tersimpan ke Google Sheets.`,
              { rethrow: true }
            );
          }}
          onToggleStatus={async (note) => {
            await runAction(async () => {
              const next = await togglePersonnelNoteStatus(user.uid, note);
              showToast(
                next === 'DONE'
                  ? 'Catatan personil ditandai selesai.'
                  : 'Catatan personil dibuka kembali.'
              );
            });
          }}
          onDeleteNote={async (noteId) => {
            setConfirmDialog({
              title: 'Hapus Catatan Personil?',
              message: 'Catatan antar personil ini akan dihapus dari Google Sheets.',
              confirmLabel: 'Hapus Catatan',
              tone: 'danger',
              onConfirm: () =>
                runAction(
                  () => deletePersonnelNote(user.uid, noteId),
                  'Catatan personil berhasil dihapus.'
                ),
            });
          }}
        />
      )}

      {activeModal?.type === 'SPREADSHEET_SETTINGS' && (
        <SpreadsheetSettingsModal
          syncStatus={syncStatus}
          userEmail={user.email}
          hasSheetsToken={hasSheetsToken}
          onSyncNow={syncFromSpreadsheet}
          onClose={() => setActiveModal(null)}
          onToast={(msg) => showToast(msg)}
        />
      )}

      {activeModal?.type === 'SIGN_OUT_CONFIRM' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#162742]/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-3xl border border-[#D5E2F4] bg-white p-6 shadow-2xl">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FFF1F2] text-[#E11D48]">
                <LogOut className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-[#162742]">Keluar Akun Google?</h3>
                <p className="text-xs text-[#526684]">{displayName} • {userWorkPlacement}</p>
              </div>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-[#526684]">
              Seluruh data di Google Sheets tetap aman. Anda dapat masuk kembali kapan saja dengan akun Google Anda.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="rounded-xl border border-[#D5E2F4] px-4 py-2 text-xs font-bold text-[#526684] hover:bg-[#F1F6FD]"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  setActiveModal(null);
                  await sendPresenceOfflineAsync({
                    userId: user.uid,
                    email: (user.email || '').trim().toLowerCase(),
                    name: displayName,
                  });
                  await signOutAccount();
                }}
                className="rounded-xl bg-[#E11D48] px-4 py-2 text-xs font-bold text-white hover:bg-rose-700"
              >
                Ya, Keluar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Explicit Confirmation Dialog for One-Click Sheets Mutations / Deletions */}
      {confirmDialog && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#162742]/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-3xl border border-[#D5E2F4] bg-white p-6 shadow-2xl">
            <div className="flex items-center gap-3">
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${
                  confirmDialog.tone === 'danger'
                    ? 'bg-[#FFF1F2] text-[#E11D48]'
                    : 'bg-[#EAF2FF] text-[#1554B5]'
                }`}
              >
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-[#162742]">{confirmDialog.title}</h3>
              </div>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-[#526684]">{confirmDialog.message}</p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setConfirmDialog(null)}
                className="rounded-xl border border-[#D5E2F4] px-4 py-2 text-xs font-bold text-[#526684] hover:bg-[#F1F6FD] disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={async () => {
                  const action = confirmDialog.onConfirm;
                  setConfirmDialog(null);
                  await action();
                }}
                className={`rounded-xl px-4 py-2 text-xs font-bold text-white disabled:opacity-50 ${
                  confirmDialog.tone === 'danger'
                    ? 'bg-[#E11D48] hover:bg-rose-700'
                    : 'bg-[#1554B5] hover:bg-[#2573E8]'
                }`}
              >
                {confirmDialog.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen Photo Lightbox */}
      <PhotoLightboxModal
        imageUrl={lightbox?.url ?? null}
        caption={lightbox?.caption}
        onClose={() => setLightbox(null)}
      />

      {/* Toast Notification Banner */}
      {toast && (
        <div className="fixed right-4 bottom-20 z-[70] flex max-w-md items-center gap-2.5 rounded-2xl border border-[#D5E2F4] bg-[#162742] px-4 py-3 text-xs font-semibold text-white shadow-2xl lg:bottom-6">
          {toast.isReminder ? (
            <AlarmClockCheck className="h-4 w-4 shrink-0 text-emerald-400" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-sky-400" />
          )}
          <span className="flex-1">{toast.message}</span>
          {toast.isReminder && (
            <button
              type="button"
              onClick={() => {
                setToast(null);
                setActiveModal({ type: 'WA_REMINDER' });
              }}
              className="shrink-0 rounded-lg bg-[#059669] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-600"
            >
              Kirim WA
            </button>
          )}
          <button
            type="button"
            onClick={() => setToast(null)}
            className="shrink-0 rounded-full p-1 text-slate-300 hover:bg-white/10"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Floating SINERCO AI ASSISTANT on every authenticated page */}
      <SinercoAiAssistant runtimeContext={aiRuntimeContext} />
    </AppLayout>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <PortalContent />
    </ErrorBoundary>
  );
}
