import type { CSSProperties } from 'react'
import { Navigate, useParams } from 'react-router-dom'
import { DialogBox } from '../components/DialogBox'
import { EraPips } from '../components/pixel/EraPips'
import { PixelLink } from '../components/pixel/PixelLink'
import { PixelPanel } from '../components/pixel/PixelPanel'
import { PixelSprite } from '../components/pixel/PixelSprite'
import { MASCOT_PALETTE, MASCOT_SPRITE } from '../components/pixel/sprites'
import { usePlayerOutlet } from '../hooks/usePlayerOutlet'
import { ERAS, ERA_META, isEra, type Era } from '../lib/era'
import { canAccessEra } from '../lib/progress'
import type { GameProgress } from '../types'
import styles from './EraPage.module.css'

function EraHud({ era, progress }: { era: Era; progress: GameProgress }) {
  const index = ERAS.indexOf(era)

  return (
    <div className={styles.hud}>
      <span className={styles.hudEra}>Ère {era}</span>
      <EraPips progress={progress} />
      <span className={styles.hudMeta}>
        Archive {index + 1} / {ERAS.length} · Événement 1 / ?
      </span>
    </div>
  )
}

function EventStage({ era }: { era: Era }) {
  const meta = ERA_META[era]
  const startYear = era.slice(0, 4)

  return (
    <PixelPanel
      className={styles.eventStage}
      tone="dark"
      style={{ '--era-accent': meta.accent } as CSSProperties}
    >
      <div className={styles.eventHead}>
        <span className={styles.eventTag}>Événement 01</span>
        <span className={styles.eventYear}>{startYear}</span>
      </div>
      <div className={styles.illustration} aria-hidden="true">
        <span />
        <span />
        <span />
        <span />
        <span />
        <span />
        <span />
        <span />
        <span />
      </div>
      <h3 className={styles.eventTitle}>Les souvenirs se rassemblent</h3>
      <p className={styles.eventCopy}>
        {meta.tagline} Les souvenirs de cette ère ne sont pas encore illustrés.
        Le narrateur et les cartes d'événements arrivent bientôt.
      </p>
    </PixelPanel>
  )
}

function NarratorShell() {
  return (
    <DialogBox
      name="BYTE"
      actions={
        <PixelLink to="/museum" variant="ghost">
          Retour au musée
        </PixelLink>
      }
    >
      <div className={styles.narrator}>
        <span className={styles.mascot} aria-hidden="true">
          <PixelSprite rows={MASCOT_SPRITE} palette={MASCOT_PALETTE} />
        </span>
        <p>
          Cette ère est encore silencieuse. Bientôt, je vous raconterai ses
          grands événements, un souvenir à la fois. Pour l'instant, le portail
          vous ramène au musée.
        </p>
      </div>
    </DialogBox>
  )
}

function UnknownEra() {
  return (
    <section className={styles.unknown} aria-labelledby="unknown-era-title">
      <PixelPanel className={styles.unknownPanel} tone="dark">
        <p className={styles.unknownCode} aria-hidden="true">
          ?
        </p>
        <p className={styles.eyebrow}>Coordonnée inconnue</p>
        <h2 className={styles.unknownTitle} id="unknown-era-title">
          Ère inconnue
        </h2>
        <p className={styles.unknownCopy}>
          Cette période n'existe pas dans le portail.
        </p>
        <PixelLink to="/museum">Retour au musée</PixelLink>
      </PixelPanel>
    </section>
  )
}

export function EraPage() {
  const { eraId } = useParams()
  const { progress } = usePlayerOutlet()

  if (!isEra(eraId)) {
    return <UnknownEra />
  }

  if (progress.completed) {
    return <Navigate to="/ending" replace />
  }

  if (!canAccessEra(progress, eraId)) {
    return <Navigate to="/museum" replace state={{ lockedEra: eraId }} />
  }

  return (
    <section className={styles.stage} aria-labelledby="era-title">
      <EraHud era={eraId} progress={progress} />
      <div className={styles.heading}>
        <p className={styles.eyebrow}>Ère active · Archive restaurée</p>
        <h2 className={styles.title} id="era-title">
          {eraId}
        </h2>
      </div>
      <EventStage era={eraId} />
      <NarratorShell />
    </section>
  )
}
