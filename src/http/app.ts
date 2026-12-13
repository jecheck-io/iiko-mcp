import type { IncomingMessage, ServerResponse } from 'node:http';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import type { Agent } from 'undici';
import { IikoClient, sha1 } from '../iiko/client.js';
import { IikoError } from '../iiko/errors.js';
import { createServer } from '../server.js';
import { Sealer, sha256 } from './seal.js';
import { checkIikoUrl } from './netguard.js';
import { RateLimiter } from './ratelimit.js';
import {
  OAuthError, authServerMetadata, protectedResourceMetadata, register, startAuthorize, openAuthRequest, finishAuthorize, token, verifyAccess,
  type IikoCreds, type OAuthConfig,
} from './oauth.js';
import { loginPage, messagePage, landingPage, pickLang, errorText, type Lang } from './page.js';

export interface CloudConfig {
  baseUrl: string;
  sealer: Sealer;
  redirectAllowed: (uri: string) => boolean;
  /** Agent for all outgoing requests (iiko and client metadata): refuses private networks unless allowed. */
  agent: Agent;
  allowHttpIiko: boolean;
  /** Self-hosted inside a restaurant network: allow private iiko addresses. */
  allowPrivateIiko?: boolean;
  trustProxy: boolean;
  projectUrl: string;
  log?: (line: string) => void;
}

const MAX_BODY = 1_000_000;

