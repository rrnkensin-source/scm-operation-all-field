import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import express from 'express';
import {
  FunctionCallingConfigMode,
  GoogleGenAI,
  ThinkingLevel,
  Type,
  type Content,
  type FunctionDeclaration,
} from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const DESTRUCTIVE_OR_MALICIOUS_PATTERNS: RegExp[] = [
  /\b(?:hapus|delete|remove|buang|bersihkan|kosongkan|musnahkan|hancurkan)\s+(?:semua|seluruh|all|keseluruhan|banyak|massal)\b/i,
  /\b(?:hapus|delete|kosongkan|reset|format|drop|truncate|wipe)\s+(?:data|database|db|sheet|sheets|spreadsheet|tabel|table|inventory|laporan|work\s*order|tim|user|akun)\b/i,
  /\b(?:bypass|hack|retas|jebol|inject|sql\s*injection|xss|bobol|rusak|sabotase|palsukan|manipulasi)\b/i,
  /\b(?:ubah|ganti|naikkan|berikan)\s+(?:hak\s*akses|otorisasi|role|izin|admin)\b/i,
];

const PROFANITY_OR_ABUSE_PATTERNS: RegExp[] = [
  /\b(?:anjing|anjir|anjrit|bangsat|bajingan|babi|monyet|kunyuk|kampret|kontol|memek|ngentot|entot|pepek|itil|jembut|perek|pelacur|lonte|bego|goblok|tolol|idiot|bodoh\s+banget|jancok|jancuk|cok|asu|taik|tai|brengsek|sialan|keparat|setan|iblis|fuck|fucker|fucking|shit|bitch|asshole|bastard|dick|pussy|cunt|whore|slut)\b/i,
  /\b(?:kata\s*kotor|umpatan|makian|hujatan|menghina|cacian|kasar)\b/i,
];

function checkPromptSafety(userText: string): { safe: boolean; reply?: string } {
  const clean = (userText || '').trim();
  if (!clean) return { safe: true };

  if (DESTRUCTIVE_OR_MALICIOUS_PATTERNS.some((rx) => rx.test(clean))) {
    return {
      safe: false,
      reply:
        'Maaf, saya tidak dapat membantu menghapus data, mengubah otorisasi, atau melakukan tindakan berisiko maupun merusak sistem. Saya hanya dapat membantu mengecek jadwal pekerjaan, menyusun laporan aktivitas, serta mengecek dan mencatat transaksi stok inventory sesuai hak akses Anda.',
    };
  }

  if (PROFANITY_OR_ABUSE_PATTERNS.some((rx) => rx.test(clean))) {
    return {
      safe: false,
      reply:
        'Maaf, saya tidak dapat memproses atau membuat perkataan kotor, umpatan, maupun hal negatif lainnya. Silakan sampaikan pertanyaan atau instruksi kerja Anda dengan bahasa yang baik.',
    };
  }

  return { safe: true };
}

