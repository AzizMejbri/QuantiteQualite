import { fireEvent, render, screen } from '@testing-library/react'
import {
  AuthError,
  type Session,
  type SupabaseClient,
} from '@supabase/supabase-js'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from './App'
import { AuthProvider } from './auth/AuthProvider'
import { useGameStore } from './store/useGameStore'
import type { GameProgress, Profile } from './types'

const USER_ID = '11111111-1111-4111-8111-111111111111'
const TIMESTAMP = '2026-12-04T00:00:00Z'

const baseProfile: Profile = {
  id: USER_ID,
  display_name: 'Aria',
  created_at: TIMESTAMP,
  updated_at: TIMESTAMP,
}

const baseProgress: GameProgress = {
  user_id: USER_ID,
  current_era: 'intro',
  puzzle_solved: false,
  unlocked_eras: [],
  completed: false,
  updated_at: TIMESTAMP,
}

const completedProgress: GameProgress = {
  ...baseProgress,
  current_era: '2036-2046',
  puzzle_solved: true,
  unlocked_eras: ['2006-2016', '2016-2026', '2026-2036', '2036-2046'],
  completed: true,
}

function makeSession(): Session {
  return {
    access_token: 'fake-access-token',
    refresh_token: 'fake-refresh-token',
    expires_in: 3600,
    expires_at: 1_800_000_000,
    token_type: 'bearer',
    user: {
      id: USER_ID,
      email: 'aria@example.com',
      app_metadata: {},
      user_metadata: {},
      aud: 'authenticated',
      created_at: TIMESTAMP,
    },
  } as unknown as Session
}

interface FakeClientOptions {
  authenticated?: boolean
  requireEmailConfirmation?: boolean
  getSessionError?: boolean
  getSessionRejects?: boolean
  sessionPending?: boolean
  signInError?: AuthError
  signUpError?: AuthError
  signOutError?: AuthError
  resendError?: AuthError
  profileUpdateError?: boolean
  progressSaveError?: boolean
  profile?: Profile | null
  progress?: GameProgress | null
}

interface QueryResult {
  data: unknown
  error: { message: string } | null
}

interface FakeQuery {
  select: () => FakeQuery
  eq: () => FakeQuery
  update: (values: Record<string, unknown>) => FakeQuery
  insert: (values: Record<string, unknown>) => FakeQuery
  upsert: (
    values: Record<string, unknown>,
    options: Record<string, unknown>,
  ) => FakeQuery
  maybeSingle: () => Promise<QueryResult>
  single: () => Promise<QueryResult>
}

interface SignUpPayload {
  email: string
  password: string
  options?: {
    data?: Record<string, unknown>
    emailRedirectTo?: string
  }
}

interface ResendPayload {
  type: 'signup'
  email: string
  options?: { emailRedirectTo?: string }
}

