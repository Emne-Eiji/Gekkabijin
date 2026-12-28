import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useAppState } from '../../app/AppState';
import { navItems } from '../../app/navigation';
import { NavIcon, ShieldIcon } from '../ui/Icons';
import { CereusMark } from '../botanical/CereusMark';
import { useServiceWorkerUpdate } from '../../app/useServiceWorkerUpdate';
import { Button } from '../ui/Button';
import { Dialog } from '../ui/Dialog';
import { WelcomePanel } from './WelcomePanel';
import { LogRecoveryDialog } from '../../features/log/LogRecoveryDialog';

export function AppShell({ children }: { children: ReactNode }) {
  const {
    section,
    navigate,
    toast,
    dismissToast,
    status,
    draftDirty,
    pendingTransition,
    resolvePendingTransition,
    finalizeDraftDiscard,
    reportDraftActionError,
    activeDrafts,
    invalidDrafts,
  } = useAppState();
  const { updateReady, applyUpdate, dismissUpdate } = useServiceWorkerUpdate();
  const [confirmUpdate, setConfirmUpdate] = useState(false);

  // WO-06 startup recovery: when drafts exist at startup, mount the section
  // content only after the startup list is resolved. This prevents a second
  // dialog (the per-date Log prompt) from stacking behind the startup list.
  const startupHasDraftsRef = useRef<boolean | null>(null);
  if (status === 'ready' && startupHasDraftsRef.current === null) {
    startupHasDraftsRef.current = activeDrafts.length > 0 || invalidDrafts.length > 0;
  }
  const [startupResolved, setStartupResolved] = useState(false);
  const onRecoveryResolved = useCallback(() => setStartupResolved(true), []);
  const waitForStartup = status === 'ready' && startupHasDraftsRef.current === true && !startupResolved;

  useEffect(() => {
    if (pendingTransition !== null) setConfirmUpdate(false);
  }, [pendingTransition]);

  const cancelPendingTransition = useCallback(() => resolvePendingTransition(false), [resolvePendingTransition]);
  const discardPendingTransition = useCallback(() => resolvePendingTransition(true), [resolvePendingTransition]);
  const pendingDestination =
    pendingTransition?.kind === 'section'
      ? navItems.find((item) => item.id === pendingTransition.section)?.label ?? pendingTransition.section
      : null;
  const pendingDescription =
    pendingTransition === null
      ? ''
      : pendingTransition.kind === 'log-date'
        ? 'You have unsaved changes in the daily log. Changing the day will discard this draft.'
        : `You have unsaved changes in the daily log. Leaving for ${pendingDestination} will discard this draft.`;

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">Skip to content</a>

      <aside className="sidebar" aria-label="Primary navigation">
        <div className="sidebar__brand">
          <CereusMark size={40} aria-hidden="true" />
          <div>
            <p className="sidebar__name">Gekkabijin</p>
            <p className="sidebar__descriptor">A private cycle journal</p>
          </div>
        </div>
        <nav className="sidebar__nav" aria-label="Sections">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`sidebar__link ${section === item.id ? 'is-active' : ''}`}
              aria-current={section === item.id ? 'page' : undefined}
              onClick={() => navigate(item.id)}
            >
              <NavIcon section={item.id} />
              <span className="sidebar__link-text">
                <span className="sidebar__label">{item.label}</span>
                <span className="sidebar__description">{item.description}</span>
              </span>
            </button>
          ))}
        </nav>
        <div className="sidebar__privacy">
          <ShieldIcon />
          <div>
            <p className="sidebar__privacy-title">Local-only by design</p>
            <p className="sidebar__privacy-copy">No account. No cloud. Records stay on this device.</p>
          </div>
        </div>
      </aside>

      <header className="mobile-header">
        <div className="mobile-header__brand">
          <CereusMark size={30} aria-hidden="true" />
          <div>
            <p className="mobile-header__name">Gekkabijin</p>
            <p className="mobile-header__descriptor">A private cycle journal</p>
          </div>
        </div>
      </header>

      <main id="main-content" className="main-content" tabIndex={-1}>
        <div className="content-frame">
          {status === 'ready' && !waitForStartup && <WelcomePanel />}
          {status === 'ready' && <LogRecoveryDialog onResolved={onRecoveryResolved} />}
          {!waitForStartup && children}
        </div>
      </main>

      <nav className="mobile-nav" aria-label="Primary">
        {navItems.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`mobile-nav__item ${section === item.id ? 'is-active' : ''}`}
            aria-current={section === item.id ? 'page' : undefined}
            onClick={() => navigate(item.id)}
          >
            <NavIcon section={item.id} size={21} />
            <span>{item.label}</span>
          </button>
        ))}
      </nav>

      {updateReady && (
        <div className="update-banner" role="status">
          <span>A new version of Gekkabijin is ready. Your records stay on this device.</span>
          <span className="update-banner__actions">
            <button
              type="button"
              className="btn btn--secondary btn--sm"
              onClick={() => {
                if (draftDirty) setConfirmUpdate(true);
                else applyUpdate();
              }}
            >
              Update now
            </button>
            <button type="button" className="btn btn--ghost btn--sm" onClick={dismissUpdate}>
              Later
            </button>
          </span>
        </div>
      )}

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          <span>{toast}</span>
          <button type="button" onClick={dismissToast} aria-label="Dismiss notification">✕</button>
        </div>
      )}

      <Dialog
        open={pendingTransition !== null}
        title="Discard unsaved draft?"
        description={pendingDescription}
        onClose={cancelPendingTransition}
        footer={
          <>
            <Button variant="secondary" onClick={cancelPendingTransition}>
              Keep editing
            </Button>
            <Button variant="danger" onClick={discardPendingTransition}>
              Discard draft and continue
            </Button>
          </>
        }
      >
        <p>
          Your saved records are not changed. This draft is not saved. Choose Keep editing to continue writing,
          or discard it and continue.
        </p>
      </Dialog>

      {updateReady && (
        <Dialog
          open={confirmUpdate && pendingTransition === null}
          title="Update Gekkabijin now?"
          description="A new version is ready. You have an unsaved draft in the daily log."
          onClose={() => setConfirmUpdate(false)}
          footer={
            <>
              <Button variant="secondary" onClick={() => setConfirmUpdate(false)}>
                Keep editing
              </Button>
              <Button
                variant="danger"
                onClick={() => {
                  setConfirmUpdate(false);
                  void (async () => {
                    const outcome = await finalizeDraftDiscard();
                    if (!outcome.ok) {
                      reportDraftActionError(
                        outcome.message ?? 'The unsaved draft could not be discarded. Nothing was changed.',
                      );
                      return;
                    }
                    applyUpdate();
                  })();
                }}
              >
                Discard draft and update
              </Button>
            </>
          }
        >
          <p>
            Updating reloads the page and discards the unsaved draft. Save the draft first if you want
            to keep it.
          </p>
        </Dialog>
      )}
    </div>
  );
}
