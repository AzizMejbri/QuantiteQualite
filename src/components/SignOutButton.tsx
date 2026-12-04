import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import { toUserMessage } from '../lib/errors'
import { PixelButton } from './pixel/PixelButton'
import styles from './SignOutButton.module.css'

export function SignOutButton() {
  const { signOut } = useAuth()
  const navigate = useNavigate()
  const [isSigningOut, setIsSigningOut] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleClick() {
    setError(null)
    setIsSigningOut(true)

    try {
      await signOut()
      navigate('/', { replace: true })
    } catch (signOutError) {
      setError(toUserMessage(signOutError))
    } finally {
      setIsSigningOut(false)
    }
  }

  return (
    <div className={styles.wrapper}>
      <PixelButton
        onClick={handleClick}
        disabled={isSigningOut}
        size="small"
        variant="ghost"
      >
        {isSigningOut ? 'Déconnexion…' : 'Se déconnecter'}
      </PixelButton>
      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
}