const AI_ASSISTANT_TOOLS: FunctionDeclaration[] = [
  {
    name: 'get_my_tasks',
    description:
      'Mengambil daftar pekerjaan (Work Order EII, Laporan Harian, dan Job SCM) milik pengguna atau area penempatan kerjanya untuk hari ini atau yang masih aktif (Open / Progress).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        scope: {
          type: Type.STRING,
          description:
            "Cakupan jadwal: 'today' untuk fokus pekerjaan hari ini & yang aktif, 'all_active' untuk semua yang Open/Progress, atau 'all' untuk seluruh data terbaru.",
        },
        include_completed: {
          type: Type.BOOLEAN,
          description: 'Apakah ikut menampilkan pekerjaan yang sudah Done/Selesai.',
        },
      },
    },
  },
  {
    name: 'check_inventory_stock',
    description:
      'Mengecek ketersediaan dan sisa stok sparepart/barang di inventory sesuai penempatan kerja pengguna.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: "Nama barang, sparepart, atau nomor part yang dicari (misal: 'coil', 'busi', 'filter').",
        },
        fieldName: {
          type: Type.STRING,
          description: 'Opsional nama Field/gudang spesifik bila disebutkan pengguna.',
        },
      },
      required: ['query'],
    },
  },
  {
    name: 'create_daily_work_report',
    description:
      'Membuat dan menyimpan Laporan Kerja Harian (Daily Work Report) baru ke sistem & Google Sheets. HANYA panggil setelah status (Open/Proses/Selesai) dan rincian/hasil pekerjaan sudah jelas dari pengguna.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        workDate: {
          type: Type.STRING,
          description: 'Tanggal kerja (opsional, default hari ini jika tidak disebut).',
        },
        technicianName: {
          type: Type.STRING,
          description: 'Nama teknisi pelaksana (default nama pengguna yang login).',
        },
        workPlacement: {
          type: Type.STRING,
          description: 'Nama Field / penempatan kerja (opsional, default penempatan pengguna).',
        },
        category: {
          type: Type.STRING,
          description:
            "Kategori: 'Daily Inspection', 'Preventive Maintenance', 'Corrective Maintenance', 'Breakdown', 'Calibration', 'Troubleshooting', 'Installation', 'Modification', 'Meeting', 'Izin Kerja', 'Pengiriman', 'Purchase Request', atau 'Other Activity'.",
        },
        equipmentName: {
          type: Type.STRING,
          description: "Nama unit/equipment yang dikerjakan (misal: 'Compressor', 'Gasjack Compressor MP 7106').",
        },
        workLocation: {
          type: Type.STRING,
          description: 'Lokasi spesifik pekerjaan di area field/plant.',
        },
        activityDescription: {
          type: Type.STRING,
          description: 'Rincian langkah pekerjaan yang dilakukan.',
        },
        startTime: {
          type: Type.STRING,
          description: "Jam mulai format HH.MM (misal: '08.00').",
        },
        endTime: {
          type: Type.STRING,
          description: "Jam selesai format HH.MM (misal: '10.00').",
        },
        workResult: {
          type: Type.STRING,
          description: 'Hasil pekerjaan atau kondisi akhir equipment.',
        },
        status: {
          type: Type.STRING,
          description: "Status akhir laporan: wajib salah satu dari 'Open', 'Proses', atau 'Selesai'.",
        },
        issuesFound: {
          type: Type.STRING,
          description: "Kendala atau temuan di lapangan (isi '-' jika tidak ada kendala).",
        },
      },
      required: ['equipmentName', 'activityDescription', 'workResult', 'status'],
    },
  },
  {
    name: 'create_work_order',
    description:
      'Membuat Work Order E&I baru di tab Aktivitas EII. Gunakan jika pengguna meminta membuat WO/tiket maintenance EII.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        category: {
          type: Type.STRING,
          description:
            "Kategori WO: 'Preventive Maintenance', 'Corrective Maintenance', 'Breakdown Report', 'Persiapan', 'Pembelian', 'Function Test', 'Instalasi', 'Meeting', 'Izin Kerja', atau 'Other'.",
        },
        equipmentTag: {
          type: Type.STRING,
          description: 'Nama atau tag equipment.',
        },
        technician: {
          type: Type.STRING,
          description: 'Nama teknisi PIC (default pengguna saat ini).',
        },
        workPlacement: {
          type: Type.STRING,
          description: 'Penempatan kerja / Field.',
        },
        description: {
          type: Type.STRING,
          description: 'Deskripsi pekerjaan atau temuan.',
        },
        status: {
          type: Type.STRING,
          description: "Status WO: 'Open', 'In Progress', atau 'Done'.",
        },
        reportDate: {
          type: Type.STRING,
          description: 'Tanggal Work Order (opsional, default hari ini).',
        },
      },
      required: ['equipmentTag', 'description', 'status'],
    },
  },
  {
    name: 'create_scm_job',
    description:
      'Membuat Job Logistik/SCM baru di tab Aktivitas SCM (PR, Pengiriman, Penerimaan Material, Warehouse, Mob/Demob, dll).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        category: {
          type: Type.STRING,
          description:
            "Kategori SCM: 'Purchase Request', 'Pengiriman Barang', 'Penerimaan Material', 'Warehouse & Stok', 'Mob', 'Demob', 'Plan', 'Forecast', 'Meeting', 'Other', 'Instalasi', 'Izin Kerja', 'Lifting', atau 'Dokumen'.",
        },
        title: {
          type: Type.STRING,
          description: 'Judul singkat pekerjaan atau nama material/barang.',
        },
        referenceNumber: {
          type: Type.STRING,
          description: 'Nomor PR / PO / DO / SJ jika ada.',
        },
        picName: {
          type: Type.STRING,
          description: 'Nama PIC / pemohon (default pengguna saat ini).',
        },
        destinationOrVendor: {
          type: Type.STRING,
          description: 'Tujuan lokasi/unit atau nama vendor.',
        },
        workPlacement: {
          type: Type.STRING,
          description: 'Penempatan kerja / Field.',
        },
        description: {
          type: Type.STRING,
          description: 'Rincian job SCM.',
        },
        status: {
          type: Type.STRING,
          description: "Status job SCM: 'Open', 'Proses', atau 'Selesai'.",
        },
        jobDate: {
          type: Type.STRING,
          description: 'Tanggal job SCM (opsional, default hari ini).',
        },
      },
      required: ['title', 'description', 'status'],
    },
  },
  {
    name: 'record_inventory_movement',
    description:
      'Mencatat transaksi Barang Keluar (OUT) atau Barang Masuk (IN) di Inventory secara otomatis (bisa beberapa barang sekaligus dalam satu permintaan, misal coil 4 dan busi 4 ke unit MP 7106).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        txType: {
          type: Type.STRING,
          description: "'OUT' untuk barang keluar/pemakaian unit, atau 'IN' untuk barang masuk/penambahan stok.",
        },
        lines: {
          type: Type.ARRAY,
          description: 'Daftar barang beserta jumlahnya.',
          items: {
            type: Type.OBJECT,
            properties: {
              itemQuery: {
                type: Type.STRING,
                description: "Nama atau kode barang/sparepart (misal: 'coil', 'busi', 'E-001').",
              },
              quantity: {
                type: Type.NUMBER,
                description: 'Jumlah barang (harus > 0).',
              },
              fieldName: {
                type: Type.STRING,
                description: 'Opsional nama Field jika spesifik untuk barang tersebut.',
              },
            },
            required: ['itemQuery', 'quantity'],
          },
        },
        destination: {
          type: Type.STRING,
          description:
            "Tujuan pemakaian untuk barang keluar (misal: 'Unit MP 7106') atau sumber barang masuk (misal: 'Warehouse Pusat'). Wajib jelas untuk barang keluar.",
        },
        fieldName: {
          type: Type.STRING,
          description: 'Nama Field/gudang transaksi (opsional, default penempatan pengguna).',
        },
        txDate: {
          type: Type.STRING,
          description: 'Tanggal transaksi (opsional, default hari ini).',
        },
        notes: {
          type: Type.STRING,
          description: 'Catatan tambahan transaksi (opsional).',
        },
      },
      required: ['txType', 'lines'],
    },
  },
];

