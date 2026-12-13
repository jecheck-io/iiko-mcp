import { createHash, randomUUID } from 'node:crypto';
import type { Agent } from 'undici';
import type { Sealer } from './seal.js';
import { UsedSet } from './ratelimit.js';

/**
 * A minimal OAuth 2.1 authorization server for MCP clients (claude.ai, ChatGPT, Claude Code…).
 * No accounts: "logging in" means giving iiko credentials, which are checked against the iiko server
 * and then live only inside sealed tokens held by the client.
 */

export interface IikoCreds {
  u: string; // iiko base URL
  l: string; // login
  p: string; // sha1 of password
  tz: string; // time zone
}

export interface OAuthConfig {
  baseUrl: string; // public URL of this service, no trailing slash
  sealer: Sealer;
  /** Is this redirect URI one we are willing to send codes to? */
  redirectAllowed: (uri: string) => boolean;
  /** Agent for fetching client metadata documents (SSRF-guarded). */
  fetchAgent: Agent;
}

export const SCOPE = 'iiko.read';
export const ACCESS_TTL = 3600;
export const REFRESH_TTL = 90 * 86400;
const CODE_TTL = 120;
const REQUEST_TTL = 30 * 60;

export class OAuthError extends Error {
  constructor(readonly error: string, readonly description: string, readonly status = 400) {
    super(description);
  }
}

export const mcpUrl = (cfg: OAuthConfig) => `${cfg.baseUrl}/mcp`;

export function protectedResourceMetadata(cfg: OAuthConfig) {
  return {
    resource: mcpUrl(cfg),
    authorization_servers: [cfg.baseUrl],
    scopes_supported: [SCOPE],
    bearer_methods_supported: ['header'],
    resource_name: 'iiko MCP by jeCheck',
  };
}

export function authServerMetadata(cfg: OAuthConfig) {
  return {
    issuer: cfg.baseUrl,
    authorization_endpoint: `${cfg.baseUrl}/authorize`,
    token_endpoint: `${cfg.baseUrl}/token`,
    registration_endpoint: `${cfg.baseUrl}/register`,
    response_types_supported: ['code'],
    response_modes_supported: ['query'],
    grant_types_supported: ['authorization_code', 'refresh_token'],
    code_challenge_methods_supported: ['S256'],
    token_endpoint_auth_methods_supported: ['none'],
    scopes_supported: [SCOPE],
    client_id_metadata_document_supported: true,
    authorization_response_iss_parameter_supported: true,
  };
}

// ---------------------------------------------------------------------------- default redirect allowlist

/** Known MCP clients plus loopback for local tools. EXTRA_REDIRECT_URIS adds prefixes for self-hosted setups. */
export function defaultRedirectPolicy(extraPrefixes: string[] = []) {
  const exact = new Set([
    'https://claude.ai/api/mcp/auth_callback',
    'https://claude.com/api/mcp/auth_callback',
    'https://chatgpt.com/connector_platform_oauth_redirect',
  ]);
  const prefixes = ['https://chatgpt.com/connector/oauth/', ...extraPrefixes];
  return (uri: string): boolean => {
    let u: URL;
    try {
      u = new URL(uri);
    } catch {
      return false;
    }
    if (u.hash) return false;
    if (exact.has(uri)) return true;
    if (prefixes.some((p) => uri.startsWith(p))) return true;
    // Loopback redirects for desktop/CLI clients (RFC 8252); any port.
    if (u.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname)) return true;
    return false;
  };
}

/** Who will get access — shown on the login page. Based on the redirect host, which the client cannot fake. */
export function audienceLabel(redirectUri: string, clientName?: string): { name: string; host: string } {
  const u = new URL(redirectUri);
  const host = u.host;
  if (/(^|\.)claude\.(ai|com)$/.test(u.hostname)) return { name: 'Claude', host };
  if (/(^|\.)chatgpt\.com$/.test(u.hostname)) return { name: 'ChatGPT', host };
  if (['localhost', '127.0.0.1', '[::1]'].includes(u.hostname)) return { name: clientName ? `${clientName} (local)` : 'local app', host };
  return { name: clientName || host, host };
}

// ---------------------------------------------------------------------------- clients (CIMD + stateless DCR)

interface Client {
  id: string;
  redirectUris: string[];
  name?: string;
}

const cimdCache = new Map<string, { at: number; client: Client }>();

