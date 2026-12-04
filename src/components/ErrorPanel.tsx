interface ErrorPanelProps {
  title: string
  message: string | null
  onRetry: () => void
}

export function ErrorPanel({ title, message, onRetry }: ErrorPanelProps) {
  return (
    <section className="panel panel--status" role="alert">
      <span className="status-glyph" aria-hidden="true">
        !
      </span>
      <h2>{title}</h2>
      <p className="panel-copy">{message}</p>
      <button className="button button-primary" type="button" onClick={onRetry}>
        Réessayer
      </button>
    </section>
  )
}
