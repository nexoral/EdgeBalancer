'use client';

import { useEffect } from 'react';
import toast from 'react-hot-toast';

export function ServiceWorkerRegister() {
  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
      return;
    }

    let cancelled = false;

    navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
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
    };
  }, []);

  return null;
}
