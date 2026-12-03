import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Calendar,
  Check,
  CheckSquare,
  Download,
  Edit3,
  FileSpreadsheet,
  Filter,
  Minus,
  Package,
  Plus,
  QrCode,
  Search,
  Square,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  computeInventoryStockSummaries,
  formatDisplayDate,
  formatRupiah,
  toDateInputValue,
  type InventoryCatalogItem,
  type InventoryDestination,
  type InventoryField,
  type InventoryItem,
  type InventoryTransaction,
} from '../models/eiModels';
import {
  NEGATIVE_STOCK_ERROR_MESSAGE,
  type BatchTransactionLineInput,
  type ExcelImportStockRow,
  type ExcelImportTransactionRow,
  type ImportBatchProgress,
} from '../services/inventoryService';
import { parseInventoryDatabaseExcel, parseInventoryTransactionsExcel } from '../utils/reportExporter';
import { matchesSmartSearch, parseVoiceInventoryInstruction } from '../utils/voiceSearch';
import { QrScannerModal } from './QrScannerModal';
import { VoiceSearchButton } from './VoiceSearchButton';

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
  preferredFieldName?: string;
  existingTx?: InventoryTransaction | null;
  preselectedItemId?: string;
  prefillItemNumber?: string;
  startScanner?: boolean;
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
  onSaveBatch?: (params: {
    txType: 'IN' | 'OUT';
    fieldId?: string;
    fieldName: string;
    destination: string;
    picName: string;
    txDate: string;
    notes: string;
    lines: BatchTransactionLineInput[];
  }) => Promise<void>;
  onDelete?: (tx: InventoryTransaction) => Promise<void>;
  onClose: () => void;
}

interface BatchLineDraft {
  lineKey: string;
  itemId?: string;
  itemNumber: string;
  itemName: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  qrCode: string;
  isNewDraft?: boolean;
}

