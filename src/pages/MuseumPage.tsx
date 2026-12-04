import { useState, type CSSProperties, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { usePlayerOutlet } from '../hooks/usePlayerOutlet'
import { DISPLAY_NAME_MAX_LENGTH } from '../lib/constants'
import { ERAS, ERA_META, type Era } from '../lib/era'
import { toUserMessage } from '../lib/errors'
import { readLockedEra } from '../lib/navigation'

interface EraCardContentProps {
  era: Era
  index: number
}

function EraCardContent({ era, index }: EraCardContentProps) {
  const meta = ERA_META[era]

  return (
    <>
      <span className="era-index" aria-hidden="true">
        {String(index + 1).padStart(2, '0')}
      </span>
      <span className="era-body">
        <span className="era-years">{era}</span>
        <span className="era-tagline">{meta.tagline}</span>
      </span>
    </>
  )
}

export function MuseumPage() {
  const { profile, progress, updateDisplayName } = usePlayerOutlet()
  const location = useLocation()
  const lockedEra = readLockedEra(location.state)

  const [displayName, setDisplayName] = useState(profile.display_name)
  const [profileNotice, setProfileNotice] = useState<string | null>(null)
  const [profileError, setProfileError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  async function handleProfileSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setProfileNotice(null)
    setProfileError(null)
    setIsSaving(true)

    try {
      await updateDisplayName(displayName)
      setProfileNotice('Nom de joueur mis à jour.')
    } catch (saveError) {
      setProfileError(toUserMessage(saveError))
    } finally {
      setIsSaving(false)
    }
  }

  const unlockedCount = progress.unlocked_eras.length
  const portalState = progress.puzzle_solved ? 'reconstruit' : 'brisé'
  const completionState = progress.completed ? 'terminée' : 'en cours'

  return (
    <section className="museum-stage" aria-labelledby="museum-title">
      <div className="museum-hero">
        <div className="museum-intro">
          <p className="eyebrow">
            <span className="eyebrow-dot" aria-hidden="true" />
            Hall principal · Nuit de l'Info 2026
          </p>
          <h2 id="museum-title">Le musée</h2>
          <p className="hero-lead">
            Bienvenue, {profile.display_name}. Le Portail Brisé attend d'être
            reconstruit.
          </p>
          <p className="hero-copy">
            Quatre ères dorment derrière ses fragments. Rouvrez-les une à une et
            recomposez la mémoire du monde.
          </p>
          {lockedEra ? (
            <p className="form-message form-message--error" role="alert">
              L'ère {lockedEra} est verrouillée. Terminez l'ère précédente pour
              l'ouvrir.
            </p>
          ) : null}
        </div>

        <div
          className={
            progress.puzzle_solved ? 'portal-dial is-restored' : 'portal-dial'
          }
          aria-hidden="true"
        >
          <span className="dial-ring dial-ring--outer" />
          <span className="dial-ring dial-ring--inner" />
          <span className="dial-core">
            <strong>{unlockedCount}</strong>
            <span>/ {ERAS.length}</span>
          </span>
        </div>
      </div>

      <dl className="progress-summary">
        <div>
          <dt>Portail</dt>
          <dd>{portalState}</dd>
        </div>
        <div>
          <dt>Ères ouvertes</dt>
          <dd>
            {unlockedCount} / {ERAS.length}
          </dd>
        </div>
        <div>
          <dt>Partie</dt>
          <dd>{completionState}</dd>
        </div>
      </dl>

      <div className="museum-grid">
        <section className="era-gallery" aria-labelledby="eras-title">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Chroniques</p>
              <h3 id="eras-title" className="section-title">
                Les ères
              </h3>
            </div>
            <span className="section-count">
              {unlockedCount} / {ERAS.length} ouvertes
            </span>
          </div>

          <ol className="era-list">
            {ERAS.map((era, index) => {
              const isUnlocked = progress.unlocked_eras.includes(era)
              const meta = ERA_META[era]

              return (
                <li
                  key={era}
                  className="era-card"
                  style={{ '--era-accent': meta.accent } as CSSProperties}
                >
                  {isUnlocked ? (
                    <Link
                      className="era-link"
                      to={`/era/${era}`}
                      aria-label={era}
                    >
                      <EraCardContent era={era} index={index} />
                      <span className="era-open" aria-hidden="true">
                        Ouvrir la chronique
                        <span>↗</span>
                      </span>
                    </Link>
                  ) : (
                    <span className="era-link era-locked">
                      <EraCardContent era={era} index={index} />
                      <span className="badge">
                        <svg
                          viewBox="0 0 12 12"
                          fill="none"
                          aria-hidden="true"
                        >
                          <rect
                            x="2.25"
                            y="5.25"
                            width="7.5"
                            height="5.25"
                            rx="1"
                            stroke="currentColor"
                          />
                          <path
                            d="M4 5.25V4a2 2 0 1 1 4 0v1.25"
                            stroke="currentColor"
                            strokeLinecap="round"
                          />
                        </svg>
                        Verrouillée
                      </span>
                    </span>
                  )}
                </li>
              )
            })}
          </ol>
        </section>

        <aside className="profile-card" aria-labelledby="profile-title">
          <p className="eyebrow">Identité</p>
          <h3 id="profile-title" className="section-title">
            Profil
          </h3>
          <p className="profile-copy">
            Le nom qui apparaîtra dans les chroniques du musée.
          </p>

          <form className="form" onSubmit={handleProfileSubmit}>
            <label className="field">
              <span>Nom de joueur</span>
              <input
                name="displayName"
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
                maxLength={DISPLAY_NAME_MAX_LENGTH}
                required
              />
            </label>
            <button
              className="button button-primary"
              type="submit"
              disabled={isSaving}
            >
              {isSaving ? 'Enregistrement…' : 'Mettre à jour'}
            </button>
          </form>
          {profileNotice ? (
            <p className="form-message form-message--notice" role="status">
              {profileNotice}
            </p>
          ) : null}
          {profileError ? (
            <p className="form-message form-message--error" role="alert">
              {profileError}
            </p>
          ) : null}
        </aside>
      </div>
    </section>
  )
}
