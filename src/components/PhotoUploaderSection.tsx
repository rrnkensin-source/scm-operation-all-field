import { useState, type ChangeEvent } from 'react';
import { Camera, ImagePlus, Loader2, Trash2, ZoomIn } from 'lucide-react';
import { EiSeedDefaults } from '../models/eiModels';
import { uploadPhotoToDrive } from '../services/photoService';
import { CameraCaptureModal } from './CameraCaptureModal';
import { CloudPhoto } from './CloudPhoto';

interface PhotoUploaderSectionProps {
  title: string;
  photos: string[];
  onChange: (nextPhotos: string[]) => void;
  onPreview: (resolvedUrl: string, caption: string) => void;
  onToast?: (msg: string) => void;
  disabled?: boolean;
}

export function PhotoUploaderSection({
  title,
  photos,
  onChange,
  onPreview,
  onToast,
  disabled = false,
}: PhotoUploaderSectionProps) {
  const [isUploading, setIsUploading] = useState(false);
  const [showCameraModal, setShowCameraModal] = useState(false);

  const remainingSlots = Math.max(0, EiSeedDefaults.MAX_PHOTOS_PER_SECTION - photos.length);

  const uploadFiles = async (files: File[]) => {
    if (files.length === 0) return;

    if (remainingSlots <= 0) {
      onToast?.(`Maksimal ${EiSeedDefaults.MAX_PHOTOS_PER_SECTION} foto per bagian.`);
      return;
    }

    const toProcess = files.slice(0, remainingSlots);
    setIsUploading(true);
    try {
      const uploadedUris: string[] = [];
      for (const file of toProcess) {
        const storedUri = await uploadPhotoToDrive(file);
        uploadedUris.push(storedUri);
      }
      const next = Array.from(new Set([...photos, ...uploadedUris])).slice(
        0,
        EiSeedDefaults.MAX_PHOTOS_PER_SECTION
      );
      onChange(next);
      onToast?.(`${uploadedUris.length} foto berhasil dikompres & disimpan.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal mengunggah foto.';
      onToast?.(msg);
    } finally {
      setIsUploading(false);
    }
  };

  const handleFilesSelected = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    await uploadFiles(files);
  };

  const handleRemove = (indexToRemove: number) => {
    onChange(photos.filter((_, idx) => idx !== indexToRemove));
  };

  return (
    <div className="rounded-2xl border border-[#D5E2F4] bg-[#F1F6FD]/70 p-3.5">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold text-[#162742]">{title}</p>
          <p className="text-[11px] text-[#526684]">
            Maksimal {EiSeedDefaults.MAX_PHOTOS_PER_SECTION} foto ({photos.length}/
            {EiSeedDefaults.MAX_PHOTOS_PER_SECTION}) • Tersimpan Offline &amp; Otomatis Sinkron Google Sheets
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={disabled || isUploading || remainingSlots === 0}
            onClick={() => setShowCameraModal(true)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#D6E6FF] bg-[#EAF2FF] px-3 py-1.5 text-xs font-bold text-[#1554B5] transition hover:bg-[#D6E6FF] disabled:opacity-50"
          >
            <Camera className="h-3.5 w-3.5" />
            Kamera
          </button>

          <label
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#1554B5] bg-[#1554B5] px-3 py-1.5 text-xs font-bold text-white transition hover:bg-[#2573E8] ${
              disabled || isUploading || remainingSlots === 0 ? 'pointer-events-none opacity-50' : ''
            }`}
          >
            {isUploading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <ImagePlus className="h-3.5 w-3.5" />
            )}
            <span>{isUploading ? 'Mengunggah...' : 'Pilih Foto'}</span>
            <input
              type="file"
              accept="image/*"
              multiple
              className="sr-only"
              onChange={handleFilesSelected}
              disabled={disabled || isUploading || remainingSlots === 0}
            />
          </label>
        </div>
      </div>

      {photos.length === 0 ? (
        <div className="flex h-20 items-center justify-center rounded-xl border border-dashed border-[#D5E2F4] bg-white/70 text-xs text-[#7D90AC]">
          Belum ada foto pada bagian ini
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {photos.map((uri, idx) => (
            <div
              key={`${uri}_${idx}`}
              className="group relative overflow-hidden rounded-xl border border-[#D5E2F4] bg-white shadow-xs"
            >
              <CloudPhoto
                uri={uri}
                alt={`${title} ${idx + 1}`}
                className="h-24 w-full"
                onClick={(url) => onPreview(url, `${title} #${idx + 1}`)}
              />
              <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-[#162742]/75 to-transparent px-2 py-1.5">
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-white">
                  <ZoomIn className="h-3 w-3" />#{idx + 1}
                </span>
                {!disabled && (
                  <button
                    type="button"
                    onClick={() => handleRemove(idx)}
                    title="Hapus foto"
                    className="flex h-6 w-6 items-center justify-center rounded-full bg-[#E11D48] text-white shadow hover:bg-rose-700"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {showCameraModal && (
        <CameraCaptureModal
          onCaptureFile={(file) => {
            setShowCameraModal(false);
            void uploadFiles([file]);
          }}
          onClose={() => setShowCameraModal(false)}
        />
      )}
    </div>
  );
}
