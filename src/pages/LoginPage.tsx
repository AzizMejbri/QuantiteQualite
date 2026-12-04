import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import { LoadingPanel } from '../components/LoadingPanel'
import { PortalMark } from '../components/PortalMark'
import { AuthenticationError } from '../lib/auth'
import { PASSWORD_MIN_LENGTH } from '../lib/constants'
import { ERAS } from '../lib/era'
import { toUserMessage } from '../lib/errors'
import { readLoginRedirect } from '../lib/navigation'

type AuthMode = 'signin' | 'signup'

export function LoginPage() {
  const { status, signIn, signUp, resendConfirmation } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const destination = readLoginRedirect(location.state)

  const [mode, setMode] = useState<AuthMode>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [needsConfirmation, setNeedsConfirmation] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isResending, setIsResending] = useState(false)

  if (status === 'loading') {
    return <LoadingPanel message="Restauration de la session…" />
  }

  if (status === 'authenticated') {
    return <Navigate to={destination} replace />
  }

  function switchMode() {
    setMode((current) => (current === 'signin' ? 'signup' : 'signin'))
    setError(null)
    setNotice(null)
    setNeedsConfirmation(false)
  }

  async function handleResend() {
    setError(null)
    setNotice(null)

    if (!email.trim()) {
      setError('Renseignez votre adresse email.')
      return
    }

    setIsResending(true)

    try {
      await resendConfirmation(email)
      setNotice(
        "Un nouvel email de confirmation a été envoyé. Vérifiez votre boîte de réception.",
      )
    } catch (resendError) {
      setError(toUserMessage(resendError))
    } finally {
      setIsResending(false)
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setNotice(null)
    setNeedsConfirmation(false)

    if (!email.trim()) {
      setError('Renseignez votre adresse email.')
      return
    }

    if (password.length < PASSWORD_MIN_LENGTH) {
      setError(
        `Le mot de passe doit contenir au moins ${PASSWORD_MIN_LENGTH} caractères.`,
      )
      return
    }

    if (mode === 'signup' && !displayName.trim()) {
      setError('Choisissez un nom de joueur.')
      return
    }

    setIsSubmitting(true)

    try {
      if (mode === 'signup') {
        const { needsEmailConfirmation } = await signUp(
          email,
          password,
          displayName,
        )

        if (needsEmailConfirmation) {
          setMode('signin')
          setPassword('')
          setNeedsConfirmation(true)
          setNotice(
            'Compte créé. Vérifiez votre boîte email pour confirmer votre adresse, puis connectez-vous.',
          )
          return
        }
      } else {
        await signIn(email, password)
      }

      navigate(destination, { replace: true })
    } catch (submitError) {
      setError(toUserMessage(submitError))
      setNeedsConfirmation(
        submitError instanceof AuthenticationError &&
          submitError.code === 'email_not_confirmed',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  const isSignUp = mode === 'signup'

  return (
    <section className="auth-stage" aria-labelledby="login-title">
      <aside className="auth-lore">
        <p className="eyebrow">
          <span className="eyebrow-dot" aria-hidden="true" />
          Nuit de l'Info 2026 · TPS Challenge
        </p>
        <p className="lore-title">
          Le temps
          <br />
          <span>se fissure.</span>
        </p>
        <p className="lore-copy">
          Quatre ères. Un portail brisé. Rejoignez le musée et recomposez les
          souvenirs qui relient 2006 à 2046.
        </p>
        <div className="lore-eras" aria-hidden="true">
          {ERAS.map((era, index) => (
            <span className="lore-era" key={era}>
              <span className="lore-era-index">
                {String(index + 1).padStart(2, '0')}
              </span>
              <span className="lore-era-years">{era}</span>
            </span>
          ))}
        </div>
        <div className="portal-orb" aria-hidden="true">
          <span className="orb-halo" />
          <span className="orb-ring" />
          <span className="orb-ring orb-ring--inner" />
          <span className="orb-core" />
        </div>
      </aside>

      <div className="auth-card">
        <div className="auth-card-head">
          <span className="auth-card-mark">
            <PortalMark />
          </span>
          <p className="eyebrow">
            {isSignUp ? 'Nouveau visiteur' : 'Accès visiteur'}
          </p>
        </div>
        <h2 id="login-title">{isSignUp ? 'Créer un compte' : 'Connexion'}</h2>
        <p className="auth-card-copy">
          {isSignUp
            ? 'Choisissez un nom de joueur. Votre progression sera liée à votre compte.'
            : 'Reprenez votre progression là où le portail vous a laissé.'}
        </p>

        <form className="form" onSubmit={handleSubmit}>
          {isSignUp ? (
            <label className="field">
              <span>Nom de joueur</span>
              <input
                name="displayName"
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
                autoComplete="nickname"
                maxLength={50}
                placeholder="Votre nom dans les chroniques"
                required
              />
            </label>
          ) : null}
          <label className="field">
            <span>Email</span>
            <input
              type="email"
              name="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              placeholder="vous@exemple.fr"
              autoFocus
              required
            />
          </label>
          <label className="field">
            <span>Mot de passe</span>
            <input
              type="password"
              name="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete={isSignUp ? 'new-password' : 'current-password'}
              minLength={PASSWORD_MIN_LENGTH}
              placeholder="••••••••"
              aria-describedby="password-hint"
              required
            />
          </label>
          <p className="field-hint" id="password-hint">
            {PASSWORD_MIN_LENGTH} caractères minimum.
          </p>

          {error ? (
            <p className="form-message form-message--error" role="alert">
              {error}
            </p>
          ) : null}
          {notice ? (
            <p className="form-message form-message--notice" role="status">
              {notice}
            </p>
          ) : null}
          {needsConfirmation ? (
            <button
              className="link-button"
              type="button"
              onClick={handleResend}
              disabled={isSubmitting || isResending}
            >
              {isResending
                ? 'Envoi…'
                : "Renvoyer l'email de confirmation"}
            </button>
          ) : null}

          <button
            className="button button-primary button-wide"
            type="submit"
            disabled={isSubmitting}
          >
            <span>
              {isSubmitting
                ? 'Patientez…'
                : isSignUp
                  ? 'Créer le compte'
                  : 'Se connecter'}
            </span>
            <span className="button-arrow" aria-hidden="true">
              →
            </span>
          </button>
        </form>

        <div className="auth-switch">
          <button className="link-button" type="button" onClick={switchMode}>
            {isSignUp
              ? 'Déjà un compte ? Se connecter'
              : "Pas encore de compte ? S'inscrire"}
          </button>
        </div>

        <p className="auth-footnote">
          <span className="status-dot" aria-hidden="true" />
          Session sécurisée par Supabase
        </p>
      </div>
    </section>
  )
}
