import { Link, useParams } from 'react-router-dom'
import { isEra } from '../lib/era'

export function EraPage() {
  const { eraId } = useParams()

  if (!isEra(eraId)) {
    return (
      <section className="panel" aria-labelledby="unknown-era-title">
        <h2 id="unknown-era-title">Ère inconnue</h2>
        <p className="panel-copy">
          Cette période n'existe pas dans le portail.
        </p>
        <Link className="button" to="/museum">
          Retour au musée
        </Link>
      </section>
    )
  }

  return (
    <section className="panel" aria-labelledby="era-title">
      <p className="app-kicker">Ère active</p>
      <h2 id="era-title">{eraId}</h2>
      <p className="panel-copy">
        Les événements historiques arriveront au jalon 4.
      </p>
      <Link className="button" to="/museum">
        Retour au musée
      </Link>
    </section>
  )
}
