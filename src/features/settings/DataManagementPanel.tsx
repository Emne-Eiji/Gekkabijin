import { useMemo, useRef, useState } from 'react';
import { useAppState } from '../../app/AppState';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Dialog } from '../../components/ui/Dialog';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { SegmentedControl } from '../../components/ui/SegmentedControl';
import {
  buildExportFile,
  exportFileName,
  parseImportFile,
  planImport,
  validateImportFileSize,
  serializeExportFile,
  type ConflictResolution,
  type ImportMode,
  type ImportPreview,
  type RejectedRecord,
} from '../../data/transfer';

const MODE_OPTIONS = [
  { value: 'merge', label: 'Merge (default)' },
  { value: 'replace', label: 'Replace all records' },
] as const;

function plural(count: number, singular: string, pluralForm = `${singular}s`): string {
  return count === 1 ? singular : pluralForm;
}

function dateList(dates: readonly string[], limit = 24): string {
  if (dates.length <= limit) return dates.join(', ');
  return `${dates.slice(0, limit).join(', ')} and ${dates.length - limit} more`;
}

export function DataManagementPanel() {
  const { records, preferences, todayISO, applyImport, deleteAllData, deletionStatus } = useAppState();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [importPreview, setImportPreview] = useState<ImportPreview | null>(null);
  const [importFileName, setImportFileName] = useState<string | null>(null);
  const [importMode, setImportMode] = useState<ImportMode>('merge');
  const [resolutions, setResolutions] = useState<Record<string, ConflictResolution>>({});
  const [restorePreferences, setRestorePreferences] = useState(true);
  const [importing, setImporting] = useState(false);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleExport = () => {
    setExportStatus(null);
    try {
      const now = new Date();
      const file = buildExportFile(records, preferences, now);
      const blob = new Blob([serializeExportFile(file)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = exportFileName(now);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setExportStatus(`Export prepared with ${file.recordCount} record${file.recordCount === 1 ? '' : 's'}. Check your browser’s downloads.`);
    } catch {
      setError('The export file could not be prepared. Nothing was changed.');
    }
  };

  const handleFile = async (file: File | null) => {
    setImportError(null);
    setImportStatus(null);
    setImportPreview(null);
    setImportFileName(file?.name ?? null);
    setImportMode('merge');
    setResolutions({});
    setRestorePreferences(true);
    if (!file) return;
    // File-level size validation happens before the file is read: an
    // oversized file is never read into text, parsed or applied (IR-02).
    const sizeCheck = validateImportFileSize(file.size);
    if (!sizeCheck.ok) {
      setImportError(sizeCheck.error);
      return;
    }
    try {
      const text = await file.text();
      const parsed = parseImportFile(text, todayISO);
      if (!parsed.ok) {
        setImportError(parsed.error);
        return;
      }
      setImportPreview(parsed.value);
    } catch {
      setImportError('The file could not be read. Choose a local JSON export file.');
    }
  };

  const plan = useMemo(
    () =>
      importPreview
        ? planImport(records, importPreview.records, importMode, resolutions)
        : null,
    [importPreview, records, importMode, resolutions],
  );

  const setResolution = (date: string, value: ConflictResolution) => {
    setResolutions((previous) => ({ ...previous, [date]: value }));
    setImportStatus(null);
  };

  const rejected: readonly RejectedRecord[] = importPreview?.rejected ?? [];
  const preferencesInFile = importPreview?.preferences ?? null;
  const prefsToRestore = restorePreferences ? preferencesInFile : null;

  const canApply = (() => {
    if (!importPreview || !plan || importing) return false;
    if (rejected.length > 0) return false;
    if (importMode === 'replace') return true;
    return plan.toWrite.length > 0 || prefsToRestore !== null;
  })();

  const performApply = async () => {
    if (!importPreview || !plan) return;
    setImporting(true);
    setImportError(null);
    setImportStatus(null);
    const result = await applyImport({
      mode: importMode,
      records: plan.toWrite,
      preferences: prefsToRestore,
    });
    setImporting(false);
    setConfirmReplace(false);
    if (!result.ok) {
      setImportError(result.error.message);
      return;
    }
    if (importMode === 'replace') {
      setImportStatus(
        `Replacement complete: ${result.value} ${plural(result.value, 'record')} now in the journal.`,
      );
    } else if (result.value > 0) {
      setImportStatus(
        `Merge complete: ${result.value} ${plural(result.value, 'record')} added or updated. Existing records were not changed unless you chose to use the imported record.`,
      );
    } else {
      setImportStatus('Merge complete: no records were changed.');
    }
    setImportPreview(null);
    setImportFileName(null);
    setResolutions({});
    setImportMode('merge');
    setRestorePreferences(true);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const deletionPending = deletionStatus.state === 'deleting' || deletionStatus.state === 'blocked';
  const deletionDisabled = deletionPending || deletionStatus.state === 'failed';

  const handleDeleteAll = async () => {
    setConfirmDelete(false);
    setError(null);
    setExportStatus(null);
    setImportPreview(null);
    setImportFileName(null);
    setImportMode('merge');
    setResolutions({});
    // The repository and AppState own the deletion lifecycle, including a
    // blocked request that can still finish later without another click.
    await deleteAllData();
  };

  return (
    <Card padding="lg" id="data">
      <h2 className="settings-title">Data management</h2>
      <p className="muted-copy">
        Your records live only in this browser on this device. Export a backup file if you want to keep or move
        them. Nothing is uploaded anywhere.
      </p>

      {error && <p role="alert" className="field-error">{error}</p>}

      <div className="data-actions">
        <div className="data-action">
          <div>
            <p className="data-action__title">Export local data</p>
            <p className="data-action__copy">
              Save a local JSON backup of your records and preferences ({records.length} record
              {records.length === 1 ? '' : 's'}). Unsaved drafts are not included. The file is not encrypted.
            </p>
          </div>
          <div className="data-action__control">
            <Button variant="secondary" onClick={handleExport}>Export backup file</Button>
          </div>
        </div>
        {exportStatus && (
          <p className="field-hint" role="status">{exportStatus}</p>
        )}

        <div className="data-action">
          <div>
            <p className="data-action__title">Import local data</p>
            <p className="data-action__copy">
              Read a Gekkabijin backup file (up to 10 MB). The whole file is checked before anything is written.
              Merge is the default: existing records stay unless you explicitly choose to use an imported record.
            </p>
          </div>
          <div className="data-action__control">
            <input
              ref={fileInputRef}
              id="import-file"
              className="sr-only"
              type="file"
              accept=".json,application/json"
              aria-label="Choose a Gekkabijin backup file"
              onChange={(e) => void handleFile(e.target.files?.[0] ?? null)}
            />
            <Button variant="secondary" onClick={() => fileInputRef.current?.click()}>
              Choose backup file
            </Button>
          </div>
        </div>

        {importError && <p role="alert" className="field-error">{importError}</p>}
        {importStatus && <p className="field-hint" role="status">{importStatus}</p>}

        {importPreview && plan && (
          <div className="import-preview">
            <p className="data-action__title">Preview: {importFileName}</p>
            <p className="muted-copy">
              {importPreview.records.length} valid {plural(importPreview.records.length, 'record')} found
              {importPreview.rejected.length > 0
                ? `, ${importPreview.rejected.length} rejected ${plural(importPreview.rejected.length, 'record')}`
                : ''}
              . Nothing has been written yet.
            </p>

            {rejected.length > 0 && (
              <div>
                <p className="field-label">Rejected records</p>
                <ul className="import-rejected">
                  {rejected.map((item) => (
                    <li key={`${item.index}-${item.date}`}>
                      Record {item.index + 1}
                      {item.date ? ` (${item.date})` : ''}: {item.reason}
                    </li>
                  ))}
                </ul>
                <p role="alert" className="field-error">
                  This file contains rejected records, so nothing can be applied. Correct the file and export it
                  again. Your journal was not changed.
                </p>
              </div>
            )}

            <SegmentedControl
              label="Import mode"
              name="import-mode"
              options={MODE_OPTIONS}
              value={importMode}
              onChange={(value) => {
                setImportMode(value as ImportMode);
                setImportStatus(null);
              }}
            />

            {importMode === 'merge' && (
              <>
                <p className="muted-copy">
                  Merge adds missing dates and never removes your records. An identical existing record is
                  listed as unchanged. A differing existing record is a conflict: it is kept unless you choose
                  Use imported record for that date.
                </p>
                <dl className="import-summary">
                  <div><dt>Records to add</dt><dd>{plan.additions.length}</dd></div>
                  <div><dt>Existing records unchanged</dt><dd>{plan.existingUnchanged.length}</dd></div>
                  <div><dt>Conflicts</dt><dd>{plan.conflicts.length}</dd></div>
                  <div><dt>Rejected records</dt><dd>{rejected.length}</dd></div>
                </dl>
                {plan.additions.length > 0 && (
                  <div>
                    <p className="field-label">Dates to add</p>
                    <p className="muted-copy numeric">{dateList(plan.additions.map((record) => record.date))}</p>
                  </div>
                )}
                {plan.existingUnchanged.length > 0 && (
                  <div>
                    <p className="field-label">Existing dates left unchanged</p>
                    <p className="muted-copy numeric">
                      {dateList(plan.existingUnchanged.map((record) => record.date))}
                    </p>
                  </div>
                )}
                {plan.conflicts.length > 0 && (
                  <div className="import-conflicts">
                    <p className="field-label">Conflicts — choose what to do for each date</p>
                    {plan.conflicts.map((conflict) => (
                      <fieldset key={conflict.date} className="import-conflict">
                        <legend className="numeric">{conflict.date}</legend>
                        <label className="import-option">
                          <input
                            type="radio"
                            name={`conflict-${conflict.date}`}
                            checked={resolutions[conflict.date] !== 'use-imported'}
                            onChange={() => setResolution(conflict.date, 'keep-existing')}
                          />
                          Keep my existing record
                        </label>
                        <label className="import-option">
                          <input
                            type="radio"
                            name={`conflict-${conflict.date}`}
                            checked={resolutions[conflict.date] === 'use-imported'}
                            onChange={() => setResolution(conflict.date, 'use-imported')}
                          />
                          Use the imported record for this date
                        </label>
                      </fieldset>
                    ))}
                  </div>
                )}
              </>
            )}

            {importMode === 'replace' && (
              <div className="import-replace-warning">
                <p className="field-label">Replacement is destructive</p>
                <p className="muted-copy">
                  Replace removes every record currently on this device and writes the{' '}
                  {plan.toWrite.length} valid {plural(plan.toWrite.length, 'record')} from this file.
                  {records.length > 0
                    ? ` It removes ${plan.removedDates.length} existing ${plural(plan.removedDates.length, 'date')} not in this file and replaces ${plan.replacedDates.length} existing ${plural(plan.replacedDates.length, 'date')} with different content.`
                    : ''}{' '}
                  Any unsaved drafts stored on this device are also removed. You will be asked to confirm this
                  destructive action. It cannot be undone unless you exported a backup earlier.
                </p>
              </div>
            )}

            {preferencesInFile && (
              <>
                <label className="import-option">
                  <input
                    type="checkbox"
                    checked={restorePreferences}
                    onChange={(e) => setRestorePreferences(e.target.checked)}
                  />
                  Restore preferences from this file (theme, estimate visibility, question answers and dismissals)
                </label>
                <p className="field-hint">
                  {restorePreferences
                    ? 'Preferences from the backup will replace your current preferences. Records follow the import mode above.'
                    : 'Your current preferences will be kept.'}
                </p>
              </>
            )}

            <div className="import-actions">
              {importMode === 'merge' ? (
                <Button
                  onClick={() => void performApply()}
                  disabled={!canApply}
                >
                  {importing
                    ? 'Applying merge…'
                    : `Apply merge${plan.toWrite.length > 0 ? ` (${plan.toWrite.length} ${plural(plan.toWrite.length, 'record')} to write)` : ''}`}
                </Button>
              ) : (
                <Button
                  variant="danger"
                  onClick={() => setConfirmReplace(true)}
                  disabled={!canApply}
                >
                  Review permanent replacement…
                </Button>
              )}
              <p className="field-hint">
                {rejected.length > 0
                  ? 'Apply is disabled because this file has rejected records.'
                  : importMode === 'merge' && !canApply
                    ? 'Nothing new to apply from this preview.'
                    : 'The import is written in one transaction. If it fails, nothing is changed.'}
              </p>
            </div>
          </div>
        )}

        <div className="data-action">
          <div>
            <p className="data-action__title">Delete all data</p>
            <p className="data-action__copy">
              Permanently remove every record, preference and unsaved draft from this browser, including stored draft
              information. This cannot be undone.
            </p>
          </div>
          <div className="data-action__control">
            <StatusBadge tone="warning">Irreversible</StatusBadge>
            <Button
              variant="danger"
              onClick={() => setConfirmDelete(true)}
              disabled={deletionDisabled}
            >
              Delete all data
            </Button>
          </div>
        </div>
        {deletionStatus.state === 'deleting' && (
          <p className="field-hint" role="status">Deleting your journal data…</p>
        )}
        {deletionStatus.state === 'blocked' && (
          <p className="field-hint" role="status">
            Deletion is waiting for another open Gekkabijin window or connection to close. Close other
            Gekkabijin tabs or windows. The deletion will continue when the database is no longer in use.
          </p>
        )}
        {deletionStatus.state === 'deleted' && (
          <p className="field-hint" role="status">
            Your Gekkabijin journal database has been deleted. This includes records, preferences and unsaved drafts.
            This does not remove browser or operating-system backups, or export files you saved separately.
          </p>
        )}
        {deletionStatus.state === 'failed' && (
          <div>
            <p className="field-error" role="alert">
              {deletionStatus.error?.message ??
                'The journal database could not be deleted. Your data may still exist in this browser. You can try again.'}
            </p>
            <Button variant="secondary" onClick={() => void deleteAllData()}>Try again</Button>
          </div>
        )}
      </div>

      <Dialog
        open={confirmReplace}
        title="Replace the whole journal?"
        description="This permanently replaces every record currently stored by Gekkabijin in this browser with the records in the chosen file."
        onClose={() => setConfirmReplace(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmReplace(false)}>Cancel</Button>
            <Button variant="danger" onClick={() => void performApply()} disabled={importing}>
              {importing ? 'Replacing…' : 'Replace all journal records permanently'}
            </Button>
          </>
        }
      >
        {plan && importMode === 'replace' && (
          <>
            <p>
              The journal will hold exactly {plan.toWrite.length} valid {plural(plan.toWrite.length, 'record')} from
              {' '}{importFileName ?? 'the chosen file'}.
            </p>
            <p>
              {records.length > 0
                ? `${plan.removedDates.length} existing ${plural(plan.removedDates.length, 'date')} not in the file will be removed. ${plan.replacedDates.length} existing ${plural(plan.replacedDates.length, 'date')} will be replaced with different content.`
                : 'The current journal has no records.'}
            </p>
            <p>
              {preferencesInFile && restorePreferences
                ? 'Preferences from the file will also replace your current preferences.'
                : 'Your current preferences will be kept.'}
            </p>
            <p>This cannot be undone unless you exported a backup file earlier.</p>
          </>
        )}
      </Dialog>

      <Dialog
        open={confirmDelete}
        title="Delete all journal data?"
        description="This permanently deletes every record, preference and unsaved draft stored by Gekkabijin in this browser."
        onClose={() => setConfirmDelete(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmDelete(false)}>Cancel</Button>
            <Button variant="danger" onClick={() => void handleDeleteAll()}>Delete everything permanently</Button>
          </>
        }
      >
        <p>Exactly this is deleted: all of your day records for every date, your preferences (theme, estimate visibility, question answers and dismissed follow-ups), and every unsaved Log draft (draft text, draft ownership information and cleared draft slots).</p>
        <p>
          The app also attempts to remove its local database. If another Gekkabijin window is open, deletion waits
          until that window is closed, then continues automatically. Close other Gekkabijin tabs or windows to let
          deletion finish.
        </p>
        <p>
          What cannot be guaranteed: copies that may already exist elsewhere, such as browser or device backups,
          filesystem remnants, or any export file you saved earlier. Delete those separately if you want them gone.
        </p>
        <p>After deletion the app returns to an empty journal. This action cannot be undone.</p>
      </Dialog>
    </Card>
  );
}
