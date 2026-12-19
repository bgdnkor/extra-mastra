import { describe, expect, it } from 'vitest';
import {
  BattleTrainingMcpClient,
  McpTransportError,
  extractTextContent,
  parseStreamableHttpBody,
} from './mcp-client.js';

describe('parseStreamableHttpBody', () => {
  it('parses plain JSON-RPC payloads', () => {
    const res = parseStreamableHttpBody('{"jsonrpc":"2.0","id":1,"result":{"tools":[]}}', 'application/json');
    expect(res.id).toBe(1);
    expect(res.result).toEqual({ tools: [] });
  });

  it('parses SSE text/event-stream responses and returns the final frame', () => {
    const sse = [
      'event: message',
      'data: {"jsonrpc":"2.0","id":1,"result":{"step":1}}',
      '',
      'event: message',
      'data: {"jsonrpc":"2.0","id":1,"result":{"tools":[{"name":"get_ladder"}]}}',
      '',
    ].join('\n');
    const res = parseStreamableHttpBody(sse, 'text/event-stream');
    expect(res.result).toEqual({ tools: [{ name: 'get_ladder' }] });
  });

  it('throws McpTransportError when SSE has no data frames', () => {
    expect(() => parseStreamableHttpBody('event: ping\n\n', 'text/event-stream')).toThrow(McpTransportError);
  });
});

describe('extractTextContent', () => {
  it('joins text blocks cleanly', () => {
    const text = extractTextContent({
      content: [
        { type: 'text', text: 'Line 1' },
        { type: 'text', text: 'Line 2' },
      ],
    });
    expect(text).toBe('Line 1\nLine 2');
  });
});

describe('BattleTrainingMcpClient', () => {
  it('initializes once, forwards mcp-session-id, and lists/calls tools', async () => {
    const seenHeaders: Array<Record<string, string>> = [];
    const seenMethods: string[] = [];

    const mockFetch: typeof fetch = async (_url, init) => {
      const headers = (init?.headers ?? {}) as Record<string, string>;
      seenHeaders.push(headers);
      const body = JSON.parse(String(init?.body ?? '{}')) as { id: number; method: string };
      seenMethods.push(body.method);

      if (body.method === 'initialize') {
        return new Response(
          JSON.stringify({ jsonrpc: '2.0', id: body.id, result: { protocolVersion: '2025-03-26' } }),
          {
            status: 200,
            headers: { 'content-type': 'application/json', 'mcp-session-id': 'sess-42' },
          },
        );
      }
      if (body.method === 'tools/list') {
        return new Response(
          'event: message\ndata: {"jsonrpc":"2.0","id":2,"result":{"tools":[{"name":"get_ladder","description":"Live ladder"}]}}\n\n',
          { status: 200, headers: { 'content-type': 'text/event-stream' } },
        );
      }
      return new Response(
        JSON.stringify({
          jsonrpc: '2.0',
          id: body.id,
          result: { content: [{ type: 'text', text: '#1 extra-vanguard 1172' }] },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    };

    const client = new BattleTrainingMcpClient('https://api.battle.training/mcp', mockFetch);
    const tools = await client.listTools();
    const ladder = await client.callTool('get_ladder', { limit: 5 });

    expect(seenMethods).toEqual(['initialize', 'tools/list', 'tools/call']);
    expect(seenHeaders[1]['mcp-session-id']).toBe('sess-42');
    expect(seenHeaders[2]['mcp-session-id']).toBe('sess-42');
    expect(tools).toHaveLength(1);
    expect(tools[0].name).toBe('get_ladder');
    expect(extractTextContent(ladder)).toContain('extra-vanguard');
  });

  it('throws McpTransportError on HTTP failure', async () => {
    const failingFetch: typeof fetch = async () => new Response('upstream error', { status: 502 });
    const client = new BattleTrainingMcpClient('https://api.battle.training/mcp', failingFetch);
    await expect(client.listTools()).rejects.toThrow(McpTransportError);
  });
});
