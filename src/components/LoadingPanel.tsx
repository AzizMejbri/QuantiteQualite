import { PixelPanel } from './pixel/PixelPanel'
import styles from './StatusPanel.module.css'

export function LoadingPanel({ message }: { message: string }) {
  return (
    <PixelPanel
      className={styles.status}
      role="status"
      aria-live="polite"
      tone="dark"
    >
      <span className={styles.spinner} aria-hidden="true">
        <span />
        <span />
        <span />
        <span />
      </span>
      <p className={styles.copy}>{message}</p>
    </PixelPanel>
  )
}
