// AI-assisted - see AI-USAGE.md #9
import { useState, useEffect, useCallback } from 'react';

// Registers public/sw.js (production build only) and tells the app
// when a new version has been downloaded and is waiting.
export default function useServiceWorker() {
  const [updateReady, setUpdateReady] = useState(false);
  const [registration, setRegistration] = useState(null);

  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) {
      return;
    }

    let mounted = true;

    navigator.serviceWorker.register('/sw.js')
      .then((reg) => {
        if (!mounted) return;

        setRegistration(reg);

        // Only show an update if this page is already controlled
        // (otherwise it's the very first install, not an update).
        if (reg.waiting && navigator.serviceWorker.controller) {
          setUpdateReady(true);
        }

        // Detect a newly downloaded service worker.
        reg.addEventListener('updatefound', () => {
          const newWorker = reg.installing;

          if (!newWorker) return;

          newWorker.addEventListener('statechange', () => {
            if (
              newWorker.state === 'installed' &&
              navigator.serviceWorker.controller
            ) {
              setUpdateReady(true);
            }
          });
        });
      })
      .catch((error) => {
        console.error('[sw] Registration failed:', error);
      });

    return () => {
      mounted = false;
    };
  }, []);

  // Tell the waiting worker to take over, then reload once it has.
  // We only listen for controllerchange AFTER the user clicks Refresh,
  // so the first install (clients.claim) doesn't reload the page by itself.
  const applyUpdate = useCallback(() => {
    if (!registration?.waiting) return;

    navigator.serviceWorker.addEventListener(
      'controllerchange',
      () => window.location.reload(),
      { once: true }
    );
    registration.waiting.postMessage({ type: 'SKIP_WAITING' });
  }, [registration]);

  return { updateReady, applyUpdate };
}