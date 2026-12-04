import type { ReactNode } from 'react'
import styles from './DialogBox.module.css'

interface DialogBoxProps {
  name: string
  children: ReactNode
  actions?: ReactNode
}

/** Bottom-anchored pixel dialog used by the mascot narration shells. */
export function DialogBox({ name, children, actions }: DialogBoxProps) {
  return (
    <section className={styles.box} aria-label={`Dialogue de ${name}`}>
      <p className={styles.name}>{name}</p>
      <div className={styles.copy}>{children}</div>
      {actions ? <div className={styles.actions}>{actions}</div> : null}
    </section>
  )
}
