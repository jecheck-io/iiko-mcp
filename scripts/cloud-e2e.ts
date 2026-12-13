/** Full OAuth + MCP flow against a locally running cloud (dist/http.js) and the real iiko from .env.local. */
import { readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

const env = Object.fromEntries(readFileSync('.env.local', 'utf8').split('\n').filter(Boolean).map((l) => l.split(/=(.*)/s).slice(0, 2)));
const base = 'http://localhost:8787';
const proc = spawn('node', ['dist/http.js'], { env: { ...process.env, BASE_URL: base, PORT: '8787', SECRET_KEYS: randomBytes(32).toString('base64') }, stdio: ['ignore', 'pipe', 'inherit'] });
proc.stdout.on('data', (d) => process.stdout.write('  [cloud] ' + d));
await new Promise((r) => setTimeout(r, 800));
const REDIRECT = 'https://claude.ai/api/mcp/auth_callback';
try {
  // CIMD with the real ChatGPT client document
  const cimd = await fetch(`${base}/authorize?` + new URLSearchParams({ response_type: 'code', client_id: 'https://chatgpt.com/oauth/client.json', redirect_uri: 'https://chatgpt.com/connector_platform_oauth_redirect', code_challenge: 'a'.repeat(43), code_challenge_method: 'S256' }));
  const cimdText = await cimd.text();
  console.log('CIMD ChatGPT:', cimd.status, (cimdText.match(/<b>([^<]+)<\/b>/) ?? [])[1] ?? cimdText.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 200));

  const reg: any = await (await fetch(`${base}/register`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ redirect_uris: [REDIRECT], client_name: 'Claude' }) })).json();
  const verifier = randomBytes(32).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  const page = await (await fetch(`${base}/authorize?` + new URLSearchParams({ response_type: 'code', client_id: reg.client_id, redirect_uri: REDIRECT, code_challenge: challenge, code_challenge_method: 'S256', state: 's1' }))).text();
  const req = page.match(/name="req" value="([^"]+)"/)![1];
  const t0 = Date.now();
  const r = await fetch(`${base}/authorize`, { method: 'POST', redirect: 'manual', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ req, lang: 'ru', iiko_url: env.IIKO_URL.replace(':443', ''), login: env.IIKO_LOGIN, password: env.IIKO_PASSWORD, timezone: 'Europe/Moscow' }) });
  console.log('login:', r.status, `${Date.now() - t0}ms`);
  if (r.status !== 302) throw new Error((await r.text()).match(/class="err"[^>]*>([^<]+)/)?.[1]);
  const code = new URL(r.headers.get('location')!).searchParams.get('code')!;
  const tok: any = await (await fetch(`${base}/token`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'authorization_code', code, code_verifier: verifier, client_id: reg.client_id, redirect_uri: REDIRECT }) })).json();
  console.log('token:', tok.token_type, 'access', tok.access_token.length, 'chars, refresh', tok.refresh_token.length, 'chars');
  const c = new Client({ name: 'e2e', version: '0' });
  await c.connect(new StreamableHTTPClientTransport(new URL(`${base}/mcp`), { requestInit: { headers: { Authorization: `Bearer ${tok.access_token}` } } }));
  for (const [name, args] of [['restaurant_info', {}], ['sales_summary', { date_from: '2026-12-12', date_to: '2026-12-12', group_by: ['point'] }], ['cash_shifts', { date_from: '2026-12-12', date_to: '2026-12-12', only_with_difference: true }]] as const) {
    const t = Date.now();
    const res: any = await c.callTool({ name, arguments: args as any });
    console.log(`${name}: ${Date.now() - t}ms ${res.isError ? 'ERROR ' : ''}${res.content[0].text.split('\n').slice(0, 2).join(' | ').slice(0, 160)}`);
  }
  await c.close();
} finally {
  proc.kill('SIGTERM');
  await new Promise((r) => setTimeout(r, 1500));
}