function createFakeClient(options: FakeClientOptions = {}) {
  let profiles: Profile[] =
    options.profile === null
      ? []
      : [{ ...(options.profile ?? baseProfile) }]
  let progressRows: GameProgress[] =
    options.progress === null
      ? []
      : [
          {
            ...(options.progress ?? baseProgress),
            unlocked_eras: [...(options.progress ?? baseProgress).unlocked_eras],
          },
        ]

  let currentSession = options.authenticated ? makeSession() : null
  const listeners = new Set<
    (event: string, session: Session | null) => void
  >()
  let signUpPayload: { email: string; displayName: unknown } | null = null
  const resendPayloads: ResendPayload[] = []

  function emit(nextSession: Session | null) {
    currentSession = nextSession

    for (const listener of listeners) {
      listener(nextSession ? 'SIGNED_IN' : 'SIGNED_OUT', nextSession)
    }
  }

  async function getSession() {
    if (options.getSessionRejects) {
      throw new Error('network down')
    }

    if (options.getSessionError) {
      return {
        data: { session: null },
        error: new AuthError('boom', 500, 'unexpected_failure'),
      }
    }

    return { data: { session: currentSession }, error: null }
  }

  function onAuthStateChange(
    callback: (event: string, session: Session | null) => void,
  ) {
    listeners.add(callback)

    return {
      data: {
        subscription: {
          unsubscribe: () => {
            listeners.delete(callback)
          },
        },
      },
    }
  }

  async function signInWithPassword(payload: {
    email: string
    password: string
  }) {
    void payload

    if (options.signInError) {
      return { data: { user: null, session: null }, error: options.signInError }
    }

    const nextSession = makeSession()
    emit(nextSession)

    return { data: { user: nextSession.user, session: nextSession }, error: null }
  }

  async function signUp(payload: SignUpPayload) {
    if (options.signUpError) {
      return { data: { user: null, session: null }, error: options.signUpError }
    }

    const displayName = payload.options?.data?.display_name
    signUpPayload = { email: payload.email, displayName }
    profiles = [
      {
        ...baseProfile,
        display_name:
          typeof displayName === 'string'
            ? displayName
            : baseProfile.display_name,
      },
    ]
    progressRows = [{ ...baseProgress, unlocked_eras: [] }]

    if (options.requireEmailConfirmation !== false) {
      return {
        data: { user: { id: USER_ID, email: payload.email }, session: null },
        error: null,
      }
    }

    const nextSession = makeSession()
    emit(nextSession)

    return { data: { user: nextSession.user, session: nextSession }, error: null }
  }

  async function resend(payload: ResendPayload) {
    resendPayloads.push(payload)

    if (options.resendError) {
      return { data: {}, error: options.resendError }
    }

    return { data: {}, error: null }
  }

  async function signOut() {
    if (options.signOutError) {
      return { error: options.signOutError }
    }

    emit(null)
    return { error: null }
  }

  function executeGameProgress(
    operation: 'select' | 'insert' | 'upsert',
    values: Record<string, unknown>,
  ): QueryResult {
    if (operation === 'select') {
      return { data: progressRows[0] ?? null, error: null }
    }

    if (operation === 'insert') {
      const created: GameProgress = {
        ...baseProgress,
        user_id:
          typeof values.user_id === 'string' ? values.user_id : USER_ID,
      }
      progressRows = [created]
      return { data: created, error: null }
    }

    if (options.progressSaveError) {
      return { data: null, error: { message: 'denied' } }
    }

    const current = progressRows[0] ?? baseProgress
    const saved: GameProgress = {
      ...current,
      current_era: values.current_era as GameProgress['current_era'],
      puzzle_solved: Boolean(values.puzzle_solved),
      unlocked_eras: values.unlocked_eras as GameProgress['unlocked_eras'],
      completed: Boolean(values.completed),
    }
    progressRows = [saved]
    return { data: saved, error: null }
  }

  function executeProfile(
    operation: 'select' | 'update',
    values: Record<string, unknown>,
  ): QueryResult {
    if (operation === 'select') {
      return { data: profiles[0] ?? null, error: null }
    }

    if (options.profileUpdateError) {
      return { data: null, error: { message: 'denied' } }
    }

    const current = profiles[0]

    if (!current) {
      return { data: null, error: { message: 'missing' } }
    }

    const updated: Profile = {
      ...current,
      display_name:
        typeof values.display_name === 'string'
          ? values.display_name
          : current.display_name,
    }
    profiles = [updated]
    return { data: updated, error: null }
  }

  function createQuery(table: 'profiles' | 'game_progress'): FakeQuery {
    let operation: 'select' | 'update' | 'insert' | 'upsert' = 'select'
    let values: Record<string, unknown> = {}

    function execute(): QueryResult {
      if (table === 'profiles') {
        return executeProfile(operation === 'update' ? 'update' : 'select', values)
      }

      if (operation === 'insert') {
        return executeGameProgress('insert', values)
      }

      if (operation === 'upsert') {
        return executeGameProgress('upsert', values)
      }

      return executeGameProgress('select', values)
    }

    const query: FakeQuery = {
      select: () => query,
      eq: () => query,
      update: (nextValues) => {
        operation = 'update'
        values = nextValues
        return query
      },
      insert: (nextValues) => {
        operation = 'insert'
        values = nextValues
        return query
      },
      upsert: (nextValues) => {
        operation = 'upsert'
        values = nextValues
        return query
      },
      maybeSingle: async () => execute(),
      single: async () => execute(),
    }

    return query
  }

  function from(table: string) {
    if (table !== 'profiles' && table !== 'game_progress') {
      throw new Error(`Unexpected table ${table}`)
    }

    return createQuery(table)
  }

  const client = {
    auth: {
      getSession: () =>
        options.sessionPending
          ? new Promise<never>(() => undefined)
          : getSession(),
      onAuthStateChange,
      signInWithPassword,
      signUp,
      signOut,
      resend,
    },
    from,
  } as unknown as SupabaseClient

  return {
    client,
    getSignUpPayload: () => signUpPayload,
    getProgressRows: () => progressRows,
    getResendPayloads: () => resendPayloads,
  }
}

function renderApp(options: FakeClientOptions = {}, path = '/') {
  const fake = createFakeClient(options)
  const view = render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider client={fake.client}>
        <App />
      </AuthProvider>
    </MemoryRouter>,
  )

  return { ...view, fake }
}

function stubEraEvents(era: string) {
  const firstYear = Number(era.slice(0, 4))
  const events = Array.from({ length: 4 }, (_unused, index) => {
    const year = firstYear + index
    const isProjected = year >= 2027
    const prefix = isProjected ? `Scénario simulé pour ${year}. ` : ''

    return {
      id: `evt-${era}-test-${index}`,
      title: `Souvenir de test ${index + 1}`,
      description: 'Un événement pour vérifier le chargement.',
      era,
      isGood: true,
      year,
      narration: [
        `${prefix}Une archive de test.`,
        `${prefix}Une deuxième ligne de test.`,
      ],
      spriteKey: `test-event-${index}`,
      isProjected,
    }
  })

  vi.stubGlobal(
    'fetch',
    vi.fn(async () =>
      new Response(JSON.stringify({ era, events }), { status: 200 }),
    ),
  )
}

