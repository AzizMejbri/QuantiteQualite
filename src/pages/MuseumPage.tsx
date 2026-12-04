import { Link } from 'react-router-dom'
import { ERAS } from '../lib/era'

export function MuseumPage() {
  return (
    <section className="panel" aria-labelledby="museum-title">
      <p className="app-kicker">Hall principal</p>
      <h2 id="museum-title">Le musée</h2>
      <p className="panel-copy">
        Le Portail Brisé attend d'être reconstruit. Choisissez une ère.
      </p>
      <ul className="era-list">
        {ERAS.map((era) => (
          <li key={era}>
            <Link className="era-link" to={`/era/${era}`}>
              {era}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
