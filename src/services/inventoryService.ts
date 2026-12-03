import { getActiveUserId } from './authService';
import {
  EiSeedDefaults,
  formatDisplayDate,
  formatIndonesianDate,
  sortInventoryCatalog,
  sortInventoryDestinations,
  sortInventoryFields,
  sortInventoryItems,
  sortInventoryTransactions,
  type InventoryCatalogItem,
  type InventoryDestination,
  type InventoryField,
  type InventoryItem,
  type InventoryTransaction,
} from '../models/eiModels';
import {
  generateRecordId,
  mutateTab,
  mutateTabs,
  nowIsoString,
  parseNum,
  subscribeTab,
  toSheetRow,
  type RawSheetRow,
} from './sheetsStore';

export interface ImportBatchProgress {
  phase: 'PREPARING' | 'WRITING' | 'DONE';
  message: string;
  percent: number;
  processed: number;
  total: number;
}

function requireUserId(expectedUserId: string): string {
  const uid = getActiveUserId();
  if (!uid) throw new Error('Silakan isi identitas dan klik Masuk terlebih dahulu.');
  if (uid !== expectedUserId) throw new Error('Sesi akun berubah; operasi dibatalkan.');
  return uid;
}

function normalizeTxType(raw: unknown): 'IN' | 'OUT' {
  const clean = String(raw ?? '').trim().toUpperCase();
  if (clean === 'OUT' || clean === 'KELUAR' || clean === 'PEMAKAIAN') return 'OUT';
  return 'IN';
}

export const NEGATIVE_STOCK_ERROR_MESSAGE =
  'Anda tidak punya stock barang periksa lagi, atau tambahkan stock dulu';

function computeAvailableStockInDraft(
  items: RawSheetRow[],
  txs: RawSheetRow[],
  itemId: string,
  excludeTxId?: string
): number {
  const item = items.find((it) => it.id === itemId);
  if (!item) return 0;
  let balance = Math.max(0, parseNum(item.initialStock, 0));
  for (const tx of txs) {
    if (excludeTxId && tx.id === excludeTxId) continue;
    if ((tx.itemId || '').trim() !== itemId) continue;
    const qty = Math.max(0, parseNum(tx.quantity, 0));
    balance += normalizeTxType(tx.txType) === 'OUT' ? -qty : qty;
  }
  return balance;
}

function recomputeCurrentStocksInDraft(
  items: RawSheetRow[],
  txs: RawSheetRow[],
  targetItemIds?: Set<string>
): RawSheetRow[] {
  const deltaByItem = new Map<string, number>();
  for (const tx of txs) {
    const itemId = (tx.itemId || '').trim();
    if (!itemId) continue;
    const qty = Math.max(0, parseNum(tx.quantity, 0));
    const signed = normalizeTxType(tx.txType) === 'OUT' ? -qty : qty;
    deltaByItem.set(itemId, (deltaByItem.get(itemId) ?? 0) + signed);
  }
  const now = nowIsoString();
  return items.map((item) => {
    if (targetItemIds && !targetItemIds.has(item.id)) return item;
    const initialStock = Math.max(0, parseNum(item.initialStock, 0));
    const currentStock = initialStock + (deltaByItem.get(item.id) ?? 0);
    return {
      ...item,
      currentStock: String(currentStock),
      updatedAt: now,
    };
  });
}

/* ==================== SUBSCRIPTIONS ==================== */

export function subscribeInventoryFields(
  onData: (fields: InventoryField[]) => void,
  onError: (err: Error) => void
): () => void {
  try {
    return subscribeTab('inventory_fields', (rows) => {
      const items: InventoryField[] = rows.map((d) => ({
        id: d.id,
        workspaceId: d.workspaceId || EiSeedDefaults.SHARED_WORKSPACE_ID,
        userId: d.userId || '',
        name: d.name || '',
        description: d.description || '',
        sortOrder: parseNum(d.sortOrder, 0),
        createdAt: d.createdAt || null,
        updatedAt: d.updatedAt || null,
      }));
      onData(sortInventoryFields(items));
    });
  } catch (err) {
    onError(err instanceof Error ? err : new Error('Gagal membaca Field inventory.'));
    return () => {};
  }
}

export function subscribeInventoryCatalog(
  onData: (items: InventoryCatalogItem[]) => void,
  onError: (err: Error) => void
): () => void {
  try {
    return subscribeTab('inventory_catalog', (rows) => {
      const items: InventoryCatalogItem[] = rows.map((d) => ({
        id: d.id,
        workspaceId: d.workspaceId || EiSeedDefaults.SHARED_WORKSPACE_ID,
        userId: d.userId || '',
        itemNumber: d.itemNumber || '',
        itemName: d.itemName || '',
        unit: d.unit || 'ea',
        unitPrice: parseNum(d.unitPrice, 0),
        qrCode: d.qrCode || d.itemNumber || '',
        createdAt: d.createdAt || null,
        updatedAt: d.updatedAt || null,
      }));
      onData(sortInventoryCatalog(items));
    });
  } catch (err) {
    onError(err instanceof Error ? err : new Error('Gagal membaca katalog master.'));
    return () => {};
  }
}

export function subscribeInventoryItems(
  onData: (items: InventoryItem[]) => void,
  onError: (err: Error) => void
): () => void {
  try {
    return subscribeTab('inventory_items', (rows) => {
      const items: InventoryItem[] = rows.map((d) => {
        const initialStock = parseNum(d.initialStock, 0);
        const unitPrice = parseNum(d.unitPrice, 0);
        const currentStock = d.currentStock !== '' && d.currentStock !== undefined ? parseNum(d.currentStock, initialStock) : initialStock;
        const resolvedField = (d.fieldLocation || d.fieldName || '').trim();
        return {
          id: d.id,
          workspaceId: d.workspaceId || EiSeedDefaults.SHARED_WORKSPACE_ID,
          userId: d.userId || '',
          catalogItemId: d.catalogItemId || undefined,
          fieldId: d.fieldId || '',
          fieldName: resolvedField,
          fieldLocation: resolvedField,
          itemNumber: d.itemNumber || '',
          itemName: d.itemName || '',
          initialStock,
          currentStock,
          unitPrice,
          totalPrice: d.totalPrice ? parseNum(d.totalPrice, initialStock * unitPrice) : initialStock * unitPrice,
          qrCode: d.qrCode || d.itemNumber || '',
          unit: d.unit || 'ea',
          createdAt: d.createdAt || null,
          updatedAt: d.updatedAt || null,
        };
      });
      onData(sortInventoryItems(items));
    });
  } catch (err) {
    onError(err instanceof Error ? err : new Error('Gagal membaca stok barang.'));
    return () => {};
  }
}

export function subscribeInventoryTransactions(
  onData: (txs: InventoryTransaction[]) => void,
  onError: (err: Error) => void
): () => void {
  try {
    return subscribeTab('inventory_transactions', (rows) => {
      const items: InventoryTransaction[] = rows.map((d) => {
        const qty = parseNum(d.quantity, 0);
        const unitPrice = parseNum(d.unitPrice, 0);
        const resolvedField = (d.fieldName || d.fieldLocation || '').trim();
        return {
          id: d.id,
          workspaceId: d.workspaceId || EiSeedDefaults.SHARED_WORKSPACE_ID,
          userId: d.userId || '',
          txType: normalizeTxType(d.txType),
          fieldId: d.fieldId || '',
          fieldName: resolvedField,
          itemId: d.itemId || '',
          itemNumber: d.itemNumber || '',
          itemName: d.itemName || '',
          quantity: qty,
          unitPrice,
          totalPrice: d.totalPrice ? parseNum(d.totalPrice, qty * unitPrice) : qty * unitPrice,
          destination: d.destination || '',
          picName: d.picName || '',
          txDate: d.txDate || '',
          dailyReportCode: d.dailyReportCode || undefined,
          notes: d.notes || undefined,
          createdAt: d.createdAt || null,
          updatedAt: d.updatedAt || null,
        };
      });
      onData(sortInventoryTransactions(items));
    });
  } catch (err) {
    onError(err instanceof Error ? err : new Error('Gagal membaca transaksi barang.'));
    return () => {};
  }
}

