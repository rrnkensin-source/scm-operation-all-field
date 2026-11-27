import React, { useEffect, useId, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, ImageUp, Keyboard, QrCode, X } from 'lucide-react';

interface QrScannerModalProps {
  title?: string;
  onScanSuccess: (decodedText: string) => void;
  onClose: () => void;
}

export const QrScannerModal: React.FC<QrScannerModalProps> = ({
  title = 'Scan QR Code Barang',
  onScanSuccess,
  onClose,
}) => {
  const rawId = useId();
  const readerElementId = `qr-reader-${rawId.replace(/[^a-zA-Z0-9]/g, '')}`;
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [manualCode, setManualCode] = useState('');

  const stopCamera = async () => {
    const inst = scannerRef.current;
    if (!inst) return;
    try {
      if (inst.isScanning) {
        await inst.stop();
      }
      inst.clear();
    } catch {
      // ignore stop errors
    } finally {
      scannerRef.current = null;
      setCameraActive(false);
    }
  };

  useEffect(() => {
    return () => {
      void stopCamera();
    };
  }, []);

  const startCamera = async () => {
    setCameraError(null);
    await stopCamera();
    try {
      const html5Qr = new Html5Qrcode(readerElementId);
      scannerRef.current = html5Qr;
      await html5Qr.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        (decodedText) => {
          void stopCamera().then(() => {
            onScanSuccess(decodedText.trim());
          });
        },
        () => {
          // ignore per-frame decode misses
        }
      );
      setCameraActive(true);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Kamera tidak tersedia atau izin kamera ditolak browser.';
      setCameraError(msg);
      setCameraActive(false);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCameraError(null);
    try {
      await stopCamera();
      const html5Qr = new Html5Qrcode(readerElementId);
      const result = await html5Qr.scanFile(file, true);
      html5Qr.clear();
      onScanSuccess(result.trim());
    } catch {
      setCameraError('QR Code tidak terbaca dari gambar tersebut. Pastikan gambar jelas.');
    } finally {
      e.target.value = '';
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = manualCode.trim();
    if (!cleaned) return;
    void stopCamera().then(() => {
      onScanSuccess(cleaned);
    });
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/70 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EEF5FF] text-[#1554B5]">
              <QrCode className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-[#162742]">{title}</h3>
              <p className="text-xs text-slate-500">
                Scan via kamera, unggah foto QR, atau ketik kode QR / Nomor Barang
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void stopCamera().then(onClose)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-3">
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-950/95">
            <div id={readerElementId} className="min-h-[210px] w-full" />
            {!cameraActive && (
              <div className="flex flex-col items-center justify-center px-4 pb-5 pt-2 text-center text-xs text-slate-300">
                <p className="mb-3">Aktifkan kamera untuk scan QR Code langsung di lapangan.</p>
                <div className="flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={startCamera}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#1554B5] px-4 py-2 text-xs font-bold text-white hover:bg-[#124596]"
                  >
                    <Camera className="h-4 w-4" />
                    <span>Buka Kamera Scan</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-600 bg-slate-800 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-700"
                  >
                    <ImageUp className="h-4 w-4" />
                    <span>Pilih Foto QR</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleImageUpload}
          />

          {cameraActive && (
            <div className="flex justify-center gap-2">
              <button
                type="button"
                onClick={() => void stopCamera()}
                className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-1.5 text-xs font-bold text-red-700 hover:bg-red-100"
              >
                Matikan Kamera
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                <ImageUp className="h-4 w-4" />
                <span>Scan dari Foto</span>
              </button>
            </div>
          )}

          {cameraError && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
              {cameraError}
            </div>
          )}

          <form onSubmit={handleManualSubmit} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <label className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-600">
              <Keyboard className="h-3.5 w-3.5 text-[#1554B5]" />
              <span>Atau Input Kode QR / Nomor Barang Manual</span>
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                placeholder="Contoh: SP-001 atau QR-1234"
                className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#162742] outline-none focus:border-[#1554B5]"
              />
              <button
                type="submit"
                disabled={!manualCode.trim()}
                className="rounded-xl bg-[#1554B5] px-4 py-2 text-xs font-bold text-white hover:bg-[#124596] disabled:opacity-50"
              >
                Gunakan
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
