import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Bot,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Mic,
  Minimize2,
  Minus,
  RotateCcw,
  Send,
  ShieldAlert,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  fetchAiSpeechAudio,
  getAiApiUrl,
  runAiAssistantConversationTurn,
  type AiWorkspaceRuntimeContext,
} from '../services/aiAssistantService';
import type { AiChatMessage } from '../types/aiAssistant';
import {
  formatVoiceErrorMessage,
  getWebSpeechConstructor,
  hasAndroidVoiceBridge,
  type SpeechRecognitionLike,
} from '../utils/voiceSearch';

interface SinercoAiAssistantProps {
  runtimeContext: AiWorkspaceRuntimeContext;
}

interface LauncherPos {
  x: number;
  y: number;
}

const STORAGE_POS_KEY = 'sinerco_ai_launcher_pos_v1';
const STORAGE_MINIMIZED_KEY = 'sinerco_ai_launcher_min_v1';
const LAUNCHER_SIZE = 48;

const QUICK_PROMPTS = [
  'AI, pekerjaan saya hari ini apa saja?',
  'Tolong cek stok sparepart saya',
  'Tolong buatkan laporan harian hari ini',
];

function nowTimeLabel(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function getGreetingPrefix(): string {
  const hour = new Date().getHours();
  if (hour >= 4 && hour < 11) return 'Selamat pagi';
  if (hour >= 11 && hour < 15) return 'Selamat siang';
  if (hour >= 15 && hour < 19) return 'Selamat sore';
  return 'Selamat malam';
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Gagal membaca rekaman suara.'));
    reader.readAsDataURL(blob);
  });
}

function base64ToBlobUrl(base64: string, mimeType: string): string {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType || 'audio/wav' });
  return URL.createObjectURL(blob);
}

function getDefaultLauncherPos(): LauncherPos {
  if (typeof window === 'undefined') return { x: 16, y: 120 };
  const isDesktop = window.innerWidth >= 1024;
  return {
    x: Math.max(12, window.innerWidth - LAUNCHER_SIZE - (isDesktop ? 24 : 16)),
    y: Math.max(72, window.innerHeight - LAUNCHER_SIZE - (isDesktop ? 28 : 88)),
  };
}

function clampLauncherPos(pos: LauncherPos): LauncherPos {
  if (typeof window === 'undefined') return pos;
  const minX = 8;
  const maxX = Math.max(minX, window.innerWidth - LAUNCHER_SIZE - 8);
  const minY = 64;
  const maxY = Math.max(minY, window.innerHeight - LAUNCHER_SIZE - 76);
  return {
    x: Math.min(maxX, Math.max(minX, pos.x)),
    y: Math.min(maxY, Math.max(minY, pos.y)),
  };
}

function loadSavedLauncherPos(): LauncherPos {
  try {
    const raw = localStorage.getItem(STORAGE_POS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LauncherPos>;
      if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
        return clampLauncherPos({ x: parsed.x, y: parsed.y });
      }
    }
  } catch {
    // ignore storage errors
  }
  return getDefaultLauncherPos();
}

function loadSavedMinimized(): boolean {
  try {
    return localStorage.getItem(STORAGE_MINIMIZED_KEY) === 'true';
  } catch {
    return false;
  }
}