export function subscribeInventoryDestinations(
  onData: (dests: InventoryDestination[]) => void,
  onError: (err: Error) => void
): () => void {
  try {
    return subscribeTab('inventory_destinations', (rows) => {
      const items: InventoryDestination[] = rows.map((d) => ({
        id: d.id,
        workspaceId: d.workspaceId || EiSeedDefaults.SHARED_WORKSPACE_ID,
        userId: d.userId || '',
        name: d.name || '',
        description: d.description || '',
        sortOrder: parseNum(d.sortOrder, 0),
        createdAt: d.createdAt || null,
        updatedAt: d.updatedAt || null,
      }));
      onData(sortInventoryDestinations(items));
    });
  } catch (err) {
    onError(err instanceof Error ? err : new Error('Gagal membaca tujuan pemakaian.'));
    return () => {};
  }
}

/* ==================== SEED DEFAULTS ==================== */

export async function ensureInventoryDefaultsSeeded(userId: string): Promise<void> {
  const uid = requireUserId(userId);
  const now = nowIsoString();
  const wsId = EiSeedDefaults.SHARED_WORKSPACE_ID;

  await mutateTabs((draft) => {
    const dirty: Array<keyof typeof draft> = [];

    if (draft.inventory_fields.length === 0) {
      EiSeedDefaults.defaultInventoryFields.forEach((f, idx) => {
        draft.inventory_fields.push(
          toSheetRow({
            id: `field_seed_${idx}`,
            workspaceId: wsId,
            userId: uid,
            name: f.name,
            description: f.description,
            sortOrder: idx,
            createdAt: now,
            updatedAt: now,
          })
        );
      });
      dirty.push('inventory_fields');
    }

    if (draft.inventory_destinations.length === 0) {
      EiSeedDefaults.defaultInventoryDestinations.forEach((dest, idx) => {
        draft.inventory_destinations.push(
          toSheetRow({
            id: `dest_seed_${idx}`,
            workspaceId: wsId,
            userId: uid,
            name: dest.name,
            description: dest.description,
            sortOrder: idx,
            createdAt: now,
            updatedAt: now,
          })
        );
      });
      dirty.push('inventory_destinations');
    }

    return dirty;
  });
}

/* ==================== MASTER CATALOG ==================== */

export async function addCatalogItem(
  userId: string,
  params: {
    itemNumber: string;
    itemName: string;
    unit?: string;
    unitPrice: number;
    qrCode?: string;
  }
): Promise<InventoryCatalogItem> {
  const uid = requireUserId(userId);
  const cleanItemNumber = params.itemNumber.trim().slice(0, 80);
  const cleanItemName = params.itemName.trim().slice(0, 140);
  const cleanUnit = (params.unit || 'ea').trim().slice(0, 30) || 'ea';
  const unitPrice = Math.max(0, Number(params.unitPrice) || 0);
  const cleanQr = (params.qrCode || cleanItemNumber).trim().slice(0, 200);
  if (!cleanItemNumber) throw new Error('Nomor Barang wajib diisi.');
  if (!cleanItemName) throw new Error('Nama Barang wajib diisi.');

  const newCatId = generateRecordId('cat');
  const now = nowIsoString();

  await mutateTabs((draft) => {
    const dup = draft.inventory_catalog.find(
      (c) => (c.itemNumber || '').trim().toLowerCase() === cleanItemNumber.toLowerCase()
    );
    if (dup) {
      throw new Error(`Nomor Barang "${cleanItemNumber}" sudah terdaftar di Katalog Master.`);
    }

    draft.inventory_catalog.push(
      toSheetRow({
        id: newCatId,
        workspaceId: EiSeedDefaults.SHARED_WORKSPACE_ID,
        userId: uid,
        itemNumber: cleanItemNumber,
        itemName: cleanItemName,
        unit: cleanUnit,
        unitPrice,
        qrCode: cleanQr,
        createdAt: now,
        updatedAt: now,
      })
    );

    const existingKeys = new Set<string>();
    draft.inventory_items.forEach((r) => {
      const fn = (r.fieldLocation || r.fieldName || '').trim().toLowerCase();
      const num = (r.itemNumber || '').trim().toLowerCase();
      if (fn && num) existingKeys.add(`${fn}::${num}`);
    });

    const dirty: Array<keyof typeof draft> = ['inventory_catalog'];
    let addedItems = false;

    draft.inventory_fields.forEach((fRow) => {
      const fName = (fRow.name || '').trim();
      if (!fName) return;
      const key = `${fName.toLowerCase()}::${cleanItemNumber.toLowerCase()}`;
      if (existingKeys.has(key)) return;
      existingKeys.add(key);
      addedItems = true;
      draft.inventory_items.push(
        toSheetRow({
          id: generateRecordId('inv'),
          workspaceId: EiSeedDefaults.SHARED_WORKSPACE_ID,
          userId: uid,
          catalogItemId: newCatId,
          fieldId: fRow.id,
          fieldName: fName.slice(0, 100),
          fieldLocation: fName.slice(0, 100),
          itemNumber: cleanItemNumber,
          itemName: cleanItemName,
          initialStock: 0,
          currentStock: 0,
          unitPrice,
          totalPrice: 0,
          qrCode: cleanQr,
          unit: cleanUnit,
          createdAt: now,
          updatedAt: now,
        })
      );
    });

    if (addedItems) dirty.push('inventory_items');
    return dirty;
  });

  return {
    id: newCatId,
    workspaceId: EiSeedDefaults.SHARED_WORKSPACE_ID,
    userId: uid,
    itemNumber: cleanItemNumber,
    itemName: cleanItemName,
    unit: cleanUnit,
    unitPrice,
    qrCode: cleanQr,
  };
}

export async function updateCatalogItem(
  userId: string,
  existingCatalog: InventoryCatalogItem,
  params: {
    itemNumber: string;
    itemName: string;
    unit?: string;
    unitPrice: number;
    qrCode?: string;
  }
): Promise<InventoryCatalogItem> {
  const uid = requireUserId(userId);
  const cleanItemNumber = params.itemNumber.trim().slice(0, 80);
  const cleanItemName = params.itemName.trim().slice(0, 140);
  const cleanUnit = (params.unit || existingCatalog.unit || 'ea').trim().slice(0, 30) || 'ea';
  const unitPrice = Math.max(0, Number(params.unitPrice) || 0);
  const cleanQr = (params.qrCode ?? existingCatalog.qrCode ?? cleanItemNumber).trim().slice(0, 200);
  if (!cleanItemNumber) throw new Error('Nomor Barang wajib diisi.');
  if (!cleanItemName) throw new Error('Nama Barang wajib diisi.');

  const isLegacyVirtual = !existingCatalog.id || existingCatalog.id.startsWith('legacy_cat_');
  const resolvedCatalogId = isLegacyVirtual ? generateRecordId('cat') : existingCatalog.id;
  const now = nowIsoString();

  await mutateTabs((draft) => {
    if (isLegacyVirtual) {
      draft.inventory_catalog.push(
        toSheetRow({
          id: resolvedCatalogId,
          workspaceId: EiSeedDefaults.SHARED_WORKSPACE_ID,
          userId: uid,
          itemNumber: cleanItemNumber,
          itemName: cleanItemName,
          unit: cleanUnit,
          unitPrice,
          qrCode: cleanQr,
          createdAt: now,
          updatedAt: now,
        })
      );
    } else {
      draft.inventory_catalog = draft.inventory_catalog.map((c) =>
        c.id === resolvedCatalogId
          ? {
              ...c,
              itemNumber: cleanItemNumber,
              itemName: cleanItemName,
              unit: cleanUnit,
              unitPrice: String(unitPrice),
              qrCode: cleanQr,
              updatedAt: now,
            }
          : c
      );
    }

    const oldLower = existingCatalog.itemNumber.trim().toLowerCase();
    let updatedItems = false;
    draft.inventory_items = draft.inventory_items.map((item) => {
      const matchesId = item.catalogItemId === existingCatalog.id;
      const matchesNum = (item.itemNumber || '').trim().toLowerCase() === oldLower;
      if (!matchesId && !matchesNum) return item;
      updatedItems = true;
      const stock = Math.max(0, parseNum(item.initialStock, 0));
      return {
        ...item,
        catalogItemId: resolvedCatalogId,
        itemNumber: cleanItemNumber,
        itemName: cleanItemName,
        unit: cleanUnit,
        unitPrice: String(unitPrice),
        totalPrice: String(stock * unitPrice),
        qrCode: cleanQr,
        updatedAt: now,
      };
    });

    return updatedItems ? ['inventory_catalog', 'inventory_items'] : ['inventory_catalog'];
  });

  return {
    ...existingCatalog,
    id: resolvedCatalogId,
    itemNumber: cleanItemNumber,
    itemName: cleanItemName,
    unit: cleanUnit,
    unitPrice,
    qrCode: cleanQr,
  };
}

