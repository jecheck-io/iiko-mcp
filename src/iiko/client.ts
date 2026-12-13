import { createHash } from 'node:crypto';
import { XMLParser } from 'fast-xml-parser';
import { Agent } from 'undici';
import { IikoError, errorFromResponse } from './errors.js';

/**
 * Read-only client for iikoServer REST API (/resto/api).
 *
 * Licence discipline: every login takes one API licence slot on the iiko server.
 * The client logs in lazily, runs requests strictly one after another (as iiko requires),
 * keeps the session only for a short idle window and then logs out to free the slot.
 */

export interface IikoConfig {
  /** Server address, e.g. https://my-rest.iiko.it or https://10.0.0.5:8080 */
  url: string;
  login: string;
  /** Plain password (hashed here) ... */
  password?: string;
  /** ... or its SHA1 hash, as iiko expects it. */
  passwordSha1?: string;
  /** IANA time zone of the restaurant, used to compute "today". Default Europe/Moscow. */
  timezone?: string;
  /** Logout after this many ms without requests. Default 15 s. */
  idleMs?: number;
  /** Per-request timeout. Default 90 s (OLAP can be slow). */
  timeoutMs?: number;
  /**
   * Accept a self-signed or otherwise untrusted HTTPS certificate (local servers like https://192.168.1.10:8443).
   * Traffic stays encrypted but the server identity is not checked — use only inside a trusted network.
   */
  allowSelfSigned?: boolean;
  /** Network agent to use (the cloud passes one that refuses private addresses). */
  dispatcher?: Agent;
}

/** Paths the client is allowed to call. Everything here only reads data. */
const READ_PATHS: Array<{ method: 'GET' | 'POST'; re: RegExp }> = [
  { method: 'GET', re: /^corporation\/(departments|stores|groups)$/ },
  { method: 'GET', re: /^v2\/reports\/olap\/columns$/ },
  { method: 'GET', re: /^v2\/reports\/olap\/presets$/ },
  { method: 'POST', re: /^v2\/reports\/olap$/ }, // POST here only builds a report
  { method: 'GET', re: /^v2\/cashshifts\/list$/ },
  { method: 'GET', re: /^v2\/reports\/balance\/stores$/ },
  { method: 'GET', re: /^v2\/entities\/products\/list$/ },
  { method: 'GET', re: /^v2\/entities\/list$/ }, // measure units
  { method: 'GET', re: /^employees$/ }, // names of shift managers (optional)
  { method: 'GET', re: /^employees\/attendance$/ }, // clock-ins: hours worked
  { method: 'GET', re: /^employees\/roles$/ }, // job roles and their hourly rates
];

export function isAllowed(method: string, path: string): boolean {
  return READ_PATHS.some((p) => p.method === method && p.re.test(path));
}

export function normalizeUrl(raw: string): string {
  let u = raw.trim();
  if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
  const parsed = new URL(u);
  // People paste links to iikoOffice or /resto/... — keep only scheme, host and port.
  return `${parsed.protocol}//${parsed.host}`;
}

export function sha1(text: string): string {
  return createHash('sha1').update(text, 'utf8').digest('hex');
}

const xml = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@',
  parseTagValue: false, // keep codes like "0012" as strings
  trimValues: true,
  isArray: (_name, jpath) =>
    // lists that may contain a single element
    /(Dto|employee|role|attendance|supplier|document|item|restaurantSectionInfo)$/.test(String(jpath)),
});

/** Serialises work per iiko server: iiko asks to never run requests in parallel. */
const queues = new Map<string, Promise<unknown>>();
function serial<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const prev = queues.get(key) ?? Promise.resolve();
  const next = prev.catch(() => undefined).then(fn);
  queues.set(key, next.catch(() => undefined));
  return next;
}

export class IikoClient {
  readonly baseUrl: string;
  readonly timezone: string;
  private readonly login: string;
  private readonly passHash: string;
  private readonly idleMs: number;
  private readonly timeoutMs: number;
  private token: string | null = null;
  private idleTimer: NodeJS.Timeout | null = null;
  private readonly dispatcher?: Agent;

  constructor(cfg: IikoConfig) {
    if (!cfg.url || !cfg.login || !(cfg.password || cfg.passwordSha1)) {
      throw new IikoError('config', 'iiko address, login and password are required.');
    }
    this.baseUrl = normalizeUrl(cfg.url);
    this.login = cfg.login;
    this.passHash = cfg.passwordSha1 ?? sha1(cfg.password!);
    this.timezone = cfg.timezone || 'Europe/Moscow';
    this.idleMs = cfg.idleMs ?? 15_000;
    this.timeoutMs = cfg.timeoutMs ?? 90_000;
    this.dispatcher = cfg.dispatcher ?? (cfg.allowSelfSigned ? new Agent({ connect: { rejectUnauthorized: false } }) : undefined);
  }

  /** Server name and version; works without login. */
  async serverInfo(): Promise<{ name?: string; edition?: string; version?: string; state?: string }> {
    const res = await this.fetch(`${this.baseUrl}/resto/get_server_info.jsp?encoding=UTF-8`, { method: 'GET' });
    const text = await res.text();
    if (!res.ok) throw errorFromResponse(res.status, text, res.headers.get('content-type'));
    const r = xml.parse(text)?.r ?? {};
    return { name: r.serverName, edition: r.edition, version: r.version, state: r.serverState };
  }

  async getJson<T = unknown>(path: string, query?: Record<string, string | undefined>): Promise<T> {
    const text = await this.call('GET', path, query);
    return JSON.parse(text) as T;
  }

  async getXml<T = any>(path: string, query?: Record<string, string | undefined>): Promise<T> {
    const text = await this.call('GET', path, query);
    return xml.parse(text) as T;
  }

