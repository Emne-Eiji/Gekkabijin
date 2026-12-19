import { useRef, useState } from 'react';
import { useAppState } from '../../app/AppState';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Dialog } from '../../components/ui/Dialog';
import { StatusBadge } from '../../components/ui/StatusBadge';
import {
  buildExportFile,
  exportFileName,
  parseImportFile,
  serializeExportFile,
  type ImportPreview,
} from '../../data/transfer';
import type { RejectedRecord } from '../../data/transfer';

export function DataManagementPanel() {
  const { records, preferences, todayISO, deleteAllData } = useAppState();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [importPreview, setImportPreview] = useState<ImportPreview | null>(null);
  const [importFileName, setImportFileName] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteStatus, setDeleteStatus] = useState<string | null>(null);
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
    setImportPreview(null);
    setImportFileName(file?.name ?? null);
    if (!file) return;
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

  const handleDeleteAll = async () => {
    setError(null);
    setDeleteStatus(null);
    const result = await deleteAllData();
    setConfirmDelete(false);
    if (!result.ok) {
      setError(result.error.message);
      return;
    }
    setExportStatus(null);
    setImportPreview(null);
    setImportFileName(null);
    setDeleteStatus('All local journal data was deleted from this browser.');
  };

  const rejected: readonly RejectedRecord[] = importPreview?.rejected ?? [];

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
              {records.length === 1 ? '' : 's'}). The file is not encrypted.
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
              Read a Gekkabijin backup file. The whole file is checked before anything is written; valid
              records and rejected records are listed before you decide.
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

        {importPreview && (
          <div className="import-preview">
            <p className="data-action__title">Preview: {importFileName}</p>
            <p className="muted-copy">
              {importPreview.records.length} valid record{importPreview.records.length === 1 ? '' : 's'} found
              {importPreview.rejected.length > 0
                ? `, ${importPreview.rejected.length} rejected record${importPreview.rejected.length === 1 ? '' : 's'}`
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
              </div>
            )}
            <p className="field-hint">
              Writing the import into your journal is paused: the owner must first decide the import mode
              (merge or replace by default — open decision O-01).
            </p>
          </div>
        )}

        <div className="data-action">
          <div>
            <p className="data-action__title">Delete all data</p>
            <p className="data-action__copy">
              Permanently remove every record and preference from this browser. This cannot be undone.
            </p>
          </div>
          <div className="data-action__control">
            <StatusBadge tone="warning">Irreversible</StatusBadge>
            <Button variant="danger" onClick={() => setConfirmDelete(true)}>Delete all data</Button>
          </div>
        </div>
        {deleteStatus && <p className="field-hint" role="status">{deleteStatus}</p>}
      </div>

      <Dialog
        open={confirmDelete}
        title="Delete all journal data?"
        description="This permanently deletes every record and preference stored by Gekkabijin in this browser."
        onClose={() => setConfirmDelete(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmDelete(false)}>Cancel</Button>
            <Button variant="danger" onClick={() => void handleDeleteAll()}>Delete everything permanently</Button>
          </>
        }
      >
        <p>Exactly this is deleted: all of your day records for every date, and your preferences (theme, estimate visibility, question answers and dismissed follow-ups).</p>
        <p>
          What cannot be guaranteed: copies that may already exist elsewhere, such as browser or device backups,
          filesystem remnants, or any export file you saved earlier. Delete those separately if you want them gone.
        </p>
        <p>After deletion the app returns to an empty journal. This action cannot be undone.</p>
      </Dialog>
    </Card>
  );
}
