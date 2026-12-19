import { BattleTrainingMcpClient, extractTextContent } from './mcp-client.js';

async function runLiveMcpSmoke(): Promise<void> {
  const client = new BattleTrainingMcpClient();
  const tools = await client.listTools();
  console.log(`Connected to ${client.endpoint}`);
  console.log(`Discovered ${tools.length} MCP tools:`);
  for (const tool of tools.slice(0, 10)) {
    console.log(`  - ${tool.name}: ${(tool.description || '').slice(0, 90)}`);
  }

  const ladder = await client.callTool('get_ladder', { limit: 5 });
  console.log('\nTop Ladder Snapshot:\n' + extractTextContent(ladder).slice(0, 1200));
}

async function runAgentPrompt(prompt: string): Promise<void> {
  const { arenaAnalystAgent } = await import('./mastra/index.js');
  const response = await arenaAnalystAgent.generate(prompt);
  console.log(response.text);
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  if (args.includes('--live-mcp') || !process.env.OPENAI_API_KEY) {
    if (!args.includes('--live-mcp')) {
      console.log('OPENAI_API_KEY not set; running zero-credential --live-mcp verification.\n');
    }
    await runLiveMcpSmoke();
    return;
  }

  const promptIdx = args.indexOf('--prompt');
  const prompt =
    promptIdx >= 0 && args[promptIdx + 1]
      ? args[promptIdx + 1]
      : 'Summarize the battle.training Season 3 rules and the current top 5 bots on the ladder.';

  await runAgentPrompt(prompt);
}

main().catch((err) => {
  console.error('Error:', err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
});
