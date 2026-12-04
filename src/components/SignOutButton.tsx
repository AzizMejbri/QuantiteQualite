import { useState } from 'react'
import { useAuth } from '../auth/AuthProvider'
import { toUserMessage } from '../lib/errors'

export function SignOutButton() {
  const { signOut } = useAuth()
  const [isSigningOut, setIsSigningOut] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleClick() {
    setError(null)
    setIsSigningOut(true)

    try {
      await signOut()
    } catch (signOutError) {
      setError(toUserMessage(signOutError))
    } finally {
      setIsSigningOut(false)
    }
  }

  return (
    <div className="sign-out">
      <button
        className="button button-ghost"
        type="button"
        onClick={handleClick}
        disabled={isSigningOut}
      >
        {isSigningOut ? 'Déconnexion…' : 'Se déconnecter'}
      </button>
      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
}
