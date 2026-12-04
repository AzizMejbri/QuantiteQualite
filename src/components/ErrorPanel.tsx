import { PixelButton } from './pixel/PixelButton'
import { PixelPanel } from './pixel/PixelPanel'
import styles from './StatusPanel.module.css'

interface ErrorPanelProps {
  title: string
  message: string | null
  onRetry: () => void
}

export function ErrorPanel({ title, message, onRetry }: ErrorPanelProps) {
  return (
    <PixelPanel className={styles.status} role="alert" tone="dark">
      <span className={styles.glyph} aria-hidden="true">
        !
      </span>
      <h2 className={styles.title}>{title}</h2>
      <p className={styles.copy}>{message}</p>
      <PixelButton onClick={onRetry}>Réessayer</PixelButton>
    </PixelPanel>
  )
}
