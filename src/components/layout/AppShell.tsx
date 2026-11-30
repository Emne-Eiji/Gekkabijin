import type { ReactNode } from 'react';
import { useAppState } from '../../app/AppState';
import { navItems } from '../../app/navigation';
import { NavIcon, ShieldIcon } from '../ui/Icons';
import { CereusMark } from '../botanical/CereusMark';
import { DemoNotice } from '../ui/DemoNotice';

export function AppShell({ children }: { children: ReactNode }) {
  const { section, navigate, toast, dismissToast } = useAppState();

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
            <p className="sidebar__privacy-copy">No account. No cloud. Demo data only in this preview.</p>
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
        <DemoNotice compact />
      </header>

      <main id="main-content" className="main-content" tabIndex={-1}>
        <div className="content-frame">{children}</div>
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

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          <span>{toast}</span>
          <button type="button" onClick={dismissToast} aria-label="Dismiss notification">✕</button>
        </div>
      )}
    </div>
  );
}
