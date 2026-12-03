import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  BookOpen,
  Calculator,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Edit3,
  FileSpreadsheet,
  FileText,
  Filter,
  Layers,
  Lock,
  MapPin,
  Mic,
  Package,
  Plus,
  QrCode,
  Search,
  Square,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import logoSinerco from '../assets/logo_sinerco.png';
import {
  computeInventoryStockSummaries,
  daysSinceDate,
  formatAtUnitPrice,
  formatDisplayDate,
  formatDotNumber,
  formatRupiah,
  formatTotalCalc,
  sortInventoryCatalog,
  sortInventoryFields,
  sortInventoryItems,
  sortInventoryTransactions,
  type InventoryCatalogItem,
  type InventoryDestination,
  type InventoryField,
  type InventoryItem,
  type InventoryStockSummary,
  type InventoryTransaction,
} from '../models/eiModels';
import {
  InventoryCatalogModal,
  InventoryDestinationModal,
  InventoryFieldModal,
  InventoryImportModal,
  InventoryItemModal,
  InventoryTransactionImportModal,
  InventoryTransactionModal,
  QrScanActionModal,
} from '../components/InventoryModals';
import { VoiceSearchButton } from '../components/VoiceSearchButton';
import { matchesSmartSearch, parseVoiceInventoryInstruction } from '../utils/voiceSearch';
import type {
  BatchTransactionLineInput,
  ExcelImportStockRow,
  ExcelImportTransactionRow,
  ImportBatchProgress,
} from '../services/inventoryService';
import type { InventoryExportScopeTab } from '../utils/reportExporter';
import { QrCodeModal } from '../components/QrCodeModal';
import { QrScannerModal } from '../components/QrScannerModal';

export type InventorySubTab = 'STOCK' | 'IN' | 'OUT' | 'SISA_STOCK' | 'CATALOG';

interface InventoryPageProps {
  fields: InventoryField[];
  catalogItems: InventoryCatalogItem[];
  items: InventoryItem[];
  transactions: InventoryTransaction[];
  destinations: InventoryDestination[];
  defaultPicName: string;
  preferredDefaultField?: string;
  initialOpenAction?: 'IN' | 'OUT' | null;
  onConsumeInitialAction?: () => void;
  canAdd?: boolean;
  canEdit: boolean;
  canDelete?: boolean;
  canManageCatalog?: boolean;
  canImportExport?: boolean;
  canDownloadExport?: boolean;
  canManageDestinations?: boolean;
  canManagePlacements?: boolean;
  restrictedPlacement?: string | null;
  allowedPlacements?: string[] | null;
  onAddField: (params: { name: string; description: string }) => Promise<InventoryField>;
  onUpdateField: (existing: InventoryField, params: { name: string; description: string }) => Promise<void>;
  onDeleteField: (fieldId: string) => Promise<void>;
  onAddCatalogItem: (params: {
    itemNumber: string;
    itemName: string;
    unit: string;
    unitPrice: number;
    qrCode: string;
  }) => Promise<InventoryCatalogItem>;
  onUpdateCatalogItem: (
    existing: InventoryCatalogItem,
    params: {
      itemNumber: string;
      itemName: string;
      unit: string;
      unitPrice: number;
      qrCode: string;
    }
  ) => Promise<void>;
  onDeleteCatalogItem: (catalogId: string) => Promise<void>;
  onAddItem: (params: {
    fieldId: string;
    fieldName: string;
    itemNumber: string;
    itemName: string;
    initialStock: number;
    unitPrice: number;
    qrCode: string;
    unit: string;
  }) => Promise<InventoryItem>;
  onUpdateItem: (
    existing: InventoryItem,
    params: {
      fieldId: string;
      fieldName: string;
      itemNumber: string;
      itemName: string;
      initialStock: number;
      unitPrice: number;
      qrCode: string;
      unit: string;
    }
  ) => Promise<void>;
  onDeleteItem: (itemId: string) => Promise<void>;
  onAddTransaction: (params: {
    txType: 'IN' | 'OUT';
    fieldId: string;
    fieldName: string;
    itemId: string;
    itemNumber: string;
    itemName: string;
    quantity: number;
    unitPrice: number;
    destination: string;
    picName: string;
    txDate: string;
    notes: string;
  }) => Promise<void>;
  onAddTransactionsBatch?: (params: {
    txType: 'IN' | 'OUT';
    fieldId?: string;
    fieldName: string;
    destination: string;
    picName: string;
    txDate: string;
    notes: string;
    lines: BatchTransactionLineInput[];
  }) => Promise<void>;
  onUpdateTransaction: (
    existing: InventoryTransaction,
    params: {
      txType: 'IN' | 'OUT';
      fieldId: string;
      fieldName: string;
      itemId: string;
      itemNumber: string;
      itemName: string;
      quantity: number;
      unitPrice: number;
      destination: string;
      picName: string;
      txDate: string;
      notes: string;
    }
  ) => Promise<void>;
  onDeleteTransaction: (txId: string) => Promise<void>;
  onAddDestination: (params: { name: string; description: string }) => Promise<InventoryDestination>;
  onUpdateDestination: (
    existing: InventoryDestination,
    params: { name: string; description: string }
  ) => Promise<void>;
  onDeleteDestination: (destId: string) => Promise<void>;
  onExportInventoryExcel: (
    filteredItems: InventoryItem[],
    filteredTxs: InventoryTransaction[],
    fieldLabel: string,
    activeTab?: InventoryExportScopeTab,
    catalogItems?: InventoryCatalogItem[]
  ) => void;
  onExportInventoryPdf: (
    filteredItems: InventoryItem[],
    filteredTxs: InventoryTransaction[],
    fieldLabel: string,
    activeTab?: InventoryExportScopeTab,
    catalogItems?: InventoryCatalogItem[]
  ) => void;
  onDownloadDatabase: (fieldFilters?: string[]) => void;
  onImportDatabase: (params: {
    rows: ExcelImportStockRow[];
    syncToAllFields: boolean;
    onProgress?: (progress: ImportBatchProgress) => void;
  }) => Promise<{ createdCount: number; updatedCount: number; createdFieldsCount: number }>;
  onDownloadTransactionDatabase: (
    txType: 'IN' | 'OUT',
    fieldFilter?: string,
    extraFilters?: {
      fieldFilters?: string[];
      destinationFilters?: string[];
      picFilters?: string[];
    }
  ) => void;
  onImportTransactionDatabase: (params: {
    txType: 'IN' | 'OUT';
    rows: ExcelImportTransactionRow[];
    onProgress?: (progress: ImportBatchProgress) => void;
  }) => Promise<{
    createdTxCount: number;
    createdItemsCount: number;
    createdFieldsCount: number;
    skippedCount: number;
  }>;
}

