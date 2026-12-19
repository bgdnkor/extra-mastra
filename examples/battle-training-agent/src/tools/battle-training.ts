import { createTool } from '@mastra/core/tools';
import { z } from 'zod';
import { BattleTrainingMcpClient, extractTextContent } from '../mcp-client.js';

const sharedClient = new BattleTrainingMcpClient();

export const battleTrainingDiscoverTools = createTool({
  id: 'battle-training-discover-tools',
  description: 'Discover available MCP tools exposed by the battle.training Season 3 arena server.',
  inputSchema: z.object({}),
  outputSchema: z.object({
    endpoint: z.string(),
    toolCount: z.number(),
    tools: z.array(
      z.object({
        name: z.string(),
        description: z.string(),
      }),
    ),
  }),
  execute: async () => {
    const tools = await sharedClient.listTools();
    return {
      endpoint: sharedClient.endpoint,
      toolCount: tools.length,
      tools: tools.map((t) => ({
        name: t.name,
        description: t.description ?? '',
      })),
    };
  },
});

export const battleTrainingGetLadder = createTool({
  id: 'battle-training-get-ladder',
  description: 'Fetch the live Season 3 bot leaderboard from battle.training via MCP.',
  inputSchema: z.object({
    limit: z.number().int().min(1).max(50).optional().default(10),
  }),
  outputSchema: z.object({
    summary: z.string(),
  }),
  execute: async ({ context }) => {
    const limit = context?.limit ?? 10;
    const raw = await sharedClient.callTool('get_ladder', { limit });
    return { summary: extractTextContent(raw) };
  },
});

export const battleTrainingGetRules = createTool({
  id: 'battle-training-get-rules',
  description: 'Fetch the official Season 3 Combined Arms ruleset and scoring mechanics from battle.training.',
  inputSchema: z.object({}),
  outputSchema: z.object({
    rules: z.string(),
  }),
  execute: async () => {
    const raw = await sharedClient.callTool('get_rules', {});
    return { rules: extractTextContent(raw) };
  },
});

export const battleTrainingListMaps = createTool({
  id: 'battle-training-list-maps',
  description: 'List the tactical maps available in the battle.training Season 3 arena.',
  inputSchema: z.object({}),
  outputSchema: z.object({
    maps: z.string(),
  }),
  execute: async () => {
    const raw = await sharedClient.callTool('list_maps', {});
    return { maps: extractTextContent(raw) };
  },
});

export const battleTrainingTools = {
  battleTrainingDiscoverTools,
  battleTrainingGetLadder,
  battleTrainingGetRules,
  battleTrainingListMaps,
};
