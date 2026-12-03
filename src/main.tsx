import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';

// Clean up legacy Apps Script storage key if present
try {
  localStorage.removeItem('scm_eii_gas_webapp_url_v1');
} catch {
  // ignore storage errors
}

if (import.meta.env.DEV) {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker
      .getRegistrations()
      .then((regs) => {
        regs.forEach((reg) => {
          void reg.unregister();
        });
      })
      .catch(() => undefined);
  }
} else {
  try {
    registerSW({
      immediate: true,
      onOfflineReady() {
        console.info('SCM & EII Field siap digunakan offline.');
      },
    });
  } catch (err) {
    console.warn('Service worker registration skipped:', err);
  }
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
