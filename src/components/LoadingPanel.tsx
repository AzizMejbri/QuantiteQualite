export function LoadingPanel({ message }: { message: string }) {
  return (
    <section className="panel panel--status" role="status" aria-live="polite">
      <span className="portal-spinner" aria-hidden="true">
        <span />
      </span>
      <p className="panel-copy">{message}</p>
    </section>
  )
}
