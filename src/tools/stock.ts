import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { olapSum, period, num, include, addDays, daysBetween, fmtDay, parseDay, nowLocal } from '../iiko/olap.js';
import { directory, products, measureUnits } from '../iiko/directory.js';
import { money, pct, ratio, table, text, qty, delta } from '../format.js';
import { dateFromArg, dateToArg, departmentsArg, READ_ONLY, resolveDepartments, safe, periodLabel, type GetClient } from './common.js';

export function registerStockTools(server: McpServer, getClient: GetClient) {
  server.registerTool(
    'purchases',
    {
      title: 'Purchases and write-offs',
      description:
        'Goods movement from iiko store accounting. kind=purchases: incoming invoices by supplier or product (amount, quantity, average price). ' +
        'kind=price_changes: products whose average purchase price changed versus the previous period of the same length. ' +
        'kind=writeoffs: write-off acts by product or write-off account.',
      inputSchema: {
        kind: z.enum(['purchases', 'price_changes', 'writeoffs']).default('purchases'),
        date_from: dateFromArg,
        date_to: dateToArg,
        points: departmentsArg,
        group_by: z.enum(['supplier', 'product', 'product_group', 'store', 'account']).optional().describe('Default: purchases → supplier, writeoffs → product.'),
        search: z.string().optional().describe('Only products whose name contains this text.'),
        limit: z.number().int().min(1).max(300).default(50),
      },
      annotations: { title: 'Purchases', ...READ_ONLY },
    },
    safe(async ({ kind, date_from, date_to, points, group_by, search, limit }) => {
      const client = getClient();
      const p = period(date_from, date_to);
      const departments = await resolveDepartments(client, points);
      const FIELD = { supplier: 'Counteragent.Name', product: 'Product.Name', product_group: 'Product.SecondParent', store: 'Store', account: 'Contr-Account.Name' };
      const searchFilter = (rows: any[]) => (search ? rows.filter((r) => String(r['Product.Name'] ?? '').toLowerCase().includes(search.toLowerCase())) : rows);

      if (kind === 'price_changes') {
        const len = daysBetween(p.from, p.to);
        const base = { from: addDays(p.from, -len), to: addDays(p.from, -1) };
        const q = (per: typeof p) =>
          olapSum(client, { reportType: 'TRANSACTIONS', groupBy: ['Product.Name', 'Product.MeasureUnit'], sum: ['Sum.Incoming', 'Amount.In'], filters: { TransactionType: include(['INVOICE']) }, period: per, departments });
        const cur = searchFilter(await q(p));
        const prev = new Map((await q(base)).map((r) => [String(r['Product.Name']), r]));
        const rows = cur
          .map((r) => {
            const b = prev.get(String(r['Product.Name']));
            const pc = ratio(num(r['Sum.Incoming']), num(r['Amount.In']));
            const pb = b ? ratio(num(b['Sum.Incoming']), num(b['Amount.In'])) : 0;
            return { r, pc, pb, effect: pb ? (pc - pb) * num(r['Amount.In']) : 0 };
          })
          .filter((x) => x.pb > 0 && x.pc > 0 && Math.abs(x.pc - x.pb) / x.pb > 0.01)
          .sort((a, b) => b.effect - a.effect);
        return text(
          `**Purchase price changes ${periodLabel(date_from, date_to)} vs ${periodLabel(fmtDay(base.from), fmtDay(base.to))}** — sorted by money effect (price change × current quantity)`,
          table(
            ['product', 'unit', 'avg price now', 'before', 'change', 'qty now', 'effect'],
            rows.map((x) => [String(x.r['Product.Name']), String(x.r['Product.MeasureUnit'] ?? ''), money(x.pc), money(x.pb), delta(x.pc, x.pb), qty(num(x.r['Amount.In'])), money(x.effect)]),
            limit,
          ),
        );
      }

      const g = group_by ?? (kind === 'purchases' ? 'supplier' : 'product');
      const field = FIELD[g];
      const isIn = kind === 'purchases';
      const sumField = isIn ? 'Sum.Incoming' : 'Sum.Outgoing';
      const amtField = isIn ? 'Amount.In' : 'Amount.Out';
      const groupBy = g === 'product' ? ['Product.Name', 'Product.MeasureUnit'] : search ? [field, 'Product.Name'] : [field];
      let rows = await olapSum(client, {
        reportType: 'TRANSACTIONS',
        groupBy,
        sum: [sumField, amtField],
        filters: { TransactionType: include([isIn ? 'INVOICE' : 'WRITEOFF']) },
        period: p,
        departments,
      });
      rows = searchFilter(rows).filter((r) => num(r[sumField]) !== 0);
      rows.sort((a, b) => Math.abs(num(b[sumField])) - Math.abs(num(a[sumField])));
      const total = rows.reduce((s, r) => s + num(r[sumField]), 0);
      const showQty = g === 'product' || !!search;
      return text(
        `**${isIn ? 'Purchases' : 'Write-offs'} ${periodLabel(date_from, date_to)}${departments ? ' · ' + departments.join(', ') : ''}: ${money(total)}**`,
        table(
          [...groupBy.filter((f) => f !== 'Product.MeasureUnit').map((f) => (f === field ? g : 'product')), 'amount', 'share', ...(showQty ? ['qty', 'unit', 'avg price'] : [])],
          rows.map((r) => [
            ...groupBy.filter((f) => f !== 'Product.MeasureUnit').map((f) => String(r[f] ?? '—')),
            money(num(r[sumField])),
            pct(num(r[sumField]), total),
            ...(showQty ? [qty(num(r[amtField])), String(r['Product.MeasureUnit'] ?? ''), money(ratio(num(r[sumField]), num(r[amtField])))] : []),
          ]),
          limit,
        ),
      );
    }),
  );

  server.registerTool(
    'stock',
    {
      title: 'Stock balances',
      description:
        'Stock balances on stores at a moment: totals by store, or items (quantity and value) filtered by store or product name. ' +
        'only_negative=true lists negative balances — usually missing invoices or wrong recipes.',
      inputSchema: {
        date: z.string().optional().describe('YYYY-MM-DD; balance at the start of this day. Default: now.'),
        stores: z.array(z.string()).optional().describe('Store names (partial names work). Omit for all stores.'),
        search: z.string().optional().describe('Only products whose name contains this text.'),
        view: z.enum(['store_totals', 'items']).default('store_totals'),
        only_negative: z.boolean().default(false),
        limit: z.number().int().min(1).max(300).default(60),
      },
      annotations: { title: 'Stock', ...READ_ONLY },
    },
    safe(async ({ date, stores, search, view, only_negative, limit }) => {
      const client = getClient();
      const day = date ? fmtDay(parseDay(date, 'date')) : undefined;
      const timestamp = day ? `${day}T00:00:00` : nowLocal(client.timezone); // iiko server time is the restaurant's local time
      const dir = await directory(client);
      const storeName = new Map(dir.stores.map((s) => [s.id, s.name]));
      const prods = await products(client);
      const units = await measureUnits(client);
      let rows = await client.getJson<Array<{ store: string; product: string; amount: number; sum: number }>>('v2/reports/balance/stores', { timestamp });
      if (stores?.length) {
        const want = stores.map((s) => s.toLowerCase());
        rows = rows.filter((r) => want.some((w) => (storeName.get(r.store) ?? '').toLowerCase().includes(w)));
      }
      if (search) rows = rows.filter((r) => (prods.get(r.product)?.name ?? '').toLowerCase().includes(search.toLowerCase()));
      if (only_negative) rows = rows.filter((r) => num(r.amount) < 0);
      const label = `**Stock ${day ? 'at start of ' + day : 'now (' + timestamp.replace('T', ' ').slice(0, 16) + ', ' + client.timezone + ')'}${only_negative ? ' · negative balances' : ''}**`;
      if (view === 'store_totals' && !search) {
        const by = new Map<string, { n: number; sum: number; neg: number }>();
        for (const r of rows) {
          const k = storeName.get(r.store) ?? r.store;
          const acc = by.get(k) ?? { n: 0, sum: 0, neg: 0 };
          acc.n += 1;
          acc.sum += num(r.sum);
          if (num(r.amount) < 0) acc.neg += 1;
          by.set(k, acc);
        }
        const list = [...by.entries()].sort((a, b) => b[1].sum - a[1].sum);
        return text(label, table(['store', 'value', 'items', 'negative items'], list.map(([k, v]) => [k, money(v.sum), money(v.n), money(v.neg)]), limit));
      }
      rows.sort((a, b) => (only_negative ? num(a.amount) - num(b.amount) : num(b.sum) - num(a.sum)));
      return text(
        label + ` · ${rows.length} rows · value ${money(rows.reduce((s, r) => s + num(r.sum), 0))}`,
        table(
          ['store', 'product', 'qty', 'unit', 'value'],
          rows.map((r) => [storeName.get(r.store) ?? r.store, prods.get(r.product)?.name ?? r.product, qty(num(r.amount)), units.get(prods.get(r.product)?.unit ?? '') ?? '', money(num(r.sum))]),
          limit,
        ),
      );
    }),
  );
}


