import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Download, QrCode, X } from 'lucide-react';
import { formatRupiah, type InventoryItem } from '../models/eiModels';

interface QrCodeModalProps {
  item: InventoryItem;
  onClose: () => void;
}

export const QrCodeModal: React.FC<QrCodeModalProps> = ({ item, onClose }) => {
  const qrValue = (item.qrCode || item.itemNumber || item.id).trim();
  const [dataUrl, setDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(qrValue, {
      width: 320,
      margin: 2,
      color: {
        dark: '#0B1D36',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch((err) => {
        console.error('QR generation failed:', err);
      });
    return () => {
      active = false;
    };
  }, [qrValue]);

  const handleDownload = () => {
    if (!dataUrl) return;
    const link = document.createElement('a');
    link.href = dataUrl;
    const safeNum = item.itemNumber.replace(/[^a-zA-Z0-9_-]/g, '_');
    link.download = `QR_${safeNum}.png`;
    link.click();
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(qrValue);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EEF5FF] text-[#1554B5]">
              <QrCode className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-[#162742]">QR Code Barang Inventory</h3>
              <p className="text-xs text-slate-500">
                {item.fieldName} • {item.itemNumber}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 flex flex-col items-center rounded-2xl border border-slate-200 bg-slate-50 p-4">
          {dataUrl ? (
            <img
              src={dataUrl}
              alt={`QR Code ${item.itemNumber}`}
              className="h-56 w-56 rounded-xl border border-slate-200 bg-white p-2 shadow-xs"
            />
          ) : (
            <div className="flex h-56 w-56 items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white text-xs text-slate-400">
              Membuat QR Code...
            </div>
          )}

          <div className="mt-3 w-full rounded-xl border border-slate-200 bg-white p-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-500">Nomor Barang:</span>
              <span className="font-mono font-bold text-[#162742]">{item.itemNumber}</span>
            </div>
            <div className="mt-1 flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-500">Nama Barang:</span>
              <span className="text-right font-bold text-[#162742]">{item.itemName}</span>
            </div>
            <div className="mt-1 flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-500">Field:</span>
              <span className="font-bold text-[#1554B5]">{item.fieldName}</span>
            </div>
            <div className="mt-1 flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-500">Harga / Unit:</span>
              <span className="font-bold text-emerald-700">{formatRupiah(item.unitPrice)}</span>
            </div>
            <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-100 pt-2">
              <span className="font-semibold text-slate-500">Kode QR:</span>
              <span className="font-mono text-[11px] font-bold text-slate-700">{qrValue}</span>
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
            <span>{copied ? 'Tersalin' : 'Salin Kode'}</span>
          </button>
          <button
            type="button"
            onClick={handleDownload}
            disabled={!dataUrl}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1554B5] px-4 py-2 text-xs font-bold text-white hover:bg-[#124596] disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            <span>Download PNG</span>
          </button>
        </div>
      </div>
    </div>
  );
};
