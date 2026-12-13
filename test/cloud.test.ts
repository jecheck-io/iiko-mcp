import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createServer, type Server } from 'node:http';
import { createHash, randomBytes } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { createApp } from '../src/http/app.js';
import { Sealer } from '../src/http/seal.js';
import { guardedAgent, checkIikoUrl, isPrivateAddress } from '../src/http/netguard.js';
import { defaultRedirectPolicy } from '../src/http/oauth.js';
import { sha1 } from '../src/iiko/client.js';

const KEY = randomBytes(32).toString('base64');
const REDIRECT = 'https://claude.ai/api/mcp/auth_callback';
let iiko: Server, cloud: Server, iikoUrl: string, base: string, app: ReturnType<typeof createApp>;
const iikoLog: string[] = [];

function fakeIiko() {
  return createServer((req, res) => {
    const u = new URL(req.url!, 'http://x');
    iikoLog.push(`${req.method} ${u.pathname}`);
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      if (u.pathname === '/resto/get_server_info.jsp') return res.end('<r><serverName>Test Cafe</serverName><edition>chain</edition><version>9.5</version><serverState>STARTED_SUCCESSFULLY</serverState></r>');
      if (u.pathname === '/resto/api/auth') {
        const f = new URLSearchParams(body);
        if (req.method === 'POST' && f.get('login') === 'mcp' && f.get('pass') === sha1('secret')) return res.end('11111111-2222-3333-4444-555555555555');
        res.statusCode = 401;
        return res.end('Wrong login or password');
      }
      if (u.pathname === '/resto/api/logout') return res.end('ok');
      if (req.headers.cookie !== 'key=11111111-2222-3333-4444-555555555555') { res.statusCode = 401; return res.end('no key'); }
      if (u.pathname === '/resto/api/corporation/departments') return res.end('<corporateItemDtoes><corporateItemDto><id>d1</id><name>Main</name><type>DEPARTMENT</type></corporateItemDto></corporateItemDtoes>');
      if (u.pathname === '/resto/api/corporation/stores') return res.end('<corporateItemDtoes><corporateItemDto><id>s1</id><name>Kitchen</name><type>STORE</type></corporateItemDto></corporateItemDtoes>');
      if (u.pathname === '/resto/api/corporation/groups') return res.end('<groupDtoes></groupDtoes>');
      res.statusCode = 404;
      res.end('nope');
    });
  });
}

const listen = (s: Server) => new Promise<string>((r) => s.listen(0, '127.0.0.1', () => r(`http://127.0.0.1:${(s.address() as AddressInfo).port}`)));
const pkce = () => {
  const verifier = randomBytes(32).toString('base64url');
  return { verifier, challenge: createHash('sha256').update(verifier).digest('base64url') };
};

beforeAll(async () => {
  iiko = fakeIiko();
  iikoUrl = await listen(iiko);
  cloud = createServer((req, res) => app.handler(req, res));
  base = await listen(cloud);
  app = createApp({
    baseUrl: base,
    sealer: new Sealer(KEY),
    redirectAllowed: defaultRedirectPolicy(),
    agent: guardedAgent({ allowPrivate: true }), // the fake iiko runs on localhost
    allowHttpIiko: true,
    allowPrivateIiko: true,
    trustProxy: false,
    projectUrl: 'https://example.org',
  });
});
afterAll(async () => {
  await app.close();
  cloud.close();
  iiko.close();
});

async function register(redirect = REDIRECT) {
  const r = await fetch(`${base}/register`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ redirect_uris: [redirect], client_name: 'Claude' }) });
  return { status: r.status, body: (await r.json()) as any };
}

async function authorize(clientId: string, challenge: string, form: Record<string, string>) {
  const q = new URLSearchParams({ response_type: 'code', client_id: clientId, redirect_uri: REDIRECT, code_challenge: challenge, code_challenge_method: 'S256', state: 'xyz', resource: `${base}/mcp` });
  const page = await (await fetch(`${base}/authorize?${q}`, { headers: { 'Accept-Language': 'ru' } })).text();
  const req = page.match(/name="req" value="([^"]+)"/)![1];
  return fetch(`${base}/authorize`, { method: 'POST', redirect: 'manual', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ req, lang: 'ru', timezone: 'Asia/Almaty', ...form }) });
}

const tokenReq = (params: Record<string, string>) =>
  fetch(`${base}/token`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(params) });

describe('cloud: discovery', () => {
  it('asks for OAuth on /mcp', async () => {
    const r = await fetch(`${base}/mcp`, { method: 'POST', body: '{}' });
    expect(r.status).toBe(401);
    expect(r.headers.get('www-authenticate')).toContain(`resource_metadata="${base}/.well-known/oauth-protected-resource"`);
  });
  it('publishes metadata for Claude and ChatGPT', async () => {
    const prm: any = await (await fetch(`${base}/.well-known/oauth-protected-resource`)).json();
    expect(prm).toMatchObject({ resource: `${base}/mcp`, authorization_servers: [base] });
    const as: any = await (await fetch(`${base}/.well-known/oauth-authorization-server`)).json();
    expect(as).toMatchObject({ code_challenge_methods_supported: ['S256'], client_id_metadata_document_supported: true, token_endpoint_auth_methods_supported: ['none'] });
  });
});

