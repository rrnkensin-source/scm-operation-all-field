import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Camera, ImagePlus, Loader2, RefreshCw, X } from 'lucide-react';

interface CameraCaptureModalProps {
  onCaptureFile: (file: File) => void;
  onClose: () => void;
}

function dataUrlToJpegFile(dataUrl: string, fileName: string): File | null {
  try {
    const parts = dataUrl.split(',');
    if (parts.length < 2) return null;
    const binaryStr = atob(parts[1]);
    const len = binaryStr.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i += 1) {
      bytes[i] = binaryStr.charCodeAt(i);
    }
    return new File([bytes], fileName, { type: 'image/jpeg' });
  } catch {
    return null;
  }
}

export function CameraCaptureModal({ onCaptureFile, onClose }: CameraCaptureModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [starting, setStarting] = useState(true);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [capturing, setCapturing] = useState(false);

  const stopStream = useCallback(() => {
    const activeStream = streamRef.current;
    if (activeStream) {
      activeStream.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // ignore
        }
      });
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const startCamera = useCallback(
    async (mode: 'environment' | 'user') => {
      stopStream();
      setStarting(true);
      setCameraError(null);

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setStarting(false);
        setCameraError(
          'Browser/WebView tidak mendukung akses kamera langsung. Gunakan tombol Kamera HP / Galeri di bawah.'
        );
        return;
      }

      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: mode },
              width: { ideal: 1024 },
              height: { ideal: 768 },
            },
            audio: false,
          });
        } catch {
          stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {
            // autoplay handles muted playsInline
          });
        }
      } catch (err) {
        const msg =
          err instanceof Error && err.message.trim()
            ? err.message
            : 'Izin kamera ditolak atau kamera sedang dipakai aplikasi lain.';
        setCameraError(
          `Kamera langsung tidak bisa dibuka (${msg}). Silakan pakai tombol Kamera HP / Galeri di bawah.`
        );
      } finally {
        setStarting(false);
      }
    },
    [stopStream]
  );

  useEffect(() => {
    void startCamera(facingMode);
    return () => {
      stopStream();
    };
  }, [facingMode, startCamera, stopStream]);

  const handleSnap = async () => {
    const video = videoRef.current;
    if (!video || capturing) return;
    const rawW = video.videoWidth || 960;
    const rawH = video.videoHeight || 720;
    if (rawW <= 0 || rawH <= 0) {
      setCameraError('Frame kamera belum siap. Tunggu sebentar atau pakai tombol Kamera HP / Galeri.');
      return;
    }

    // Clamp canvas dimensions to prevent WebView OOM crashes
    const scale = Math.max(rawW, rawH) > 1024 ? 1024 / Math.max(rawW, rawH) : 1;
    const width = Math.max(1, Math.round(rawW * scale));
    const height = Math.max(1, Math.round(rawH * scale));

    setCapturing(true);
    setCameraError(null);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        setCameraError('Perangkat gagal memproses canvas kamera. Gunakan Kamera HP / Galeri.');
        return;
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(video, 0, 0, width, height);

      const fileName = `camera_${Date.now()}.jpg`;
      let capturedFile: File | null = null;

      if (typeof canvas.toBlob === 'function') {
        const blob = await new Promise<Blob | null>((resolve) => {
          try {
            canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.82);
          } catch {
            resolve(null);
          }
        });
        if (blob) {
          capturedFile = new File([blob], fileName, { type: 'image/jpeg' });
        }
      }

      if (!capturedFile) {
        const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
        capturedFile = dataUrlToJpegFile(dataUrl, fileName);
      }

      if (!capturedFile) {
        setCameraError('Gagal mengambil foto langsung. Coba gunakan tombol Kamera HP / Galeri.');
        return;
      }

      stopStream();
      onCaptureFile(capturedFile);
    } catch {
      setCameraError('Terjadi kendala saat menyimpan hasil kamera. Gunakan tombol Kamera HP / Galeri.');
    } finally {
      setCapturing(false);
    }
  };

  const handleFallbackFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    stopStream();
    onCaptureFile(file);
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/80 p-4 backdrop-blur-sm"
      onClick={() => {
        stopStream();
        onClose();
      }}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-3xl border border-[#D5E2F4] bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#EBF2FC] px-4 py-3">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EAF2FF] text-[#1554B5]">
              <Camera className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-[#162742]">Kamera Dokumentasi</h3>
              <p className="text-[11px] text-[#526684]">Ambil foto langsung di lapangan</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              stopStream();
              onClose();
            }}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F1F6FD] text-[#526684] hover:bg-[#E5EFFC]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-4">
          <div className="relative overflow-hidden rounded-2xl bg-slate-950">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="aspect-[4/3] w-full object-cover"
            />
            {starting && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-950/80 text-white">
                <Loader2 className="h-6 w-6 animate-spin text-blue-400" />
                <span className="text-xs font-semibold">Membuka kamera...</span>
              </div>
            )}
          </div>

          {cameraError && (
            <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-medium text-amber-800">
              {cameraError}
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              disabled={starting || Boolean(cameraError)}
              onClick={() => setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'))}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#D5E2F4] bg-[#F8FBFF] px-3 py-2 text-xs font-bold text-[#162742] hover:bg-[#EAF2FF] disabled:opacity-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Putar Kamera
            </button>

            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#D5E2F4] bg-white px-3 py-2 text-xs font-bold text-[#1554B5] hover:bg-[#EAF2FF]">
              <ImagePlus className="h-3.5 w-3.5" />
              <span>Kamera HP / Galeri</span>
              <input
                type="file"
                accept="image/*"
                capture="environment"
                className="sr-only"
                onChange={handleFallbackFile}
              />
            </label>

            <button
              type="button"
              disabled={starting || Boolean(cameraError) || capturing}
              onClick={() => void handleSnap()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1554B5] px-4 py-2 text-xs font-extrabold text-white shadow-sm hover:bg-[#124596] disabled:opacity-50"
            >
              <Camera className="h-4 w-4" />
              <span>{capturing ? 'Memproses...' : 'Ambil Foto'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
