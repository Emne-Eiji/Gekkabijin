/**
 * Gekkabijin — service-worker registration and update flow (Stage F, WO-03).
 *
 * The service worker is registered only in production builds. A new version
 * never activates on its own: it waits until the user chooses "Update now",
 * which lets the waiting worker activate and then reloads the page. Nothing
 * is updated or reloaded without that choice, so unsaved work is not
 * discarded by the application.
 */

import { useCallback, useEffect, useRef, useState } from 'react';

export interface ServiceWorkerUpdate {
  readonly updateReady: boolean;
  readonly applyUpdate: () => void;
  readonly dismissUpdate: () => void;
}

export function useServiceWorkerUpdate(): ServiceWorkerUpdate {
  const [updateReady, setUpdateReady] = useState(false);
  const waitingRef = useRef<ServiceWorker | null>(null);
  const reloadRef = useRef(false);

  useEffect(() => {
    if (!import.meta.env.PROD) return;
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;

    const onControllerChange = () => {
      if (reloadRef.current) {
        reloadRef.current = false;
        window.location.reload();
      }
    };
    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);

    const track = (registration: ServiceWorkerRegistration) => {
      if (registration.waiting && navigator.serviceWorker.controller) {
        waitingRef.current = registration.waiting;
        setUpdateReady(true);
      }
      registration.addEventListener('updatefound', () => {
        const installing = registration.installing;
        if (!installing) return;
        installing.addEventListener('statechange', () => {
          if (installing.state === 'installed' && navigator.serviceWorker.controller) {
            waitingRef.current = installing;
            setUpdateReady(true);
          }
        });
      });
    };

    navigator.serviceWorker
      .register('/sw.js')
      .then((registration) => {
        track(registration);
      })
      .catch(() => {
        // Registration can fail in restricted contexts; the app still works online.
      });

    return () => {
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
    };
  }, []);

  const applyUpdate = useCallback(() => {
    const waiting = waitingRef.current;
    if (!waiting) return;
    reloadRef.current = true;
    waiting.postMessage({ type: 'SKIP_WAITING' });
  }, []);

  const dismissUpdate = useCallback(() => setUpdateReady(false), []);

  return { updateReady, applyUpdate, dismissUpdate };
}
