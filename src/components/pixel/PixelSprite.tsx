import styles from './PixelSprite.module.css'

interface PixelSpriteProps {
  rows: readonly string[]
  palette: Record<string, string>
  label?: string
  className?: string
}

export function PixelSprite({
  rows,
  palette,
  label,
  className,
}: PixelSpriteProps) {
  const width = rows[0]?.length ?? 0
  const height = rows.length

  return (
    <svg
      className={[styles.sprite, className ?? ''].filter(Boolean).join(' ')}
      viewBox={`0 0 ${width} ${height}`}
      shapeRendering="crispEdges"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      {rows.flatMap((row, y) =>
        [...row].map((key, x) =>
          key === '.' ? null : (
            <rect
              key={`${x}-${y}`}
              x={x}
              y={y}
              width={1}
              height={1}
              fill={palette[key] ?? 'transparent'}
            />
          ),
        ),
      )}
    </svg>
  )
}