export function createApp(cfg: CloudConfig) {
  const oauth: OAuthConfig = { baseUrl: cfg.baseUrl, sealer: cfg.sealer, redirectAllowed: cfg.redirectAllowed, fetchAgent: cfg.agent };
  const loginByIp = new RateLimiter(10, 10 * 60_000);
  const loginByHost = new RateLimiter(30, 10 * 60_000);
  const tokenByIp = new RateLimiter(120, 60_000);
  const mcpByToken = new RateLimiter(120, 60_000);
  const registerByIp = new RateLimiter(30, 60 * 60_000);

  // One iiko client per credential set, reused between calls so the session (and licence slot) is shared
  // and released after 15 s idle; dropped from memory after 10 min without use.
  const pool = new Map<string, { client: IikoClient; used: number }>();
  const sweeper = setInterval(() => {
    for (const [k, v] of pool) if (Date.now() - v.used > 10 * 60_000) { void v.client.close(); pool.delete(k); }
  }, 60_000);
  sweeper.unref();
  const clientFor = (c: IikoCreds) => {
    const key = sha256(JSON.stringify(c));
    let e = pool.get(key);
    if (!e) pool.set(key, (e = { client: new IikoClient({ url: c.u, login: c.l, passwordSha1: c.p, timezone: c.tz, dispatcher: cfg.agent }), used: 0 }));
    e.used = Date.now();
    return e.client;
  };

  const ipOf = (req: IncomingMessage) =>
    (cfg.trustProxy ? String(req.headers['x-forwarded-for'] ?? '').split(',')[0].trim() : '') || req.socket.remoteAddress || '?';

  async function handle(req: IncomingMessage, res: ServerResponse) {
    const url = new URL(req.url ?? '/', cfg.baseUrl);
    const path = url.pathname.replace(/\/+$/, '') || '/';
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    if (cfg.baseUrl.startsWith('https:')) res.setHeader('Strict-Transport-Security', 'max-age=31536000');

    if (req.method === 'OPTIONS') return cors(res, 204).end();

    // ---------------------------------------------------------------- metadata
    if (req.method === 'GET' && (path === '/.well-known/oauth-protected-resource' || path === '/.well-known/oauth-protected-resource/mcp')) {
      return json(cors(res), 200, protectedResourceMetadata(oauth));
    }
    if (req.method === 'GET' && (path === '/.well-known/oauth-authorization-server' || path === '/.well-known/openid-configuration')) {
      return json(cors(res), 200, authServerMetadata(oauth));
    }
    if (req.method === 'GET' && path === '/healthz') return json(res, 200, { ok: true });
    if (req.method === 'GET' && path === '/') return html(res, 200, landingPage(cfg.baseUrl, cfg.projectUrl), "style-src 'unsafe-inline'");

    // ---------------------------------------------------------------- registration
    if (req.method === 'POST' && path === '/register') {
      if (!registerByIp.take(ipOf(req))) return json(cors(res), 429, { error: 'slow_down' });
      try {
        return json(cors(res), 201, register(oauth, JSON.parse((await body(req)) || '{}')));
      } catch (e) {
        return oauthError(cors(res), e);
      }
    }

    // ---------------------------------------------------------------- authorize
    if (path === '/authorize' && req.method === 'GET') {
      const lang = pickLang(req.headers['accept-language'], url.searchParams.get('lang'));
      try {
        const { req: ar, sealed } = await startAuthorize(oauth, url.searchParams);
        const page = loginPage({ lang, sealedRequest: sealed, audience: { name: ar.name, host: ar.host }, projectUrl: cfg.projectUrl });
        return html(res, 200, page.html, `style-src 'nonce-${page.nonce}'; script-src 'nonce-${page.nonce}'; form-action 'self' ${new URL(ar.ru).origin}`);
      } catch (e) {
        const msg = e instanceof OAuthError ? e.description : 'Error';
        return html(res, 400, messagePage(lang, lang === 'ru' ? 'Не удалось начать подключение' : 'Cannot start connecting', msg), "style-src 'unsafe-inline'");
      }
    }
    if (path === '/authorize' && req.method === 'POST') {
      const form = new URLSearchParams(await body(req, 16_000));
      const lang: Lang = form.get('lang') === 'ru' ? 'ru' : 'en';
      let ar;
      try {
        ar = openAuthRequest(oauth, form.get('req') ?? '');
      } catch (e) {
        return html(res, 400, messagePage(lang, lang === 'ru' ? 'Страница устарела' : 'Page expired', (e as OAuthError).description), "style-src 'unsafe-inline'");
      }
      const values = { url: form.get('iiko_url')?.trim() ?? '', login: form.get('login')?.trim() ?? '', tz: form.get('timezone') ?? 'Europe/Moscow' };
      const fail = (code: string, detail?: string) => {
        const page = loginPage({ lang, sealedRequest: form.get('req')!, audience: { name: ar.name, host: ar.host }, error: errorText(lang, code, detail), values, projectUrl: cfg.projectUrl });
        return html(res, 200, page.html, `style-src 'nonce-${page.nonce}'; script-src 'nonce-${page.nonce}'; form-action 'self' ${new URL(ar.ru).origin}`);
      };
      const password = form.get('password') ?? '';
      if (!values.url || !values.login || !password) return fail('required');
      if (!isTimezone(values.tz)) values.tz = 'Europe/Moscow';
      const checked = checkIikoUrl(values.url, cfg.allowHttpIiko, cfg.allowPrivateIiko);
      if (!checked.ok) return fail(checked.reason);
      if (!loginByIp.take(ipOf(req)) || !loginByHost.take(checked.url.host)) return fail('rate');
      const creds: IikoCreds = { u: `${checked.url.protocol}//${checked.url.host}`, l: values.login, p: sha1(password), tz: values.tz };
      const probe = new IikoClient({ url: creds.u, login: creds.l, passwordSha1: creds.p, timezone: creds.tz, dispatcher: cfg.agent, timeoutMs: 20_000 });
      try {
        await probe.getXml('corporation/departments', { revisionFrom: '-1' }); // logs in, reads a tiny list
      } catch (e) {
        const code = e instanceof IikoError ? e.code : 'other';
        const detail = e instanceof IikoError && code === 'network' ? e.message.replace(/^.*?: /, '') : undefined;
        if (/private or reserved/.test(String((e as any)?.message))) return fail('private');
        return fail(code, detail);
      } finally {
        await probe.close();
      }
      cfg.log?.(`login ok host=${sha256(checked.url.host).slice(0, 10)} client=${ar.host}`);
      res.statusCode = 302;
      res.setHeader('Location', finishAuthorize(oauth, ar, creds));
      res.setHeader('Cache-Control', 'no-store');
      return res.end();
    }

    // ---------------------------------------------------------------- token
    if (req.method === 'POST' && path === '/token') {
      if (!tokenByIp.take(ipOf(req))) return json(cors(res), 429, { error: 'slow_down' });
      try {
        const raw = await body(req, 32_000);
        const params = String(req.headers['content-type'] ?? '').includes('json') ? JSON.parse(raw || '{}') : Object.fromEntries(new URLSearchParams(raw));
        res.setHeader('Cache-Control', 'no-store');
        return json(cors(res), 200, token(oauth, params));
      } catch (e) {
        return oauthError(cors(res), e);
      }
    }

    // ---------------------------------------------------------------- MCP
    if (path === '/mcp') {
      cors(res);
      const auth = String(req.headers.authorization ?? '');
      const bearer = auth.match(/^Bearer\s+(.+)$/i)?.[1];
      const creds = verifyAccess(oauth, bearer);
      if (!creds) {
        res.setHeader(
          'WWW-Authenticate',
          `Bearer resource_metadata="${cfg.baseUrl}/.well-known/oauth-protected-resource", scope="iiko.read"${bearer ? ', error="invalid_token"' : ''}`,
        );
        return json(res, 401, { error: bearer ? 'invalid_token' : 'unauthorized' });
      }
      if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST');
        return json(res, 405, { error: 'This server is stateless: use POST.' });
      }
      if (!mcpByToken.take(sha256(bearer!))) return json(res, 429, { error: 'Too many requests, slow down.' });
      let parsed: unknown;
      try {
        parsed = JSON.parse(await body(req, MAX_BODY));
      } catch {
        return json(res, 400, { jsonrpc: '2.0', error: { code: -32700, message: 'Parse error' }, id: null });
      }
      const client = clientFor(creds);
      const server = createServer(() => client);
      const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
      res.on('close', () => {
        void transport.close();
        void server.close();
      });
      await server.connect(transport);
      await transport.handleRequest(req, res, parsed);
      return;
    }

    return json(res, 404, { error: 'not_found' });
  }

  return {
    handler: async (req: IncomingMessage, res: ServerResponse) => {
      const t0 = Date.now();
      res.on('finish', () => cfg.log?.(`${req.method} ${(req.url ?? '').split('?')[0]} ${res.statusCode} ${Date.now() - t0}ms`));
      try {
        await handle(req, res);
      } catch (e) {
        if (!res.headersSent) json(res, e instanceof BodyTooLarge ? 413 : 500, { error: e instanceof BodyTooLarge ? 'too_large' : 'server_error' });
        cfg.log?.(`error ${(e as Error)?.name}`);
      }
    },
    close: async () => {
      clearInterval(sweeper);
      await Promise.all([...pool.values()].map((v) => v.client.close()));
    },
  };
}

// ---------------------------------------------------------------------------- helpers

class BodyTooLarge extends Error {}

function body(req: IncomingMessage, limit = MAX_BODY): Promise<string> {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => {
      size += c.length;
      if (size > limit) {
        reject(new BodyTooLarge());
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function cors(res: ServerResponse, status?: number) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type, Mcp-Protocol-Version, Mcp-Session-Id');
  res.setHeader('Access-Control-Expose-Headers', 'WWW-Authenticate, Mcp-Session-Id');
  if (status) res.statusCode = status;
  return res;
}

function json(res: ServerResponse, status: number, data: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(data));
}

function html(res: ServerResponse, status: number, page: string, csp: string) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Content-Security-Policy', `default-src 'none'; ${csp}; frame-ancestors 'none'; base-uri 'none'`);
  res.end(page);
}

function oauthError(res: ServerResponse, e: unknown) {
  if (e instanceof OAuthError) return json(res, e.status, { error: e.error, error_description: e.description });
  if (e instanceof SyntaxError) return json(res, 400, { error: 'invalid_request', error_description: 'Malformed body.' });
  throw e;
}

function isTimezone(tz: string) {
  try {
    new Intl.DateTimeFormat('en', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}
