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
        className="button button-quiet button-compact"
        type="button"
        onClick={handleClick}
        disabled={isSigningOut}
      >
        <svg
          className="button-icon"
          viewBox="0 0 16 16"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M10 3.5V2.75A1.25 1.25 0 0 0 8.75 1.5h-5A1.25 1.25 0 0 0 2.5 2.75v10.5A1.25 1.25 0 0 0 3.75 14.5h5A1.25 1.25 0 0 0 10 13.25v-.75M6.5 8h8m0 0-2.5-2.5M14.5 8 12 10.5"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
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
