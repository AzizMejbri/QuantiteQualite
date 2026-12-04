import { randomUUID } from 'node:crypto'
import { createServer } from 'node:http'
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js'
import { getServerEnv } from '../env.js'
import { createGameServer } from './game-server.js'

const PATH = '/mcp'
const MCP_PORT = Number(process.env.MCP_PORT ?? 8787)

async function main(): Promise<void> {
  const config = getServerEnv()
  const server = createGameServer(config)
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: () => randomUUID(),
  })
  await server.connect(transport)

  const httpServer = createServer((req, res) => {
    if (req.url !== PATH) {
      res.writeHead(404).end()
      return
    }

    transport.handleRequest(req, res).catch((error: unknown) => {
      console.error('MCP request failed', error)
      if (!res.headersSent) {
        res.writeHead(500).end()
      }
    })
  })

  httpServer.listen(MCP_PORT)
}

main().catch((error: unknown) => {
  console.error('MCP server failed to start', error)
  process.exitCode = 1
})
