interface ErrorPanelProps {
  title: string
  message: string | null
  onRetry: () => void
}

export function ErrorPanel({ title, message, onRetry }: ErrorPanelProps) {
  return (
    <section className="panel" role="alert">
      <h2>{title}</h2>
      <p className="panel-copy">{message}</p>
      <button className="button" type="button" onClick={onRetry}>
        Réessayer
      </button>
    </section>
  )
}
