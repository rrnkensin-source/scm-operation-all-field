import { useMemo, useState } from 'react';
import { AlarmClockCheck, Bell, Check, Copy, ExternalLink, Info, Pencil, Send, X } from 'lucide-react';
import {
  formatWhatsappWaId,
  sanitizePersonNameOnly,
  type BriefingNotice,
  type DailyWorkReport,
  type ScmJob,
  type TeamMember,
  type WorkOrder,
} from '../models/eiModels';
import {
  buildActivitySummaryMessage,
  buildWhatsAppBroadcastLink,
  buildWhatsAppLink,
  isWaReminderEnabled,
  resolveSender,
  saveSenderSelection,
  setWaReminderEnabled,
} from '../utils/whatsappReminder';

interface WhatsAppReminderModalProps {
  currentUserName: string;
  teamMembers: TeamMember[];
  workOrders: WorkOrder[];
  dailyWorkReports: DailyWorkReport[];
  scmJobs: ScmJob[];
  briefings: BriefingNotice[];
  onClose: () => void;
  onEditMember: (member: TeamMember) => void;
  onToast: (msg: string) => void;
}

export function WhatsAppReminderModal({
  currentUserName,
  teamMembers,
  workOrders,
  dailyWorkReports,
  scmJobs,
  briefings,
  onClose,
  onEditMember,
  onToast,
}: WhatsAppReminderModalProps) {
  const initialSender = useMemo(
    () => resolveSender(currentUserName, teamMembers),
    [currentUserName, teamMembers]
  );

  const [reminderEnabled, setReminderEnabledState] = useState(() => isWaReminderEnabled());
  const [senderName, setSenderName] = useState(initialSender.senderName);
  const [senderNumber, setSenderNumber] = useState(initialSender.senderNumber);
  const [copied, setCopied] = useState(false);

  const senderChoices = useMemo(() => {
    const cleanLogin = sanitizePersonNameOnly(currentUserName) || currentUserName.trim();
    const list: Array<{ name: string; phone: string; subtitle: string }> = [];
    if (cleanLogin) {
      const matched = teamMembers.find(
        (m) => sanitizePersonNameOnly(m.name).toLowerCase() === cleanLogin.toLowerCase()
      );
      list.push({
        name: cleanLogin,
        phone: matched?.whatsappNumber || '',
        subtitle: 'User Login',
      });
    }
    teamMembers.forEach((member) => {
      const cleanMember = sanitizePersonNameOnly(member.name) || member.name;
      if (!list.some((x) => x.name.toLowerCase() === cleanMember.toLowerCase())) {
        list.push({
          name: cleanMember,
          phone: member.whatsappNumber,
          subtitle: member.role,
        });
      }
    });
    return list;
  }, [currentUserName, teamMembers]);

  const generatedMessage = useMemo(
    () =>
      buildActivitySummaryMessage({
        senderNumber,
        senderName,
        workOrders,
        dailyWorkReports,
        scmJobs,
        briefings,
      }),
    [senderNumber, senderName, workOrders, dailyWorkReports, scmJobs, briefings]
  );

  const [customMessage, setCustomMessage] = useState<string | null>(null);
  const effectiveMessage = customMessage ?? generatedMessage;

  const membersWithWa = useMemo(
    () => teamMembers.filter((m) => formatWhatsappWaId(m.whatsappNumber).length > 0),
    [teamMembers]
  );

  const handleToggleReminder = async () => {
    const next = !reminderEnabled;
    if (next && typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'default') {
        try {
          const perm = await Notification.requestPermission();
          if (perm !== 'granted') {
            onToast('Izin notifikasi browser belum diberikan; banner reminder tetap aktif saat web dibuka.');
          }
        } catch {
          // ignore
        }
      }
    }
    setReminderEnabledState(next);
    setWaReminderEnabled(next);
    onToast(next ? 'Pengingat harian jam 16:00 WIB aktif saat tab terbuka.' : 'Pengingat 16:00 WIB dinonaktifkan.');
  };

  const handleCopyMessage = async () => {
    try {
      await navigator.clipboard.writeText(effectiveMessage);
      setCopied(true);
      onToast('Rekap WhatsApp berhasil disalin ke clipboard.');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      onToast('Gagal menyalin pesan ke clipboard.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#162742]/60 p-0 backdrop-blur-xs sm:items-center sm:p-4">
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-[28px] border border-[#D5E2F4] bg-white p-5 shadow-2xl sm:rounded-[28px] sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-lg font-extrabold text-[#162742]">Reminder WhatsApp 16:00 WIB</h3>
            <p className="text-xs text-[#526684]">
              Kirim rekap aktivitas EII, Harian, SCM & Briefing dari nomor pengirim.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-[#EBF2FC] text-[#162742] hover:bg-[#D6E6FF]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Daily 16:00 Toggle Card */}
        <div
          className={`mt-4 rounded-2xl border p-4 ${
            reminderEnabled
              ? 'border-[#A7F3D0] bg-[#ECFDF5]'
              : 'border-[#D5E2F4] bg-[#EBF2FC]'
          }`}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white ${
                  reminderEnabled ? 'bg-[#059669]' : 'bg-slate-500'
                }`}
              >
                <AlarmClockCheck className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-extrabold text-[#162742]">
                  Pengingat Otomatis 16:00 WIB
                </p>
                <p className="text-[11px] text-[#526684]">
                  {reminderEnabled
                    ? 'Aktif saat aplikasi web dibuka pada pukul 16:00 WIB.'
                    : 'Pengingat nonaktif.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleToggleReminder}
              className={`rounded-full px-4 py-1.5 text-xs font-bold transition ${
                reminderEnabled
                  ? 'bg-[#059669] text-white hover:bg-emerald-700'
                  : 'bg-white text-[#526684] border border-[#D5E2F4]'
              }`}
            >
              {reminderEnabled ? 'Aktif' : 'Nonaktif'}
            </button>
          </div>
          <div className="mt-2.5 flex items-start gap-2 rounded-xl bg-white/75 px-3 py-2 text-[11px] text-[#526684]">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1554B5]" />
            <span>
              Catatan versi Web: Notifikasi browser bekerja selama tab portal ini terbuka. Jika browser ditutup sepenuhnya, gunakan alarm perangkat atau aplikasi Android E&I Team.
            </span>
          </div>
        </div>

        {/* Sender Selection */}
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-bold text-[#162742]">Nama Pengirim</label>
            <select
              value={senderName}
              onChange={(e) => {
                const chosen = senderChoices.find((c) => c.name === e.target.value);
                const nextNum = chosen?.phone || senderNumber;
                setSenderName(e.target.value);
                setSenderNumber(nextNum);
                saveSenderSelection(e.target.value, nextNum);
                setCustomMessage(null);
              }}
              className="w-full rounded-xl border border-[#D5E2F4] bg-white px-3.5 py-2.5 text-sm text-[#162742] focus:border-[#2573E8] focus:outline-none"
            >
              {senderChoices.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name} ({c.subtitle})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-[#162742]">Nomor WA Pengirim</label>
            <input
              type="tel"
              value={senderNumber}
              onChange={(e) => {
                setSenderNumber(e.target.value);
                saveSenderSelection(senderName, e.target.value);
                setCustomMessage(null);
              }}
              placeholder="08xxxxxxxxxx"
              className="w-full rounded-xl border border-[#D5E2F4] bg-white px-3.5 py-2.5 font-mono text-sm text-[#162742] focus:border-[#2573E8] focus:outline-none"
            />
          </div>
        </div>

        {/* Preview Message */}
        <div className="mt-4">
          <div className="mb-1 flex items-center justify-between">
            <label className="text-xs font-bold text-[#162742]">
              Isi Pesan Rekap (Bisa Diedit)
            </label>
            {customMessage !== null && (
              <button
                type="button"
                onClick={() => setCustomMessage(null)}
                className="text-[11px] font-bold text-[#1554B5] hover:underline"
              >
                Reset ke Template Terbaru
              </button>
            )}
          </div>
          <textarea
            rows={8}
            value={effectiveMessage}
            onChange={(e) => setCustomMessage(e.target.value)}
            className="w-full rounded-xl border border-[#D5E2F4] bg-[#F1F6FD] p-3 font-mono text-xs leading-relaxed text-[#162742] focus:border-[#2573E8] focus:outline-none"
          />
        </div>

        {/* Action Buttons */}
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleCopyMessage}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#D5E2F4] bg-white px-4 py-2.5 text-xs font-bold text-[#162742] hover:bg-[#F1F6FD]"
          >
            {copied ? <Check className="h-4 w-4 text-[#059669]" /> : <Copy className="h-4 w-4" />}
            {copied ? 'Tersalin' : 'Salin Teks'}
          </button>

          <a
            href={buildWhatsAppBroadcastLink(effectiveMessage)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#059669] px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
          >
            <Send className="h-4 w-4" />
            Buka WhatsApp / Pilih Grup
            <ExternalLink className="h-3.5 w-3.5" />
          </a>

          {typeof window !== 'undefined' && 'Notification' in window && Notification.permission !== 'granted' && (
            <button
              type="button"
              onClick={handleToggleReminder}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#D6E6FF] bg-[#EAF2FF] px-3.5 py-2.5 text-xs font-bold text-[#1554B5]"
            >
              <Bell className="h-3.5 w-3.5" />
              Aktifkan Notifikasi Browser
            </button>
          )}
        </div>

        {/* Per-Member WhatsApp Directory */}
        <div className="mt-5 border-t border-[#EBF2FC] pt-4">
          <p className="mb-2 text-xs font-extrabold text-[#162742]">
            Kirim Langsung ke Anggota Team ({membersWithWa.length} nomor terdaftar)
          </p>
          <div className="space-y-2">
            {teamMembers.map((member) => {
              const waUrl = buildWhatsAppLink(member.whatsappNumber, effectiveMessage);
              return (
                <div
                  key={member.id || member.name}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[#D5E2F4] bg-[#F1F6FD]/60 px-3 py-2"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-[#162742]">{member.name}</p>
                    <p className="truncate font-mono text-[11px] text-[#526684]">
                      {member.whatsappNumber || 'Nomor WA belum diisi'}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onEditMember(member)}
                      className="inline-flex items-center gap-1 rounded-full border border-[#D5E2F4] bg-white px-2.5 py-1 text-[11px] font-bold text-[#526684] hover:text-[#1554B5]"
                    >
                      <Pencil className="h-3 w-3" />
                      Nomor
                    </button>
                    {waUrl && (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-full bg-[#059669] px-3 py-1 text-[11px] font-bold text-white hover:bg-emerald-700"
                      >
                        <Send className="h-3 w-3" />
                        Kirim
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
