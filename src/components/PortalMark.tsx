interface PortalMarkProps {
  className?: string
}

export function PortalMark({ className }: PortalMarkProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
    >
      <rect x="4" y="1" width="8" height="2" fill="currentColor" />
      <rect x="4" y="13" width="8" height="2" fill="currentColor" />
      <rect x="1" y="4" width="2" height="8" fill="currentColor" />
      <rect x="13" y="4" width="2" height="8" fill="currentColor" />
      <rect x="3" y="3" width="2" height="2" fill="currentColor" />
      <rect x="11" y="3" width="2" height="2" fill="currentColor" />
      <rect x="3" y="11" width="2" height="2" fill="currentColor" />
      <rect x="11" y="11" width="2" height="2" fill="currentColor" />
      <rect x="6" y="6" width="4" height="4" fill="#ffcd75" />
      <rect x="7" y="7" width="2" height="2" fill="#f4f4f4" />
    </svg>
  )
}
