import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import { LoadingPanel } from '../components/LoadingPanel'
import { PortalMark } from '../components/PortalMark'
import { PixelButton } from '../components/pixel/PixelButton'
import { PixelPanel } from '../components/pixel/PixelPanel'
import { PixelPortal } from '../components/pixel/PixelPortal'
import { PixelTabs, type PixelTab } from '../components/pixel/PixelTabs'
import { AuthenticationError } from '../lib/auth'
import { DISPLAY_NAME_MAX_LENGTH, PASSWORD_MIN_LENGTH } from '../lib/constants'
import { ERAS } from '../lib/era'
import { toUserMessage } from '../lib/errors'
import { readLoginRedirect } from '../lib/navigation'
import styles from './LoginPage.module.css'

type AuthMode = 'signin' | 'signup'

const TABS: PixelTab[] = [
  { id: 'signin', label: 'Connexion' },
  { id: 'signup', label: 'Inscription' },
]

function isAuthMode(value: string): value is AuthMode {
  return value === 'signin' || value === 'signup'
}

function LorePanel() {
  return (
    <aside className={styles.lore}>
      <p className={styles.eyebrow}>Nuit de l'Info 2026 · TPS Challenge</p>
      <p className={styles.loreTitle}>
        Le temps
        <br />
        <span>se fissure.</span>
      </p>
      <p className={styles.loreCopy}>
        Quatre ères. Un portail brisé. Rejoignez le musée et recomposez les
        souvenirs qui relient 2006 à 2046.
      </p>
      <ol className={styles.eraList} aria-label="Les quatre ères">
        {ERAS.map((era, index) => (
          <li key={era} className={styles.era}>
            <span className={styles.eraIndex}>
              {String(index + 1).padStart(2, '0')}
            </span>
            <span>{era}</span>
          </li>
        ))}
      </ol>
      <span className={styles.portal} aria-hidden="true">
        <PixelPortal state="broken" />
      </span>
    </aside>
  )
}

interface AuthMessagesProps {
  error: string | null
  notice: string | null
  needsConfirmation: boolean
  isResending: boolean
  onResend: () => void
}

function AuthMessages({
  error,
  notice,
  needsConfirmation,
  isResending,
  onResend,
}: AuthMessagesProps) {
  return (
    <>
      {error ? (
        <div className={styles.message} role="alert">
          <span aria-hidden="true">!</span>
          <p>{error}</p>
        </div>
      ) : null}
      {notice ? (
        <p className={styles.notice} role="status">
          {notice}
        </p>
      ) : null}
      {needsConfirmation ? (
        <PixelButton
          disabled={isResending}
          onClick={onResend}
          size="small"
          variant="ghost"
        >
          {isResending ? 'Envoi…' : "Renvoyer l'email de confirmation"}
        </PixelButton>
      ) : null}
    </>
  )
}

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

  function changeMode(next: string) {
    if (!isAuthMode(next)) {
      return
    }

    setMode(next)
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
        'Un nouvel email de confirmation a été envoyé. Vérifiez votre boîte de réception.',
      )
    } catch (resendError) {
      setError(toUserMessage(resendError))
    } finally {
      setIsResending(false)
    }
  }

  function validate(): string | null {
    if (!email.trim()) {
      return 'Renseignez votre adresse email.'
    }

    if (password.length < PASSWORD_MIN_LENGTH) {
      return `Le mot de passe doit contenir au moins ${PASSWORD_MIN_LENGTH} caractères.`
    }

    if (mode === 'signup' && !displayName.trim()) {
      return 'Choisissez un nom de joueur.'
    }

    return null
  }

  async function submitSignUp(): Promise<boolean> {
    const result = await signUp(email, password, displayName)

    if (!result.needsEmailConfirmation) {
      return false
    }

    setMode('signin')
    setPassword('')
    setNeedsConfirmation(true)
    setNotice(
      'Compte créé. Vérifiez votre boîte email pour confirmer votre adresse, puis connectez-vous.',
    )
    return true
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setNotice(null)
    setNeedsConfirmation(false)

    const validationError = validate()

    if (validationError) {
      setError(validationError)
      return
    }

    setIsSubmitting(true)

    try {
      if (mode === 'signup') {
        const pendingConfirmation = await submitSignUp()

        if (pendingConfirmation) {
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
  const submitLabel = isSignUp ? 'Créer le compte' : 'Se connecter'

  return (
    <section className={styles.stage} aria-labelledby="login-title">
      <LorePanel />

      <PixelPanel className={styles.card} tone="dark">
        <div className={styles.cardHead}>
          <span className={styles.mark}>
            <PortalMark />
          </span>
          <p className={styles.eyebrow}>
            {isSignUp ? 'Nouveau visiteur' : 'Accès visiteur'}
          </p>
        </div>
        <h2 className={styles.title} id="login-title">
          {isSignUp ? 'Créer un compte' : 'Connexion'}
        </h2>
        <PixelTabs
          tabs={TABS}
          active={mode}
          label="Mode d'authentification"
          onChange={changeMode}
        />
        <p className={styles.copy}>
          {isSignUp
            ? 'Choisissez un nom de joueur. Votre progression sera liée à votre compte.'
            : 'Reprenez votre progression là où le portail vous a laissé.'}
        </p>

        <form className={styles.form} onSubmit={handleSubmit}>
          {isSignUp ? (
            <label className={styles.field}>
              <span>Nom de joueur</span>
              <input
                name="displayName"
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
                autoComplete="nickname"
                maxLength={DISPLAY_NAME_MAX_LENGTH}
                placeholder="Votre nom dans les chroniques"
                required
              />
            </label>
          ) : null}
          <label className={styles.field}>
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
          <label className={styles.field}>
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
          <p className={styles.hint} id="password-hint">
            {PASSWORD_MIN_LENGTH} caractères minimum.
          </p>

          <AuthMessages
            error={error}
            notice={notice}
            needsConfirmation={needsConfirmation}
            isResending={isResending}
            onResend={() => void handleResend()}
          />

          <PixelButton type="submit" disabled={isSubmitting} fullWidth>
            {isSubmitting ? 'Patientez…' : submitLabel}
          </PixelButton>
        </form>

        <p className={styles.footnote}>
          <span aria-hidden="true" className={styles.dot} />
          Session sécurisée par Supabase
        </p>
      </PixelPanel>
    </section>
  )
}
