import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(<App />);

// Register Progressive Web App Service Worker via Workbox in production only;
// in development, unregister any stale dev service workers and clear workbox caches.
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  if (import.meta.env.PROD) {
    registerSW({
      immediate: true,
      onRegisteredSW(swUrl, registration) {
        if (registration) {
          console.log('D.A ROYAL XPRESS PWA ServiceWorker registered:', swUrl, registration.scope);
        }
      },
      onOfflineReady() {
        console.log('D.A ROYAL XPRESS application shell cached for offline availability.');
      },
      onRegisterError(error) {
        console.warn('D.A ROYAL XPRESS PWA ServiceWorker registration error:', error);
      },
    });
  } else {
    navigator.serviceWorker
      .getRegistrations()
      .then((registrations) => Promise.all(registrations.map((registration) => registration.unregister())))
      .catch(() => undefined);

    if ('caches' in window) {
      caches
        .keys()
        .then((keys) =>
          Promise.all(
            keys
              .filter((key) => key.includes('workbox') || key.includes('precache'))
              .map((key) => caches.delete(key))
          )
        )
        .catch(() => undefined);
    }
  }
}
