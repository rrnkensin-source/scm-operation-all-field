export interface VoiceInstructionResult {
  rawTranscript: string;
  searchQuery: string;
  targetTab?: 'IN' | 'OUT' | 'STOCK' | 'SISA_STOCK' | 'CATALOG';
  targetField?: string;
  action: 'CLEAR' | 'ADD_ITEM' | 'SEARCH';
  feedbackText: string;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionResultListLike {
  length: number;
  [index: number]: SpeechRecognitionResultLike;
}

interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: SpeechRecognitionResultListLike;
}

interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
  message?: string;
}

export interface SpeechRecognitionLike extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: ((this: SpeechRecognitionLike, ev: Event) => unknown) | null;
  onend: ((this: SpeechRecognitionLike, ev: Event) => unknown) | null;
  onerror: ((this: SpeechRecognitionLike, ev: SpeechRecognitionErrorEventLike) => unknown) | null;
  onresult: ((this: SpeechRecognitionLike, ev: SpeechRecognitionEventLike) => unknown) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

interface AndroidVoiceBridge {
  isAvailable?: () => boolean;
  startVoiceSearch: (prompt: string) => void;
}

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
    AndroidVoiceBridge?: AndroidVoiceBridge;
    __onAndroidVoiceResult?: (transcript: string) => void;
    __onAndroidVoiceError?: (errorMessage: string) => void;
  }
}

export function getWebSpeechConstructor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

export function hasAndroidVoiceBridge(): boolean {
  if (typeof window === 'undefined') return false;
  const bridge = window.AndroidVoiceBridge;
  if (!bridge || typeof bridge.startVoiceSearch !== 'function') return false;
  if (typeof bridge.isAvailable === 'function') {
    try {
      return Boolean(bridge.isAvailable());
    } catch {
      return true;
    }
  }
  return true;
}

export function isVoiceSearchSupported(): boolean {
  return Boolean(hasAndroidVoiceBridge() || getWebSpeechConstructor());
}

export function formatVoiceErrorMessage(codeOrMessage: string): string {
  const lower = (codeOrMessage || '').toLowerCase();
  if (lower.includes('not-allowed') || lower.includes('permission') || lower.includes('denied')) {
    return 'Izin mikrofon ditolak. Aktifkan izin mikrofon di browser / pengaturan aplikasi agar pencarian suara bisa digunakan.';
  }
  if (lower.includes('no-speech')) {
    return 'Suara tidak terdengar. Silakan klik ikon mikrofon lalu ucapkan nama atau nomor barang lebih jelas.';
  }
  if (lower.includes('audio-capture')) {
    return 'Mikrofon tidak terdeteksi di perangkat ini.';
  }
  if (lower.includes('network')) {
    return 'Koneksi pengenalan suara terganggu. Periksa jaringan internet Anda lalu coba lagi.';
  }
  if (lower.includes('aborted')) {
    return '';
  }
  if (lower.includes('unavailable') || lower.includes('not supported')) {
    return 'Pengenalan suara tidak tersedia di browser ini. Gunakan Chrome, Safari, atau aplikasi Android.';
  }
  return codeOrMessage || 'Gagal mengenali suara. Silakan coba lagi.';
}

export function normalizeSpokenSearchText(raw: string): string {
  let text = raw
    .trim()
    .replace(/[.,!?;:]+$/g, '')
    .replace(/\s+/g, ' ');

  // Help spoken part numbers like "e strip 001" or "mp minus 7117" -> "e-001"
  text = text.replace(/\b([a-z0-9]{1,4})\s+(?:strip|minus|dash)\s+([a-z0-9]{1,5})\b/gi, '$1-$2');
  text = text.replace(/\b([a-z0-9]{1,4})\s+(?:garis miring|slash)\s+([a-z0-9]{1,5})\b/gi, '$1/$2');

  return text.trim();
}

function compactAlphanumeric(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

/**
 * Smart text matcher for manual typing & voice search:
 * matches substring, multi-word tokens across fields, and compact alphanumeric codes (e.g. "e 001" -> "E-001").
 */
export function matchesSmartSearch(
  query: string,
  ...fields: Array<string | undefined | null>
): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;

  const cleanFields = fields.map((f) => (f || '').toLowerCase());
  if (cleanFields.some((f) => f.includes(q))) {
    return true;
  }

  const combined = cleanFields.join(' ');
  const tokens = q.split(/\s+/).filter(Boolean);
  if (tokens.length > 1 && tokens.every((t) => combined.includes(t))) {
    return true;
  }

  const compactQuery = compactAlphanumeric(q);
  if (compactQuery.length >= 2) {
    if (cleanFields.some((f) => compactAlphanumeric(f).includes(compactQuery))) {
      return true;
    }
  }

  return false;
}

