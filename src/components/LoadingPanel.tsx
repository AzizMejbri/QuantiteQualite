export function LoadingPanel({ message }: { message: string }) {
  return (
    <section className="panel" role="status" aria-live="polite">
      <p className="panel-copy">{message}</p>
    </section>
  )
}
