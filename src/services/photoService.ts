import { auth } from '../firebase/config';
import { FB_PHOTO_SCHEME } from '../models/eiModels';
import { hasAccessToken } from './authService';
import { downloadDriveFileAsDataUrl, uploadJpegToDrive } from './googleSheetsClient';

const MAX_PHOTO_DIMENSION_PX = 960;
const MAX_BASE64_CHARS = 700_000;
const photoDataUrlCache = new Map<string, string>();

export function extractPhotoId(uri: string): string | null {
  if (!uri) return null;
  if (uri.startsWith(FB_PHOTO_SCHEME)) {
    const id = uri.slice(FB_PHOTO_SCHEME.length).trim();
    return id || null;
  }
  const driveLinkMatch = /\/file\/d\/([a-zA-Z0-9_-]+)/.exec(uri);
  if (driveLinkMatch?.[1]) return driveLinkMatch[1];
  return null;
}

export async function compressImageFileToBase64(file: File): Promise<{ base64: string; dataUrl: string }> {
  const bitmapOrImg = await new Promise<HTMLImageElement>((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Gagal membaca berkas foto.'));
    };
    img.src = objectUrl;
  });

  const srcWidth = bitmapOrImg.naturalWidth || bitmapOrImg.width;
  const srcHeight = bitmapOrImg.naturalHeight || bitmapOrImg.height;
  const maxSide = Math.max(srcWidth, srcHeight);
  const scale = maxSide > MAX_PHOTO_DIMENSION_PX ? MAX_PHOTO_DIMENSION_PX / maxSide : 1;
  const targetW = Math.max(1, Math.round(srcWidth * scale));
  const targetH = Math.max(1, Math.round(srcHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas tidak tersedia untuk kompresi foto.');

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.drawImage(bitmapOrImg, 0, 0, targetW, targetH);

  const qualities = [0.78, 0.68, 0.56, 0.45, 0.35];
  for (const quality of qualities) {
    const dataUrl = canvas.toDataURL('image/jpeg', quality);
    const commaIdx = dataUrl.indexOf(',');
    const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
    if (base64.length >= 8 && base64.length <= MAX_BASE64_CHARS) {
      return { base64, dataUrl };
    }
  }

  const fallbackScale = maxSide > 640 ? 640 / maxSide : 0.7;
  canvas.width = Math.max(1, Math.round(srcWidth * fallbackScale));
  canvas.height = Math.max(1, Math.round(srcHeight * fallbackScale));
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmapOrImg, 0, 0, canvas.width, canvas.height);
  const dataUrl = canvas.toDataURL('image/jpeg', 0.45);
  const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
  if (base64.length < 8 || base64.length > MAX_BASE64_CHARS) {
    throw new Error('Ukuran foto terlalu besar setelah kompresi.');
  }
  return { base64, dataUrl };
}

export async function uploadPhotoToDrive(file: File): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid || !hasAccessToken()) {
    throw new Error('Silakan masuk dengan Google terlebih dahulu untuk mengunggah foto ke Drive.');
  }

  const { base64, dataUrl } = await compressImageFileToBase64(file);
  const fileName = `scm_eii_${Date.now()}_${Math.random().toString(16).slice(2, 8)}.jpg`;
  const driveFileId = await uploadJpegToDrive(base64, fileName);
  photoDataUrlCache.set(driveFileId, dataUrl);
  return `${FB_PHOTO_SCHEME}${driveFileId}`;
}

// Keep alias so any existing callers work seamlessly
export const uploadPhotoToFirestore = uploadPhotoToDrive;

export async function resolvePhotoUrl(uri: string): Promise<string | null> {
  const trimmed = (uri || '').trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('data:')) {
    return trimmed;
  }

  const fileId = extractPhotoId(trimmed);
  if (fileId) {
    const cached = photoDataUrlCache.get(fileId);
    if (cached) return cached;
    if (!hasAccessToken()) return null;
    try {
      const dataUrl = await downloadDriveFileAsDataUrl(fileId);
      if (dataUrl) {
        photoDataUrlCache.set(fileId, dataUrl);
      }
      return dataUrl;
    } catch (error) {
      console.warn(`Gagal memuat foto Google Drive (${fileId}):`, error);
      return null;
    }
  }

  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    return trimmed;
  }

  return null;
}
