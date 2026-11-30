import { useState } from 'react';
import { useAppState } from '../../app/AppState';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Dialog } from '../../components/ui/Dialog';
import { StatusBadge } from '../../components/ui/StatusBadge';

type PlannedAction = 'export' | 'import' | 'delete' | null;

export function DataManagementPanel() {
  const { resetDemoData } = useAppState();
  const [planned, setPlanned] = useState<PlannedAction>(null);
  const [confirmDemoReset, setConfirmDemoReset] = useState(false);

  const plannedCopy: Record<Exclude<PlannedAction, null>, { title: string; body: string }> = {
    export: {
      title: 'Local export — next phase',
      body: 'Production export will create a local file chosen by you, directly from IndexedDB on this device. No mock export is performed in this preview.',
    },
    import: {
      title: 'Local import — next phase',
      body: 'Production import will read a local file you select and validate it before writing to IndexedDB. No mock import is performed in this preview.',
    },
    delete: {
      title: 'Complete deletion — next phase',
      body: 'Production deletion will remove all local records from IndexedDB after explicit confirmation. This preview does not perform production deletion.',
    },
  };

  return (
    <Card padding="lg" id="data">
      <h2 className="settings-title">Data management</h2>
      <p className="muted-copy">
        These controls show the intended production data-management experience. They are clearly
        marked as next-phase functionality and do not operate on real data in this preview.
      </p>

      <div className="data-actions">
        <div className="data-action">
          <div>
            <p className="data-action__title">Export local data</p>
            <p className="data-action__copy">Save a local file from this device.</p>
          </div>
          <div className="data-action__control">
            <StatusBadge tone="warning">Next phase</StatusBadge>
            <Button variant="secondary" onClick={() => setPlanned('export')}>Preview</Button>
          </div>
        </div>
        <div className="data-action">
          <div>
            <p className="data-action__title">Import local data</p>
            <p className="data-action__copy">Restore from a local file you choose.</p>
          </div>
          <div className="data-action__control">
            <StatusBadge tone="warning">Next phase</StatusBadge>
            <Button variant="secondary" onClick={() => setPlanned('import')}>Preview</Button>
          </div>
        </div>
        <div className="data-action">
          <div>
            <p className="data-action__title">Delete all data</p>
            <p className="data-action__copy">Permanently remove local records after confirmation.</p>
          </div>
          <div className="data-action__control">
            <StatusBadge tone="warning">Next phase</StatusBadge>
            <Button variant="danger" onClick={() => setPlanned('delete')}>Preview</Button>
          </div>
        </div>
      </div>

      <div className="demo-controls">
        <p className="demo-controls__title">Demo controls — temporary memory only</p>
        <p className="muted-copy">
          These actions affect only the fictional preview data. They are not production data
          management and do not touch device storage.
        </p>
        <div className="demo-controls__buttons">
          <Button variant="secondary" onClick={() => setConfirmDemoReset(true)}>Clear fictional demo data</Button>
          <Button variant="ghost" onClick={() => resetDemoData('example')}>Restore example data</Button>
        </div>
      </div>

      <Dialog
        open={planned !== null}
        title={planned ? plannedCopy[planned].title : ''}
        onClose={() => setPlanned(null)}
        footer={<Button onClick={() => setPlanned(null)}>Understood</Button>}
      >
        <p>{planned ? plannedCopy[planned].body : ''}</p>
      </Dialog>

      <Dialog
        open={confirmDemoReset}
        title="Clear fictional demo data?"
        description="This clears only the invented preview records held in temporary memory. It is not production deletion and does not affect device storage."
        onClose={() => setConfirmDemoReset(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmDemoReset(false)}>Cancel</Button>
            <Button
              variant="danger"
              onClick={() => {
                resetDemoData('empty');
                setConfirmDemoReset(false);
              }}
            >
              Clear demo data
            </Button>
          </>
        }
      >
        <p>After clearing, the app will show empty and insufficient-data states until you restore the example data or add temporary demo entries.</p>
      </Dialog>
    </Card>
  );
}
