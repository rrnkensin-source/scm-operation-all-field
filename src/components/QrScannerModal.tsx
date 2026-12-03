import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import { Camera, CheckCircle2, ImageUp, Keyboard, QrCode, X } from 'lucide-react';

interface QrScannerModalProps {
  title?: string;
  subtitle?: string;
  continuousMode?: boolean;
  autoStart?: boolean;
  onScanSuccess: (decodedText: string) => void;
  onClose: () => void;
}

const SUPPORTED_FORMATS = [
  Html5QrcodeSupportedFormats.QR_CODE,
  Html5QrcodeSupportedFormats.CODE_128,
  Html5QrcodeSupportedFormats.CODE_39,
  Html5QrcodeSupportedFormats.EAN_13,
  Html5QrcodeSupportedFormats.EAN_8,
  Html5QrcodeSupportedFormats.UPC_A,
  Html5QrcodeSupportedFormats.UPC_E,
  Html5QrcodeSupportedFormats.ITF,
];

function playBeepSound() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1480, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.11);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.12);
    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 200);
  } catch {
    // ignore audio restriction
  }
}

export const QrScannerModal: React.FC<QrScannerModalProps> = ({
  title = 'Scan QR / Barcode Barang',
  subtitle,
  continuousMode = false,
  autoStart = true,
  onScanSuccess,
  onClose,
}) => {
  const rawId = useId();
  const readerElementId = `qr-reader-${rawId.replace(/[^a-zA-Z0-9]/g, '')}`;
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const lastScanRef = useRef<{ code: string; time: number }>({ code: '', time: 0 });
  const onScanRef = useRef(onScanSuccess);
  onScanRef.current = onScanSuccess;

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [manualCode, setManualCode] = useState('');
  const [scanCount, setScanCount] = useState(0);
  const [lastScannedBanner, setLastScannedBanner] = useState<string | null>(null);

  const stopCamera = useCallback(async () => {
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
  }, []);

  const handleDecodedCode = useCallback(
    (rawCode: string) => {
      const code = rawCode.trim();
      if (!code) return;

      if (continuousMode) {
        const now = Date.now();
        if (lastScanRef.current.code === code && now - lastScanRef.current.time < 1300) {
          return;
        }
        lastScanRef.current = { code, time: now };
        playBeepSound();
        setScanCount((c) => c + 1);
        setLastScannedBanner(`+1 Terdeteksi: ${code}`);
        onScanRef.current(code);
        return;
      }

      playBeepSound();
      void stopCamera().then(() => {
        onScanRef.current(code);
      });
    },
    [continuousMode, stopCamera]
  );

  const startCamera = useCallback(async () => {
    setCameraError(null);
    await stopCamera();

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError(
        'Kamera langsung tidak didukung di browser ini. Gunakan tombol Pilih Foto QR/Barcode atau ketik kode manual di bawah.'
      );
      return;
    }

    try {
      const html5Qr = new Html5Qrcode(readerElementId, {
        formatsToSupport: SUPPORTED_FORMATS,
        experimentalFeatures: { useBarCodeDetectorIfSupported: true },
        verbose: false,
      });
      scannerRef.current = html5Qr;

      const config = {
        fps: 12,
        qrbox: (viewfinderWidth: number, viewfinderHeight: number) => {
          const minEdge = Math.min(viewfinderWidth, viewfinderHeight);
          const box = Math.max(180, Math.min(270, Math.floor(minEdge * 0.72)));
          return { width: box, height: Math.floor(box * 0.85) };
        },
      };

      try {
        await html5Qr.start(
          { facingMode: 'environment' },
          config,
          (decodedText) => handleDecodedCode(decodedText),
          () => {}
        );
      } catch {
        const cameras = await Html5Qrcode.getCameras().catch(() => []);
        if (cameras.length > 0) {
          const backCam =
            cameras.find((c) => /back|rear|environment/i.test(c.label)) || cameras[cameras.length - 1];
          await html5Qr.start(
            backCam.id,
            config,
            (decodedText) => handleDecodedCode(decodedText),
            () => {}
          );
        } else {
          throw new Error('Kamera perangkat tidak ditemukan atau izin kamera belum diberikan.');
        }
      }
      setCameraActive(true);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Kamera tidak tersedia atau izin kamera ditolak browser.';
      setCameraError(msg);
      setCameraActive(false);
    }
  }, [handleDecodedCode, readerElementId, stopCamera]);

  useEffect(() => {
    if (autoStart) {
      const timer = window.setTimeout(() => {
        void startCamera();
      }, 150);
      return () => {
        window.clearTimeout(timer);
        void stopCamera();
      };
    }
    return () => {
      void stopCamera();
    };
  }, [autoStart, startCamera, stopCamera]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCameraError(null);
    try {
      await stopCamera();
      const html5Qr = new Html5Qrcode(readerElementId, {
        formatsToSupport: SUPPORTED_FORMATS,
        experimentalFeatures: { useBarCodeDetectorIfSupported: true },
        verbose: false,
      });
      const result = await html5Qr.scanFile(file, true);
      html5Qr.clear();
      if (continuousMode) {
        handleDecodedCode(result);
        void startCamera();
      } else {
        onScanRef.current(result.trim());
      }
    } catch {
      setCameraError('QR / Barcode tidak terbaca dari gambar tersebut. Pastikan gambar jelas & terang.');
    } finally {
      e.target.value = '';
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = manualCode.trim();
    if (!cleaned) return;
    if (continuousMode) {
      lastScanRef.current = { code: cleaned, time: Date.now() };
      playBeepSound();
      setScanCount((c) => c + 1);
      setLastScannedBanner(`+1 Ditambahkan: ${cleaned}`);
      onScanRef.current(cleaned);
      setManualCode('');
      return;
    }
    void stopCamera().then(() => {
      onScanRef.current(cleaned);
    });
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-900/75 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EEF5FF] text-[#1554B5]">
              <QrCode className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-[#162742]">{title}</h3>
              <p className="text-xs text-slate-500">
                {subtitle ||
                  (continuousMode
                    ? 'Mode Kasir POS Aktif: Setiap scan langsung menambah +1 barang'
                    : 'Scan QR / Barcode via kamera, foto, atau input kode manual')}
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
          {continuousMode && lastScannedBanner && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-extrabold text-emerald-800">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                {lastScannedBanner}
              </span>
              <span className="rounded-md bg-white px-2 py-0.5 text-[11px] tabular-nums text-emerald-700">
                Total Scan: {scanCount}
              </span>
            </div>
          )}

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-950/95">
            <div id={readerElementId} className="min-h-[210px] w-full" />
            {!cameraActive && (
              <div className="flex flex-col items-center justify-center px-4 pb-5 pt-2 text-center text-xs text-slate-300">
                <p className="mb-3">Aktifkan kamera untuk scan QR Code / Barcode langsung.</p>
                <div className="flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => void startCamera()}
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
            <div className="flex flex-wrap items-center justify-center gap-2">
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
              {continuousMode && (
                <button
                  type="button"
                  onClick={() => void stopCamera().then(onClose)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-1.5 text-xs font-extrabold text-white hover:bg-emerald-700"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Selesai ({scanCount})</span>
                </button>
              )}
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
                placeholder="Contoh: E-0-00-01 atau QR-1234"
                className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#162742] outline-none focus:border-[#1554B5]"
              />
              <button
                type="submit"
                disabled={!manualCode.trim()}
                className="rounded-xl bg-[#1554B5] px-4 py-2 text-xs font-bold text-white hover:bg-[#124596] disabled:opacity-50"
              >
                {continuousMode ? '+1 Tambah' : 'Gunakan'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
