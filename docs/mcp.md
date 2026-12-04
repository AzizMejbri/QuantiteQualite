# MCP Contract — AI Models as Players

This document defines the Model Context Protocol (MCP) server for this project.

**MCP's role here is to let an AI model play the game as a user — not to feed
a backend narrator.** There is no AI narrator chat feature in this contract.
An MCP client (an LLM agent, e.g. Claude or another assistant) connects,
authenticates as a real player, and drives the same game loop a human drives
through the browser: browse unlocked eras, read curated events, submit a
sort/puzzle answer, save progress. It has no special privileges over a human
player and no bypass of Supabase Row Level Security (RLS).

This complements [`api.md`](./api.md), which remains the contract for the
browser frontend. The browser and an MCP-connected AI model are two different
clients of the same player-facing rules; neither is privileged over the
other.

```
AI model (MCP client) ──MCP tool calls──▶ MCP server ──Supabase (as the authenticated player)──▶ profiles / game_progress
Browser (human)       ──Supabase JS client, same RLS───────────────────────────────────────────▶
```

- **Transport:** Streamable HTTP (`StreamableHTTPServerTransport`). The server must be reachable by an external MCP client over the network — it is not an in-process/browser-internal tool like the previous narrator-facing design.
- **Requester:** any MCP client, authenticated as a specific player.
- **Auth:** every tool call carries a Supabase access token for a real player account (human or agent-owned). The MCP server validates it with `supabase.auth.getUser(token)` on every call; there is no unauthenticated tool.
- **Authorization:** identical to the browser's RLS — a caller can only read/write rows where `auth.uid()` matches. The MCP server must never use a service-role key to act on another user's behalf.
- **Persistence:** reads/writes go through the same `profiles` / `game_progress` tables the frontend uses (see `api.md` §5–6). The MCP server is not a second source of truth.

## 1. Why this exists

Enabling an AI model to play means the game is exercisable end-to-end by an
agent: for demos, for automated playtesting, and potentially for an in-game
"AI opponent/companion" that progresses through eras under its own account.
It is explicitly **not** about grounding a chatbot's prose in facts — that
narrator concept from the previous version of this spec is dropped.

## 2. Tool contract

All tools require a valid `Authorization: Bearer <Supabase access token>` on
the MCP request/session. A tool call with a missing or invalid token returns
an MCP tool error, never a crash, and never falls back to an unauthenticated
or service-role path.

### `get_profile`

Returns the authenticated player's own profile. No input.

**Output**

```json
{ "id": "…", "display_name": "…", "created_at": "…", "updated_at": "…" }
```

### `get_progress`

Returns the authenticated player's own game progress. No input.

**Output** (matches `GameProgress` from `src/types`)

```json
{
  "user_id": "…",
  "current_era": "2016-2026",
  "puzzle_solved": false,
  "unlocked_eras": ["2006-2016"],
  "completed": false,
  "updated_at": "…"
}
```

### `list_era_events`

Returns the curated events for one era, for the player to sort. Does **not**
include `isGood` — that would hand the AI model the answer. An era that is
not yet unlocked for this player is rejected, same rule the browser enforces.

**Input**

| Field | Type | Required | Rules |
| --- | --- | --- | --- |
| `era` | `Era` | yes | One of `2006-2016`, `2016-2026`, `2026-2036`, `2036-2046`; must be in the caller's own `unlocked_eras` |

**Output**

```json
{
  "era": "2016-2026",
  "events": [
    { "id": "evt-2016-2026-01", "title": "…", "description": "…" }
  ]
}
```

### `submit_era_sort`

Submits the player's good/bad classification for every event of an era.
The server (not the client) holds the curated `isGood` answers and scores
the submission. On a fully correct sort, it marks `puzzle_solved` and, if
this is the player's current era, unlocks the next era — the same
transition the browser's puzzle UI would trigger.

**Input**

| Field | Type | Required | Rules |
| --- | --- | --- | --- |
| `era` | `Era` | yes | Must be in the caller's own `unlocked_eras` |
| `answers` | `{ eventId: string; isGood: boolean }[]` | yes | Must cover every event id for that era exactly once |

**Output**

```json
{
  "era": "2016-2026",
  "correctCount": 3,
  "totalCount": 3,
  "puzzleSolved": true,
  "unlockedEra": "2026-2036"
}
```

**Rules**

- Reject a submission with missing, duplicate, or unknown event ids — MCP tool error, not a crash.
- Never trust an `isGood` value echoed back by the client as if it were the curated answer; always compare against server-side curated data.
- Writing the result goes through `saveGameProgress` (see `api.md` §6) under the caller's own `user_id`; never accept a `user_id` argument.

