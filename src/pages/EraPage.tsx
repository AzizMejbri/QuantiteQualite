import { Link, Navigate, useParams } from 'react-router-dom'
import { usePlayerOutlet } from '../hooks/usePlayerOutlet'
import { isEra } from '../lib/era'

export function EraPage() {
  const { eraId } = useParams()
  const { progress } = usePlayerOutlet()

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

  if (!progress.unlocked_eras.includes(eraId)) {
    return (
      <Navigate to="/museum" replace state={{ lockedEra: eraId }} />
    )
  }

  return (
    <section className="panel" aria-labelledby="era-title">
      <p className="app-kicker">Ère active</p>
      <h2 id="era-title">{eraId}</h2>
      <p className="panel-copy">
        Le portail est stable. Les souvenirs de cette époque se reconstituent
        lentement.
      </p>
      <Link className="button" to="/museum">
        Retour au musée
      </Link>
    </section>
  )
}
