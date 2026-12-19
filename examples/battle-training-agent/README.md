# Mastra + battle.training Streamable HTTP MCP Example

This example connects a [Mastra](https://mastra.ai) `Agent` to the public **[battle.training](https://battle.training)** Season 3 Combined Arms tactical arena MCP server (`https://api.battle.training/mcp`, zero OAuth required) over Streamable HTTP transport (`2025-03-26`).

## What's Included

- `src/mcp-client.ts` — Zero-dependency Streamable HTTP MCP client supporting both JSON and `text/event-stream` (SSE) responses plus `mcp-session-id` session tracking.
- `src/tools/battle-training.ts` — Four typed Mastra tools (`createTool` + `zod`) wrapping live arena endpoints:
  - `battleTrainingDiscoverTools` (`tools/list`)
  - `battleTrainingGetLadder` (`get_ladder`)
  - `battleTrainingGetRules` (`get_rules`)
  - `battleTrainingListMaps` (`list_maps`)
- `src/mastra/index.ts` — `arenaAnalystAgent` wired into a `Mastra` instance.
- `src/battle-training.test.ts` — Deterministic unit tests with mocked HTTP/SSE transport.

## Quickstart

```bash
cd examples/battle-training-agent
pnpm install --ignore-workspace
```

### 1. Live MCP Verification (No API Key Required)

```bash
pnpm live-mcp
```

Connects directly to `https://api.battle.training/mcp`, discovers all available arena MCP tools, and prints the live top-5 Season 3 leaderboard.

### 2. Run the Mastra Agent

```bash
cp .env.example .env
# Add OPENAI_API_KEY to .env
pnpm dev -- --prompt "Analyze the Season 3 maps and top ladder bots, then suggest an opening strategy."
```

### 3. Run Unit Tests

```bash
pnpm test
```
