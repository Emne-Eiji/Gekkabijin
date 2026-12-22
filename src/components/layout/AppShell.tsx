import { useState, type ReactNode } from 'react';
import { useAppState } from '../../app/AppState';
import { navItems } from '../../app/navigation';
import { NavIcon, ShieldIcon } from '../ui/Icons';
import { CereusMark } from '../botanical/CereusMark';
import { useServiceWorkerUpdate } from '../../app/useServiceWorkerUpdate';
import { Button } from '../ui/Button';
import { Dialog } from '../ui/Dialog';
import { WelcomePanel } from './WelcomePanel';

export function AppShell({ children }: { children: ReactNode }) {
  const { section, navigate, toast, dismissToast, status, draftDirty } = useAppState();
  const { updateReady, applyUpdate, dismissUpdate } = useServiceWorkerUpdate();
  const [confirmUpdate, setConfirmUpdate] = useState(false);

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
          {status === 'ready' && <WelcomePanel />}
          {children}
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

      {updateReady && (
        <Dialog
          open={confirmUpdate}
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
                  applyUpdate();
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