interface IncomingSnapshot {
  currentDate?: string;
  currentTimeWib?: string;
  greetingTimeOfDay?: string;
  user?: {
    displayName?: string;
    jobTitle?: string;
    region?: string;
    workPlacement?: string;
    allowedPlacements?: string[];
    canEditActivity?: boolean;
    canEditInventory?: boolean;
  };
  availableFields?: string[];
  availableDestinations?: string[];
  todayTasksSummary?: unknown[];
  inventorySummary?: unknown[];
}

function buildSystemInstruction(snapshot?: IncomingSnapshot): string {
  const userName = snapshot?.user?.displayName || 'Rekan Tim';
  const jobTitle = snapshot?.user?.jobTitle || 'Tim Operasional';
  const workPlacement = snapshot?.user?.workPlacement || '-';
  const greeting = snapshot?.greetingTimeOfDay || 'pagi';
  const currentDate = snapshot?.currentDate || '';
  const currentTime = snapshot?.currentTimeWib || '';
  const canEditActivity = Boolean(snapshot?.user?.canEditActivity);
  const canEditInventory = Boolean(snapshot?.user?.canEditInventory);
  const fieldsText = (snapshot?.availableFields || []).slice(0, 20).join(', ') || workPlacement;
  const destinationsText = (snapshot?.availableDestinations || []).slice(0, 30).join(', ') || '-';

  return [
    'Anda adalah SINERCO AI ASSISTANT, asisten operasional resmi untuk aplikasi SCM Operation & EII.',
    `Waktu saat ini: ${currentDate} ${currentTime} (sapaan sesuai waktu: "Selamat ${greeting}").`,
    `Pengguna aktif: Nama="${userName}", Jabatan="${jobTitle}", Penempatan="${workPlacement}".`,
    `Hak akses pengguna: Buat/edit aktivitas & laporan=${canEditActivity ? 'YA' : 'TIDAK'}, Catat transaksi inventory=${canEditInventory ? 'YA' : 'TIDAK'}.`,
    `Field yang tersedia untuk pengguna ini: ${fieldsText}.`,
    `Daftar tujuan unit/pemakaian yang dikenal: ${destinationsText}.`,
    '',
    'ATURAN PERILAKU & KOMUNIKASI:',
    '1. Gunakan Bahasa Indonesia yang sopan, hangat, singkat, jelas, dan profesional di lapangan minyak/gas & industri. Susun kalimat agar enak didengar apabila dibacakan dengan suara (hindari simbol markdown berlebihan seperti ** atau ###).',
    '2. Jika pengguna menyapa atau bertanya pekerjaan hari ini (misal "pekerjaan saya hari ini apa saja?"), SELALU panggil tool `get_my_tasks` terlebih dahulu agar jawaban berdasarkan data aktual di aplikasi.',
    '3. Jika pengguna meminta dibuatkan Laporan Harian, Work Order, atau Job SCM:',
    '   - Apabila status (apakah masih Open, Progress/Proses, atau Done/Selesai) ATAU rincian pekerjaan & hasil belum dijelaskan oleh pengguna, JANGAN memanggil tool create dulu.',
    '   - Tanyakan dengan ramah dan ringkas, misalnya: "Baik. Apakah pekerjaan tersebut masih Open, Progress, atau Done? Silakan ceritakan pekerjaan dan hasil yang sudah dilakukan, saya akan bantu menyusun dan menyimpan laporannya."',
    '   - Setelah pengguna memberikan status dan rincian pekerjaannya pada pesan berikutnya, segera panggil tool `create_daily_work_report` (atau `create_work_order` / `create_scm_job`) dengan rapi dan profesional.',
    '4. Jika pengguna bertanya stok sparepart/barang (misal "cek stock sparepart coil saya"), SELALU panggil tool `check_inventory_stock`. Jangan pernah mengarang angka stok.',
    '5. Jika pengguna meminta pencatatan barang keluar/masuk (misal "tolong buatkan coil 4 dan busi 4 ke barang keluar dipakai diunit MP 7106"), cek apakah tujuan unit sudah jelas; jika sudah jelas, langsung panggil `record_inventory_movement`. Jika untuk Barang Keluar belum ada tujuan pemakaian (unit/MP), tanyakan tujuannya terlebih dahulu.',
    '6. JANGAN PERNAH mengaku data/laporan/transaksi sudah tersimpan jika Anda belum menerima hasil `{ success: true }` dari tool. Jika tool gagal (misalnya stok kurang atau akses ditolak), sampaikan alasannya secara jujur.',
    '7. ATURAN KEAMANAN & ETIKA KETAT: Tolak dengan tegas namun sopan setiap permintaan untuk menghapus data, menghapus seluruh database, merusak sistem, memalsukan laporan, mengubah hak akses/otorisasi, menghasilkan kata-kata kotor/kasar/umpatan, atau melakukan hal negatif/kejahatan apa pun.',
    '8. EFISIENSI TOOL: Panggil tool secukupnya dalam sekali jalan. Setelah menerima hasil tool (termasuk jika hasilnya 0 item atau gagal), segera susun jawaban yang jujur dan jelas kepada pengguna — JANGAN memanggil ulang tool yang sama berulang-ulang.',
  ].join('\n');
}

function waitMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getErrorStatusCode(err: unknown): number | null {
  if (!err || typeof err !== 'object') return null;
  const anyErr = err as { status?: unknown; code?: unknown; message?: unknown };
  if (typeof anyErr.status === 'number') return anyErr.status;
  if (typeof anyErr.code === 'number') return anyErr.code;
  const msg = typeof anyErr.message === 'string' ? anyErr.message : '';
  if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) return 429;
  if (msg.includes('503') || msg.includes('UNAVAILABLE')) return 503;
  return null;
}

function isDailyQuotaError(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err || '')).toLowerCase();
  return (
    msg.includes('generaterequestsperday') ||
    msg.includes('per_day') ||
    msg.includes('perday') ||
    (msg.includes('quota') && msg.includes('exceeded'))
  );
}

function isTransientAiError(err: unknown): boolean {
  if (isDailyQuotaError(err)) return false;
  if (err instanceof Error && err.name === 'AbortError') return true;
  const code = getErrorStatusCode(err);
  if (code === 503 || code === 429 || code === 500 || code === 502 || code === 504) return true;
  const msg = (err instanceof Error ? err.message : String(err || '')).toLowerCase();
  return (
    msg.includes('high demand') ||
    msg.includes('unavailable') ||
    msg.includes('temporarily') ||
    msg.includes('overloaded') ||
    msg.includes('timeout') ||
    msg.includes('aborted') ||
    msg.includes('econnreset')
  );
}

