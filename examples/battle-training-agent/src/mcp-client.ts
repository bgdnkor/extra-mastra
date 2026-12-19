/**
 * Minimal zero-dependency Streamable HTTP MCP client for battle.training.
 * Supports both JSON and SSE (text/event-stream) responses as defined by
 * the MCP Streamable HTTP transport (protocol version 2025-03-26).
 */

export const DEFAULT_MCP_URL = 'https://api.battle.training/mcp';
export const MCP_PROTOCOL_VERSION = '2025-03-26';

export interface McpToolDescriptor {
  name: string;
  description?: string;
  inputSchema?: Record<string, unknown>;
}

export interface JsonRpcResponse {
  jsonrpc?: string;
  id?: number | string | null;
  result?: Record<string, unknown>;
  error?: { code?: number; message?: string; data?: unknown };
}

export class McpTransportError extends Error {
  public readonly statusCode?: number;

  constructor(message: string, statusCode?: number) {
    super(message);
    this.name = 'McpTransportError';
    this.statusCode = statusCode;
  }
}

/**
 * Parse a Streamable HTTP MCP response body, handling either plain JSON
 * or Server-Sent Events (`text/event-stream`).
 */
export function parseStreamableHttpBody(raw: string, contentType = ''): JsonRpcResponse {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {};
  }

  const isSse =
    contentType.toLowerCase().includes('text/event-stream') ||
    trimmed.startsWith('event:') ||
    trimmed.startsWith('data:');

  if (isSse) {
    let lastPayload: JsonRpcResponse | null = null;
    for (const line of trimmed.split(/\r?\n/)) {
      if (!line.startsWith('data:')) continue;
      const chunk = line.slice(5).trim();
      if (!chunk || chunk === '[DONE]') continue;
      const parsed = JSON.parse(chunk) as unknown;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        lastPayload = parsed as JsonRpcResponse;
      }
    }
    if (lastPayload !== null) {
      return lastPayload;
    }
    throw new McpTransportError('SSE response contained no JSON-RPC data frames');
  }

  const parsed = JSON.parse(trimmed) as unknown;
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new McpTransportError('Expected JSON object from MCP server');
  }
  return parsed as JsonRpcResponse;
}

/**
 * Extract readable text from an MCP `tools/call` result payload.
 */
export function extractTextContent(toolResult: Record<string, unknown>): string {
  const content = toolResult.content;
  if (!Array.isArray(content)) {
    return JSON.stringify(toolResult, null, 2);
  }
  const parts: string[] = [];
  for (const block of content) {
    if (block && typeof block === 'object' && (block as { type?: string }).type === 'text') {
      parts.push(String((block as { text?: unknown }).text ?? ''));
    } else {
      parts.push(JSON.stringify(block));
    }
  }
  return parts.join('\n').trim();
}

export class BattleTrainingMcpClient {
  public readonly endpoint: string;
  private readonly fetchImpl: typeof fetch;
  private readonly timeoutMs: number;
  private sessionId: string | null = null;
  private nextId = 1;
  private initialized = false;

  constructor(
    endpoint: string = process.env.BATTLE_TRAINING_MCP_URL || DEFAULT_MCP_URL,
    fetchImpl: typeof fetch = fetch,
    timeoutMs = 15_000,
  ) {
    this.endpoint = endpoint;
    this.fetchImpl = fetchImpl;
    this.timeoutMs = timeoutMs;
  }

  private async rpc(method: string, params: Record<string, unknown> = {}): Promise<Record<string, unknown>> {
    const id = this.nextId++;
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
      'User-Agent': 'mastra-battle-training-example/0.1.0',
    };
    if (this.sessionId) {
      headers['mcp-session-id'] = this.sessionId;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const resp = await this.fetchImpl(this.endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({ jsonrpc: '2.0', id, method, params }),
        signal: controller.signal,
      });

      const sid = resp.headers.get('mcp-session-id');
      if (sid) {
        this.sessionId = sid;
      }

      const raw = await resp.text();
      if (!resp.ok) {
        throw new McpTransportError(
          `MCP HTTP ${resp.status} for ${method}: ${raw.slice(0, 200)}`,
          resp.status,
        );
      }

      const payload = parseStreamableHttpBody(raw, resp.headers.get('content-type') || '');
      if (payload.error) {
        throw new McpTransportError(
          `MCP JSON-RPC error ${payload.error.code ?? 'unknown'}: ${payload.error.message ?? 'unknown error'}`,
        );
      }
      return payload.result ?? {};
    } finally {
      clearTimeout(timer);
    }
  }

  async ensureInitialized(): Promise<Record<string, unknown>> {
    if (this.initialized) {
      return {};
    }
    const result = await this.rpc('initialize', {
      protocolVersion: MCP_PROTOCOL_VERSION,
      capabilities: {},
      clientInfo: { name: 'mastra-battle-training-example', version: '0.1.0' },
    });
    this.initialized = true;
    return result;
  }

  async listTools(): Promise<McpToolDescriptor[]> {
    await this.ensureInitialized();
    const result = await this.rpc('tools/list', {});
    const tools = result.tools;
    return Array.isArray(tools) ? (tools as McpToolDescriptor[]) : [];
  }

  async callTool(name: string, args: Record<string, unknown> = {}): Promise<Record<string, unknown>> {
    await this.ensureInitialized();
    return this.rpc('tools/call', { name, arguments: args });
  }
}