### `save_display_name`

Thin wrapper over the same rule the browser follows: a player may update
only their own `display_name`, 1–50 characters (see `api.md` §5,
`DISPLAY_NAME_MAX_LENGTH`).

**Input**

| Field | Type | Required | Rules |
| --- | --- | --- | --- |
| `displayName` | `string` | yes | 1–50 characters after trim |

**Output:** the updated `Profile`.

## 3. Data source

Curated events and their `isGood` answers live in server-side JSON, exactly
as before — the AI model must never be able to read or infer the answer
ahead of `submit_era_sort` scoring it.

`server/data/era-facts.json`, keyed by the four `Era` values, each entry
`{ id, title, description, isGood }`. Validate the whole file with a Zod
schema at server startup; fail loudly on malformed data. No user data,
tokens, or secrets in this file.

`list_era_events` strips `isGood` before returning events to the client;
`submit_era_sort` is the only place that reads it.

## 4. Implementation with `@modelcontextprotocol/sdk`

The dependency is already installed (`@modelcontextprotocol/sdk@^1.32.2`).
Use the high-level `McpServer` API with `registerTool` per tool, and
`StreamableHTTPServerTransport` (not `InMemoryTransport` — there is no
in-process caller to link to; the AI model is an external process).

Each tool handler must, in order:

1. Extract the bearer token from the request/session.
2. Call `supabase.auth.getUser(token)`; on failure, return an MCP tool error.
3. Run the Supabase query/mutation using a client scoped to that user's
   token (so Postgres RLS applies exactly as it does for the browser) —
   never the service-role key.
4. Validate input and output with Zod before returning.

## 5. What to implement — checklist

Nothing below is implemented yet; the previous narrator-facing
implementation has been removed.

MCP server:

- [ ] `server/data/era-facts.json` — curated events + `isGood` answers, keyed by era.
- [ ] Zod schema for the dataset; validate at startup, fail loudly.
- [ ] `server/mcp/game-server.ts` — `McpServer` + `registerTool` for `get_profile`, `get_progress`, `list_era_events`, `submit_era_sort`, `save_display_name`.
- [ ] `server/mcp/http-entry.ts` — `StreamableHTTPServerTransport` entry point; this is how an external AI client actually connects.
- [ ] Per-call Supabase token validation; a user-scoped Supabase client per call (no service-role key).
- [ ] Runtime validation of every tool's input and output.

Tests:

- [ ] Each tool rejects a missing/invalid token.
- [ ] `list_era_events` rejects an era the caller hasn't unlocked; never includes `isGood`.
- [ ] `submit_era_sort` rejects malformed/incomplete/duplicate answers.
- [ ] `submit_era_sort` scores against curated data, not client-echoed values; unlocks the next era only on a fully correct sort.
- [ ] `save_display_name` enforces the same length rule as the browser path.
- [ ] A caller cannot read or write another user's profile/progress (RLS still applies).

Packaging:

- [ ] Add server scripts to `package.json` (**requires explicit user approval** per `AGENTS.md` §3).
- [ ] Add `server/**` to the file ownership list in `AGENTS.md` once the server exists (**ask first** — `AGENTS.md` is the operating contract, not a file to edit silently).
- [ ] No frontend code should import MCP server internals; the browser keeps using `@supabase/supabase-js` directly per `api.md`.

## 6. Security rules

- Every tool call must carry and validate a real Supabase access token. No tool is reachable without one.
- Never use `SUPABASE_SECRET_KEY` / `SUPABASE_SERVICE_ROLE_KEY` to act as a user; always scope the Supabase client to the caller's own token so RLS applies.
- Never let an AI client set another user's `user_id`, `display_name`, or progress.
- Never return `isGood` from `list_era_events`; only `submit_era_sort`'s scoring step may read it.
- Validate every input at runtime; TypeScript types do not validate network data.
- Return generic errors to clients; log details server-side without secrets.
- If the server is exposed publicly, rate-limit per authenticated user, same as any other player-facing endpoint would need.

## 7. Current status

| Item | Status |
| --- | --- |
| SDK dependency | Installed (`@modelcontextprotocol/sdk@^1.32.2`) |
| MCP server code | Not implemented (previous narrator-facing version removed) |
| Curated era-events data | Not implemented |
| Streamable HTTP entry point | Not implemented |
| AI-narrator chat feature | Dropped — out of scope for this contract |
