'use client';

import { useEffect } from 'react';

export default function ServiceWorkerRegistrar() {
  useEffect(() => {
    // Globally capture Chrome/Android/Edge PWA install prompt from page boot
    // so navigating to /account/tv later still has the install prompt ready.
    const handleBeforeInstallPrompt = (e) => {
      e.preventDefault();
      window.__flixonDeferredInstallPrompt = e;
      window.dispatchEvent(new Event('flixon-pwa-ready'));
    };

    const handleAppInstalled = () => {
      window.__flixonDeferredInstallPrompt = null;
      window.__flixonIsInstalled = true;
      window.dispatchEvent(new Event('flixon-pwa-installed'));
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    if ('serviceWorker' in navigator) {
      // updateViaCache:'none' => browser always checks fresh sw.js
      navigator.serviceWorker
        .register('/sw.js', { scope: '/', updateViaCache: 'none' })
        .then((reg) => reg.update().catch(() => {}))
        .catch((err) => {
          console.warn('[SW] Registration failed:', err);
        });
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  return null;
}