export async function deleteCatalogItem(userId: string, catalogId: string): Promise<void> {
  requireUserId(userId);
  if (!catalogId || catalogId.startsWith('legacy_cat_')) {
    throw new Error('Item katalog virtual tidak dapat dihapus langsung; hapus dari daftar Stock Field.');
  }
  await mutateTab('inventory_catalog', (rows) => rows.filter((r) => r.id !== catalogId));
}

/* ==================== INVENTORY FIELDS ==================== */

export async function addInventoryField(
  userId: string,
  params: { name: string; description?: string; sortOrder?: number }
): Promise<InventoryField> {
  const uid = requireUserId(userId);
  const cleanName = params.name.trim().slice(0, 100);
  const cleanDesc = (params.description || '').trim().slice(0, 300);
  if (!cleanName) throw new Error('Nama Field wajib diisi.');
  const sortOrder = Math.max(0, Math.min(1000, Math.round(params.sortOrder ?? 10)));
  const fieldId = generateRecordId('fld');
  const now = nowIsoString();

  await mutateTabs((draft) => {
    draft.inventory_fields.push(
      toSheetRow({
        id: fieldId,
        workspaceId: EiSeedDefaults.SHARED_WORKSPACE_ID,
        userId: uid,
        name: cleanName,
        description: cleanDesc,
        sortOrder,
        createdAt: now,
        updatedAt: now,
      })
    );

    const uniqueMaster = new Map<
      string,
      { catalogItemId?: string; itemNumber: string; itemName: string; unit: string; unitPrice: number; qrCode: string }
    >();
    draft.inventory_catalog.forEach((c) => {
      const num = (c.itemNumber || '').trim();
      if (!num) return;
      uniqueMaster.set(num.toLowerCase(), {
        catalogItemId: c.id,
        itemNumber: num.slice(0, 80),
        itemName: (c.itemName || num).slice(0, 140),
        unit: (c.unit || 'ea').slice(0, 30),
        unitPrice: parseNum(c.unitPrice, 0),
        qrCode: (c.qrCode || num).slice(0, 200),
      });
    });

    draft.inventory_items.forEach((i) => {
      const num = (i.itemNumber || '').trim();
      if (!num) return;
      const key = num.toLowerCase();
      if (!uniqueMaster.has(key)) {
        uniqueMaster.set(key, {
          catalogItemId: i.catalogItemId || undefined,
          itemNumber: num.slice(0, 80),
          itemName: (i.itemName || num).slice(0, 140),
          unit: (i.unit || 'ea').slice(0, 30),
          unitPrice: parseNum(i.unitPrice, 0),
          qrCode: (i.qrCode || num).slice(0, 200),
        });
      }
    });

    let addedItems = false;
    uniqueMaster.forEach((m) => {
      addedItems = true;
      draft.inventory_items.push(
        toSheetRow({
          id: generateRecordId('inv'),
          workspaceId: EiSeedDefaults.SHARED_WORKSPACE_ID,
          userId: uid,
          catalogItemId: m.catalogItemId || '',
          fieldId,
          fieldName: cleanName,
          fieldLocation: cleanName,
          itemNumber: m.itemNumber,
          itemName: m.itemName,
          initialStock: 0,
          currentStock: 0,
          unitPrice: m.unitPrice,
          totalPrice: 0,
          qrCode: m.qrCode,
          unit: m.unit,
          createdAt: now,
          updatedAt: now,
        })
      );
    });

    return addedItems ? ['inventory_fields', 'inventory_items'] : ['inventory_fields'];
  });

  return {
    id: fieldId,
    workspaceId: EiSeedDefaults.SHARED_WORKSPACE_ID,
    userId: uid,
    name: cleanName,
    description: cleanDesc,
    sortOrder,
  };
}

export async function updateInventoryField(
  userId: string,
  existingField: InventoryField,
  params: { name: string; description?: string }
): Promise<void> {
  requireUserId(userId);
  if (!existingField.id) throw new Error('ID Field tidak valid.');
  const cleanName = params.name.trim().slice(0, 100);
  const cleanDesc = (params.description || '').trim().slice(0, 300);
  if (!cleanName) throw new Error('Nama Field wajib diisi.');
  const now = nowIsoString();
  const oldLower = existingField.name.trim().toLowerCase();

  await mutateTabs((draft) => {
    draft.inventory_fields = draft.inventory_fields.map((f) =>
      f.id === existingField.id
        ? {
            ...f,
            name: cleanName,
            description: cleanDesc,
            sortOrder: String(existingField.sortOrder ?? 0),
            updatedAt: now,
          }
        : f
    );

    const dirty: Array<keyof typeof draft> = ['inventory_fields'];
    let itemsChanged = false;
    let txChanged = false;

    if (oldLower !== cleanName.toLowerCase()) {
      draft.inventory_items = draft.inventory_items.map((item) => {
        const fn = (item.fieldLocation || item.fieldName || '').trim().toLowerCase();
        if (item.fieldId === existingField.id || fn === oldLower) {
          itemsChanged = true;
          return { ...item, fieldName: cleanName, fieldLocation: cleanName, updatedAt: now };
        }
        return item;
      });
      draft.inventory_transactions = draft.inventory_transactions.map((tx) => {
        if (tx.fieldId === existingField.id || (tx.fieldName || '').trim().toLowerCase() === oldLower) {
          txChanged = true;
          return { ...tx, fieldName: cleanName, updatedAt: now };
        }
        return tx;
      });
    }

    if (itemsChanged) dirty.push('inventory_items');
    if (txChanged) dirty.push('inventory_transactions');
    return dirty;
  });
}

export async function deleteInventoryField(userId: string, fieldId: string): Promise<void> {
  requireUserId(userId);
  if (!fieldId) throw new Error('ID Field tidak valid.');
  await mutateTab('inventory_fields', (rows) => rows.filter((r) => r.id !== fieldId));
}

/* ==================== INVENTORY DESTINATIONS ==================== */

export async function addInventoryDestination(
  userId: string,
  params: { name: string; description?: string; sortOrder?: number }
): Promise<InventoryDestination> {
  const uid = requireUserId(userId);
  const cleanName = params.name.trim().slice(0, 120);
  const cleanDesc = (params.description || '').trim().slice(0, 300);
  if (!cleanName) throw new Error('Nama Tujuan Pemakaian wajib diisi.');
  const sortOrder = Math.max(0, Math.min(1000, Math.round(params.sortOrder ?? 10)));
  const destId = generateRecordId('dest');
  const now = nowIsoString();

  await mutateTab('inventory_destinations', (rows) => [
    ...rows,
    toSheetRow({
      id: destId,
      workspaceId: EiSeedDefaults.SHARED_WORKSPACE_ID,
      userId: uid,
      name: cleanName,
      description: cleanDesc,
      sortOrder,
      createdAt: now,
      updatedAt: now,
    }),
  ]);

  return {
    id: destId,
    workspaceId: EiSeedDefaults.SHARED_WORKSPACE_ID,
    userId: uid,
    name: cleanName,
    description: cleanDesc,
    sortOrder,
  };
}

