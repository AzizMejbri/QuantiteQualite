import { Link, Outlet } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import { PortalMark } from './PortalMark'
import { SignOutButton } from './SignOutButton'

export function Layout() {
  const { status } = useAuth()

  return (
    <div className="app-shell">
      <div className="ambient" aria-hidden="true">
        <span className="ambient-orb ambient-orb--cyan" />
        <span className="ambient-orb ambient-orb--pink" />
        <span className="ambient-grid" />
        <span className="ambient-stars" />
      </div>

      <header className="site-header">
        <Link className="brand" to="/" aria-label="The Shattered Portal, accueil">
          <span className="brand-mark">
            <PortalMark />
          </span>
          <span className="brand-copy">
            <h1 className="brand-title">The Shattered Portal</h1>
            <span className="brand-subtitle">Musée des ères fracturées</span>
          </span>
        </Link>

        {status === 'authenticated' ? (
          <nav className="site-nav" aria-label="Navigation du joueur">
            <Link className="nav-link" to="/museum">
              Musée
            </Link>
            <SignOutButton />
          </nav>
        ) : (
          <p className="header-badge">
            <span className="header-badge-dot" aria-hidden="true" />
            Nuit de l'Info 2026
          </p>
        )}
      </header>

      <main className="app-main">
        <Outlet />
      </main>

      <footer className="site-footer">
        <span>TPS Challenge · Nuit de l'Info 2026</span>
        <span className="footer-rule" aria-hidden="true" />
        <span>Quatre ères, un seul portail.</span>
      </footer>
    </div>
  )
}
