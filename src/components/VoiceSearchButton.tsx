import React, { useEffect, useRef, useState } from 'react';
import { Loader2, Mic, Square } from 'lucide-react';
import { getAiApiUrl } from '../services/aiAssistantService';
import {
  formatVoiceErrorMessage,
  getWebSpeechConstructor,
  hasAndroidVoiceBridge,
  type SpeechRecognitionLike,
} from '../utils/voiceSearch';

interface VoiceSearchButtonProps {
  onTranscript: (transcript: string) => void;
  onListeningChange?: (listening: boolean, interimText: string) => void;
  onError?: (message: string) => void;
  prompt?: string;
  title?: string;
  compact?: boolean;
  variant?: 'inline' | 'button';
  className?: string;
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

export const VoiceSearchButton: React.FC<VoiceSearchButtonProps> = ({
  onTranscript,
  onListeningChange,
  onError,
  prompt = 'Ucapkan nama barang, nomor part, atau instruksi pencarian...',
  title = 'Cari & instruksi suara pakai mikrofon',
  compact = false,
  variant = 'button',
  className = '',
}) => {
  const [listening, setListening] = useState(false);
  const [transcribing, setTranscribing] = useState(false);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const autoStopTimerRef = useRef<number | null>(null);

  const onTranscriptRef = useRef(onTranscript);
  const onListeningChangeRef = useRef(onListeningChange);
  const onErrorRef = useRef(onError);

  useEffect(() => {
    onTranscriptRef.current = onTranscript;
    onListeningChangeRef.current = onListeningChange;
    onErrorRef.current = onError;
  }, [onTranscript, onListeningChange, onError]);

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

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore cleanup errors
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

  const stopListening = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore stop errors
      }
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore stop errors
      }
      return;
    }
    setListening(false);
    onListeningChangeRef.current?.(false, '');
  };

  const startMediaRecorderFallback = async () => {
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function' ||
      typeof MediaRecorder === 'undefined'
    ) {
      onErrorRef.current?.(formatVoiceErrorMessage('not supported'));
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
        if (ev.data && ev.data.size > 0) {
          chunks.push(ev.data);
        }
      };

      recorder.onerror = () => {
        setListening(false);
        setTranscribing(false);
        onListeningChangeRef.current?.(false, '');
        releaseMediaResources();
        onErrorRef.current?.('Gagal merekam suara dari mikrofon.');
      };

      recorder.onstop = async () => {
        const mimeType = recorder.mimeType || chosenMime || 'audio/webm';
        releaseMediaResources();
        setListening(false);

        const blob = new Blob(chunks, { type: mimeType });
        if (blob.size < 400) {
          onListeningChangeRef.current?.(false, '');
          onErrorRef.current?.(formatVoiceErrorMessage('no-speech'));
          return;
        }

        setTranscribing(true);
        onListeningChangeRef.current?.(true, 'Memproses suara...');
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
          onTranscriptRef.current(data.text.trim());
        } catch (err) {
          const msg =
            err instanceof Error ? err.message : 'Gagal memproses rekaman suara.';
          onErrorRef.current?.(msg);
        } finally {
          setTranscribing(false);
          onListeningChangeRef.current?.(false, '');
        }
      };

      recorder.start();
      setListening(true);
      onListeningChangeRef.current?.(true, 'Merekam... klik Stop jika selesai');

      autoStopTimerRef.current = window.setTimeout(() => {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
          try {
            mediaRecorderRef.current.stop();
          } catch {
            // ignore
          }
        }
      }, 7000);
    } catch (err) {
      releaseMediaResources();
      setListening(false);
      onListeningChangeRef.current?.(false, '');
      const raw = err instanceof Error ? err.message : 'not-allowed';
      onErrorRef.current?.(formatVoiceErrorMessage(raw));
    }
  };

  const startNativeAndroidVoice = (): boolean => {
    const bridge = window.AndroidVoiceBridge;
    if (!bridge) return false;

    setListening(true);
    onListeningChangeRef.current?.(true, '');

    window.__onAndroidVoiceResult = (transcript: string) => {
      setListening(false);
      onListeningChangeRef.current?.(false, '');
      const clean = (transcript || '').trim();
      if (clean) {
        onTranscriptRef.current(clean);
      } else {
        onErrorRef.current?.(formatVoiceErrorMessage('no-speech'));
      }
      delete window.__onAndroidVoiceResult;
      delete window.__onAndroidVoiceError;
    };

    window.__onAndroidVoiceError = (errMsg: string) => {
      setListening(false);
      onListeningChangeRef.current?.(false, '');
      const formatted = formatVoiceErrorMessage(errMsg);
      if (formatted) {
        onErrorRef.current?.(formatted);
      }
      delete window.__onAndroidVoiceResult;
      delete window.__onAndroidVoiceError;
    };

    try {
      bridge.startVoiceSearch(prompt);
      return true;
    } catch {
      setListening(false);
      onListeningChangeRef.current?.(false, '');
      delete window.__onAndroidVoiceResult;
      delete window.__onAndroidVoiceError;
      return false;
    }
  };

  const handleToggleVoice = () => {
    if (transcribing) return;

    if (listening) {
      stopListening();
      return;
    }

    if (hasAndroidVoiceBridge() && startNativeAndroidVoice()) {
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
        setListening(true);
        onListeningChangeRef.current?.(true, '');
      };

      recognition.onresult = (event) => {
        let finalChunk = '';
        let interimChunk = '';

        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const result = event.results[i];
          const text = result[0]?.transcript ?? '';
          if (result.isFinal) {
            finalChunk += `${text} `;
          } else {
            interimChunk += `${text} `;
          }
        }

        if (finalChunk.trim()) {
          latestFinal = `${latestFinal} ${finalChunk}`.trim();
        }
        latestInterim = interimChunk.trim();

        const preview = (latestFinal || latestInterim).trim();
        onListeningChangeRef.current?.(true, preview);

        if (finalChunk.trim() && latestFinal) {
          emittedFinal = true;
          onTranscriptRef.current(latestFinal);
        }
      };

      recognition.onerror = (event) => {
        const code = (event.error || event.message || '').toLowerCase();
        setListening(false);
        onListeningChangeRef.current?.(false, '');
        recognitionRef.current = null;

        if (
          code.includes('service-not-allowed') ||
          code.includes('language-not-supported') ||
          code.includes('network')
        ) {
          void startMediaRecorderFallback();
          return;
        }

        const msg = formatVoiceErrorMessage(code);
        if (msg) {
          onErrorRef.current?.(msg);
        }
      };

      recognition.onend = () => {
        setListening(false);
        onListeningChangeRef.current?.(false, '');
        if (!emittedFinal && (latestFinal || latestInterim).trim()) {
          onTranscriptRef.current((latestFinal || latestInterim).trim());
        }
        recognitionRef.current = null;
      };

      recognition.start();
    } catch {
      void startMediaRecorderFallback();
    }
  };

  if (variant === 'inline') {
    return (
      <button
        type="button"
        onClick={handleToggleVoice}
        disabled={transcribing}
        title={listening ? 'Hentikan mikrofon' : transcribing ? 'Memproses suara...' : title}
        aria-label={listening ? 'Hentikan pencarian suara' : 'Cari barang dengan suara'}
        className={`inline-flex shrink-0 items-center justify-center gap-1 rounded-lg border transition ${
          transcribing
            ? 'border-[#BFD5F8] bg-[#EEF5FF] text-[#1554B5]'
            : listening
              ? 'animate-pulse border-red-400 bg-red-500 text-white shadow-xs hover:bg-red-600'
              : 'border-[#BFD5F8] bg-[#EEF5FF] text-[#1554B5] hover:bg-[#1554B5] hover:text-white'
        } ${compact ? 'h-6 px-1.5 text-[10px] font-bold' : 'h-7 px-2 text-[11px] font-bold'} ${className}`}
      >
        {transcribing ? (
          <Loader2 className={compact ? 'h-3 w-3 animate-spin' : 'h-3.5 w-3.5 animate-spin'} />
        ) : listening ? (
          <>
            <Square className={compact ? 'h-2.5 w-2.5 fill-current' : 'h-3 w-3 fill-current'} />
            {!compact && <span>Stop</span>}
          </>
        ) : (
          <>
            <Mic className={compact ? 'h-3.5 w-3.5' : 'h-3.5 w-3.5'} />
            {!compact && <span className="hidden sm:inline">Mic</span>}
          </>
        )}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleToggleVoice}
      disabled={transcribing}
      title={listening ? 'Hentikan mikrofon' : transcribing ? 'Memproses suara...' : title}
      aria-label={listening ? 'Hentikan pencarian suara' : 'Cari barang dengan suara'}
      className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border transition ${
        transcribing
          ? 'border-[#BFD5F8] bg-[#EEF5FF] text-[#1554B5]'
          : listening
            ? 'animate-pulse border-red-400 bg-red-500 text-white shadow-sm hover:bg-red-600'
            : 'border-[#BFD5F8] bg-[#EEF5FF] text-[#1554B5] hover:bg-[#DDEAFF]'
      } ${compact ? 'h-8 px-2.5 text-[11px] font-bold' : 'min-h-[38px] px-3 py-2 text-xs font-bold'} ${className}`}
    >
      {transcribing ? (
        <>
          <Loader2 className={compact ? 'h-3.5 w-3.5 animate-spin' : 'h-4 w-4 animate-spin'} />
          {!compact && <span className="hidden sm:inline">Proses...</span>}
        </>
      ) : listening ? (
        <>
          <Square className={compact ? 'h-3 w-3 fill-current' : 'h-3.5 w-3.5 fill-current'} />
          {!compact && <span>Stop</span>}
        </>
      ) : (
        <>
          <Mic className={compact ? 'h-3.5 w-3.5' : 'h-4 w-4'} />
          {!compact && <span className="hidden sm:inline">Suara</span>}
        </>
      )}
    </button>
  );
};