export async function updateInventoryDestination(
  userId: string,
  existingDest: InventoryDestination,
  params: { name: string; description?: string }
): Promise<void> {
  requireUserId(userId);
  if (!existingDest.id) throw new Error('ID Tujuan tidak valid.');
  const cleanName = params.name.trim().slice(0, 120);
  const cleanDesc = (params.description || '').trim().slice(0, 300);
  if (!cleanName) throw new Error('Nama Tujuan Pemakaian wajib diisi.');
  const now = nowIsoString();

  await mutateTab('inventory_destinations', (rows) =>
    rows.map((r) =>
      r.id === existingDest.id
        ? {
            ...r,
            name: cleanName,
            description: cleanDesc,
            sortOrder: String(existingDest.sortOrder ?? 0),
            updatedAt: now,
          }
        : r
    )
  );
}

export async function deleteInventoryDestination(userId: string, destId: string): Promise<void> {
  requireUserId(userId);
  if (!destId) throw new Error('ID Tujuan tidak valid.');
  await mutateTab('inventory_destinations', (rows) => rows.filter((r) => r.id !== destId));
}

/* ==================== STOK PER FIELD ==================== */

export async function addInventoryItem(
  userId: string,
  params: {
    fieldId: string;
    fieldName: string;
    itemNumber: string;
    itemName: string;
    initialStock: number;
    unitPrice: number;
    qrCode?: string;
    unit?: string;
    skipCrossFieldSync?: boolean;
  }
): Promise<InventoryItem> {
  const uid = requireUserId(userId);
  const cleanFieldId = params.fieldId.trim().slice(0, 128) || 'general';
  const cleanFieldName = params.fieldName.trim().slice(0, 100);
  const cleanItemNumber = params.itemNumber.trim().slice(0, 80);
  const cleanItemName = params.itemName.trim().slice(0, 140);
  const initialStock = Math.max(0, Number(params.initialStock) || 0);
  const unitPrice = Math.max(0, Number(params.unitPrice) || 0);
  const totalPrice = initialStock * unitPrice;
  const cleanQr = (params.qrCode || cleanItemNumber).trim().slice(0, 200);
  const cleanUnit = (params.unit || 'ea').trim().slice(0, 30) || 'ea';
  if (!cleanFieldName) throw new Error('Field wajib dipilih.');
  if (!cleanItemNumber) throw new Error('Nomor Barang wajib diisi.');
  if (!cleanItemName) throw new Error('Nama Barang wajib diisi.');

  const newItemId = generateRecordId('inv');
  let resolvedCatId = '';
  const now = nowIsoString();

  await mutateTabs((draft) => {
    const dirty: Array<keyof typeof draft> = ['inventory_items'];
    const matchedCat = draft.inventory_catalog.find(
      (c) => (c.itemNumber || '').trim().toLowerCase() === cleanItemNumber.toLowerCase()
    );
    if (matchedCat) {
      resolvedCatId = matchedCat.id;
    } else {
      resolvedCatId = generateRecordId('cat');
      draft.inventory_catalog.push(
        toSheetRow({
          id: resolvedCatId,
          workspaceId: EiSeedDefaults.SHARED_WORKSPACE_ID,
          userId: uid,
          itemNumber: cleanItemNumber,
          itemName: cleanItemName,
          unit: cleanUnit,
          unitPrice,
          qrCode: cleanQr,
          createdAt: now,
          updatedAt: now,
        })
      );
      dirty.push('inventory_catalog');
    }

    draft.inventory_items.push(
      toSheetRow({
        id: newItemId,
        workspaceId: EiSeedDefaults.SHARED_WORKSPACE_ID,
        userId: uid,
        catalogItemId: resolvedCatId,
        fieldId: cleanFieldId,
        fieldName: cleanFieldName,
        fieldLocation: cleanFieldName,
        itemNumber: cleanItemNumber,
        itemName: cleanItemName,
        initialStock,
        currentStock: initialStock,
        unitPrice,
        totalPrice,
        qrCode: cleanQr,
        unit: cleanUnit,
        createdAt: now,
        updatedAt: now,
      })
    );

    if (!params.skipCrossFieldSync) {
      const existingKeys = new Set<string>();
      draft.inventory_items.forEach((r) => {
        const fn = (r.fieldLocation || r.fieldName || '').trim().toLowerCase();
        const num = (r.itemNumber || '').trim().toLowerCase();
        if (fn && num) existingKeys.add(`${fn}::${num}`);
      });

      draft.inventory_fields.forEach((fRow) => {
        const otherField = (fRow.name || '').trim();
        if (!otherField) return;
        const key = `${otherField.toLowerCase()}::${cleanItemNumber.toLowerCase()}`;
        if (existingKeys.has(key)) return;
        existingKeys.add(key);
        draft.inventory_items.push(
          toSheetRow({
            id: generateRecordId('inv'),
            workspaceId: EiSeedDefaults.SHARED_WORKSPACE_ID,
            userId: uid,
            catalogItemId: resolvedCatId,
            fieldId: fRow.id,
            fieldName: otherField.slice(0, 100),
            fieldLocation: otherField.slice(0, 100),
            itemNumber: cleanItemNumber,
            itemName: cleanItemName,
            initialStock: 0,
            currentStock: 0,
            unitPrice,
            totalPrice: 0,
            qrCode: cleanQr,
            unit: cleanUnit,
            createdAt: now,
            updatedAt: now,
          })
        );
      });
    }

    return dirty;
  });

  return {
    id: newItemId,
    workspaceId: EiSeedDefaults.SHARED_WORKSPACE_ID,
    userId: uid,
    catalogItemId: resolvedCatId,
    fieldId: cleanFieldId,
    fieldName: cleanFieldName,
    fieldLocation: cleanFieldName,
    itemNumber: cleanItemNumber,
    itemName: cleanItemName,
    initialStock,
    currentStock: initialStock,
    unitPrice,
    totalPrice,
    qrCode: cleanQr,
    unit: cleanUnit,
  };
}

export interface ExcelImportStockRow {
  fieldName: string;
  itemNumber: string;
  itemName: string;
  initialStock: number;
  unitPrice: number;
  qrCode?: string;
  unit?: string;
}

