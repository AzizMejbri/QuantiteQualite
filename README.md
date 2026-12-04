# The Shattered Portal

A pixel-art puzzle-adventure built with React, Vite, Supabase, and Express. See `ARCHITECTURE.md` for the full design.

## Running it locally

```bash
npm ci
npm run dev          # Vite dev server (the game itself)
npm run dev:server   # Express API (health check + GET /api/eras/:era/events; see server/app.ts)
```

Copy `.env.example` → `.env.local` for the client, and `server/.env.example` → `server/.env` for the server, filling in your Supabase project's URL and public anon key in both.

## Connecting an MCP client to the game

`server/mcp/` is a [Model Context Protocol](https://modelcontextprotocol.io) server that lets an AI model **play the game as a real user**, not as a narrator or a side demo. It authenticates every tool call with a real Supabase access token and drives the exact same milestones the browser does — there is no separate "AI mode" of the game.

Start it:

```bash
CLIENT_ORIGIN=http://localhost:5173 \
SUPABASE_URL=https://your-project-ref.supabase.co \
SUPABASE_ANON_KEY=sb_publishable_your_key_here \
npx tsx server/mcp/http-entry.ts
```

(`CLIENT_ORIGIN`/`PORT` are required by the shared server env loader even though the MCP transport itself doesn't use CORS — any value works here.)

It listens on `http://localhost:8787/mcp` (override with `MCP_PORT`) using the Streamable HTTP transport.

### Claude Desktop / Cursor config

```json
{
  "mcpServers": {
    "shattered-portal": {
      "url": "http://localhost:8787/mcp"
    }
  }
}
```

The MCP transport itself doesn't carry a login flow — each tool call takes the player's own Supabase access token (get one via `supabase.auth.signInWithPassword` or by inspecting the token your browser session already holds). An MCP client/agent is expected to sign in as a real player, same as a human.

### Tools

| Tool | What it does | Why an AI agent calls it |
| --- | --- | --- |
| `get_profile` | Returns the caller's own `profiles` row. | Check who it's signed in as. |
| `get_progress` | Returns the caller's own `game_progress` row (current era, unlocked eras, puzzle state). | Decide what to do next. |
| `solve_portal_puzzle` | Marks the museum's shattered-portal puzzle solved. | Progress past the museum, exactly like finishing the puzzle in the browser. |
| `open_portal` | Steps through the restored portal into an era. | Advance into the game's content, exactly like pressing "Ouvrir le portail." |
| `save_display_name` | Updates the caller's own display name. | Personalize the player's identity. |

Every tool validates the bearer token with Supabase before doing anything, and every Supabase query runs scoped to that token — RLS applies to an AI caller exactly as it does to the browser. No tool accepts a `user_id`; identity always comes from the validated token.

### Known gap

Era content (the curated events for a given era) is available over plain REST at `GET /api/eras/:era/events` (see `server/routes/era-events.ts`), not through MCP — there's no MCP tool for era content itself, only the museum/portal progression milestones above. An AI agent that wants to read event content calls the REST endpoint directly with the same Supabase bearer token.
