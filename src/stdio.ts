import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { IikoClient } from './iiko/client.js';
import { createServer } from './server.js';

/**
 * Local mode: Claude Desktop (.mcpb), Cursor, Claude Code and other clients that start the server themselves.
 * Configuration comes from environment variables; the password never leaves this computer except to the iiko server.
 */
const env = process.env;
let client: IikoClient | null = null;

function getClient(): IikoClient {
  if (!client) {
    client = new IikoClient({
      url: env.IIKO_URL ?? '',
      login: env.IIKO_LOGIN ?? '',
      password: env.IIKO_PASSWORD || undefined,
      passwordSha1: env.IIKO_PASSWORD_SHA1 || undefined,
      timezone: env.IIKO_TIMEZONE || undefined,
      allowSelfSigned: /^(1|true|yes)$/i.test(env.IIKO_ALLOW_SELF_SIGNED ?? ''),
    });
  }
  return client;
}

const server = createServer(getClient);
await server.connect(new StdioServerTransport());

let closing = false;
async function shutdown() {
  if (closing) return;
  closing = true;
  // Free the iiko licence slot before exiting.
  await client?.close().catch(() => undefined);
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
process.stdin.on('close', shutdown);