export async function importInventoryDatabaseBatch(
  userId: string,
  params: {
    rows: ExcelImportStockRow[];
    syncToAllFields?: boolean;
    onProgress?: (progress: ImportBatchProgress) => void;
  }
): Promise<{ createdCount: number; updatedCount: number; createdFieldsCount: number }> {
  const uid = requireUserId(userId);
  const validRows = params.rows.filter(
    (r) => r.fieldName.trim() && r.itemNumber.trim() && r.itemName.trim()
  );
  if (validRows.length === 0) {
    throw new Error('Tidak ada baris valid (Field, Nomor Barang, Nama Barang) di file Excel.');
  }
  const syncToAllFields = params.syncToAllFields !== false;

  params.onProgress?.({
    phase: 'PREPARING',
    message: 'Menyiapkan Katalog Master & Field untuk Google Sheets...',
    percent: 25,
    processed: 0,
    total: validRows.length,
  });

  let createdCount = 0;
  let updatedCount = 0;
  let createdFieldsCount = 0;
  const now = nowIsoString();

  await mutateTabs((draft) => {
    const fieldByLower = new Map<string, { id: string; name: string }>();
    let maxSort = 0;
    draft.inventory_fields.forEach((f) => {
      const n = (f.name || '').trim();
      const s = parseNum(f.sortOrder, 0);
      if (s > maxSort) maxSort = s;
      if (n) fieldByLower.set(n.toLowerCase(), { id: f.id, name: n });
    });

    const catByLowerNum = new Map<string, RawSheetRow>();
    draft.inventory_catalog.forEach((c) => {
      const num = (c.itemNumber || '').trim().toLowerCase();
      if (num) catByLowerNum.set(num, c);
    });

    const itemByKey = new Map<string, number>();
    draft.inventory_items.forEach((item, idx) => {
      const fn = (item.fieldLocation || item.fieldName || '').trim().toLowerCase();
      const num = (item.itemNumber || '').trim().toLowerCase();
      if (fn && num) itemByKey.set(`${fn}::${num}`, idx);
    });

    const catalogTouches = new Map<string, { id: string; itemNumber: string; itemName: string; unit: string; unitPrice: number; qrCode: string }>();

    validRows.forEach((row) => {
      const cleanField = row.fieldName.trim().slice(0, 100);
      const lowerField = cleanField.toLowerCase();
      let fieldInfo = fieldByLower.get(lowerField);
      if (!fieldInfo) {
        maxSort += 1;
        const newFieldId = generateRecordId('fld');
        fieldInfo = { id: newFieldId, name: cleanField };
        fieldByLower.set(lowerField, fieldInfo);
        draft.inventory_fields.push(
          toSheetRow({
            id: newFieldId,
            workspaceId: EiSeedDefaults.SHARED_WORKSPACE_ID,
            userId: uid,
            name: cleanField,
            description: 'Ditambahkan otomatis dari Impor Excel',
            sortOrder: Math.min(1000, maxSort),
            createdAt: now,
            updatedAt: now,
          })
        );
        createdFieldsCount += 1;
      }

      const cleanNum = row.itemNumber.trim().slice(0, 80);
      const lowerNum = cleanNum.toLowerCase();
      const cleanName = row.itemName.trim().slice(0, 140);
      const cleanUnit = (row.unit || 'ea').trim().slice(0, 30) || 'ea';
      const unitPrice = Math.max(0, Number(row.unitPrice) || 0);
      const cleanQr = (row.qrCode || cleanNum).trim().slice(0, 200);
      const initialStock = Math.max(0, Number(row.initialStock) || 0);

      let catRow = catByLowerNum.get(lowerNum);
      if (!catRow) {
        const catId = generateRecordId('cat');
        catRow = toSheetRow({
          id: catId,
          workspaceId: EiSeedDefaults.SHARED_WORKSPACE_ID,
          userId: uid,
          itemNumber: cleanNum,
          itemName: cleanName,
          unit: cleanUnit,
          unitPrice,
          qrCode: cleanQr,
          createdAt: now,
          updatedAt: now,
        });
        draft.inventory_catalog.push(catRow);
        catByLowerNum.set(lowerNum, catRow);
      } else {
        catRow.itemName = cleanName;
        catRow.unit = cleanUnit;
        catRow.unitPrice = String(unitPrice);
        catRow.qrCode = cleanQr;
        catRow.updatedAt = now;
      }

      catalogTouches.set(lowerNum, {
        id: catRow.id,
        itemNumber: cleanNum,
        itemName: cleanName,
        unit: cleanUnit,
        unitPrice,
        qrCode: cleanQr,
      });

      const key = `${lowerField}::${lowerNum}`;
      const existingIdx = itemByKey.get(key);
      if (existingIdx !== undefined) {
        const existing = draft.inventory_items[existingIdx];
        const prevInit = parseNum(existing.initialStock, 0);
        const prevCur = existing.currentStock !== '' ? parseNum(existing.currentStock, prevInit) : prevInit;
        const delta = initialStock - prevInit;
        draft.inventory_items[existingIdx] = {
          ...existing,
          catalogItemId: catRow.id,
          fieldId: fieldInfo.id,
          fieldName: fieldInfo.name,
          fieldLocation: fieldInfo.name,
          itemNumber: cleanNum,
          itemName: cleanName,
          initialStock: String(initialStock),
          currentStock: String(prevCur + delta),
          unitPrice: String(unitPrice),
          totalPrice: String(initialStock * unitPrice),
          qrCode: cleanQr,
          unit: cleanUnit,
          updatedAt: now,
        };
        updatedCount += 1;
      } else {
        const newIdx = draft.inventory_items.length;
        draft.inventory_items.push(
          toSheetRow({
            id: generateRecordId('inv'),
            workspaceId: EiSeedDefaults.SHARED_WORKSPACE_ID,
            userId: uid,
            catalogItemId: catRow.id,
            fieldId: fieldInfo.id,
            fieldName: fieldInfo.name,
            fieldLocation: fieldInfo.name,
            itemNumber: cleanNum,
            itemName: cleanName,
            initialStock,
            currentStock: initialStock,
            unitPrice,
            totalPrice: initialStock * unitPrice,
            qrCode: cleanQr,
            unit: cleanUnit,
            createdAt: now,
            updatedAt: now,
          })
        );
        itemByKey.set(key, newIdx);
        createdCount += 1;
      }
    });

    if (syncToAllFields) {
      fieldByLower.forEach((fInfo, lowerField) => {
        catalogTouches.forEach((cat, lowerNum) => {
          const key = `${lowerField}::${lowerNum}`;
          if (itemByKey.has(key)) return;
          const newIdx = draft.inventory_items.length;
          draft.inventory_items.push(
            toSheetRow({
              id: generateRecordId('inv'),
              workspaceId: EiSeedDefaults.SHARED_WORKSPACE_ID,
              userId: uid,
              catalogItemId: cat.id,
              fieldId: fInfo.id,
              fieldName: fInfo.name,
              fieldLocation: fInfo.name,
              itemNumber: cat.itemNumber,
              itemName: cat.itemName,
              initialStock: 0,
              currentStock: 0,
              unitPrice: cat.unitPrice,
              totalPrice: 0,
              qrCode: cat.qrCode,
              unit: cat.unit,
              createdAt: now,
              updatedAt: now,
            })
          );
          itemByKey.set(key, newIdx);
          createdCount += 1;
        });
      });
    }

    params.onProgress?.({
      phase: 'WRITING',
      message: 'Menyimpan data inventory ke Google Sheets...',
      percent: 75,
      processed: validRows.length,
      total: validRows.length,
    });

    return ['inventory_fields', 'inventory_catalog', 'inventory_items'];
  });

  params.onProgress?.({
    phase: 'DONE',
    message: 'Impor Google Sheets selesai.',
    percent: 100,
    processed: validRows.length,
    total: validRows.length,
  });

  return { createdCount, updatedCount, createdFieldsCount };
}

export async function updateInventoryItem(
  userId: string,
  existingItem: InventoryItem,
  params: {
    fieldId: string;
    fieldName: string;
    itemNumber: string;
    itemName: string;
    initialStock: number;
    unitPrice: number;
    qrCode?: string;
    unit?: string;
  }
): Promise<void> {
  const uid = requireUserId(userId);
  if (!existingItem.id) throw new Error('ID Barang tidak valid.');

  const cleanFieldId = params.fieldId.trim().slice(0, 128) || existingItem.fieldId || 'general';
  const cleanFieldName = params.fieldName.trim().slice(0, 100);
  const cleanItemNumber = params.itemNumber.trim().slice(0, 80);
  const cleanItemName = params.itemName.trim().slice(0, 140);
  const initialStock = Math.max(0, Number(params.initialStock) || 0);
  const unitPrice = Math.max(0, Number(params.unitPrice) || 0);
  const cleanQr = (params.qrCode ?? existingItem.qrCode ?? cleanItemNumber).trim().slice(0, 200);
  const cleanUnit = (params.unit ?? existingItem.unit ?? 'ea').trim().slice(0, 30) || 'ea';
  if (!cleanFieldName) throw new Error('Field wajib dipilih.');
  if (!cleanItemNumber) throw new Error('Nomor Barang wajib diisi.');
  if (!cleanItemName) throw new Error('Nama Barang wajib diisi.');

  const now = nowIsoString();

  await mutateTabs((draft) => {
    let catalogItemId = existingItem.catalogItemId || '';
    const matchedCat =
      (catalogItemId && !catalogItemId.startsWith('legacy_cat_')
        ? draft.inventory_catalog.find((c) => c.id === catalogItemId)
        : undefined) ||
      draft.inventory_catalog.find(
        (c) => (c.itemNumber || '').trim().toLowerCase() === cleanItemNumber.toLowerCase()
      );

    if (matchedCat) {
      catalogItemId = matchedCat.id;
      matchedCat.itemNumber = cleanItemNumber;
      matchedCat.itemName = cleanItemName;
      matchedCat.unit = cleanUnit;
      matchedCat.unitPrice = String(unitPrice);
      matchedCat.qrCode = cleanQr;
      matchedCat.updatedAt = now;
    } else {
      catalogItemId = generateRecordId('cat');
      draft.inventory_catalog.push(
        toSheetRow({
          id: catalogItemId,
          workspaceId: EiSeedDefaults.SHARED_WORKSPACE_ID,
          userId: uid,
          itemNumber: cleanItemNumber,
          itemName: cleanItemName,
          unit: cleanUnit,
          unitPrice,
          qrCode: cleanQr,
          createdAt: now,
          updatedAt: now,
        })
      );
    }

    const prevCurrent =
      typeof existingItem.currentStock === 'number'
        ? existingItem.currentStock
        : existingItem.initialStock;
    const stockDelta = initialStock - (Number(existingItem.initialStock) || 0);
    const nextCurrentStock = prevCurrent + stockDelta;

    draft.inventory_items = draft.inventory_items.map((r) =>
      r.id === existingItem.id
        ? {
            ...r,
            catalogItemId,
            fieldId: cleanFieldId,
            fieldName: cleanFieldName,
            fieldLocation: cleanFieldName,
            itemNumber: cleanItemNumber,
            itemName: cleanItemName,
            initialStock: String(initialStock),
            currentStock: String(nextCurrentStock),
            unitPrice: String(unitPrice),
            totalPrice: String(initialStock * unitPrice),
            qrCode: cleanQr,
            unit: cleanUnit,
            updatedAt: now,
          }
        : r
    );

    return ['inventory_catalog', 'inventory_items'];
  });
}

