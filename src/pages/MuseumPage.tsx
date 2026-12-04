import { useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { usePlayerOutlet } from '../hooks/usePlayerOutlet'
import { ERAS } from '../lib/era'
import { toUserMessage } from '../lib/errors'
import { readLockedEra } from '../lib/navigation'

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
    <section className="panel" aria-labelledby="museum-title">
      <p className="app-kicker">Hall principal</p>
      <h2 id="museum-title">Le musée</h2>
      <p className="panel-copy">
        Bienvenue, {profile.display_name}. Le Portail Brisé attend d'être
        reconstruit.
      </p>

      {lockedEra ? (
        <p className="form-error" role="alert">
          L'ère {lockedEra} est verrouillée. Terminez l'ère précédente pour
          l'ouvrir.
        </p>
      ) : null}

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

      <h3 className="section-title">Les ères</h3>
      <ul className="era-list">
        {ERAS.map((era) => {
          const isUnlocked = progress.unlocked_eras.includes(era)

          return (
            <li key={era}>
              {isUnlocked ? (
                <Link className="era-link" to={`/era/${era}`}>
                  {era}
                </Link>
              ) : (
                <span className="era-link era-locked">
                  {era}
                  <span className="badge">Verrouillée</span>
                </span>
              )}
            </li>
          )
        })}
      </ul>

      <h3 className="section-title">Profil</h3>
      <form className="form form-inline" onSubmit={handleProfileSubmit}>
        <label className="field">
          <span>Nom de joueur</span>
          <input
            name="displayName"
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            maxLength={50}
            required
          />
        </label>
        <button className="button" type="submit" disabled={isSaving}>
          {isSaving ? 'Enregistrement…' : 'Mettre à jour'}
        </button>
      </form>
      {profileNotice ? (
        <p className="form-notice" role="status">
          {profileNotice}
        </p>
      ) : null}
      {profileError ? (
        <p className="form-error" role="alert">
          {profileError}
        </p>
      ) : null}
    </section>
  )
}
