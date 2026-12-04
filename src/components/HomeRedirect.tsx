import { Navigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import { LoadingPanel } from './LoadingPanel'

export function HomeRedirect() {
  const { status } = useAuth()

  if (status === 'loading') {
    return <LoadingPanel message="Restauration de la session…" />
  }

  return (
    <Navigate
      to={status === 'authenticated' ? '/museum' : '/login'}
      replace
    />
  )
}
