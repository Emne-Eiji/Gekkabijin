import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Button } from './Button';

interface DialogProps {
  open: boolean;
  title: string;
  description?: string;
  onClose: () => void;
  /** When true, dismissal is not available: X is disabled and Escape/backdrop do nothing. */
  closeDisabled?: boolean;
  children: ReactNode;
  footer?: ReactNode;
}

export function Dialog({ open, title, description, onClose, closeDisabled = false, children, footer }: DialogProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const previouslyFocused = useRef<HTMLElement | null>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    if (!open) return;
    previouslyFocused.current = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    const backdrop = backdropRef.current;
    panel?.focus();

    // Make the rest of the page inert while the modal dialog is open.
    const inerted: Array<{ element: Element; previous: boolean }> = [];
    if (backdrop) {
      for (const child of Array.from(document.body.children)) {
        if (child === backdrop) continue;
        if ('inert' in child) {
          inerted.push({ element: child, previous: Boolean((child as HTMLElement).inert) });
          (child as HTMLElement).inert = true;
        }
      }
    }

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (!closeDisabled) onClose();
        return;
      }
      if (event.key !== 'Tab' || !panel) return;
      const focusables = panel.querySelectorAll<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      );
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      for (const item of inerted) {
        (item.element as HTMLElement).inert = item.previous;
      }
      previouslyFocused.current?.focus();
    };
  }, [open, onClose, closeDisabled]);

  if (!open) return null;

  return createPortal(
    <div
      ref={backdropRef}
      className="dialog-backdrop"
      data-dialog-portal="true"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !closeDisabled) onClose();
      }}
    >
      <div
        ref={panelRef}
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        tabIndex={-1}
      >
        <div className="dialog__header">
          <h2 id={titleId}>{title}</h2>
          <Button variant="ghost" size="sm" onClick={onClose} disabled={closeDisabled} aria-label="Close dialog">
            ✕
          </Button>
        </div>
        {description && <p id={descriptionId} className="dialog__description">{description}</p>}
        <div className="dialog__body">{children}</div>
        {footer && <div className="dialog__footer">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}
