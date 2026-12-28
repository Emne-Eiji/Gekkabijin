import { useEffect, useState } from 'react';
import { useAppState } from '../../app/AppState';
import { Button } from '../../components/ui/Button';
import { Dialog } from '../../components/ui/Dialog';
import { formatLongDate } from '../../lib/dateUtils';
import {
  secureRandomId,
  type ActiveDraftRow,
  type InvalidDraftInfo,
} from '../../storage/draftContract';

/**
 * Startup list of unsaved Log drafts (WO-06D R1 §12.3).
 *
 * The list is captured once at startup from the drafts loaded with the app.
 * Drafts created while editing later in the same page session never reopen
 * this startup list; they are handled by the per-date prompt.
 *
 * Rows show the date only (no content hints). Invalid rows are listed
 * separately with a plain-word reason and are discard-only. Recovery is
 * always explicit: Review opens the Log editor for that date, where the
 * per-date prompt decides. Discard adopts then conditionally clears. Nothing
 * here writes a DayRecord.
 */
export function LogRecoveryDialog({ onResolved }: { onResolved?: () => void }) {
  const {
    activeDrafts,
    invalidDrafts,
    getDraft,
    adoptDraft,
    discardDraft,
    discardInvalidDraft,
    refreshDrafts,
    openLog,
  } = useAppState();
  // Captured once on mount: this component is mounted only after the initial
  // load has completed, so these are the startup drafts.
  const [startupActive, setStartupActive] = useState<readonly ActiveDraftRow[]>(() => activeDrafts);
  const [startupInvalid, setStartupInvalid] = useState<readonly InvalidDraftInfo[]>(() => invalidDrafts);
  const [notNow, setNotNow] = useState(false);
  const [busyDate, setBusyDate] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const open = !notNow && (startupActive.length > 0 || startupInvalid.length > 0);
  useEffect(() => {
    if (!open) onResolved?.();
  }, [open, onResolved]);
  if (!open && !error) return null;

  const removeActive = (date: string) => {
    setStartupActive((rows) => rows.filter((row) => row.date !== date));
  };
  const removeInvalid = (info: InvalidDraftInfo) => {
    setStartupInvalid((rows) => rows.filter((row) => row.fingerprint !== info.fingerprint));
  };

  const handleDiscardActive = async (row: ActiveDraftRow) => {
    if (busyDate !== null) return;
    setBusyDate(row.date);
    setError(null);
    const fresh = await getDraft(row.date);
    if (!fresh.ok) {
      setBusyDate(null);
      setError(fresh.error.message);
      return;
    }
    if (fresh.value.slot.state !== 'active') {
      setBusyDate(null);
      removeActive(row.date);
      await refreshDrafts();
      return;
    }
    const adopted = await adoptDraft({
      date: row.date,
      epoch: fresh.value.epoch,
      expectedRevision: fresh.value.slot.row.revision,
      sessionId: secureRandomId(),
    });
    if (!adopted.ok) {
      setBusyDate(null);
      await refreshDrafts();
      setError('That draft changed in another window. The list was refreshed; nothing was deleted.');
      return;
    }
    const discarded = await discardDraft(adopted.value.fence);
    setBusyDate(null);
    await refreshDrafts();
    if (discarded.ok) {
      removeActive(row.date);
      return;
    }
    setError(
      discarded.error.code === 'DRAFT_CONFLICT'
        ? 'That draft changed in another window. The list was refreshed; nothing newer was deleted.'
        : discarded.error.message,
    );
  };

  const handleDiscardInvalid = async (info: InvalidDraftInfo) => {
    if (busyDate !== null) return;
    setBusyDate(info.date ?? 'invalid');
    setError(null);
    const fresh = await getDraft(info.date);
    const epoch = fresh.ok ? fresh.value.epoch : '';
    const result = await discardInvalidDraft({ date: info.date, epoch, fingerprint: info.fingerprint });
    setBusyDate(null);
    await refreshDrafts();
    if (result.ok) {
      removeInvalid(info);
      return;
    }
    setError(
      result.error.code === 'DRAFT_CONFLICT'
        ? 'That unreadable draft changed in another window. The list was refreshed; nothing was deleted.'
        : result.error.message,
    );
  };

  const handleReview = (date: string) => {
    setNotNow(true);
    openLog(date, 'calendar');
  };

  return (
    <>
      {open && (
        <Dialog
          open={open}
          title="Unsaved drafts found"
          description="Gekkabijin found unsaved Log drafts on this device. They are not saved records. Nothing has been changed."
          onClose={() => setNotNow(true)}
          footer={
            <Button variant="secondary" onClick={() => setNotNow(true)}>
              Not now
            </Button>
          }
        >
          {startupActive.length > 0 && (
            <div>
              <p className="field-label">Unsaved drafts</p>
              <ul className="privacy-list">
                {startupActive.map((row) => (
                  <li key={row.date}>
                    <p className="numeric">{formatLongDate(row.date)}</p>
                    <Button
                      variant="secondary"
                      size="sm"
                      aria-label={`Review draft for ${formatLongDate(row.date)}`}
                      onClick={() => handleReview(row.date)}
                    >
                      Review draft
                    </Button>{' '}
                    <Button
                      variant="danger"
                      size="sm"
                      aria-label={`Discard draft for ${formatLongDate(row.date)}`}
                      onClick={() => void handleDiscardActive(row)}
                      disabled={busyDate !== null}
                    >
                      Discard draft
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {startupInvalid.length > 0 && (
            <div>
              <p className="field-label">Unreadable drafts</p>
              <ul className="privacy-list">
                {startupInvalid.map((info) => (
                  <li key={`${info.date}-${info.fingerprint}`}>
                    <p>
                      <span className="numeric">{info.date ? formatLongDate(info.date) : 'Unknown date'}</span>:{' '}
                      {info.reason}
                    </p>
                    <Button
                      variant="danger"
                      size="sm"
                      aria-label={`Discard unreadable draft for ${info.date ? formatLongDate(info.date) : 'unknown date'}`}
                      onClick={() => void handleDiscardInvalid(info)}
                      disabled={busyDate !== null}
                    >
                      Discard unreadable draft
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p className="field-hint">
            Review opens the Log for that date, where you can restore, discard or leave the draft for later. Discard
            permanently removes the stored draft; saved records are not changed.
          </p>
          {error && (
            <p role="alert" className="field-error">
              {error}
            </p>
          )}
        </Dialog>
      )}
      {!open && error && (
        <div role="alert" className="toast">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} aria-label="Dismiss notification">
            ✕
          </button>
        </div>
      )}
    </>
  );
}