async function fetchClientMetadata(cfg: OAuthConfig, clientId: string): Promise<Client> {
  const hit = cimdCache.get(clientId);
  if (hit && Date.now() - hit.at < 3600_000) return hit.client;
  const u = new URL(clientId);
  if (u.protocol !== 'https:' || u.pathname === '/' || u.hash) throw new OAuthError('invalid_client', 'Client metadata URL must be https with a path.');
  let doc: any;
  try {
    const res = await fetch(clientId, { redirect: 'error', signal: AbortSignal.timeout(5000), headers: { Accept: 'application/json' }, dispatcher: cfg.fetchAgent } as any);
    if (!res.ok) throw new Error(String(res.status));
    const text = await res.text();
    if (text.length > 64_000) throw new Error('too large');
    doc = JSON.parse(text);
  } catch {
    throw new OAuthError('invalid_client', 'Could not load the client metadata document.');
  }
  if (doc?.client_id !== clientId || !Array.isArray(doc.redirect_uris)) {
    throw new OAuthError('invalid_client', 'Client metadata document does not match its URL.');
  }
  const client: Client = { id: clientId, redirectUris: doc.redirect_uris.map(String), name: typeof doc.client_name === 'string' ? doc.client_name.slice(0, 80) : undefined };
  cimdCache.set(clientId, { at: Date.now(), client });
  if (cimdCache.size > 1000) cimdCache.delete(cimdCache.keys().next().value!);
  return client;
}

