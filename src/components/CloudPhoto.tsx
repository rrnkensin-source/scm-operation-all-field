import { useEffect, useState } from 'react';
import { ImageOff, Loader2, X } from 'lucide-react';
import { resolvePhotoUrl } from '../services/photoService';

interface CloudPhotoProps {
  uri: string;
  alt: string;
  className?: string;
  onClick?: (resolvedUrl: string) => void;
}

export function CloudPhoto({ uri, alt, className = '', onClick }: CloudPhotoProps) {
  const [resolvedUrl, setResolvedUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setFailed(false);
    resolvePhotoUrl(uri)
      .then((url) => {
        if (!active) return;
        if (url) {
          setResolvedUrl(url);
          setFailed(false);
        } else {
          setResolvedUrl(null);
          setFailed(true);
        }
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setFailed(true);
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [uri]);

  if (loading) {
    return (
      <div
        className={`flex items-center justify-center bg-[#EBF2FC] text-[#526684] ${className}`}
      >
        <Loader2 className="h-5 w-5 animate-spin text-[#1554B5]" />
      </div>
    );
  }

  if (failed || !resolvedUrl) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-1 bg-[#EBF2FC] text-[#7D90AC] ${className}`}
      >
        <ImageOff className="h-5 w-5" />
        <span className="text-[10px]">Gagal muat</span>
      </div>
    );
  }

  return (
    <img
      src={resolvedUrl}
      alt={alt}
      onClick={() => onClick?.(resolvedUrl)}
      className={`object-cover ${onClick ? 'cursor-pointer' : ''} ${className}`}
    />
  );
}

interface PhotoLightboxModalProps {
  imageUrl: string | null;
  caption?: string;
  onClose: () => void;
}

export function PhotoLightboxModal({ imageUrl, caption, onClose }: PhotoLightboxModalProps) {
  if (!imageUrl) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#162742]/80 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative max-h-[90vh] w-full max-w-3xl overflow-hidden rounded-2xl border border-[#D5E2F4] bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#D5E2F4] px-4 py-3">
          <p className="text-sm font-bold text-[#162742]">{caption || 'Preview Dokumentasi'}</p>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[#EBF2FC] text-[#162742] hover:bg-[#D6E6FF]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex max-h-[80vh] items-center justify-center bg-[#0F172A] p-2">
          <img
            src={imageUrl}
            alt={caption || 'Preview Foto'}
            className="max-h-[75vh] w-auto rounded-lg object-contain"
          />
        </div>
      </div>
    </div>
  );
}
