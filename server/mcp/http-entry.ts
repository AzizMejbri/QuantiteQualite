import { randomUUID } from 'node:crypto'
import { createServer, type RequestListener, type Server } from 'node:http'
import { pathToFileURL } from 'node:url'
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js'
import { getServerEnv, type ServerEnv } from '../env.js'
import { createGameServer } from './game-server.js'

const PATH = '/mcp'
const DEFAULT_MCP_PORT = 8787

type McpTransport = Pick<StreamableHTTPServerTransport, 'handleRequest'>
type McpHttpServerFactory = (listener: RequestListener) => Server

export interface StartMcpServerOptions {
  port?: number
  config?: ServerEnv
  transportFactory?: () => StreamableHTTPServerTransport
  httpServerFactory?: McpHttpServerFactory
}

/**
 * Routes MCP HTTP traffic to the streamable transport and answers every other
 * path with a bare 404.
 */
export function createMcpRequestListener(
  transport: McpTransport,
): RequestListener {
  return (request, response) => {
    if (request.url !== PATH) {
      response.writeHead(404).end()
      return
    }

    transport.handleRequest(request, response).catch((error: unknown) => {
      console.error('MCP request failed', error)
      if (!response.headersSent) {
        response.writeHead(500).end()
      }
    })
  }
}

export async function startMcpServer({
  port = Number(process.env.MCP_PORT ?? DEFAULT_MCP_PORT),
  config = getServerEnv(),
  transportFactory = () =>
    new StreamableHTTPServerTransport({
      sessionIdGenerator: () => randomUUID(),
    }),
  httpServerFactory = createServer,
}: StartMcpServerOptions = {}): Promise<Server> {
  const server = createGameServer(config)
  const transport = transportFactory()
  await server.connect(transport)

  const httpServer = httpServerFactory(createMcpRequestListener(transport))
  httpServer.listen(port)
  return httpServer
}

export async function main(options: StartMcpServerOptions = {}): Promise<Server> {
  return startMcpServer(options)
}

export function reportStartupFailure(error: unknown): void {
  console.error('MCP server failed to start', error)
  process.exitCode = 1
}

const invokedPath = process.argv[1]

if (invokedPath && import.meta.url === pathToFileURL(invokedPath).href) {
  main().catch(reportStartupFailure)
}
