import { Link } from 'react-router-dom'

export function NotFoundPage() {
  return (
    <section className="status-page" aria-labelledby="not-found-title">
      <p className="status-code" aria-hidden="true">
        404
      </p>
      <p className="eyebrow">Signal perdu</p>
      <h2 id="not-found-title">Page introuvable</h2>
      <p className="panel-copy">
        Ce chemin ne mène nulle part. Le portail ne reconnaît pas cette
        coordonnée.
      </p>
      <Link className="button button-primary" to="/login">
        Retour à l'accueil
      </Link>
    </section>
  )
}
