import { PixelButton } from './pixel/PixelButton'
import { PixelModal } from './pixel/PixelModal'
import styles from './ConfirmNewGameDialog.module.css'

interface ConfirmNewGameDialogProps {
  open: boolean
  busy: boolean
  onClose: () => void
  onConfirm: () => void
}

export function ConfirmNewGameDialog({
  open,
  busy,
  onClose,
  onConfirm,
}: ConfirmNewGameDialogProps) {
  return (
    <PixelModal open={open} title="Effacer la partie ?" onClose={onClose}>
      <p className={styles.copy}>
        Une partie est déjà enregistrée. Commencer une nouvelle partie effacera
        la progression actuelle.
      </p>
      <div className={styles.actions}>
        <PixelButton disabled={busy} onClick={onClose} variant="ghost">
          Annuler
        </PixelButton>
        <PixelButton disabled={busy} onClick={onConfirm} variant="danger">
          {busy ? 'Effacement…' : 'Confirmer'}
        </PixelButton>
      </div>
    </PixelModal>
  )
}