function parseDestinationSelection(raw: string | undefined, fallback: string): string[] {
  const tokens = (raw || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (tokens.length > 0) return Array.from(new Set(tokens));
  return fallback ? [fallback] : [];
}

export const InventoryTransactionModal: React.FC<InventoryTransactionModalProps> = ({
  txType,
  fields,
  items,
  transactions,
  destinations,
  defaultPicName,
  preferredFieldName,
  existingTx,
  preselectedItemId,
  prefillItemNumber,
  startScanner = false,
  canEdit,
  canManageDestinations = false,
  onCreateManualItem,
  onAddDestination,
  onOpenManageDestinations,
  onSave,
  onSaveBatch,
  onDelete,
  onClose,
}) => {
  const isEditMode = Boolean(existingTx);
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

  const initialFieldName = useMemo(() => {
    if (existingTx?.fieldName) return existingTx.fieldName;
    if (initialMatchedItem?.fieldName) return initialMatchedItem.fieldName;
    if (preferredFieldName && preferredFieldName !== 'ALL') return preferredFieldName;
    return fields[0]?.name || 'Medco Fariz';
  }, [existingTx, initialMatchedItem, preferredFieldName, fields]);

  // Shared header state
  const [selectedFieldName, setSelectedFieldName] = useState(initialFieldName);
  const [picName, setPicName] = useState(existingTx?.picName ?? defaultPicName);
  const [txDateInput, setTxDateInput] = useState(() =>
    toDateInputValue(existingTx?.txDate ?? new Date())
  );
  const [notes, setNotes] = useState(existingTx?.notes ?? '');

  // OUT multi-select MP destinations with search; IN independent source
  const [selectedDestinations, setSelectedDestinations] = useState<string[]>(() =>
    txType === 'OUT'
      ? parseDestinationSelection(existingTx?.destination, destinations[0]?.name ?? 'MP 7117')
      : []
  );
  const [inSource, setInSource] = useState(
    txType === 'IN' ? existingTx?.destination ?? 'Warehouse Pusat' : ''
  );
  const [destSearch, setDestSearch] = useState('');
  const [showQuickAddDest, setShowQuickAddDest] = useState(false);
  const [quickDestName, setQuickDestName] = useState('');

  // Edit single-row state
  const [selectedItemId, setSelectedItemId] = useState(
    existingTx?.itemId ?? initialMatchedItem?.id ?? ''
  );
  const [searchTerm, setSearchTerm] = useState(
    existingTx
      ? `${existingTx.itemNumber} - ${existingTx.itemName}`
      : prefillItemNumber ?? ''
  );
  const [onlyActiveField, setOnlyActiveField] = useState(true);
  const [quantity, setQuantity] = useState(existingTx ? String(existingTx.quantity) : '1');
  const [unitPriceOverride, setUnitPriceOverride] = useState(
    existingTx
      ? String(existingTx.unitPrice)
      : initialMatchedItem
        ? String(initialMatchedItem.unitPrice)
        : ''
  );

  // Batch multi-item state (used when creating IN / OUT)
  const [batchLines, setBatchLines] = useState<BatchLineDraft[]>(() => {
    if (existingTx) return [];
    if (initialMatchedItem) {
      return [
        {
          lineKey: `line_${initialMatchedItem.id}`,
          itemId: initialMatchedItem.id,
          itemNumber: initialMatchedItem.itemNumber,
          itemName: initialMatchedItem.itemName,
          quantity: 1,
          unit: initialMatchedItem.unit || 'ea',
          unitPrice: initialMatchedItem.unitPrice,
          qrCode: initialMatchedItem.qrCode || initialMatchedItem.itemNumber,
        },
      ];
    }
    if (prefillItemNumber && txType === 'IN') {
      return [
        {
          lineKey: `line_new_${Date.now()}`,
          itemNumber: prefillItemNumber,
          itemName: '',
          quantity: 1,
          unit: 'ea',
          unitPrice: 0,
          qrCode: prefillItemNumber,
          isNewDraft: true,
        },
      ];
    }
    return [];
  });

  const [showScanner, setShowScanner] = useState(Boolean(startScanner && !existingTx));
  const [scannerFeedback, setScannerFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [voiceItemListening, setVoiceItemListening] = useState(false);
  const [voiceItemInterim, setVoiceItemInterim] = useState('');
  const [voiceDestListening, setVoiceDestListening] = useState(false);
  const [voiceDestInterim, setVoiceDestInterim] = useState('');

  const filteredDestinationOptions = useMemo(() => {
    const baseNames = Array.from(
      new Set([
        ...destinations.map((d) => d.name.trim()).filter(Boolean),
        ...selectedDestinations,
      ])
    );
    if (!destSearch.trim()) return baseNames;
    return baseNames.filter((n) => matchesSmartSearch(destSearch, n));
  }, [destinations, selectedDestinations, destSearch]);

  const toggleDestination = (destName: string) => {
    setSelectedDestinations((prev) =>
      prev.includes(destName) ? prev.filter((d) => d !== destName) : [...prev, destName]
    );
    setError(null);
  };

  const summaryByItemId = useMemo(() => {
    const map = new Map<string, (typeof summaries)[number]>();
    summaries.forEach((s) => map.set(s.item.id, s));
    return map;
  }, [summaries]);

  const selectedSummary = useMemo(
    () => summaries.find((s) => s.item.id === selectedItemId) ?? null,
    [summaries, selectedItemId]
  );

  const filteredSummaries = useMemo(() => {
    const base = onlyActiveField
      ? summaries.filter(
          (s) => s.fieldName.trim().toLowerCase() === selectedFieldName.trim().toLowerCase()
        )
      : summaries;
    if (!searchTerm.trim()) return base.slice(0, 20);
    return base
      .filter((s) =>
        matchesSmartSearch(searchTerm, s.itemNumber, s.itemName, s.fieldName, s.item.qrCode || '')
      )
      .slice(0, 25);
  }, [summaries, searchTerm, onlyActiveField, selectedFieldName]);

  // Edit mode calculations
  const editUnitPrice =
    unitPriceOverride !== ''
      ? Math.max(0, Number(unitPriceOverride) || 0)
      : selectedSummary?.unitPrice ?? 0;
  const editQtyNum = Math.max(0, Number(quantity) || 0);
  const editAvailableWithoutSelf = useMemo(() => {
    if (!selectedSummary) return 0;
    if (!existingTx || existingTx.itemId !== selectedSummary.item.id) {
      return selectedSummary.sisaStock;
    }
    return existingTx.txType === 'OUT'
      ? selectedSummary.sisaStock + existingTx.quantity
      : selectedSummary.sisaStock - existingTx.quantity;
  }, [selectedSummary, existingTx]);

  const editProjectedSisa =
    txType === 'IN' ? editAvailableWithoutSelf + editQtyNum : editAvailableWithoutSelf - editQtyNum;

  const findSummaryByCode = (rawCode: string) => {
    const clean = rawCode.trim().toLowerCase();
    const inSelectedField = summaries.filter(
      (s) => s.fieldName.trim().toLowerCase() === selectedFieldName.trim().toLowerCase()
    );
    const matchIn = (pool: typeof summaries) =>
      pool.find(
        (s) =>
          (s.item.qrCode || '').trim().toLowerCase() === clean ||
          s.itemNumber.trim().toLowerCase() === clean ||
          s.itemName.trim().toLowerCase() === clean
      );
    return matchIn(inSelectedField) ?? matchIn(summaries) ?? null;
  };

  const handleAddSummaryToBatch = (summary: (typeof summaries)[number], delta = 1) => {
    setError(null);
    setScannerFeedback(null);
    let blockedMsg: string | null = null;

    setBatchLines((prev) => {
      const idx = prev.findIndex((l) => l.itemId === summary.item.id);
      const currentQty = idx >= 0 ? prev[idx].quantity : 0;
      const nextQty = currentQty + delta;

      if (txType === 'OUT' && summary.sisaStock - nextQty < 0) {
        blockedMsg = NEGATIVE_STOCK_ERROR_MESSAGE;
        return prev;
      }

      if (idx >= 0) {
        return prev.map((l, i) => (i === idx ? { ...l, quantity: nextQty } : l));
      }

      return [
        ...prev,
        {
          lineKey: `line_${summary.item.id}_${Date.now()}`,
          itemId: summary.item.id,
          itemNumber: summary.itemNumber,
          itemName: summary.itemName,
          quantity: Math.max(1, delta),
          unit: summary.item.unit || 'ea',
          unitPrice: summary.unitPrice,
          qrCode: summary.item.qrCode || summary.itemNumber,
        },
      ];
    });

    if (blockedMsg) {
      setError(blockedMsg);
      setScannerFeedback({ type: 'err', text: `${summary.itemNumber}: ${blockedMsg}` });
    } else {
      setScannerFeedback({
        type: 'ok',
        text: `+${delta} ${summary.itemNumber} (${summary.itemName})`,
      });
    }
  };

  const handlePosScanDecoded = (decoded: string) => {
    const clean = decoded.trim();
    if (!clean) return;

    if (isEditMode) {
      setShowScanner(false);
      const matched = findSummaryByCode(clean);
      if (matched) {
        setSelectedItemId(matched.item.id);
        setSearchTerm(`${matched.itemNumber} - ${matched.itemName}`);
        setUnitPriceOverride(String(matched.unitPrice));
        setError(null);
      } else {
        setSearchTerm(clean);
        setError(`Barang dengan kode "${clean}" belum ada di daftar Stock Field ini.`);
      }
      return;
    }

    const matched = findSummaryByCode(clean);
    if (matched) {
      // Ensure line stays aligned with batch field; if item belongs to another field on IN, keep or match by itemNumber
      if (
        txType === 'OUT' &&
        matched.fieldName.trim().toLowerCase() !== selectedFieldName.trim().toLowerCase()
      ) {
        const msg = `Barang "${matched.itemNumber}" tidak tersedia di Field ${selectedFieldName}. ${NEGATIVE_STOCK_ERROR_MESSAGE}`;
        setError(msg);
        setScannerFeedback({ type: 'err', text: msg });
        return;
      }
      handleAddSummaryToBatch(matched, 1);
      return;
    }

    if (txType === 'OUT') {
      setError(NEGATIVE_STOCK_ERROR_MESSAGE);
      setScannerFeedback({ type: 'err', text: `${clean}: ${NEGATIVE_STOCK_ERROR_MESSAGE}` });
      return;
    }

    // IN: add or increment draft row by itemNumber
    setError(null);
    setBatchLines((prev) => {
      const cleanLower = clean.toLowerCase();
      const idx = prev.findIndex((l) => l.itemNumber.trim().toLowerCase() === cleanLower);
      if (idx >= 0) {
        return prev.map((l, i) => (i === idx ? { ...l, quantity: l.quantity + 1 } : l));
      }
      return [
        ...prev,
        {
          lineKey: `line_scan_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          itemNumber: clean,
          itemName: '',
          quantity: 1,
          unit: 'ea',
          unitPrice: 0,
          qrCode: clean,
          isNewDraft: true,
        },
      ];
    });
    setScannerFeedback({
      type: 'ok',
      text: `+1 Barang baru ${clean} (lengkapi Nama Barang di daftar)`,
    });
  };

  const handleAddEmptyNewLine = () => {
    setBatchLines((prev) => [
      ...prev,
      {
        lineKey: `line_manual_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        itemNumber: '',
        itemName: '',
        quantity: 1,
        unit: 'ea',
        unitPrice: 0,
        qrCode: '',
        isNewDraft: true,
      },
    ]);
    setError(null);
  };

  const updateBatchLine = (lineKey: string, patch: Partial<BatchLineDraft>) => {
    setBatchLines((prev) =>
      prev.map((l) => (l.lineKey === lineKey ? { ...l, ...patch } : l))
    );
    setError(null);
  };

  const stepBatchQty = (lineKey: string, delta: number) => {
    const target = batchLines.find((l) => l.lineKey === lineKey);
    if (!target) return;
    const nextQty = Math.max(1, target.quantity + delta);
    if (txType === 'OUT' && target.itemId) {
      const sum = summaryByItemId.get(target.itemId);
      if (sum && sum.sisaStock - nextQty < 0) {
        setError(NEGATIVE_STOCK_ERROR_MESSAGE);
        return;
      }
    }
    updateBatchLine(lineKey, { quantity: nextQty });
  };

  const removeBatchLine = (lineKey: string) => {
    setBatchLines((prev) => prev.filter((l) => l.lineKey !== lineKey));
    setError(null);
  };

  const handleQuickAddDestination = async () => {
    const clean = quickDestName.trim();
    if (!clean) return;
    try {
      const created = await onAddDestination({ name: clean, description: '' });
      setSelectedDestinations((prev) => Array.from(new Set([...prev, created.name])));
      setQuickDestName('');
      setShowQuickAddDest(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menambah tujuan.');
    }
  };

  const resolvedDestinationString =
    txType === 'OUT'
      ? selectedDestinations.join(', ')
      : inSource.trim() || 'Warehouse Pusat';

  const hasBatchNegativeStock = useMemo(() => {
    if (txType !== 'OUT') return false;
    return batchLines.some((line) => {
      if (!line.itemId) return true;
      const sum = summaryByItemId.get(line.itemId);
      if (!sum) return true;
      return sum.sisaStock - line.quantity < 0;
    });
  }, [txType, batchLines, summaryByItemId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (txType === 'OUT' && selectedDestinations.length === 0) {
      setError('Pilih minimal 1 Tujuan Pemakaian (MP).');
      return;
    }

    const formattedDate = formatDisplayDate(txDateInput);

    if (isEditMode) {
      if (editQtyNum <= 0) {
        setError('Jumlah barang harus lebih dari 0.');
        return;
      }
      if (!selectedSummary) {
        setError('Pilih barang terlebih dahulu.');
        return;
      }
      if (txType === 'OUT' && editProjectedSisa < 0) {
        setError(NEGATIVE_STOCK_ERROR_MESSAGE);
        return;
      }

      setSaving(true);
      try {
        const resolvedFieldName = (selectedSummary.fieldName || selectedFieldName).trim();
        const matchedField = fields.find(
          (f) => f.name.trim().toLowerCase() === resolvedFieldName.toLowerCase()
        );
        await onSave({
          txType,
          fieldId: selectedSummary.item.fieldId || matchedField?.id || 'general',
          fieldName: resolvedFieldName || 'Medco Fariz',
          itemId: selectedSummary.item.id,
          itemNumber: selectedSummary.itemNumber,
          itemName: selectedSummary.itemName,
          quantity: editQtyNum,
          unitPrice: editUnitPrice,
          destination: resolvedDestinationString,
          picName: picName.trim() || defaultPicName,
          txDate: formattedDate,
          notes: notes.trim(),
        });
        onClose();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Gagal menyimpan perubahan transaksi.');
      } finally {
        setSaving(false);
      }
      return;
    }

    // Batch Create Mode
    if (batchLines.length === 0) {
      setError('Tambahkan minimal 1 barang (via Daftar Stock, Scan QR/Barcode, atau Barang Baru).');
      return;
    }

    for (const line of batchLines) {
      if (!line.itemNumber.trim() || !line.itemName.trim()) {
        setError('Lengkapi Nomor Barang dan Nama Barang untuk semua baris yang ditambahkan.');
        return;
      }
      if (line.quantity <= 0) {
        setError(`Jumlah untuk "${line.itemNumber}" harus lebih dari 0.`);
        return;
      }
    }

    if (hasBatchNegativeStock) {
      setError(NEGATIVE_STOCK_ERROR_MESSAGE);
      return;
    }

    setSaving(true);
    try {
      const matchedField = fields.find(
        (f) => f.name.trim().toLowerCase() === selectedFieldName.trim().toLowerCase()
      );
      if (onSaveBatch) {
        await onSaveBatch({
          txType,
          fieldId: matchedField?.id,
          fieldName: selectedFieldName,
          destination: resolvedDestinationString,
          picName: picName.trim() || defaultPicName,
          txDate: formattedDate,
          notes: notes.trim(),
          lines: batchLines.map((l) => ({
            itemId: l.itemId,
            itemNumber: l.itemNumber.trim(),
            itemName: l.itemName.trim(),
            quantity: l.quantity,
            unit: l.unit,
            unitPrice: l.unitPrice,
            qrCode: l.qrCode || l.itemNumber.trim(),
          })),
        });
      } else {
        for (const line of batchLines) {
          let itemId = line.itemId || '';
          let itemFieldId = matchedField?.id || 'general';
          let itemFieldName = selectedFieldName;
          if (!itemId) {
            const created = await onCreateManualItem({
              fieldId: itemFieldId,
              fieldName: itemFieldName,
              itemNumber: line.itemNumber.trim(),
              itemName: line.itemName.trim(),
              initialStock: 0,
              unitPrice: line.unitPrice,
              qrCode: line.qrCode || line.itemNumber.trim(),
              unit: line.unit || 'ea',
            });
            itemId = created.id;
            itemFieldId = created.fieldId;
            itemFieldName = created.fieldName;
          }
          await onSave({
            txType,
            fieldId: itemFieldId,
            fieldName: itemFieldName,
            itemId,
            itemNumber: line.itemNumber.trim(),
            itemName: line.itemName.trim(),
            quantity: line.quantity,
            unitPrice: line.unitPrice,
            destination: resolvedDestinationString,
            picName: picName.trim() || defaultPicName,
            txDate: formattedDate,
            notes: notes.trim(),
          });
        }
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan transaksi.');
    } finally {
      setSaving(false);
    }
  };

  const totalBatchQty = batchLines.reduce((acc, l) => acc + l.quantity, 0);

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/60 p-0 backdrop-blur-xs sm:items-center sm:p-4">
        <div className="max-h-[95vh] w-full max-w-3xl overflow-y-auto rounded-t-3xl border border-slate-200 bg-white p-4 shadow-2xl sm:rounded-2xl sm:p-5">
          {/* Header */}
          <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <span
                className={`inline-block rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide ${
                  txType === 'IN' ? 'bg-emerald-100 text-emerald-700' : 'bg-[#EEF5FF] text-[#1554B5]'
                }`}
              >
                {txType === 'IN' ? 'Barang Masuk (IN)' : 'Barang Keluar / Pemakaian (OUT)'}
              </span>
              <h3 className="mt-1 text-base font-extrabold text-[#162742]">
                {existingTx
                  ? `Edit Transaksi ${txType}`
                  : txType === 'IN'
                    ? 'Input Banyak Barang Masuk (IN) & Scan POS'
                    : 'Input Banyak Barang Keluar (OUT) & Scan POS'}
              </h3>
              <p className="text-[11px] text-slate-500">
                {existingTx
                  ? 'Perbarui detail transaksi. Tanggal otomatis rapi (8 Nov 2026).'
                  : 'Scan QR/Barcode beruntun otomatis +1, atau pilih banyak barang lalu klik Simpan Semua.'}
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

          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            {/* Step 1: Metadata (Field, Real Date Calendar Picker, PIC) */}
            <div className="grid gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-[11px] font-bold text-slate-700">
                  Penempatan / Field *
                </label>
                <select
                  value={selectedFieldName}
                  disabled={isEditMode}
                  onChange={(e) => {
                    setSelectedFieldName(e.target.value);
                    setError(null);
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-[#162742] outline-none focus:border-[#1554B5] disabled:bg-slate-100"
                >
                  {fields.map((f) => (
                    <option key={f.id} value={f.name}>
                      {f.name}
                    </option>
                  ))}
                  {selectedFieldName &&
                    !fields.some((f) => f.name.toLowerCase() === selectedFieldName.toLowerCase()) && (
                      <option value={selectedFieldName}>{selectedFieldName}</option>
                    )}
                </select>
              </div>

              <div>
                <label className="mb-1 flex items-center justify-between text-[11px] font-bold text-slate-700">
                  <span>Tanggal *</span>
                  <span className="rounded bg-[#EEF5FF] px-1.5 py-0.5 text-[10px] font-extrabold text-[#1554B5]">
                    {formatDisplayDate(txDateInput)}
                  </span>
                </label>
                <div className="relative">
                  <Calendar className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[#1554B5]" />
                  <input
                    type="date"
                    value={txDateInput}
                    onChange={(e) => setTxDateInput(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-8 pr-2.5 text-xs font-bold text-[#162742] outline-none focus:border-[#1554B5]"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-bold text-slate-700">
                  PIC / Petugas
                </label>
                <input
                  type="text"
                  value={picName}
                  onChange={(e) => setPicName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-[#162742] outline-none focus:border-[#1554B5]"
                />
              </div>
            </div>

            {/* Step 2: OUT Multi-Select Searchable MP Destinations OR IN Source */}
            {txType === 'OUT' ? (
              <div className="rounded-2xl border border-[#BFD5F8] bg-[#EEF5FF]/50 p-3.5">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <label className="text-xs font-extrabold text-[#162742]">
                      Tujuan Pemakaian (MP) — Bisa Pilih Lebih Dari Satu *
                    </label>
                    <p className="text-[11px] text-slate-500">
                      Semua barang keluar yang di-scan atau dipilih dalam form ini otomatis memakai tujuan yang sama.
                    </p>
                  </div>
                  {canManageDestinations && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowQuickAddDest(!showQuickAddDest)}
                        className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-[#1554B5] shadow-2xs hover:bg-[#EEF5FF]"
                      >
                        <Plus className="h-3 w-3" />
                        <span>Tambah Tujuan</span>
                      </button>
                      <button
                        type="button"
                        onClick={onOpenManageDestinations}
                        className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-slate-600 shadow-2xs hover:bg-slate-100"
                      >
                        <Edit3 className="h-3 w-3" />
                        <span>Kelola MP</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Selected MP summary */}
                {selectedDestinations.length > 0 && (
                  <div className="mb-2 flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] font-extrabold uppercase text-[#1554B5]">
                      Dipilih ({selectedDestinations.length}):
                    </span>
                    {selectedDestinations.map((dest) => (
                      <button
                        key={dest}
                        type="button"
                        onClick={() => toggleDestination(dest)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#1554B5] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#124596]"
                        title="Klik untuk batal memilih"
                      >
                        <span>{dest}</span>
                        <X className="h-3 w-3" />
                      </button>
                    ))}
                  </div>
                )}

                <div className="relative mb-2">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={voiceDestListening && voiceDestInterim ? voiceDestInterim : destSearch}
                    onChange={(e) => setDestSearch(e.target.value)}
                    placeholder="Cari nama MP / tujuan pemakaian (atau pakai suara)..."
                    className={`w-full rounded-xl border py-2 pl-8 text-xs font-semibold text-[#162742] outline-none ${
                      destSearch && !voiceDestListening ? 'pr-16' : 'pr-10'
                    } ${
                      voiceDestListening
                        ? 'border-red-300 bg-red-50/40 focus:border-red-400'
                        : 'border-slate-200 bg-white focus:border-[#1554B5]'
                    }`}
                  />
                  <div className="absolute right-1.5 top-1/2 flex -translate-y-1/2 items-center gap-1">
                    {destSearch && !voiceDestListening && (
                      <button
                        type="button"
                        onClick={() => setDestSearch('')}
                        className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                        title="Bersihkan pencarian MP"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <VoiceSearchButton
                      variant="inline"
                      compact
                      prompt="Ucapkan nama MP atau tujuan pemakaian..."
                      title="Cari tujuan MP pakai suara"
                      onListeningChange={(active, interim) => {
                        setVoiceDestListening(active);
                        setVoiceDestInterim(interim);
                      }}
                      onError={(msg) => setError(msg)}
                      onTranscript={(transcript) => {
                        const parsed = parseVoiceInventoryInstruction(transcript, {
                          allowTabAndFieldRouting: false,
                        });
                        const cleanDest = parsed.action === 'CLEAR' ? '' : parsed.searchQuery || transcript.trim();
                        setDestSearch(cleanDest);
                      }}
                    />
                  </div>
                </div>

                <div className="grid max-h-32 grid-cols-2 gap-1.5 overflow-y-auto rounded-xl border border-[#BFD5F8] bg-white p-2 sm:grid-cols-3">
                  {filteredDestinationOptions.length === 0 ? (
                    <div className="col-span-full py-2 text-center text-[11px] text-slate-500">
                      Tujuan tidak ditemukan.
                    </div>
                  ) : (
                    filteredDestinationOptions.map((dest) => {
                      const checked = selectedDestinations.includes(dest);
                      return (
                        <button
                          key={dest}
                          type="button"
                          onClick={() => toggleDestination(dest)}
                          className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-left text-xs font-bold transition ${
                            checked
                              ? 'border-[#1554B5] bg-[#EEF5FF] text-[#1554B5]'
                              : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          <span
                            className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                              checked
                                ? 'border-[#1554B5] bg-[#1554B5] text-white'
                                : 'border-slate-300 bg-white'
                            }`}
                          >
                            {checked && <Check className="h-3 w-3" />}
                          </span>
                          <span className="min-w-0 break-words leading-tight">{dest}</span>
                        </button>
                      );
                    })
                  )}
                </div>

                {showQuickAddDest && (
                  <div className="mt-2 flex gap-2">
                    <input
                      type="text"
                      value={quickDestName}
                      onChange={(e) => setQuickDestName(e.target.value)}
                      placeholder="Contoh: MP 7120"
                      className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#162742]"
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
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-3.5">
                <label className="mb-1 block text-xs font-extrabold text-[#162742]">
                  Sumber Barang Masuk
                </label>
                <input
                  type="text"
                  value={inSource}
                  onChange={(e) => setInSource(e.target.value)}
                  placeholder="Contoh: Warehouse Pusat / Vendor / No. PO / Transfer"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[#162742] outline-none focus:border-[#1554B5]"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {IN_SOURCE_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setInSource(preset)}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                        inSource === preset
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* EDIT MODE: Single item selector & qty */}
            {isEditMode ? (
              <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#162742]">Barang Transaksi</span>
                  <button
                    type="button"
                    onClick={() => setShowScanner(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#1554B5] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#124596]"
                  >
                    <QrCode className="h-3.5 w-3.5" />
                    <span>Scan QR Code</span>
                  </button>
                </div>

                {selectedSummary && (
                  <div className="rounded-xl border border-[#BFD5F8] bg-[#EEF5FF] p-3 text-xs">
                    <div className="font-extrabold text-[#162742]">
                      <span className="font-mono text-[#1554B5]">{selectedSummary.itemNumber}</span> —{' '}
                      {selectedSummary.itemName}
                    </div>
                    <div className="mt-2 grid grid-cols-3 gap-2 text-center">
                      <div className="rounded-lg bg-white p-1.5">
                        <div className="text-[10px] font-bold text-slate-500">Sisa Sebelumnya</div>
                        <div className="text-sm font-extrabold text-[#1554B5]">
                          {editAvailableWithoutSelf}
                        </div>
                      </div>
                      <div className="rounded-lg bg-white p-1.5">
                        <div className="text-[10px] font-bold text-slate-500">Qty Edit</div>
                        <div className="text-sm font-extrabold text-[#162742]">{editQtyNum}</div>
                      </div>
                      <div className="rounded-lg bg-white p-1.5">
                        <div className="text-[10px] font-bold text-slate-500">Sisa Setelah</div>
                        <div
                          className={`text-sm font-extrabold ${
                            editProjectedSisa < 0 ? 'text-red-600' : 'text-emerald-700'
                          }`}
                        >
                          {editProjectedSisa}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {txType === 'OUT' && editProjectedSisa < 0 && (
                  <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <span>{NEGATIVE_STOCK_ERROR_MESSAGE}</span>
                  </div>
                )}

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">Jumlah *</label>
                    <input
                      type="number"
                      min={1}
                      step="any"
                      value={quantity}
                      onChange={(e) => setQuantity(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-extrabold text-[#162742] outline-none focus:border-[#1554B5]"
                      required
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">Catatan</label>
                    <input
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Keterangan tambahan..."
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[#162742]"
                    />
                  </div>
                </div>
              </div>
            ) : (
              /* CREATE MODE: POS Scanner + Multi-Item Search Picker + Editable Batch Queue */
              <>
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-extrabold text-[#162742]">
                        Tambah Barang ke Daftar {txType === 'IN' ? 'Masuk' : 'Keluar'}
                      </div>
                      <p className="text-[11px] text-slate-500">
                        Bisa klik beberapa barang (E-0-00-01, E-002, dll) atau Scan POS berturut-turut (+1 ea).
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowScanner(true)}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#1554B5] px-3.5 py-2 text-xs font-extrabold text-white shadow-xs hover:bg-[#124596]"
                      >
                        <QrCode className="h-4 w-4" />
                        <span>Scan QR / Barcode POS (+1)</span>
                      </button>
                      {txType === 'IN' && (
                        <button
                          type="button"
                          onClick={handleAddEmptyNewLine}
                          className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-extrabold text-emerald-700 hover:bg-emerald-100"
                        >
                          <Plus className="h-4 w-4" />
                          <span>Barang Baru</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {scannerFeedback && (
                    <div
                      className={`mt-2.5 flex items-center justify-between rounded-xl border px-3 py-2 text-xs font-bold ${
                        scannerFeedback.type === 'err'
                          ? 'border-red-200 bg-red-50 text-red-700'
                          : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      }`}
                    >
                      <span>{scannerFeedback.text}</span>
                      <button
                        type="button"
                        onClick={() => setScannerFeedback(null)}
                        className="ml-2 rounded p-0.5 hover:bg-black/5"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <div className="relative min-w-0 flex-1">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={voiceItemListening && voiceItemInterim ? voiceItemInterim : searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        placeholder="Cari nomor/nama barang atau ucapkan suara..."
                        className={`min-h-[38px] w-full rounded-xl border py-2 pl-9 text-xs font-semibold text-[#162742] outline-none ${
                          searchTerm && !voiceItemListening ? 'pr-24 sm:pr-28' : 'pr-16 sm:pr-20'
                        } ${
                          voiceItemListening
                            ? 'border-red-300 bg-red-50/40 focus:border-red-400'
                            : 'border-slate-200 bg-white focus:border-[#1554B5]'
                        }`}
                      />
                      <div className="absolute right-1.5 top-1/2 flex -translate-y-1/2 items-center gap-1">
                        {searchTerm && !voiceItemListening && (
                          <button
                            type="button"
                            onClick={() => setSearchTerm('')}
                            title="Bersihkan pencarian barang"
                            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <VoiceSearchButton
                          variant="inline"
                          prompt="Ucapkan nama barang, nomor barang, atau katakan 'tambahkan ...'"
                          title="Cari atau tambahkan barang dengan suara"
                          onListeningChange={(active, interim) => {
                            setVoiceItemListening(active);
                            setVoiceItemInterim(interim);
                          }}
                          onError={(msg) => setScannerFeedback({ type: 'err', text: msg })}
                          onTranscript={(transcript) => {
                            const parsed = parseVoiceInventoryInstruction(transcript, {
                              availableFields: fields.map((f) => f.name),
                              allowTabAndFieldRouting: false,
                            });
                            if (parsed.action === 'CLEAR') {
                              setSearchTerm('');
                              setScannerFeedback({ type: 'ok', text: 'Pencarian barang dibersihkan.' });
                              return;
                            }
                            const query = (parsed.searchQuery || transcript).trim();
                            setSearchTerm(query);

                            if (parsed.action === 'ADD_ITEM' && query) {
                              const pool = onlyActiveField
                                ? summaries.filter(
                                    (s) =>
                                      s.fieldName.trim().toLowerCase() ===
                                      selectedFieldName.trim().toLowerCase()
                                  )
                                : summaries;
                              const matches = pool.filter((s) =>
                                matchesSmartSearch(
                                  query,
                                  s.itemNumber,
                                  s.itemName,
                                  s.fieldName,
                                  s.item.qrCode || ''
                                )
                              );
                              const exactCodeMatch = findSummaryByCode(query);
                              const targetSummary =
                                exactCodeMatch &&
                                (!onlyActiveField ||
                                  exactCodeMatch.fieldName.trim().toLowerCase() ===
                                    selectedFieldName.trim().toLowerCase())
                                  ? exactCodeMatch
                                  : matches.length === 1
                                    ? matches[0]
                                    : null;

                              if (targetSummary) {
                                handleAddSummaryToBatch(targetSummary, 1);
                                return;
                              }
                              setScannerFeedback({
                                type: 'ok',
                                text:
                                  matches.length > 1
                                    ? `Ditemukan ${matches.length} barang untuk "${query}" — silakan pilih dari daftar di bawah.`
                                    : `Tidak ditemukan barang "${query}" di daftar stok.`,
                              });
                              return;
                            }

                            setScannerFeedback({
                              type: 'ok',
                              text: `Pencarian suara: "${query}"`,
                            });
                          }}
                        />
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setOnlyActiveField((prev) => !prev)}
                      className={`rounded-xl border px-3 py-2 text-[11px] font-bold transition ${
                        onlyActiveField
                          ? 'border-[#1554B5] bg-[#EEF5FF] text-[#1554B5]'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {onlyActiveField ? `Field: ${selectedFieldName}` : 'Semua Field'}
                    </button>
                  </div>

                  <div className="mt-2 max-h-56 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200 bg-white">
                    {filteredSummaries.length === 0 ? (
                      <div className="p-3 text-center text-xs text-slate-500">
                        Barang tidak ditemukan di daftar Stock.
                        {txType === 'IN' && (
                          <>
                            {' '}
                            Klik <strong>+ Barang Baru</strong> untuk mendaftarkan barang baru.
                          </>
                        )}
                      </div>
                    ) : (
                      filteredSummaries.map((s) => {
                        const existingLine = batchLines.find((l) => l.itemId === s.item.id);
                        const depleted = txType === 'OUT' && s.sisaStock <= 0;
                        return (
                          <button
                            key={s.item.id}
                            type="button"
                            onClick={() => handleAddSummaryToBatch(s, 1)}
                            className={`flex w-full flex-col gap-1.5 px-3 py-2.5 text-left text-xs transition ${
                              existingLine
                                ? 'bg-[#EEF5FF]'
                                : depleted
                                  ? 'bg-red-50/40 hover:bg-red-50'
                                  : 'hover:bg-slate-50'
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-1.5">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="rounded bg-[#EAF2FF] px-1.5 py-0.5 font-mono text-[11px] font-extrabold text-[#1554B5]">
                                  {s.itemNumber}
                                </span>
                                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                                  {s.fieldName}
                                </span>
                              </div>
                              <span
                                className={`rounded-md px-2 py-0.5 text-[11px] font-extrabold ${
                                  s.sisaStock > 0
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : 'bg-red-50 text-red-700'
                                }`}
                              >
                                Sisa: {s.sisaStock} {s.item.unit || 'ea'}
                              </span>
                            </div>

                            <div className="flex items-end justify-between gap-2.5">
                              <div className="min-w-0 flex-1 whitespace-normal break-words text-[13px] font-bold leading-snug text-[#162742]">
                                {s.itemName}
                              </div>
                              <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#1554B5] px-2.5 py-1.5 text-[11px] font-bold text-white">
                                <Plus className="h-3 w-3" />
                                <span>{existingLine ? `+1 (${existingLine.quantity})` : 'Tambah'}</span>
                              </span>
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Batch Cart Queue */}
                <div className="rounded-2xl border border-[#BFD5F8] bg-white p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                    <div className="text-xs font-extrabold text-[#162742]">
                      Daftar Barang Akan Disimpan ({batchLines.length} item • Total {totalBatchQty} unit)
                    </div>
                    {batchLines.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setBatchLines([])}
                        className="text-[11px] font-bold text-red-600 hover:underline"
                      >
                        Kosongkan Daftar
                      </button>
                    )}
                  </div>

                  {batchLines.length === 0 ? (
                    <div className="py-6 text-center text-xs text-slate-500">
                      Belum ada barang di daftar. Pilih barang di atas atau tekan{' '}
                      <strong>Scan QR / Barcode POS (+1)</strong>.
                    </div>
                  ) : (
                    <div className="mt-2.5 space-y-2">
                      {batchLines.map((line, idx) => {
                        const sum = line.itemId ? summaryByItemId.get(line.itemId) : undefined;
                        const sisaAfter = sum
                          ? txType === 'OUT'
                            ? sum.sisaStock - line.quantity
                            : sum.sisaStock + line.quantity
                          : null;
                        const isOverStock = txType === 'OUT' && (sisaAfter === null || sisaAfter < 0);

                        return (
                          <div
                            key={line.lineKey}
                            className={`rounded-xl border p-2.5 ${
                              isOverStock
                                ? 'border-red-300 bg-red-50/70'
                                : 'border-slate-200 bg-slate-50/60'
                            }`}
                          >
                            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                              <div className="min-w-0 flex-1">
                                {line.isNewDraft ? (
                                  <div className="grid gap-1.5 sm:grid-cols-2">
                                    <input
                                      type="text"
                                      value={line.itemNumber}
                                      onChange={(e) =>
                                        updateBatchLine(line.lineKey, {
                                          itemNumber: e.target.value,
                                          qrCode: e.target.value,
                                        })
                                      }
                                      placeholder="Nomor Barang (cth: E-0-00-01) *"
                                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs font-bold text-[#162742]"
                                      required
                                    />
                                    <input
                                      type="text"
                                      value={line.itemName}
                                      onChange={(e) =>
                                        updateBatchLine(line.lineKey, { itemName: e.target.value })
                                      }
                                      placeholder="Nama Barang *"
                                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-[#162742]"
                                      required
                                    />
                                  </div>
                                ) : (
                                  <div>
                                    <div className="whitespace-normal break-words text-[13px] font-extrabold leading-snug text-[#162742]">
                                      <span className="mr-1 text-slate-400">#{idx + 1}</span>
                                      <span className="font-mono text-[#1554B5]">
                                        {line.itemNumber}
                                      </span>{' '}
                                      — {line.itemName}
                                    </div>
                                    {sum && (
                                      <div className="mt-0.5 text-[11px] font-semibold text-slate-500">
                                        Stok sekarang: <strong>{sum.sisaStock}</strong> • Setelah input:{' '}
                                        <strong
                                          className={
                                            sisaAfter !== null && sisaAfter < 0
                                              ? 'text-red-600'
                                              : 'text-emerald-700'
                                          }
                                        >
                                          {sisaAfter}
                                        </strong>
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>

                              {/* Big Mobile-Friendly Stepper */}
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => stepBatchQty(line.lineKey, -1)}
                                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 active:scale-95"
                                  aria-label="Kurangi jumlah"
                                >
                                  <Minus className="h-4 w-4" />
                                </button>
                                <input
                                  type="number"
                                  min={1}
                                  step="any"
                                  value={line.quantity}
                                  onChange={(e) => {
                                    const val = Math.max(1, Number(e.target.value) || 1);
                                    updateBatchLine(line.lineKey, { quantity: val });
                                  }}
                                  className="h-10 w-16 rounded-xl border border-slate-300 bg-white text-center text-sm font-extrabold text-[#162742] outline-none focus:border-[#1554B5]"
                                />
                                <button
                                  type="button"
                                  onClick={() => stepBatchQty(line.lineKey, 1)}
                                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#1554B5] bg-[#EEF5FF] text-[#1554B5] hover:bg-[#DDEAFF] active:scale-95"
                                  aria-label="Tambah jumlah"
                                >
                                  <Plus className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => removeBatchLine(line.lineKey)}
                                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-red-200 bg-red-50 text-red-600 hover:bg-red-100"
                                  title="Hapus dari daftar"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Catatan Batch (Opsional)
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Keterangan tambahan (berlaku untuk daftar barang di atas)..."
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-[#162742]"
                  />
                </div>
              </>
            )}

            {(error || hasBatchNegativeStock) && (
              <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-bold text-red-700">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error || NEGATIVE_STOCK_ERROR_MESSAGE}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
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
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving || hasBatchNegativeStock}
                  className={`min-h-[42px] rounded-xl px-5 py-2.5 text-xs font-extrabold text-white shadow-xs disabled:opacity-50 ${
                    txType === 'IN'
                      ? 'bg-emerald-600 hover:bg-emerald-700'
                      : 'bg-[#1554B5] hover:bg-[#124596]'
                  }`}
                >
                  {saving
                    ? 'Menyimpan...'
                    : existingTx
                      ? 'Simpan Perubahan'
                      : `Simpan Semua (${batchLines.length} Barang)`}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>

      {showScanner && (
        <QrScannerModal
          title={
            isEditMode
              ? 'Scan QR Code Barang'
              : `Scan POS ${txType === 'IN' ? 'Barang Masuk (IN)' : 'Barang Keluar (OUT)'}`
          }
          subtitle={
            isEditMode
              ? 'Arahkan kamera ke QR / Barcode barang.'
              : 'Kamera tetap menyala: setiap scan QR/Barcode otomatis menambah +1 ea ke daftar.'
          }
          continuousMode={!isEditMode}
          autoStart
          onScanSuccess={handlePosScanDecoded}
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
  availableFields?: string[];
  restrictedPlacement?: string | null;
  onDownloadTemplate: (fieldFilters?: string[]) => void;
  onImportRows: (params: {
    rows: ExcelImportStockRow[];
    syncToAllFields: boolean;
    onProgress?: (progress: ImportBatchProgress) => void;
  }) => Promise<{ createdCount: number; updatedCount: number; createdFieldsCount: number }>;
  onClose: () => void;
}

function toggleModalFilterValue(list: string[], value: string): string[] {
  const key = value.trim().toLowerCase();
  const exists = list.some((item) => item.trim().toLowerCase() === key);
  return exists ? list.filter((item) => item.trim().toLowerCase() !== key) : [...list, value];
}

export const InventoryImportModal: React.FC<InventoryImportModalProps> = ({
  availableFields = [],
  restrictedPlacement = null,
  onDownloadTemplate,
  onImportRows,
  onClose,
}) => {
  const [fileName, setFileName] = useState('');
  const [parsedRows, setParsedRows] = useState<ExcelImportStockRow[]>([]);
  const [downloadFieldFilters, setDownloadFieldFilters] = useState<string[]>(() =>
    restrictedPlacement?.trim() ? [restrictedPlacement.trim()] : []
  );
  const [importFieldFilters, setImportFieldFilters] = useState<string[]>(() =>
    restrictedPlacement?.trim() ? [restrictedPlacement.trim()] : []
  );
  const [syncToAllFields, setSyncToAllFields] = useState(true);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState<ImportBatchProgress | null>(null);
  const [error, setError] = useState<string | null>(null);

  const uniqueFields = useMemo(
    () => Array.from(new Set(parsedRows.map((r) => r.fieldName.trim()).filter(Boolean))),
    [parsedRows]
  );

  const effectiveImportFieldFilters = useMemo(
    () => (restrictedPlacement?.trim() ? [restrictedPlacement.trim()] : importFieldFilters),
    [restrictedPlacement, importFieldFilters]
  );

  const filteredParsedRows = useMemo(() => {
    if (effectiveImportFieldFilters.length === 0) return parsedRows;
    const allowedSet = new Set(effectiveImportFieldFilters.map((f) => f.trim().toLowerCase()));
    return parsedRows.filter((r) => allowedSet.has(r.fieldName.trim().toLowerCase()));
  }, [parsedRows, effectiveImportFieldFilters]);

  const previewRows = useMemo(
    () => filteredParsedRows.slice(0, IMPORT_PREVIEW_LIMIT),
    [filteredParsedRows]
  );

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setProgress(null);
    setFileName(file.name);
    if (!restrictedPlacement) {
      setImportFieldFilters(downloadFieldFilters);
    }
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
    if (filteredParsedRows.length === 0) return;
    setLoading(true);
    setError(null);
    setProgress({
      phase: 'PREPARING',
      message: 'Memulai import batch ke Katalog Master & Stok Per Field...',
      percent: 5,
      processed: 0,
      total: filteredParsedRows.length,
    });
    try {
      await onImportRows({
        rows: filteredParsedRows,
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
                Pilih Penempatan/Field sebelum download atau sebelum konfirmasi import agar tidak semua data terdownload/terimport.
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
          <div className="space-y-2.5 rounded-xl border border-[#BFD5F8] bg-[#EEF5FF] p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-[#162742]">
                <p className="font-bold text-[#1554B5]">Langkah 1: Download Database / Template Excel</p>
                <p className="text-[11px] text-slate-600">
                  Kolom: Field, Nomor Barang, Nama Barang, Jumlah, Harga Satuan, Total Harga, Satuan, Kode QR
                </p>
              </div>
              <button
                type="button"
                disabled={loading}
                onClick={() =>
                  onDownloadTemplate(
                    restrictedPlacement
                      ? [restrictedPlacement]
                      : downloadFieldFilters.length > 0
                        ? downloadFieldFilters
                        : undefined
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#1554B5] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#124596] disabled:opacity-50"
              >
                <Download className="h-4 w-4" />
                <span>
                  Download Database{' '}
                  {downloadFieldFilters.length > 0 ? `(${downloadFieldFilters.length} Field)` : '(Semua)'}
                </span>
              </button>
            </div>

            {!restrictedPlacement && availableFields.length > 0 && (
              <div className="rounded-lg border border-[#D5E2F4] bg-white p-2.5">
                <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold text-[#162742]">
                  <span className="inline-flex items-center gap-1">
                    <Filter className="h-3 w-3 text-[#1554B5]" />
                    Filter Field untuk Download ({downloadFieldFilters.length > 0 ? downloadFieldFilters.join(', ') : 'Semua Field'})
                  </span>
                  {downloadFieldFilters.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setDownloadFieldFilters([])}
                      className="text-[#1554B5] hover:underline"
                    >
                      Reset
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {availableFields.map((fName) => {
                    const active = downloadFieldFilters.some(
                      (s) => s.trim().toLowerCase() === fName.trim().toLowerCase()
                    );
                    return (
                      <button
                        key={fName}
                        type="button"
                        onClick={() =>
                          setDownloadFieldFilters((prev) => toggleModalFilterValue(prev, fName))
                        }
                        className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-bold ${
                          active
                            ? 'border-[#1554B5] bg-[#1554B5] text-white'
                            : 'border-slate-200 bg-slate-50 text-[#162742] hover:bg-[#EEF5FF]'
                        }`}
                      >
                        {active ? <CheckSquare className="h-3 w-3" /> : <Square className="h-3 w-3 text-slate-400" />}
                        <span>{fName}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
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
              {!restrictedPlacement && uniqueFields.length > 1 && (
                <div className="rounded-xl border border-[#D5E2F4] bg-[#F8FAFD] p-2.5">
                  <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold text-[#162742]">
                    <span>
                      Filter Baris yang Akan Di-Import ({effectiveImportFieldFilters.length > 0 ? `${effectiveImportFieldFilters.length} Field dipilih` : 'Semua Field'})
                    </span>
                    {importFieldFilters.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setImportFieldFilters([])}
                        className="text-[#1554B5] hover:underline"
                      >
                        Tampilkan Semua
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {uniqueFields.map((fName) => {
                      const active = importFieldFilters.some(
                        (s) => s.trim().toLowerCase() === fName.trim().toLowerCase()
                      );
                      return (
                        <button
                          key={fName}
                          type="button"
                          onClick={() =>
                            setImportFieldFilters((prev) => toggleModalFilterValue(prev, fName))
                          }
                          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-bold ${
                            active
                              ? 'border-emerald-600 bg-emerald-600 text-white'
                              : 'border-slate-200 bg-white text-[#162742] hover:bg-emerald-50'
                          }`}
                        >
                          {active ? <CheckSquare className="h-3 w-3" /> : <Square className="h-3 w-3 text-slate-400" />}
                          <span>{fName}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-[#162742]">
                <span>
                  Preview Ringkas: {previewRows.length} dari {filteredParsedRows.length} baris siap import (total file: {parsedRows.length})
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
                {filteredParsedRows.length > IMPORT_PREVIEW_LIMIT && (
                  <div className="bg-slate-50 px-3 py-1.5 text-center text-[11px] font-semibold text-slate-500">
                    ...dan {filteredParsedRows.length - IMPORT_PREVIEW_LIMIT} baris lainnya tetap ikut di-import ke batch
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
              disabled={loading || filteredParsedRows.length === 0}
              onClick={() => void handleSubmit()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              <Upload className="h-4 w-4" />
              <span>
                {loading
                  ? `Mengimport (${progress?.percent ?? 0}%)...`
                  : `Import ${filteredParsedRows.length} Baris ke Stock`}
              </span>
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
  availableFields?: string[];
  availableDestinations?: string[];
  availablePics?: string[];
  onDownloadTemplate: (filters?: {
    fieldFilters?: string[];
    destinationFilters?: string[];
    picFilters?: string[];
  }) => void;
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
  availableFields = [],
  availableDestinations = [],
  availablePics = [],
  onDownloadTemplate,
  onImportRows,
  onClose,
}) => {
  const [fileName, setFileName] = useState('');
  const [parsedRows, setParsedRows] = useState<ExcelImportTransactionRow[]>([]);
  const [downloadFields, setDownloadFields] = useState<string[]>(() =>
    restrictedPlacement?.trim() ? [restrictedPlacement.trim()] : []
  );
  const [downloadDestinations, setDownloadDestinations] = useState<string[]>([]);
  const [downloadPics, setDownloadPics] = useState<string[]>([]);

  const [importFields, setImportFields] = useState<string[]>(() =>
    restrictedPlacement?.trim() ? [restrictedPlacement.trim()] : []
  );
  const [importDestinations, setImportDestinations] = useState<string[]>([]);
  const [importPics, setImportPics] = useState<string[]>([]);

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
  const uniqueDests = useMemo(
    () => Array.from(new Set(parsedRows.map((r) => (r.destination || '').trim()).filter(Boolean))),
    [parsedRows]
  );
  const uniquePics = useMemo(
    () => Array.from(new Set(parsedRows.map((r) => (r.picName || '').trim()).filter(Boolean))),
    [parsedRows]
  );

  const effectiveImportFields = restrictedPlacement?.trim()
    ? [restrictedPlacement.trim()]
    : importFields;

  const filteredParsedRows = useMemo(() => {
    const fieldSet = new Set(effectiveImportFields.map((f) => f.trim().toLowerCase()));
    const destSet = new Set(importDestinations.map((d) => d.trim().toLowerCase()));
    const picSet = new Set(importPics.map((p) => p.trim().toLowerCase()));

    return parsedRows.filter((r) => {
      if (fieldSet.size > 0 && !fieldSet.has(r.fieldName.trim().toLowerCase())) return false;
      if (destSet.size > 0 && !destSet.has((r.destination || '').trim().toLowerCase())) return false;
      if (picSet.size > 0 && !picSet.has((r.picName || '').trim().toLowerCase())) return false;
      return true;
    });
  }, [parsedRows, effectiveImportFields, importDestinations, importPics]);

  const previewRows = useMemo(
    () => filteredParsedRows.slice(0, IMPORT_PREVIEW_LIMIT),
    [filteredParsedRows]
  );

  const eligibleRowsCount = filteredParsedRows.length;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setProgress(null);
    setFileName(file.name);
    if (!restrictedPlacement) {
      setImportFields(downloadFields);
    }
    setImportDestinations(downloadDestinations);
    setImportPics(downloadPics);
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
    if (filteredParsedRows.length === 0) return;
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
        rows: filteredParsedRows,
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
                Filter Penempatan/Field, {destLabel}, atau PIC sebelum download &amp; sebelum import.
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
            className={`space-y-2.5 rounded-xl border p-3 ${
              isOut ? 'border-amber-200 bg-amber-50/70' : 'border-emerald-200 bg-emerald-50/70'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-[#162742]">
                <p className={`font-bold ${isOut ? 'text-amber-800' : 'text-emerald-800'}`}>
                  Langkah 1: Download Database / Template {labelMode}
                </p>
                <p className="text-[11px] text-slate-600">
                  Kolom: Field, Nomor Barang, Nama Barang, Jumlah, {destLabel}, Tanggal, PIC, Ref Laporan, Catatan
                </p>
              </div>
              <button
                type="button"
                disabled={loading}
                onClick={() =>
                  onDownloadTemplate({
                    fieldFilters: restrictedPlacement
                      ? [restrictedPlacement]
                      : downloadFields.length > 0
                        ? downloadFields
                        : undefined,
                    destinationFilters:
                      downloadDestinations.length > 0 ? downloadDestinations : undefined,
                    picFilters: downloadPics.length > 0 ? downloadPics : undefined,
                  })
                }
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold text-white disabled:opacity-50 ${
                  isOut ? 'bg-amber-600 hover:bg-amber-700' : 'bg-emerald-600 hover:bg-emerald-700'
                }`}
              >
                <Download className="h-4 w-4" />
                <span>
                  Download Database{' '}
                  {downloadFields.length + downloadDestinations.length + downloadPics.length > 0
                    ? '(Sesuai Filter)'
                    : '(Semua)'}
                </span>
              </button>
            </div>

            {(!restrictedPlacement && availableFields.length > 0) ||
            availableDestinations.length > 0 ||
            availablePics.length > 0 ? (
              <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-2.5">
                {!restrictedPlacement && availableFields.length > 0 && (
                  <div>
                    <div className="mb-1 flex items-center justify-between text-[11px] font-bold text-[#162742]">
                      <span>Filter Field ({downloadFields.length > 0 ? downloadFields.join(', ') : 'Semua'})</span>
                      {downloadFields.length > 0 && (
                        <button type="button" onClick={() => setDownloadFields([])} className="text-[#1554B5] hover:underline">
                          Reset
                        </button>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {availableFields.map((fName) => {
                        const active = downloadFields.some(
                          (s) => s.trim().toLowerCase() === fName.trim().toLowerCase()
                        );
                        return (
                          <button
                            key={fName}
                            type="button"
                            onClick={() =>
                              setDownloadFields((prev) => toggleModalFilterValue(prev, fName))
                            }
                            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-bold ${
                              active
                                ? 'border-[#1554B5] bg-[#1554B5] text-white'
                                : 'border-slate-200 bg-slate-50 text-[#162742]'
                            }`}
                          >
                            {active ? <CheckSquare className="h-3 w-3" /> : <Square className="h-3 w-3 text-slate-400" />}
                            <span>{fName}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {availableDestinations.length > 0 && (
                  <div>
                    <div className="mb-1 flex items-center justify-between text-[11px] font-bold text-[#162742]">
                      <span>Filter {destLabel} ({downloadDestinations.length > 0 ? `${downloadDestinations.length} dipilih` : 'Semua'})</span>
                      {downloadDestinations.length > 0 && (
                        <button type="button" onClick={() => setDownloadDestinations([])} className="text-[#1554B5] hover:underline">
                          Reset
                        </button>
                      )}
                    </div>
                    <div className="flex max-h-20 flex-wrap gap-1 overflow-y-auto">
                      {availableDestinations.map((dest) => {
                        const active = downloadDestinations.some(
                          (s) => s.trim().toLowerCase() === dest.trim().toLowerCase()
                        );
                        return (
                          <button
                            key={dest}
                            type="button"
                            onClick={() =>
                              setDownloadDestinations((prev) => toggleModalFilterValue(prev, dest))
                            }
                            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-bold ${
                              active
                                ? 'border-emerald-600 bg-emerald-600 text-white'
                                : 'border-slate-200 bg-slate-50 text-[#162742]'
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

                {availablePics.length > 0 && (
                  <div>
                    <div className="mb-1 flex items-center justify-between text-[11px] font-bold text-[#162742]">
                      <span>Filter PIC ({downloadPics.length > 0 ? `${downloadPics.length} dipilih` : 'Semua'})</span>
                      {downloadPics.length > 0 && (
                        <button type="button" onClick={() => setDownloadPics([])} className="text-[#1554B5] hover:underline">
                          Reset
                        </button>
                      )}
                    </div>
                    <div className="flex max-h-20 flex-wrap gap-1 overflow-y-auto">
                      {availablePics.map((pic) => {
                        const active = downloadPics.some(
                          (s) => s.trim().toLowerCase() === pic.trim().toLowerCase()
                        );
                        return (
                          <button
                            key={pic}
                            type="button"
                            onClick={() =>
                              setDownloadPics((prev) => toggleModalFilterValue(prev, pic))
                            }
                            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-bold ${
                              active
                                ? 'border-[#0E9F8B] bg-[#0E9F8B] text-white'
                                : 'border-slate-200 bg-slate-50 text-[#162742]'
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
            ) : null}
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
              {((!restrictedPlacement && uniqueFields.length > 1) ||
                uniqueDests.length > 1 ||
                uniquePics.length > 1) && (
                <div className="space-y-2 rounded-xl border border-[#D5E2F4] bg-[#F8FAFD] p-2.5">
                  <div className="text-[11px] font-extrabold text-[#162742]">
                    Filter Baris yang Akan Di-Import ({eligibleRowsCount} dari {parsedRows.length} baris)
                  </div>
                  {!restrictedPlacement && uniqueFields.length > 1 && (
                    <div className="flex flex-wrap gap-1">
                      {uniqueFields.map((fName) => {
                        const active = importFields.some(
                          (s) => s.trim().toLowerCase() === fName.trim().toLowerCase()
                        );
                        return (
                          <button
                            key={fName}
                            type="button"
                            onClick={() =>
                              setImportFields((prev) => toggleModalFilterValue(prev, fName))
                            }
                            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-bold ${
                              active
                                ? 'border-[#1554B5] bg-[#1554B5] text-white'
                                : 'border-slate-200 bg-white text-[#162742]'
                            }`}
                          >
                            {active ? <CheckSquare className="h-3 w-3" /> : <Square className="h-3 w-3 text-slate-400" />}
                            <span>Field: {fName}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                  {uniqueDests.length > 1 && (
                    <div className="flex max-h-20 flex-wrap gap-1 overflow-y-auto">
                      {uniqueDests.map((dName) => {
                        const active = importDestinations.some(
                          (s) => s.trim().toLowerCase() === dName.trim().toLowerCase()
                        );
                        return (
                          <button
                            key={dName}
                            type="button"
                            onClick={() =>
                              setImportDestinations((prev) => toggleModalFilterValue(prev, dName))
                            }
                            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-bold ${
                              active
                                ? 'border-emerald-600 bg-emerald-600 text-white'
                                : 'border-slate-200 bg-white text-[#162742]'
                            }`}
                          >
                            {active ? <CheckSquare className="h-3 w-3" /> : <Square className="h-3 w-3 text-slate-400" />}
                            <span>{dName}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                  {uniquePics.length > 1 && (
                    <div className="flex max-h-20 flex-wrap gap-1 overflow-y-auto">
                      {uniquePics.map((pName) => {
                        const active = importPics.some(
                          (s) => s.trim().toLowerCase() === pName.trim().toLowerCase()
                        );
                        return (
                          <button
                            key={pName}
                            type="button"
                            onClick={() =>
                              setImportPics((prev) => toggleModalFilterValue(prev, pName))
                            }
                            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-bold ${
                              active
                                ? 'border-[#0E9F8B] bg-[#0E9F8B] text-white'
                                : 'border-slate-200 bg-white text-[#162742]'
                            }`}
                          >
                            {active ? <CheckSquare className="h-3 w-3" /> : <Square className="h-3 w-3 text-slate-400" />}
                            <span>PIC: {pName}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-[#162742]">
                <span>
                  Preview Ringkas: {previewRows.length} dari {eligibleRowsCount} baris siap di-import (total file: {parsedRows.length})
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
                      <th className="px-3 py-2">Catatan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {previewRows.map((r, idx) => (
                      <tr key={`${r.fieldName}_${r.itemNumber}_${idx}`}>
                        <td className="px-3 py-1.5 font-bold text-[#1554B5]">{r.fieldName}</td>
                        <td className="px-3 py-1.5 font-mono font-bold text-[#162742]">{r.itemNumber}</td>
                        <td className="px-3 py-1.5 text-[#162742]">{r.itemName}</td>
                        <td
                          className={`px-3 py-1.5 text-right font-extrabold ${
                            isOut ? 'text-amber-700' : 'text-emerald-700'
                          }`}
                        >
                          {isOut ? `-${r.quantity}` : `+${r.quantity}`}
                        </td>
                        <td className="px-3 py-1.5 text-slate-700">{r.destination || '-'}</td>
                        <td className="px-3 py-1.5 text-slate-600">
                          {formatDisplayDate(r.txDate)} {r.picName ? `(${r.picName})` : ''}
                        </td>
                        <td className="px-3 py-1.5 text-slate-500">{r.notes || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {filteredParsedRows.length > IMPORT_PREVIEW_LIMIT && (
                  <div className="bg-slate-50 px-3 py-1.5 text-center text-[11px] font-semibold text-slate-500">
                    ...dan {filteredParsedRows.length - IMPORT_PREVIEW_LIMIT} baris lainnya tetap ikut di-import ke batch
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

