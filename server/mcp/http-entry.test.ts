import type { IncomingMessage, RequestListener, Server, ServerResponse } from 'node:http'
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ServerEnv } from '../env.js'
import {
  createMcpRequestListener,
  main,
  reportStartupFailure,
  startMcpServer,
} from './http-entry.js'

const config: ServerEnv = {
  port: 3000,
  clientOrigin: 'http://localhost:5173',
  supabaseUrl: 'https://example.supabase.co',
  supabaseAnonKey: 'anon-key',
  openAiModel: 'gpt-4o-mini',
}

interface FakeResponse {
  headersSent: boolean
  writeHead: ReturnType<typeof vi.fn>
  end: ReturnType<typeof vi.fn>
}

function makeResponse(headersSent = false): FakeResponse {
  const response = {
    headersSent,
    writeHead: vi.fn(),
    end: vi.fn(),
  } as FakeResponse
  response.writeHead.mockReturnValue(response)
  response.end.mockReturnValue(response)
  return response
}

function makeRequest(url: string): IncomingMessage {
  return { url } as IncomingMessage
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('createMcpRequestListener', () => {
  it('answers non-MCP paths with a 404 without touching the transport', () => {
    const transport = { handleRequest: vi.fn() }
    const response = makeResponse()

    createMcpRequestListener(transport)(
      makeRequest('/health'),
      response as unknown as ServerResponse,
    )

    expect(response.writeHead).toHaveBeenCalledWith(404)
    expect(response.end).toHaveBeenCalled()
    expect(transport.handleRequest).not.toHaveBeenCalled()
  })

  it('delegates MCP paths to the streamable transport', () => {
    const transport = { handleRequest: vi.fn().mockResolvedValue(undefined) }
    const request = makeRequest('/mcp')
    const response = makeResponse()

    createMcpRequestListener(transport)(
      request,
      response as unknown as ServerResponse,
    )

    expect(transport.handleRequest).toHaveBeenCalledWith(request, response)
  })

  it('logs and answers 500 when the transport fails', async () => {
    const error = new Error('transport exploded')
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const transport = { handleRequest: vi.fn().mockRejectedValue(error) }
    const response = makeResponse()

    createMcpRequestListener(transport)(
      makeRequest('/mcp'),
      response as unknown as ServerResponse,
    )

    await vi.waitFor(() => expect(response.writeHead).toHaveBeenCalledWith(500))
    expect(consoleError).toHaveBeenCalledWith('MCP request failed', error)
  })

  it('does not rewrite headers when the response already started', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const transport = { handleRequest: vi.fn().mockRejectedValue(new Error('late')) }
    const response = makeResponse(true)

    createMcpRequestListener(transport)(
      makeRequest('/mcp'),
      response as unknown as ServerResponse,
    )

    await vi.waitFor(() => expect(consoleError).toHaveBeenCalled())
    expect(response.writeHead).not.toHaveBeenCalled()
  })
})

describe('startMcpServer', () => {
  it('connects the game server and listens on the requested port', async () => {
    const listen = vi.fn()
    const httpServer = { listen } as unknown as Server
    const httpServerFactory = vi.fn((_listener: RequestListener) => httpServer)
    const transportFactory = vi.fn(
      () =>
        new StreamableHTTPServerTransport({
          sessionIdGenerator: () => 'session-id',
        }),
    )

    const result = await startMcpServer({
      port: 9090,
      config,
      transportFactory,
      httpServerFactory,
    })

    expect(result).toBe(httpServer)
    expect(transportFactory).toHaveBeenCalledTimes(1)
    expect(httpServerFactory).toHaveBeenCalledTimes(1)
    expect(listen).toHaveBeenCalledWith(9090)
  })
})

describe('main / reportStartupFailure', () => {
  it('main forwards its options to the server starter', async () => {
    const listen = vi.fn()
    const httpServer = { listen } as unknown as Server
    const httpServerFactory = vi.fn((_listener: RequestListener) => httpServer)

    const result = await main({
      port: 9191,
      config,
      transportFactory: () =>
        new StreamableHTTPServerTransport({
          sessionIdGenerator: () => 'session-id',
        }),
      httpServerFactory,
    })

    expect(result).toBe(httpServer)
    expect(listen).toHaveBeenCalledWith(9191)
  })

  it('logs the startup failure and marks the process as failed', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const previousExitCode = process.exitCode

    reportStartupFailure(new Error('boom'))

    expect(consoleError).toHaveBeenCalledWith(
      'MCP server failed to start',
      expect.any(Error),
    )
    expect(process.exitCode).toBe(1)

    process.exitCode = previousExitCode
  })
})
