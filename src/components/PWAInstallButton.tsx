import React, { useState } from 'react';
import { CheckCircle2, Share, Smartphone, WifiOff, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

interface PWAInstallButtonProps {
  compact?: boolean;
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false, className = '' }) => {
  const { canNativePrompt, isInstalled, isIOS, promptInstall } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);

  const handleClick = async () => {
    if (isInstalled) return;
    if (canNativePrompt) {
      const outcome = await promptInstall();
      if (outcome === 'unavailable') {
        setShowGuideModal(true);
      }
    } else {
      setShowGuideModal(true);
    }
  };

  return (
    <>
      {isInstalled ? (
        <div
          className={`inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700 ${className}`}
          title="Aplikasi sudah terinstal"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>Terinstal</span>
        </div>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          className={`inline-flex items-center justify-center gap-2 rounded-xl border border-[#BFD5F8] bg-[#EEF5FF] px-3 py-1.5 text-xs font-bold text-[#1554B5] shadow-xs transition hover:bg-[#DDEAFF] active:scale-[0.98] whitespace-nowrap ${className}`}
          title="Pasang aplikasi ke perangkat Anda"
        >
          <img
            src="/pwa-192x192.png"
            alt="Logo SCM Operation & EII"
            className="h-5 w-5 shrink-0 rounded-full bg-white object-contain"
          />
          <span>{compact ? 'Install App' : 'Pasang di Perangkat'}</span>
        </button>
      )}

      {showGuideModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src="/pwa-192x192.png"
                  alt="SCM Operation & EII"
                  className="h-12 w-12 rounded-full border border-slate-200 bg-white object-contain shadow-xs"
                />
                <div>
                  <h3 className="text-base font-extrabold text-[#162742]">
                    SCM Operation &amp; EII
                  </h3>
                  <p className="text-xs text-slate-500">Pasang aplikasi ke layar utama HP atau Desktop</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700">
              {isIOS ? (
                <>
                  <div className="flex items-center gap-2 font-bold text-[#162742]">
                    <Smartphone className="h-4 w-4 text-[#1554B5]" />
                    <span>Cara Instal di iPhone / iPad (Safari):</span>
                  </div>
                  <ol className="list-decimal space-y-1.5 pl-4">
                    <li>
                      Ketuk ikon <strong>Bagikan / Share</strong> (<Share className="inline h-3.5 w-3.5 text-[#1554B5]" />) di bar Safari.
                    </li>
                    <li>
                      Pilih menu <strong>Add to Home Screen / Tambah ke Layar Utama</strong>.
                    </li>
                    <li>
                      Ketuk <strong>Add</strong> untuk menambahkan ke layar utama.
                    </li>
                  </ol>
                </>
              ) : (
                <>
                  <div className="flex items-center gap-2 font-bold text-[#162742]">
                    <Smartphone className="h-4 w-4 text-[#1554B5]" />
                    <span>Cara Instal di Android / Desktop Chrome:</span>
                  </div>
                  <ol className="list-decimal space-y-1.5 pl-4">
                    <li>
                      Buka aplikasi di browser tab penuh (bukan preview iframe) jika tombol instal otomatis belum muncul.
                    </li>
                    <li>
                      Ketuk menu browser (⋮ di kanan atas) lalu pilih <strong>Install app / Instal aplikasi</strong> atau ikon instal di address bar.
                    </li>
                    <li>
                      Aplikasi akan muncul di layar utama HP atau Desktop Anda.
                    </li>
                  </ol>
                </>
              )}
            </div>

            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="rounded-xl bg-[#1554B5] px-4 py-2 text-xs font-bold text-white hover:bg-[#124596]"
              >
                Mengerti
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineBanner: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;
  return (
    <div className="flex items-center justify-center gap-2 bg-amber-500 px-3 py-1.5 text-xs font-bold text-white">
      <WifiOff className="h-3.5 w-3.5 shrink-0" />
      <span>Mode Offline — Data tersimpan di cache lokal dan akan tersinkronisasi saat online kembali.</span>
    </div>
  );
};
