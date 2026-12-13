import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { SOLD, olapSum, period, num, fmtDay, addDays, daysBetween, type Row } from '../iiko/olap.js';
import { money, pct, delta, ratio, table, text, qty } from '../format.js';
import { dateFromArg, dateToArg, departmentsArg, READ_ONLY, resolveDepartments, safe, periodLabel, progress, type GetClient } from './common.js';
import { chunks } from '../iiko/olap.js';

/** User-facing breakdowns → iiko OLAP fields (SALES report). */
export const SALES_GROUPS = {
  point: 'Department',
  day: 'OpenDate.Typed',
  month: 'Mounth',
  weekday: 'DayOfWeekOpen',
  hour: 'HourOpen',
  order_type: 'OrderType',
  service_mode: 'OrderServiceType',
  section: 'RestaurantSection',
  payment_type: 'PayTypes',
  waiter: 'OrderWaiter.Name',
  cashier: 'Cashier',
  dish_group: 'DishGroup',
  dish_group_top: 'DishGroup.TopParent',
  dish: 'DishName',
} as const;
type SalesGroup = keyof typeof SALES_GROUPS;
const groupEnum = z.enum(Object.keys(SALES_GROUPS) as [SalesGroup, ...SalesGroup[]]);
const ORDERED: SalesGroup[] = ['day', 'month', 'weekday', 'hour'];

const F = {
  revenue: 'DishDiscountSumInt',
  gross: 'DishSumInt',
  discount: 'DiscountSum',
  checks: 'UniqOrderId',
  guests: 'GuestNum',
  cost: 'ProductCostBase.ProductCost',
  qty: 'DishAmountInt',
};

interface Totals { revenue: number; gross: number; discount: number; checks: number; guests: number; cost: number }
const totalsOf = (rows: Row[]): Totals =>
  rows.reduce<Totals>(
    (t, r) => ({
      revenue: t.revenue + num(r[F.revenue]),
      gross: t.gross + num(r[F.gross]),
      discount: t.discount + num(r[F.discount]),
      checks: t.checks + num(r[F.checks]),
      guests: t.guests + num(r[F.guests]),
      cost: t.cost + num(r[F.cost]),
    }),
    { revenue: 0, gross: 0, discount: 0, checks: 0, guests: 0, cost: 0 },
  );

function sortRows(rows: Row[], groupFields: string[], ordered: boolean) {
  return ordered
    ? rows.sort((a, b) => groupFields.map((f) => String(a[f] ?? '')).join('|').localeCompare(groupFields.map((f) => String(b[f] ?? '')).join('|')))
    : rows.sort((a, b) => num(b[F.revenue]) - num(a[F.revenue]));
}

