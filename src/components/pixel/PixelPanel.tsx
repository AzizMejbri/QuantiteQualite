import type { HTMLAttributes, ReactNode } from 'react'
import styles from './PixelPanel.module.css'

export type PixelPanelTone = 'default' | 'dark' | 'accent'

interface PixelPanelProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode
  tone?: PixelPanelTone
  compact?: boolean
}

export function PixelPanel({
  children,
  tone = 'default',
  compact = false,
  className,
  ...rest
}: PixelPanelProps) {
  const classes = [
    styles.panel,
    styles[tone],
    compact ? styles.compact : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div className={classes} {...rest}>
      {children}
    </div>
  )
}
