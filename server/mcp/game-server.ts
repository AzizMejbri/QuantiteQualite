import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import type { SupabaseClient } from '@supabase/supabase-js'
import { ERAS } from '../../src/lib/era.js'
import {
  fetchGameProgress,
  fetchProfile,
  saveGameProgress,
  updateDisplayName,
} from '../../src/lib/persistence.js'
import { nextDestination } from '../../src/lib/progress.js'
import type { ServerEnv } from '../env.js'
import { createUserScopedClient, type SupabaseClientFactory } from '../supabase.js'

const accessTokenInput = { accessToken: z.string().min(1) }

function jsonResult(value: unknown) {
  return { content: [{ type: 'text' as const, text: JSON.stringify(value) }] }
}

async function requireUserId(
  client: SupabaseClient,
  accessToken: string,
): Promise<string> {
  const { data, error } = await client.auth.getUser(accessToken)

  if (error || !data.user) {
    throw new Error('Invalid or missing Supabase session.')
  }

  return data.user.id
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

export function createGameServer(
  config: ServerEnv,
  options: CreateGameServerOptions = {},
): McpServer {
  const clientFactory =
    options.clientFactory ?? ((token: string) => createUserScopedClient(token, config))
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
    'solve_portal_puzzle',
    {
      title: 'Solve the museum portal puzzle',
      description:
        "Mark the museum's shattered-portal puzzle as solved for the authenticated player, exactly as finishing the puzzle in the browser does.",
      inputSchema: accessTokenInput,
    },
    async ({ accessToken }) => {
      const { client, userId } = await authenticate(clientFactory, accessToken)
      const progress = await fetchGameProgress(client, userId)

      if (progress.completed) {
        throw new Error('The game is already completed; there is no puzzle to solve.')
      }
      if (progress.puzzle_solved) {
        throw new Error('The portal puzzle is already solved.')
      }

      return jsonResult(
        await saveGameProgress(client, userId, {
          current_era: 'museum',
          puzzle_solved: true,
          unlocked_eras: [...progress.unlocked_eras],
          completed: progress.completed,
          chips: progress.chips,
          wager_wins: progress.wager_wins,
          wager_attempts: progress.wager_attempts,
        }),
      )
    },
  )

  server.registerTool(
    'open_portal',
    {
      title: 'Open the portal to an era',
      description:
        'Step through the restored portal into an era, exactly as pressing "Ouvrir le portail" does in the browser. The era must be the one the portal currently leads to.',
      inputSchema: { ...accessTokenInput, era: z.enum(ERAS) },
    },
    async ({ accessToken, era }) => {
      const { client, userId } = await authenticate(clientFactory, accessToken)
      const progress = await fetchGameProgress(client, userId)
      const target = nextDestination(progress)

      if (!progress.puzzle_solved || progress.completed || target === null) {
        throw new Error('The portal is not open right now.')
      }
      if (era !== target) {
        throw new Error(`The portal currently leads to ${target}, not ${era}.`)
      }

      return jsonResult(
        await saveGameProgress(client, userId, {
          current_era: target,
          puzzle_solved: true,
          unlocked_eras: [...progress.unlocked_eras],
          completed: progress.completed,
          chips: progress.chips,
          wager_wins: progress.wager_wins,
          wager_attempts: progress.wager_attempts,
        }),
      )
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
