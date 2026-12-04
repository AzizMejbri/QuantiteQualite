import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import type { Era } from '../../src/lib/era.js'
import type { HistoricalEvent } from '../../src/types/index.js'
import { eraFactsToolResultSchema } from '../data/era-facts.schema.js'
import { createEraFactsServer } from './era-facts-server.js'

let clientPromise: Promise<Client> | undefined

async function getClient(): Promise<Client> {
  if (!clientPromise) {
    clientPromise = (async () => {
      const server = createEraFactsServer()
      const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair()
      await server.connect(serverTransport)
      const client = new Client({ name: 'narrator', version: '1.0.0' })
      await client.connect(clientTransport)
      return client
    })()
  }
  return clientPromise
}

export async function getEraFacts(era: Era): Promise<HistoricalEvent[]> {
  const client = await getClient()
  const result = await client.callTool({ name: 'get_era_facts', arguments: { era } })

  const [block] = Array.isArray(result.content) ? result.content : []
  if (!block || block.type !== 'text') {
    throw new Error('get_era_facts returned no text content')
  }

  return eraFactsToolResultSchema.parse(JSON.parse(block.text)).facts
}
