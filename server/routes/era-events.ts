import { Router, type ErrorRequestHandler } from 'express'
import type { SupabaseClient } from '@supabase/supabase-js'
import { isEra, type Era } from '../../src/lib/era.js'
import { parseGameEventRows } from '../data/game-events.schema.js'
import type { ServerEnv } from '../env.js'
import { createUserScopedClient, type SupabaseClientFactory } from '../supabase.js'

const EVENT_COLUMNS =
  'id,title,description,era,is_good,year,narration,sprite_key,is_projected'

export function createEraEventsRouter(
  config: ServerEnv,
  clientFactory: SupabaseClientFactory = (token) =>
    createUserScopedClient(token, config),
) {
  const router = Router()

  router.get('/:era/events', (request, response, next) =>
    handleEraEvents(request, response, next, clientFactory),
  )

  return router
}

async function handleEraEvents(
  request: Parameters<ErrorRequestHandler>[1],
  response: Parameters<ErrorRequestHandler>[2],
  next: Parameters<ErrorRequestHandler>[3],
  clientFactory: SupabaseClientFactory,
): Promise<void> {
  const era = getEra(request.params.era)
  if (!era) {
    sendError(response, 400, 'invalid_era', 'Era is not supported.')
    return
  }

  const token = getBearerToken(request.get('authorization'))
  if (!token) {
    sendError(response, 401, 'unauthorized', 'A valid bearer token is required.')
    return
  }

  try {
    const client = clientFactory(token)
    if (!(await hasAuthenticatedUser(client, token))) {
      sendError(response, 401, 'unauthorized', 'A valid bearer token is required.')
      return
    }

    const events = await fetchEraEvents(client, era)
    response.status(200).json({ era, events })
  } catch (error) {
    next(error)
  }
}

function getEra(value: string | string[] | undefined): Era | null {
  return typeof value === 'string' && isEra(value) ? value : null
}

function getBearerToken(header: string | undefined): string | null {
  const match = /^Bearer ([^\s]+)$/i.exec(header ?? '')
  return match?.[1] ?? null
}

async function hasAuthenticatedUser(
  client: SupabaseClient,
  token: string,
): Promise<boolean> {
  const { data, error } = await client.auth.getUser(token)
  return !error && data.user !== null
}

async function fetchEraEvents(
  client: SupabaseClient,
  era: Era,
): Promise<ReturnType<typeof parseGameEventRows>> {
  const { data, error } = await client
    .from('game_events')
    .select(EVENT_COLUMNS)
    .eq('era', era)
    .order('year', { ascending: true })
    .order('id', { ascending: true })

  if (error) {
    throw error
  }

  return parseGameEventRows(era, data)
}

function sendError(
  response: Parameters<ErrorRequestHandler>[2],
  status: number,
  code: string,
  message: string,
): void {
  response.status(status).json({ error: { code, message } })
}
