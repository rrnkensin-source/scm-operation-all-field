import { useEffect, useMemo, useRef, useState } from 'react';
import {
  buildUnifiedInventoryCatalog,
  canManageWorkPlacements,
  EiSeedDefaults,
  hydrateInventoryItemsWithCatalog,
  REGION_OPTIONS,
  roleForJobTitle,
  type BriefingNotice,
  type DailyWorkReport,
  type InventoryCatalogItem,
  type InventoryDestination,
  type InventoryField,
  type InventoryItem,
  type InventoryTransaction,
  type PersonnelNote,
  type RegionItem,
  type ScmJob,
  type TeamMember,
  type UnitStatusRecord,
  type WorkOrder,
  type WorkPlacement,
  type WorkspaceProfile,
  type WorkStatusLog,
} from '../models/eiModels';
import {
  subscribeAccessTokenState,
  subscribeToAuthState,
  type ActiveSessionUser,
} from '../services/authService';
import { subscribeBriefings } from '../services/briefingService';
import { subscribeDailyWorkReports } from '../services/dailyWorkReportService';
import {
  ensureInventoryDefaultsSeeded,
  subscribeInventoryCatalog,
  subscribeInventoryDestinations,
  subscribeInventoryFields,
  subscribeInventoryItems,
  subscribeInventoryTransactions,
} from '../services/inventoryService';
import { subscribePersonnelNotes } from '../services/personnelNoteService';
import { ensureRegionsSeeded, subscribeRegions } from '../services/regionService';
import { subscribeScmJobs } from '../services/scmJobService';
import { dedupeProfileSheetRows } from '../services/googleSheetsClient';
import {
  ensureSpreadsheetConnected,
  flushPendingWrites,
  resetInMemorySheetSession,
  startBackgroundSync,
  subscribeSyncStatus,
  subscribeTab,
  syncFromSpreadsheet,
  type SheetsSyncStatus,
} from '../services/sheetsStore';
import { subscribeTeamMembers } from '../services/teamMemberService';
import { subscribeUnitStatuses } from '../services/unitStatusService';
import { ensureWorkspaceSeeded, subscribeUserProfile } from '../services/userProfileService';
import { subscribeWorkOrders } from '../services/workOrderService';
import { ensureWorkPlacementsSeeded, subscribeWorkPlacements } from '../services/workPlacementService';
import { subscribeWorkStatusLogs } from '../services/workStatusService';

export interface ProfileRegionPreview {
  displayName: string;
  region: string;
  workPlacement: string;
  jobTitle: string;
}

