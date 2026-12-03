import { useState } from 'react';
import {
  AlertCircle,
  ExternalLink,
  FileSpreadsheet,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import logoSinerco from '../assets/logo_sinerco.png';
import {
  formatGoogleAuthErrorMessage,
  googleSignIn,
  googleSignInWithRedirectFallback,
  isPopupBlockedOrWebViewError,
} from '../services/authService';

interface AuthPageProps {
  onSignedIn?: () => Promise<void> | void;
}

export function AuthPage({ onSignedIn }: AuthPageProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showWebViewFallback, setShowWebViewFallback] = useState(false);

  const handleGoogleSignIn = async () => {
    if (isLoading || isRedirecting) return;
    setErrorMessage(null);
    setIsLoading(true);
    try {
      await googleSignIn();
      if (onSignedIn) {
        await onSignedIn();
      }
    } catch (err) {
      setErrorMessage(formatGoogleAuthErrorMessage(err));
      if (isPopupBlockedOrWebViewError(err)) {
        setShowWebViewFallback(true);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleRedirectFallback = async () => {
    if (isLoading || isRedirecting) return;
    setErrorMessage(null);
    setIsRedirecting(true);
    try {
      await googleSignInWithRedirectFallback();
    } catch (err) {
      setErrorMessage(formatGoogleAuthErrorMessage(err));
      setIsRedirecting(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-gradient-to-b from-[#F1F6FD] to-[#E5EFFC] p-4 sm:p-5">
      {/* Top Hero Accent */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-56 rounded-b-[48px] bg-gradient-to-br from-[#1554B5] via-[#2573E8] to-[#0E9F8B] opacity-90" />

      <div className="relative z-10 w-full max-w-md rounded-[28px] border border-[#D5E2F4] bg-white/95 p-6 shadow-2xl backdrop-blur-sm sm:p-8">
        <div className="text-center">
          <div className="mx-auto inline-flex rounded-2xl bg-white p-2 shadow-xs">
            <img
              src={logoSinerco}
              alt="Logo Sinerco"
              className="h-14 w-auto object-contain"
            />
          </div>

          <div className="mx-auto my-3.5 h-px w-16 bg-[#D5E2F4]" />

          <h1 className="text-xl font-extrabold tracking-tight text-[#1554B5]">
            SCM Operation &amp; EII Team
          </h1>
          <p className="mt-1 text-xs font-bold tracking-[0.18em] text-[#0E9F8B] uppercase">
            All Field Operations
          </p>

          <p className="mt-3 text-xs leading-relaxed text-[#526684]">
            Masuk menggunakan akun Google Anda untuk mengakses dan menyimpan data operasional, inventaris, laporan kerja, serta daftar tim langsung ke Google Spreadsheet.
          </p>
        </div>

        <div className="mt-6 space-y-3">
          {/* Official Material "Sign in with Google" Button */}
          <button
            type="button"
            disabled={isLoading || isRedirecting}
            onClick={() => void handleGoogleSignIn()}
            className="gsi-material-button flex h-12 w-full items-center justify-center gap-3 rounded-xl border border-[#747775]/40 bg-white px-4 text-sm font-semibold text-[#1F1F1F] shadow-sm transition hover:border-[#1554B5]/50 hover:bg-[#F8FBFF] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-65"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin text-[#1554B5]" />
                <span>Memproses Login Google...</span>
              </>
            ) : (
              <>
                <span className="gsi-material-button-icon flex h-5 w-5 shrink-0 items-center justify-center">
                  <svg
                    version="1.1"
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 48 48"
                    className="block h-5 w-5"
                  >
                    <path
                      fill="#EA4335"
                      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                    />
                    <path
                      fill="#4285F4"
                      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                    />
                    <path
                      fill="#34A853"
                      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                    />
                    <path fill="none" d="M0 0h48v48H0z" />
                  </svg>
                </span>
                <span className="gsi-material-button-contents">Masuk dengan Google</span>
              </>
            )}
          </button>

          {errorMessage && (
            <div className="flex items-start gap-2 rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-3.5 py-2.5 text-left text-xs font-semibold text-[#E11D48]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span className="leading-relaxed">{errorMessage}</span>
            </div>
          )}

          {showWebViewFallback && (
            <button
              type="button"
              disabled={isLoading || isRedirecting}
              onClick={() => void handleRedirectFallback()}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#D5E2F4] bg-[#F1F6FD] px-4 py-2.5 text-xs font-bold text-[#1554B5] transition hover:bg-[#EAF2FF] disabled:opacity-60"
            >
              {isRedirecting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <ExternalLink className="h-3.5 w-3.5" />
              )}
              <span>Mode Alternatif WebView (Redirect Google)</span>
            </button>
          )}
        </div>

        <div className="mt-6 space-y-2 rounded-2xl border border-[#D5E2F4] bg-[#F8FBFF] p-3.5 text-left">
          <div className="flex items-start gap-2 text-[11px] text-[#526684]">
            <FileSpreadsheet className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#059669]" />
            <span>
              Terhubung langsung ke Spreadsheet <strong className="text-[#162742]">SCM &amp; EII Field Database</strong> tanpa perlu Apps Script.
            </span>
          </div>
          <div className="flex items-start gap-2 text-[11px] text-[#526684]">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1554B5]" />
            <span>
              Sesi login tetap tersimpan otomatis saat browser atau aplikasi APK ditutup, sehingga tidak perlu login berulang.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