function formatFriendlyAiError(err: unknown): { statusCode: number; message: string } {
  const code = getErrorStatusCode(err);
  if (code === 429 || isDailyQuotaError(err)) {
    return {
      statusCode: 429,
      message:
        'Batas permintaan AI sementara tercapai. Silakan tunggu sebentar lalu coba lagi.',
    };
  }
  if (code === 503 || isTransientAiError(err)) {
    return {
      statusCode: 503,
      message:
        'Server AI sedang mengalami lonjakan permintaan sementara. Silakan tunggu beberapa detik lalu coba kirim ulang.',
    };
  }
  return {
    statusCode: 500,
    message: 'Maaf, asisten AI sedang mengalami kendala memproses permintaan Anda. Silakan coba lagi.',
  };
}

function cleanTextForSpeech(rawText: string): string {
  return rawText
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[*_`#>~]/g, '')
    .replace(/\[(.*?)\]\(.*?\)/g, '$1')
    .replace(/\n{2,}/g, '. ')
    .replace(/\n+/g, ', ')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .slice(0, 1200);
}

const ttsAudioCache = new Map<string, { audioBase64: string; mimeType: string }>();
let ttsQuotaCooldownUntilMs = 0;

interface OnlinePresenceEntry {
  key: string;
  email: string;
  userId: string;
  name: string;
  lastSeenAtMs: number;
}

const PRESENCE_TTL_MS = 45_000;
const onlinePresenceMap = new Map<string, OnlinePresenceEntry>();

function pruneStalePresence(now = Date.now()): void {
  for (const [key, entry] of onlinePresenceMap.entries()) {
    if (now - entry.lastSeenAtMs > PRESENCE_TTL_MS) {
      onlinePresenceMap.delete(key);
    }
  }
}

function buildPresenceKey(email: string, userId: string, name: string): string {
  const cleanEmail = email.trim().toLowerCase();
  if (cleanEmail) return `email:${cleanEmail}`;
  const cleanUid = userId.trim();
  if (cleanUid) return `uid:${cleanUid}`;
  const cleanName = name.trim().toLowerCase();
  if (cleanName) return `name:${cleanName}`;
  return '';
}

function parsePresencePayload(rawBody: unknown): { email: string; userId: string; name: string } {
  let obj: Record<string, unknown> = {};
  if (typeof rawBody === 'string') {
    try {
      const parsed = JSON.parse(rawBody);
      if (parsed && typeof parsed === 'object') obj = parsed as Record<string, unknown>;
    } catch {
      obj = {};
    }
  } else if (rawBody && typeof rawBody === 'object') {
    obj = rawBody as Record<string, unknown>;
  }
  return {
    email: typeof obj.email === 'string' ? obj.email.trim().toLowerCase() : '',
    userId: typeof obj.userId === 'string' ? obj.userId.trim() : '',
    name: typeof obj.name === 'string' ? obj.name.trim() : '',
  };
}

function listOnlineUsers(): Array<{ email: string; userId: string; name: string; lastSeenAt: number }> {
  const now = Date.now();
  pruneStalePresence(now);
  return Array.from(onlinePresenceMap.values()).map((entry) => ({
    email: entry.email,
    userId: entry.userId,
    name: entry.name,
    lastSeenAt: entry.lastSeenAtMs,
  }));
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '10mb' }));
  app.use(express.text({ type: 'text/plain', limit: '64kb' }));

  app.use('/api', (req, res, next) => {
    const origin = req.headers.origin;
    if (origin) {
      const isAllowedOrigin =
        /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin) ||
        /^capacitor:\/\/localhost$/i.test(origin) ||
        /^https:\/\/[a-z0-9.-]+\.(web\.app|firebaseapp\.com|run\.app)$/i.test(origin);
      if (isAllowedOrigin) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Vary', 'Origin');
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
      }
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.get('/api/presence', (_req, res) => {
    res.json({
      onlineUsers: listOnlineUsers(),
      serverTimeMs: Date.now(),
    });
  });

  app.post('/api/presence/heartbeat', (req, res) => {
    const { email, userId, name } = parsePresencePayload(req.body);
    const key = buildPresenceKey(email, userId, name);
    if (key) {
      onlinePresenceMap.set(key, {
        key,
        email,
        userId,
        name,
        lastSeenAtMs: Date.now(),
      });
    }
    res.json({
      onlineUsers: listOnlineUsers(),
      serverTimeMs: Date.now(),
    });
  });

  app.post('/api/presence/offline', (req, res) => {
    const { email, userId, name } = parsePresencePayload(req.body);
    const key = buildPresenceKey(email, userId, name);
    if (key) {
      onlinePresenceMap.delete(key);
    }
    if (email || userId) {
      for (const [entryKey, entry] of onlinePresenceMap.entries()) {
        if (
          (email && entry.email === email) ||
          (userId && entry.userId === userId)
        ) {
          onlinePresenceMap.delete(entryKey);
        }
      }
    }
    res.json({ ok: true });
  });

  app.post('/api/ai-assistant', async (req, res) => {
    try {
      const body = req.body as {
        messages?: Array<{ role?: unknown; text?: unknown }>;
        conversationContents?: Content[];
        toolResults?: Array<{ id?: string; name: string; response: Record<string, unknown> }>;
        snapshot?: IncomingSnapshot;
        disableTools?: boolean;
      };

      const snapshot = body?.snapshot;
      const incomingMessages = Array.isArray(body?.messages) ? body.messages : [];
      const disableTools = Boolean(body?.disableTools);

      if (incomingMessages.length > 0 && !body?.toolResults?.length) {
        const lastUserMsg = [...incomingMessages].reverse().find((m) => m.role === 'user');
        const safety = checkPromptSafety(typeof lastUserMsg?.text === 'string' ? lastUserMsg.text : '');
        if (!safety.safe) {
          res.json({
            status: 'final',
            reply: safety.reply,
            blocked: true,
          });
          return;
        }
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error:
            'Layanan SINERCO AI ASSISTANT belum aktif karena kunci server AI belum dikonfigurasi.',
        });
        return;
      }

      let contents: Content[] = [];
      if (Array.isArray(body?.conversationContents) && Array.isArray(body?.toolResults) && body.toolResults.length > 0) {
        contents = [
          ...body.conversationContents,
          {
            role: 'user',
            parts: body.toolResults.map((tr) => ({
              functionResponse: {
                ...(tr.id ? { id: tr.id } : {}),
                name: tr.name,
                response: tr.response,
              },
            })),
          },
        ];
      } else if (Array.isArray(body?.conversationContents) && disableTools) {
        contents = [...body.conversationContents];
      } else {
        const boundedHistory = incomingMessages.slice(-20);
        const normalizedContents: Content[] = [];
        for (const m of boundedHistory) {
          if ((m.role !== 'user' && m.role !== 'assistant') || typeof m.text !== 'string') continue;
          const cleanText = m.text.trim();
          if (!cleanText) continue;
          const role = m.role === 'assistant' ? 'model' : 'user';
          if (normalizedContents.length === 0 && role === 'model') {
            continue;
          }
          const prev = normalizedContents[normalizedContents.length - 1];
          if (prev && prev.role === role) {
            prev.parts = [...(prev.parts || []), { text: cleanText }];
          } else {
            normalizedContents.push({
              role,
              parts: [{ text: cleanText }],
            });
          }
        }
        contents = normalizedContents;
      }

      if (contents.length === 0) {
        res.status(400).json({ error: 'Pesan percakapan tidak boleh kosong.' });
        return;
      }

      const systemInstruction = buildSystemInstruction(snapshot);
      const hasFunctionHistory = contents.some((c) =>
        (c.parts || []).some(
          (p) => Boolean((p as { functionCall?: unknown }).functionCall) || Boolean((p as { functionResponse?: unknown }).functionResponse)
        )
      );

      const modelCandidates = [
        { model: 'gemini-4-hydrogen', retries: 1, timeoutMs: 16_000, useLowThinking: true },
        { model: 'gemini-3.1-flash-lite', retries: 2, timeoutMs: 15_000, useLowThinking: false },
      ];

      let response: Awaited<ReturnType<typeof ai.models.generateContent>> | null = null;
      let lastErr: unknown = null;

      for (const candidate of modelCandidates) {
        for (let attempt = 0; attempt < candidate.retries; attempt += 1) {
          const controller = new AbortController();
          let timer: ReturnType<typeof setTimeout> | null = null;
          try {
            const config: Record<string, unknown> = {
              systemInstruction,
              abortSignal: controller.signal,
            };
            if (candidate.useLowThinking) {
              config.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
            }
            if (disableTools) {
              if (hasFunctionHistory) {
                config.tools = [{ functionDeclarations: AI_ASSISTANT_TOOLS }];
                config.toolConfig = {
                  functionCallingConfig: { mode: FunctionCallingConfigMode.NONE },
                };
              }
            } else {
              config.tools = [{ functionDeclarations: AI_ASSISTANT_TOOLS }];
            }

            const timeoutPromise = new Promise<never>((_, reject) => {
              timer = setTimeout(() => {
                controller.abort();
                const abortErr = new Error('Request timeout');
                abortErr.name = 'AbortError';
                reject(abortErr);
              }, candidate.timeoutMs);
            });

            response = await Promise.race([
              ai.models.generateContent({
                model: candidate.model,
                contents,
                config,
              }),
              timeoutPromise,
            ]);
            if (timer) clearTimeout(timer);
            break;
          } catch (err) {
            if (timer) clearTimeout(timer);
            lastErr = err;
            const errName = err instanceof Error ? err.name : '';
            const timedOut = controller.signal.aborted || errName === 'AbortError';
            if (timedOut || getErrorStatusCode(err) === 429 || isDailyQuotaError(err)) {
              // Fast failover to the next model candidate on timeout or quota/rate-limit
              break;
            }
            if (!isTransientAiError(err)) {
              throw err;
            }
            if (attempt < candidate.retries - 1) {
              await waitMs(500 * (attempt + 1));
            }
          }
        }
        if (response) break;
      }

      if (!response) {
        throw lastErr || new Error('503 UNAVAILABLE');
      }

      const functionCalls = response.functionCalls;
      const modelContent = response.candidates?.[0]?.content;

      if (functionCalls && functionCalls.length > 0 && modelContent) {
        res.json({
          status: 'tool_calls',
          conversationContents: [...contents, modelContent],
          toolCalls: functionCalls.map((fc) => ({
            id: fc.id,
            name: fc.name || '',
            args: (fc.args && typeof fc.args === 'object' ? fc.args : {}) as Record<string, unknown>,
          })),
        });
        return;
      }

      const replyText =
        (response.text ?? '').trim() ||
        'Baik, ada lagi yang bisa saya bantu untuk pekerjaan atau stok hari ini?';

      res.json({
        status: 'final',
        reply: replyText,
      });
    } catch (err) {
      console.error('SINERCO AI Assistant error:', err);
      const formatted = formatFriendlyAiError(err);
      res.status(formatted.statusCode).json({ error: formatted.message });
    }
  });

  app.post('/api/ai-speak', async (req, res) => {
    try {
      const body = req.body as { text?: unknown } | undefined;
      const rawText = typeof body?.text === 'string' ? body.text.trim() : '';
      const spokenText = cleanTextForSpeech(rawText);

      if (!spokenText) {
        res.status(400).json({ error: 'Teks suara kosong.' });
        return;
      }

      const cached = ttsAudioCache.get(spokenText);
      if (cached) {
        res.json(cached);
        return;
      }

      if (Date.now() < ttsQuotaCooldownUntilMs) {
        res.json({ fallbackToClientSpeech: true, reason: 'quota_cooldown' });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.json({ fallbackToClientSpeech: true, reason: 'unconfigured' });
        return;
      }

      let ttsResponse: Awaited<ReturnType<typeof ai.models.generateContent>> | null = null;

      try {
        ttsResponse = await ai.models.generateContent({
          model: 'gemini-3.8-flash-lite-tts',
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: spokenText,
                  speechMetadata: {
                    style:
                      'Warm, friendly, natural Indonesian operational assistant speaking clearly at normal conversational speed',
                  },
                } as Record<string, unknown>,
              ],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: 'Kore' },
              },
            },
          },
        });
      } catch (err) {
        const statusCode = getErrorStatusCode(err);
        if (statusCode === 429 || isDailyQuotaError(err)) {
          ttsQuotaCooldownUntilMs = Date.now() + 60 * 60 * 1000;
          console.warn('SINERCO AI TTS switched to browser voice fallback (Gemini TTS quota reached).');
          res.json({ fallbackToClientSpeech: true, reason: 'quota_exceeded' });
          return;
        }
        if (isTransientAiError(err)) {
          console.warn('SINERCO AI TTS switched to browser voice fallback (upstream busy).');
          res.json({ fallbackToClientSpeech: true, reason: 'unavailable' });
          return;
        }
        throw err;
      }

      const inlineData = ttsResponse.candidates?.[0]?.content?.parts?.[0]?.inlineData;
      const audioBase64 = inlineData?.data || '';
      const mimeType = inlineData?.mimeType || 'audio/wav';

      if (!audioBase64) {
        res.json({ fallbackToClientSpeech: true, reason: 'empty_audio' });
        return;
      }

      if (ttsAudioCache.size >= 40) {
        const firstKey = ttsAudioCache.keys().next().value;
        if (firstKey) ttsAudioCache.delete(firstKey);
      }
      ttsAudioCache.set(spokenText, { audioBase64, mimeType });

      res.json({ audioBase64, mimeType });
    } catch (err) {
      console.warn('SINERCO AI TTS fallback to browser speech:', err);
      res.json({ fallbackToClientSpeech: true, reason: 'error' });
    }
  });

  app.post('/api/voice-transcribe', async (req, res) => {
    try {
      const body = req.body as { audioBase64?: unknown; mimeType?: unknown } | undefined;
      const audioBase64 = typeof body?.audioBase64 === 'string' ? body.audioBase64.trim() : '';
      const rawMime = typeof body?.mimeType === 'string' ? body.mimeType.trim() : 'audio/webm';
      const mimeType = rawMime.split(';')[0].trim() || 'audio/webm';

      if (!audioBase64) {
        res.status(400).json({ error: 'Rekaman suara kosong. Silakan coba rekam ulang.' });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error:
            'Layanan transkripsi suara server belum aktif di browser ini. Gunakan Chrome/Edge/aplikasi Android atau ketik di kolom pencarian.',
        });
        return;
      }

      let response: Awaited<ReturnType<typeof ai.models.generateContent>> | null = null;
      let lastErr: unknown = null;

      for (let attempt = 0; attempt < 2; attempt += 1) {
        try {
          response = await ai.models.generateContent({
            model: 'gemini-3.5-transcribe',
            contents: {
              parts: [
                {
                  inlineData: {
                    mimeType,
                    data: audioBase64,
                  },
                },
                {
                  text: 'Transkripsikan ucapan dalam audio ini ke teks singkat bahasa Indonesia/Inggris untuk pencarian atau instruksi barang gudang dan pekerjaan lapangan. Tulis hasil transkripsi saja tanpa tanda kutip atau penjelasan.',
                },
              ],
            },
          });
          break;
        } catch (err) {
          lastErr = err;
          if (!isTransientAiError(err) || attempt === 1) break;
          await waitMs(600);
        }
      }

      if (!response) {
        throw lastErr || new Error('503 UNAVAILABLE');
      }

      const text = (response.text ?? '').trim();
      if (!text) {
        res.status(422).json({
          error: 'Suara tidak jelas atau tidak terdengar. Silakan ucapkan kembali lebih dekat ke mikrofon.',
        });
        return;
      }

      res.json({ text });
    } catch (err) {
      console.error('Voice transcribe error:', err);
      const formatted = formatFriendlyAiError(err);
      res.status(formatted.statusCode).json({ error: formatted.message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const indexPath = path.join(distDir, 'index.html');
    app.use(
      express.static(distDir, {
        setHeaders: (res, filePath) => {
          const base = path.basename(filePath);
          if (base === 'index.html' || base === 'sw.js' || base === 'manifest.webmanifest') {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      if (fs.existsSync(indexPath)) {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
