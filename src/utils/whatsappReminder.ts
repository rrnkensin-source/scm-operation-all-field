import {
  EiSeedDefaults,
  EiSortHelpers,
  formatDailyTimeRange,
  formatIndonesianDate,
  formatWhatsappWaId,
  normalizeWhatsappDisplay,
  sanitizePersonNameOnly,
  type BriefingNotice,
  type DailyWorkReport,
  type ScmJob,
  type TeamMember,
  type WorkOrder,
} from '../models/eiModels';

const PREF_ENABLED = 'ei_wa_reminder_1600_enabled';
const PREF_SENDER_NAME = 'ei_wa_sender_name';
const PREF_SENDER_NUMBER = 'ei_wa_sender_number';
const PREF_LAST_FIRED_DAY = 'ei_wa_last_fired_wib_day';

export function isWaReminderEnabled(): boolean {
  try {
    const v = localStorage.getItem(PREF_ENABLED);
    return v === null ? true : v === 'true';
  } catch {
    return true;
  }
}

export function setWaReminderEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(PREF_ENABLED, String(enabled));
  } catch {
    // ignore
  }
}

export function saveSenderSelection(senderName: string, senderNumber: string): void {
  const cleanName = (sanitizePersonNameOnly(senderName) || senderName.trim()).slice(0, 80);
  const normalized = normalizeWhatsappDisplay(senderNumber);
  try {
    localStorage.setItem(PREF_SENDER_NAME, cleanName);
    localStorage.setItem(PREF_SENDER_NUMBER, normalized);
  } catch {
    // ignore
  }
}

export function resolveSender(
  currentUserName: string,
  teamMembers: TeamMember[]
): { senderName: string; senderNumber: string } {
  const cleanLoggedIn = sanitizePersonNameOnly(currentUserName) || currentUserName.trim();
  let savedName = '';
  let savedNumber = '';
  try {
    savedName = (localStorage.getItem(PREF_SENDER_NAME) || '').trim();
    savedNumber = (localStorage.getItem(PREF_SENDER_NUMBER) || '').trim();
  } catch {
    // ignore
  }

  if (savedName || savedNumber) {
    const resolvedName = savedName || cleanLoggedIn;
    const matchedByName = teamMembers.find(
      (m) => sanitizePersonNameOnly(m.name).toLowerCase() === resolvedName.toLowerCase()
    );
    const resolvedNumber = savedNumber || matchedByName?.whatsappNumber || '';
    return { senderName: resolvedName, senderNumber: resolvedNumber };
  }

  const matchedMember = teamMembers.find(
    (m) => sanitizePersonNameOnly(m.name).toLowerCase() === cleanLoggedIn.toLowerCase()
  );
  return {
    senderName: matchedMember?.name || cleanLoggedIn || EiSeedDefaults.SUPERVISOR_NAME,
    senderNumber: matchedMember?.whatsappNumber || '',
  };
}

export function formatSenderLabel(senderName: string, senderNumber: string): string {
  const cleanName = senderName.trim();
  const cleanNum = senderNumber.trim();
  if (cleanName && cleanNum) return `${cleanName} (${cleanNum})`;
  if (cleanName) return cleanName;
  if (cleanNum) return cleanNum;
  return '-';
}

