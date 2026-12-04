import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import { LoadingPanel } from '../components/LoadingPanel'
import { AuthenticationError } from '../lib/auth'
import { PASSWORD_MIN_LENGTH } from '../lib/constants'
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
    <section className="panel" aria-labelledby="login-title">
      <p className="app-kicker">{isSignUp ? 'Nouveau visiteur' : 'Accès visiteur'}</p>
      <h2 id="login-title">{isSignUp ? 'Créer un compte' : 'Connexion'}</h2>
      <p className="panel-copy">
        {isSignUp
          ? 'Choisissez un nom de joueur. Un email de confirmation vous sera envoyé.'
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
            required
          />
        </label>
        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}
        {notice ? (
          <p className="form-notice" role="status">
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
        <button className="button" type="submit" disabled={isSubmitting}>
          {isSubmitting
            ? 'Patientez…'
            : isSignUp
              ? 'Créer le compte'
              : 'Se connecter'}
        </button>
      </form>
      <button className="link-button" type="button" onClick={switchMode}>
        {isSignUp
          ? 'Déjà un compte ? Se connecter'
          : "Pas encore de compte ? S'inscrire"}
      </button>
    </section>
  )
}
