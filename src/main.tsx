import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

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

createRoot(document.getElementById('root')!).render(<App />);
