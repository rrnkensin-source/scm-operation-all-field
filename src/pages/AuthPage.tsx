import { useState } from 'react';
import { Loader2, ShieldCheck } from 'lucide-react';
import logoSinerco from '../assets/logo_sinerco.png';
import { signInWithGoogle } from '../services/authService';

interface AuthPageProps {
  reconnectMode?: boolean;
  userEmail?: string | null;
}

export function AuthPage({ reconnectMode = false }: AuthPageProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleGoogleLogin = async () => {
    setErrorMessage(null);
    setIsLoading(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal masuk dengan akun Google.';
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-gradient-to-b from-[#F1F6FD] to-[#E5EFFC] p-5">
      {/* Subtle Top Hero Accent */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-56 rounded-b-[48px] bg-gradient-to-br from-[#1554B5] via-[#2573E8] to-[#0E9F8B] opacity-90" />

      <div className="relative z-10 w-full max-w-md rounded-[28px] border border-[#D5E2F4] bg-white/95 p-8 text-center shadow-2xl backdrop-blur-sm">
        <div className="mx-auto inline-flex rounded-2xl bg-white p-2">
          <img
            src={logoSinerco}
            alt="Logo Sinerco"
            className="h-14 w-auto object-contain"
          />
        </div>

        <div className="mx-auto my-5 h-px w-16 bg-[#D5E2F4]" />

        <h1 className="text-xl font-extrabold tracking-tight text-[#1554B5]">
          SCM Operation &amp; EII Team
        </h1>
        <p className="mt-1 text-xs font-bold tracking-[0.18em] text-[#0E9F8B] uppercase">
          All Field Operations
        </p>

        <p className="mt-4 text-sm leading-relaxed text-[#526684]">
          {reconnectMode
            ? 'Login Anda perlu disambungkan ulang agar data dapat dibaca dan disimpan.'
            : 'Masuk menggunakan akun Google untuk mengakses portal operasional dan data tim secara terintegrasi.'}
        </p>

        {errorMessage && (
          <div className="mt-4 rounded-2xl border border-[#FECDD3] bg-[#FFF1F2] p-3 text-left text-xs font-medium text-[#E11D48]">
            {errorMessage}
          </div>
        )}

        {reconnectMode ? (
          <button
            type="button"
            disabled={isLoading}
            onClick={handleGoogleLogin}
            className="mt-7 flex w-full items-center justify-center gap-2.5 rounded-2xl bg-[#1554B5] px-5 py-3.5 text-sm font-bold text-white shadow-md transition hover:bg-[#2573E8] active:scale-[0.99] disabled:opacity-60"
          >
            {isLoading && <Loader2 className="h-4 w-4 animate-spin text-white" />}
            <span>{isLoading ? 'Memproses Login...' : 'Login'}</span>
          </button>
        ) : (
          <button
            type="button"
            disabled={isLoading}
            onClick={handleGoogleLogin}
            className="mt-7 flex w-full items-center justify-center gap-3 rounded-2xl border border-[#D5E2F4] bg-white px-5 py-3.5 text-sm font-bold text-[#162742] shadow-md transition hover:border-[#2573E8] hover:bg-[#F8FBFF] disabled:opacity-60"
          >
            {isLoading ? (
              <Loader2 className="h-5 w-5 animate-spin text-[#1554B5]" />
            ) : (
              <svg className="h-5 w-5 shrink-0" viewBox="0 0 48 48" aria-hidden="true">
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
              </svg>
            )}
            <span>{isLoading ? 'Memproses Login...' : 'Sign in with Google'}</span>
          </button>
        )}

        <div className="mt-6 flex items-center justify-center gap-1.5 text-[11px] text-[#7D90AC]">
          <ShieldCheck className="h-4 w-4 text-[#0E9F8B]" />
          <span>Akses Aman &amp; Terintegrasi</span>
        </div>
      </div>
    </div>
  );
}
