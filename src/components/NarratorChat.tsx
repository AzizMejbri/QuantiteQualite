import { useState, type FormEvent } from 'react'
import type { HistoricalEvent } from '../types'
import { PixelButton } from './pixel/PixelButton'
import styles from './NarratorChat.module.css'

const SUGGESTIONS = [
  'Pourquoi est-ce arrivé ?',
  'Qu’est-ce qui a changé ensuite ?',
  'Qui a été impliqué ?',
]

interface ChatLine {
  readonly speaker: 'player' | 'byte'
  readonly text: string
}

interface NarratorChatProps {
  event: HistoricalEvent
}

export function NarratorChat({ event }: NarratorChatProps) {
  const [draft, setDraft] = useState('')
  const [lines, setLines] = useState<ChatLine[]>([])

  function sendMessage(message: string) {
    const question = message.trim()
    if (!question) {
      return
    }

    setLines((current) => [
      ...current,
      { speaker: 'player', text: question },
      {
        speaker: 'byte',
        text: `Dans cette archive, on retient : ${event.description}`,
      },
    ])
    setDraft('')
  }

  function handleSubmit(submitEvent: FormEvent<HTMLFormElement>) {
    submitEvent.preventDefault()
    sendMessage(draft)
  }

  return (
    <div className={styles.chat}>
      <div className={styles.suggestions} aria-label="Questions suggérées">
        {SUGGESTIONS.map((suggestion) => (
          <button
            className={styles.suggestion}
            key={suggestion}
            type="button"
            onClick={() => setDraft(suggestion)}
          >
            {suggestion}
          </button>
        ))}
      </div>

      <div className={styles.transcript} aria-live="polite">
        {lines.length === 0 ? (
          <p className={styles.prompt}>
            Posez une question sur « {event.title} ». Je m’appuie sur cette
            archive, pas sur des faits qui n’y figurent pas.
          </p>
        ) : (
          lines.map((line, index) => (
            <p
              className={
                line.speaker === 'byte' ? styles.reply : styles.question
              }
              key={`${line.speaker}-${index}`}
            >
              <strong>{line.speaker === 'byte' ? 'BYTE' : 'VOUS'} :</strong>{' '}
              {line.text}
            </p>
          ))
        )}
      </div>

      <form className={styles.form} onSubmit={handleSubmit}>
        <label className={styles.label} htmlFor="narrator-question">
          Votre question
        </label>
        <input
          autoComplete="off"
          id="narrator-question"
          maxLength={200}
          onChange={(changeEvent) => setDraft(changeEvent.target.value)}
          value={draft}
        />
        <div className={styles.formFooter}>
          <span className={styles.counter}>{draft.length} / 200</span>
          <PixelButton disabled={!draft.trim()} size="small" type="submit">
            Envoyer
          </PixelButton>
        </div>
      </form>
    </div>
  )
}
