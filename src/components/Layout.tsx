import { Link, Outlet } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import { PixelLink } from './pixel/PixelLink'
import { PortalMark } from './PortalMark'
import { SignOutButton } from './SignOutButton'
import styles from './Layout.module.css'

export function Layout() {
  const { status } = useAuth()

  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <Link className={styles.brand} to="/" aria-label="The Shattered Portal, accueil">
          <span className={styles.mark}>
            <PortalMark />
          </span>
          <span>
            <h1 className={styles.title}>The Shattered Portal</h1>
            <span className={styles.subtitle}>Musée des ères fracturées</span>
          </span>
        </Link>

        {status === 'authenticated' ? (
          <nav className={styles.nav} aria-label="Navigation du joueur">
            <PixelLink size="small" to="/" variant="ghost">
              Titre
            </PixelLink>
            <PixelLink size="small" to="/museum" variant="ghost">
              Musée
            </PixelLink>
            <SignOutButton />
          </nav>
        ) : (
          <nav className={styles.nav} aria-label="Navigation">
            <PixelLink size="small" to="/login" variant="ghost">
              Connexion
            </PixelLink>
          </nav>
        )}
      </header>

      <main className={styles.main}>
        <Outlet />
      </main>

      <footer className={styles.footer}>
        <span>TPS Challenge · Nuit de l'Info 2026</span>
        <span className={styles.separator} aria-hidden="true" />
        <span>Quatre ères, un seul portail.</span>
      </footer>
    </div>
  )
}
