import type { KeyboardEvent } from 'react'
import styles from './PixelTabs.module.css'

export interface PixelTab {
  id: string
  label: string
}

interface PixelTabsProps {
  tabs: PixelTab[]
  active: string
  label: string
  onChange: (id: string) => void
}

export function PixelTabs({
  tabs,
  active,
  label,
  onChange,
}: PixelTabsProps) {
  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') {
      return
    }

    event.preventDefault()
    const currentIndex = tabs.findIndex((tab) => tab.id === active)
    const direction = event.key === 'ArrowRight' ? 1 : -1
    const nextIndex = (currentIndex + direction + tabs.length) % tabs.length
    const next = tabs[nextIndex]
    const buttons = event.currentTarget.querySelectorAll<HTMLElement>(
      '[role="tab"]',
    )

    onChange(next.id)
    buttons[nextIndex]?.focus()
  }

  return (
    <div
      className={styles.tabs}
      role="tablist"
      aria-label={label}
      onKeyDown={handleKeyDown}
    >
      {tabs.map((tab) => {
        const isActive = tab.id === active

        return (
          <button
            key={tab.id}
            className={isActive ? `${styles.tab} ${styles.active}` : styles.tab}
            type="button"
            role="tab"
            aria-selected={isActive}
            tabIndex={isActive ? 0 : -1}
            onClick={() => onChange(tab.id)}
          >
            {tab.label}
          </button>
        )
      })}
    </div>
  )
}
