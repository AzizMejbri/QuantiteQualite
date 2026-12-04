import cors from 'cors'
import express, {
  type ErrorRequestHandler,
  type RequestHandler,
} from 'express'
import type { ServerEnv } from './env.js'
import { createChatRouter, type ChatStreamFactory } from './routes/chat.js'
import { createEraEventsRouter } from './routes/era-events.js'
import type { SupabaseClientFactory } from './supabase.js'

const REQUEST_BODY_LIMIT = '16kb'

export interface CreateAppOptions {
  clientFactory?: SupabaseClientFactory
  chatStreamFactory?: ChatStreamFactory
}

interface ApiError {
  status: number
  code: string
  message: string
}

export function createApp(
  config: ServerEnv,
  options: CreateAppOptions = {},
) {
  const app = express()

  app.disable('x-powered-by')
  app.use(createCorsMiddleware(config.clientOrigin))
  app.use(express.json({ limit: REQUEST_BODY_LIMIT }))
  app.get('/health', healthHandler)
  app.use(
    '/api/chat',
    createChatRouter(config, options.clientFactory, options.chatStreamFactory),
  )
  app.use('/api/eras', createEraEventsRouter(config, options.clientFactory))
  app.use(notFoundHandler)
  app.use(apiErrorHandler)
  return app
}

function createCorsMiddleware(clientOrigin: string) {
  return cors({
    origin: (origin, callback) => {
      callback(null, origin === clientOrigin)
    },
  })
}

const healthHandler: RequestHandler = (_request, response) => {
  response.status(200).json({ status: 'ok' })
}

const notFoundHandler: RequestHandler = (_request, response) => {
  response.status(404).json({
    error: { code: 'not_found', message: 'Route not found.' },
  })
}

const apiErrorHandler: ErrorRequestHandler = (
  error: unknown,
  _request,
  response,
  _next,
) => {
  const clientError = getClientError(error)

  if (clientError) {
    response.status(clientError.status).json({
      error: { code: clientError.code, message: clientError.message },
    })
    return
  }

  console.error('Unhandled API error', error)
  response.status(500).json({
    error: { code: 'internal_error', message: 'Internal server error.' },
  })
}

function getClientError(error: unknown): ApiError | null {
  if (hasErrorType(error, 'entity.parse.failed')) {
    return {
      status: 400,
      code: 'malformed_json',
      message: 'Request body must contain valid JSON.',
    }
  }

  if (hasErrorType(error, 'entity.too.large')) {
    return {
      status: 413,
      code: 'payload_too_large',
      message: 'Request body exceeds the allowed size.',
    }
  }

  return null
}

function hasErrorType(error: unknown, expectedType: string): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'type' in error &&
    error.type === expectedType
  )
}
