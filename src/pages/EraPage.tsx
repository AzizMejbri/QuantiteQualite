import type { CSSProperties } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { usePlayerOutlet } from '../hooks/usePlayerOutlet'
import { ERAS, ERA_META, isEra } from '../lib/era'

export function EraPage() {
  const { eraId } = useParams()
  const { progress } = usePlayerOutlet()

  if (!isEra(eraId)) {
    return (
      <section className="status-page" aria-labelledby="unknown-era-title">
        <p className="status-code" aria-hidden="true">
          ?
        </p>
        <p className="eyebrow">Coordonnée inconnue</p>
        <h2 id="unknown-era-title">Ère inconnue</h2>
        <p className="panel-copy">
          Cette période n'existe pas dans le portail.
        </p>
        <Link className="button button-primary" to="/museum">
          Retour au musée
        </Link>
      </section>
    )
  }

  if (!progress.unlocked_eras.includes(eraId)) {
    return <Navigate to="/museum" replace state={{ lockedEra: eraId }} />
  }

  const meta = ERA_META[eraId]
  const eraIndex = ERAS.indexOf(eraId)

  return (
    <section
      className="era-stage"
      aria-labelledby="era-title"
      style={{ '--era-accent': meta.accent } as CSSProperties}
    >
      <div className="era-hero">
        <Link className="back-link" to="/museum">
          <span aria-hidden="true">←</span>
          Musée
        </Link>
        <p className="eyebrow">
          <span className="eyebrow-dot" aria-hidden="true" />
          Ère active · Archive {eraIndex + 1} / {ERAS.length}
        </p>
        <h2 id="era-title">{eraId}</h2>
        <p className="era-hero-tagline">{meta.tagline}</p>
        <p className="hero-copy">
          Le portail est stable. Les souvenirs de cette époque se reconstituent
          lentement.
        </p>
        <Link className="button button-primary" to="/museum">
          Retour au musée
        </Link>
      </div>

      <div className="era-vista" aria-hidden="true">
        <span />
      </div>

      <ol className="era-track" aria-label="Frise des ères">
        {ERAS.map((era) => (
          <li key={era} className={era === eraId ? 'is-active' : undefined}>
            <span className="track-dot" aria-hidden="true" />
            <span className="track-label">{era}</span>
          </li>
        ))}
      </ol>

      <div className="era-fragments">
        <article className="fragment-card">
          <span className="fragment-index">Fragment 01</span>
          <h3>Signal</h3>
          <p>Une fréquence ancienne traverse encore les salles.</p>
        </article>
        <article className="fragment-card">
          <span className="fragment-index">Fragment 02</span>
          <h3>Mémoire</h3>
          <p>Les archives de cette ère se recomposent, fragment par fragment.</p>
        </article>
        <article className="fragment-card">
          <span className="fragment-index">Fragment 03</span>
          <h3>Écho</h3>
          <p>Quelque chose attend derrière le portail.</p>
        </article>
      </div>
    </section>
  )
}