export const InventoryPage: React.FC<InventoryPageProps> = ({
  fields,
  catalogItems,
  items,
  transactions,
  destinations,
  defaultPicName,
  preferredDefaultField,
  initialOpenAction = null,
  onConsumeInitialAction,
  canAdd,
  canEdit,
  canDelete,
  canManageCatalog = false,
  canImportExport = false,
  canDownloadExport = false,
  canManageDestinations = false,
  canManagePlacements = false,
  restrictedPlacement = null,
  allowedPlacements = null,
  onAddField,
  onUpdateField,
  onDeleteField,
  onAddCatalogItem,
  onUpdateCatalogItem,
  onDeleteCatalogItem,
  onAddItem,
  onUpdateItem,
  onDeleteItem,
  onAddTransaction,
  onAddTransactionsBatch,
  onUpdateTransaction,
  onDeleteTransaction,
  onAddDestination,
  onUpdateDestination,
  onDeleteDestination,
  onExportInventoryExcel,
  onExportInventoryPdf,
  onDownloadDatabase,
  onImportDatabase,
  onDownloadTransactionDatabase,
  onImportTransactionDatabase,
}) => {
  const allowAdd = canAdd ?? canEdit;
  const allowDelete = canDelete ?? canEdit;
  const canExportDownload = canDownloadExport || canImportExport;
  const canEditDestinations = canManageDestinations || canManagePlacements;
  const [subTab, setSubTab] = useState<InventorySubTab>('IN');
  const [selectedFieldFilter, setSelectedFieldFilter] = useState<string>('');
  const [selectedMultiFields, setSelectedMultiFields] = useState<string[]>([]);
  const [showMultiFieldSelector, setShowMultiFieldSelector] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  const [showFieldModal, setShowFieldModal] = useState(false);
  const [editingField, setEditingField] = useState<InventoryField | null>(null);
  const [showCatalogModal, setShowCatalogModal] = useState(false);
  const [editingCatalog, setEditingCatalog] = useState<InventoryCatalogItem | null>(null);
  const [showItemModal, setShowItemModal] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [itemPrefill, setItemPrefill] = useState<{ itemNumber: string; qrCode: string } | null>(null);
  const [txModalType, setTxModalType] = useState<'IN' | 'OUT' | null>(null);
  const [txStartScanner, setTxStartScanner] = useState(false);
  const [editingTx, setEditingTx] = useState<InventoryTransaction | null>(null);
  const [txPreselect, setTxPreselect] = useState<{ itemId?: string; itemNumber?: string } | null>(null);
  const [dismissedReminderIds, setDismissedReminderIds] = useState<Record<string, boolean>>({});
  const [showDestinationModal, setShowDestinationModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [txImportModalType, setTxImportModalType] = useState<'IN' | 'OUT' | null>(null);
  const [qrViewItem, setQrViewItem] = useState<InventoryItem | null>(null);
  const [showQuickScanner, setShowQuickScanner] = useState(false);
  const [scannedActionCode, setScannedActionCode] = useState<string | null>(null);
  const [voiceListening, setVoiceListening] = useState(false);
  const [voiceInterim, setVoiceInterim] = useState('');
  const [voiceFeedback, setVoiceFeedback] = useState<{ type: 'info' | 'error'; text: string } | null>(
    null
  );

  useEffect(() => {
    if (!voiceFeedback) return;
    const timer = window.setTimeout(() => setVoiceFeedback(null), 5000);
    return () => window.clearTimeout(timer);
  }, [voiceFeedback]);

  useEffect(() => {
    if (!initialOpenAction) return;
    setSubTab(initialOpenAction);
    if (allowAdd) {
      setEditingTx(null);
      setTxPreselect(null);
      setTxStartScanner(false);
      setTxModalType(initialOpenAction);
    }
    onConsumeInitialAction?.();
  }, [initialOpenAction, allowAdd, onConsumeInitialAction]);

  const sortedFields = useMemo(() => {
    const base = sortInventoryFields(fields);
    if (allowedPlacements && allowedPlacements.length > 0) {
      const allowedSet = new Set(allowedPlacements.map((p) => p.trim().toLowerCase()));
      const matchedList: InventoryField[] = [];
      allowedPlacements.forEach((loc, idx) => {
        const existing = base.find((f) => f.name.trim().toLowerCase() === loc.trim().toLowerCase());
        if (existing) {
          matchedList.push(existing);
        } else {
          matchedList.push({
            id: `placement_${loc.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
            workspaceId: 'scm_eii',
            userId: '',
            name: loc.trim(),
            description: `Field ${loc.trim()}`,
            sortOrder: idx,
          });
        }
      });
      return sortInventoryFields(matchedList.filter((f) => allowedSet.has(f.name.trim().toLowerCase())));
    }
    if (!restrictedPlacement?.trim()) return base;
    const match = base.find(
      (f) => f.name.trim().toLowerCase() === restrictedPlacement.trim().toLowerCase()
    );
    if (match) return [match];
    return [
      {
        id: `placement_${restrictedPlacement.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
        workspaceId: 'scm_eii',
        userId: '',
        name: restrictedPlacement.trim(),
        description: `Field ${restrictedPlacement.trim()}`,
        sortOrder: 0,
      },
    ];
  }, [fields, restrictedPlacement, allowedPlacements]);

  // Default to 1 selected Field (Workshop Gunung Putri / preferred user placement / first Field)
  const defaultSingleField = useMemo(() => {
    if (restrictedPlacement?.trim()) return restrictedPlacement.trim();
    const pref = (preferredDefaultField || '').trim();
    if (pref && pref.toLowerCase() !== 'head office') {
      const matchedPref = sortedFields.find(
        (f) => f.name.trim().toLowerCase() === pref.toLowerCase()
      );
      if (matchedPref) return matchedPref.name;
    }
    const workshop = sortedFields.find(
      (f) => f.name.trim().toLowerCase() === 'workshop gunung putri'
    );
    if (workshop) return workshop.name;
    return sortedFields[0]?.name || 'ALL';
  }, [restrictedPlacement, preferredDefaultField, sortedFields]);

  const effectiveFieldFilter = useMemo(() => {
    if (restrictedPlacement?.trim()) return restrictedPlacement.trim();
    if (!selectedFieldFilter) return defaultSingleField;
    if (selectedFieldFilter === 'ALL') return 'ALL';
    const matched = sortedFields.find(
      (f) => f.name.toLowerCase() === selectedFieldFilter.toLowerCase()
    );
    return matched ? matched.name : defaultSingleField;
  }, [restrictedPlacement, selectedFieldFilter, sortedFields, defaultSingleField]);

  useEffect(() => {
    setCurrentPage(1);
  }, [subTab, effectiveFieldFilter, searchQuery, pageSize]);

  const sortedCatalog = useMemo(() => sortInventoryCatalog(catalogItems), [catalogItems]);
  const sortedItems = useMemo(() => sortInventoryItems(items), [items]);
  const sortedTransactions = useMemo(() => sortInventoryTransactions(transactions), [transactions]);
  const allSummaries = useMemo(
    () => computeInventoryStockSummaries(sortedItems, sortedTransactions),
    [sortedItems, sortedTransactions]
  );

  const summaryByItemId = useMemo(() => {
    const map = new Map<string, InventoryStockSummary>();
    allSummaries.forEach((s) => map.set(s.item.id, s));
    return map;
  }, [allSummaries]);

  const itemUnitById = useMemo(() => {
    const map = new Map<string, string>();
    sortedItems.forEach((it) => map.set(it.id, it.unit || 'ea'));
    return map;
  }, [sortedItems]);

  const activeFieldFiltersList = useMemo(() => {
    if (restrictedPlacement?.trim()) return [restrictedPlacement.trim()];
    if (selectedMultiFields.length > 0) return selectedMultiFields;
    if (effectiveFieldFilter !== 'ALL') return [effectiveFieldFilter];
    return [];
  }, [restrictedPlacement, selectedMultiFields, effectiveFieldFilter]);

  const matchesFieldScope = (fieldName: string): boolean => {
    if (activeFieldFiltersList.length > 0) {
      return activeFieldFiltersList.some(
        (f) => f.trim().toLowerCase() === fieldName.trim().toLowerCase()
      );
    }
    if (allowedPlacements && allowedPlacements.length > 0) {
      return allowedPlacements.some((p) => p.trim().toLowerCase() === fieldName.toLowerCase());
    }
    return true;
  };

  const fieldScopedItems = useMemo(
    () => sortedItems.filter((it) => matchesFieldScope(it.fieldName)),
    [sortedItems, activeFieldFiltersList, allowedPlacements]
  );

  const fieldScopedTransactions = useMemo(
    () => sortedTransactions.filter((tx) => matchesFieldScope(tx.fieldName)),
    [sortedTransactions, activeFieldFiltersList, allowedPlacements]
  );

  const exportFieldLabel =
    activeFieldFiltersList.length > 0 ? activeFieldFiltersList.join(', ') : 'Semua Field';

  const matchesFieldAndSearch = (
    fieldName: string,
    itemNumber: string,
    itemName: string,
    extra = ''
  ): boolean => {
    if (!matchesFieldScope(fieldName)) {
      return false;
    }
    return matchesSmartSearch(searchQuery, fieldName, itemNumber, itemName, extra);
  };

  const filteredCatalog = useMemo(() => {
    if (!searchQuery.trim()) return sortedCatalog;
    return sortedCatalog.filter((c) =>
      matchesSmartSearch(searchQuery, c.itemNumber, c.itemName, c.qrCode || '', c.unit || '')
    );
  }, [sortedCatalog, searchQuery]);

  const filteredItems = useMemo(
    () =>
      sortedItems.filter((it) =>
        matchesFieldAndSearch(it.fieldName, it.itemNumber, it.itemName, it.qrCode || '')
      ),
    [sortedItems, effectiveFieldFilter, searchQuery]
  );

  const filteredInTx = useMemo(
    () =>
      sortedTransactions.filter(
        (tx) =>
          tx.txType === 'IN' &&
          matchesFieldAndSearch(tx.fieldName, tx.itemNumber, tx.itemName, `${tx.destination} ${tx.picName}`)
      ),
    [sortedTransactions, effectiveFieldFilter, searchQuery]
  );

  const filteredOutTx = useMemo(
    () =>
      sortedTransactions.filter(
        (tx) =>
          tx.txType === 'OUT' &&
          matchesFieldAndSearch(tx.fieldName, tx.itemNumber, tx.itemName, `${tx.destination} ${tx.picName}`)
      ),
    [sortedTransactions, effectiveFieldFilter, searchQuery]
  );

  const filteredSummaries = useMemo(
    () =>
      allSummaries.filter((s) =>
        matchesFieldAndSearch(s.fieldName, s.itemNumber, s.itemName, s.item.qrCode || '')
      ),
    [allSummaries, effectiveFieldFilter, searchQuery]
  );

  const activeTotalRows = useMemo(() => {
    if (subTab === 'CATALOG') return filteredCatalog.length;
    if (subTab === 'STOCK') return filteredItems.length;
    if (subTab === 'IN') return filteredInTx.length;
    if (subTab === 'OUT') return filteredOutTx.length;
    return filteredSummaries.length;
  }, [
    subTab,
    filteredCatalog.length,
    filteredItems.length,
    filteredInTx.length,
    filteredOutTx.length,
    filteredSummaries.length,
  ]);

  const totalPages = Math.max(1, Math.ceil(activeTotalRows / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const pageStartIdx = (safePage - 1) * pageSize;
  const pageEndIdx = Math.min(pageStartIdx + pageSize, activeTotalRows);

  const paginatedCatalog = useMemo(
    () => filteredCatalog.slice(pageStartIdx, pageStartIdx + pageSize),
    [filteredCatalog, pageStartIdx, pageSize]
  );
  const paginatedItems = useMemo(
    () => filteredItems.slice(pageStartIdx, pageStartIdx + pageSize),
    [filteredItems, pageStartIdx, pageSize]
  );
  const paginatedInTx = useMemo(
    () => filteredInTx.slice(pageStartIdx, pageStartIdx + pageSize),
    [filteredInTx, pageStartIdx, pageSize]
  );
  const paginatedOutTx = useMemo(
    () => filteredOutTx.slice(pageStartIdx, pageStartIdx + pageSize),
    [filteredOutTx, pageStartIdx, pageSize]
  );
  const paginatedSummaries = useMemo(
    () => filteredSummaries.slice(pageStartIdx, pageStartIdx + pageSize),
    [filteredSummaries, pageStartIdx, pageSize]
  );

  const totals = useMemo(() => {
    return filteredSummaries.reduce(
      (acc, s) => {
        acc.stockAwal += s.stockAwal;
        acc.stockValue += s.stockAwalTotalValue;
        acc.totalIn += s.totalIn;
        acc.inValue += s.totalInValue;
        acc.totalOut += s.totalOut;
        acc.outValue += s.totalOutValue;
        acc.sisaStock += s.sisaStock;
        acc.sisaValue += s.sisaTotalValue;
        return acc;
      },
      {
        stockAwal: 0,
        stockValue: 0,
        totalIn: 0,
        inValue: 0,
        totalOut: 0,
        outValue: 0,
        sisaStock: 0,
        sisaValue: 0,
      }
    );
  }, [filteredSummaries]);

  // Tab-specific grand total + per-Field breakdown for footer banner
  const activeTabFinancialSummary = useMemo(() => {
    const byField = new Map<string, number>();
    let grandTotal = 0;
    let totalQty = 0;

    if (subTab === 'STOCK') {
      for (const item of filteredItems) {
        const val = item.totalPrice || item.initialStock * item.unitPrice;
        grandTotal += val;
        totalQty += item.initialStock;
        byField.set(item.fieldName, (byField.get(item.fieldName) ?? 0) + val);
      }
    } else if (subTab === 'IN') {
      for (const tx of filteredInTx) {
        const val = tx.totalPrice || tx.quantity * tx.unitPrice;
        grandTotal += val;
        totalQty += tx.quantity;
        byField.set(tx.fieldName, (byField.get(tx.fieldName) ?? 0) + val);
      }
    } else if (subTab === 'OUT') {
      for (const tx of filteredOutTx) {
        const val = tx.totalPrice || tx.quantity * tx.unitPrice;
        grandTotal += val;
        totalQty += tx.quantity;
        byField.set(tx.fieldName, (byField.get(tx.fieldName) ?? 0) + val);
      }
    } else {
      for (const row of filteredSummaries) {
        grandTotal += row.sisaTotalValue;
        totalQty += row.sisaStock;
        byField.set(row.fieldName, (byField.get(row.fieldName) ?? 0) + row.sisaTotalValue);
      }
    }

    const fieldTotals = Array.from(byField.entries()).sort((a, b) =>
      a[0].localeCompare(b[0], 'id', { numeric: true, sensitivity: 'base' })
    );

    return { grandTotal, totalQty, fieldTotals };
  }, [subTab, filteredItems, filteredInTx, filteredOutTx, filteredSummaries]);

  const handleQuickScanResult = (decoded: string) => {
    setShowQuickScanner(false);
    setScannedActionCode(decoded.trim());
  };

  // Reminder barang masuk > 7 hari namun Sisa Stock > 0
  const staleInReminders = useMemo(() => {
    const seenItems = new Set<string>();
    const list: Array<{ tx: InventoryTransaction; ageDays: number; sisaStock: number; unit: string }> = [];
    for (const tx of filteredInTx) {
      if (dismissedReminderIds[tx.id]) continue;
      const age = daysSinceDate(tx.txDate);
      if (age === null || age <= 7) continue;
      const sum = summaryByItemId.get(tx.itemId);
      if (!sum || sum.sisaStock <= 0) continue;
      if (seenItems.has(tx.itemId)) continue;
      seenItems.add(tx.itemId);
      list.push({
        tx,
        ageDays: age,
        sisaStock: sum.sisaStock,
        unit: itemUnitById.get(tx.itemId) || 'ea',
      });
    }
    return list.sort((a, b) => b.ageDays - a.ageDays);
  }, [filteredInTx, dismissedReminderIds, summaryByItemId, itemUnitById]);

  const activeFieldObj = useMemo(() => {
    if (effectiveFieldFilter === 'ALL') return null;
    return (
      sortedFields.find((f) => f.name.toLowerCase() === effectiveFieldFilter.toLowerCase()) ?? null
    );
  }, [sortedFields, effectiveFieldFilter]);

  const subTabLabel = useMemo(() => {
    switch (subTab) {
      case 'IN':
        return 'In (Masuk)';
      case 'OUT':
        return 'Out (Keluar)';
      case 'STOCK':
        return 'Stock';
      case 'SISA_STOCK':
        return 'Sisa Stock';
      case 'CATALOG':
        return 'Katalog Master';
    }
  }, [subTab]);

  const activeTotalLabel =
    effectiveFieldFilter === 'ALL'
      ? `Total Harga Semua Field (${subTabLabel})`
      : `Total Harga Keseluruhan Field ${effectiveFieldFilter} (${subTabLabel})`;

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <div className="rounded-3xl bg-gradient-to-br from-[#1554B5] via-[#2573E8] to-[#0E9F8B] p-4 text-white shadow-lg sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white p-1.5 shadow-sm">
              <img
                src={logoSinerco}
                alt="Logo Sinerco"
                className="h-full w-full object-contain"
              />
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-blue-100">
                SCM Operation &amp; EII Team • Warehouse Control
              </div>
              <h2 className="text-lg font-extrabold sm:text-xl">Inventory Barang Masuk (In) &amp; Keluar (Out)</h2>
              <p className="mt-0.5 text-[11px] text-blue-100/90">
                Rumus Real-time: <strong className="text-white">Stock + In - Out = Sisa Stock</strong>
              </p>
            </div>
          </div>

          {canExportDownload && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  onExportInventoryExcel(
                    fieldScopedItems,
                    fieldScopedTransactions,
                    exportFieldLabel,
                    subTab,
                    sortedCatalog
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-emerald-600"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                  <span>
                    Export Excel ({subTabLabel} • {activeFieldFiltersList.length > 0 ? activeFieldFiltersList.join(', ') : 'Semua'})
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onExportInventoryPdf(
                      fieldScopedItems,
                      fieldScopedTransactions,
                      exportFieldLabel,
                      subTab,
                      sortedCatalog
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-1.5 text-xs font-bold text-white backdrop-blur-xs hover:bg-white/25"
                >
                  <FileText className="h-3.5 w-3.5" />
                  <span>
                    Export PDF ({subTabLabel} • {activeFieldFiltersList.length > 0 ? activeFieldFiltersList.join(', ') : 'Semua'})
                  </span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* TOP Primary Navigation: In (Masuk) & Out (Keluar) */}
      <div className="grid grid-cols-2 gap-2.5 rounded-2xl border border-slate-200 bg-white p-2 shadow-xs">
        <button
          type="button"
          onClick={() => setSubTab('IN')}
          className={`flex min-h-[48px] items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-extrabold transition ${
            subTab === 'IN'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'border border-emerald-200 bg-emerald-50/70 text-emerald-800 hover:bg-emerald-100'
          }`}
        >
          <ArrowDownLeft className="h-4 w-4 shrink-0" />
          <span>In (Masuk)</span>
          <span
            className={`rounded-md px-2 py-0.5 text-[11px] ${
              subTab === 'IN' ? 'bg-white/20 text-white' : 'bg-emerald-100 text-emerald-800'
            }`}
          >
            {filteredInTx.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setSubTab('OUT')}
          className={`flex min-h-[48px] items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-extrabold transition ${
            subTab === 'OUT'
              ? 'bg-[#1554B5] text-white shadow-sm'
              : 'border border-[#BFD5F8] bg-[#EEF5FF] text-[#1554B5] hover:bg-[#DDEAFF]'
          }`}
        >
          <ArrowUpRight className="h-4 w-4 shrink-0" />
          <span>Out (Keluar)</span>
          <span
            className={`rounded-md px-2 py-0.5 text-[11px] ${
              subTab === 'OUT' ? 'bg-white/20 text-white' : 'bg-[#DCEAFF] text-[#1554B5]'
            }`}
          >
            {filteredOutTx.length}
          </span>
        </button>
      </div>

      {/* Active bottom-section indicator banner if viewing STOCK / SISA_STOCK / CATALOG */}
      {(subTab === 'STOCK' || subTab === 'SISA_STOCK' || subTab === 'CATALOG') && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#BFD5F8] bg-[#EEF5FF] px-4 py-2.5 text-xs">
          <span className="font-extrabold text-[#1554B5]">
            Sedang menampilkan tab bawah: {subTabLabel}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSubTab('IN')}
              className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700"
            >
              Ke In (Masuk)
            </button>
            <button
              type="button"
              onClick={() => setSubTab('OUT')}
              className="rounded-lg bg-[#1554B5] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#124596]"
            >
              Ke Out (Keluar)
            </button>
          </div>
        </div>
      )}

      {/* Field Dropdown Selector + Search + Action Bar */}
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex min-w-[240px] flex-1 flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-600">
              <Layers className="h-4 w-4 text-[#1554B5]" />
              <span>Penempatan Kerja / Field:</span>
            </span>

            {restrictedPlacement ? (
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#1554B5] px-3 py-2 text-xs font-bold text-white">
                <Lock className="h-3.5 w-3.5" />
                {restrictedPlacement}
              </span>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={selectedMultiFields.length > 0 ? 'MULTI' : effectiveFieldFilter}
                  onChange={(e) => {
                    setSelectedMultiFields([]);
                    setSelectedFieldFilter(e.target.value);
                  }}
                  className="min-w-[200px] rounded-xl border border-[#BFD5F8] bg-[#EEF5FF]/60 px-3 py-2 text-xs font-extrabold text-[#162742] outline-none focus:border-[#1554B5] focus:bg-white"
                >
                  {selectedMultiFields.length > 0 && (
                    <option value="MULTI">
                      {selectedMultiFields.length} Field dipilih ({selectedMultiFields.join(', ')})
                    </option>
                  )}
                  <option value="ALL">Semua Field</option>
                  {sortedFields.map((field) => (
                    <option key={field.id} value={field.name}>
                      {field.name}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => setShowMultiFieldSelector((prev) => !prev)}
                  className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-2 text-xs font-bold transition ${
                    showMultiFieldSelector || selectedMultiFields.length > 0
                      ? 'border-[#1554B5] bg-[#1554B5] text-white'
                      : 'border-[#BFD5F8] bg-[#EEF5FF] text-[#1554B5] hover:bg-[#DDEAFF]'
                  }`}
                >
                  <Filter className="h-3.5 w-3.5" />
                  <span>Multi-Field{selectedMultiFields.length > 0 ? ` (${selectedMultiFields.length})` : ''}</span>
                </button>

                {canManagePlacements && activeFieldObj && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingField(activeFieldObj);
                      setShowFieldModal(true);
                    }}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 hover:text-[#1554B5]"
                    title={`Edit Field ${activeFieldObj.name}`}
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Edit Field</span>
                  </button>
                )}

                {canManagePlacements && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingField(null);
                      setShowFieldModal(true);
                    }}
                    className="inline-flex items-center gap-1 rounded-xl border border-dashed border-[#1554B5] bg-[#EEF5FF] px-3 py-2 text-xs font-bold text-[#1554B5] hover:bg-[#DDEAFF]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Tambah Field</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {canEditDestinations && (
            <button
              type="button"
              onClick={() => setShowDestinationModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
            >
              <MapPin className="h-3.5 w-3.5 text-[#1554B5]" />
              <span>Tujuan Unit (MP)</span>
            </button>
          )}
        </div>

        {!restrictedPlacement && showMultiFieldSelector && (
          <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[#BFD5F8] bg-[#EEF5FF]/70 p-2.5">
            <span className="mr-1 text-[11px] font-extrabold text-[#1554B5]">Pilih beberapa Field:</span>
            {sortedFields.map((f) => {
              const active = selectedMultiFields.some(
                (s) => s.trim().toLowerCase() === f.name.trim().toLowerCase()
              );
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    setSelectedMultiFields((prev) => {
                      const exists = prev.some(
                        (s) => s.trim().toLowerCase() === f.name.trim().toLowerCase()
                      );
                      return exists
                        ? prev.filter((s) => s.trim().toLowerCase() !== f.name.trim().toLowerCase())
                        : [...prev, f.name];
                    });
                    setCurrentPage(1);
                  }}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold ${
                    active
                      ? 'border-[#1554B5] bg-[#1554B5] text-white'
                      : 'border-[#D5E2F4] bg-white text-[#162742] hover:bg-[#EAF2FF]'
                  }`}
                >
                  {active ? <CheckSquare className="h-3 w-3" /> : <Square className="h-3 w-3 text-slate-400" />}
                  <span>{f.name}</span>
                </button>
              );
            })}
            {selectedMultiFields.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSelectedMultiFields([]);
                  setCurrentPage(1);
                }}
                className="ml-auto text-[11px] font-bold text-[#1554B5] hover:underline"
              >
                Reset Multi-Field
              </button>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={voiceListening && voiceInterim ? voiceInterim : searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari Nomor Barang, Nama Barang, Field, atau pakai Suara..."
                className={`min-h-[38px] w-full rounded-xl border py-2 pl-9 text-xs font-semibold text-[#162742] outline-none ${
                  searchQuery && !voiceListening ? 'pr-24 sm:pr-28' : 'pr-16 sm:pr-20'
                } ${
                  voiceListening
                    ? 'border-red-300 bg-red-50/40 focus:border-red-400'
                    : 'border-slate-200 bg-slate-50 focus:border-[#1554B5] focus:bg-white'
                }`}
              />
              <div className="absolute right-1.5 top-1/2 flex -translate-y-1/2 items-center gap-1">
                {searchQuery && !voiceListening && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    title="Bersihkan pencarian"
                    className="rounded-md p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
                <VoiceSearchButton
                  variant="inline"
                  prompt="Ucapkan nama barang, nomor barang, atau instruksi (misal: sisa stok valve)..."
                  onListeningChange={(active, interim) => {
                    setVoiceListening(active);
                    setVoiceInterim(interim);
                    if (active) setVoiceFeedback(null);
                  }}
                  onError={(msg) => setVoiceFeedback({ type: 'error', text: msg })}
                  onTranscript={(transcript) => {
                    const parsed = parseVoiceInventoryInstruction(transcript, {
                      availableFields: sortedFields.map((f) => f.name),
                      allowTabAndFieldRouting: true,
                    });
                    if (parsed.action === 'CLEAR') {
                      setSearchQuery('');
                    } else {
                      if (parsed.targetTab) {
                        setSubTab(parsed.targetTab);
                      }
                      if (parsed.targetField && !restrictedPlacement) {
                        setSelectedFieldFilter(parsed.targetField);
                      }
                      if (parsed.searchQuery) {
                        setSearchQuery(parsed.searchQuery);
                      } else if (!parsed.targetTab && !parsed.targetField) {
                        setSearchQuery(transcript.trim());
                      }
                    }
                    setVoiceFeedback({ type: 'info', text: parsed.feedbackText });
                  }}
                />
              </div>
            </div>
            {allowAdd && (
              <button
                type="button"
                onClick={() => setShowQuickScanner(true)}
                className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl border border-[#BFD5F8] bg-[#EEF5FF] px-3 py-2 text-xs font-bold text-[#1554B5] hover:bg-[#DDEAFF]"
                title="Scan QR / Barcode barang"
              >
                <QrCode className="h-4 w-4" />
                <span>Scan Barcode</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {subTab === 'STOCK' && (
              <>
                {canExportDownload && (
                  <button
                    type="button"
                    onClick={() =>
                      onDownloadDatabase(
                        activeFieldFiltersList.length > 0 ? activeFieldFiltersList : undefined
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-100"
                    title="Download template/database Stock Excel sesuai filter Field aktif"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Download Database</span>
                  </button>
                )}
                {canImportExport && (
                  <button
                    type="button"
                    onClick={() => setShowImportModal(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#BFD5F8] bg-[#EEF5FF] px-3 py-2 text-xs font-bold text-[#1554B5] hover:bg-[#DDEAFF]"
                    title="Import daftar barang dari Excel ke Stock"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>Import Excel</span>
                  </button>
                )}
                {allowAdd && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingItem(null);
                      setItemPrefill(null);
                      setShowItemModal(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#1554B5] px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#124596]"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Tambah Stock</span>
                  </button>
                )}
              </>
            )}
            {subTab === 'IN' && (
              <>
                {canExportDownload && (
                  <button
                    type="button"
                    onClick={() =>
                      onDownloadTransactionDatabase(
                        'IN',
                        effectiveFieldFilter !== 'ALL' ? effectiveFieldFilter : undefined,
                        activeFieldFiltersList.length > 0
                          ? { fieldFilters: activeFieldFiltersList }
                          : undefined
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-100"
                    title="Download database Barang Masuk (In) Excel"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Download Database</span>
                  </button>
                )}
                {canImportExport && (
                  <button
                    type="button"
                    onClick={() => setTxImportModalType('IN')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#BFD5F8] bg-[#EEF5FF] px-3 py-2 text-xs font-bold text-[#1554B5] hover:bg-[#DDEAFF]"
                    title="Import data Barang Masuk (In) dari file Excel"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>Import Excel</span>
                  </button>
                )}
                {allowAdd && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingTx(null);
                      setTxPreselect(null);
                      setTxStartScanner(false);
                      setTxModalType('IN');
                    }}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-extrabold text-white shadow-xs hover:bg-emerald-700"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Barang Masuk (In)</span>
                  </button>
                )}
              </>
            )}
            {subTab === 'OUT' && (
              <>
                {canExportDownload && (
                  <button
                    type="button"
                    onClick={() =>
                      onDownloadTransactionDatabase(
                        'OUT',
                        effectiveFieldFilter !== 'ALL' ? effectiveFieldFilter : undefined,
                        activeFieldFiltersList.length > 0
                          ? { fieldFilters: activeFieldFiltersList }
                          : undefined
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#BFD5F8] bg-[#EEF5FF] px-3 py-2 text-xs font-bold text-[#1554B5] hover:bg-[#DDEAFF]"
                    title="Download database Barang Keluar (Out) Excel"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Download Database</span>
                  </button>
                )}
                {canImportExport && (
                  <button
                    type="button"
                    onClick={() => setTxImportModalType('OUT')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#BFD5F8] bg-[#EEF5FF] px-3 py-2 text-xs font-bold text-[#1554B5] hover:bg-[#DDEAFF]"
                    title="Import data Barang Keluar (Out) dari file Excel"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>Import Excel</span>
                  </button>
                )}
                {allowAdd && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingTx(null);
                      setTxPreselect(null);
                      setTxStartScanner(false);
                      setTxModalType('OUT');
                    }}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#1554B5] px-4 py-2 text-xs font-extrabold text-white shadow-xs hover:bg-[#124596]"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Barang Keluar (Out)</span>
                  </button>
                )}
              </>
            )}
            {subTab === 'SISA_STOCK' && allowAdd && (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditingTx(null);
                    setTxPreselect(null);
                    setTxStartScanner(false);
                    setTxModalType('IN');
                  }}
                  className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>In</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingTx(null);
                    setTxPreselect(null);
                    setTxStartScanner(false);
                    setTxModalType('OUT');
                  }}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#1554B5] px-3 py-2 text-xs font-bold text-white hover:bg-[#124596]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Out</span>
                </button>
              </div>
            )}
            {subTab === 'CATALOG' && (
              <>
                {canExportDownload && (
                  <button
                    type="button"
                    onClick={() =>
                      onDownloadDatabase(
                        activeFieldFiltersList.length > 0 ? activeFieldFiltersList : undefined
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-100"
                    title="Download template/database Excel"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Download Database</span>
                  </button>
                )}
                {canImportExport && (
                  <button
                    type="button"
                    onClick={() => setShowImportModal(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#BFD5F8] bg-[#EEF5FF] px-3 py-2 text-xs font-bold text-[#1554B5] hover:bg-[#DDEAFF]"
                    title="Import massal Katalog Master & Stok Per Field dari Excel"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>Import Excel</span>
                  </button>
                )}
                {canManageCatalog && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCatalog(null);
                      setShowCatalogModal(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#1554B5] px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#124596]"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Tambah Katalog</span>
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {(voiceListening || voiceFeedback) && (
          <div
            className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-semibold ${
              voiceListening
                ? 'border-red-200 bg-red-50/80 text-red-800'
                : voiceFeedback?.type === 'error'
                  ? 'border-amber-200 bg-amber-50 text-amber-800'
                  : 'border-[#BFD5F8] bg-[#EEF5FF] text-[#1554B5]'
            }`}
          >
            <div className="flex items-center gap-2">
              <Mic className={`h-3.5 w-3.5 shrink-0 ${voiceListening ? 'animate-pulse text-red-600' : ''}`} />
              <span>
                {voiceListening
                  ? voiceInterim
                    ? `Mendengarkan: "${voiceInterim}"`
                    : 'Mendengarkan... Ucapkan nama/nomor barang atau instruksi (cth: "sisa stok valve", "barang keluar E-001", "field limau")'
                  : voiceFeedback?.text}
              </span>
            </div>
            {voiceFeedback && !voiceListening && (
              <button
                type="button"
                onClick={() => setVoiceFeedback(null)}
                className="rounded p-0.5 hover:bg-black/5"
                title="Tutup info suara"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Export Warning Notice & >7 Days Stale Stock Reminder on IN/OUT */}
      {(subTab === 'IN' || subTab === 'OUT') && (
        <div className="space-y-2.5">
          <div className="flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50/70 px-4 py-2.5 text-[11px] font-semibold text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <span>
              Info Export &amp; Database {subTab === 'IN' ? 'In' : 'Out'}: Kolom{' '}
              <strong>Satuan, Harga Satuan, dan Total Harga</strong> otomatis tidak disertakan saat
              export Excel/PDF agar file spreadsheet tidak blank atau rusak.
            </span>
          </div>

          {subTab === 'IN' && staleInReminders.length > 0 && (
            <div className="rounded-2xl border border-[#FCD34D] bg-gradient-to-r from-[#FFFBEB] to-[#FEF3C7]/60 p-3.5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-extrabold text-amber-900">
                  <Clock className="h-4 w-4 text-amber-700" />
                  <span>
                    Reminder Barang Masuk &gt; 7 Hari ({staleInReminders.length} item masih tersisa)
                  </span>
                </div>
                <span className="text-[11px] font-semibold text-amber-800">
                  Cek apakah barang masih ada di stok atau sudah dipakai
                </span>
              </div>
              <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                {staleInReminders.slice(0, 6).map(({ tx, ageDays, sisaStock, unit }) => (
                  <div
                    key={tx.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-white px-3 py-2 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="whitespace-normal break-words font-extrabold leading-snug text-[#162742]">
                        <span className="font-mono text-[#1554B5]">{tx.itemNumber}</span> —{' '}
                        {tx.itemName}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-600">
                        Masuk: <strong>{formatDisplayDate(tx.txDate)}</strong> ({ageDays} hari lalu) • Sisa:{' '}
                        <strong className="text-emerald-700">
                          {sisaStock} {unit}
                        </strong>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      {allowAdd && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingTx(null);
                            setTxPreselect({ itemId: tx.itemId });
                            setTxStartScanner(false);
                            setSubTab('OUT');
                            setTxModalType('OUT');
                          }}
                          className="rounded-lg bg-[#1554B5] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#124596]"
                        >
                          Sudah Dipakai → Out
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setDismissedReminderIds((prev) => ({ ...prev, [tx.id]: true }))
                        }
                        className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-[11px] font-bold text-slate-600 hover:bg-slate-100"
                      >
                        Masih Ada
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab Content — Consistent Column Order: Field | Nomor Barang | Nama Barang | Jumlah | Harga Satuan | Total Harga */}
      {subTab === 'STOCK' && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          {filteredItems.length === 0 ? (
            <div className="p-8 text-center">
              <Package className="mx-auto h-10 w-10 text-slate-300" />
              <p className="mt-2 text-sm font-bold text-slate-600">Belum ada data Stock Barang</p>
              <p className="mt-1 text-xs text-slate-400">
                Klik tombol <strong>+ Tambah Stock</strong> untuk menambahkan Nomor Barang, Nama Barang, Jumlah, Harga Satuan, Total Harga, dan QR Code.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-extrabold uppercase text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Field</th>
                    <th className="px-4 py-3">Nomor Barang</th>
                    <th className="px-4 py-3">Nama Barang</th>
                    <th className="px-4 py-3 text-right">Jumlah</th>
                    <th className="px-4 py-3 text-right">Harga Satuan</th>
                    <th className="px-4 py-3 text-right">Total Harga</th>
                    <th className="px-4 py-3 text-center">QR Code</th>
                    {(canEdit || allowDelete) && <th className="px-4 py-3 text-right">Aksi</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paginatedItems.map((item) => {
                    const unitLabel = item.unit || 'ea';
                    const rowTotal = item.totalPrice || item.initialStock * item.unitPrice;
                    return (
                      <tr key={item.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-bold text-[#1554B5]">{item.fieldName}</td>
                        <td className="px-4 py-3 font-mono font-bold text-[#162742]">{item.itemNumber}</td>
                        <td className="px-4 py-3 font-semibold text-[#162742]">{item.itemName}</td>
                        <td className="px-4 py-3 text-right font-extrabold text-[#162742]">
                          {item.initialStock} {unitLabel}
                        </td>
                        <td className="px-4 py-3 text-right font-semibold text-slate-700">
                          {formatAtUnitPrice(item.unitPrice)}
                        </td>
                        <td className="px-4 py-3 text-right font-extrabold text-emerald-700">
                          Total: {formatTotalCalc(item.initialStock, item.unitPrice, rowTotal)}
                        </td>
                        <td className="px-4 py-3 text-center">
                          <button
                            type="button"
                            onClick={() => setQrViewItem(item)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#BFD5F8] bg-[#EEF5FF] px-2.5 py-1 text-[11px] font-bold text-[#1554B5] hover:bg-[#DDEAFF]"
                          >
                            <QrCode className="h-3.5 w-3.5" />
                            <span>+ QR</span>
                          </button>
                        </td>
                        {(canEdit || allowDelete) && (
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1">
                              {canEdit && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingItem(item);
                                    setShowItemModal(true);
                                  }}
                                  className="rounded-lg p-1.5 text-slate-500 hover:bg-blue-50 hover:text-[#1554B5]"
                                  title="Edit Barang"
                                >
                                  <Edit3 className="h-4 w-4" />
                                </button>
                              )}
                              {allowDelete && (
                                <button
                                  type="button"
                                  onClick={() => void onDeleteItem(item.id)}
                                  className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600"
                                  title="Hapus Barang"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              )}
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {(subTab === 'IN' || subTab === 'OUT') && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          {(subTab === 'IN' ? filteredInTx : filteredOutTx).length === 0 ? (
            <div className="p-8 text-center">
              {subTab === 'IN' ? (
                <ArrowDownLeft className="mx-auto h-10 w-10 text-emerald-300" />
              ) : (
                <ArrowUpRight className="mx-auto h-10 w-10 text-[#93C5FD]" />
              )}
              <p className="mt-2 text-sm font-bold text-slate-600">
                Belum ada catatan Barang {subTab === 'IN' ? 'Masuk (In)' : 'Keluar (Out)'}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Data bisa diinput langsung di sini atau otomatis dari halaman Aktivitas Harian.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-extrabold uppercase text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Field</th>
                    <th className="px-4 py-3">Nomor Barang</th>
                    <th className="px-4 py-3">Nama Barang</th>
                    <th className="px-4 py-3 text-right">Jumlah</th>
                    <th className="px-4 py-3 text-right">Harga Satuan</th>
                    <th className="px-4 py-3 text-right">Total Harga</th>
                    <th className="px-4 py-3">{subTab === 'OUT' ? 'Tujuan (MP)' : 'Sumber Barang Masuk'}</th>
                    <th className="px-4 py-3 text-right">Sisa Stock</th>
                    <th className="px-4 py-3">Tanggal &amp; PIC</th>
                    {(canEdit || allowDelete) && <th className="px-4 py-3 text-right">Aksi</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(subTab === 'IN' ? paginatedInTx : paginatedOutTx).map((tx) => {
                    const sum = summaryByItemId.get(tx.itemId);
                    const unitLabel = itemUnitById.get(tx.itemId) || 'ea';
                    const rowTotal = tx.totalPrice || tx.quantity * tx.unitPrice;
                    return (
                      <tr key={tx.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-bold text-[#1554B5]">{tx.fieldName}</td>
                        <td className="px-4 py-3 font-mono font-bold text-[#162742]">{tx.itemNumber}</td>
                        <td className="px-4 py-3 font-semibold text-[#162742]">{tx.itemName}</td>
                        <td
                          className={`px-4 py-3 text-right font-extrabold ${
                            tx.txType === 'IN' ? 'text-emerald-700' : 'text-[#1554B5]'
                          }`}
                        >
                          {tx.txType === 'IN' ? `+${tx.quantity}` : `-${tx.quantity}`} {unitLabel}
                        </td>
                        <td className="px-4 py-3 text-right font-semibold text-slate-700">
                          {formatAtUnitPrice(tx.unitPrice)}
                        </td>
                        <td className="px-4 py-3 text-right font-extrabold text-[#162742]">
                          Total: {formatTotalCalc(tx.quantity, tx.unitPrice, rowTotal)}
                        </td>
                        <td className="px-4 py-3">
                          <span className="inline-block rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                            {tx.destination || '-'}
                          </span>
                          {tx.dailyReportCode && (
                            <div className="mt-0.5 text-[10px] font-semibold text-[#1554B5]">
                              Ref: {tx.dailyReportCode}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right font-extrabold text-[#1554B5]">
                          {sum ? `${sum.sisaStock} ${unitLabel}` : '-'}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-[#162742]">{formatDisplayDate(tx.txDate)}</div>
                          <div className="text-[11px] text-slate-500">{tx.picName}</div>
                        </td>
                        {(canEdit || allowDelete) && (
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1">
                              {canEdit && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingTx(tx);
                                    setTxPreselect(null);
                                    setTxStartScanner(false);
                                    setTxModalType(tx.txType);
                                  }}
                                  className="rounded-lg p-1.5 text-slate-500 hover:bg-blue-50 hover:text-[#1554B5]"
                                  title="Edit Transaksi"
                                >
                                  <Edit3 className="h-4 w-4" />
                                </button>
                              )}
                              {allowDelete && (
                                <button
                                  type="button"
                                  onClick={() => void onDeleteTransaction(tx.id)}
                                  className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600"
                                  title="Hapus Transaksi"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              )}
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {subTab === 'SISA_STOCK' && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          {filteredSummaries.length === 0 ? (
            <div className="p-8 text-center">
              <Calculator className="mx-auto h-10 w-10 text-slate-300" />
              <p className="mt-2 text-sm font-bold text-slate-600">Belum ada kalkulasi Sisa Stock</p>
              <p className="mt-1 text-xs text-slate-400">
                Tambahkan barang di tab <strong>Stock</strong> terlebih dahulu. Rumus otomatis menghitung Stock + In - Out = Sisa Stock.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[920px] text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-extrabold uppercase text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Field</th>
                    <th className="px-4 py-3">Nomor Barang</th>
                    <th className="px-4 py-3">Nama Barang</th>
                    <th className="px-4 py-3 text-right">Jumlah (Sisa Stock)</th>
                    <th className="px-4 py-3 text-right">Harga Satuan</th>
                    <th className="px-4 py-3 text-right">Total Harga</th>
                    <th className="px-4 py-3 text-right">Stock</th>
                    <th className="px-4 py-3 text-right text-emerald-700">In (+)</th>
                    <th className="px-4 py-3 text-right text-[#1554B5]">Out (-)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paginatedSummaries.map((row) => {
                    const unitLabel = row.item.unit || 'ea';
                    return (
                      <tr key={row.item.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-bold text-[#1554B5]">{row.fieldName}</td>
                        <td className="px-4 py-3 font-mono font-bold text-[#162742]">{row.itemNumber}</td>
                        <td className="px-4 py-3 font-semibold text-[#162742]">{row.itemName}</td>
                        <td className="px-4 py-3 text-right">
                          <span
                            className={`inline-block rounded-lg px-2.5 py-1 font-extrabold ${
                              row.sisaStock <= 0
                                ? 'bg-red-50 text-red-700'
                                : 'bg-[#EEF5FF] text-[#1554B5]'
                            }`}
                          >
                            {row.sisaStock} {unitLabel}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right font-semibold text-slate-700">
                          {formatAtUnitPrice(row.unitPrice)}
                        </td>
                        <td className="px-4 py-3 text-right font-extrabold text-emerald-700">
                          Total: {formatTotalCalc(row.sisaStock, row.unitPrice, row.sisaTotalValue)}
                        </td>
                        <td className="px-4 py-3 text-right font-bold text-slate-700">{row.stockAwal}</td>
                        <td className="px-4 py-3 text-right font-bold text-emerald-700">+{row.totalIn}</td>
                        <td className="px-4 py-3 text-right font-bold text-[#1554B5]">-{row.totalOut}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {subTab === 'CATALOG' && (
        <div className="space-y-3">
          <div className="rounded-2xl border border-[#BFD5F8] bg-[#EEF5FF] px-4 py-2.5 text-xs font-semibold text-[#1554B5]">
            Katalog Master menyimpan detail Nomor Barang, Nama Barang, Satuan, Harga Satuan, dan Kode QR satu kali saja. Stok Per Field terhubung ringan via relasi item tanpa menduplikasi teks panjang.
          </div>
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            {filteredCatalog.length === 0 ? (
              <div className="p-8 text-center">
                <BookOpen className="mx-auto h-10 w-10 text-slate-300" />
                <p className="mt-2 text-sm font-bold text-slate-600">Belum ada data Katalog Master Barang</p>
                <p className="mt-1 text-xs text-slate-400">
                  Klik <strong>+ Tambah Katalog</strong> atau <strong>Import Excel</strong> untuk mendaftarkan master barang.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-extrabold uppercase text-slate-600">
                    <tr>
                      <th className="px-4 py-3">Nomor Barang</th>
                      <th className="px-4 py-3">Nama Barang</th>
                      <th className="px-4 py-3">Satuan</th>
                      <th className="px-4 py-3 text-right">Harga Satuan</th>
                      <th className="px-4 py-3 text-center">Kode QR</th>
                      {canManageCatalog && <th className="px-4 py-3 text-right">Aksi</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {paginatedCatalog.map((cat) => {
                      const isVirtualLegacy = cat.id.startsWith('legacy_cat_');
                      return (
                        <tr key={cat.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3 font-mono font-bold text-[#162742]">{cat.itemNumber}</td>
                          <td className="px-4 py-3 font-semibold text-[#162742]">{cat.itemName}</td>
                          <td className="px-4 py-3 font-semibold text-slate-600">{cat.unit || 'ea'}</td>
                          <td className="px-4 py-3 text-right font-semibold text-slate-700">
                            {formatAtUnitPrice(cat.unitPrice)}
                          </td>
                          <td className="px-4 py-3 text-center">
                            <button
                              type="button"
                              onClick={() =>
                                setQrViewItem({
                                  id: cat.id,
                                  workspaceId: cat.workspaceId,
                                  userId: cat.userId,
                                  catalogItemId: cat.id,
                                  fieldId: 'catalog',
                                  fieldName: 'Katalog Master',
                                  itemNumber: cat.itemNumber,
                                  itemName: cat.itemName,
                                  initialStock: 0,
                                  unitPrice: cat.unitPrice,
                                  totalPrice: 0,
                                  qrCode: cat.qrCode || cat.itemNumber,
                                  unit: cat.unit || 'ea',
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-[#BFD5F8] bg-[#EEF5FF] px-2.5 py-1 font-mono text-[11px] font-bold text-[#1554B5] hover:bg-[#DDEAFF]"
                            >
                              <QrCode className="h-3.5 w-3.5" />
                              <span>{cat.qrCode || cat.itemNumber}</span>
                            </button>
                          </td>
                          {canManageCatalog && (
                            <td className="px-4 py-3 text-right">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingCatalog(cat);
                                    setShowCatalogModal(true);
                                  }}
                                  className="rounded-lg p-1.5 text-slate-500 hover:bg-blue-50 hover:text-[#1554B5]"
                                  title="Edit Master Katalog"
                                >
                                  <Edit3 className="h-4 w-4" />
                                </button>
                                {!isVirtualLegacy && (
                                  <button
                                    type="button"
                                    onClick={() => void onDeleteCatalogItem(cat.id)}
                                    className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600"
                                    title="Hapus Master Katalog"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </button>
                                )}
                              </div>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Pagination Bar */}
      {activeTotalRows > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-xs shadow-xs">
          <div className="font-semibold text-slate-600">
            Menampilkan <strong className="text-[#162742]">{pageStartIdx + 1}–{pageEndIdx}</strong> dari{' '}
            <strong className="text-[#162742]">{formatDotNumber(activeTotalRows)}</strong> baris
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
              <span>Per halaman:</span>
              <select
                value={pageSize}
                onChange={(e) => setPageSize(Number(e.target.value) || 5)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-bold text-[#162742] outline-none focus:border-[#1554B5]"
              >
                <option value={5}>5</option>
                <option value={10}>10</option>
                <option value={15}>15</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
            </label>
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Prev</span>
              </button>
              <span className="px-2 text-[11px] font-extrabold text-[#1554B5]">
                Hal {safePage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                <span>Next</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* BOTTOM Sub-Tabs Navigation: Stock, Sisa Stock & Katalog Master */}
      <div className="rounded-2xl border border-slate-200 bg-white p-2.5 shadow-xs">
        <div className="mb-2 px-1 text-[11px] font-extrabold uppercase tracking-wide text-slate-500">
          Master &amp; Rekap Stock Inventory
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {(
            [
              { key: 'STOCK', label: 'Stock Awal', icon: Package, count: filteredItems.length },
              {
                key: 'SISA_STOCK',
                label: 'Sisa Stock',
                icon: Calculator,
                count: filteredSummaries.length,
              },
              { key: 'CATALOG', label: 'Katalog Master', icon: BookOpen, count: filteredCatalog.length },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setSubTab(tab.key)}
                className={`flex min-h-[42px] items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-extrabold transition ${
                  active
                    ? 'bg-[#1554B5] text-white shadow-xs'
                    : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 hover:text-[#162742]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{tab.label}</span>
                <span
                  className={`rounded-md px-1.5 py-0.5 text-[10px] ${
                    active ? 'bg-white/20 text-white' : 'bg-white text-slate-600'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Total Harga Keseluruhan Card (for Stock / In / Out / Sisa Stock) */}
      {subTab !== 'CATALOG' && (
        <div className="rounded-2xl border border-[#BFD5F8] bg-gradient-to-r from-[#EEF5FF] via-white to-[#ECFDF5] p-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-[11px] font-extrabold uppercase tracking-wide text-[#1554B5]">
                {activeTotalLabel}
              </div>
              <div className="mt-0.5 text-xs text-slate-600">
                Total kuantitas pada tampilan ini: <strong>{formatDotNumber(activeTabFinancialSummary.totalQty)}</strong> unit
              </div>
            </div>
            <div className="text-right">
              <div className="text-xl font-extrabold text-emerald-700">
                {formatRupiah(activeTabFinancialSummary.grandTotal)}
              </div>
              <div className="text-[11px] font-semibold text-slate-500">
                {effectiveFieldFilter === 'ALL' ? 'Gabungan Semua Field' : `Khusus Field ${effectiveFieldFilter}`}
              </div>
            </div>
          </div>

          {effectiveFieldFilter === 'ALL' && activeTabFinancialSummary.fieldTotals.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2 border-t border-[#D5E2F4] pt-3">
              {activeTabFinancialSummary.fieldTotals.map(([fieldName, subtotal]) => (
                <div
                  key={fieldName}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#D5E2F4] bg-white px-3 py-1.5 text-xs shadow-2xs"
                >
                  <span className="font-bold text-[#1554B5]">{fieldName}:</span>
                  <span className="font-extrabold text-[#162742]">{formatRupiah(subtotal)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Compact Bottom Summary Strip */}
      <div className="rounded-2xl border border-[#D5E2F4] bg-white p-2.5 shadow-xs">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          <div className="rounded-xl border border-slate-100 bg-slate-50/80 px-2.5 py-2">
            <div className="text-[9px] font-bold uppercase tracking-wide text-slate-500">Total Item</div>
            <div className="mt-0.5 text-sm font-extrabold text-[#162742]">{filteredSummaries.length}</div>
          </div>
          <div className="rounded-xl border border-slate-100 bg-slate-50/80 px-2.5 py-2">
            <div className="text-[9px] font-bold uppercase tracking-wide text-slate-500">Stok Awal</div>
            <div className="mt-0.5 text-sm font-extrabold text-[#162742]">{totals.stockAwal}</div>
            <div className="text-[10px] font-semibold text-slate-500">{formatRupiah(totals.stockValue)}</div>
          </div>
          <div className="rounded-xl border border-emerald-100 bg-emerald-50/60 px-2.5 py-2">
            <div className="text-[9px] font-bold uppercase tracking-wide text-emerald-700">Barang Masuk (In)</div>
            <div className="mt-0.5 text-sm font-extrabold text-emerald-700">+{totals.totalIn}</div>
            <div className="text-[10px] font-semibold text-emerald-600">{formatRupiah(totals.inValue)}</div>
          </div>
          <div className="rounded-xl border border-[#BFD5F8] bg-[#EEF5FF]/70 px-2.5 py-2">
            <div className="text-[9px] font-bold uppercase tracking-wide text-[#1554B5]">Barang Keluar (Out)</div>
            <div className="mt-0.5 text-sm font-extrabold text-[#1554B5]">-{totals.totalOut}</div>
            <div className="text-[10px] font-semibold text-[#2573E8]">{formatRupiah(totals.outValue)}</div>
          </div>
          <div className="col-span-2 rounded-xl border border-[#BFD5F8] bg-[#EEF5FF]/70 px-2.5 py-2 sm:col-span-1">
            <div className="text-[9px] font-bold uppercase tracking-wide text-[#1554B5]">Sisa Stock</div>
            <div className="mt-0.5 text-sm font-extrabold text-[#1554B5]">{totals.sisaStock}</div>
            <div className="text-[10px] font-semibold text-[#1554B5]/85">{formatRupiah(totals.sisaValue)}</div>
          </div>
        </div>
      </div>

      {/* Modals */}
      {showCatalogModal && canManageCatalog && (
        <InventoryCatalogModal
          existingCatalog={editingCatalog}
          canEdit={canManageCatalog}
          onSave={async (params) => {
            if (editingCatalog) {
              await onUpdateCatalogItem(editingCatalog, params);
            } else {
              await onAddCatalogItem(params);
            }
          }}
          onDelete={async (c) => {
            await onDeleteCatalogItem(c.id);
          }}
          onClose={() => {
            setShowCatalogModal(false);
            setEditingCatalog(null);
          }}
        />
      )}

      {showFieldModal && (
        <InventoryFieldModal
          existingField={editingField}
          canEdit={canManagePlacements}
          onSave={async (params) => {
            if (editingField) {
              await onUpdateField(editingField, params);
            } else {
              await onAddField(params);
            }
          }}
          onDelete={async (f) => {
            await onDeleteField(f.id);
          }}
          onClose={() => {
            setShowFieldModal(false);
            setEditingField(null);
          }}
        />
      )}

      {showItemModal && (
        <InventoryItemModal
          fields={sortedFields}
          existingItem={editingItem}
          defaultFieldName={effectiveFieldFilter !== 'ALL' ? effectiveFieldFilter : undefined}
          prefillItemNumber={itemPrefill?.itemNumber}
          prefillQrCode={itemPrefill?.qrCode}
          canEdit={editingItem ? canEdit : allowAdd}
          onSave={async (params) => {
            if (editingItem) {
              await onUpdateItem(editingItem, params);
            } else {
              await onAddItem(params);
            }
          }}
          onDelete={
            allowDelete
              ? async (it) => {
                  await onDeleteItem(it.id);
                }
              : undefined
          }
          onClose={() => {
            setShowItemModal(false);
            setEditingItem(null);
            setItemPrefill(null);
          }}
        />
      )}

      {txModalType && (
        <InventoryTransactionModal
          txType={txModalType}
          fields={sortedFields}
          items={sortedItems}
          transactions={sortedTransactions}
          destinations={destinations}
          defaultPicName={defaultPicName}
          preferredFieldName={effectiveFieldFilter !== 'ALL' ? effectiveFieldFilter : undefined}
          existingTx={editingTx}
          preselectedItemId={txPreselect?.itemId}
          prefillItemNumber={txPreselect?.itemNumber}
          startScanner={txStartScanner}
          canEdit={editingTx ? canEdit : allowAdd}
          canManageDestinations={canEditDestinations}
          onCreateManualItem={onAddItem}
          onAddDestination={onAddDestination}
          onOpenManageDestinations={() => setShowDestinationModal(true)}
          onSave={async (params) => {
            if (editingTx) {
              await onUpdateTransaction(editingTx, params);
            } else {
              await onAddTransaction(params);
            }
            if (
              effectiveFieldFilter !== 'ALL' &&
              params.fieldName &&
              params.fieldName.trim().toLowerCase() !== effectiveFieldFilter.trim().toLowerCase()
            ) {
              setSelectedFieldFilter(params.fieldName);
            }
            setSearchQuery('');
            setCurrentPage(1);
          }}
          onSaveBatch={
            onAddTransactionsBatch
              ? async (params) => {
                  await onAddTransactionsBatch(params);
                  if (
                    effectiveFieldFilter !== 'ALL' &&
                    params.fieldName &&
                    params.fieldName.trim().toLowerCase() !== effectiveFieldFilter.trim().toLowerCase()
                  ) {
                    setSelectedFieldFilter(params.fieldName);
                  }
                  setSearchQuery('');
                  setCurrentPage(1);
                }
              : undefined
          }
          onDelete={
            allowDelete
              ? async (tx) => {
                  await onDeleteTransaction(tx.id);
                }
              : undefined
          }
          onClose={() => {
            setTxModalType(null);
            setEditingTx(null);
            setTxPreselect(null);
            setTxStartScanner(false);
          }}
        />
      )}

      {showDestinationModal && (
        <InventoryDestinationModal
          destinations={destinations}
          canEdit={canEditDestinations}
          onAdd={onAddDestination}
          onUpdate={onUpdateDestination}
          onDelete={onDeleteDestination}
          onClose={() => setShowDestinationModal(false)}
        />
      )}

      {showImportModal && (
        <InventoryImportModal
          availableFields={sortedFields.map((f) => f.name)}
          restrictedPlacement={restrictedPlacement}
          onDownloadTemplate={onDownloadDatabase}
          onImportRows={onImportDatabase}
          onClose={() => setShowImportModal(false)}
        />
      )}

      {txImportModalType && (
        <InventoryTransactionImportModal
          txType={txImportModalType}
          restrictedPlacement={restrictedPlacement}
          availableFields={sortedFields.map((f) => f.name)}
          availableDestinations={Array.from(
            new Set([
              ...destinations.map((d) => d.name.trim()).filter(Boolean),
              ...sortedTransactions
                .filter((t) => t.txType === txImportModalType)
                .map((t) => (t.destination || '').trim())
                .filter(Boolean),
            ])
          ).sort((a, b) => a.localeCompare(b, 'id', { sensitivity: 'base' }))}
          availablePics={Array.from(
            new Set(
              sortedTransactions
                .filter((t) => t.txType === txImportModalType)
                .map((t) => (t.picName || '').trim())
                .filter(Boolean)
            )
          ).sort((a, b) => a.localeCompare(b, 'id', { sensitivity: 'base' }))}
          onDownloadTemplate={(filters) =>
            onDownloadTransactionDatabase(
              txImportModalType,
              effectiveFieldFilter !== 'ALL' ? effectiveFieldFilter : undefined,
              filters
            )
          }
          onImportRows={onImportTransactionDatabase}
          onClose={() => setTxImportModalType(null)}
        />
      )}

      {qrViewItem && <QrCodeModal item={qrViewItem} onClose={() => setQrViewItem(null)} />}

      {showQuickScanner && (
        <QrScannerModal
          title="Scan QR Code / Input Nomor Barang"
          onScanSuccess={handleQuickScanResult}
          onClose={() => setShowQuickScanner(false)}
        />
      )}

      {scannedActionCode && (
        <QrScanActionModal
          decodedCode={scannedActionCode}
          items={sortedItems}
          transactions={sortedTransactions}
          preferredFieldName={effectiveFieldFilter !== 'ALL' ? effectiveFieldFilter : undefined}
          onSelectStockAwal={(matchedItem, code) => {
            setScannedActionCode(null);
            if (matchedItem) {
              setEditingItem(matchedItem);
              setItemPrefill(null);
            } else {
              setEditingItem(null);
              setItemPrefill({ itemNumber: code, qrCode: code });
            }
            setSubTab('STOCK');
            setShowItemModal(true);
          }}
          onSelectTransaction={(txType, matchedItem, code) => {
            setScannedActionCode(null);
            setEditingTx(null);
            setTxPreselect(
              matchedItem ? { itemId: matchedItem.id } : { itemNumber: code }
            );
            setSubTab(txType);
            setTxModalType(txType);
          }}
          onFilterTable={(code) => {
            setSearchQuery(code);
            setScannedActionCode(null);
          }}
          onClose={() => setScannedActionCode(null)}
        />
      )}
    </div>
  );
};
