import { useEffect, useState, type FormEvent } from 'react'
import { DISPLAY_NAME_MAX_LENGTH } from '../lib/constants'
import { toUserMessage } from '../lib/errors'
import { PixelButton } from './pixel/PixelButton'
import { PixelModal } from './pixel/PixelModal'
import styles from './SettingsDialog.module.css'

interface SettingsDialogProps {
  open: boolean
  displayName: string
  onClose: () => void
  onSave: (displayName: string) => Promise<void>
}

export function SettingsDialog({
  open,
  displayName,
  onClose,
  onSave,
}: SettingsDialogProps) {
  const [name, setName] = useState(displayName)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    if (!open) {
      return
    }

    setName(displayName)
    setNotice(null)
    setError(null)
  }, [open, displayName])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setNotice(null)
    setError(null)
    setIsSaving(true)

    try {
      await onSave(name)
      setNotice('Nom de joueur mis à jour.')
    } catch (saveError) {
      setError(toUserMessage(saveError))
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <PixelModal open={open} title="Réglages" onClose={onClose}>
      <form className={styles.form} onSubmit={handleSubmit}>
        <label className={styles.field}>
          <span>Nom de joueur</span>
          <input
            name="displayName"
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={DISPLAY_NAME_MAX_LENGTH}
            required
          />
        </label>
        <PixelButton type="submit" disabled={isSaving} fullWidth>
          {isSaving ? 'Enregistrement…' : 'Enregistrer'}
        </PixelButton>
      </form>
      {notice ? (
        <p className={styles.notice} role="status">
          {notice}
        </p>
      ) : null}
      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}
      <p className={styles.hint}>
        Audio, vitesse du texte et contraste arrivent bientôt.
      </p>
    </PixelModal>
  )
}
