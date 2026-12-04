import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import { ERAS } from '../../src/lib/era.js'
import { getFactsForEra } from '../data/era-facts.js'

export function createEraFactsServer(): McpServer {
  const server = new McpServer({ name: 'era-facts', version: '1.0.0' })

  server.registerTool(
    'get_era_facts',
    {
      title: 'Get curated era facts',
      description: 'Return the curated historical events for one game era.',
      inputSchema: { era: z.enum(ERAS) },
    },
    async ({ era }) => {
      const facts = getFactsForEra(era).map((fact) => ({ ...fact, era }))
      return {
        content: [{ type: 'text' as const, text: JSON.stringify({ era, facts }) }],
      }
    },
  )

  return server
}
