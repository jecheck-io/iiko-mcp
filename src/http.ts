import { createServer } from 'node:http';
import { createApp } from './http/app.js';
import { Sealer } from './http/seal.js';
import { guardedAgent } from './http/netguard.js';
import { defaultRedirectPolicy } from './http/oauth.js';

/**
 * Cloud mode: remote MCP over Streamable HTTP with a built-in OAuth server and no database.
 *
 * Environment:
 *   BASE_URL                public https URL of this service, e.g. https://iiko.example.com (required)
 *   SECRET_KEYS             base64 32-byte keys, comma-separated; first encrypts (required; openssl rand -base64 32)
 *   PORT                    default 8080
 *   TRUST_PROXY=true        take the client IP from X-Forwarded-For (behind nginx / a load balancer)
 *   ALLOW_PRIVATE_NETWORKS  true only for a self-hosted instance inside the restaurant network
 *   ALLOW_HTTP_IIKO         true to accept http:// iiko addresses (password hash travels unencrypted)
 *   EXTRA_REDIRECT_URIS     comma-separated redirect URI prefixes of other MCP clients to allow
 *   PROJECT_URL             link to the source code shown on pages
 */
const env = process.env;
const flag = (v?: string) => /^(1|true|yes)$/i.test(v ?? '');
const baseUrl = (env.BASE_URL ?? '').replace(/\/+$/, '');
if (!/^https?:\/\//.test(baseUrl)) {
  console.error('BASE_URL is required, e.g. https://iiko.example.com');
  process.exit(1);
}

const app = createApp({
  baseUrl,
  sealer: new Sealer(env.SECRET_KEYS ?? ''),
  redirectAllowed: defaultRedirectPolicy((env.EXTRA_REDIRECT_URIS ?? '').split(',').map((s) => s.trim()).filter(Boolean)),
  agent: guardedAgent({ allowPrivate: flag(env.ALLOW_PRIVATE_NETWORKS) }),
  allowHttpIiko: flag(env.ALLOW_HTTP_IIKO),
  allowPrivateIiko: flag(env.ALLOW_PRIVATE_NETWORKS),
  trustProxy: flag(env.TRUST_PROXY),
  projectUrl: env.PROJECT_URL || 'https://jecheck.io',
  log: (line) => console.log(new Date().toISOString(), line),
});

const port = Number(env.PORT || 8080);
const server = createServer(app.handler);
server.requestTimeout = 300_000;
server.listen(port, () => console.log(`iiko-mcp cloud on :${port}, public ${baseUrl}/mcp`));

async function shutdown() {
  server.close();
  await app.close(); // log out of iiko, free licence slots
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