export async function deleteInventoryItem(userId: string, itemId: string): Promise<void> {
  requireUserId(userId);
  if (!itemId) throw new Error('ID Barang tidak valid.');
  await mutateTab('inventory_items', (rows) => rows.filter((r) => r.id !== itemId));
}

/* ==================== INVENTORY TRANSACTIONS ==================== */

export async function addInventoryTransaction(
  userId: string,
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
    txDate?: string;
    dailyReportCode?: string;
    notes?: string;
  }
): Promise<void> {
  const uid = requireUserId(userId);
  const txType = normalizeTxType(params.txType);
  const quantity = Number(params.quantity) || 0;
  if (quantity <= 0) throw new Error('Jumlah barang harus lebih dari 0.');
  const unitPrice = Math.max(0, Number(params.unitPrice) || 0);
  const totalPrice = quantity * unitPrice;
  const cleanFieldIdInput = (params.fieldId || '').trim().slice(0, 128);
  const cleanFieldNameInput = (params.fieldName || '').trim().slice(0, 100);
  const cleanItemIdInput = (params.itemId || '').trim().slice(0, 128);
  const cleanItemNumber = (params.itemNumber || '').trim().slice(0, 80);
  const cleanItemName = (params.itemName || '').trim().slice(0, 140);
  const cleanDestination = (params.destination || '').trim().slice(0, 240);
  const cleanPic = (params.picName || '').trim().slice(0, 80) || 'Tim E&I';
  const cleanDate = formatDisplayDate(params.txDate || new Date()).slice(0, 40);
  if (!cleanItemNumber || !cleanItemName) throw new Error('Barang wajib dipilih.');

  const now = nowIsoString();
  await mutateTabs((draft) => {
    const matchedItem =
      (cleanItemIdInput
        ? draft.inventory_items.find((it) => it.id === cleanItemIdInput)
        : undefined) ||
      draft.inventory_items.find(
        (it) =>
          (it.itemNumber || '').trim().toLowerCase() === cleanItemNumber.toLowerCase() &&
          (!cleanFieldNameInput ||
            (it.fieldLocation || it.fieldName || '').trim().toLowerCase() ===
              cleanFieldNameInput.toLowerCase())
      );

    if (txType === 'OUT') {
      if (!matchedItem) {
        throw new Error(NEGATIVE_STOCK_ERROR_MESSAGE);
      }
      const available = computeAvailableStockInDraft(
        draft.inventory_items,
        draft.inventory_transactions,
        matchedItem.id
      );
      if (available - quantity < 0) {
        throw new Error(NEGATIVE_STOCK_ERROR_MESSAGE);
      }
    }

    const resolvedFieldName =
      cleanFieldNameInput ||
      (matchedItem?.fieldLocation || matchedItem?.fieldName || '').trim() ||
      'Medco Fariz';
    const matchedField = draft.inventory_fields.find(
      (f) => (f.name || '').trim().toLowerCase() === resolvedFieldName.toLowerCase()
    );
    const resolvedFieldId =
      cleanFieldIdInput || matchedItem?.fieldId || matchedField?.id || 'general';
    const resolvedItemId = matchedItem?.id || cleanItemIdInput || generateRecordId('inv');

    draft.inventory_transactions.push(
      toSheetRow({
        id: generateRecordId('tx'),
        workspaceId: EiSeedDefaults.SHARED_WORKSPACE_ID,
        userId: uid,
        txType,
        fieldId: resolvedFieldId,
        fieldName: resolvedFieldName,
        itemId: resolvedItemId,
        itemNumber: cleanItemNumber,
        itemName: cleanItemName,
        quantity,
        unitPrice,
        totalPrice,
        destination: cleanDestination,
        picName: cleanPic,
        txDate: cleanDate,
        dailyReportCode: params.dailyReportCode?.trim().slice(0, 30) || '',
        notes: params.notes?.trim().slice(0, 300) || '',
        createdAt: now,
        updatedAt: now,
      })
    );
    draft.inventory_items = recomputeCurrentStocksInDraft(
      draft.inventory_items,
      draft.inventory_transactions,
      new Set([resolvedItemId])
    );
    return ['inventory_transactions', 'inventory_items'];
  });
}

export interface BatchTransactionLineInput {
  itemId?: string;
  itemNumber: string;
  itemName: string;
  quantity: number;
  unit?: string;
  unitPrice?: number;
  qrCode?: string;
}

