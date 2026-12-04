import { Link } from 'react-router-dom'

export function NotFoundPage() {
  return (
    <section className="panel" aria-labelledby="not-found-title">
      <h2 id="not-found-title">Page introuvable</h2>
      <p className="panel-copy">Ce chemin ne mène nulle part.</p>
      <Link className="button" to="/login">
        Retour à l'accueil
      </Link>
    </section>
  )
}
