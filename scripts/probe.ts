/** Dev probe against a real iikoServer (read-only). Reads .env.local. Prints shapes, not business data. */
import { readFileSync, writeFileSync } from 'node:fs';
import { IikoClient } from '../src/iiko/client.js';

const env = Object.fromEntries(readFileSync('.env.local', 'utf8').split('\n').filter(Boolean).map((l) => l.split(/=(.*)/s).slice(0, 2)));
const c = new IikoClient({ url: env.IIKO_URL, login: env.IIKO_LOGIN, passwordSha1: env.IIKO_PASSWORD_SHA1, timezone: env.IIKO_TIMEZONE });
const out = (n: string, d: unknown) => writeFileSync(`research/raw/${n}`, typeof d === 'string' ? d : JSON.stringify(d, null, 1));
const range = (from: string, to: string) => ({ filterType: 'DateRange', periodType: 'CUSTOM', from, to, includeLow: true, includeHigh: false });
const d1 = new Date(Date.now() - 86400e3).toISOString().slice(0, 10);
const d0 = new Date().toISOString().slice(0, 10);
const d7 = new Date(Date.now() - 7 * 86400e3).toISOString().slice(0, 10);

try {
  console.log('server', await c.serverInfo());
  const enums: any = await c.postJson('v2/reports/olap', {
    reportType: 'SALES', buildSummary: 'false',
    groupByRowFields: ['DeletedWithWriteoff', 'OrderDeleted', 'Storned'],
    aggregateFields: ['DishSumInt', 'DishAmountInt', 'UniqOrderId'],
    filters: { 'OpenDate.Typed': range(d7, d0) },
  });
  console.log('enum combos', enums.data.map((r: any) => [r.DeletedWithWriteoff, r.OrderDeleted, r.Storned, r.DishAmountInt]));
  const voids: any = await c.postJson('v2/reports/olap', {
    reportType: 'SALES', buildSummary: 'false',
    groupByRowFields: ['RemovalType', 'DeletedWithWriteoff'],
    aggregateFields: ['DishSumInt', 'DishAmountInt'],
    filters: { 'OpenDate.Typed': range(d7, d0), DeletedWithWriteoff: { filterType: 'ExcludeValues', values: ['NOT_DELETED'] } },
  });
  console.log('voids rows', voids.data.length, Object.keys(voids.data[0] ?? {}));
  const tx: any = await c.postJson('v2/reports/olap', {
    reportType: 'TRANSACTIONS', buildSummary: 'false',
    groupByRowFields: ['TransactionType'],
    aggregateFields: ['Sum.Incoming', 'Sum.Outgoing'],
    filters: { 'DateTime.DateTyped': range(d7, d0) },
  });
  console.log('transaction types', tx.data.map((r: any) => r.TransactionType));
  const hours: any = await c.postJson('v2/reports/olap', {
    reportType: 'SALES', buildSummary: 'false',
    groupByRowFields: ['HourOpen', 'DayOfWeekOpen', 'Mounth'],
    aggregateFields: ['DishDiscountSumInt'],
    filters: { 'OpenDate.Typed': range(d1, d0), OrderDeleted: { filterType: 'IncludeValues', values: ['NOT_DELETED'] } },
  });
  console.log('time values', hours.data.slice(0, 3).map((r: any) => [r.HourOpen, r.DayOfWeekOpen, r.Mounth]));
  const terms = await c.getXml('corporation/terminals');
  out('terminals.json', terms);
  console.log('terminals keys', Object.keys(Object.values(terms as any)[0] as any));
  const emps = await c.getXml('employees');
  const list = (emps as any).employees?.employee ?? [];
  console.log('employees', list.length, Object.keys(list[0] ?? {}));
  const sup = await c.getXml('suppliers');
  console.log('suppliers root', Object.keys(sup as any), JSON.stringify(sup).slice(0, 200).replace(/"name":"[^"]*"/g, '"name":"…"'));
  const prods: any = await c.getJson('v2/entities/products/list', { includeDeleted: 'false' });
  console.log('products', prods.length, Object.keys(prods[0] ?? {}));
  out('cashshift_sample.json', (await c.getJson<any[]>('v2/cashshifts/list', { openDateFrom: d1, openDateTo: d0, status: 'ANY' })).slice(0, 2));
  console.log('licence free slots', await c.getJson('licence/info', { moduleId: '28008806' }).catch((e) => e.message));
} catch (e: any) {
  console.error('ERR', e.code, e.message);
} finally {
  await c.close();
  console.log('closed');
}