export function registerSalesTools(server: McpServer, getClient: GetClient) {
  server.registerTool(
    'sales_summary',
    {
      title: 'Sales summary',
      description:
        'Revenue, number of checks, guests, average check, revenue per guest, discounts, cost of goods and food cost % for a period. ' +
        'Optionally broken down by up to 2 dimensions (point, day, month, weekday, hour, order type, payment type, waiter, cashier, dish group). ' +
        'Revenue excludes deleted orders and dishes, as in iikoOffice.',
      inputSchema: {
        date_from: dateFromArg,
        date_to: dateToArg,
        points: departmentsArg,
        group_by: z.array(groupEnum).max(2).optional().describe('Up to 2 breakdowns, e.g. ["point"] or ["day"] or ["point","hour"].'),
      },
      annotations: { title: 'Sales summary', ...READ_ONLY },
    },
    safe(async ({ date_from, date_to, points, group_by }, extra) => {
      const client = getClient();
      const p = period(date_from, date_to);
      const departments = await resolveDepartments(client, points);
      const groups = (group_by ?? []) as SalesGroup[];
      const groupFields = groups.map((g) => SALES_GROUPS[g]);
      const dishLevel = groups.some((g) => g.startsWith('dish'));
      const sum = [F.revenue, F.gross, F.discount, F.checks, F.cost, ...(dishLevel ? [] : [F.guests])];
      const rows = await olapSum(client, { reportType: 'SALES', groupBy: groupFields, sum, filters: SOLD, period: p, departments, onProgress: progress(extra, 'Loading months from iiko')(chunks(p).length) });
      const t = totalsOf(rows);
      const head = [
        `**Sales ${periodLabel(date_from, date_to)}${departments ? ' · ' + departments.join(', ') : ' · all points'}**`,
        `Revenue ${money(t.revenue)} · checks ${money(t.checks)} · average check ${money(ratio(t.revenue, t.checks))}` +
          (dishLevel ? '' : ` · guests ${money(t.guests)} · per guest ${money(ratio(t.revenue, t.guests))}`) +
          ` · discounts ${money(t.discount)} (${pct(t.discount, t.gross)}) · cost ${money(t.cost)} · food cost ${pct(t.cost, t.revenue)}`,
      ].join('\n');
      if (!groups.length) return text(head);
      sortRows(rows, groupFields, groups.every((g) => ORDERED.includes(g)));
      const body = table(
        [...groups, 'revenue', 'share', 'checks', 'avg check', ...(dishLevel ? [] : ['guests']), 'discount', 'food cost'],
        rows.map((r) => [
          ...groupFields.map((f) => String(r[f] ?? '—')),
          money(num(r[F.revenue])),
          pct(num(r[F.revenue]), t.revenue),
          money(num(r[F.checks])),
          money(ratio(num(r[F.revenue]), num(r[F.checks]))),
          ...(dishLevel ? [] : [money(num(r[F.guests]))]),
          money(num(r[F.discount])),
          pct(num(r[F.cost]), num(r[F.revenue])),
        ]),
      );
      return text(head, body, groups.includes('dish_group') || groups.includes('dish') ? '_"checks" for dish rows = checks that contain the dish._' : undefined);
    }),
  );

  server.registerTool(
    'sales_compare',
    {
      title: 'Compare periods',
      description:
        'Compares revenue, checks, average check and food cost of a period with the previous period of the same length, ' +
        'a year earlier (previous_year: 364 days back, so weekdays match — best for restaurants; previous_year_date: same calendar dates), ' +
        'or any other period. Optionally by point, dish group, order type or payment type.',
      inputSchema: {
        date_from: dateFromArg,
        date_to: dateToArg,
        compare_to: z.enum(['previous_period', 'previous_year', 'previous_year_date', 'custom']).default('previous_period'),
        base_from: z.string().optional().describe('For compare_to=custom: first day of the base period.'),
        base_to: z.string().optional().describe('For compare_to=custom: last day of the base period.'),
        points: departmentsArg,
        group_by: z.enum(['none', 'point', 'dish_group', 'dish_group_top', 'order_type', 'payment_type', 'weekday', 'hour']).default('none'),
      },
      annotations: { title: 'Compare periods', ...READ_ONLY },
    },
    safe(async ({ date_from, date_to, compare_to, base_from, base_to, points, group_by }, extra) => {
      const client = getClient();
      const cur = period(date_from, date_to);
      let base;
      if (compare_to === 'custom') {
        if (!base_from || !base_to) throw new Error('For compare_to=custom give base_from and base_to.');
        base = period(base_from, base_to);
      } else if (compare_to === 'previous_year') {
        base = { from: addDays(cur.from, -364), to: addDays(cur.to, -364) };
      } else if (compare_to === 'previous_year_date') {
        const shift = (d: Date) => new Date(Date.UTC(d.getUTCFullYear() - 1, d.getUTCMonth(), d.getUTCDate()));
        base = { from: shift(cur.from), to: shift(cur.to) };
      } else {
        const len = daysBetween(cur.from, cur.to);
        base = { from: addDays(cur.from, -len), to: addDays(cur.from, -1) };
      }
      const departments = await resolveDepartments(client, points);
      const field = group_by === 'none' ? undefined : SALES_GROUPS[group_by as SalesGroup];
      const groupBy = field ? [field] : [];
      const sum = [F.revenue, F.checks, F.cost];
      const tick = progress(extra, 'Loading months from iiko')(chunks(cur).length + chunks(base).length);
      const a = await olapSum(client, { reportType: 'SALES', groupBy, sum, filters: SOLD, period: cur, departments, onProgress: tick });
      const b = await olapSum(client, { reportType: 'SALES', groupBy, sum, filters: SOLD, period: base, departments, onProgress: tick });
      const ta = totalsOf(a), tb = totalsOf(b);
      const label = (x: { from: Date; to: Date }) => periodLabel(fmtDay(x.from), fmtDay(x.to));
      const head = [
        `**${label(cur)} vs ${label(base)}${departments ? ' · ' + departments.join(', ') : ''}**`,
        table(
          ['', 'current', 'base', 'change'],
          [
            ['revenue', money(ta.revenue), money(tb.revenue), delta(ta.revenue, tb.revenue)],
            ['checks', money(ta.checks), money(tb.checks), delta(ta.checks, tb.checks)],
            ['average check', money(ratio(ta.revenue, ta.checks)), money(ratio(tb.revenue, tb.checks)), delta(ratio(ta.revenue, ta.checks), ratio(tb.revenue, tb.checks))],
            ['food cost', pct(ta.cost, ta.revenue), pct(tb.cost, tb.revenue), ''],
          ],
        ),
      ].join('\n');
      if (!field) return text(head);
      const keys = new Set([...a, ...b].map((r) => String(r[field] ?? '—')));
      const by = (rows: Row[]) => new Map(rows.map((r) => [String(r[field] ?? '—'), r]));
      const ma = by(a), mb = by(b);
      const rows = [...keys]
        .map((k) => ({ k, ra: num(ma.get(k)?.[F.revenue]), rb: num(mb.get(k)?.[F.revenue]), ca: num(ma.get(k)?.[F.checks]), cb: num(mb.get(k)?.[F.checks]), ka: num(ma.get(k)?.[F.cost]) }))
        .sort((x, y) => Math.abs(y.ra - y.rb) - Math.abs(x.ra - x.rb));
      const body = table(
        [group_by, 'revenue', 'base', 'change', 'diff', 'checks change', 'avg check change', 'food cost'],
        rows.map((r) => [r.k, money(r.ra), money(r.rb), delta(r.ra, r.rb), money(r.ra - r.rb), delta(r.ca, r.cb), delta(ratio(r.ra, r.ca), ratio(r.rb, r.cb)), pct(r.ka, r.ra)]),
      );
      return text(head, `By ${group_by}, biggest changes first:`, body);
    }),
  );

  server.registerTool(
    'top_dishes',
    {
      title: 'Top and bottom dishes',
      description:
        'Best or worst selling dishes for a period: quantity, revenue, cost, profit and food cost %. ' +
        'Sort by revenue, quantity, profit or food cost; filter by dish group name.',
      inputSchema: {
        date_from: dateFromArg,
        date_to: dateToArg,
        points: departmentsArg,
        sort_by: z.enum(['revenue', 'quantity', 'profit', 'food_cost']).default('revenue'),
        order: z.enum(['top', 'bottom']).default('top').describe('"bottom" shows the weakest dishes (for food_cost: the lowest %).'),
        dish_group: z.string().optional().describe('Only dishes whose group name contains this text.'),
        min_revenue_share: z.number().min(0).max(100).optional().describe('Hide dishes with less than this % of revenue. Default 0.2 when sorting by food_cost, otherwise 0.'),
        limit: z.number().int().min(1).max(200).default(20),
      },
      annotations: { title: 'Top dishes', ...READ_ONLY },
    },
    safe(async ({ date_from, date_to, points, sort_by, order, dish_group, min_revenue_share, limit }) => {
      const client = getClient();
      const departments = await resolveDepartments(client, points);
      let rows = await olapSum(client, {
        reportType: 'SALES',
        groupBy: ['DishName', 'DishGroup'],
        sum: [F.qty, F.revenue, F.cost],
        filters: SOLD,
        period: period(date_from, date_to),
        departments,
      });
      if (dish_group) rows = rows.filter((r) => String(r.DishGroup ?? '').toLowerCase().includes(dish_group.toLowerCase()));
      rows = rows.filter((r) => num(r[F.qty]) > 0);
      const allRevenue = rows.reduce((s, r) => s + num(r[F.revenue]), 0);
      const minShare = min_revenue_share ?? (sort_by === 'food_cost' ? 0.2 : 0);
      const before = rows.length;
      if (minShare > 0 && allRevenue) rows = rows.filter((r) => (num(r[F.revenue]) / allRevenue) * 100 >= minShare);
      const hidden = before - rows.length;
      const metric = (r: Row) =>
        sort_by === 'quantity' ? num(r[F.qty]) : sort_by === 'profit' ? num(r[F.revenue]) - num(r[F.cost]) : sort_by === 'food_cost' ? ratio(num(r[F.cost]), num(r[F.revenue])) : num(r[F.revenue]);
      rows.sort((a, b) => (order === 'top' ? metric(b) - metric(a) : metric(a) - metric(b)));
      const total = allRevenue;
      return text(
        `**${order === 'top' ? 'Top' : 'Bottom'} ${limit} dishes by ${sort_by}, ${periodLabel(date_from, date_to)}** (${before} dishes sold, revenue ${money(total)})`,
        table(
          ['dish', 'group', 'qty', 'revenue', 'share', 'avg price', 'cost', 'profit', 'food cost'],
          rows.slice(0, limit).map((r) => [
            String(r.DishName ?? '—'),
            String(r.DishGroup ?? '—'),
            qty(num(r[F.qty])),
            money(num(r[F.revenue])),
            pct(num(r[F.revenue]), total),
            money(ratio(num(r[F.revenue]), num(r[F.qty]))),
            money(num(r[F.cost])),
            money(num(r[F.revenue]) - num(r[F.cost])),
            pct(num(r[F.cost]), num(r[F.revenue])),
          ]),
          limit,
        ),
        hidden ? `_${hidden} dishes under ${minShare}% of revenue are not ranked._` : undefined,
      );
    }),
  );

  server.registerTool(
    'food_cost',
    {
      title: 'Food cost',
      description:
        'Cost of goods and food cost % (cost / revenue) by dish group, dish, point, day or month, highest food cost first. ' +
        'Use it to find what eats the margin. Cost is the iiko cost price at the moment of sale.',
      inputSchema: {
        date_from: dateFromArg,
        date_to: dateToArg,
        points: departmentsArg,
        group_by: z.enum(['dish_group_top', 'dish_group', 'dish', 'point', 'day', 'month']).default('dish_group'),
        min_revenue_share: z.number().min(0).max(100).default(0.5).describe('Hide rows with less than this % of revenue (noise). 0 to show all.'),
      },
      annotations: { title: 'Food cost', ...READ_ONLY },
    },
    safe(async ({ date_from, date_to, points, group_by, min_revenue_share }) => {
      const client = getClient();
      const departments = await resolveDepartments(client, points);
      const field = SALES_GROUPS[group_by as SalesGroup];
      const rows = await olapSum(client, { reportType: 'SALES', groupBy: [field], sum: [F.revenue, F.cost], filters: SOLD, period: period(date_from, date_to), departments });
      const t = totalsOf(rows);
      const ordered = group_by === 'day' || group_by === 'month';
      const shown = rows
        .filter((r) => ordered || !t.revenue || (num(r[F.revenue]) / t.revenue) * 100 >= min_revenue_share)
        .sort((a, b) =>
          ordered ? String(a[field]).localeCompare(String(b[field])) : ratio(num(b[F.cost]), num(b[F.revenue])) - ratio(num(a[F.cost]), num(a[F.revenue])),
        );
      return text(
        `**Food cost ${periodLabel(date_from, date_to)}${departments ? ' · ' + departments.join(', ') : ''}: ${pct(t.cost, t.revenue)}** (revenue ${money(t.revenue)}, cost ${money(t.cost)}, gross profit ${money(t.revenue - t.cost)})`,
        table(
          [group_by, 'food cost', 'revenue', 'share', 'cost', 'gross profit'],
          shown.map((r) => [
            String(r[field] ?? '—'),
            pct(num(r[F.cost]), num(r[F.revenue])),
            money(num(r[F.revenue])),
            pct(num(r[F.revenue]), t.revenue),
            money(num(r[F.cost])),
            money(num(r[F.revenue]) - num(r[F.cost])),
          ]),
        ),
        rows.length > shown.length ? `_${rows.length - shown.length} small rows hidden (under ${min_revenue_share}% of revenue)._` : undefined,
        (() => {
          const zero = rows.filter((r) => num(r[F.revenue]) > 0 && num(r[F.cost]) === 0);
          return zero.length
            ? `⚠ Revenue without any cost (missing or empty recipe cards?): ${zero.map((r) => `${r[field] ?? '—'} (${money(num(r[F.revenue]))})`).slice(0, 15).join(', ')}. This understates food cost.`
            : undefined;
        })(),
      );
    }),
  );

  server.registerTool(
    'payments',
    {
      title: 'Payment types',
      description: 'Revenue and checks by payment type (cash, cards, aggregators, bonuses…), optionally by point or day.',
      inputSchema: {
        date_from: dateFromArg,
        date_to: dateToArg,
        points: departmentsArg,
        group_by: z.enum(['none', 'point', 'day']).default('none'),
      },
      annotations: { title: 'Payment types', ...READ_ONLY },
    },
    safe(async ({ date_from, date_to, points, group_by }) => {
      const client = getClient();
      const departments = await resolveDepartments(client, points);
      const extra = group_by === 'none' ? [] : [SALES_GROUPS[group_by as SalesGroup]];
      const rows = await olapSum(client, { reportType: 'SALES', groupBy: [...extra, 'PayTypes'], sum: [F.revenue, F.checks], filters: SOLD, period: period(date_from, date_to), departments });
      const t = totalsOf(rows);
      rows.sort((a, b) => (extra[0] ? String(a[extra[0]]).localeCompare(String(b[extra[0]])) : 0) || num(b[F.revenue]) - num(a[F.revenue]));
      return text(
        `**Payments ${periodLabel(date_from, date_to)}** · revenue ${money(t.revenue)}`,
        table(
          [...(extra[0] ? [group_by] : []), 'payment type', 'revenue', 'share', 'checks'],
          rows.map((r) => [...(extra[0] ? [String(r[extra[0]] ?? '—')] : []), String(r.PayTypes ?? '—'), money(num(r[F.revenue])), pct(num(r[F.revenue]), t.revenue), money(num(r[F.checks]))]),
        ),
        '_A check paid with two payment types is counted in both rows._',
      );
    }),
  );
}

