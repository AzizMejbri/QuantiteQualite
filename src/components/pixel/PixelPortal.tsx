import styles from './PixelPortal.module.css'

interface PixelPortalProps {
  state: 'broken' | 'restored'
  className?: string
}

export function PixelPortal({ state, className }: PixelPortalProps) {
  const classes = [styles.portal, className ?? ''].filter(Boolean).join(' ')

  return (
    <svg
      className={classes}
      viewBox="0 0 24 24"
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
    >
      {state === 'restored' ? (
        <>
          <rect x="6" y="2" width="12" height="2" fill="currentColor" />
          <rect x="6" y="20" width="12" height="2" fill="currentColor" />
          <rect x="2" y="6" width="2" height="12" fill="currentColor" />
          <rect x="20" y="6" width="2" height="12" fill="currentColor" />
          <rect x="4" y="4" width="2" height="2" fill="currentColor" />
          <rect x="18" y="4" width="2" height="2" fill="currentColor" />
          <rect x="4" y="18" width="2" height="2" fill="currentColor" />
          <rect x="18" y="18" width="2" height="2" fill="currentColor" />
          <rect x="8" y="8" width="8" height="8" className={styles.core} />
          <rect x="10" y="10" width="4" height="4" fill="#f4f4f4" />
          <rect x="11" y="11" width="2" height="2" fill="#1a1c2c" />
        </>
      ) : (
        <>
          <rect x="5" y="1" width="6" height="2" fill="currentColor" />
          <rect x="15" y="3" width="4" height="2" fill="currentColor" />
          <rect x="21" y="6" width="2" height="5" fill="currentColor" />
          <rect x="20" y="15" width="2" height="4" fill="currentColor" />
          <rect x="13" y="21" width="6" height="2" fill="currentColor" />
          <rect x="4" y="20" width="5" height="2" fill="currentColor" />
          <rect x="1" y="13" width="2" height="5" fill="currentColor" />
          <rect x="3" y="4" width="2" height="4" fill="currentColor" />
          <rect x="8" y="9" width="8" height="6" className={styles.core} />
          <rect x="10" y="11" width="4" height="2" fill="#1a1c2c" />
          <rect x="4" y="8" width="1" height="4" fill="currentColor" />
          <rect x="19" y="4" width="1" height="3" fill="currentColor" />
          <rect x="17" y="19" width="3" height="1" fill="currentColor" />
        </>
      )}
    </svg>
  )
}
