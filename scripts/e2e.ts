/** Calls every tool through a real MCP client over stdio against the server in .env.local (read-only). */
import { readFileSync } from 'node:fs';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const env = Object.fromEntries(readFileSync('.env.local', 'utf8').split('\n').filter(Boolean).map((l) => l.split(/=(.*)/s).slice(0, 2)));
const transport = new StdioClientTransport({ command: process.env.BUILT ? 'node' : 'npx', args: process.env.BUILT ? ['dist/stdio.js'] : ['tsx', 'src/stdio.ts'], env: { ...process.env, ...env } as Record<string, string> });
const client = new Client({ name: 'e2e', version: '0' });
await client.connect(transport);

const only = process.argv.slice(2);
const max = Number(process.env.MAXCHARS ?? 1500);
const tools = (await client.listTools()).tools;
console.log('tools:', tools.map((t) => t.name).join(', '));
console.log('prompts:', (await client.listPrompts()).prompts.map((p) => p.name).join(', '));

const d = (n: number) => new Date(Date.now() - n * 86400e3).toISOString().slice(0, 10);
const calls: Array<[string, Record<string, unknown>]> = [
  ['restaurant_info', {}],
  ['sales_summary', { date_from: d(7), date_to: d(1) }],
  ['sales_summary', { date_from: d(7), date_to: d(1), group_by: ['point'] }],
  ['sales_summary', { date_from: d(1), date_to: d(1), group_by: ['hour'] }],
  ['sales_compare', { date_from: d(7), date_to: d(1), group_by: 'point' }],
  ['sales_compare', { date_from: d(40), date_to: d(1), compare_to: 'previous_year' }],
  ['top_dishes', { date_from: d(7), date_to: d(1), limit: 10 }],
  ['top_dishes', { date_from: d(7), date_to: d(1), sort_by: 'food_cost', limit: 10 }],
  ['food_cost', { date_from: d(30), date_to: d(1) }],
  ['payments', { date_from: d(7), date_to: d(1) }],
  ['voids_and_discounts', { kind: 'voids', date_from: d(7), date_to: d(1) }],
  ['voids_and_discounts', { kind: 'discounts', date_from: d(7), date_to: d(1) }],
  ['voids_and_discounts', { kind: 'returns', date_from: d(7), date_to: d(1) }],
  ['cash_shifts', { date_from: d(2), date_to: d(1) }],
  ['purchases', { date_from: d(14), date_to: d(1) }],
  ['purchases', { kind: 'price_changes', date_from: d(30), date_to: d(1), limit: 10 }],
  ['purchases', { kind: 'writeoffs', date_from: d(14), date_to: d(1), limit: 10 }],
  ['stock', {}],
  ['stock', { view: 'items', only_negative: true, limit: 10 }],
  ['saved_reports', { search: 'себест' }],
  ['run_saved_report', { name: 'Почасовая выручка', date_from: d(1), date_to: d(1) }],
  ['olap_fields', { search: 'официант' }],
  ['olap_report', { group_by: ['Department'], values: ['DishDiscountSumInt', 'ProductCostBase.Percent', 'DishDiscountSumInt.average'], date_from: d(7), date_to: d(1) }],
  ['sales_summary', { date_from: d(3), date_to: d(1), points: ['несуществующая'] }],
  ['olap_report', { report_type: 'DELIVERIES', group_by: ['Department'], values: ['DishDiscountSumInt', 'UniqOrderId'], date_from: d(7), date_to: d(1) }],
  ['sales_compare', { date_from: d(7), date_to: d(1), compare_to: 'previous_year' }],
  ['sales_compare', { date_from: d(7), date_to: d(1), compare_to: 'previous_year_date' }],
  ['staff_performance', { date_from: d(7), date_to: d(1), limit: 8 }],
  ['staff_performance', { date_from: d(7), date_to: d(1), role: 'cashier', sort_by: 'discount', by_point: true, limit: 8 }],
  ['busy_hours', { date_from: d(28), date_to: d(1) }],
  ['busy_hours', { date_from: d(28), date_to: d(1), metric: 'checks', points: ['AVE'] }],
  ['kitchen_speed', { date_from: d(7), date_to: d(1) }],
  ['kitchen_speed', { date_from: d(7), date_to: d(1), group_by: 'hour', min_dishes: 0 }],
  ['deliveries', { date_from: d(7), date_to: d(1) }],
  ['deliveries', { date_from: d(40), date_to: d(1), group_by: 'weekday', late_after_minutes: 5 }],
  ['sales_channels', { date_from: d(7), date_to: d(1) }],
  ['sales_channels', { date_from: d(7), date_to: d(1), group_by: ['point', 'order_type'], limit: 10 }],
  ['labor_cost', { date_from: d(7), date_to: d(1) }],
  ['labor_cost', { date_from: d(7), date_to: d(1), group_by: 'role', limit: 10 }],
  ['labor_cost', { date_from: d(40), date_to: d(1), group_by: 'day', limit: 5 }],
  ['menu_engineering', { date_from: d(30), date_to: d(1), limit: 4 }],
  ['menu_engineering', { date_from: d(30), date_to: d(1), dish_group: 'гор', limit: 4 }],
];
for (const [name, args] of calls) {
  if (only.length && !only.includes(name)) continue;
  const t0 = Date.now();
  const r: any = await client.callTool({ name, arguments: args });
  const out = r.content.map((c: any) => c.text).join('\n');
  console.log(`\n===== ${name} ${JSON.stringify(args)} ${r.isError ? 'ERROR ' : ''}${Date.now() - t0}ms, ${out.length} chars\n${out.slice(0, max)}`);
}
await client.close();
