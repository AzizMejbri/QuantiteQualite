import { describe, expect, it } from 'vitest'
import { createFakeClient as createClient, FakeQuery } from '../../test/fakeSupabase'
import {
  fetchGameProgress,
  fetchProfile,
  saveGameProgress,
  updateDisplayName,
} from './persistence'
import type { Era, GameProgress, Profile } from '../types'

const USER_ID = '11111111-1111-4111-8111-111111111111'

const profile: Profile = {
  id: USER_ID,
  display_name: 'Aria',
  created_at: '2026-12-04T00:00:00Z',
  updated_at: '2026-12-04T00:00:00Z',
}

const progress: GameProgress = {
  user_id: USER_ID,
  current_era: 'intro',
  puzzle_solved: false,
  unlocked_eras: [],
  completed: false,
  chips: 100,
  wager_wins: 0,
  wager_attempts: 0,
  updated_at: '2026-12-04T00:00:00Z',
}

describe('fetchProfile', () => {
  it('selects the authenticated user profile', async () => {
    const { client, from } = createClient({
      profiles: [{ data: profile, error: null }],
    })

    await expect(fetchProfile(client, USER_ID)).resolves.toEqual(profile)
    expect(from).toHaveBeenCalledWith('profiles')
  })

  it('throws profile-load when the query fails', async () => {
    const { client } = createClient({
      profiles: [{ data: null, error: { message: 'boom' } }],
    })

    await expect(fetchProfile(client, USER_ID)).rejects.toMatchObject({
      code: 'profile-load',
    })
  })

  it('throws profile-missing when the row does not exist', async () => {
    const { client } = createClient({
      profiles: [{ data: null, error: null }],
    })

    await expect(fetchProfile(client, USER_ID)).rejects.toMatchObject({
      code: 'profile-missing',
    })
  })

  it('rejects a malformed row from the server', async () => {
    const { client } = createClient({
      profiles: [{ data: { ...profile, id: 'not-a-uuid' }, error: null }],
    })

    await expect(fetchProfile(client, USER_ID)).rejects.toMatchObject({
      code: 'invalid-response',
    })
  })
})

describe('updateDisplayName', () => {
  it('trims the name and updates the authenticated user row', async () => {
    const updated = { ...profile, display_name: 'Nova' }
    const { client, from } = createClient({
      profiles: [{ data: updated, error: null }],
    })

    await expect(
      updateDisplayName(client, USER_ID, '  Nova  '),
    ).resolves.toEqual(updated)
    expect(from).toHaveBeenCalledWith('profiles')

    const query = from.mock.results[0].value as FakeQuery
    expect(query.update).toHaveBeenCalledWith({ display_name: 'Nova' })
    expect(query.eq).toHaveBeenCalledWith('id', USER_ID)
  })

  it('rejects a blank name without calling Supabase', async () => {
    const { client, from } = createClient()

    await expect(
      updateDisplayName(client, USER_ID, '   '),
    ).rejects.toMatchObject({ code: 'profile-invalid' })
    expect(from).not.toHaveBeenCalled()
  })

  it('rejects a name longer than 50 characters', async () => {
    const { client, from } = createClient()

    await expect(
      updateDisplayName(client, USER_ID, 'a'.repeat(51)),
    ).rejects.toMatchObject({ code: 'profile-invalid' })
    expect(from).not.toHaveBeenCalled()
  })

  it('throws profile-update when the update fails', async () => {
    const { client } = createClient({
      profiles: [{ data: null, error: { message: 'denied' } }],
    })

    await expect(
      updateDisplayName(client, USER_ID, 'Nova'),
    ).rejects.toMatchObject({ code: 'profile-update' })
  })
})

describe('fetchGameProgress', () => {
  it('returns the existing progress row', async () => {
    const { client } = createClient({
      game_progress: [{ data: progress, error: null }],
    })

    await expect(fetchGameProgress(client, USER_ID)).resolves.toEqual(progress)
  })

  it('creates the initial row when none exists', async () => {
    const { client, from } = createClient({
      game_progress: [
        { data: null, error: null },
        { data: progress, error: null },
      ],
    })

    await expect(fetchGameProgress(client, USER_ID)).resolves.toEqual(progress)

    const query = from.mock.results[0].value as FakeQuery
    expect(query.insert).toHaveBeenCalledWith({ user_id: USER_ID })
  })

  it('throws progress-load when the select fails', async () => {
    const { client } = createClient({
      game_progress: [{ data: null, error: { message: 'boom' } }],
    })

    await expect(fetchGameProgress(client, USER_ID)).rejects.toMatchObject({
      code: 'progress-load',
    })
  })

  it('throws progress-create when the initial insert fails', async () => {
    const { client } = createClient({
      game_progress: [
        { data: null, error: null },
        { data: null, error: { message: 'denied' } },
      ],
    })

    await expect(fetchGameProgress(client, USER_ID)).rejects.toMatchObject({
      code: 'progress-create',
    })
  })

  it('rejects an unknown era in the stored row', async () => {
    const { client } = createClient({
      game_progress: [
        {
          data: { ...progress, unlocked_eras: ['1996-2006'] },
          error: null,
        },
      ],
    })

    await expect(fetchGameProgress(client, USER_ID)).rejects.toMatchObject({
      code: 'invalid-response',
    })
  })
})

describe('saveGameProgress', () => {
  const update = {
    current_era: 'museum' as const,
    puzzle_solved: true,
    unlocked_eras: ['2006-2016'] as Era[],
    completed: false,
    chips: 100,
    wager_wins: 0,
    wager_attempts: 0,
  }

  it('upserts on the authenticated user id', async () => {
    const saved = { ...progress, ...update }
    const { client, from } = createClient({
      game_progress: [{ data: saved, error: null }],
    })

    await expect(
      saveGameProgress(client, USER_ID, update),
    ).resolves.toEqual(saved)

    const query = from.mock.results[0].value as FakeQuery
    expect(query.upsert).toHaveBeenCalledWith(
      { user_id: USER_ID, ...update },
      { onConflict: 'user_id' },
    )
  })

  it('throws progress-save when the upsert fails', async () => {
    const { client } = createClient({
      game_progress: [{ data: null, error: { message: 'denied' } }],
    })

    await expect(
      saveGameProgress(client, USER_ID, update),
    ).rejects.toMatchObject({ code: 'progress-save' })
  })

  it('rejects a malformed saved row', async () => {
    const { client } = createClient({
      game_progress: [
        { data: { ...progress, completed: 'yes' }, error: null },
      ],
    })

    await expect(
      saveGameProgress(client, USER_ID, update),
    ).rejects.toMatchObject({ code: 'invalid-response' })
  })
})
