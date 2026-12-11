export function Notice({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="notice" role="status">
      <strong>{title}</strong>
      {children}
    </div>
  );
}

export function BackendDown() {
  return (
    <Notice title="Backend'e ulaşılamadı">
      FastAPI sunucusunun çalıştığından emin ol: <code>uvicorn app.main:app --reload</code>
    </Notice>
  );
}
