import { ERAS, type Era } from '../../lib/era'
import { finishedEras, nextDestination } from '../../lib/progress'
import type { GameProgress } from '../../types'
import styles from './EraPips.module.css'

const PIP_LABELS = {
  finished: 'reconstruite',
  target: 'destination',
  locked: 'verrouillée',
} as const

export function eraPipState(
  progress: GameProgress,
  era: Era,
): 'finished' | 'target' | 'locked' {
  if (finishedEras(progress).includes(era)) {
    return 'finished'
  }

  return nextDestination(progress) === era ? 'target' : 'locked'
}

interface EraPipsProps {
  progress: GameProgress
}

export function EraPips({ progress }: EraPipsProps) {
  return (
    <ol className={styles.pips} aria-label="Progression des ères">
      {ERAS.map((era) => {
        const state = eraPipState(progress, era)

        return (
          <li
            key={era}
            className={`${styles.pip} ${styles[state]}`}
            aria-label={`${era} : ${PIP_LABELS[state]}`}
          >
            <span aria-hidden="true" />
          </li>
        )
      })}
    </ol>
  )
}
