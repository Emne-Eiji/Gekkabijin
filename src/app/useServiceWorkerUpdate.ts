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
      // Only a worker that waits behind a different active worker is an update.
      // WebKit exposes the first-installing worker as both waiting and
      // controller before it activates, when no active worker exists yet
      // (WO-05B, LR-02); that is the initial install, not an update.
      const markWaitingUpdate = (worker: ServiceWorker | null | undefined) => {
        if (!worker) return;
        if (!navigator.serviceWorker.controller) return;
        if (registration.waiting !== worker) return;
        if (!registration.active || registration.active === worker) return;
        waitingRef.current = worker;
        setUpdateReady(true);
      };
      markWaitingUpdate(registration.waiting);
      registration.addEventListener('updatefound', () => {
        const installing = registration.installing;
        if (!installing) return;
        installing.addEventListener('statechange', () => {
          if (installing.state === 'installed') markWaitingUpdate(installing);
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