export const SinercoAiAssistant: React.FC<SinercoAiAssistantProps> = ({ runtimeContext }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState<boolean>(loadSavedMinimized);
  const [launcherPos, setLauncherPos] = useState<LauncherPos>(loadSavedLauncherPos);

  const [inputText, setInputText] = useState('');
  const [isThinking, setIsThinking] = useState(false);

  // Voice conversation states
  const [voiceReplyEnabled, setVoiceReplyEnabled] = useState(true);
  const [handsFreeChatMode, setHandsFreeChatMode] = useState(false);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [isGeneratingSpeech, setIsGeneratingSpeech] = useState(false);

  const [voiceListening, setVoiceListening] = useState(false);
  const [voiceTranscribing, setVoiceTranscribing] = useState(false);
  const [voiceHint, setVoiceHint] = useState('');
  const [voiceError, setVoiceError] = useState('');

  const welcomeMessage = useMemo<AiChatMessage>(
    () => ({
      id: 'welcome_sinerco_ai',
      role: 'assistant',
      text: `${getGreetingPrefix()}, ${runtimeContext.displayName}. Saya SINERCO AI ASSISTANT. Anda bisa mengetik atau mengobrol langsung dengan suara untuk cek pekerjaan hari ini, membuat laporan harian/WO/SCM, cek stok sparepart, atau catat barang masuk dan keluar.`,
      timestamp: nowTimeLabel(),
    }),
    [runtimeContext.displayName]
  );

  const [messages, setMessages] = useState<AiChatMessage[]>([welcomeMessage]);

  useEffect(() => {
    setMessages((prev) => {
      if (prev.length === 1 && prev[0]?.id === 'welcome_sinerco_ai') {
        return [welcomeMessage];
      }
      return prev;
    });
  }, [welcomeMessage]);

  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const messagesRef = useRef<AiChatMessage[]>(messages);
  const runtimeContextRef = useRef<AiWorkspaceRuntimeContext>(runtimeContext);
  const isThinkingRef = useRef(isThinking);
  const isOpenRef = useRef(isOpen);
  const voiceReplyEnabledRef = useRef(voiceReplyEnabled);
  const handsFreeChatModeRef = useRef(handsFreeChatMode);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const autoStopTimerRef = useRef<number | null>(null);
  const handsFreeResumeTimerRef = useRef<number | null>(null);

  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);
  const currentBlobUrlRef = useRef<string | null>(null);

  // Dragging refs
  const dragStateRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    runtimeContextRef.current = runtimeContext;
  }, [runtimeContext]);

  useEffect(() => {
    isThinkingRef.current = isThinking;
  }, [isThinking]);

  useEffect(() => {
    isOpenRef.current = isOpen;
  }, [isOpen]);

  useEffect(() => {
    voiceReplyEnabledRef.current = voiceReplyEnabled;
  }, [voiceReplyEnabled]);

  useEffect(() => {
    handsFreeChatModeRef.current = handsFreeChatMode;
  }, [handsFreeChatMode]);

  useEffect(() => {
    if (isOpen) {
      scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [isOpen, messages, isThinking]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_MINIMIZED_KEY, String(isMinimized));
    } catch {
      // ignore
    }
  }, [isMinimized]);

  useEffect(() => {
    const handleResize = () => {
      setLauncherPos((prev) => clampLauncherPos(prev));
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const releaseMediaResources = () => {
    if (autoStopTimerRef.current !== null) {
      window.clearTimeout(autoStopTimerRef.current);
      autoStopTimerRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // ignore
        }
      });
      mediaStreamRef.current = null;
    }
    mediaRecorderRef.current = null;
  };

  const stopAudioPlayback = () => {
    if (handsFreeResumeTimerRef.current !== null) {
      window.clearTimeout(handsFreeResumeTimerRef.current);
      handsFreeResumeTimerRef.current = null;
    }
    if (audioPlayerRef.current) {
      try {
        audioPlayerRef.current.pause();
        audioPlayerRef.current.currentTime = 0;
      } catch {
        // ignore
      }
    }
    if (currentBlobUrlRef.current) {
      try {
        URL.revokeObjectURL(currentBlobUrlRef.current);
      } catch {
        // ignore
      }
      currentBlobUrlRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    setSpeakingMessageId(null);
    setIsGeneratingSpeech(false);
  };

  useEffect(() => {
    return () => {
      stopAudioPlayback();
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
        recognitionRef.current = null;
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      releaseMediaResources();
    };
  }, []);

  // Warm/unlock an HTMLAudioElement on direct user gesture for mobile/browser playback
  const ensureUnlockedAudioPlayer = () => {
    if (typeof Audio === 'undefined') return null;
    if (!audioPlayerRef.current) {
      audioPlayerRef.current = new Audio();
      audioPlayerRef.current.preload = 'auto';
    }
    return audioPlayerRef.current;
  };

  const speakWithBrowserFallback = (text: string, messageId: string, onDone?: () => void) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setSpeakingMessageId(null);
      onDone?.();
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const clean = text.replace(/[*_`#>~]/g, '').replace(/\n+/g, '. ').trim();
      if (!clean) {
        setSpeakingMessageId(null);
        onDone?.();
        return;
      }
      const utter = new SpeechSynthesisUtterance(clean);
      utter.lang = 'id-ID';
      utter.rate = 1.02;
      const voices = window.speechSynthesis.getVoices();
      const idVoice = voices.find((v) => v.lang.toLowerCase().startsWith('id'));
      if (idVoice) utter.voice = idVoice;
      utter.onend = () => {
        setSpeakingMessageId(null);
        onDone?.();
      };
      utter.onerror = () => {
        setSpeakingMessageId(null);
        onDone?.();
      };
      setSpeakingMessageId(messageId);
      window.speechSynthesis.speak(utter);
    } catch {
      setSpeakingMessageId(null);
      onDone?.();
    }
  };

  const speakAssistantReply = async (
    text: string,
    messageId: string,
    autoContinueListening: boolean,
    preferServerTts = true
  ) => {
    const clean = (text || '').trim();
    if (!clean) return;

    stopAudioPlayback();

    const scheduleNextListen = () => {
      if (
        autoContinueListening &&
        handsFreeChatModeRef.current &&
        isOpenRef.current &&
        !isThinkingRef.current
      ) {
        handsFreeResumeTimerRef.current = window.setTimeout(() => {
          if (handsFreeChatModeRef.current && isOpenRef.current && !isThinkingRef.current) {
            startVoiceCaptureRef.current(true);
          }
        }, 450);
      }
    };

    if (!preferServerTts) {
      speakWithBrowserFallback(clean, messageId, scheduleNextListen);
      return;
    }

    setSpeakingMessageId(messageId);
    setIsGeneratingSpeech(true);

    try {
      const tts = await fetchAiSpeechAudio(clean);
      setIsGeneratingSpeech(false);

      if (!isOpenRef.current && !autoContinueListening) {
        setSpeakingMessageId(null);
        return;
      }

      if (tts?.audioBase64) {
        const player = ensureUnlockedAudioPlayer();
        if (player) {
          const blobUrl = base64ToBlobUrl(tts.audioBase64, tts.mimeType);
          currentBlobUrlRef.current = blobUrl;
          player.src = blobUrl;

          player.onended = () => {
            if (currentBlobUrlRef.current === blobUrl) {
              try {
                URL.revokeObjectURL(blobUrl);
              } catch {
                // ignore
              }
              currentBlobUrlRef.current = null;
            }
            setSpeakingMessageId(null);
            scheduleNextListen();
          };
          player.onerror = () => {
            setSpeakingMessageId(null);
            speakWithBrowserFallback(clean, messageId, scheduleNextListen);
          };

          await player.play();
          return;
        }
      }

      speakWithBrowserFallback(clean, messageId, scheduleNextListen);
    } catch {
      setIsGeneratingSpeech(false);
      speakWithBrowserFallback(clean, messageId, scheduleNextListen);
    }
  };

  const sendMessage = async (
    rawText: string,
    opts?: { fromVoice?: boolean }
  ) => {
    const clean = rawText.trim();
    if (!clean || isThinkingRef.current) return;

    stopAudioPlayback();
    ensureUnlockedAudioPlayer();
    setVoiceError('');
    setInputText('');

    const userMsg: AiChatMessage = {
      id: `u_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      role: 'user',
      text: clean,
      timestamp: nowTimeLabel(),
    };

    const nextHistory = [...messagesRef.current, userMsg];
    setMessages(nextHistory);
    setIsThinking(true);

    try {
      const apiHistory = nextHistory.filter(
        (m) => m.id !== 'welcome_sinerco_ai' && !m.isBlocked
      );
      const result = await runAiAssistantConversationTurn(apiHistory, runtimeContextRef.current);

      const assistantId = `a_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const assistantMsg: AiChatMessage = {
        id: assistantId,
        role: 'assistant',
        text: result.reply,
        timestamp: nowTimeLabel(),
        actions: result.actions.length > 0 ? result.actions : undefined,
        isBlocked: result.blocked,
      };
      setMessages((prev) => [...prev, assistantMsg]);

      const shouldSpeak =
        !result.blocked &&
        (voiceReplyEnabledRef.current || Boolean(opts?.fromVoice) || handsFreeChatModeRef.current);

      if (shouldSpeak) {
        const useServerTts = Boolean(opts?.fromVoice) || handsFreeChatModeRef.current;
        void speakAssistantReply(
          result.reply,
          assistantId,
          Boolean(opts?.fromVoice) && handsFreeChatModeRef.current,
          useServerTts
        );
      }
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Maaf, terjadi gangguan saat menghubungi SINERCO AI ASSISTANT.';
      setMessages((prev) => [
        ...prev,
        {
          id: `err_${Date.now()}`,
          role: 'assistant',
          text: msg,
          timestamp: nowTimeLabel(),
          isBlocked: true,
        },
      ]);
    } finally {
      setIsThinking(false);
    }
  };

  const stopVoice = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
      return;
    }
    setVoiceListening(false);
    setVoiceHint('');
  };

  const startMediaRecorderFallback = async () => {
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function' ||
      typeof MediaRecorder === 'undefined'
    ) {
      setVoiceError(formatVoiceErrorMessage('not supported'));
      setHandsFreeChatMode(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const preferredTypes = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/ogg;codecs=opus',
        'audio/mp4',
      ];
      const chosenMime =
        preferredTypes.find((mime) => {
          try {
            return MediaRecorder.isTypeSupported(mime);
          } catch {
            return false;
          }
        }) || '';

      const recorder = chosenMime
        ? new MediaRecorder(stream, { mimeType: chosenMime })
        : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };

      recorder.onerror = () => {
        setVoiceListening(false);
        setVoiceTranscribing(false);
        setVoiceHint('');
        releaseMediaResources();
        setVoiceError('Gagal merekam suara dari mikrofon.');
      };

      recorder.onstop = async () => {
        const mimeType = recorder.mimeType || chosenMime || 'audio/webm';
        releaseMediaResources();
        setVoiceListening(false);

        const blob = new Blob(chunks, { type: mimeType });
        if (blob.size < 400) {
          setVoiceHint('');
          setVoiceError(formatVoiceErrorMessage('no-speech'));
          return;
        }

        setVoiceTranscribing(true);
        setVoiceHint('Memproses suara Anda...');
        try {
          const audioBase64 = await blobToBase64(blob);
          const response = await fetch(getAiApiUrl('/api/voice-transcribe'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ audioBase64, mimeType }),
          });
          const data = (await response.json().catch(() => ({}))) as {
            text?: string;
            error?: string;
          };
          if (!response.ok || !data.text) {
            throw new Error(data.error || 'Gagal mengenali suara.');
          }
          const cleanTranscript = data.text.trim();
          if (cleanTranscript) {
            void sendMessage(cleanTranscript, { fromVoice: true });
          }
        } catch (err) {
          setVoiceError(
            err instanceof Error ? err.message : 'Gagal memproses rekaman suara.'
          );
        } finally {
          setVoiceTranscribing(false);
          setVoiceHint('');
        }
      };

      recorder.start();
      setVoiceListening(true);
      setVoiceError('');
      setVoiceHint('Bicara sekarang... tekan Stop bila selesai');

      autoStopTimerRef.current = window.setTimeout(() => {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
          try {
            mediaRecorderRef.current.stop();
          } catch {
            // ignore
          }
        }
      }, 9000);
    } catch (err) {
      releaseMediaResources();
      setVoiceListening(false);
      setVoiceHint('');
      setHandsFreeChatMode(false);
      const raw = err instanceof Error ? err.message : 'not-allowed';
      setVoiceError(formatVoiceErrorMessage(raw));
    }
  };

  const startAndroidBridgeVoice = (): boolean => {
    const bridge = window.AndroidVoiceBridge;
    if (!bridge) return false;

    setVoiceListening(true);
    setVoiceError('');
    setVoiceHint('Mendengarkan perintah suara...');

    window.__onAndroidVoiceResult = (transcript: string) => {
      setVoiceListening(false);
      setVoiceHint('');
      const clean = (transcript || '').trim();
      if (clean) {
        void sendMessage(clean, { fromVoice: true });
      } else {
        setVoiceError(formatVoiceErrorMessage('no-speech'));
      }
      delete window.__onAndroidVoiceResult;
      delete window.__onAndroidVoiceError;
    };

    window.__onAndroidVoiceError = (errMsg: string) => {
      setVoiceListening(false);
      setVoiceHint('');
      const formatted = formatVoiceErrorMessage(errMsg);
      if (formatted) setVoiceError(formatted);
      delete window.__onAndroidVoiceResult;
      delete window.__onAndroidVoiceError;
    };

    try {
      bridge.startVoiceSearch('Mengobrol dengan SINERCO AI ASSISTANT...');
      return true;
    } catch {
      setVoiceListening(false);
      setVoiceHint('');
      delete window.__onAndroidVoiceResult;
      delete window.__onAndroidVoiceError;
      return false;
    }
  };

  const startVoiceCapture = (fromAutoLoop = false) => {
    if (voiceTranscribing || isThinkingRef.current || voiceListening) return;
    if (!fromAutoLoop) {
      stopAudioPlayback();
      ensureUnlockedAudioPlayer();
    }

    setVoiceError('');
    if (hasAndroidVoiceBridge() && startAndroidBridgeVoice()) {
      return;
    }

    const SpeechCtor = getWebSpeechConstructor();
    if (!SpeechCtor) {
      void startMediaRecorderFallback();
      return;
    }

    try {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
      }

      const recognition = new SpeechCtor();
      recognition.lang = 'id-ID';
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;
      recognitionRef.current = recognition;

      let latestFinal = '';
      let latestInterim = '';
      let emittedFinal = false;

      recognition.onstart = () => {
        setVoiceListening(true);
        setVoiceHint(
          handsFreeChatModeRef.current
            ? 'Mode Ngobrol aktif — silakan bicara...'
            : 'Silakan berbicara...'
        );
      };

      recognition.onresult = (event) => {
        let finalChunk = '';
        let interimChunk = '';

        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const result = event.results[i];
          const text = result[0]?.transcript ?? '';
          if (result.isFinal) finalChunk += `${text} `;
          else interimChunk += `${text} `;
        }

        if (finalChunk.trim()) {
          latestFinal = `${latestFinal} ${finalChunk}`.trim();
        }
        latestInterim = interimChunk.trim();

        const preview = (latestFinal || latestInterim).trim();
        if (preview) setVoiceHint(`"${preview}"`);

        if (finalChunk.trim() && latestFinal) {
          emittedFinal = true;
          void sendMessage(latestFinal, { fromVoice: true });
        }
      };

      recognition.onerror = (event) => {
        const code = (event.error || event.message || '').toLowerCase();
        setVoiceListening(false);
        setVoiceHint('');
        recognitionRef.current = null;

        if (
          code.includes('service-not-allowed') ||
          code.includes('language-not-supported') ||
          code.includes('network')
        ) {
          void startMediaRecorderFallback();
          return;
        }

        if (code.includes('not-allowed') || code.includes('permission')) {
          setHandsFreeChatMode(false);
        }

        const msg = formatVoiceErrorMessage(code);
        if (msg) setVoiceError(msg);
      };

      recognition.onend = () => {
        setVoiceListening(false);
        setVoiceHint('');
        if (!emittedFinal && (latestFinal || latestInterim).trim()) {
          void sendMessage((latestFinal || latestInterim).trim(), { fromVoice: true });
        }
        recognitionRef.current = null;
      };

      recognition.start();
    } catch {
      void startMediaRecorderFallback();
    }
  };

  const startVoiceCaptureRef = useRef(startVoiceCapture);
  startVoiceCaptureRef.current = startVoiceCapture;

  const handleToggleVoice = () => {
    if (voiceTranscribing || isThinking) return;
    if (voiceListening) {
      setHandsFreeChatMode(false);
      stopVoice();
      return;
    }
    startVoiceCapture(false);
  };

  const handleToggleHandsFreeChat = () => {
    ensureUnlockedAudioPlayer();
    if (handsFreeChatMode) {
      setHandsFreeChatMode(false);
      stopVoice();
      stopAudioPlayback();
    } else {
      setHandsFreeChatMode(true);
      setVoiceReplyEnabled(true);
      if (!voiceListening && !isThinking && !speakingMessageId) {
        startVoiceCapture(false);
      }
    }
  };

  const handleResetChat = () => {
    if (isThinking) return;
    stopAudioPlayback();
    stopVoice();
    setMessages([welcomeMessage]);
    setVoiceError('');
    setInputText('');
  };

  // Drag handlers for moving the launcher button / minimized edge handle
  const handleLauncherPointerDown = (e: React.PointerEvent<HTMLElement>) => {
    // Only primary mouse button or touch
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (target.closest('[data-no-drag="true"]')) return;

    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: launcherPos.x,
      originY: launcherPos.y,
      moved: false,
    };
  };

  const handleLauncherPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const drag = dragStateRef.current;
    if (!drag || !drag.active || drag.pointerId !== e.pointerId) return;

    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) > 6) {
      drag.moved = true;
    }

    if (drag.moved) {
      setLauncherPos(
        clampLauncherPos({
          x: drag.originX + dx,
          y: drag.originY + dy,
        })
      );
    }
  };

  const handleLauncherPointerUp = (e: React.PointerEvent<HTMLElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    const wasMoved = drag.moved;
    dragStateRef.current = null;

    if (wasMoved) {
      const clamped = clampLauncherPos(launcherPos);
      setLauncherPos(clamped);
      try {
        localStorage.setItem(STORAGE_POS_KEY, JSON.stringify(clamped));
      } catch {
        // ignore
      }
      return;
    }

    // Short tap opens or restores assistant
    if (isMinimized) {
      setIsMinimized(false);
    }
    setIsOpen(true);
    window.setTimeout(() => inputRef.current?.focus(), 120);
  };

  if (!isOpen) {
    // Minimized slim edge tab docked to nearest horizontal side (left or right)
    if (isMinimized) {
      const isLeftEdge =
        typeof window !== 'undefined' && launcherPos.x < window.innerWidth / 2;
      return (
        <div
          role="button"
          tabIndex={0}
          onPointerDown={handleLauncherPointerDown}
          onPointerMove={handleLauncherPointerMove}
          onPointerUp={handleLauncherPointerUp}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setIsMinimized(false);
              setIsOpen(true);
            }
          }}
          aria-label="Pulihkan SINERCO AI ASSISTANT (geser naik/turun atau ketuk untuk buka)"
          title="Ketuk untuk buka SINERCO AI • Geser naik/turun"
          style={{
            top: `${launcherPos.y}px`,
            ...(isLeftEdge ? { left: 0 } : { right: 0 }),
          }}
          className={`fixed z-40 flex h-11 cursor-grab touch-none select-none items-center gap-0.5 bg-[#1554B5]/85 px-2 text-white shadow-md backdrop-blur-sm transition hover:bg-[#1554B5] active:cursor-grabbing ${
            isLeftEdge ? 'rounded-r-xl' : 'rounded-l-xl'
          }`}
        >
          {isLeftEdge ? (
            <>
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span className="text-[11px] font-extrabold">AI</span>
              <ChevronRight className="h-3.5 w-3.5 shrink-0 opacity-85" />
            </>
          ) : (
            <>
              <ChevronLeft className="h-3.5 w-3.5 shrink-0 opacity-85" />
              <span className="text-[11px] font-extrabold">AI</span>
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
            </>
          )}
        </div>
      );
    }

    // Compact 48x48 draggable floating AI emblem + tiny corner minimize button
    return (
      <div
        style={{
          left: `${launcherPos.x}px`,
          top: `${launcherPos.y}px`,
        }}
        className="fixed z-40 touch-none select-none"
      >
        <div
          role="button"
          tabIndex={0}
          onPointerDown={handleLauncherPointerDown}
          onPointerMove={handleLauncherPointerMove}
          onPointerUp={handleLauncherPointerUp}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setIsOpen(true);
            }
          }}
          aria-label="SINERCO AI ASSISTANT — Geser untuk memindah posisi atau ketuk untuk membuka"
          title="SINERCO AI ASSISTANT (Geser posisi • Ketuk buka)"
          className="flex h-12 w-12 cursor-grab flex-col items-center justify-center rounded-2xl bg-gradient-to-br from-[#1554B5] to-[#0E9F8B] text-white shadow-lg shadow-[#1554B5]/30 ring-2 ring-white/80 transition hover:brightness-110 active:cursor-grabbing active:scale-95"
        >
          <Sparkles className="h-4 w-4 text-white" />
          <span className="mt-0.5 text-[9px] leading-none font-extrabold tracking-wider">AI</span>
        </div>

        <button
          type="button"
          data-no-drag="true"
          onClick={(e) => {
            e.stopPropagation();
            setIsMinimized(true);
          }}
          title="Minimize lambang AI ke tepi layar"
          aria-label="Minimize lambang AI ke tepi layar"
          className="absolute -top-2 -left-2 flex h-6 w-6 items-center justify-center rounded-full border border-[#D5E2F4] bg-white text-[#526684] shadow-sm transition hover:bg-[#EAF2FF] hover:text-[#1554B5]"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  }

  return (
    <section
      aria-label="SINERCO AI ASSISTANT"
      className="fixed inset-x-3 bottom-20 z-50 flex max-h-[76vh] flex-col overflow-hidden rounded-2xl border border-[#D5E2F4] bg-white shadow-2xl sm:inset-x-auto sm:right-4 sm:bottom-20 sm:w-[415px] sm:max-h-[610px] lg:right-6 lg:bottom-6"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 bg-gradient-to-r from-[#1554B5] to-[#0E9F8B] px-3.5 py-2.5 text-white">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15">
            <Bot className="h-5 w-5 text-white" />
          </div>
          <div className="min-w-0">
            <h2 className="truncate text-sm font-extrabold tracking-wide">
              SINERCO AI ASSISTANT
            </h2>
            <p className="truncate text-[11px] font-medium text-white/85">
              {runtimeContext.displayName} • {runtimeContext.userWorkPlacement || 'All Field'}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            onClick={() => {
              ensureUnlockedAudioPlayer();
              if (voiceReplyEnabled) {
                stopAudioPlayback();
                setHandsFreeChatMode(false);
              }
              setVoiceReplyEnabled((v) => !v);
            }}
            title={voiceReplyEnabled ? 'Suara balasan AI aktif (klik untuk bisukan)' : 'Aktifkan suara balasan AI'}
            aria-label={voiceReplyEnabled ? 'Bisukan suara AI' : 'Aktifkan suara AI'}
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-white/90 transition hover:bg-white/15"
          >
            {voiceReplyEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={handleResetChat}
            disabled={isThinking}
            title="Mulai percakapan baru"
            aria-label="Reset percakapan"
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-white/90 transition hover:bg-white/15 disabled:opacity-50"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              stopVoice();
              stopAudioPlayback();
              setHandsFreeChatMode(false);
              setIsOpen(false);
              setIsMinimized(true);
            }}
            title="Minimize ke tepi layar"
            aria-label="Minimize ke tepi layar"
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-white/90 transition hover:bg-white/15"
          >
            <Minimize2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              stopVoice();
              stopAudioPlayback();
              setHandsFreeChatMode(false);
              setIsOpen(false);
            }}
            title="Tutup panel chat"
            aria-label="Tutup SINERCO AI ASSISTANT"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-white/90 transition hover:bg-white/15"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Mode Ngobrol Langsung Bar */}
      <div className="flex items-center justify-between gap-2 border-b border-[#E5EEF9] bg-[#F1F6FD] px-3.5 py-2">
        <div className="min-w-0">
          <p className="text-[11px] font-bold text-[#162742]">
            {handsFreeChatMode
              ? 'Mode Ngobrol Suara Aktif (2 Arah)'
              : 'Ngobrol Langsung dengan Gemini AI'}
          </p>
          <p className="truncate text-[10px] text-[#526684]">
            {handsFreeChatMode
              ? 'AI menjawab dengan suara lalu otomatis mendengar lagi.'
              : 'Ketik, tekan mic, atau aktifkan Mode Ngobrol.'}
          </p>
        </div>
        <button
          type="button"
          onClick={handleToggleHandsFreeChat}
          disabled={isThinking || voiceTranscribing}
          className={`flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-[11px] font-extrabold transition ${
            handsFreeChatMode
              ? 'bg-[#E11D48] text-white shadow-xs hover:bg-rose-700'
              : 'border border-[#BFD5F8] bg-white text-[#1554B5] hover:bg-[#EAF2FF]'
          } disabled:opacity-50`}
        >
          {handsFreeChatMode ? (
            <>
              <Square className="h-3 w-3 fill-current" />
              <span>Stop Ngobrol</span>
            </>
          ) : (
            <>
              <Mic className="h-3.5 w-3.5" />
              <span>Mode Ngobrol</span>
            </>
          )}
        </button>
      </div>

      {/* Conversation History */}
      <div className="flex-1 space-y-3 overflow-y-auto bg-[#F8FBFF] p-3.5">
        {messages.map((msg) => {
          const isUser = msg.role === 'user';
          const isThisSpeaking = speakingMessageId === msg.id;
          return (
            <div
              key={msg.id}
              className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                  isUser
                    ? 'bg-[#1554B5] font-medium text-white shadow-xs'
                    : msg.isBlocked
                      ? 'border border-[#FECDD3] bg-[#FFF1F2] font-medium text-[#9F1239] shadow-2xs'
                      : 'border border-[#D5E2F4] bg-white font-medium text-[#162742] shadow-2xs'
                }`}
              >
                <p className="whitespace-pre-line">{msg.text}</p>

                {msg.actions && msg.actions.length > 0 && (
                  <div className="mt-2.5 space-y-1.5 border-t border-[#E6EEF9] pt-2">
                    {msg.actions.map((act) => (
                      <div
                        key={act.id}
                        className={`flex items-start gap-2 rounded-xl border px-2.5 py-2 text-[11px] ${
                          act.status === 'success'
                            ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]'
                            : act.status === 'blocked'
                              ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]'
                              : 'border-[#FECDD3] bg-[#FFF1F2] text-[#9F1239]'
                        }`}
                      >
                        {act.status === 'success' ? (
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#059669]" />
                        ) : act.status === 'blocked' ? (
                          <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D97706]" />
                        ) : (
                          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#E11D48]" />
                        )}
                        <div className="min-w-0">
                          <p className="font-bold">{act.title}</p>
                          <p className="text-[10.5px] opacity-90">{act.detail}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {!isUser && !msg.isBlocked && (
                  <div className="mt-2 flex items-center justify-end border-t border-[#F1F5F9] pt-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        ensureUnlockedAudioPlayer();
                        if (isThisSpeaking) {
                          stopAudioPlayback();
                        } else {
                          void speakAssistantReply(msg.text, msg.id, false);
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[10.5px] font-bold text-[#1554B5] hover:bg-[#EAF2FF]"
                    >
                      {isThisSpeaking && isGeneratingSpeech ? (
                        <>
                          <Loader2 className="h-3 w-3 animate-spin" />
                          <span>Membuat suara...</span>
                        </>
                      ) : isThisSpeaking ? (
                        <>
                          <Square className="h-2.5 w-2.5 fill-current text-[#E11D48]" />
                          <span className="text-[#E11D48]">Stop Suara</span>
                        </>
                      ) : (
                        <>
                          <Volume2 className="h-3 w-3" />
                          <span>Dengarkan</span>
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
              <span className="mt-1 px-1 text-[10px] font-semibold text-[#64748B]">
                {isUser ? 'Anda' : 'SINERCO AI'} • {msg.timestamp}
              </span>
            </div>
          );
        })}

        {messages.length === 1 && !isThinking && (
          <div className="space-y-1.5 pt-1">
            <p className="px-0.5 text-[11px] font-bold text-[#526684]">
              Contoh instruksi cepat:
            </p>
            <div className="flex flex-col gap-1.5">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => void sendMessage(q)}
                  className="min-h-[40px] rounded-xl border border-[#D5E2F4] bg-white px-3 py-2 text-left text-xs font-semibold text-[#1554B5] transition hover:border-[#93C5FD] hover:bg-[#EAF2FF]"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}

        {isThinking && (
          <div className="flex items-start">
            <div className="flex items-center gap-2 rounded-2xl border border-[#D5E2F4] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#1554B5] shadow-2xs">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Memeriksa data &amp; memproses...</span>
            </div>
          </div>
        )}

        <div ref={scrollEndRef} />
      </div>

      {/* Live Voice Feedback or Error Banner */}
      {(voiceHint || voiceError || speakingMessageId) && (
        <div
          className={`flex items-center justify-between gap-2 border-t px-3.5 py-2 text-[11px] font-semibold ${
            voiceError
              ? 'border-[#FECDD3] bg-[#FFF1F2] text-[#E11D48]'
              : 'border-[#D5E2F4] bg-[#EAF2FF] text-[#1554B5]'
          }`}
        >
          <span className="min-w-0 truncate">
            {voiceError ||
              voiceHint ||
              (isGeneratingSpeech
                ? 'Menyiapkan suara Gemini AI...'
                : 'Gemini AI sedang berbicara...')}
          </span>
          {voiceError ? (
            <button
              type="button"
              onClick={() => setVoiceError('')}
              className="shrink-0 font-bold underline"
            >
              Tutup
            </button>
          ) : speakingMessageId ? (
            <button
              type="button"
              onClick={() => {
                setHandsFreeChatMode(false);
                stopAudioPlayback();
              }}
              className="shrink-0 font-bold text-[#E11D48] underline"
            >
              Stop
            </button>
          ) : null}
        </div>
      )}

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessage(inputText);
        }}
        className="flex items-center gap-2 border-t border-[#D5E2F4] bg-white p-2.5"
      >
        <button
          type="button"
          onClick={handleToggleVoice}
          disabled={isThinking || voiceTranscribing}
          title={
            voiceListening
              ? 'Hentikan mikrofon'
              : voiceTranscribing
                ? 'Memproses suara...'
                : 'Bicara langsung pakai mikrofon'
          }
          aria-label={voiceListening ? 'Hentikan mikrofon' : 'Bicara dengan AI'}
          className={`flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border transition ${
            voiceTranscribing
              ? 'border-[#BFD5F8] bg-[#EEF5FF] text-[#1554B5]'
              : voiceListening
                ? 'border-red-400 bg-red-500 text-white hover:bg-red-600'
                : 'border-[#BFD5F8] bg-[#EEF5FF] text-[#1554B5] hover:bg-[#DDEAFF]'
          } disabled:opacity-50`}
        >
          {voiceTranscribing ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : voiceListening ? (
            <Square className="h-4 w-4 fill-current" />
          ) : (
            <Mic className="h-4 w-4" />
          )}
        </button>

        <input
          ref={inputRef}
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          disabled={isThinking}
          placeholder="Ketik atau tekan mic untuk ngobrol..."
          className="min-h-[44px] flex-1 rounded-xl border border-[#D5E2F4] bg-[#F8FBFF] px-3 text-xs font-medium text-[#162742] placeholder:text-[#7B8FA8] focus:border-[#1554B5] focus:bg-white focus:outline-none disabled:opacity-60"
        />

        <button
          type="submit"
          disabled={!inputText.trim() || isThinking}
          aria-label="Kirim pesan"
          className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl bg-[#1554B5] text-white transition hover:bg-[#1E64CF] disabled:cursor-not-allowed disabled:opacity-45"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </section>
  );
};