function submitLogin(email: string, password: string) {
  fireEvent.change(screen.getByLabelText('Email'), {
    target: { value: email },
  })
  fireEvent.change(screen.getByLabelText('Mot de passe'), {
    target: { value: password },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Se connecter' }))
}

function openRegistration() {
  fireEvent.click(screen.getByRole('tab', { name: 'Inscription' }))
}

function submitSignUp(displayName: string, email: string) {
  openRegistration()
  fireEvent.change(screen.getByLabelText('Nom de joueur'), {
    target: { value: displayName },
  })
  fireEvent.change(screen.getByLabelText('Email'), {
    target: { value: email },
  })
  fireEvent.change(screen.getByLabelText('Mot de passe'), {
    target: { value: 'secret1' },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Créer le compte' }))
}

describe('App', () => {
  beforeEach(() => {
    useGameStore.getState().reset()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('shows the public title screen at the root', async () => {
    renderApp({}, '/')

    expect(
      await screen.findByRole('heading', {
        level: 2,
        name: 'The Shattered Portal',
      }),
    ).toBeTruthy()
    expect(
      screen.getByRole('link', { name: "Se connecter / S'inscrire" }),
    ).toBeTruthy()
  })

  it('protects the museum from anonymous visitors', async () => {
    renderApp({}, '/museum')

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Connexion' }),
    ).toBeTruthy()
  })

  it('sends an authenticated visitor without a game back to the title', async () => {
    renderApp({ authenticated: true }, '/museum')

    expect(
      await screen.findByRole('heading', {
        level: 2,
        name: 'The Shattered Portal',
      }),
    ).toBeTruthy()
    expect(
      await screen.findByRole('heading', { level: 2, name: 'Bienvenue, Aria' }),
    ).toBeTruthy()
  })

  it('shows a retry panel when a protected screen cannot load player data', async () => {
    renderApp({ authenticated: true, profile: null }, '/museum')

    expect(
      await screen.findByRole('heading', {
        level: 2,
        name: 'Progression indisponible',
      }),
    ).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }))

    expect(
      await screen.findByText('Profil introuvable. Reconnectez-vous.'),
    ).toBeTruthy()
  })

  it('restores a session and shows the player menu', async () => {
    renderApp({ authenticated: true }, '/')

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Bienvenue, Aria' }),
    ).toBeTruthy()
    expect(
      screen.getByRole('button', { name: 'Nouvelle partie' }),
    ).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Continuer' })).toBeNull()
  })

  it('shows Continue only when a saved game exists', async () => {
    renderApp(
      {
        authenticated: true,
        progress: { ...baseProgress, unlocked_eras: ['2006-2016'] },
      },
      '/',
    )

    fireEvent.click(await screen.findByRole('button', { name: 'Continuer' }))

    expect(
      await screen.findByRole('heading', { level: 2, name: '2046' }),
    ).toBeTruthy()
  })

  it('starts a new game and enters the intro', async () => {
    const { fake } = renderApp({ authenticated: true }, '/')

    fireEvent.click(await screen.findByRole('button', { name: 'Nouvelle partie' }))

    expect(
      await screen.findByRole('heading', { level: 2, name: '2046' }),
    ).toBeTruthy()
    expect(fake.getProgressRows()[0]).toMatchObject({
      current_era: 'intro',
      puzzle_solved: false,
      unlocked_eras: ['2006-2016'],
      completed: false,
    })
  })

  it('enters the museum from the intro', async () => {
    const { fake } = renderApp(
      {
        authenticated: true,
        progress: { ...baseProgress, unlocked_eras: ['2006-2016'] },
      },
      '/intro',
    )

    fireEvent.click(
      await screen.findByRole('button', { name: 'Entrer dans le musée' }),
    )

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Le musée' }),
    ).toBeTruthy()
    expect(fake.getProgressRows()[0]).toMatchObject({ current_era: 'museum' })
  })

  it('asks for confirmation before erasing a saved game', async () => {
    const { fake } = renderApp(
      {
        authenticated: true,
        progress: {
          ...baseProgress,
          current_era: 'museum',
          unlocked_eras: ['2006-2016'],
        },
      },
      '/',
    )

    fireEvent.click(await screen.findByRole('button', { name: 'Nouvelle partie' }))
    expect(
      await screen.findByRole('dialog', { name: 'Effacer la partie ?' }),
    ).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }))
    expect(screen.queryByRole('dialog')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Nouvelle partie' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Confirmer' }))

    expect(
      await screen.findByRole('heading', { level: 2, name: '2046' }),
    ).toBeTruthy()
    expect(fake.getProgressRows()[0]).toMatchObject({
      current_era: 'intro',
      unlocked_eras: ['2006-2016'],
    })
  })

  it('continues into the saved era', async () => {
    stubEraEvents('2016-2026')
    renderApp(
      {
        authenticated: true,
        progress: {
          ...baseProgress,
          current_era: '2016-2026',
          puzzle_solved: true,
          unlocked_eras: ['2006-2016', '2016-2026'],
        },
      },
      '/',
    )

    fireEvent.click(await screen.findByRole('button', { name: 'Continuer' }))

    expect(
      await screen.findByRole('heading', { level: 2, name: '2016-2026' }),
    ).toBeTruthy()
  })

  it('redirects a visit to a locked era back to the museum', async () => {
    renderApp(
      {
        authenticated: true,
        progress: { ...baseProgress, unlocked_eras: ['2006-2016'] },
      },
      '/era/2016-2026',
    )

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Le musée' }),
    ).toBeTruthy()
    expect(screen.getByText(/est verrouillée/)).toBeTruthy()
  })

  it('redirects an era that is not the current one', async () => {
    renderApp(
      {
        authenticated: true,
        progress: {
          ...baseProgress,
          current_era: '2006-2016',
          puzzle_solved: true,
          unlocked_eras: ['2006-2016', '2016-2026'],
        },
      },
      '/era/2016-2026',
    )

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Le musée' }),
    ).toBeTruthy()
  })

  it('shows the not-found page for an unknown route', async () => {
    renderApp({ authenticated: true }, '/inconnu')

    expect(
      await screen.findByRole('heading', {
        level: 2,
        name: 'Page introuvable',
      }),
    ).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Retour au titre' })).toBeTruthy()
  })

  it('skips the intro with the Escape key', async () => {
    renderApp(
      {
        authenticated: true,
        progress: { ...baseProgress, unlocked_eras: ['2006-2016'] },
      },
      '/intro',
    )

    await screen.findByRole('heading', { level: 2, name: '2046' })
    fireEvent.keyDown(document, { key: 'Escape' })

    expect(
      await screen.findByRole(
        'heading',
        { level: 2, name: 'Le musée' },
        { timeout: 3000 },
      ),
    ).toBeTruthy()
  })

  it('skips the intro with the footer button', async () => {
    renderApp(
      {
        authenticated: true,
        progress: { ...baseProgress, unlocked_eras: ['2006-2016'] },
      },
      '/intro',
    )

    fireEvent.click(
      await screen.findByRole('button', { name: "Passer l'intro" }),
    )

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Le musée' }),
    ).toBeTruthy()
  })

  it('ignores non-Escape keys on the intro', async () => {
    renderApp(
      {
        authenticated: true,
        progress: { ...baseProgress, unlocked_eras: ['2006-2016'] },
      },
      '/intro',
    )

    await screen.findByRole('heading', { level: 2, name: '2046' })
    fireEvent.keyDown(document, { key: 'Enter' })

    expect(
      screen.getByRole('heading', { level: 2, name: '2046' }),
    ).toBeTruthy()
  })

  it('sends an intro visit without a saved game back to the title', async () => {
    renderApp({ authenticated: true }, '/intro')

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Bienvenue, Aria' }),
    ).toBeTruthy()
  })

  it('redirects a completed intro visit to the ending', async () => {
    renderApp(
      { authenticated: true, progress: completedProgress },
      '/intro',
    )

    expect(
      await screen.findByRole('heading', {
        level: 2,
        name: 'Le portail restauré',
      }),
    ).toBeTruthy()
  })

  it('shows a safe error when entering the museum fails', async () => {
    renderApp(
      {
        authenticated: true,
        progressSaveError: true,
        progress: { ...baseProgress, unlocked_eras: ['2006-2016'] },
      },
      '/intro',
    )

    fireEvent.click(
      await screen.findByRole('button', { name: 'Entrer dans le musée' }),
    )

    expect(
      await screen.findByText("Impossible d'enregistrer la progression."),
    ).toBeTruthy()
    expect(
      screen.getByRole('heading', { level: 2, name: '2046' }),
    ).toBeTruthy()
  })

  it('rejects an invalid era parameter safely', async () => {
    renderApp({ authenticated: true }, '/era/1996-2006')

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Ère inconnue' }),
    ).toBeTruthy()
  })

  it('redirects a completed era visit to the ending', async () => {
    renderApp(
      { authenticated: true, progress: completedProgress },
      '/era/2006-2016',
    )

    expect(
      await screen.findByRole('heading', {
        level: 2,
        name: 'Le portail restauré',
      }),
    ).toBeTruthy()
  })

  it('renders the era shell and returns to the museum', async () => {
    const events = [
      {
        id: 'evt-2007-iphone',
        title: 'Le smartphone entre dans nos poches',
        description: 'Un événement historique.',
        era: '2006-2016',
        isGood: true,
        year: 2007,
        narration: ['Une première ligne.', 'Une deuxième ligne.'],
        spriteKey: 'iphone-2007',
        isProjected: false,
      },
      {
        id: 'evt-2010-clean-energy',
        title: 'Un projet énergétique',
        description: 'Un exemple non projeté du test.',
        era: '2006-2016',
        isGood: true,
        year: 2010,
        narration: ['Une deuxième archive.', 'Elle décrit un autre événement.'],
        spriteKey: 'energy-project',
        isProjected: false,
      },
      {
        id: 'evt-2012-curiosity',
        title: 'Curiosity explore Mars',
        description: 'Un rover explore la planète rouge.',
        era: '2006-2016',
        isGood: true,
        year: 2012,
        narration: ['Un rover atteint Mars.', 'La mission commence.'],
        spriteKey: 'curiosity-mars',
        isProjected: false,
      },
      {
        id: 'evt-2015-paris',
        title: 'L’Accord de Paris',
        description: 'Un accord climatique est adopté.',
        era: '2006-2016',
        isGood: true,
        year: 2015,
        narration: ['Un accord est adopté.', 'Les pays prennent des engagements.'],
        spriteKey: 'paris-agreement',
        isProjected: false,
      },
    ]
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(JSON.stringify({ era: '2006-2016', events }), {
          status: 200,
        }),
      ),
    )

    renderApp(
      {
        authenticated: true,
        progress: {
          ...baseProgress,
          current_era: '2006-2016',
          puzzle_solved: true,
          unlocked_eras: ['2006-2016'],
        },
      },
      '/era/2006-2016',
    )

    expect(
      await screen.findByText(
        'Une première ligne.',
        {},
        { timeout: 3000 },
      ),
    ).toBeTruthy()
    expect(screen.getByText('◆ Événement positif')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Continuer' }))
    fireEvent.click(screen.getByRole('button', { name: 'Afficher le texte' }))
    fireEvent.click(screen.getByRole('button', { name: 'Voir les options' }))

    fireEvent.click(screen.getByRole('button', { name: 'Demander à Byte' }))
    fireEvent.change(screen.getByLabelText('Votre question'), {
      target: { value: 'Pourquoi est-ce arrivé ?' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Envoyer' }))
    expect(await screen.findByText(/Dans cette archive, on retient/)).toBeTruthy()
    fireEvent.click(
      screen.getByRole('button', { name: 'Terminer les questions' }),
    )
    fireEvent.click(
      screen.getByRole('button', { name: 'Événement suivant' }),
    )

    for (const [index, event] of events.slice(1).entries()) {
      expect(
        await screen.findByText(
          event.narration[0],
          {},
          { timeout: 3000 },
        ),
      ).toBeTruthy()
      fireEvent.click(screen.getByRole('button', { name: 'Continuer' }))
      fireEvent.click(screen.getByRole('button', { name: 'Afficher le texte' }))
      fireEvent.click(screen.getByRole('button', { name: 'Voir les options' }))
      if (index < events.length - 2) {
        fireEvent.click(
          screen.getByRole('button', { name: 'Événement suivant' }),
        )
      }
    }
    fireEvent.click(screen.getByRole('link', { name: 'Retour au musée' }))

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Le musée' }),
    ).toBeTruthy()
  }, 15_000)

  it('labels simulated events in a future era', async () => {
    const projectedEvents = Array.from({ length: 4 }, (_unused, index) => {
      const year = 2028 + index
      return {
        id: `evt-${year}-projection`,
        title:
          index === 0
            ? 'Un standard de provenance des médias'
            : `Scénario projeté ${year}`,
        description: 'Scénario simulé : un standard est testé.',
        era: '2026-2036',
        isGood: true,
        year,
        narration: [
          `Scénario simulé pour ${year}.`,
          `Scénario simulé : cette projection ${year} est incertaine.`,
        ],
        spriteKey: `media-provenance-${year}`,
        isProjected: true,
      }
    })
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            era: '2026-2036',
            events: projectedEvents,
          }),
          { status: 200 },
        ),
      ),
    )

    renderApp(
      {
        authenticated: true,
        progress: {
          ...baseProgress,
          current_era: '2026-2036',
          puzzle_solved: true,
          unlocked_eras: ['2006-2016', '2016-2026', '2026-2036'],
        },
      },
      '/era/2026-2036',
    )

    expect(
      await screen.findByText('Un standard de provenance des médias'),
    ).toBeTruthy()
    expect(screen.getByText('SIMULÉ · PROJECTION')).toBeTruthy()
  })

  it('shows loading and empty states instead of hiding missing events', async () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>(() => undefined)))
    const loadingView = renderApp(
      {
        authenticated: true,
        progress: {
          ...baseProgress,
          current_era: '2006-2016',
          puzzle_solved: true,
          unlocked_eras: ['2006-2016'],
        },
      },
      '/era/2006-2016',
    )

    expect(await screen.findByText(/Chargement des archives/)).toBeTruthy()
    loadingView.unmount()

    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(
          JSON.stringify({ era: '2006-2016', events: [] }),
          { status: 200 },
        ),
      ),
    )
    renderApp(
      {
        authenticated: true,
        progress: {
          ...baseProgress,
          current_era: '2006-2016',
          puzzle_solved: true,
          unlocked_eras: ['2006-2016'],
        },
      },
      '/era/2006-2016',
    )

    expect(
      await screen.findByRole('heading', { name: 'Aucun événement disponible' }),
    ).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Réessayer' })).toBeTruthy()
  })

  it('retries event loading after a server error', async () => {
    const retryEvents = {
      era: '2006-2016',
      events: Array.from({ length: 4 }, (_unused, index) => ({
        id: `retry-event-${index}`,
        title: `Souvenir réessayé ${index + 1}`,
        description: 'Archive chargée après une nouvelle tentative.',
        era: '2006-2016',
        isGood: true,
        year: 2007 + index,
        narration: ['Scène rechargée.', 'La tentative a réussi.'],
        spriteKey: `retry-event-${index}`,
        isProjected: false,
      })),
    }
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response('{}', { status: 503 }))
      .mockResolvedValue(
        new Response(JSON.stringify(retryEvents), { status: 200 }),
      )
    vi.stubGlobal('fetch', fetchMock)

    renderApp(
      {
        authenticated: true,
        progress: {
          ...baseProgress,
          current_era: '2006-2016',
          puzzle_solved: true,
          unlocked_eras: ['2006-2016'],
        },
      },
      '/era/2006-2016',
    )

    expect(
      await screen.findByText(
        'Les archives ne peuvent pas être chargées pour le moment.',
      ),
    ).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }))

    expect(await screen.findByText('Souvenir réessayé 1')).toBeTruthy()
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('renders the ending and replays the game', async () => {
    const { fake } = renderApp(
      { authenticated: true, progress: completedProgress },
      '/ending',
    )

    expect(
      await screen.findByRole('heading', {
        level: 2,
        name: 'Le portail restauré',
      }),
    ).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Rejouer' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Confirmer' }))

    expect(
      await screen.findByRole('heading', { level: 2, name: '2046' }),
    ).toBeTruthy()
    expect(fake.getProgressRows()[0]).toMatchObject({
      current_era: 'intro',
      completed: false,
    })
  })

  it('cancels replaying the game', async () => {
    renderApp(
      { authenticated: true, progress: completedProgress },
      '/ending',
    )

    fireEvent.click(
      await screen.findByRole('button', { name: 'Rejouer' }),
    )
    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }))

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(
      screen.getByRole('heading', { level: 2, name: 'Le portail restauré' }),
    ).toBeTruthy()
  })

  it('shows a safe error when replaying fails', async () => {
    renderApp(
      {
        authenticated: true,
        progressSaveError: true,
        progress: completedProgress,
      },
      '/ending',
    )

    fireEvent.click(
      await screen.findByRole('button', { name: 'Rejouer' }),
    )
    fireEvent.click(await screen.findByRole('button', { name: 'Confirmer' }))

    expect(
      await screen.findByText("Impossible d'enregistrer la progression."),
    ).toBeTruthy()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('redirects an incomplete ending to the saved screen', async () => {
    renderApp(
      {
        authenticated: true,
        progress: {
          ...baseProgress,
          current_era: 'museum',
          unlocked_eras: ['2006-2016'],
        },
      },
      '/ending',
    )

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Le musée' }),
    ).toBeTruthy()
  })

  it('opens the portal shell from the museum', async () => {
    renderApp(
      {
        authenticated: true,
        progress: { ...baseProgress, unlocked_eras: ['2006-2016'] },
      },
      '/museum',
    )

    fireEvent.click(
      await screen.findByRole('button', { name: 'Examiner le portail' }),
    )

    expect(
      await screen.findByRole('dialog', { name: 'Le Portail Brisé' }),
    ).toBeTruthy()
    expect(screen.getByText(/encore scellé/)).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Fermer le panneau' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('opens an era through a restored portal', async () => {
    stubEraEvents('2006-2016')
    renderApp(
      {
        authenticated: true,
        progress: {
          ...baseProgress,
          current_era: '2006-2016',
          puzzle_solved: true,
          unlocked_eras: ['2006-2016'],
        },
      },
      '/museum',
    )

    fireEvent.click(
      await screen.findByRole('button', { name: 'Examiner le portail' }),
    )
    fireEvent.click(
      await screen.findByRole('button', { name: 'Ouvrir le portail' }),
    )

    expect(
      await screen.findByRole('heading', { level: 2, name: '2006-2016' }),
    ).toBeTruthy()
  })

  it('shows the epilogue link on a completed museum visit', async () => {
    renderApp(
      { authenticated: true, progress: completedProgress },
      '/museum',
    )

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Le musée' }),
    ).toBeTruthy()
    expect(screen.getByText(/fin de la chronique/)).toBeTruthy()

    fireEvent.click(screen.getByRole('link', { name: "Voir l'épilogue" }))

    expect(
      await screen.findByRole('heading', {
        level: 2,
        name: 'Le portail restauré',
      }),
    ).toBeTruthy()
  })

  it('opens the target era from a solved portal in the museum', async () => {
    stubEraEvents('2006-2016')
    const { fake } = renderApp(
      {
        authenticated: true,
        progress: {
          ...baseProgress,
          current_era: 'museum',
          puzzle_solved: true,
          unlocked_eras: ['2006-2016'],
        },
      },
      '/museum',
    )

    fireEvent.click(
      await screen.findByRole('button', { name: 'Examiner le portail' }),
    )
    fireEvent.click(
      await screen.findByRole('button', { name: 'Ouvrir le portail' }),
    )

    expect(
      await screen.findByRole('heading', { level: 2, name: '2006-2016' }),
    ).toBeTruthy()
    expect(fake.getProgressRows()[0]).toMatchObject({
      current_era: '2006-2016',
      puzzle_solved: true,
      unlocked_eras: ['2006-2016'],
    })
  })

  it('shows a safe error when the portal cannot open', async () => {
    renderApp(
      {
        authenticated: true,
        progressSaveError: true,
        progress: {
          ...baseProgress,
          current_era: 'museum',
          puzzle_solved: true,
          unlocked_eras: ['2006-2016'],
        },
      },
      '/museum',
    )

    fireEvent.click(
      await screen.findByRole('button', { name: 'Examiner le portail' }),
    )
    fireEvent.click(
      await screen.findByRole('button', { name: 'Ouvrir le portail' }),
    )

    expect(
      await screen.findByText("Impossible d'enregistrer la progression."),
    ).toBeTruthy()
  })

  it('updates the display name from the title settings', async () => {
    renderApp({ authenticated: true }, '/')

    fireEvent.click(await screen.findByRole('button', { name: 'Réglages' }))
    fireEvent.change(screen.getByLabelText('Nom de joueur'), {
      target: { value: 'Nova' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))

    expect(await screen.findByText('Nom de joueur mis à jour.')).toBeTruthy()
    expect(
      screen.getByRole('heading', { level: 2, name: 'Bienvenue, Nova' }),
    ).toBeTruthy()
  })

  it('closes the settings dialog without saving', async () => {
    renderApp({ authenticated: true }, '/')

    fireEvent.click(await screen.findByRole('button', { name: 'Réglages' }))
    expect(
      await screen.findByRole('dialog', { name: 'Réglages' }),
    ).toBeTruthy()

    fireEvent.keyDown(document, { key: 'Escape' })

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(
      screen.getByRole('heading', { level: 2, name: 'Bienvenue, Aria' }),
    ).toBeTruthy()
  })

  it('shows a safe error when the profile update fails', async () => {
    renderApp(
      { authenticated: true, profileUpdateError: true },
      '/',
    )

    fireEvent.click(await screen.findByRole('button', { name: 'Réglages' }))
    fireEvent.change(screen.getByLabelText('Nom de joueur'), {
      target: { value: 'Nova' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))

    expect(
      await screen.findByText('Impossible de mettre à jour le profil.'),
    ).toBeTruthy()
  })

  it('shows a safe error when starting a game fails', async () => {
    renderApp(
      {
        authenticated: true,
        progressSaveError: true,
        progress: { ...baseProgress, unlocked_eras: ['2006-2016'] },
      },
      '/',
    )

    fireEvent.click(await screen.findByRole('button', { name: 'Nouvelle partie' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Confirmer' }))

    expect(
      await screen.findByText("Impossible d'enregistrer la progression."),
    ).toBeTruthy()
  })

  it('shows a retry panel when player data cannot load', async () => {
    renderApp({ authenticated: true, profile: null }, '/')

    expect(
      await screen.findByRole('heading', {
        level: 2,
        name: 'Progression indisponible',
      }),
    ).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }))

    expect(
      await screen.findByText('Profil introuvable. Reconnectez-vous.'),
    ).toBeTruthy()
  })

  it('signs in and returns to the title', async () => {
    renderApp({}, '/login')

    await screen.findByLabelText('Email')
    submitLogin('aria@example.com', 'secret1')

    expect(
      await screen.findByRole('heading', {
        level: 2,
        name: 'Bienvenue, Aria',
      }),
    ).toBeTruthy()
  })

  it('shows a safe error for invalid credentials', async () => {
    renderApp(
      {
        signInError: new AuthError('bad credentials', 400, 'invalid_credentials'),
      },
      '/login',
    )

    await screen.findByLabelText('Email')
    submitLogin('aria@example.com', 'secret1')

    expect(
      await screen.findByText('Email ou mot de passe incorrect.'),
    ).toBeTruthy()
  })

  it('asks for email confirmation after registration', async () => {
    renderApp({}, '/login')

    await screen.findByLabelText('Email')
    submitSignUp('Nova', 'nova@example.com')

    expect(await screen.findByText(/Compte créé/)).toBeTruthy()
    expect(
      screen.queryByRole('heading', {
        level: 2,
        name: 'Bienvenue, Nova',
      }),
    ).toBeNull()
  })

  it('offers to resend the confirmation email after an unconfirmed sign-in', async () => {
    const { fake } = renderApp(
      {
        signInError: new AuthError(
          'email not confirmed',
          400,
          'email_not_confirmed',
        ),
      },
      '/login',
    )

    await screen.findByLabelText('Email')
    submitLogin('aria@example.com', 'secret1')

    expect(
      await screen.findByText(
        'Confirmez votre adresse email avant de vous connecter.',
      ),
    ).toBeTruthy()
    fireEvent.click(
      screen.getByRole('button', {
        name: "Renvoyer l'email de confirmation",
      }),
    )

    expect(
      await screen.findByText(/Un nouvel email de confirmation a été envoyé/),
    ).toBeTruthy()
    expect(fake.getResendPayloads()).toHaveLength(1)
    expect(fake.getResendPayloads()[0]).toMatchObject({
      type: 'signup',
      email: 'aria@example.com',
    })
    expect(fake.getResendPayloads()[0]?.options?.emailRedirectTo).toMatch(
      /\/login$/,
    )
  })

  it('shows a safe error when resending the confirmation email fails', async () => {
    const { fake } = renderApp(
      {
        signInError: new AuthError(
          'email not confirmed',
          400,
          'email_not_confirmed',
        ),
        resendError: new AuthError(
          'email rate limit',
          429,
          'over_email_send_rate_limit',
        ),
      },
      '/login',
    )

    await screen.findByLabelText('Email')
    submitLogin('aria@example.com', 'secret1')
    fireEvent.click(
      await screen.findByRole('button', {
        name: "Renvoyer l'email de confirmation",
      }),
    )

    expect(
      await screen.findByText(
        "L'envoi de l'email de confirmation est limité. Vérifiez votre boîte email ou réessayez dans une heure.",
      ),
    ).toBeTruthy()
    expect(fake.getResendPayloads()).toHaveLength(1)
  })

  it('requires an email before resending the confirmation', async () => {
    const { fake } = renderApp(
      {
        signInError: new AuthError(
          'email not confirmed',
          400,
          'email_not_confirmed',
        ),
      },
      '/login',
    )

    await screen.findByLabelText('Email')
    submitLogin('aria@example.com', 'secret1')
    await screen.findByRole('button', {
      name: "Renvoyer l'email de confirmation",
    })

    fireEvent.change(screen.getByLabelText('Email'), {
      target: { value: '' },
    })
    fireEvent.click(
      screen.getByRole('button', {
        name: "Renvoyer l'email de confirmation",
      }),
    )

    expect(
      await screen.findByText('Renseignez votre adresse email.'),
    ).toBeTruthy()
    expect(fake.getResendPayloads()).toHaveLength(0)
  })

  it('explains the confirmation-email rate limit on registration', async () => {
    renderApp(
      {
        signUpError: new AuthError(
          'email rate limit',
          429,
          'over_email_send_rate_limit',
        ),
      },
      '/login',
    )

    await screen.findByLabelText('Email')
    submitSignUp('Nova', 'nova@example.com')

    expect(
      await screen.findByText(
        "L'envoi de l'email de confirmation est limité. Vérifiez votre boîte email ou réessayez dans une heure.",
      ),
    ).toBeTruthy()
  })

  it('enters the title after registration when confirmation is disabled', async () => {
    renderApp({ requireEmailConfirmation: false }, '/login')

    await screen.findByLabelText('Email')
    submitSignUp('Nova', 'nova@example.com')

    expect(
      await screen.findByRole('heading', {
        level: 2,
        name: 'Bienvenue, Nova',
      }),
    ).toBeTruthy()
  })

  it('returns to the requested protected route after sign-in', async () => {
    renderApp(
      {
        progress: { ...baseProgress, unlocked_eras: ['2006-2016'] },
      },
      '/museum',
    )

    await screen.findByLabelText('Email')
    submitLogin('aria@example.com', 'secret1')

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Le musée' }),
    ).toBeTruthy()
  })

  it('signs out and returns to the title', async () => {
    renderApp(
      {
        authenticated: true,
        progress: { ...baseProgress, unlocked_eras: ['2006-2016'] },
      },
      '/museum',
    )

    await screen.findByRole('heading', { level: 2, name: 'Le musée' })
    fireEvent.click(screen.getByRole('button', { name: 'Se déconnecter' }))

    expect(
      await screen.findByRole('heading', {
        level: 2,
        name: 'The Shattered Portal',
      }),
    ).toBeTruthy()
  })

  it('shows a safe error when sign-out fails', async () => {
    renderApp(
      {
        authenticated: true,
        signOutError: new AuthError('boom', 500, 'unexpected_failure'),
        progress: { ...baseProgress, unlocked_eras: ['2006-2016'] },
      },
      '/museum',
    )

    await screen.findByRole('heading', { level: 2, name: 'Le musée' })
    fireEvent.click(screen.getByRole('button', { name: 'Se déconnecter' }))

    expect(
      await screen.findByText('Déconnexion impossible. Réessayez.'),
    ).toBeTruthy()
  })

  it('falls back to the title when session restoration fails', async () => {
    renderApp({ getSessionError: true }, '/')

    expect(
      await screen.findByRole('heading', {
        level: 2,
        name: 'The Shattered Portal',
      }),
    ).toBeTruthy()
  })

  it('falls back to the title when the session request rejects', async () => {
    renderApp({ getSessionRejects: true }, '/')

    expect(
      await screen.findByRole('heading', {
        level: 2,
        name: 'The Shattered Portal',
      }),
    ).toBeTruthy()
  })

  it('shows the session-restoration state while it is pending', async () => {
    renderApp({ sessionPending: true }, '/')

    expect(
      await screen.findByText('Restauration de la session…'),
    ).toBeTruthy()
  })

  it('shows the restoration state on the login page too', async () => {
    renderApp({ sessionPending: true }, '/login')

    expect(
      await screen.findByText('Restauration de la session…'),
    ).toBeTruthy()
  })

  it('redirects an authenticated visitor away from the login page', async () => {
    renderApp({ authenticated: true }, '/login')

    expect(
      await screen.findByRole('heading', {
        level: 2,
        name: 'Bienvenue, Aria',
      }),
    ).toBeTruthy()
  })

  it('supports arrow-key navigation between the auth tabs', async () => {
    renderApp({}, '/login')

    const signInTab = await screen.findByRole('tab', { name: 'Connexion' })
    fireEvent.keyDown(signInTab, { key: 'ArrowRight' })

    expect(
      screen.getByRole('heading', { level: 2, name: 'Créer un compte' }),
    ).toBeTruthy()
    expect(screen.getByRole('tab', { name: 'Inscription' })).toHaveProperty(
      'tabIndex',
      0,
    )
  })

  it('validates the email, password and display name before submitting', async () => {
    renderApp({}, '/login')

    await screen.findByLabelText('Email')
    const form = screen.getByRole('button', { name: 'Se connecter' })
      .closest('form') as HTMLFormElement | null

    expect(form).not.toBeNull()
    fireEvent.submit(form as HTMLFormElement)
    expect(
      await screen.findByText('Renseignez votre adresse email.'),
    ).toBeTruthy()

    fireEvent.change(screen.getByLabelText('Email'), {
      target: { value: 'aria@example.com' },
    })
    fireEvent.change(screen.getByLabelText('Mot de passe'), {
      target: { value: '123' },
    })
    fireEvent.submit(form as HTMLFormElement)
    expect(
      await screen.findByText(
        'Le mot de passe doit contenir au moins 6 caractères.',
      ),
    ).toBeTruthy()

    openRegistration()
    fireEvent.change(screen.getByLabelText('Mot de passe'), {
      target: { value: 'secret1' },
    })
    fireEvent.submit(form as HTMLFormElement)
    expect(
      await screen.findByText('Choisissez un nom de joueur.'),
    ).toBeTruthy()

    fireEvent.click(screen.getByRole('tab', { name: 'Connexion' }))
    expect(
      screen.getByRole('heading', { level: 2, name: 'Connexion' }),
    ).toBeTruthy()
  })
})
