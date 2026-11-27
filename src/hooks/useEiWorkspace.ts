import { useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  buildUnifiedInventoryCatalog,
  canManageWorkPlacements,
  hydrateInventoryItemsWithCatalog,
  type BriefingNotice,
  type DailyWorkReport,
  type InventoryCatalogItem,
  type InventoryDestination,
  type InventoryField,
  type InventoryItem,
  type InventoryTransaction,
  type ScmJob,
  type TeamMember,
  type UnitStatusRecord,
  type WorkOrder,
  type WorkPlacement,
  type WorkspaceProfile,
  type WorkStatusLog,
} from '../models/eiModels';
import { subscribeAccessToken, subscribeToAuthState } from '../services/authService';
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
import { subscribeScmJobs } from '../services/scmJobService';
import {
  ensureSpreadsheetConnected,
  resetInMemorySheetSession,
  startBackgroundSync,
  subscribeSyncStatus,
  type SheetsSyncStatus,
} from '../services/sheetsStore';
import { subscribeTeamMembers } from '../services/teamMemberService';
import { subscribeUnitStatuses } from '../services/unitStatusService';
import { ensureWorkspaceSeeded, subscribeUserProfile } from '../services/userProfileService';
import { subscribeWorkOrders } from '../services/workOrderService';
import { ensureWorkPlacementsSeeded, subscribeWorkPlacements } from '../services/workPlacementService';
import { subscribeWorkStatusLogs } from '../services/workStatusService';

export function useEiWorkspace() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<SheetsSyncStatus>({
    spreadsheetId: null,
    spreadsheetTitle: 'SCM & EII Field Database',
    isSyncing: false,
    lastSyncedAt: null,
    syncError: null,
    isInitialized: false,
  });

  const [profile, setProfile] = useState<WorkspaceProfile | null>(null);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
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
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const seededUidRef = useRef<string | null>(null);
  const seededPlacementsUidRef = useRef<string | null>(null);

  useEffect(() => {
    const unsubToken = subscribeAccessToken((token) => {
      setAccessToken(token);
    });
    const unsubStatus = subscribeSyncStatus((st) => {
      setSyncStatus(st);
    });
    const unsubAuth = subscribeToAuthState((nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        seededUidRef.current = null;
        seededPlacementsUidRef.current = null;
        resetInMemorySheetSession();
        setProfile(null);
        setProfileLoaded(false);
        setTeamMembers([]);
        setWorkPlacements([]);
        setWorkPlacementsLoaded(false);
        setWorkOrders([]);
        setWorkStatusLogs([]);
        setBriefings([]);
        setScmJobs([]);
        setDailyWorkReports([]);
        setInventoryFields([]);
        setRawInventoryCatalog([]);
        setRawInventoryItems([]);
        setInventoryTransactions([]);
        setInventoryDestinations([]);
        setUnitStatuses([]);
        setErrorMessage(null);
      }
    });
    return () => {
      unsubToken();
      unsubStatus();
      unsubAuth();
    };
  }, []);

  useEffect(() => {
    if (!user || !accessToken) return;
    let active = true;
    setIsLoadingData(true);
    setProfileLoaded(false);
    setWorkPlacementsLoaded(false);
    setErrorMessage(null);

    const handleSnapshotError = (err: Error) => {
      if (!active) return;
      setErrorMessage(err.message || 'Gagal menyinkronkan data dari Google Sheets.');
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
        handleSnapshotError
      )
    );
    unsubs.push(
      subscribeTeamMembers((items) => {
        if (!active) return;
        setTeamMembers(items);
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

    const stopPolling = startBackgroundSync(25000);

    ensureSpreadsheetConnected()
      .then(async () => {
        if (!active) return;
        if (seededUidRef.current !== user.uid) {
          seededUidRef.current = user.uid;
          const fallbackName = user.displayName || user.email?.split('@')[0] || 'Supervisor Team';
          await ensureWorkspaceSeeded(user.uid, fallbackName);
          await ensureInventoryDefaultsSeeded(user.uid);
        }
        if (active) setIsLoadingData(false);
      })
      .catch((err) => {
        if (!active) return;
        const msg = err instanceof Error ? err.message : 'Gagal menghubungkan ke Google Sheets.';
        setErrorMessage(msg);
        setIsLoadingData(false);
      });

    return () => {
      active = false;
      stopPolling();
      unsubs.forEach((fn) => fn());
    };
  }, [user, accessToken]);

  useEffect(() => {
    if (!user || !accessToken || !profileLoaded || !workPlacementsLoaded) return;
    if (workPlacements.length > 0) return;
    if (!canManageWorkPlacements(profile?.jobTitle)) return;
    if (seededPlacementsUidRef.current === user.uid) return;
    seededPlacementsUidRef.current = user.uid;
    ensureWorkPlacementsSeeded(user.uid, profile?.jobTitle).catch((err) => {
      console.error('Work placement seed error:', err);
    });
  }, [user, accessToken, profileLoaded, profile?.jobTitle, workPlacementsLoaded, workPlacements.length]);

  const inventoryCatalog = useMemo(
    () => buildUnifiedInventoryCatalog(rawInventoryCatalog, rawInventoryItems),
    [rawInventoryCatalog, rawInventoryItems]
  );

  const inventoryItems = useMemo(
    () => hydrateInventoryItemsWithCatalog(rawInventoryItems, inventoryCatalog),
    [rawInventoryItems, inventoryCatalog]
  );

  const needsAuth = !user || !accessToken;

  return {
    authReady,
    user,
    needsAuth,
    hasToken: Boolean(accessToken),
    syncStatus,
    profile,
    profileLoaded,
    teamMembers,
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
    isLoadingData,
    errorMessage,
  };
}
