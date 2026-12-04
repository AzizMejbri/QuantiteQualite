import { PixelLink } from '../components/pixel/PixelLink'
import { PixelPanel } from '../components/pixel/PixelPanel'
import styles from './NotFoundPage.module.css'

export function NotFoundPage() {
  return (
    <section className={styles.stage} aria-labelledby="not-found-title">
      <PixelPanel className={styles.panel} tone="dark">
        <p className={styles.code} aria-hidden="true">
          404
        </p>
        <p className={styles.eyebrow}>Signal perdu</p>
        <h2 className={styles.title} id="not-found-title">
          Page introuvable
        </h2>
        <p className={styles.copy}>
          Ce chemin ne mène nulle part. Le portail ne reconnaît pas cette
          coordonnée.
        </p>
        <PixelLink to="/">Retour au titre</PixelLink>
      </PixelPanel>
    </section>
  )
}