export async function resolveClient(cfg: OAuthConfig, clientId: string | undefined): Promise<Client> {
  if (!clientId) throw new OAuthError('invalid_request', 'client_id is missing.');
  if (/^https:\/\//.test(clientId)) return fetchClientMetadata(cfg, clientId);
  const c = cfg.sealer.open<{ r: string[]; n?: string }>('client', clientId);
  if (!c) throw new OAuthError('invalid_client', 'Unknown client. Remove the connector and add it again.');
  return { id: clientId, redirectUris: c.r, name: c.n };
}

/** Dynamic client registration without storage: the client_id itself carries the sealed registration. */
export function register(cfg: OAuthConfig, body: any) {
  const uris: unknown = body?.redirect_uris;
  if (!Array.isArray(uris) || !uris.length || uris.length > 10 || !uris.every((x) => typeof x === 'string')) {
    throw new OAuthError('invalid_redirect_uri', 'redirect_uris must be a non-empty list.');
  }
  const bad = (uris as string[]).filter((u) => !cfg.redirectAllowed(u));
  if (bad.length) throw new OAuthError('invalid_redirect_uri', `This service only works with known MCP clients; redirect not allowed: ${bad[0]}`);
  const method = body?.token_endpoint_auth_method ?? 'none';
  if (method !== 'none') throw new OAuthError('invalid_client_metadata', 'Only public clients (token_endpoint_auth_method=none) are supported.');
  const name = typeof body?.client_name === 'string' ? body.client_name.slice(0, 80) : undefined;
  const clientId = cfg.sealer.seal('client', { r: uris, n: name }, 10 * 365 * 86400);
  return {
    client_id: clientId,
    client_id_issued_at: Math.floor(Date.now() / 1000),
    redirect_uris: uris,
    client_name: name,
    token_endpoint_auth_method: 'none',
    grant_types: ['authorization_code', 'refresh_token'],
    response_types: ['code'],
  };
}

// ---------------------------------------------------------------------------- authorize

export interface AuthRequest {
  cid: string;
  ru: string;
  st?: string;
  cc: string;
  res: string;
  name: string;
  host: string;
}

/** Validates GET /authorize and returns a sealed request for the login form. */
export async function startAuthorize(cfg: OAuthConfig, q: URLSearchParams): Promise<{ req: AuthRequest; sealed: string }> {
  const client = await resolveClient(cfg, q.get('client_id') ?? undefined);
  const redirectUri = q.get('redirect_uri') ?? (client.redirectUris.length === 1 ? client.redirectUris[0] : '');
  if (!redirectUri || !client.redirectUris.includes(redirectUri)) throw new OAuthError('invalid_request', 'redirect_uri is not registered for this client.');
  if (!cfg.redirectAllowed(redirectUri)) throw new OAuthError('invalid_request', 'This service only works with known MCP clients (Claude, ChatGPT, local apps).');
  if (q.get('response_type') !== 'code') throw new OAuthError('unsupported_response_type', 'Only response_type=code is supported.');
  const cc = q.get('code_challenge');
  if (!cc || q.get('code_challenge_method') !== 'S256' || !/^[A-Za-z0-9_-]{43}$/.test(cc)) throw new OAuthError('invalid_request', 'PKCE with S256 is required.');
  const resource = q.get('resource') ?? mcpUrl(cfg);
  if (!resourceMatches(cfg, resource)) throw new OAuthError('invalid_target', 'Unknown resource.');
  const who = audienceLabel(redirectUri, client.name);
  const req: AuthRequest = { cid: client.id, ru: redirectUri, st: q.get('state') ?? undefined, cc, res: mcpUrl(cfg), name: who.name, host: who.host };
  return { req, sealed: cfg.sealer.seal('request', req, REQUEST_TTL) };
}

export function openAuthRequest(cfg: OAuthConfig, sealed: string): AuthRequest {
  const r = cfg.sealer.open<AuthRequest>('request', sealed);
  if (!r) throw new OAuthError('invalid_request', 'The sign-in page has expired. Start connecting again from your app.');
  return r;
}

/** After the iiko login worked: the redirect back to the client with a one-time code. */
export function finishAuthorize(cfg: OAuthConfig, req: AuthRequest, creds: IikoCreds): string {
  const code = cfg.sealer.seal('code', { c: creds, cid: req.cid, ru: req.ru, cc: req.cc, res: req.res, jti: randomUUID() }, CODE_TTL);
  const u = new URL(req.ru);
  u.searchParams.set('code', code);
  if (req.st !== undefined) u.searchParams.set('state', req.st);
  u.searchParams.set('iss', cfg.baseUrl);
  return u.toString();
}

function resourceMatches(cfg: OAuthConfig, r: string) {
  const norm = (s: string) => s.replace(/\/+$/, '');
  return norm(r) === norm(mcpUrl(cfg)) || norm(r) === norm(cfg.baseUrl);
}

// ---------------------------------------------------------------------------- token

const usedCodes = new UsedSet();
const usedRefresh = new UsedSet();

export function token(cfg: OAuthConfig, p: Record<string, string | undefined>) {
  if (p.grant_type === 'authorization_code') {
    const code = cfg.sealer.open<{ c: IikoCreds; cid: string; ru: string; cc: string; res: string; jti: string }>('code', p.code);
    if (!code) throw new OAuthError('invalid_grant', 'The authorization code is invalid or expired.');
    if (p.client_id && p.client_id !== code.cid) throw new OAuthError('invalid_grant', 'client_id does not match.');
    if (p.redirect_uri && p.redirect_uri !== code.ru) throw new OAuthError('invalid_grant', 'redirect_uri does not match.');
    if (!p.code_verifier || createHash('sha256').update(p.code_verifier).digest('base64url') !== code.cc) throw new OAuthError('invalid_grant', 'PKCE verification failed.');
    if (p.resource && !resourceMatches(cfg, p.resource)) throw new OAuthError('invalid_target', 'Unknown resource.');
    // Burn the code only after every check passed, so a stolen code with a wrong verifier cannot block the real client.
    if (!usedCodes.use(code.jti, code.exp)) throw new OAuthError('invalid_grant', 'The authorization code was already used.');
    return issue(cfg, code.c, code.cid);
  }
  if (p.grant_type === 'refresh_token') {
    const rt = cfg.sealer.open<{ c: IikoCreds; cid: string; jti: string }>('refresh', p.refresh_token);
    if (!rt) throw new OAuthError('invalid_grant', 'The refresh token is invalid or expired. Connect again.');
    if (p.client_id && p.client_id !== rt.cid) throw new OAuthError('invalid_grant', 'client_id does not match.');
    // Rotation: each refresh token works once (remembered in memory until it would expire anyway).
    if (!usedRefresh.use(rt.jti, rt.exp)) throw new OAuthError('invalid_grant', 'The refresh token was already used. Connect again.');
    return issue(cfg, rt.c, rt.cid);
  }
  throw new OAuthError('unsupported_grant_type', 'Use authorization_code or refresh_token.');
}

function issue(cfg: OAuthConfig, c: IikoCreds, cid: string) {
  return {
    access_token: cfg.sealer.seal('access', { c, aud: mcpUrl(cfg), cid }, ACCESS_TTL),
    token_type: 'Bearer',
    expires_in: ACCESS_TTL,
    refresh_token: cfg.sealer.seal('refresh', { c, cid, jti: randomUUID() }, REFRESH_TTL),
    scope: SCOPE,
  };
}

/** Validates a bearer token for /mcp. */
export function verifyAccess(cfg: OAuthConfig, bearer: string | undefined): IikoCreds | null {
  const t = cfg.sealer.open<{ c: IikoCreds; aud: string }>('access', bearer);
  if (!t || t.aud !== mcpUrl(cfg)) return null;
  return t.c;
}