  async postJson<T = unknown>(path: string, body: unknown, query?: Record<string, string | undefined>): Promise<T> {
    const text = await this.call('POST', path, query, body);
    return JSON.parse(text) as T;
  }

  /** Logs out and frees the licence slot. Safe to call many times. */
  async close(): Promise<void> {
    await serial(this.baseUrl, () => this.logout());
  }

  // ---------------------------------------------------------------------------

  private call(method: 'GET' | 'POST', path: string, query?: Record<string, string | undefined>, body?: unknown): Promise<string> {
    if (!isAllowed(method, path)) {
      throw new IikoError('forbidden_path', `Refusing ${method} ${path}: this server is read-only.`);
    }
    return serial(this.baseUrl, async () => {
      this.stopIdleTimer();
      try {
        return await this.withSession(async (token, retry) => {
          const qs = new URLSearchParams();
          for (const [k, v] of Object.entries(query ?? {})) if (v !== undefined) qs.set(k, v);
          const url = `${this.baseUrl}/resto/api/${path}${qs.size ? '?' + qs : ''}`;
          const res = await this.fetch(url, {
            method,
            headers: {
              Cookie: `key=${token}`,
              ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
            },
            body: body !== undefined ? JSON.stringify(body) : undefined,
          });
          const text = await res.text();
          if (res.status === 401 && retry) return retry();
          if (!res.ok) throw errorFromResponse(res.status, text, res.headers.get('content-type'));
          return text;
        });
      } finally {
        this.startIdleTimer();
      }
    });
  }

  /** Runs fn with a valid token; on 401 logs in again once. */
  private async withSession(fn: (token: string, retry?: () => Promise<string>) => Promise<string>): Promise<string> {
    if (!this.token) this.token = await this.doLogin();
    return fn(this.token, async () => {
      this.token = await this.doLogin();
      return fn(this.token);
    });
  }

  private async doLogin(): Promise<string> {
    const form = new URLSearchParams({ login: this.login, pass: this.passHash });
    let res = await this.fetch(`${this.baseUrl}/resto/api/auth`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
    });
    // Fallback for old servers that do not accept the form POST yet. It puts the password hash into the URL
    // (and so into the iiko server's access log); iiko switches this way off on 2027-01-30.
    if (res.status === 404 || res.status === 405) {
      res = await this.fetch(`${this.baseUrl}/resto/api/auth?${form}`, { method: 'GET' });
    }
    const text = (await res.text()).trim();
    if (!res.ok) throw errorFromResponse(res.status, text, res.headers.get('content-type'), 'auth');
    if (!/^[0-9a-f-]{20,}$/i.test(text)) {
      throw new IikoError('bad_response', 'iiko did not return a session token. Check the server address.');
    }
    return text;
  }

  private async logout(): Promise<void> {
    this.stopIdleTimer();
    const token = this.token;
    this.token = null;
    if (!token) return;
    try {
      await this.fetch(`${this.baseUrl}/resto/api/logout`, { method: 'GET', headers: { Cookie: `key=${token}` } });
    } catch {
      // The slot is freed by iiko anyway when the session times out (about 1 hour).
    }
  }

  private startIdleTimer() {
    this.stopIdleTimer();
    this.idleTimer = setTimeout(() => void this.close(), this.idleMs);
    this.idleTimer.unref?.();
  }

  private stopIdleTimer() {
    if (this.idleTimer) clearTimeout(this.idleTimer);
    this.idleTimer = null;
  }

  private async fetch(url: string, init: RequestInit): Promise<Response> {
    try {
      return await fetch(url, {
        ...init,
        redirect: 'error', // never follow a redirect: the password must not reach another host
        signal: AbortSignal.timeout(this.timeoutMs),
        ...(this.dispatcher ? { dispatcher: this.dispatcher } : {}),
      } as RequestInit);
    } catch (e: any) {
      throw networkError(e, this.baseUrl);
    }
  }
}

/** Explains why the iiko server could not be reached, in words the restaurant can act on. */
export function networkError(e: any, baseUrl: string): IikoError {
  if (e?.name === 'TimeoutError') {
    return new IikoError('timeout', 'iiko did not answer in time. Try a shorter period or fewer fields.');
  }
  const code: string = e?.cause?.code ?? e?.code ?? '';
  const why =
    /CERT|SELF_SIGNED|UNABLE_TO_VERIFY|ALTNAME|TLS|SSL/i.test(code) || /certificate/i.test(String(e?.cause?.message))
      ? `its HTTPS certificate is not trusted (${code || 'certificate error'}). If this is a local server with a self-signed certificate, turn on "allow self-signed certificate" (IIKO_ALLOW_SELF_SIGNED=true), or use the http:// address.`
      : code === 'ENOTFOUND' || code === 'EAI_AGAIN'
        ? 'the address is not found (DNS). Check the spelling.'
        : code === 'ECONNREFUSED'
          ? 'the connection was refused. Check the port (local iiko servers often use http://…:8080) and that iikoServer is running.'
          : code === 'ECONNRESET' || code === 'EPROTO' || /wrong version number/i.test(String(e?.cause?.message))
            ? 'the connection was dropped. Maybe the server speaks http, not https — try the http:// address.'
            : code === 'ETIMEDOUT' || code === 'UND_ERR_CONNECT_TIMEOUT'
              ? 'the connection timed out. The server is probably not reachable from this computer or network.'
              : /redirect/i.test(String(e?.message) + String(e?.cause?.message))
                ? 'it answered with a redirect, which is not followed for safety. Use the final address (check http vs https and the port).'
                : `network error${code ? ' ' + code : ''}: ${e?.cause?.message ?? e?.message ?? e}`;
  return new IikoError('network', `Cannot reach the iiko server at ${baseUrl}: ${why}`);
}
