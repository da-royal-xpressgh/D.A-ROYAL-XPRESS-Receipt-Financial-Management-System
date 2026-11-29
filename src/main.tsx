import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(<App />);

// Register Progressive Web App Service Worker via Workbox
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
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
}