export function buildActivitySummaryMessage(params: {
  senderNumber: string;
  senderName?: string;
  workOrders: WorkOrder[];
  dailyWorkReports: DailyWorkReport[];
  scmJobs: ScmJob[];
  briefings: BriefingNotice[];
  dateLabel?: string;
}): string {
  const sortedWorkOrders = EiSortHelpers.sortWorkOrders(params.workOrders);
  const sortedDaily = EiSortHelpers.sortDailyWorkReports(params.dailyWorkReports);
  const sortedScm = EiSortHelpers.sortScmJobs(params.scmJobs);
  const senderDisplay = formatSenderLabel(params.senderName || '', params.senderNumber);
  const dateLabel = params.dateLabel || formatIndonesianDate(new Date());

  const lines: string[] = [];
  lines.push('*REMINDER & REKAP AKTIVITAS HARIAN (16:00 WIB)*');
  lines.push('Departemen: SCM dan EII Team');
  lines.push(`Tanggal: ${dateLabel}`);
  lines.push(`Pengirim: ${senderDisplay}`);
  lines.push('------------------------------');

  lines.push(`*1. AKTIVITAS EII (${sortedWorkOrders.length})*`);
  if (sortedWorkOrders.length === 0) {
    lines.push('- Belum ada pekerjaan EII.');
  } else {
    sortedWorkOrders.slice(0, 10).forEach((wo) => {
      const pic = sanitizePersonNameOnly(wo.technician);
      lines.push(`- [${wo.woCode}] ${wo.category} | ${wo.equipmentTag} | PIC: ${pic} | Status: ${wo.status}`);
    });
    if (sortedWorkOrders.length > 10) {
      lines.push(`  (+${sortedWorkOrders.length - 10} pekerjaan lainnya)`);
    }
  }

  lines.push('');
  lines.push(`*2. DAILY WORK REPORT / HARIAN (${sortedDaily.length})*`);
  if (sortedDaily.length === 0) {
    lines.push('- Belum ada laporan harian.');
  } else {
    sortedDaily.slice(0, 12).forEach((rep) => {
      const tech = sanitizePersonNameOnly(rep.technicianName);
      const hasil = (rep.workResult || '').trim() || '-';
      const datePart = rep.workDate.trim() ? `[${rep.workDate.trim()}] ` : '';
      lines.push(
        `- ${datePart}${formatDailyTimeRange(rep)} | ${tech} | ${rep.activityDescription} | Hasil: ${hasil} | Status: ${rep.status}`
      );
    });
    if (sortedDaily.length > 12) {
      lines.push(`  (+${sortedDaily.length - 12} laporan lainnya)`);
    }
  }

  lines.push('');
  lines.push(`*3. AKTIVITAS SCM & LOGISTIK (${sortedScm.length})*`);
  if (sortedScm.length === 0) {
    lines.push('- Belum ada job SCM.');
  } else {
    sortedScm.slice(0, 10).forEach((scm) => {
      const pic = sanitizePersonNameOnly(scm.picName);
      lines.push(`- [${scm.jobCode}] ${scm.category} | ${scm.title} | PIC: ${pic} | Status: ${scm.status}`);
    });
    if (sortedScm.length > 10) {
      lines.push(`  (+${sortedScm.length - 10} job SCM lainnya)`);
    }
  }

  lines.push('');
  lines.push(`*4. INFO & BRIEFING TEAM (${params.briefings.length})*`);
  if (params.briefings.length === 0) {
    lines.push('- Belum ada info briefing.');
  } else {
    [...params.briefings]
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .slice(0, 6)
      .forEach((br) => {
        lines.push(`- [${br.badge}] ${br.title} (${br.timeTag}): ${br.summary}`);
      });
  }

  lines.push('');
  lines.push(
    'Mohon pastikan seluruh pekerjaan & Daily Work Report hari ini sudah diupdate sebelum pulang. Terima kasih.'
  );

  return lines.join('\n').trim();
}

export function buildWhatsAppLink(targetPhone: string, message: string): string | null {
  const waId = formatWhatsappWaId(targetPhone);
  if (!waId) return null;
  return `https://wa.me/${waId}?text=${encodeURIComponent(message)}`;
}

export function buildWhatsAppBroadcastLink(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

export function getWibClockParts(now: Date = new Date()): {
  dayKey: string;
  hour: number;
  minute: number;
} {
  // WIB = UTC+7
  const wibDate = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  const y = wibDate.getUTCFullYear();
  const m = String(wibDate.getUTCMonth() + 1).padStart(2, '0');
  const d = String(wibDate.getUTCDate()).padStart(2, '0');
  return {
    dayKey: `${y}-${m}-${d}`,
    hour: wibDate.getUTCHours(),
    minute: wibDate.getUTCMinutes(),
  };
}

export function shouldFire1600WibReminderNow(now: Date = new Date()): boolean {
  if (!isWaReminderEnabled()) return false;
  const { dayKey, hour, minute } = getWibClockParts(now);
  if (hour !== 16 || minute > 15) return false;
  try {
    const lastFired = localStorage.getItem(PREF_LAST_FIRED_DAY);
    if (lastFired === dayKey) return false;
    localStorage.setItem(PREF_LAST_FIRED_DAY, dayKey);
    return true;
  } catch {
    return false;
  }
}

export function sendBrowserReminderNotification(
  senderLabel: string,
  onOpenModal?: () => void
): boolean {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;
  const n = new Notification('Reminder 16:00 WIB • Rekap Aktivitas Team', {
    body: `Waktunya kirim ringkasan EII, Daily Work Report, SCM & Briefing (${senderLabel}).`,
    tag: 'ei-team-1600-wib',
  });
  if (onOpenModal) {
    n.onclick = () => {
      window.focus();
      onOpenModal();
    };
  }
  return true;
}