export async function addInventoryTransactionsBatch(
  userId: string,
  params: {
    txType: 'IN' | 'OUT';
    fieldId?: string;
    fieldName: string;
    destination: string;
    picName: string;
    txDate?: string;
    notes?: string;
    lines: BatchTransactionLineInput[];
  }
): Promise<{ createdCount: number }> {
  const uid = requireUserId(userId);
  const txType = normalizeTxType(params.txType);
  const cleanFieldName = (params.fieldName || '').trim().slice(0, 100);
  if (!cleanFieldName) throw new Error('Penempatan Kerja / Field wajib dipilih.');

  const validLines = params.lines.filter(
    (l) => l.itemNumber.trim() && l.itemName.trim() && Number(l.quantity) > 0
  );
  if (validLines.length === 0) {
    throw new Error('Tambahkan minimal 1 barang dengan jumlah lebih dari 0.');
  }

  const cleanDestination = (params.destination || '').trim().slice(0, 240);
  if (txType === 'OUT' && !cleanDestination) {
    throw new Error('Pilih minimal 1 Tujuan Pemakaian (MP).');
  }
  const cleanPic = (params.picName || '').trim().slice(0, 80) || 'Tim E&I';
  const cleanDate = formatDisplayDate(params.txDate || new Date()).slice(0, 40);
  const cleanNotes = (params.notes || '').trim().slice(0, 300);
  const now = nowIsoString();

  await mutateTabs((draft) => {
    const dirty = new Set<'inventory_fields' | 'inventory_catalog' | 'inventory_items' | 'inventory_transactions'>([
      'inventory_transactions',
      'inventory_items',
    ]);

    let matchedField = draft.inventory_fields.find(
      (f) => (f.name || '').trim().toLowerCase() === cleanFieldName.toLowerCase()
    );
    if (!matchedField) {
      const newFieldId = (params.fieldId || '').trim() || generateRecordId('fld');
      matchedField = toSheetRow({
        id: newFieldId,
        workspaceId: EiSeedDefaults.SHARED_WORKSPACE_ID,
        userId: uid,
        name: cleanFieldName,
        description: `Field ${cleanFieldName}`,
        sortOrder: draft.inventory_fields.length + 1,
        createdAt: now,
        updatedAt: now,
      });
      draft.inventory_fields.push(matchedField);
      dirty.add('inventory_fields');
    }

    const fieldId = (params.fieldId || '').trim() || matchedField.id;
    const affectedItemIds = new Set<string>();
    const pendingDeltaByItemId = new Map<string, number>();

    for (const line of validLines) {
      const cleanNum = line.itemNumber.trim().slice(0, 80);
      const cleanName = line.itemName.trim().slice(0, 140);
      const qty = Math.max(0, Number(line.quantity) || 0);
      const cleanUnit = (line.unit || 'ea').trim().slice(0, 30) || 'ea';
      const cleanQr = (line.qrCode || cleanNum).trim().slice(0, 200);

      let matchedItem =
        (line.itemId ? draft.inventory_items.find((it) => it.id === line.itemId) : undefined) ||
        draft.inventory_items.find(
          (it) =>
            (it.fieldLocation || it.fieldName || '').trim().toLowerCase() ===
              cleanFieldName.toLowerCase() &&
            (it.itemNumber || '').trim().toLowerCase() === cleanNum.toLowerCase()
        );

      if (txType === 'OUT') {
        if (!matchedItem) {
          throw new Error(NEGATIVE_STOCK_ERROR_MESSAGE);
        }
        const baseAvailable = computeAvailableStockInDraft(
          draft.inventory_items,
          draft.inventory_transactions,
          matchedItem.id
        );
        const prevPending = pendingDeltaByItemId.get(matchedItem.id) ?? 0;
        if (baseAvailable + prevPending - qty < 0) {
          throw new Error(NEGATIVE_STOCK_ERROR_MESSAGE);
        }
        pendingDeltaByItemId.set(matchedItem.id, prevPending - qty);
      } else if (!matchedItem) {
        let matchedCat = draft.inventory_catalog.find(
          (c) => (c.itemNumber || '').trim().toLowerCase() === cleanNum.toLowerCase()
        );
        const unitPrice = Math.max(0, Number(line.unitPrice) || 0);
        if (!matchedCat) {
          matchedCat = toSheetRow({
            id: generateRecordId('cat'),
            workspaceId: EiSeedDefaults.SHARED_WORKSPACE_ID,
            userId: uid,
            itemNumber: cleanNum,
            itemName: cleanName,
            unit: cleanUnit,
            unitPrice,
            qrCode: cleanQr,
            createdAt: now,
            updatedAt: now,
          });
          draft.inventory_catalog.push(matchedCat);
          dirty.add('inventory_catalog');
        }
        matchedItem = toSheetRow({
          id: generateRecordId('inv'),
          workspaceId: EiSeedDefaults.SHARED_WORKSPACE_ID,
          userId: uid,
          catalogItemId: matchedCat.id,
          fieldId,
          fieldName: cleanFieldName,
          fieldLocation: cleanFieldName,
          itemNumber: cleanNum,
          itemName: matchedCat.itemName || cleanName,
          initialStock: 0,
          currentStock: 0,
          unitPrice: unitPrice > 0 ? unitPrice : parseNum(matchedCat.unitPrice, 0),
          totalPrice: 0,
          qrCode: matchedCat.qrCode || cleanQr,
          unit: matchedCat.unit || cleanUnit,
          createdAt: now,
          updatedAt: now,
        });
        draft.inventory_items.push(matchedItem);
      }

      const unitPrice =
        Number(line.unitPrice) > 0
          ? Number(line.unitPrice)
          : parseNum(matchedItem.unitPrice, 0);
      const totalPrice = qty * unitPrice;

      draft.inventory_transactions.push(
        toSheetRow({
          id: generateRecordId('tx'),
          workspaceId: EiSeedDefaults.SHARED_WORKSPACE_ID,
          userId: uid,
          txType,
          fieldId: matchedItem.fieldId || fieldId,
          fieldName: (matchedItem.fieldLocation || matchedItem.fieldName || cleanFieldName).trim(),
          itemId: matchedItem.id,
          itemNumber: cleanNum,
          itemName: matchedItem.itemName || cleanName,
          quantity: qty,
          unitPrice,
          totalPrice,
          destination: cleanDestination || (txType === 'IN' ? 'Warehouse Pusat' : ''),
          picName: cleanPic,
          txDate: cleanDate,
          dailyReportCode: '',
          notes: cleanNotes,
          createdAt: now,
          updatedAt: now,
        })
      );
      affectedItemIds.add(matchedItem.id);
    }

    draft.inventory_items = recomputeCurrentStocksInDraft(
      draft.inventory_items,
      draft.inventory_transactions,
      affectedItemIds
    );
    return Array.from(dirty);
  });

  return { createdCount: validLines.length };
}

export async function updateInventoryTransaction(
  userId: string,
  existingTx: InventoryTransaction,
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
    dailyReportCode?: string;
    notes?: string;
  }
): Promise<void> {
  requireUserId(userId);
  if (!existingTx.id) throw new Error('ID transaksi tidak valid.');
  const txType = normalizeTxType(params.txType);
  const quantity = Number(params.quantity) || 0;
  if (quantity <= 0) throw new Error('Jumlah barang harus lebih dari 0.');
  const unitPrice = Math.max(0, Number(params.unitPrice) || 0);
  const totalPrice = quantity * unitPrice;
  const cleanItemId = (params.itemId || '').trim().slice(0, 128);
  const cleanDate = formatDisplayDate(params.txDate || new Date()).slice(0, 40);
  const now = nowIsoString();

  await mutateTabs((draft) => {
    if (txType === 'OUT') {
      const available = computeAvailableStockInDraft(
        draft.inventory_items,
        draft.inventory_transactions,
        cleanItemId,
        existingTx.id
      );
      if (available - quantity < 0) {
        throw new Error(NEGATIVE_STOCK_ERROR_MESSAGE);
      }
    }

    draft.inventory_transactions = draft.inventory_transactions.map((t) =>
      t.id === existingTx.id
        ? {
            ...t,
            txType,
            fieldId: (params.fieldId || '').trim().slice(0, 128),
            fieldName: (params.fieldName || '').trim().slice(0, 100),
            itemId: cleanItemId,
            itemNumber: (params.itemNumber || '').trim().slice(0, 80),
            itemName: (params.itemName || '').trim().slice(0, 140),
            quantity: String(quantity),
            unitPrice: String(unitPrice),
            totalPrice: String(totalPrice),
            destination: (params.destination || '').trim().slice(0, 240),
            picName: (params.picName || '').trim().slice(0, 80) || 'Tim E&I',
            txDate: cleanDate,
            dailyReportCode: (params.dailyReportCode ?? existingTx.dailyReportCode ?? '').trim().slice(0, 30),
            notes: (params.notes ?? existingTx.notes ?? '').trim().slice(0, 300),
            updatedAt: now,
          }
        : t
    );

    const affected = new Set([cleanItemId]);
    if (existingTx.itemId) affected.add(existingTx.itemId);
    draft.inventory_items = recomputeCurrentStocksInDraft(
      draft.inventory_items,
      draft.inventory_transactions,
      affected
    );
    return ['inventory_transactions', 'inventory_items'];
  });
}

export async function deleteInventoryTransaction(userId: string, txId: string): Promise<void> {
  requireUserId(userId);
  if (!txId) throw new Error('ID transaksi tidak valid.');

  await mutateTabs((draft) => {
    const target = draft.inventory_transactions.find((t) => t.id === txId);
    const affectedItemId = target?.itemId || '';
    draft.inventory_transactions = draft.inventory_transactions.filter((t) => t.id !== txId);
    if (affectedItemId) {
      draft.inventory_items = recomputeCurrentStocksInDraft(
        draft.inventory_items,
        draft.inventory_transactions,
        new Set([affectedItemId])
      );
      return ['inventory_transactions', 'inventory_items'];
    }
    return ['inventory_transactions'];
  });
}

export interface ExcelImportTransactionRow {
  fieldName: string;
  itemNumber: string;
  itemName: string;
  quantity: number;
  unitPrice: number;
  destination: string;
  picName: string;
  txDate: string;
  dailyReportCode?: string;
  notes?: string;
  unit?: string;
}

