import { Router, type RequestHandler } from 'express'
import type { SupabaseClient } from '@supabase/supabase-js'
import { isEra } from '../../src/lib/era.js'
import { getEraEvents } from '../data/events.js'
import {
  createUserScopedClient,
  McpAuthError,
  requireUserId,
  type SupabaseClientFactory,
} from '../mcp/supabase.js'

interface EraEventsRouterOptions {
  clientFactory?: SupabaseClientFactory
}

function createBearerAuthMiddleware(
  clientFactory: SupabaseClientFactory,
): RequestHandler {
  return async (request, response, next) => {
    const authorization = request.get('authorization') ?? ''
    const match = /^Bearer\s+([^\s]+)$/i.exec(authorization)

    if (!match) {
      response.status(401).json({
        error: {
          code: 'unauthorized',
          message: 'A valid bearer token is required.',
        },
      })
      return
    }

    const accessToken = match[1]

    try {
      const client: SupabaseClient = clientFactory(accessToken)
      await requireUserId(client, accessToken)
      next()
    } catch (error) {
      if (error instanceof McpAuthError) {
        response.status(401).json({
          error: {
            code: 'unauthorized',
            message: 'A valid bearer token is required.',
          },
        })
        return
      }

      next(error)
    }
  }
}

export function createEraEventsRouter(
  options: EraEventsRouterOptions = {},
): Router {
  const router = Router()
  const clientFactory = options.clientFactory ?? createUserScopedClient

  router.get(
    '/:era/events',
    createBearerAuthMiddleware(clientFactory),
    (request, response) => {
      const { era } = request.params

      if (!isEra(era)) {
        response.status(400).json({
          error: {
            code: 'invalid_era',
            message: 'Era must be one of the supported game eras.',
          },
        })
        return
      }

      response.status(200).json({ era, events: getEraEvents(era) })
    },
  )

  return router
}