describe('cloud: registration', () => {
  it('accepts known clients and refuses strangers (anti-phishing)', async () => {
    expect((await register()).status).toBe(201);
    expect((await register('https://evil.example/callback')).status).toBe(400);
    expect((await register('http://localhost:33418/callback')).status).toBe(201);
  });
});

describe('cloud: full sign-in', () => {
  it('wrong password shows the form again with an error', async () => {
    const { body } = await register();
    const r = await authorize(body.client_id, pkce().challenge, { iiko_url: iikoUrl, login: 'mcp', password: 'wrong' });
    expect(r.status).toBe(200);
    expect(await r.text()).toContain('iiko не принял логин или пароль');
  });

  it('signs in, gets tokens, calls a tool, refreshes once', async () => {
    const { body } = await register();
    const { verifier, challenge } = pkce();
    iikoLog.length = 0;
    const r = await authorize(body.client_id, challenge, { iiko_url: iikoUrl, login: 'mcp', password: 'secret' });
    expect(r.status).toBe(302);
    const loc = new URL(r.headers.get('location')!);
    expect(loc.origin + loc.pathname).toBe(REDIRECT);
    expect(loc.searchParams.get('state')).toBe('xyz');
    expect(loc.searchParams.get('iss')).toBe(base);
    expect(iikoLog).toContain('GET /resto/api/logout'); // the check frees the licence slot
    const code = loc.searchParams.get('code')!;

    expect((await tokenReq({ grant_type: 'authorization_code', code, code_verifier: 'x'.repeat(43), client_id: body.client_id, redirect_uri: REDIRECT })).status).toBe(400);
    const t: any = await (await tokenReq({ grant_type: 'authorization_code', code, code_verifier: verifier, client_id: body.client_id, redirect_uri: REDIRECT, resource: `${base}/mcp` })).json();
    // a wrong verifier does not burn the code, the right one then works
    if (!t.access_token) throw new Error('token failed: ' + JSON.stringify(t));
    expect(t.token_type).toBe('Bearer');
    expect(t.access_token).not.toContain('mcp');
    expect(Buffer.from(t.access_token.slice(3), 'base64url').toString('latin1')).not.toContain(sha1('secret'));
    // code is one-time
    expect((await tokenReq({ grant_type: 'authorization_code', code, code_verifier: verifier, client_id: body.client_id })).status).toBe(400);

    const client = new Client({ name: 't', version: '0' });
    await client.connect(new StreamableHTTPClientTransport(new URL(`${base}/mcp`), { requestInit: { headers: { Authorization: `Bearer ${t.access_token}` } } }));
    const tools = await client.listTools();
    expect(tools.tools.map((x) => x.name)).toContain('sales_summary');
    const info: any = await client.callTool({ name: 'restaurant_info', arguments: {} });
    expect(info.content[0].text).toContain('Test Cafe');
    expect(info.content[0].text).toContain('Asia/Almaty');
    expect(info.content[0].text).toContain('Main');
    await client.close();

    const r2: any = await (await tokenReq({ grant_type: 'refresh_token', refresh_token: t.refresh_token, client_id: body.client_id })).json();
    expect(r2.access_token).toBeTruthy();
    expect((await tokenReq({ grant_type: 'refresh_token', refresh_token: t.refresh_token, client_id: body.client_id })).status).toBe(400); // rotated
  });

  it('rejects tampered tokens', async () => {
    const r = await fetch(`${base}/mcp`, { method: 'POST', headers: { Authorization: 'Bearer v1.AAAA', 'Content-Type': 'application/json' }, body: '{}' });
    expect(r.status).toBe(401);
    expect(r.headers.get('www-authenticate')).toContain('invalid_token');
  });
});

describe('cloud: network guard', () => {
  it('blocks private and special addresses', () => {
    for (const ip of ['127.0.0.1', '10.1.2.3', '192.168.0.10', '172.20.1.1', '169.254.169.254', '::1', 'fd00::1', '::ffff:127.0.0.1', '100.64.0.1']) expect(isPrivateAddress(ip), ip).toBe(true);
    for (const ip of ['8.8.8.8', '95.163.228.163', '2a00:1450:4001::1']) expect(isPrivateAddress(ip), ip).toBe(false);
  });
  it('refuses http, localhost and private IPs in the form', () => {
    expect(checkIikoUrl('http://my.iiko.it', false)).toMatchObject({ ok: false, reason: 'http' });
    expect(checkIikoUrl('https://192.168.1.5:8080', false)).toMatchObject({ ok: false, reason: 'private' });
    expect(checkIikoUrl('localhost:8080', false)).toMatchObject({ ok: false, reason: 'private' });
    expect(checkIikoUrl('my-rest.iiko.it', false)).toMatchObject({ ok: true });
  });
  it('agent refuses names that resolve to private addresses', async () => {
    const agent = guardedAgent();
    await expect(fetch('http://localhost:8099/', { dispatcher: agent } as any)).rejects.toThrow();
    const err: any = await fetch('http://localhost:8099/', { dispatcher: agent } as any).catch((e) => e);
    expect(String(err?.cause?.message)).toMatch(/private or reserved/);
  });
});