export async function importInventoryTransactionsBatch(
  userId: string,
  params: {
    txType: 'IN' | 'OUT';
    rows: ExcelImportTransactionRow[];
    defaultPicName: string;
    restrictedPlacement?: string | null;
    onProgress?: (progress: ImportBatchProgress) => void;
  }
): Promise<{
  createdTxCount: number;
  createdItemsCount: number;
  createdFieldsCount: number;
  skippedCount: number;
}> {
  const uid = requireUserId(userId);
  const restricted = params.restrictedPlacement?.trim() || null;

  const normalizedInput = params.rows.map((r) => ({
    ...r,
    fieldName: (r.fieldName || restricted || 'Medco Fariz').trim(),
    itemNumber: (r.itemNumber || '').trim(),
    itemName: (r.itemName || '').trim(),
    quantity: Number(r.quantity) || 0,
    unitPrice: Math.max(0, Number(r.unitPrice) || 0),
    destination: (r.destination || '').trim(),
    picName: (r.picName || '').trim(),
    txDate: (r.txDate || '').trim(),
    dailyReportCode: (r.dailyReportCode || '').trim(),
    notes: (r.notes || '').trim(),
    unit: (r.unit || '').trim(),
  }));

  const validRows = normalizedInput.filter((r) => {
    if (!r.fieldName || !r.itemNumber || !r.itemName || r.quantity <= 0) return false;
    if (restricted && r.fieldName.toLowerCase() !== restricted.toLowerCase()) return false;
    return true;
  });

  const skippedCount = normalizedInput.length - validRows.length;
  if (validRows.length === 0) {
    if (restricted) {
      throw new Error(
        `Tidak ada baris valid untuk penempatan "${restricted}". Pastikan kolom Field sesuai dan Jumlah > 0.`
      );
    }
    throw new Error(
      'Tidak ada baris transaksi valid (Field, Nomor Barang, Nama Barang, dan Jumlah > 0) di file Excel.'
    );
  }

  params.onProgress?.({
    phase: 'PREPARING',
    message: 'Mempersiapkan data transaksi untuk Google Sheets...',
    percent: 25,
    processed: 0,
    total: validRows.length,
  });

  let createdTxCount = 0;
  let createdItemsCount = 0;
  let createdFieldsCount = 0;
  const now = nowIsoString();

  await mutateTabs((draft) => {
    const fieldByLower = new Map<string, { id: string; name: string }>();
    let maxSort = 0;
    draft.inventory_fields.forEach((f) => {
      const name = (f.name || '').trim();
      const s = parseNum(f.sortOrder, 0);
      if (s > maxSort) maxSort = s;
      if (name) fieldByLower.set(name.toLowerCase(), { id: f.id, name });
    });

    const catByLower = new Map<string, RawSheetRow>();
    draft.inventory_catalog.forEach((c) => {
      const num = (c.itemNumber || '').trim().toLowerCase();
      if (num) catByLower.set(num, c);
    });

    const itemByKey = new Map<string, RawSheetRow>();
    draft.inventory_items.forEach((i) => {
      const fn = (i.fieldLocation || i.fieldName || '').trim().toLowerCase();
      const num = (i.itemNumber || '').trim().toLowerCase();
      if (fn && num) itemByKey.set(`${fn}::${num}`, i);
    });

    const affectedItemIds = new Set<string>();
    const pendingDeltaByItemId = new Map<string, number>();

    validRows.forEach((row) => {
      const cleanField = row.fieldName.slice(0, 100);
      const lowerField = cleanField.toLowerCase();
      let fieldInfo = fieldByLower.get(lowerField);
      if (!fieldInfo) {
        maxSort += 1;
        const newFieldId = generateRecordId('fld');
        fieldInfo = { id: newFieldId, name: cleanField };
        fieldByLower.set(lowerField, fieldInfo);
        draft.inventory_fields.push(
          toSheetRow({
            id: newFieldId,
            workspaceId: EiSeedDefaults.SHARED_WORKSPACE_ID,
            userId: uid,
            name: cleanField,
            description: 'Ditambahkan otomatis dari Impor Excel',
            sortOrder: Math.min(1000, maxSort),
            createdAt: now,
            updatedAt: now,
          })
        );
        createdFieldsCount += 1;
      }

      const cleanNum = row.itemNumber.slice(0, 80);
      const lowerNum = cleanNum.toLowerCase();
      const cleanName = row.itemName.slice(0, 140);
      const cleanUnit = (row.unit || 'ea').slice(0, 30) || 'ea';

      let catRow = catByLower.get(lowerNum);
      if (!catRow && params.txType !== 'OUT') {
        const catId = generateRecordId('cat');
        catRow = toSheetRow({
          id: catId,
          workspaceId: EiSeedDefaults.SHARED_WORKSPACE_ID,
          userId: uid,
          itemNumber: cleanNum,
          itemName: cleanName,
          unit: cleanUnit,
          unitPrice: row.unitPrice,
          qrCode: cleanNum,
          createdAt: now,
          updatedAt: now,
        });
        draft.inventory_catalog.push(catRow);
        catByLower.set(lowerNum, catRow);
      }

      const key = `${lowerField}::${lowerNum}`;
      let itemRow = itemByKey.get(key);
      if (params.txType === 'OUT') {
        if (!itemRow) {
          throw new Error(NEGATIVE_STOCK_ERROR_MESSAGE);
        }
        const baseAvailable = computeAvailableStockInDraft(
          draft.inventory_items,
          draft.inventory_transactions,
          itemRow.id
        );
        const prevPending = pendingDeltaByItemId.get(itemRow.id) ?? 0;
        if (baseAvailable + prevPending - row.quantity < 0) {
          throw new Error(NEGATIVE_STOCK_ERROR_MESSAGE);
        }
        pendingDeltaByItemId.set(itemRow.id, prevPending - row.quantity);
      } else if (!itemRow) {
        const newItemId = generateRecordId('inv');
        const resolvedUnitPrice = row.unitPrice > 0 ? row.unitPrice : parseNum(catRow?.unitPrice, 0);
        itemRow = toSheetRow({
          id: newItemId,
          workspaceId: EiSeedDefaults.SHARED_WORKSPACE_ID,
          userId: uid,
          catalogItemId: catRow?.id || '',
          fieldId: fieldInfo.id,
          fieldName: fieldInfo.name,
          fieldLocation: fieldInfo.name,
          itemNumber: cleanNum,
          itemName: catRow?.itemName || cleanName,
          initialStock: 0,
          currentStock: 0,
          unitPrice: resolvedUnitPrice,
          totalPrice: 0,
          qrCode: catRow?.qrCode || cleanNum,
          unit: catRow?.unit || cleanUnit,
          createdAt: now,
          updatedAt: now,
        });
        draft.inventory_items.push(itemRow);
        itemByKey.set(key, itemRow);
        createdItemsCount += 1;
      }

      const unitPrice = row.unitPrice > 0 ? row.unitPrice : parseNum(itemRow!.unitPrice, 0);
      const totalPrice = row.quantity * unitPrice;

      draft.inventory_transactions.push(
        toSheetRow({
          id: generateRecordId('tx'),
          workspaceId: EiSeedDefaults.SHARED_WORKSPACE_ID,
          userId: uid,
          txType: params.txType,
          fieldId: fieldInfo.id,
          fieldName: fieldInfo.name,
          itemId: itemRow!.id,
          itemNumber: cleanNum,
          itemName: itemRow!.itemName || cleanName,
          quantity: row.quantity,
          unitPrice,
          totalPrice,
          destination: (row.destination || '-').slice(0, 240),
          picName: (row.picName || params.defaultPicName || 'Tim E&I').slice(0, 80),
          txDate: formatDisplayDate(row.txDate || formatIndonesianDate(new Date())).slice(0, 40),
          dailyReportCode: row.dailyReportCode?.slice(0, 30) || '',
          notes: row.notes?.slice(0, 300) || '',
          createdAt: now,
          updatedAt: now,
        })
      );
      affectedItemIds.add(itemRow!.id);
      createdTxCount += 1;
    });

    draft.inventory_items = recomputeCurrentStocksInDraft(
      draft.inventory_items,
      draft.inventory_transactions,
      affectedItemIds
    );

    params.onProgress?.({
      phase: 'WRITING',
      message: 'Menyimpan transaksi ke Google Sheets...',
      percent: 75,
      processed: validRows.length,
      total: validRows.length,
    });

    return ['inventory_fields', 'inventory_catalog', 'inventory_items', 'inventory_transactions'];
  });

  params.onProgress?.({
    phase: 'DONE',
    message: 'Impor transaksi ke Google Sheets selesai.',
    percent: 100,
    processed: validRows.length,
    total: validRows.length,
  });

  return { createdTxCount, createdItemsCount, createdFieldsCount, skippedCount };
}
