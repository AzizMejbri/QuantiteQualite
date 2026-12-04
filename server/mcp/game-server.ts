import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import type { SupabaseClient } from '@supabase/supabase-js'
import { ERAS } from '../../src/lib/era.js'
import type { Era } from '../../src/lib/era.js'
import {
  fetchGameProgress,
  fetchProfile,
  saveGameProgress,
  updateDisplayName,
} from '../../src/lib/persistence.js'
import { getFactsForEra } from '../data/era-facts.js'
import {
  createUserScopedClient,
  requireUserId,
  type SupabaseClientFactory,
} from './supabase.js'

const accessTokenInput = { accessToken: z.string().min(1) }

function jsonResult(value: unknown) {
  return { content: [{ type: 'text' as const, text: JSON.stringify(value) }] }
}

async function authenticate(
  clientFactory: SupabaseClientFactory,
  accessToken: string,
): Promise<{ client: SupabaseClient; userId: string }> {
  const client = clientFactory(accessToken)
  const userId = await requireUserId(client, accessToken)
  return { client, userId }
}

export interface CreateGameServerOptions {
  clientFactory?: SupabaseClientFactory
}

export function createGameServer(options: CreateGameServerOptions = {}): McpServer {
  const clientFactory = options.clientFactory ?? createUserScopedClient
  const server = new McpServer({ name: 'game', version: '1.0.0' })

  server.registerTool(
    'get_profile',
    {
      title: 'Get my profile',
      description: "Return the authenticated player's own profile.",
      inputSchema: accessTokenInput,
    },
    async ({ accessToken }) => {
      const { client, userId } = await authenticate(clientFactory, accessToken)
      return jsonResult(await fetchProfile(client, userId))
    },
  )

  server.registerTool(
    'get_progress',
    {
      title: 'Get my progress',
      description: "Return the authenticated player's own game progress.",
      inputSchema: accessTokenInput,
    },
    async ({ accessToken }) => {
      const { client, userId } = await authenticate(clientFactory, accessToken)
      return jsonResult(await fetchGameProgress(client, userId))
    },
  )

  server.registerTool(
    'list_era_events',
    {
      title: 'List era events',
      description:
        'Return the curated events for one of the caller\'s unlocked eras, without the sort answer.',
      inputSchema: { ...accessTokenInput, era: z.enum(ERAS) },
    },
    async ({ accessToken, era }) => {
      const { client, userId } = await authenticate(clientFactory, accessToken)
      const progress = await fetchGameProgress(client, userId)

      if (!progress.unlocked_eras.includes(era)) {
        throw new Error(`Era ${era} is not unlocked for this player.`)
      }

      const events = getFactsForEra(era).map(({ id, title, description }) => ({
        id,
        title,
        description,
      }))

      return jsonResult({ era, events })
    },
  )

  server.registerTool(
    'submit_era_sort',
    {
      title: 'Submit an era sort',
      description:
        "Submit the player's good/bad classification for every event of their active era.",
      inputSchema: {
        ...accessTokenInput,
        era: z.enum(ERAS),
        answers: z.array(
          z.object({ eventId: z.string().min(1), isGood: z.boolean() }),
        ),
      },
    },
    async ({ accessToken, era, answers }) => {
      const { client, userId } = await authenticate(clientFactory, accessToken)
      const progress = await fetchGameProgress(client, userId)

      if (era !== progress.current_era) {
        throw new Error(`Era ${era} is not the player's active era.`)
      }

      const facts = getFactsForEra(era)
      if (facts.length === 0) {
        throw new Error(`Era ${era} has no curated events to sort.`)
      }

      const expectedIds = new Set(facts.map((fact) => fact.id))
      const seenIds = new Set<string>()
      for (const answer of answers) {
        if (!expectedIds.has(answer.eventId) || seenIds.has(answer.eventId)) {
          throw new Error(
            'submit_era_sort answers must cover every event id exactly once.',
          )
        }
        seenIds.add(answer.eventId)
      }
      if (seenIds.size !== expectedIds.size) {
        throw new Error(
          'submit_era_sort answers must cover every event id exactly once.',
        )
      }

      const answerById = new Map(answers.map((answer) => [answer.eventId, answer.isGood]))
      const correctCount = facts.filter(
        (fact) => answerById.get(fact.id) === fact.isGood,
      ).length
      const puzzleSolved = correctCount === facts.length

      let unlockedEra: Era | null = null
      if (puzzleSolved) {
        const nextEra = ERAS[ERAS.indexOf(era) + 1] as Era | undefined
        unlockedEra = nextEra ?? null
        const unlockedEras =
          nextEra && !progress.unlocked_eras.includes(nextEra)
            ? [...progress.unlocked_eras, nextEra]
            : progress.unlocked_eras

        await saveGameProgress(client, userId, {
          current_era: progress.current_era,
          puzzle_solved: true,
          unlocked_eras: unlockedEras,
          completed: progress.completed || !nextEra,
          chips: progress.chips,
          wager_wins: progress.wager_wins,
          wager_attempts: progress.wager_attempts,
        })
      }

      return jsonResult({
        era,
        correctCount,
        totalCount: facts.length,
        puzzleSolved,
        unlockedEra,
      })
    },
  )

  server.registerTool(
    'save_display_name',
    {
      title: 'Save my display name',
      description: "Update the authenticated player's own display name.",
      inputSchema: { ...accessTokenInput, displayName: z.string() },
    },
    async ({ accessToken, displayName }) => {
      const { client, userId } = await authenticate(clientFactory, accessToken)
      return jsonResult(await updateDisplayName(client, userId, displayName))
    },
  )

  return server
}
