interface DemoNoticeProps {
  compact?: boolean;
}

export function DemoNotice({ compact = false }: DemoNoticeProps) {
  if (compact) {
    return (
      <span className="demo-pill" title="Fictional in-memory demo data. Nothing is persisted.">
        Demo data
      </span>
    );
  }
  return (
    <div className="demo-notice" role="note">
      <strong>Demo preview.</strong> All records shown are fictional and held only in temporary
      memory. Nothing is saved to this device. Production local storage, export/import and offline
      behavior arrive in the next engineering phase.
    </div>
  );
}
