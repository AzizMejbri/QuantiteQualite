import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import { usePlayerData } from '../hooks/usePlayerData'
import { ErrorPanel } from './ErrorPanel'
import { LoadingPanel } from './LoadingPanel'

export function RequireAuth() {
  const { status } = useAuth()
  const location = useLocation()
  const player = usePlayerData()

  if (status === 'loading') {
    return <LoadingPanel message="Restauration de la session…" />
  }

  if (status === 'anonymous') {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: `${location.pathname}${location.search}` }}
      />
    )
  }

  if (player.status === 'error') {
    return (
      <ErrorPanel
        title="Progression indisponible"
        message={player.error}
        onRetry={player.reload}
      />
    )
  }

  if (!player.outlet) {
    return <LoadingPanel message="Chargement de la progression…" />
  }

  return <Outlet context={player.outlet} />
}
