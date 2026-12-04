import { Link, Outlet } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import { SignOutButton } from './SignOutButton'

export function Layout() {
  const { status } = useAuth()

  return (
    <div className="app-shell">
      <header className="app-header">
        <div>
          <p className="app-kicker">Nuit de l'Info 2026 · TPS Challenge</p>
          <h1>The Shattered Portal</h1>
        </div>
        {status === 'authenticated' ? (
          <nav className="app-nav" aria-label="Navigation du joueur">
            <Link className="nav-link" to="/museum">
              Musée
            </Link>
            <SignOutButton />
          </nav>
        ) : null}
      </header>
      <main className="app-main">
        <Outlet />
      </main>
    </div>
  )
}
