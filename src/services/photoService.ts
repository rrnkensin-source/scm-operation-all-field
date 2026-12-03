import { getActiveUserId } from './authService';
import {
  downloadSheetPhotoAsDataUrl,
  SHEET_PHOTO_SCHEME,
  uploadCompressedPhotoToSheet,
} from './googleSheetsClient';

const MAX_SHEET_DATAURL_CHARS = 128_000;
const photoDataUrlCache = new Map<string, string>();

export function extractSheetPhotoId(uri: string): string | null {
  if (!uri) return null;
  if (uri.startsWith(SHEET_PHOTO_SCHEME)) {
    const id = uri.slice(SHEET_PHOTO_SCHEME.length).trim();
    return id || null;
  }
  return null;
}

function loadImageFromSrc(src: string): Promise<HTMLImageElement> {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Gagal mendekode gambar.'));
    img.src = src;
  });
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string' && reader.result) {
        resolve(reader.result);
      } else {
        reject(new Error('Data foto kosong.'));
      }
    };
    reader.onerror = () => reject(new Error('Gagal membaca file foto dari perangkat.'));
    reader.readAsDataURL(file);
  });
}

async function loadDrawableImage(
  file: File
): Promise<{
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
}> {
  // 1. Prefer createImageBitmap with resize hints when supported to avoid OOM on 24MP–48MP phone camera photos
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file, {
        resizeWidth: 1280,
        resizeQuality: 'medium',
      });
      if (bitmap.width > 0 && bitmap.height > 0) {
        return {
          source: bitmap,
          width: bitmap.width,
          height: bitmap.height,
          cleanup: () => {
            try {
              bitmap.close();
            } catch {
              // ignore
            }
          },
        };
      }
      bitmap.close();
    } catch {
      // Fallback safely below (some WebViews don't support resizeWidth option or specific formats)
    }
  }

  // 2. Try ObjectURL (fast, low memory)
  let objectUrl: string | null = null;
  try {
    objectUrl = URL.createObjectURL(file);
    const img = await loadImageFromSrc(objectUrl);
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    if (w > 0 && h > 0) {
      return {
        source: img,
        width: w,
        height: h,
        cleanup: () => {
          if (objectUrl) {
            try {
              URL.revokeObjectURL(objectUrl);
            } catch {
              // ignore
            }
          }
        },
      };
    }
  } catch {
    if (objectUrl) {
      try {
        URL.revokeObjectURL(objectUrl);
      } catch {
        // ignore
      }
    }
  }

  // 3. Android WebView content:// URI fallback via FileReader
  const dataUrl = await readFileAsDataUrl(file);
  const img = await loadImageFromSrc(dataUrl);
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  if (w <= 0 || h <= 0) {
    throw new Error('Dimensi gambar tidak valid.');
  }
  return {
    source: img,
    width: w,
    height: h,
    cleanup: () => {},
  };
}

async function compressImageForSheetStorage(file: File): Promise<string> {
  const loaded = await loadDrawableImage(file);
  try {
    const srcWidth = loaded.width;
    const srcHeight = loaded.height;
    const maxSide = Math.max(srcWidth, srcHeight);

    const dimensionTargets = [720, 560, 420, 320];
    const qualities = [0.68, 0.54, 0.42, 0.3];

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas tidak tersedia untuk kompresi foto.');

    for (const dim of dimensionTargets) {
      const scale = maxSide > dim ? dim / maxSide : 1;
      canvas.width = Math.max(1, Math.round(srcWidth * scale));
      canvas.height = Math.max(1, Math.round(srcHeight * scale));
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(loaded.source, 0, 0, canvas.width, canvas.height);

      for (const q of qualities) {
        const dataUrl = canvas.toDataURL('image/jpeg', q);
        if (dataUrl.length <= MAX_SHEET_DATAURL_CHARS) {
          return dataUrl;
        }
      }
    }

    const fallbackUrl = canvas.toDataURL('image/jpeg', 0.24);
    if (fallbackUrl.length <= MAX_SHEET_DATAURL_CHARS) {
      return fallbackUrl;
    }
    canvas.width = Math.max(1, Math.round(canvas.width * 0.7));
    canvas.height = Math.max(1, Math.round(canvas.height * 0.7));
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(loaded.source, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.25);
  } finally {
    loaded.cleanup();
  }
}

export async function uploadPhotoToDrive(file: File): Promise<string> {
  const uid = getActiveUserId();
  if (!uid) {
    throw new Error('Silakan isi identitas dan klik Masuk terlebih dahulu sebelum mengunggah foto.');
  }

  const sheetDataUrl = await compressImageForSheetStorage(file);
  const sheetPhotoId = await uploadCompressedPhotoToSheet(sheetDataUrl);
  const uri = `${SHEET_PHOTO_SCHEME}${sheetPhotoId}`;
  photoDataUrlCache.set(uri, sheetDataUrl);
  return uri;
}

export const uploadPhotoToFirestore = uploadPhotoToDrive;

export async function resolvePhotoUrl(uri: string): Promise<string | null> {
  const trimmed = (uri || '').trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('data:')) {
    return trimmed;
  }

  const sheetPhotoId = extractSheetPhotoId(trimmed);
  if (sheetPhotoId) {
    const cached = photoDataUrlCache.get(trimmed) || photoDataUrlCache.get(sheetPhotoId);
    if (cached) return cached;
    try {
      const dataUrl = await downloadSheetPhotoAsDataUrl(sheetPhotoId);
      if (dataUrl) {
        photoDataUrlCache.set(trimmed, dataUrl);
      }
      return dataUrl;
    } catch {
      return null;
    }
  }

  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    return trimmed;
  }

  return null;
}
