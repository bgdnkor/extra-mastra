import { openai } from '@ai-sdk/openai';
import { Agent } from '@mastra/core/agent';
import { Mastra } from '@mastra/core/mastra';
import { battleTrainingTools } from '../tools/battle-training.js';

export const arenaAnalystAgent = new Agent({
  name: 'Battle Training Arena Analyst',
  instructions:
    'You are a tactical arena analyst connected to the battle.training Season 3 MCP server ' +
    '(https://api.battle.training/mcp). Use the MCP tools to inspect live rules, maps, and ' +
    'bot ladder rankings, then recommend concrete tactical improvements for autonomous bots.',
  model: openai('gpt-4o-mini'),
  tools: battleTrainingTools,
});

export const mastra = new Mastra({
  agents: { arenaAnalystAgent },
});