export function useEiWorkspace() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<ActiveSessionUser | null>(null);
  const [hasSheetsToken, setHasSheetsToken] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SheetsSyncStatus>({
    spreadsheetId: null,
    spreadsheetTitle: 'SCM & EII Field Database',
    isSyncing: false,
    lastSyncedAt: null,
    syncError: null,
    isInitialized: true,
    hasRemoteSynced: false,
    pendingSyncCount: 0,
    isOffline: false,
  });

  const [profile, setProfile] = useState<WorkspaceProfile | null>(null);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [profilesPreview, setProfilesPreview] = useState<ProfileRegionPreview[]>([]);
  const [regions, setRegions] = useState<RegionItem[]>([]);
  const [regionsLoaded, setRegionsLoaded] = useState(false);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [teamMembersLoaded, setTeamMembersLoaded] = useState(false);
  const [workPlacements, setWorkPlacements] = useState<WorkPlacement[]>([]);
  const [workPlacementsLoaded, setWorkPlacementsLoaded] = useState(false);
  const [workOrders, setWorkOrders] = useState<WorkOrder[]>([]);
  const [workStatusLogs, setWorkStatusLogs] = useState<WorkStatusLog[]>([]);
  const [briefings, setBriefings] = useState<BriefingNotice[]>([]);
  const [scmJobs, setScmJobs] = useState<ScmJob[]>([]);
  const [dailyWorkReports, setDailyWorkReports] = useState<DailyWorkReport[]>([]);
  const [inventoryFields, setInventoryFields] = useState<InventoryField[]>([]);
  const [rawInventoryCatalog, setRawInventoryCatalog] = useState<InventoryCatalogItem[]>([]);
  const [rawInventoryItems, setRawInventoryItems] = useState<InventoryItem[]>([]);
  const [inventoryTransactions, setInventoryTransactions] = useState<InventoryTransaction[]>([]);
  const [inventoryDestinations, setInventoryDestinations] = useState<InventoryDestination[]>([]);
  const [unitStatuses, setUnitStatuses] = useState<UnitStatusRecord[]>([]);
  const [personnelNotes, setPersonnelNotes] = useState<PersonnelNote[]>([]);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const seededUidRef = useRef<string | null>(null);
  const seededPlacementsUidRef = useRef<string | null>(null);
  const seededRegionsUidRef = useRef<string | null>(null);

  useEffect(() => {
    const unsubStatus = subscribeSyncStatus((st) => {
      setSyncStatus(st);
    });
    const unsubTeamPreview = subscribeTeamMembers(
      (items) => setTeamMembers(items),
      () => {}
    );
    const unsubRegionsPreview = subscribeRegions(
      (items) => setRegions(items),
      () => {}
    );
    const unsubProfilesPreview = subscribeTab('profiles', (rawRows) => {
      const rows = dedupeProfileSheetRows(rawRows);
      setProfilesPreview(
        rows
          .map((r) => ({
            displayName: (r.displayName || r.activeMemberName || '').trim(),
            region: (r.region || '').trim(),
            workPlacement: (r.workPlacement || '').trim(),
            jobTitle: (r.jobTitle || '').trim(),
          }))
          .filter((p) => Boolean(p.displayName))
      );
    });
    const unsubPlacementsPreview = subscribeWorkPlacements(
      (items) => setWorkPlacements(items),
      () => {}
    );
    const unsubFieldsPreview = subscribeInventoryFields(
      (items) => setInventoryFields(items),
      () => {}
    );
    void ensureSpreadsheetConnected();

    const unsubToken = subscribeAccessTokenState((active) => {
      setHasSheetsToken(active);
      if (active) {
        void flushPendingWrites().then(() => syncFromSpreadsheet());
      }
    });

    const unsubAuth = subscribeToAuthState((nextUser, ready) => {
      setUser(nextUser);
      setAuthReady(ready);
      if (!nextUser) {
        seededUidRef.current = null;
        seededPlacementsUidRef.current = null;
        seededRegionsUidRef.current = null;
        resetInMemorySheetSession();
        setProfile(null);
        setProfileLoaded(false);
        setRegionsLoaded(false);
        setTeamMembersLoaded(false);
        setWorkPlacementsLoaded(false);
        setWorkOrders([]);
        setWorkStatusLogs([]);
        setBriefings([]);
        setScmJobs([]);
        setDailyWorkReports([]);
        setRawInventoryCatalog([]);
        setRawInventoryItems([]);
        setInventoryTransactions([]);
        setInventoryDestinations([]);
        setUnitStatuses([]);
        setPersonnelNotes([]);
        setErrorMessage(null);
      }
    });

    return () => {
      unsubStatus();
      unsubToken();
      unsubTeamPreview();
      unsubRegionsPreview();
      unsubProfilesPreview();
      unsubPlacementsPreview();
      unsubFieldsPreview();
      unsubAuth();
    };
  }, []);

  // Subscribe immediately to cached/local Spreadsheet tabs as soon as user session exists
  useEffect(() => {
    if (!user) return;
    let active = true;
    setProfileLoaded(false);
    setRegionsLoaded(false);
    setTeamMembersLoaded(false);
    setWorkPlacementsLoaded(false);

    const handleSnapshotError = (err: Error) => {
      if (!active) return;
      setErrorMessage(err.message || 'Gagal menyinkronkan data.');
      setIsLoadingData(false);
    };

    const unsubs: Array<() => void> = [];
    unsubs.push(
      subscribeUserProfile(
        user.uid,
        (nextProfile) => {
          if (!active) return;
          setProfile(nextProfile);
          setProfileLoaded(true);
        },
        handleSnapshotError,
        user.email
      )
    );
    unsubs.push(
      subscribeTeamMembers((items) => {
        if (!active) return;
        setTeamMembers(items);
        setTeamMembersLoaded(true);
      }, handleSnapshotError)
    );
    unsubs.push(
      subscribeWorkOrders((items) => {
        if (!active) return;
        setWorkOrders(items);
      }, handleSnapshotError)
    );
    unsubs.push(
      subscribeWorkStatusLogs((items) => {
        if (!active) return;
        setWorkStatusLogs(items);
      }, handleSnapshotError)
    );
    unsubs.push(
      subscribeBriefings((items) => {
        if (!active) return;
        setBriefings(items);
      }, handleSnapshotError)
    );
    unsubs.push(
      subscribeScmJobs((items) => {
        if (!active) return;
        setScmJobs(items);
      }, handleSnapshotError)
    );
    unsubs.push(
      subscribeDailyWorkReports((items) => {
        if (!active) return;
        setDailyWorkReports(items);
      }, handleSnapshotError)
    );
    unsubs.push(
      subscribeInventoryFields((items) => {
        if (!active) return;
        setInventoryFields(items);
      }, handleSnapshotError)
    );
    unsubs.push(
      subscribeInventoryCatalog((items) => {
        if (!active) return;
        setRawInventoryCatalog(items);
      }, handleSnapshotError)
    );
    unsubs.push(
      subscribeInventoryItems((items) => {
        if (!active) return;
        setRawInventoryItems(items);
      }, handleSnapshotError)
    );
    unsubs.push(
      subscribeInventoryTransactions((items) => {
        if (!active) return;
        setInventoryTransactions(items);
      }, handleSnapshotError)
    );
    unsubs.push(
      subscribeInventoryDestinations((items) => {
        if (!active) return;
        setInventoryDestinations(items);
      }, handleSnapshotError)
    );
    unsubs.push(
      subscribeRegions((items) => {
        if (!active) return;
        setRegions(items);
        setRegionsLoaded(true);
      }, handleSnapshotError)
    );
    unsubs.push(
      subscribeWorkPlacements((items) => {
        if (!active) return;
        setWorkPlacements(items);
        setWorkPlacementsLoaded(true);
      }, handleSnapshotError)
    );
    unsubs.push(
      subscribeUnitStatuses((items) => {
        if (!active) return;
        setUnitStatuses(items);
      }, handleSnapshotError)
    );
    unsubs.push(
      subscribePersonnelNotes((items) => {
        if (!active) return;
        setPersonnelNotes(items);
      }, handleSnapshotError)
    );

    return () => {
      active = false;
      unsubs.forEach((fn) => fn());
    };
  }, [user]);

  // Background non-blocking sync & workspace seeding (never hangs loading state)
  useEffect(() => {
    if (!user) return;
    let active = true;
    setIsLoadingData(true);
    setErrorMessage(null);

    const stopPolling = startBackgroundSync(10000);

    (async () => {
      try {
        await ensureSpreadsheetConnected();
        if (!active) return;
        if (seededUidRef.current !== user.uid) {
          seededUidRef.current = user.uid;
          const fallbackName = user.displayName || 'Supervisor Team';
          await ensureWorkspaceSeeded(user.uid, fallbackName);
          await ensureInventoryDefaultsSeeded(user.uid);
        }
      } catch (err) {
        if (active) {
          setErrorMessage(err instanceof Error ? err.message : 'Gagal menyinkronkan data.');
        }
      } finally {
        if (active) setIsLoadingData(false);
      }
    })();

    return () => {
      active = false;
      stopPolling();
    };
  }, [user]);

  const effectiveProfile = useMemo<WorkspaceProfile | null>(() => {
    if (profile && profile.profileCompleted && profile.workPlacement) return profile;
    if (!user) return profile;
    if (user.displayName && user.workPlacement) {
      return {
        userId: user.uid,
        email: (user.email || '').trim().toLowerCase() || undefined,
        displayName: user.displayName,
        jobTitle: user.jobTitle || EiSeedDefaults.DEFAULT_JOB_TITLE,
        region: user.region || EiSeedDefaults.DEFAULT_REGION,
        workPlacement: user.workPlacement,
        activeRole: roleForJobTitle(user.jobTitle || EiSeedDefaults.DEFAULT_JOB_TITLE),
        activeMemberName: user.displayName,
        initialized: true,
        profileCompleted: true,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      };
    }
    return profile;
  }, [profile, user]);

  useEffect(() => {
    if (!user || !profileLoaded || !workPlacementsLoaded) return;
    if (workPlacements.length > 0) return;
    const currentJobTitle = effectiveProfile?.jobTitle || user.jobTitle;
    if (!canManageWorkPlacements(currentJobTitle)) return;
    if (seededPlacementsUidRef.current === user.uid) return;
    seededPlacementsUidRef.current = user.uid;
    ensureWorkPlacementsSeeded(user.uid, currentJobTitle).catch((err) => {
      console.error('Work placement seed error:', err);
    });
  }, [
    user,
    profileLoaded,
    effectiveProfile?.jobTitle,
    workPlacementsLoaded,
    workPlacements.length,
  ]);

  useEffect(() => {
    if (!user || !profileLoaded || !regionsLoaded) return;
    if (regions.length > 0) return;
    const currentJobTitle = effectiveProfile?.jobTitle || user.jobTitle;
    if (!canManageWorkPlacements(currentJobTitle)) return;
    if (seededRegionsUidRef.current === user.uid) return;
    seededRegionsUidRef.current = user.uid;
    ensureRegionsSeeded(user.uid, currentJobTitle).catch((err) => {
      console.error('Regions seed error:', err);
    });
  }, [user, profileLoaded, effectiveProfile?.jobTitle, regionsLoaded, regions.length]);

  const regionOptions = useMemo(() => {
    if (regions.length > 0) {
      return Array.from(new Set(regions.map((r) => r.name.trim()).filter(Boolean)));
    }
    return [...REGION_OPTIONS];
  }, [regions]);

  const inventoryCatalog = useMemo(
    () => buildUnifiedInventoryCatalog(rawInventoryCatalog, rawInventoryItems),
    [rawInventoryCatalog, rawInventoryItems]
  );

  const inventoryItems = useMemo(
    () => hydrateInventoryItemsWithCatalog(rawInventoryItems, inventoryCatalog),
    [rawInventoryItems, inventoryCatalog]
  );

  return {
    authReady,
    user,
    needsAuth: !user,
    hasSheetsToken,
    syncStatus,
    profile: effectiveProfile,
    profileLoaded,
    profilesList: profilesPreview,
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
  };
}
