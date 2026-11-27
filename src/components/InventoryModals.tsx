import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  Download,
  Edit3,
  FileSpreadsheet,
  Package,
  Plus,
  QrCode,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  computeInventoryStockSummaries,
  formatIndonesianDate,
  formatRupiah,
  type InventoryCatalogItem,
  type InventoryDestination,
  type InventoryField,
  type InventoryItem,
  type InventoryTransaction,
} from '../models/eiModels';
import type {
  ExcelImportStockRow,
  ExcelImportTransactionRow,
  ImportBatchProgress,
} from '../services/inventoryService';
import { parseInventoryDatabaseExcel, parseInventoryTransactionsExcel } from '../utils/reportExporter';
import { QrScannerModal } from './QrScannerModal';

/* ---------------- Field Modal (+ Tambah & Edit Field) ---------------- */

interface InventoryFieldModalProps {
  existingField?: InventoryField | null;
  canEdit: boolean;
  onSave: (params: { name: string; description: string }) => Promise<void>;
  onDelete?: (field: InventoryField) => Promise<void>;
  onClose: () => void;
}

export const InventoryFieldModal: React.FC<InventoryFieldModalProps> = ({
  existingField,
  canEdit,
  onSave,
  onDelete,
  onClose,
}) => {
  const [name, setName] = useState(existingField?.name ?? '');
  const [description, setDescription] = useState(existingField?.description ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Nama Field wajib diisi (contoh: Medco Fariz).');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave({ name: name.trim(), description: description.trim() });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan Field.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-extrabold text-[#162742]">
              {existingField ? 'Edit Penempatan / Field' : 'Tambah Penempatan / Field'}
            </h3>
            <p className="text-[11px] text-slate-500">
              Terintegrasi satu kesatuan dengan Penempatan Kerja Halaman Tim.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              Nama Penempatan / Field *
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Medco Fariz / Medco Soka"
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-medium text-[#162742] outline-none focus:border-[#1554B5]"
              required
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">Keterangan Field</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Contoh: Gudang Spare Part Field Medco Fariz"
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-medium text-[#162742] outline-none focus:border-[#1554B5]"
            />
          </div>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
              {error}
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-2">
            {existingField && canEdit && onDelete ? (
              <button
                type="button"
                disabled={saving}
                onClick={async () => {
                  setSaving(true);
                  try {
                    await onDelete(existingField);
                    onClose();
                  } catch (err) {
                    setError(err instanceof Error ? err.message : 'Gagal menghapus field.');
                    setSaving(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700 hover:bg-red-100"
              >
                <Trash2 className="h-4 w-4" />
                <span>Hapus</span>
              </button>
            ) : (
              <div />
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-[#1554B5] px-4 py-2 text-xs font-bold text-white hover:bg-[#124596] disabled:opacity-50"
              >
                {saving ? 'Menyimpan...' : existingField ? 'Simpan Perubahan' : 'Tambah Field'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

/* ---------------- Destination Modal (MP 7117, MP 7111, MP 7118, + Tambah & Edit) ---------------- */

interface InventoryDestinationModalProps {
  destinations: InventoryDestination[];
  canEdit: boolean;
  onAdd: (params: { name: string; description: string }) => Promise<InventoryDestination>;
  onUpdate: (existing: InventoryDestination, params: { name: string; description: string }) => Promise<void>;
  onDelete: (destId: string) => Promise<void>;
  onClose: () => void;
}

export const InventoryDestinationModal: React.FC<InventoryDestinationModalProps> = ({
  destinations,
  canEdit,
  onAdd,
  onUpdate,
  onDelete,
  onClose,
}) => {
  const [editing, setEditing] = useState<InventoryDestination | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const startEdit = (dest: InventoryDestination) => {
    setEditing(dest);
    setName(dest.name);
    setDescription(dest.description);
    setError(null);
  };

  const resetForm = () => {
    setEditing(null);
    setName('');
    setDescription('');
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Nama tujuan wajib diisi (contoh: MP 7117).');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      if (editing) {
        await onUpdate(editing, { name: name.trim(), description: description.trim() });
      } else {
        await onAdd({ name: name.trim(), description: description.trim() });
      }
      resetForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan tujuan.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-extrabold text-[#162742]">Daftar Tujuan Pemakaian Barang</h3>
            <p className="text-xs text-slate-500">Contoh: MP 7117, MP 7111, MP 7118 (Dropdown Aktivitas & Out)</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
          <div className="text-xs font-extrabold text-[#1554B5]">
            {editing ? `Edit Tujuan: ${editing.name}` : '+ Tambah Tujuan Baru'}
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Kode / Nama (cth: MP 7119)"
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[#162742] outline-none focus:border-[#1554B5]"
              required
            />
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Keterangan lokasi / unit (opsional)"
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#162742] outline-none focus:border-[#1554B5]"
            />
          </div>
          {error && <p className="text-xs font-semibold text-red-600">{error}</p>}
          <div className="flex justify-end gap-2">
            {editing && (
              <button
                type="button"
                onClick={resetForm}
                className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-600"
              >
                Batal Edit
              </button>
            )}
            <button
              type="submit"
              disabled={saving || (Boolean(editing) && !canEdit)}
              className="inline-flex items-center gap-1 rounded-xl bg-[#1554B5] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#124596] disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{editing ? 'Simpan Perubahan' : 'Tambah Tujuan'}</span>
            </button>
          </div>
        </form>

        <div className="mt-4 divide-y divide-slate-100 rounded-xl border border-slate-200">
          {destinations.length === 0 ? (
            <div className="p-4 text-center text-xs text-slate-400">Belum ada daftar tujuan pemakaian.</div>
          ) : (
            destinations.map((dest) => (
              <div key={dest.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                <div>
                  <div className="text-sm font-bold text-[#162742]">{dest.name}</div>
                  {dest.description && <div className="text-[11px] text-slate-500">{dest.description}</div>}
                </div>
                {canEdit && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => startEdit(dest)}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-blue-50 hover:text-[#1554B5]"
                      title="Edit Tujuan"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDelete(dest.id)}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600"
                      title="Hapus Tujuan"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

/* ---------------- Stock Item Modal (+ Tambah Stock + QR Code) ---------------- */

interface InventoryItemModalProps {
  fields: InventoryField[];
  existingItem?: InventoryItem | null;
  defaultFieldName?: string;
  prefillItemNumber?: string;
  prefillQrCode?: string;
  canEdit: boolean;
  onSave: (params: {
    fieldId: string;
    fieldName: string;
    itemNumber: string;
    itemName: string;
    initialStock: number;
    unitPrice: number;
    qrCode: string;
    unit: string;
  }) => Promise<void>;
  onDelete?: (item: InventoryItem) => Promise<void>;
  onClose: () => void;
}

export const InventoryItemModal: React.FC<InventoryItemModalProps> = ({
  fields,
  existingItem,
  defaultFieldName,
  prefillItemNumber,
  prefillQrCode,
  canEdit,
  onSave,
  onDelete,
  onClose,
}) => {
  const initialField =
    fields.find((f) => f.id === existingItem?.fieldId || f.name === existingItem?.fieldName) ??
    fields.find((f) => f.name === defaultFieldName) ??
    fields[0];

  const [selectedFieldName, setSelectedFieldName] = useState(
    existingItem?.fieldName ?? initialField?.name ?? fields[0]?.name ?? 'Medco Fariz'
  );
  const [itemNumber, setItemNumber] = useState(existingItem?.itemNumber ?? prefillItemNumber ?? '');
  const [itemName, setItemName] = useState(existingItem?.itemName ?? '');
  const [initialStock, setInitialStock] = useState(
    existingItem ? String(existingItem.initialStock) : '0'
  );
  const [unit, setUnit] = useState(existingItem?.unit ?? 'ea');
  const [unitPrice, setUnitPrice] = useState(
    existingItem ? String(existingItem.unitPrice) : '0'
  );
  const [qrCode, setQrCode] = useState(existingItem?.qrCode ?? prefillQrCode ?? '');
  const [qrPreviewUrl, setQrPreviewUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const qtyNum = Math.max(0, Number(initialStock) || 0);
  const priceNum = Math.max(0, Number(unitPrice) || 0);
  const totalHarga = qtyNum * priceNum;
  const effectiveQr = (qrCode || itemNumber).trim();

  useEffect(() => {
    if (!effectiveQr) {
      setQrPreviewUrl('');
      return;
    }
    let active = true;
    QRCode.toDataURL(effectiveQr, { width: 140, margin: 1 })
      .then((url) => {
        if (active) setQrPreviewUrl(url);
      })
      .catch(() => {
        if (active) setQrPreviewUrl('');
      });
    return () => {
      active = false;
    };
  }, [effectiveQr]);

  const generateQrCode = () => {
    const cleanNum = itemNumber.trim().replace(/\s+/g, '-').toUpperCase();
    const prefix = selectedFieldName.replace(/[^A-Za-z0-9]/g, '').slice(0, 4).toUpperCase() || 'INV';
    const rand = Math.floor(1000 + Math.random() * 9000);
    setQrCode(cleanNum ? `${prefix}-${cleanNum}` : `${prefix}-${rand}`);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFieldName.trim()) {
      setError('Field wajib dipilih.');
      return;
    }
    if (!itemNumber.trim()) {
      setError('Nomor Barang wajib diisi.');
      return;
    }
    if (!itemName.trim()) {
      setError('Nama Barang wajib diisi.');
      return;
    }

    const matchedField = fields.find((f) => f.name === selectedFieldName);
    setSaving(true);
    setError(null);
    try {
      await onSave({
        fieldId: matchedField?.id ?? existingItem?.fieldId ?? 'general',
        fieldName: selectedFieldName.trim(),
        itemNumber: itemNumber.trim(),
        itemName: itemName.trim(),
        initialStock: qtyNum,
        unitPrice: priceNum,
        qrCode: effectiveQr,
        unit: unit.trim() || 'ea',
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan data stock.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
      <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EEF5FF] text-[#1554B5]">
              <Package className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-[#162742]">
                {existingItem ? 'Edit Stock Barang' : 'Tambah Stock Inventory'}
              </h3>
              <p className="text-xs text-slate-500">Nomor Barang, Nama Barang, Jumlah, Harga, &amp; QR Code</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          {!existingItem && (
            <div className="rounded-xl border border-blue-200 bg-[#EEF5FF] px-3 py-2 text-[11px] font-semibold text-[#1554B5]">
              Barang baru otomatis muncul juga di semua Field yang ada &amp; Field baru (Nomor, Nama, Harga &amp; QR sama; stock Field lain = 0).
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              Field / Penempatan Kerja *
            </label>
            <select
              value={selectedFieldName}
              onChange={(e) => setSelectedFieldName(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-[#162742] outline-none focus:border-[#1554B5]"
            >
              {fields.map((f) => (
                <option key={f.id} value={f.name}>
                  {f.name}
                </option>
              ))}
              {fields.length === 0 && <option value="Medco Fariz">Medco Fariz</option>}
            </select>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Nomor Barang *</label>
              <input
                type="text"
                value={itemNumber}
                onChange={(e) => setItemNumber(e.target.value)}
                placeholder="Contoh: 100234 / SP-001"
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 font-mono text-sm font-semibold text-[#162742] outline-none focus:border-[#1554B5]"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Nama Barang *</label>
              <input
                type="text"
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                placeholder="Contoh: Pressure Transmitter 4-20mA"
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-semibold text-[#162742] outline-none focus:border-[#1554B5]"
                required
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Jumlah Stock *</label>
              <input
                type="number"
                min={0}
                step="any"
                value={initialStock}
                onChange={(e) => setInitialStock(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-bold text-[#162742] outline-none focus:border-[#1554B5]"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Satuan</label>
              <input
                type="text"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="ea / Pcs / Unit / Roll"
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-medium text-[#162742] outline-none focus:border-[#1554B5]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Harga per Unit (Rp) *</label>
              <input
                type="number"
                min={0}
                step="any"
                value={unitPrice}
                onChange={(e) => setUnitPrice(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-bold text-[#162742] outline-none focus:border-[#1554B5]"
                required
              />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5">
            <span className="text-xs font-bold text-emerald-800">Harga Total (Jumlah × Harga/Unit)</span>
            <span className="text-sm font-extrabold text-emerald-700">{formatRupiah(totalHarga)}</span>
          </div>

          {/* QR Code section */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="flex items-center gap-1.5 text-xs font-bold text-[#162742]">
                <QrCode className="h-4 w-4 text-[#1554B5]" />
                <span>Tambah / Kode QR Code Barang</span>
              </label>
              <button
                type="button"
                onClick={generateQrCode}
                className="inline-flex items-center gap-1 rounded-lg border border-[#BFD5F8] bg-[#EEF5FF] px-2.5 py-1 text-[11px] font-bold text-[#1554B5] hover:bg-[#DDEAFF]"
              >
                <QrCode className="h-3.5 w-3.5" />
                <span>Generate QR Otomatis</span>
              </button>
            </div>
            <div className="mt-2.5 flex items-center gap-3">
              <input
                type="text"
                value={qrCode}
                onChange={(e) => setQrCode(e.target.value)}
                placeholder="Isi kode QR atau kosongkan untuk ikut Nomor Barang"
                className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-xs font-semibold text-[#162742] outline-none focus:border-[#1554B5]"
              />
              {qrPreviewUrl && (
                <img
                  src={qrPreviewUrl}
                  alt="Preview QR"
                  className="h-14 w-14 shrink-0 rounded-lg border border-slate-200 bg-white p-1"
                />
              )}
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
              {error}
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-2">
            {existingItem && canEdit && onDelete ? (
              <button
                type="button"
                disabled={saving}
                onClick={async () => {
                  setSaving(true);
                  try {
                    await onDelete(existingItem);
                    onClose();
                  } catch (err) {
                    setError(err instanceof Error ? err.message : 'Gagal menghapus barang.');
                    setSaving(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700 hover:bg-red-100"
              >
                <Trash2 className="h-4 w-4" />
                <span>Hapus</span>
              </button>
            ) : (
              <div />
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-[#1554B5] px-4 py-2 text-xs font-bold text-white hover:bg-[#124596] disabled:opacity-50"
              >
                {saving ? 'Menyimpan...' : existingItem ? 'Simpan Perubahan' : 'Simpan Stock'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

/* ---------------- Transaction Modal (IN / OUT) ---------------- */

const IN_SOURCE_PRESETS = [
  'Warehouse Pusat',
  'Vendor / Supplier',
  'Purchase Order (PO)',
  'Retur Lapangan',
  'Transfer Antar Field',
];

interface InventoryTransactionModalProps {
  txType: 'IN' | 'OUT';
  fields: InventoryField[];
  items: InventoryItem[];
  transactions: InventoryTransaction[];
  destinations: InventoryDestination[];
  defaultPicName: string;
  existingTx?: InventoryTransaction | null;
  preselectedItemId?: string;
  prefillItemNumber?: string;
  canEdit: boolean;
  canManageDestinations?: boolean;
  onCreateManualItem: (params: {
    fieldId: string;
    fieldName: string;
    itemNumber: string;
    itemName: string;
    initialStock: number;
    unitPrice: number;
    qrCode: string;
    unit: string;
  }) => Promise<InventoryItem>;
  onAddDestination: (params: { name: string; description: string }) => Promise<InventoryDestination>;
  onOpenManageDestinations: () => void;
  onSave: (params: {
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
  onDelete?: (tx: InventoryTransaction) => Promise<void>;
  onClose: () => void;
}

export const InventoryTransactionModal: React.FC<InventoryTransactionModalProps> = ({
  txType,
  fields,
  items,
  transactions,
  destinations,
  defaultPicName,
  existingTx,
  preselectedItemId,
  prefillItemNumber,
  canEdit,
  canManageDestinations = false,
  onCreateManualItem,
  onAddDestination,
  onOpenManageDestinations,
  onSave,
  onDelete,
  onClose,
}) => {
  const summaries = useMemo(
    () => computeInventoryStockSummaries(items, transactions),
    [items, transactions]
  );

  const initialMatchedItem = useMemo(() => {
    if (existingTx?.itemId) {
      return items.find((i) => i.id === existingTx.itemId) ?? null;
    }
    if (preselectedItemId) {
      return items.find((i) => i.id === preselectedItemId) ?? null;
    }
    return null;
  }, [existingTx, preselectedItemId, items]);

  const [selectedItemId, setSelectedItemId] = useState(
    existingTx?.itemId ?? initialMatchedItem?.id ?? ''
  );
  const [searchTerm, setSearchTerm] = useState(
    existingTx
      ? `${existingTx.itemNumber} - ${existingTx.itemName}`
      : initialMatchedItem
        ? `${initialMatchedItem.itemNumber} - ${initialMatchedItem.itemName}`
        : prefillItemNumber ?? ''
  );
  const [showManualNewItem, setShowManualNewItem] = useState(
    Boolean(!existingTx && !initialMatchedItem && prefillItemNumber)
  );
  const [manualFieldName, setManualFieldName] = useState(fields[0]?.name ?? 'Medco Fariz');
  const [manualItemNumber, setManualItemNumber] = useState(prefillItemNumber ?? '');
  const [manualItemName, setManualItemName] = useState('');
  const [manualInitialStock, setManualInitialStock] = useState('0');
  const [manualUnitPrice, setManualUnitPrice] = useState('0');

  const [quantity, setQuantity] = useState(existingTx ? String(existingTx.quantity) : '1');
  const [unitPriceOverride, setUnitPriceOverride] = useState(
    existingTx
      ? String(existingTx.unitPrice)
      : initialMatchedItem
        ? String(initialMatchedItem.unitPrice)
        : ''
  );
  // OUT uses destinations dropdown (MP 7117, etc.); IN uses completely independent source input
  const [destination, setDestination] = useState(
    txType === 'OUT'
      ? existingTx?.destination ?? destinations[0]?.name ?? 'MP 7117'
      : existingTx?.destination ?? 'Warehouse Pusat'
  );
  const [showQuickAddDest, setShowQuickAddDest] = useState(false);
  const [quickDestName, setQuickDestName] = useState('');
  const [picName, setPicName] = useState(existingTx?.picName ?? defaultPicName);
  const [txDate, setTxDate] = useState(existingTx?.txDate ?? formatIndonesianDate(new Date()));
  const [notes, setNotes] = useState(existingTx?.notes ?? '');
  const [showScanner, setShowScanner] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedSummary = useMemo(
    () => summaries.find((s) => s.item.id === selectedItemId) ?? null,
    [summaries, selectedItemId]
  );

  const filteredSummaries = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return summaries.slice(0, 12);
    return summaries
      .filter(
        (s) =>
          s.itemNumber.toLowerCase().includes(q) ||
          s.itemName.toLowerCase().includes(q) ||
          s.fieldName.toLowerCase().includes(q) ||
          (s.item.qrCode || '').toLowerCase().includes(q)
      )
      .slice(0, 15);
  }, [summaries, searchTerm]);

  const effectiveUnitPrice = showManualNewItem
    ? Math.max(0, Number(manualUnitPrice) || 0)
    : unitPriceOverride !== ''
      ? Math.max(0, Number(unitPriceOverride) || 0)
      : selectedSummary?.unitPrice ?? 0;

  const qtyNum = Math.max(0, Number(quantity) || 0);
  const totalHarga = qtyNum * effectiveUnitPrice;

  const projectedSisaStock = selectedSummary
    ? txType === 'IN'
      ? selectedSummary.sisaStock + qtyNum
      : selectedSummary.sisaStock - qtyNum
    : txType === 'IN'
      ? (Number(manualInitialStock) || 0) + qtyNum
      : (Number(manualInitialStock) || 0) - qtyNum;

  const handleSelectItem = (summaryId: string) => {
    const found = summaries.find((s) => s.item.id === summaryId);
    if (!found) return;
    setSelectedItemId(found.item.id);
    setSearchTerm(`${found.itemNumber} - ${found.itemName}`);
    setUnitPriceOverride(String(found.unitPrice));
    setShowManualNewItem(false);
    setError(null);
  };

  const handleQrDecoded = (decoded: string) => {
    setShowScanner(false);
    const clean = decoded.trim().toLowerCase();
    const matched = summaries.find(
      (s) =>
        (s.item.qrCode || '').trim().toLowerCase() === clean ||
        s.itemNumber.trim().toLowerCase() === clean ||
        s.itemName.trim().toLowerCase() === clean
    );
    if (matched) {
      handleSelectItem(matched.item.id);
    } else {
      setSearchTerm(decoded);
      setManualItemNumber(decoded);
      setError(`QR "${decoded}" belum ada di Stock. Silakan isi manual (+), otomatis tersimpan ke Stock.`);
    }
  };

  const handleQuickAddDestination = async () => {
    const clean = quickDestName.trim();
    if (!clean) return;
    try {
      const created = await onAddDestination({ name: clean, description: '' });
      setDestination(created.name);
      setQuickDestName('');
      setShowQuickAddDest(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menambah tujuan.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (qtyNum <= 0) {
      setError('Jumlah barang harus lebih dari 0.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      let targetItem = selectedSummary?.item ?? null;
      if (showManualNewItem || !targetItem) {
        if (!manualItemNumber.trim() || !manualItemName.trim()) {
          throw new Error('Pilih barang dari daftar / scan QR atau lengkapi input manual barang baru.');
        }
        const fObj = fields.find((f) => f.name === manualFieldName);
        targetItem = await onCreateManualItem({
          fieldId: fObj?.id ?? 'general',
          fieldName: manualFieldName,
          itemNumber: manualItemNumber.trim(),
          itemName: manualItemName.trim(),
          initialStock: Math.max(0, Number(manualInitialStock) || 0),
          unitPrice: Math.max(0, Number(manualUnitPrice) || 0),
          qrCode: manualItemNumber.trim(),
          unit: 'ea',
        });
      }

      await onSave({
        txType,
        fieldId: targetItem.fieldId,
        fieldName: targetItem.fieldName,
        itemId: targetItem.id,
        itemNumber: targetItem.itemNumber,
        itemName: targetItem.itemName,
        quantity: qtyNum,
        unitPrice: effectiveUnitPrice,
        destination:
          txType === 'OUT'
            ? destination.trim()
            : destination.trim() || 'Warehouse Pusat',
        picName: picName.trim() || defaultPicName,
        txDate: txDate.trim() || formatIndonesianDate(new Date()),
        notes: notes.trim(),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan transaksi.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
        <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
          <div className="flex items-center justify-between gap-3">
            <div>
              <span
                className={`inline-block rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide ${
                  txType === 'IN' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'
                }`}
              >
                {txType === 'IN' ? 'Barang Masuk (IN)' : 'Barang Keluar / Pemakaian (OUT)'}
              </span>
              <h3 className="mt-1 text-base font-extrabold text-[#162742]">
                {existingTx
                  ? `Edit Transaksi ${txType}`
                  : txType === 'IN'
                    ? 'Catat Barang Masuk (IN)'
                    : 'Catat Barang Keluar (OUT)'}
              </h3>
            </div>
            <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100">
              <X className="h-5 w-5" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
            {/* Search & Scan QR */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-bold text-[#162742]">
                  Cari Nomor Barang / Nama Barang / Scan QR *
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowScanner(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#1554B5] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#124596]"
                  >
                    <QrCode className="h-3.5 w-3.5" />
                    <span>Scan QR Code</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowManualNewItem(!showManualNewItem);
                      if (!showManualNewItem) setSelectedItemId('');
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{showManualNewItem ? 'Pilih dari Stock' : 'Input Manual Barang Baru'}</span>
                  </button>
                </div>
              </div>

              {!showManualNewItem ? (
                <div className="mt-2.5 space-y-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                    <input
                      type="text"
                      value={searchTerm}
                      onChange={(e) => {
                        setSearchTerm(e.target.value);
                        if (selectedItemId) setSelectedItemId('');
                      }}
                      placeholder="Ketik Nomor Barang atau Nama Barang..."
                      className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs font-semibold text-[#162742] outline-none focus:border-[#1554B5]"
                    />
                  </div>

                  <div className="max-h-40 overflow-y-auto rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
                    {filteredSummaries.length === 0 ? (
                      <div className="p-3 text-center text-xs text-slate-500">
                        Barang tidak ditemukan. Klik <strong>+ Input Manual Barang Baru</strong> untuk menambah &amp; menyimpan otomatis ke Stock.
                      </div>
                    ) : (
                      filteredSummaries.map((s) => {
                        const isSelected = s.item.id === selectedItemId;
                        return (
                          <button
                            key={s.item.id}
                            type="button"
                            onClick={() => handleSelectItem(s.item.id)}
                            className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs transition ${
                              isSelected ? 'bg-[#EEF5FF]' : 'hover:bg-slate-50'
                            }`}
                          >
                            <div>
                              <div className="font-bold text-[#162742]">
                                <span className="font-mono text-[#1554B5]">{s.itemNumber}</span> — {s.itemName}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {s.fieldName} • Harga: {formatRupiah(s.unitPrice)}
                              </div>
                            </div>
                            <div className="text-right">
                              <span
                                className={`inline-block rounded-md px-2 py-0.5 text-[11px] font-extrabold ${
                                  s.sisaStock > 0
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : 'bg-red-50 text-red-700'
                                }`}
                              >
                                Sisa: {s.sisaStock}
                              </span>
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              ) : (
                <div className="mt-3 space-y-2.5 rounded-xl border border-blue-200 bg-blue-50/50 p-3">
                  <div className="text-[11px] font-bold text-[#1554B5]">
                    Barang baru otomatis tersimpan di halaman Inventory → Stock
                  </div>
                  <div className="grid gap-2.5 sm:grid-cols-3">
                    <select
                      value={manualFieldName}
                      onChange={(e) => setManualFieldName(e.target.value)}
                      className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-[#162742]"
                    >
                      {fields.map((f) => (
                        <option key={f.id} value={f.name}>
                          {f.name}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={manualItemNumber}
                      onChange={(e) => setManualItemNumber(e.target.value)}
                      placeholder="Nomor Barang *"
                      className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 font-mono text-xs font-semibold text-[#162742]"
                    />
                    <input
                      type="text"
                      value={manualItemName}
                      onChange={(e) => setManualItemName(e.target.value)}
                      placeholder="Nama Barang *"
                      className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-[#162742]"
                    />
                  </div>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-[11px] font-bold text-slate-600">Stock Awal</label>
                      <input
                        type="number"
                        min={0}
                        value={manualInitialStock}
                        onChange={(e) => setManualInitialStock(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-bold text-[#162742]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-bold text-slate-600">Harga per Unit (Rp)</label>
                      <input
                        type="number"
                        min={0}
                        value={manualUnitPrice}
                        onChange={(e) => setManualUnitPrice(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-bold text-[#162742]"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Live Stock & Formula Card */}
            {selectedSummary && (
              <div className="grid grid-cols-2 gap-2 rounded-xl border border-[#BFD5F8] bg-[#EEF5FF] p-3 text-xs sm:grid-cols-5">
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-500">Stock Awal</div>
                  <div className="text-sm font-extrabold text-[#162742]">{selectedSummary.stockAwal}</div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase text-emerald-700">Total In (+)</div>
                  <div className="text-sm font-extrabold text-emerald-700">{selectedSummary.totalIn}</div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase text-amber-700">Total Out (-)</div>
                  <div className="text-sm font-extrabold text-amber-700">{selectedSummary.totalOut}</div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase text-[#1554B5]">Sisa Saat Ini</div>
                  <div className="text-sm font-extrabold text-[#1554B5]">{selectedSummary.sisaStock}</div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-600">Setelah Input</div>
                  <div
                    className={`text-sm font-extrabold ${
                      projectedSisaStock < 0 ? 'text-red-600' : 'text-emerald-700'
                    }`}
                  >
                    {projectedSisaStock}
                  </div>
                </div>
              </div>
            )}

            {projectedSisaStock < 0 && (
              <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>Perhatian: Jumlah keluar melebihi sisa stock saat ini (Sisa menjadi {projectedSisaStock}).</span>
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Jumlah *</label>
                <input
                  type="number"
                  min={1}
                  step="any"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold text-[#162742] outline-none focus:border-[#1554B5]"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Harga per Unit (Otomatis)</label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={effectiveUnitPrice}
                  onChange={(e) => {
                    if (showManualNewItem) setManualUnitPrice(e.target.value);
                    else setUnitPriceOverride(e.target.value);
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold text-[#162742] outline-none focus:border-[#1554B5]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Harga Total</label>
                <div className="flex h-[38px] items-center rounded-xl border border-emerald-200 bg-emerald-50 px-3 text-sm font-extrabold text-emerald-700">
                  {formatRupiah(totalHarga)}
                </div>
              </div>
            </div>

            {/* Independent IN Sumber Barang vs OUT Tujuan Pemakaian Dropdown */}
            {txType === 'OUT' ? (
              <div>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <label className="text-xs font-bold text-slate-700">
                    Tujuan Pemakaian Barang *
                  </label>
                  {canManageDestinations && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowQuickAddDest(!showQuickAddDest)}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-[#1554B5] hover:underline"
                      >
                        <Plus className="h-3 w-3" />
                        <span>Tambah Tujuan</span>
                      </button>
                      <button
                        type="button"
                        onClick={onOpenManageDestinations}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600 hover:underline"
                      >
                        <Edit3 className="h-3 w-3" />
                        <span>Edit List</span>
                      </button>
                    </div>
                  )}
                </div>

                <select
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-[#162742] outline-none focus:border-[#1554B5]"
                >
                  {destinations.map((d) => (
                    <option key={d.id} value={d.name}>
                      {d.name}
                    </option>
                  ))}
                  {destination && !destinations.some((d) => d.name === destination) && (
                    <option value={destination}>{destination}</option>
                  )}
                </select>

                {showQuickAddDest && (
                  <div className="mt-2 flex gap-2">
                    <input
                      type="text"
                      value={quickDestName}
                      onChange={(e) => setQuickDestName(e.target.value)}
                      placeholder="Contoh: MP 7120"
                      className="flex-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-[#162742]"
                    />
                    <button
                      type="button"
                      onClick={handleQuickAddDestination}
                      className="inline-flex items-center gap-1 rounded-xl bg-[#1554B5] px-3 py-1.5 text-xs font-bold text-white"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>Simpan</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Sumber Barang Masuk (Independen — tidak terhubung ke Tujuan Out)
                </label>
                <input
                  type="text"
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                  placeholder="Contoh: Warehouse Pusat / Vendor / No. PO / Transfer"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-[#162742] outline-none focus:border-[#1554B5]"
                />
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {IN_SOURCE_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setDestination(preset)}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                        destination === preset
                          ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
                          : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">PIC / Petugas</label>
                <input
                  type="text"
                  value={picName}
                  onChange={(e) => setPicName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-[#162742]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Tanggal</label>
                <input
                  type="text"
                  value={txDate}
                  onChange={(e) => setTxDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-[#162742]"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Catatan (Opsional)</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Keterangan tambahan..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-[#162742]"
              />
            </div>

            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                {error}
              </div>
            )}

            <div className="flex items-center justify-between gap-2 pt-2">
              {existingTx && canEdit && onDelete ? (
                <button
                  type="button"
                  disabled={saving}
                  onClick={async () => {
                    setSaving(true);
                    try {
                      await onDelete(existingTx);
                      onClose();
                    } catch (err) {
                      setError(err instanceof Error ? err.message : 'Gagal menghapus transaksi.');
                      setSaving(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700 hover:bg-red-100"
                >
                  <Trash2 className="h-4 w-4" />
                  <span>Hapus</span>
                </button>
              ) : (
                <div />
              )}

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-[#1554B5] px-4 py-2 text-xs font-bold text-white hover:bg-[#124596] disabled:opacity-50"
                >
                  {saving ? 'Menyimpan...' : existingTx ? 'Simpan Perubahan' : 'Simpan Transaksi'}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>

      {showScanner && (
        <QrScannerModal
          title="Scan QR Code Barang Inventory"
          onScanSuccess={handleQrDecoded}
          onClose={() => setShowScanner(false)}
        />
      )}
    </>
  );
};

/* ---------------- Master Catalog Item Modal (Single Source of Truth) ---------------- */

interface InventoryCatalogModalProps {
  existingCatalog?: InventoryCatalogItem | null;
  canEdit: boolean;
  onSave: (params: {
    itemNumber: string;
    itemName: string;
    unit: string;
    unitPrice: number;
    qrCode: string;
  }) => Promise<void>;
  onDelete?: (item: InventoryCatalogItem) => Promise<void>;
  onClose: () => void;
}

export const InventoryCatalogModal: React.FC<InventoryCatalogModalProps> = ({
  existingCatalog,
  canEdit,
  onSave,
  onDelete,
  onClose,
}) => {
  const [itemNumber, setItemNumber] = useState(existingCatalog?.itemNumber ?? '');
  const [itemName, setItemName] = useState(existingCatalog?.itemName ?? '');
  const [unit, setUnit] = useState(existingCatalog?.unit ?? 'ea');
  const [unitPrice, setUnitPrice] = useState(
    existingCatalog ? String(existingCatalog.unitPrice) : '0'
  );
  const [qrCode, setQrCode] = useState(existingCatalog?.qrCode ?? '');
  const [qrPreviewUrl, setQrPreviewUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const priceNum = Math.max(0, Number(unitPrice) || 0);
  const effectiveQr = (qrCode || itemNumber).trim();
  const isVirtualLegacy = Boolean(existingCatalog?.id?.startsWith('legacy_cat_'));

  useEffect(() => {
    if (!effectiveQr) {
      setQrPreviewUrl('');
      return;
    }
    let active = true;
    QRCode.toDataURL(effectiveQr, { width: 140, margin: 1 })
      .then((url) => {
        if (active) setQrPreviewUrl(url);
      })
      .catch(() => {
        if (active) setQrPreviewUrl('');
      });
    return () => {
      active = false;
    };
  }, [effectiveQr]);

  const generateQrCode = () => {
    const cleanNum = itemNumber.trim().replace(/\s+/g, '-').toUpperCase();
    const rand = Math.floor(1000 + Math.random() * 9000);
    setQrCode(cleanNum ? `CAT-${cleanNum}` : `CAT-${rand}`);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemNumber.trim()) {
      setError('Nomor Barang wajib diisi.');
      return;
    }
    if (!itemName.trim()) {
      setError('Nama Barang wajib diisi.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave({
        itemNumber: itemNumber.trim(),
        itemName: itemName.trim(),
        unit: unit.trim() || 'ea',
        unitPrice: priceNum,
        qrCode: effectiveQr,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan Katalog Master.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
      <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EEF5FF] text-[#1554B5]">
              <Package className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-[#162742]">
                {existingCatalog ? 'Edit Katalog Master Barang' : 'Tambah Barang ke Katalog Master'}
              </h3>
              <p className="text-xs text-slate-500">
                Data master (Nomor, Nama, Satuan, Harga, QR) disimpan satu kali untuk seluruh Field.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <div className="rounded-xl border border-blue-200 bg-[#EEF5FF] px-3 py-2 text-[11px] font-semibold text-[#1554B5]">
            {existingCatalog
              ? 'Perubahan Nama, Satuan, Harga Satuan, atau Kode QR di sini otomatis berlaku di semua Field tanpa menggandakan teks.'
              : 'Menambah barang di Katalog Master otomatis membuat relasi stok awal = 0 di seluruh Field yang ada.'}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Nomor Barang *</label>
              <input
                type="text"
                value={itemNumber}
                onChange={(e) => setItemNumber(e.target.value)}
                placeholder="Contoh: SNR-001-5212e"
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 font-mono text-sm font-semibold text-[#162742] outline-none focus:border-[#1554B5]"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Nama Barang *</label>
              <input
                type="text"
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                placeholder="Contoh: Integral Coil"
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-semibold text-[#162742] outline-none focus:border-[#1554B5]"
                required
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Satuan</label>
              <input
                type="text"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="ea / Pcs / Unit / Roll"
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-medium text-[#162742] outline-none focus:border-[#1554B5]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Harga Satuan (Rp) *</label>
              <input
                type="number"
                min={0}
                step="any"
                value={unitPrice}
                onChange={(e) => setUnitPrice(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-bold text-[#162742] outline-none focus:border-[#1554B5]"
                required
              />
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="flex items-center gap-1.5 text-xs font-bold text-[#162742]">
                <QrCode className="h-4 w-4 text-[#1554B5]" />
                <span>Kode QR Master Barang</span>
              </label>
              <button
                type="button"
                onClick={generateQrCode}
                className="inline-flex items-center gap-1 rounded-lg border border-[#BFD5F8] bg-[#EEF5FF] px-2.5 py-1 text-[11px] font-bold text-[#1554B5] hover:bg-[#DDEAFF]"
              >
                <QrCode className="h-3.5 w-3.5" />
                <span>Generate QR Otomatis</span>
              </button>
            </div>
            <div className="mt-2.5 flex items-center gap-3">
              <input
                type="text"
                value={qrCode}
                onChange={(e) => setQrCode(e.target.value)}
                placeholder="Isi kode QR atau kosongkan untuk ikut Nomor Barang"
                className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-xs font-semibold text-[#162742] outline-none focus:border-[#1554B5]"
              />
              {qrPreviewUrl && (
                <img
                  src={qrPreviewUrl}
                  alt="Preview QR"
                  className="h-14 w-14 shrink-0 rounded-lg border border-slate-200 bg-white p-1"
                />
              )}
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
              {error}
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-2">
            {existingCatalog && !isVirtualLegacy && canEdit && onDelete ? (
              <button
                type="button"
                disabled={saving}
                onClick={async () => {
                  setSaving(true);
                  try {
                    await onDelete(existingCatalog);
                    onClose();
                  } catch (err) {
                    setError(err instanceof Error ? err.message : 'Gagal menghapus katalog.');
                    setSaving(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700 hover:bg-red-100"
              >
                <Trash2 className="h-4 w-4" />
                <span>Hapus</span>
              </button>
            ) : (
              <div />
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-[#1554B5] px-4 py-2 text-xs font-bold text-white hover:bg-[#124596] disabled:opacity-50"
              >
                {saving ? 'Menyimpan...' : existingCatalog ? 'Simpan Katalog' : 'Tambah ke Katalog'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

/* ---------------- Import Excel Database Modal ---------------- */

const IMPORT_PREVIEW_LIMIT = 10;

interface InventoryImportModalProps {
  onDownloadTemplate: () => void;
  onImportRows: (params: {
    rows: ExcelImportStockRow[];
    syncToAllFields: boolean;
    onProgress?: (progress: ImportBatchProgress) => void;
  }) => Promise<{ createdCount: number; updatedCount: number; createdFieldsCount: number }>;
  onClose: () => void;
}

export const InventoryImportModal: React.FC<InventoryImportModalProps> = ({
  onDownloadTemplate,
  onImportRows,
  onClose,
}) => {
  const [fileName, setFileName] = useState('');
  const [parsedRows, setParsedRows] = useState<ExcelImportStockRow[]>([]);
  const [syncToAllFields, setSyncToAllFields] = useState(true);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState<ImportBatchProgress | null>(null);
  const [error, setError] = useState<string | null>(null);

  const uniqueFields = useMemo(
    () => Array.from(new Set(parsedRows.map((r) => r.fieldName.trim()).filter(Boolean))),
    [parsedRows]
  );

  const previewRows = useMemo(
    () => parsedRows.slice(0, IMPORT_PREVIEW_LIMIT),
    [parsedRows]
  );

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setProgress(null);
    setFileName(file.name);
    try {
      const rows = await parseInventoryDatabaseExcel(file);
      if (rows.length === 0) {
        setError('Tidak ditemukan baris barang yang valid di file Excel ini.');
      }
      setParsedRows(rows);
    } catch (err) {
      setParsedRows([]);
      setError(err instanceof Error ? err.message : 'Gagal membaca file Excel.');
    } finally {
      e.target.value = '';
    }
  };

  const handleSubmit = async () => {
    if (parsedRows.length === 0) return;
    setLoading(true);
    setError(null);
    setProgress({
      phase: 'PREPARING',
      message: 'Memulai import batch ke Katalog Master & Stok Per Field...',
      percent: 5,
      processed: 0,
      total: parsedRows.length,
    });
    try {
      await onImportRows({
        rows: parsedRows,
        syncToAllFields,
        onProgress: (p) => setProgress(p),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengimport database Excel.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-[#162742]">Import Database Excel Stock</h3>
              <p className="text-xs text-slate-500">
                Pembaruan Katalog Master &amp; sinkronisasi stok per field dijalankan bertahap (batch) agar ringan.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 disabled:opacity-40"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#BFD5F8] bg-[#EEF5FF] p-3">
            <div className="text-xs text-[#162742]">
              <p className="font-bold text-[#1554B5]">Langkah 1: Download Database / Template Excel</p>
              <p className="text-[11px] text-slate-600">
                Kolom: Field, Nomor Barang, Nama Barang, Jumlah, Harga Satuan, Total Harga, Satuan, Kode QR
              </p>
            </div>
            <button
              type="button"
              disabled={loading}
              onClick={onDownloadTemplate}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1554B5] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#124596] disabled:opacity-50"
            >
              <Download className="h-4 w-4" />
              <span>Download Database (.xlsx)</span>
            </button>
          </div>

          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-center">
            <label className={loading ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'}>
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-white text-[#1554B5] shadow-xs">
                <Upload className="h-5 w-5" />
              </div>
              <p className="mt-2 text-xs font-bold text-[#162742]">
                {fileName ? `File dipilih: ${fileName}` : 'Langkah 2: Pilih File Excel (.xlsx / .xls / .csv)'}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Klik di sini untuk memilih file Excel database Anda
              </p>
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                disabled={loading}
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
          </div>

          <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-[#162742]">
            <input
              type="checkbox"
              checked={syncToAllFields}
              disabled={loading}
              onChange={(e) => setSyncToAllFields(e.target.checked)}
              className="h-4 w-4 accent-[#1554B5]"
            />
            <span>
              Otomatis sinkronkan relasi semua barang Katalog Master ke seluruh Field (stok awal Field lain = 0)
            </span>
          </label>

          {parsedRows.length > 0 && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-[#162742]">
                <span>
                  Preview Ringkas: {previewRows.length} dari {parsedRows.length} baris (dibatasi agar ringan)
                </span>
                <span className="text-[11px] text-[#1554B5]">
                  {uniqueFields.length} Field: {uniqueFields.slice(0, 4).join(', ')}
                  {uniqueFields.length > 4 ? ` +${uniqueFields.length - 4} lainnya` : ''}
                </span>
              </div>
              <div className="max-h-52 overflow-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-[11px]">
                  <thead className="sticky top-0 bg-slate-50 font-extrabold text-slate-600">
                    <tr>
                      <th className="px-3 py-2">Field</th>
                      <th className="px-3 py-2">Nomor</th>
                      <th className="px-3 py-2">Nama Barang</th>
                      <th className="px-3 py-2 text-right">Qty</th>
                      <th className="px-3 py-2 text-right">Harga</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {previewRows.map((r, idx) => (
                      <tr key={`${r.fieldName}_${r.itemNumber}_${idx}`}>
                        <td className="px-3 py-1.5 font-bold text-[#1554B5]">{r.fieldName}</td>
                        <td className="px-3 py-1.5 font-mono font-bold text-[#162742]">{r.itemNumber}</td>
                        <td className="px-3 py-1.5 text-[#162742]">{r.itemName}</td>
                        <td className="px-3 py-1.5 text-right font-bold">{r.initialStock} {r.unit || 'ea'}</td>
                        <td className="px-3 py-1.5 text-right font-semibold">{formatRupiah(r.unitPrice)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {parsedRows.length > IMPORT_PREVIEW_LIMIT && (
                  <div className="bg-slate-50 px-3 py-1.5 text-center text-[11px] font-semibold text-slate-500">
                    ...dan {parsedRows.length - IMPORT_PREVIEW_LIMIT} baris lainnya tetap ikut di-import ke batch
                  </div>
                )}
              </div>
            </div>
          )}

          {loading && progress && (
            <div className="space-y-1.5 rounded-xl border border-[#BFD5F8] bg-[#EEF5FF] p-3">
              <div className="flex items-center justify-between gap-2 text-xs font-bold text-[#1554B5]">
                <span>{progress.message}</span>
                <span>{progress.percent}%</span>
              </div>
              <progress
                value={progress.percent}
                max={100}
                className="h-2.5 w-full overflow-hidden rounded-full [&::-moz-progress-bar]:rounded-full [&::-moz-progress-bar]:bg-[#1554B5] [&::-webkit-progress-bar]:rounded-full [&::-webkit-progress-bar]:bg-blue-100 [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-[#1554B5]"
              />
              <div className="flex items-center justify-between text-[10px] font-semibold text-slate-600">
                <span>Tahap: {progress.phase === 'PREPARING' ? '1/2 Menyiapkan Katalog & Stok' : progress.phase === 'WRITING' ? '2/2 Menulis ke Google Sheets' : 'Selesai'}</span>
                <span>
                  {progress.processed}/{progress.total}
                </span>
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={loading}
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-40"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={loading || parsedRows.length === 0}
              onClick={() => void handleSubmit()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              <Upload className="h-4 w-4" />
              <span>{loading ? `Mengimport (${progress?.percent ?? 0}%)...` : `Import ${parsedRows.length} Baris ke Stock`}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ---------------- Import Excel Database IN / OUT Modal ---------------- */

interface InventoryTransactionImportModalProps {
  txType: 'IN' | 'OUT';
  restrictedPlacement?: string | null;
  onDownloadTemplate: () => void;
  onImportRows: (params: {
    txType: 'IN' | 'OUT';
    rows: ExcelImportTransactionRow[];
    onProgress?: (progress: ImportBatchProgress) => void;
  }) => Promise<{
    createdTxCount: number;
    createdItemsCount: number;
    createdFieldsCount: number;
    skippedCount: number;
  }>;
  onClose: () => void;
}

export const InventoryTransactionImportModal: React.FC<InventoryTransactionImportModalProps> = ({
  txType,
  restrictedPlacement = null,
  onDownloadTemplate,
  onImportRows,
  onClose,
}) => {
  const [fileName, setFileName] = useState('');
  const [parsedRows, setParsedRows] = useState<ExcelImportTransactionRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState<ImportBatchProgress | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isOut = txType === 'OUT';
  const labelMode = isOut ? 'Barang Keluar (Out)' : 'Barang Masuk (In)';
  const destLabel = isOut ? 'Tujuan (MP)' : 'Sumber Masuk';

  const uniqueFields = useMemo(
    () => Array.from(new Set(parsedRows.map((r) => r.fieldName.trim()).filter(Boolean))),
    [parsedRows]
  );

  const previewRows = useMemo(
    () => parsedRows.slice(0, IMPORT_PREVIEW_LIMIT),
    [parsedRows]
  );

  const eligibleRowsCount = useMemo(() => {
    const restricted = restrictedPlacement?.trim().toLowerCase();
    if (!restricted) return parsedRows.length;
    return parsedRows.filter((r) => r.fieldName.trim().toLowerCase() === restricted).length;
  }, [parsedRows, restrictedPlacement]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setProgress(null);
    setFileName(file.name);
    try {
      const rows = await parseInventoryTransactionsExcel(file, txType);
      if (rows.length === 0) {
        setError(`Tidak ditemukan baris transaksi ${labelMode} yang valid (Jumlah > 0) di file Excel ini.`);
      }
      setParsedRows(rows);
    } catch (err) {
      setParsedRows([]);
      setError(err instanceof Error ? err.message : 'Gagal membaca file Excel.');
    } finally {
      e.target.value = '';
    }
  };

  const handleSubmit = async () => {
    if (parsedRows.length === 0) return;
    setLoading(true);
    setError(null);
    setProgress({
      phase: 'PREPARING',
      message: `Menyiapkan import batch transaksi ${labelMode}...`,
      percent: 5,
      processed: 0,
      total: eligibleRowsCount,
    });
    try {
      await onImportRows({
        txType,
        rows: parsedRows,
        onProgress: (p) => setProgress(p),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : `Gagal mengimport database ${labelMode}.`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
      <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                isOut ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'
              }`}
            >
              {isOut ? <ArrowUpRight className="h-5 w-5" /> : <ArrowDownLeft className="h-5 w-5" />}
            </div>
            <div>
              <h3 className="text-base font-extrabold text-[#162742]">
                Import Database Excel {labelMode}
              </h3>
              <p className="text-xs text-slate-500">
                Download database {labelMode}, isi atau perbarui transaksi di Excel, lalu upload bertahap (batch).
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 disabled:opacity-40"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-3.5">
          <div
            className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 ${
              isOut ? 'border-amber-200 bg-amber-50/70' : 'border-emerald-200 bg-emerald-50/70'
            }`}
          >
            <div className="text-xs text-[#162742]">
              <p className={`font-bold ${isOut ? 'text-amber-800' : 'text-emerald-800'}`}>
                Langkah 1: Download Database / Template {labelMode}
              </p>
              <p className="text-[11px] text-slate-600">
                Kolom: Field, Nomor Barang, Nama Barang, Jumlah, Satuan, Harga Satuan, Total Harga, {destLabel}, Tanggal, PIC, Ref Laporan, Catatan
              </p>
            </div>
            <button
              type="button"
              disabled={loading}
              onClick={onDownloadTemplate}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold text-white disabled:opacity-50 ${
                isOut ? 'bg-amber-600 hover:bg-amber-700' : 'bg-emerald-600 hover:bg-emerald-700'
              }`}
            >
              <Download className="h-4 w-4" />
              <span>Download Database (.xlsx)</span>
            </button>
          </div>

          {restrictedPlacement && (
            <div className="rounded-xl border border-[#BFD5F8] bg-[#EEF5FF] px-3.5 py-2 text-[11px] font-semibold text-[#1554B5]">
              Penempatan Anda dikunci ke <strong>{restrictedPlacement}</strong>. Hanya baris dengan kolom Field &ldquo;{restrictedPlacement}&rdquo; yang akan di-import.
            </div>
          )}

          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-center">
            <label className={loading ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'}>
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-white text-[#1554B5] shadow-xs">
                <Upload className="h-5 w-5" />
              </div>
              <p className="mt-2 text-xs font-bold text-[#162742]">
                {fileName ? `File dipilih: ${fileName}` : 'Langkah 2: Pilih File Excel (.xlsx / .xls / .csv)'}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Barang baru otomatis masuk ke Katalog Master &amp; relasi stok Field (Stock Awal = 0) agar Sisa Stock tetap akurat.
              </p>
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                disabled={loading}
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
          </div>

          {parsedRows.length > 0 && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-[#162742]">
                <span>
                  Preview Ringkas: {previewRows.length} dari {parsedRows.length} baris ({eligibleRowsCount} siap di-import)
                </span>
                <span className="text-[11px] text-[#1554B5]">
                  {uniqueFields.length} Field: {uniqueFields.slice(0, 4).join(', ')}
                  {uniqueFields.length > 4 ? ` +${uniqueFields.length - 4} lainnya` : ''}
                </span>
              </div>
              <div className="max-h-56 overflow-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-[11px]">
                  <thead className="sticky top-0 bg-slate-50 font-extrabold text-slate-600">
                    <tr>
                      <th className="px-3 py-2">Field</th>
                      <th className="px-3 py-2">Nomor</th>
                      <th className="px-3 py-2">Nama Barang</th>
                      <th className="px-3 py-2 text-right">Qty</th>
                      <th className="px-3 py-2">{destLabel}</th>
                      <th className="px-3 py-2">Tanggal &amp; PIC</th>
                      <th className="px-3 py-2 text-right">Harga Satuan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {previewRows.map((r, idx) => {
                      const outsidePlacement =
                        Boolean(restrictedPlacement) &&
                        r.fieldName.trim().toLowerCase() !== restrictedPlacement!.trim().toLowerCase();
                      return (
                        <tr
                          key={`${r.fieldName}_${r.itemNumber}_${idx}`}
                          className={outsidePlacement ? 'bg-red-50/70 opacity-60' : undefined}
                        >
                          <td className="px-3 py-1.5 font-bold text-[#1554B5]">
                            {r.fieldName}
                            {outsidePlacement && (
                              <span className="ml-1 text-[10px] text-red-600">(Dilewati)</span>
                            )}
                          </td>
                          <td className="px-3 py-1.5 font-mono font-bold text-[#162742]">{r.itemNumber}</td>
                          <td className="px-3 py-1.5 text-[#162742]">{r.itemName}</td>
                          <td
                            className={`px-3 py-1.5 text-right font-extrabold ${
                              isOut ? 'text-amber-700' : 'text-emerald-700'
                            }`}
                          >
                            {isOut ? `-${r.quantity}` : `+${r.quantity}`} {r.unit || 'ea'}
                          </td>
                          <td className="px-3 py-1.5 text-slate-700">{r.destination || '-'}</td>
                          <td className="px-3 py-1.5 text-slate-600">
                            {r.txDate || 'Hari ini'} {r.picName ? `(${r.picName})` : ''}
                          </td>
                          <td className="px-3 py-1.5 text-right font-semibold">
                            {r.unitPrice > 0 ? formatRupiah(r.unitPrice) : 'Ikut Stock'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {parsedRows.length > IMPORT_PREVIEW_LIMIT && (
                  <div className="bg-slate-50 px-3 py-1.5 text-center text-[11px] font-semibold text-slate-500">
                    ...dan {parsedRows.length - IMPORT_PREVIEW_LIMIT} baris lainnya tetap ikut di-import ke batch
                  </div>
                )}
              </div>
            </div>
          )}

          {loading && progress && (
            <div className="space-y-1.5 rounded-xl border border-[#BFD5F8] bg-[#EEF5FF] p-3">
              <div className="flex items-center justify-between gap-2 text-xs font-bold text-[#1554B5]">
                <span>{progress.message}</span>
                <span>{progress.percent}%</span>
              </div>
              <progress
                value={progress.percent}
                max={100}
                className="h-2.5 w-full overflow-hidden rounded-full [&::-moz-progress-bar]:rounded-full [&::-moz-progress-bar]:bg-[#1554B5] [&::-webkit-progress-bar]:rounded-full [&::-webkit-progress-bar]:bg-blue-100 [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-[#1554B5]"
              />
              <div className="flex items-center justify-between text-[10px] font-semibold text-slate-600">
                <span>Tahap: {progress.phase === 'PREPARING' ? '1/2 Menyiapkan Transaksi' : progress.phase === 'WRITING' ? '2/2 Sinkronisasi ke Google Sheets' : 'Selesai'}</span>
                <span>
                  {progress.processed}/{progress.total}
                </span>
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={loading}
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-40"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={loading || eligibleRowsCount === 0}
              onClick={() => void handleSubmit()}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white disabled:opacity-50 ${
                isOut ? 'bg-amber-600 hover:bg-amber-700' : 'bg-emerald-600 hover:bg-emerald-700'
              }`}
            >
              <Upload className="h-4 w-4" />
              <span>
                {loading
                  ? `Mengimport (${progress?.percent ?? 0}%)...`
                  : `Import ${eligibleRowsCount} Transaksi ke ${isOut ? 'Out' : 'In'}`}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ---------------- QR Scan Action Modal (Stock Awal / In / Out) ---------------- */

interface QrScanActionModalProps {
  decodedCode: string;
  items: InventoryItem[];
  transactions: InventoryTransaction[];
  preferredFieldName?: string;
  onSelectStockAwal: (matchedItem: InventoryItem | null, code: string) => void;
  onSelectTransaction: (txType: 'IN' | 'OUT', matchedItem: InventoryItem | null, code: string) => void;
  onFilterTable: (code: string) => void;
  onClose: () => void;
}

export const QrScanActionModal: React.FC<QrScanActionModalProps> = ({
  decodedCode,
  items,
  transactions,
  preferredFieldName,
  onSelectStockAwal,
  onSelectTransaction,
  onFilterTable,
  onClose,
}) => {
  const summaries = useMemo(
    () => computeInventoryStockSummaries(items, transactions),
    [items, transactions]
  );

  const matchedSummaries = useMemo(() => {
    const clean = decodedCode.trim().toLowerCase();
    return summaries.filter(
      (s) =>
        (s.item.qrCode || '').trim().toLowerCase() === clean ||
        s.itemNumber.trim().toLowerCase() === clean ||
        s.itemName.trim().toLowerCase() === clean
    );
  }, [summaries, decodedCode]);

  const [selectedItemId, setSelectedItemId] = useState<string>(() => {
    if (preferredFieldName && preferredFieldName !== 'ALL') {
      const byField = matchedSummaries.find(
        (s) => s.fieldName.toLowerCase() === preferredFieldName.toLowerCase()
      );
      if (byField) return byField.item.id;
    }
    return matchedSummaries[0]?.item.id ?? '';
  });

  const activeSummary =
    matchedSummaries.find((s) => s.item.id === selectedItemId) ?? matchedSummaries[0] ?? null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EEF5FF] text-[#1554B5]">
              <QrCode className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-[#162742]">Pilih Tujuan Scan / Input</h3>
              <p className="font-mono text-xs font-bold text-[#1554B5]">Kode: {decodedCode}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-3">
          {matchedSummaries.length > 0 ? (
            <div className="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-emerald-800">
                  Barang Ditemukan: {activeSummary?.itemNumber} — {activeSummary?.itemName}
                </span>
                <span className="rounded-md bg-white px-2 py-0.5 text-[11px] font-bold text-[#1554B5]">
                  {formatRupiah(activeSummary?.unitPrice ?? 0)}
                </span>
              </div>

              {matchedSummaries.length > 1 && (
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-600">
                    Pilih Field Tujuan:
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {matchedSummaries.map((s) => (
                      <button
                        key={s.item.id}
                        type="button"
                        onClick={() => setSelectedItemId(s.item.id)}
                        className={`rounded-lg border px-2.5 py-1 text-xs font-bold transition ${
                          activeSummary?.item.id === s.item.id
                            ? 'border-[#1554B5] bg-[#1554B5] text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {s.fieldName} (Sisa: {s.sisaStock})
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {activeSummary && (
                <div className="grid grid-cols-4 gap-2 rounded-lg bg-white p-2 text-center text-[11px]">
                  <div>
                    <span className="block text-[9px] font-bold uppercase text-slate-400">Stock Awal</span>
                    <span className="font-extrabold text-[#162742]">{activeSummary.stockAwal}</span>
                  </div>
                  <div>
                    <span className="block text-[9px] font-bold uppercase text-emerald-600">In (+)</span>
                    <span className="font-extrabold text-emerald-700">{activeSummary.totalIn}</span>
                  </div>
                  <div>
                    <span className="block text-[9px] font-bold uppercase text-amber-600">Out (-)</span>
                    <span className="font-extrabold text-amber-700">{activeSummary.totalOut}</span>
                  </div>
                  <div>
                    <span className="block text-[9px] font-bold uppercase text-[#1554B5]">Sisa Stock</span>
                    <span className="font-extrabold text-[#1554B5]">{activeSummary.sisaStock}</span>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
              Barang dengan kode <strong>{decodedCode}</strong> belum ada di Stock. Pilih aksi di bawah untuk langsung mendaftarkan sebagai <strong>Stock Awal</strong>, <strong>Barang Masuk (In)</strong>, atau <strong>Barang Keluar (Out)</strong>.
            </div>
          )}

          <p className="text-xs font-bold text-[#162742]">
            Mau langsung diarahkan ke transaksi apa untuk barang ini?
          </p>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => onSelectStockAwal(activeSummary?.item ?? null, decodedCode)}
              className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-[#BFD5F8] bg-[#EEF5FF] p-3.5 text-center transition hover:bg-[#DDEAFF]"
            >
              <Package className="h-5 w-5 text-[#1554B5]" />
              <span className="text-xs font-extrabold text-[#1554B5]">Stock Awal</span>
              <span className="text-[10px] text-slate-600">
                {activeSummary ? 'Edit / Update Stock' : 'Tambah Barang Baru'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onSelectTransaction('IN', activeSummary?.item ?? null, decodedCode)}
              className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-center transition hover:bg-emerald-100"
            >
              <ArrowDownLeft className="h-5 w-5 text-emerald-700" />
              <span className="text-xs font-extrabold text-emerald-700">Barang Masuk (In)</span>
              <span className="text-[10px] text-emerald-700/80">Tambah stok masuk</span>
            </button>

            <button
              type="button"
              onClick={() => onSelectTransaction('OUT', activeSummary?.item ?? null, decodedCode)}
              className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-center transition hover:bg-amber-100"
            >
              <ArrowUpRight className="h-5 w-5 text-amber-700" />
              <span className="text-xs font-extrabold text-amber-700">Barang Keluar (Out)</span>
              <span className="text-[10px] text-amber-700/80">Catat pemakaian (MP)</span>
            </button>
          </div>

          <div className="flex items-center justify-between border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={() => onFilterTable(decodedCode)}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#1554B5] hover:underline"
            >
              <Search className="h-3.5 w-3.5" />
              <span>Filter di Tabel Saja</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
            >
              Tutup
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

