import { readFileSync } from 'node:fs';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
const env = Object.fromEntries(readFileSync('.env.local', 'utf8').split('\n').filter(Boolean).map((l) => l.split(/=(.*)/s).slice(0, 2)));
const c = new Client({ name: 'p', version: '0' });
await c.connect(new StdioClientTransport({ command: 'node', args: ['dist/stdio.js'], env: { ...process.env, ...env } as any }));
const seen: string[] = [];
const t0 = Date.now();
await c.callTool({ name: 'sales_compare', arguments: { date_from: '2026-06-01', date_to: '2026-12-12', compare_to: 'previous_year' } }, undefined, {
  onprogress: (p) => { seen.push(`${p.progress}/${p.total}`); },
  resetTimeoutOnProgress: true,
});
console.log(`${Date.now() - t0}ms progress:`, seen.join(' '));
await c.close();