export function parseVoiceInventoryInstruction(
  rawTranscript: string,
  options?: {
    availableFields?: string[];
    allowTabAndFieldRouting?: boolean;
  }
): VoiceInstructionResult {
  const cleaned = normalizeSpokenSearchText(rawTranscript);
  const lower = cleaned.toLowerCase();
  const allowRouting = options?.allowTabAndFieldRouting ?? true;
  const availableFields = options?.availableFields ?? [];

  if (
    /^(hapus pencarian|reset pencarian|bersihkan pencarian|kosongkan pencarian|reset|bersihkan|tampilkan semua|semua barang)$/i.test(
      lower
    )
  ) {
    return {
      rawTranscript,
      searchQuery: '',
      action: 'CLEAR',
      feedbackText: 'Pencarian barang dibersihkan.',
    };
  }

  let working = cleaned;
  let targetTab: VoiceInstructionResult['targetTab'];
  let targetField: string | undefined;
  let action: VoiceInstructionResult['action'] = 'SEARCH';

  // Detect add/pick intent (useful inside IN/OUT modal and quick command)
  if (/^(?:tolong\s+)?(?:tambahkan|tambah(?:\s+barang)?|masukkan|pilih(?:\s+barang)?|ambil(?:\s+barang)?)\b/i.test(working)) {
    action = 'ADD_ITEM';
    working = working
      .replace(
        /^(?:tolong\s+)?(?:tambahkan|tambah(?:\s+barang)?|masukkan|pilih(?:\s+barang)?|ambil(?:\s+barang)?)\s*/i,
        ''
      )
      .trim();
  }

  // Strip polite search openers
  working = working
    .replace(
      /^(?:tolong\s+)?(?:carikan|cari|temukan|tampilkan|lihat|cek|buka)\s+(?:barang|item|part|stok|stock)?\s*/i,
      ''
    )
    .replace(/^(?:di|pada|untuk)\s+/i, '')
    .trim();

  if (allowRouting) {
    // Detect explicit tab instruction
    const tabPatterns: Array<{
      tab: NonNullable<VoiceInstructionResult['targetTab']>;
      regex: RegExp;
    }> = [
      {
        tab: 'SISA_STOCK',
        regex: /\b(?:tab\s+)?(?:sisa\s+(?:stock|stok|barang)|ringkasan\s+(?:stock|stok))\b/i,
      },
      {
        tab: 'STOCK',
        regex: /\b(?:tab\s+)?(?:stock\s+awal|stok\s+awal|daftar\s+(?:stock|stok))\b/i,
      },
      {
        tab: 'IN',
        regex: /\b(?:tab\s+)?(?:barang\s+masuk|transaksi\s+masuk|in\s+masuk)\b/i,
      },
      {
        tab: 'OUT',
        regex: /\b(?:tab\s+)?(?:barang\s+keluar|transaksi\s+keluar|out\s+keluar)\b/i,
      },
      {
        tab: 'CATALOG',
        regex: /\b(?:tab\s+)?(?:katalog\s+master|master\s+barang|katalog)\b/i,
      },
    ];

    for (const pattern of tabPatterns) {
      if (pattern.regex.test(working)) {
        targetTab = pattern.tab;
        working = working.replace(pattern.regex, ' ').replace(/\s+/g, ' ').trim();
        break;
      }
    }

    // Detect "semua field"
    if (/\b(?:semua\s+field|semua\s+penempatan|semua\s+gudang|semua\s+lokasi)\b/i.test(working)) {
      targetField = 'ALL';
      working = working
        .replace(/\b(?:semua\s+field|semua\s+penempatan|semua\s+gudang|semua\s+lokasi)\b/gi, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    } else if (availableFields.length > 0) {
      // Match explicit "field <name>" / "penempatan <name>" / "di <fieldName>"
      const sortedFields = [...availableFields].sort((a, b) => b.length - a.length);
      for (const fieldName of sortedFields) {
        const escaped = fieldName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const explicitFieldRegex = new RegExp(
          `\\b(?:(?:di|ke|dari)\\s+)?(?:field|penempatan|gudang|lokasi)\\s+${escaped}\\b`,
          'i'
        );
        const directPrepRegex = new RegExp(`\\b(?:di|ke|dari)\\s+${escaped}\\b`, 'i');
        const exactOnlyRegex = new RegExp(`^${escaped}$`, 'i');

        if (explicitFieldRegex.test(working)) {
          targetField = fieldName;
          working = working.replace(explicitFieldRegex, ' ').replace(/\s+/g, ' ').trim();
          break;
        }
        if (directPrepRegex.test(working)) {
          targetField = fieldName;
          working = working.replace(directPrepRegex, ' ').replace(/\s+/g, ' ').trim();
          break;
        }
        if (exactOnlyRegex.test(working)) {
          targetField = fieldName;
          working = '';
          break;
        }
      }
    }
  }

  // Clean leftover connecting words after stripping tab/field
  working = working
    .replace(/^(?:yang|dengan|bernama|kode|nomor|barang|item|part)\s+/i, '')
    .trim();

  const feedbackParts: string[] = [];
  if (targetTab) {
    const tabLabels: Record<NonNullable<VoiceInstructionResult['targetTab']>, string> = {
      IN: 'In (Masuk)',
      OUT: 'Out (Keluar)',
      STOCK: 'Stock Awal',
      SISA_STOCK: 'Sisa Stock',
      CATALOG: 'Katalog Master',
    };
    feedbackParts.push(`Tab ${tabLabels[targetTab]}`);
  }
  if (targetField) {
    feedbackParts.push(targetField === 'ALL' ? 'Semua Field' : `Field ${targetField}`);
  }
  if (working) {
    feedbackParts.push(action === 'ADD_ITEM' ? `Tambah "${working}"` : `Cari "${working}"`);
  }

  return {
    rawTranscript,
    searchQuery: working,
    targetTab,
    targetField,
    action,
    feedbackText:
      feedbackParts.length > 0
        ? `Instruksi suara: ${feedbackParts.join(' • ')}`
        : `Mencari "${cleaned}"`,
  };
}
