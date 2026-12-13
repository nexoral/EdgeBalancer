'use client';

import { useEffect } from 'react';
import toast from 'react-hot-toast';

export function ServiceWorkerRegister() {
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      (window as any).__ebInstallPrompt = e;
      window.dispatchEvent(new Event('eb-install-prompt-ready'));
    };
    const onInstalled = () => {
      (window as any).__ebInstallPrompt = null;
      window.dispatchEvent(new Event('eb-install-prompt-ready'));
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);

    if (!('serviceWorker' in navigator)) {
      return () => {
        window.removeEventListener('beforeinstallprompt', onBeforeInstall);
        window.removeEventListener('appinstalled', onInstalled);
      };
    }

    if (process.env.NODE_ENV === 'development') {
      navigator.serviceWorker
        .getRegistrations()
        .then((registrations) => Promise.all(registrations.map((r) => r.unregister())))
        .catch(() => {});
      if ('caches' in window) {
        caches
          .keys()
          .then((keys) =>
            Promise.all(keys.filter((k) => k.startsWith('edgebalancer-')).map((k) => caches.delete(k)))
          )
          .catch(() => {});
      }
      return;
    }

    let cancelled = false;

    navigator.serviceWorker
      .register('/sw.js', { scope: '/', updateViaCache: 'none' })
      .then((registration) => {
        if (cancelled) return;

        registration.addEventListener('updatefound', () => {
          const installing = registration.installing;
          if (!installing) return;

          installing.addEventListener('statechange', () => {
            if (installing.state === 'installed' && navigator.serviceWorker.controller) {
              toast(
                (t) => (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span style={{ fontSize: 13 }}>New version available</span>
                    <button
                      type="button"
                      onClick={() => {
                        toast.dismiss(t.id);
                        window.location.reload();
                      }}
                      style={{
                        padding: '4px 10px',
                        fontSize: 12,
                        fontWeight: 600,
                        borderRadius: 6,
                        border: 'none',
                        background: 'var(--accent)',
                        color: '#fff',
                        cursor: 'pointer',
                      }}
                    >
                      Reload
                    </button>
                  </div>
                ),
                { id: 'sw-update', duration: 15000 }
              );
            }
          });
        });
      })
      .catch(() => {
        // Ignore registration failures (e.g., unsupported private browsing contexts)
      });

    return () => {
      cancelled = true;
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  return null;
}
