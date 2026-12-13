import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { SOLD, olapSum, period, num, include, addDays, type Row, type Period } from '../iiko/olap.js';
import { money, pct, ratio, table, text } from '../format.js';
import { dateFromArg, dateToArg, departmentsArg, READ_ONLY, resolveDepartments, safe, periodLabel, type GetClient } from './common.js';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** How many times each weekday (0 = Monday) occurs in the period. */
export function weekdayCounts(p: Period): number[] {
  const n = [0, 0, 0, 0, 0, 0, 0];
  for (let d = p.from; d <= p.to; d = addDays(d, 1)) n[(d.getUTCDay() + 6) % 7]++;
  return n;
}

/** iiko DayOfWeekOpen looks like "1. Понедельник" / "1. Monday" → 0..6 (Monday = 0). */
export function weekdayIndex(v: unknown): number {
  const m = /^(\d)/.exec(String(v ?? ''));
  return m ? Number(m[1]) - 1 : -1;
}

/** Seconds → "m:ss". */
export function mmss(sec: number | null): string {
  if (sec === null || !Number.isFinite(sec)) return '—';
  const s = Math.round(sec);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

const KITCHEN = {
  'Cooking.GuestWaitTime.Avg': 'guest wait',
  'Cooking.CookingDuration.Avg': 'cooking',
  'Cooking.ServeTime.Avg': 'serving',
  'Cooking.StartDelayTime.Avg': 'start delay',
  'Cooking.CookingLateTime.Avg': 'cooking late',
  'Cooking.FeedLateTime.Avg': 'serving late',
} as const;
const KITCHEN_BY = { point: 'Department', cooking_place: 'CookingPlace', dish_group: 'DishGroup', dish: 'DishName', hour: 'HourOpen', weekday: 'DayOfWeekOpen', waiter: 'OrderWaiter.Name' } as const;

const DELIVERY_BY = {
  point: 'Department',
  service_type: 'Delivery.ServiceType',
  courier: 'Delivery.Courier',
  zone: 'Delivery.Zone',
  source: 'Delivery.SourceKey',
  day: 'OpenDate.Typed',
  hour: 'HourOpen',
  weekday: 'DayOfWeekOpen',
} as const;
const IS_DELIVERY = { 'Delivery.IsDelivery': include(['DELIVERY_ORDER']) };

const CHANNEL_BY = { order_type: 'OrderType', service_mode: 'OrderServiceType', section: 'RestaurantSection', point: 'Department' } as const;

/** Merges rows by `field`, averaging each time weighted by dishes and ignoring zero/empty values (no tracking). */
export function mergeTimes(rows: Row[], field: string, times: string[]): Row[] {
  const by = new Map<string, { row: Row; s: Record<string, number>; w: Record<string, number> }>();
  for (const r of rows) {
    const k = String(r[field] ?? '');
    let a = by.get(k);
    if (!a) by.set(k, (a = { row: { [field]: r[field], DishAmountInt: 0 }, s: {}, w: {} }));
    const dishes = num(r.DishAmountInt);
    a.row.DishAmountInt = num(a.row.DishAmountInt) + dishes;
    for (const f of times) {
      if (!(num(r[f]) > 0)) continue;
      a.s[f] = (a.s[f] ?? 0) + num(r[f]) * dishes;
      a.w[f] = (a.w[f] ?? 0) + dishes;
    }
  }
  return [...by.values()].map(({ row, s, w }) => {
    for (const f of times) row[f] = w[f] ? s[f] / w[f] : null;
    return row;
  });
}

export function registerServiceTools(server: McpServer, getClient: GetClient) {
  server.registerTool(
    'busy_hours',
    {
      title: 'Busy hours by weekday',
      description:
        'Heat map of an average day: revenue, checks or guests for each hour × weekday, averaged over the weeks in the period ' +
        '(e.g. "an average Friday 19:00"). Shows peak and quiet hours — for staffing, opening hours and happy-hour decisions. Use 4–8 weeks for stable numbers.',
      inputSchema: {
        date_from: dateFromArg,
        date_to: dateToArg,
        points: departmentsArg,
        metric: z.enum(['revenue', 'checks', 'guests']).default('revenue'),
      },
      annotations: { title: 'Busy hours', ...READ_ONLY },
    },
    safe(async ({ date_from, date_to, points, metric }) => {
      const client = getClient();
      const p = period(date_from, date_to);
      const departments = await resolveDepartments(client, points);
      const field = { revenue: 'DishDiscountSumInt', checks: 'UniqOrderId', guests: 'GuestNum' }[metric];
      const rows = await olapSum(client, { reportType: 'SALES', groupBy: ['DayOfWeekOpen', 'HourOpen'], sum: [field], filters: SOLD, period: p, departments });
      const counts = weekdayCounts(p);
      const grid = new Map<string, number[]>();
      for (const r of rows) {
        const wd = weekdayIndex(r.DayOfWeekOpen);
        const hour = String(r.HourOpen ?? '').padStart(2, '0');
        if (wd < 0 || !counts[wd]) continue;
        const line = grid.get(hour) ?? [0, 0, 0, 0, 0, 0, 0];
        line[wd] += num(r[field]) / counts[wd];
        grid.set(hour, line);
      }
      if (!grid.size) return text(`_No sales in ${periodLabel(date_from, date_to)}._`);
      const hours = [...grid.keys()].sort();
      const cells: Array<{ wd: number; hour: string; v: number }> = [];
      for (const h of hours) grid.get(h)!.forEach((v, wd) => counts[wd] && cells.push({ wd, hour: h, v }));
      const nonZero = cells.filter((c) => c.v > 0).sort((a, b) => b.v - a.v);
      const fmt = (c: { wd: number; hour: string; v: number }) => `${WEEKDAYS[c.wd]} ${c.hour}:00 — ${money(c.v)}`;
      const dayTotals = WEEKDAYS.map((_, wd) => hours.reduce((s, h) => s + grid.get(h)![wd], 0));
      return text(
        `**Average ${metric} per hour, ${periodLabel(date_from, date_to)}${departments ? ' · ' + departments.join(', ') : ''}** (weeks in period: ${Math.min(...counts.filter(Boolean))}–${Math.max(...counts)})`,
        table(
          ['hour', ...WEEKDAYS, 'avg day'],
          [
            ...hours.map((h) => {
              const line = grid.get(h)!;
              const used = line.filter((_, wd) => counts[wd]);
              return [`${h}:00`, ...line.map((v, wd) => (counts[wd] ? money(v) : '—')), money(used.reduce((s, v) => s + v, 0) / (used.length || 1))];
            }),
            ['**day total**', ...dayTotals.map((v, wd) => (counts[wd] ? money(v) : '—')), money(dayTotals.reduce((s, v) => s + v, 0) / (counts.filter(Boolean).length || 1))],
          ],
          30,
        ),
        `Peak hours: ${nonZero.slice(0, 5).map(fmt).join('; ')}.\nQuietest open hours: ${nonZero.slice(-5).reverse().map(fmt).join('; ')}.`,
      );
    }),
  );

  server.registerTool(
    'kitchen_speed',
    {
      title: 'Kitchen and service speed',
      description:
        'How long guests wait for dishes: average guest wait, cooking time, serving time and lateness, by point, kitchen (cooking place), dish group, dish, hour, weekday or waiter. ' +
        'iiko records these times only where cooks mark dishes on a kitchen display (KDS) or the cooking flow is used; otherwise the tool says there is no data.',
      inputSchema: {
        date_from: dateFromArg,
        date_to: dateToArg,
        points: departmentsArg,
        group_by: z.enum(['point', 'cooking_place', 'dish_group', 'dish', 'hour', 'weekday', 'waiter']).default('point'),
        min_dishes: z.number().int().min(0).default(20).describe('Hide rows with fewer dishes (noisy averages).'),
        limit: z.number().int().min(1).max(200).default(40),
      },
      annotations: { title: 'Kitchen speed', ...READ_ONLY },
    },
    safe(async ({ date_from, date_to, points, group_by, min_dishes, limit }) => {
      const client = getClient();
      const departments = await resolveDepartments(client, points);
      const field = KITCHEN_BY[group_by];
      const fields = Object.keys(KITCHEN) as Array<keyof typeof KITCHEN>;
      // Split by point too: points without a kitchen display report 0, which must not dilute the averages of the others.
      const raw = await olapSum(client, {
        reportType: 'SALES', groupBy: field === 'Department' ? [field] : [field, 'Department'], sum: ['DishAmountInt'], avg: Object.fromEntries(fields.map((f) => [f, 'DishAmountInt'])),
        filters: SOLD, period: period(date_from, date_to), departments,
      });
      const rows = mergeTimes(raw, field, fields);
      const used = fields.filter((f) => rows.some((r) => num(r[f]) > 0));
      if (!used.length) {
        return text(`**No kitchen timing data for ${periodLabel(date_from, date_to)}.** iiko records cooking and waiting times only when cooks mark dishes on a kitchen display (KDS) or use the cooking flow in iikoFront.`);
      }
      const shown = rows.filter((r) => num(r.DishAmountInt) >= min_dishes && used.some((f) => r[f] !== null));
      const main = used.includes('Cooking.GuestWaitTime.Avg') ? 'Cooking.GuestWaitTime.Avg' : used[0];
      const ordered = group_by === 'hour' || group_by === 'weekday';
      shown.sort((a, b) => (ordered ? String(a[field]).localeCompare(String(b[field])) : num(b[main]) - num(a[main])));
      const dishes = shown.reduce((s, r) => s + num(r.DishAmountInt), 0);
      const overall = (f: string) => {
        const w = shown.filter((r) => r[f] !== null).reduce((s, r) => s + num(r.DishAmountInt), 0);
        return w ? shown.reduce((s, r) => s + (r[f] === null ? 0 : num(r[f]) * num(r.DishAmountInt)), 0) / w : null;
      };
      return text(
        `**Kitchen and service speed, ${periodLabel(date_from, date_to)}${departments ? ' · ' + departments.join(', ') : ''}** (min:sec, average per dish; ${money(dishes)} dishes)\n` +
          used.map((f) => `${KITCHEN[f]} ${mmss(overall(f))}`).join(' · '),
        table(
          [group_by, 'dishes', ...used.map((f) => KITCHEN[f])],
          shown.map((r) => [String(r[field] ?? '—'), money(num(r.DishAmountInt)), ...used.map((f) => mmss(r[f] === null ? null : num(r[f])))]),
          limit,
        ),
        ordered ? undefined : `_Sorted by ${KITCHEN[main as keyof typeof KITCHEN]}, slowest first. Lateness = time beyond the cooking/serving norm set for the dish in iiko._`,
      );
    }),
  );

  server.registerTool(
    'deliveries',
    {
      title: 'Delivery and pickup orders',
      description:
        'Delivery orders from iiko delivery (couriers and pickup): orders, revenue, average check, average delay against the promised time, ' +
        'share of late orders, average time on the road — by point, service type (courier / pickup), courier, zone, source, day, hour or weekday. ' +
        'Only orders created as deliveries in iiko; aggregator orders typed in as ordinary orders are in sales_channels.',
      inputSchema: {
        date_from: dateFromArg,
        date_to: dateToArg,
        points: departmentsArg,
        group_by: z.enum(['point', 'service_type', 'courier', 'zone', 'source', 'day', 'hour', 'weekday']).default('point'),
        late_after_minutes: z.number().int().min(0).max(240).default(0).describe('An order counts as late when its delay is more than this many minutes.'),
        limit: z.number().int().min(1).max(200).default(40),
      },
      annotations: { title: 'Deliveries', ...READ_ONLY },
    },
    safe(async ({ date_from, date_to, points, group_by, late_after_minutes, limit }) => {
      const client = getClient();
      const p = period(date_from, date_to);
      const departments = await resolveDepartments(client, points);
      const field = DELIVERY_BY[group_by];
      const rows = await olapSum(client, {
        reportType: 'DELIVERIES', groupBy: [field], sum: ['UniqOrderId', 'DishDiscountSumInt'],
        avg: { 'Delivery.DelayAvg': 'UniqOrderId', 'Delivery.WayDurationAvg': 'UniqOrderId' },
        filters: IS_DELIVERY, period: p, departments,
      });
      if (!rows.some((r) => num(r.UniqOrderId) > 0)) return text(`**No delivery orders in iiko for ${periodLabel(date_from, date_to)}.**`);
      const delays = await olapSum(client, { reportType: 'DELIVERIES', groupBy: [field, 'Delivery.Delay'], sum: ['UniqOrderId'], filters: IS_DELIVERY, period: p, departments });
      const late = new Map<string, { late: number; late15: number; known: number }>();
      for (const r of delays) {
        if (r['Delivery.Delay'] === null || r['Delivery.Delay'] === undefined) continue;
        const k = String(r[field] ?? '');
        const d = num(r['Delivery.Delay']), n = num(r.UniqOrderId);
        const a = late.get(k) ?? { late: 0, late15: 0, known: 0 };
        a.known += n;
        if (d > late_after_minutes) a.late += n;
        if (d > 15) a.late15 += n;
        late.set(k, a);
      }
      const ordered = ['day', 'hour', 'weekday'].includes(group_by);
      rows.sort((a, b) => (ordered ? String(a[field]).localeCompare(String(b[field])) : num(b.UniqOrderId) - num(a.UniqOrderId)));
      const orders = rows.reduce((s, r) => s + num(r.UniqOrderId), 0);
      const revenue = rows.reduce((s, r) => s + num(r.DishDiscountSumInt), 0);
      const all = [...late.values()].reduce((s, a) => ({ late: s.late + a.late, late15: s.late15 + a.late15, known: s.known + a.known }), { late: 0, late15: 0, known: 0 });
      const road = rows.some((r) => num(r['Delivery.WayDurationAvg']) > 0);
      return text(
        `**Delivery orders, ${periodLabel(date_from, date_to)}${departments ? ' · ' + departments.join(', ') : ''}**\n` +
          `Orders ${money(orders)} · revenue ${money(revenue)} · average check ${money(ratio(revenue, orders))} · late (>${late_after_minutes} min) ${pct(all.late, all.known)} · over 15 min late ${pct(all.late15, all.known)}`,
        table(
          [group_by, 'orders', 'revenue', 'avg check', 'avg delay, min', `late >${late_after_minutes} min`, 'late >15 min', ...(road ? ['on the road, min'] : [])],
          rows.map((r) => {
            const l = late.get(String(r[field] ?? ''));
            return [
              String(r[field] ?? '—'), money(num(r.UniqOrderId)), money(num(r.DishDiscountSumInt)), money(ratio(num(r.DishDiscountSumInt), num(r.UniqOrderId))),
              r['Delivery.DelayAvg'] === null ? '—' : num(r['Delivery.DelayAvg']).toFixed(1),
              l ? pct(l.late, l.known) : '—', l ? pct(l.late15, l.known) : '—',
              ...(road ? [r['Delivery.WayDurationAvg'] === null ? '—' : num(r['Delivery.WayDurationAvg']).toFixed(0)] : []),
            ];
          }),
          limit,
        ),
        '_Delay = minutes after the time promised to the guest, as iiko records it. Orders without a recorded delay are not counted in the late %._',
      );
    }),
  );

  server.registerTool(
    'sales_channels',
    {
      title: 'Sales by channel',
      description:
        'Revenue by channel: order type (dine-in, takeaway, delivery, aggregator types set up in iiko), service mode, restaurant section (hall, bar, terrace) and point — ' +
        'with share, checks, average check, guests, discount % and food cost %. Use it to see how dine-in, takeaway and delivery compare.',
      inputSchema: {
        date_from: dateFromArg,
        date_to: dateToArg,
        points: departmentsArg,
        group_by: z.array(z.enum(['order_type', 'service_mode', 'section', 'point'])).min(1).max(2).default(['order_type']),
        limit: z.number().int().min(1).max(200).default(60),
      },
      annotations: { title: 'Sales channels', ...READ_ONLY },
    },
    safe(async ({ date_from, date_to, points, group_by, limit }) => {
      const client = getClient();
      const departments = await resolveDepartments(client, points);
      const fields = group_by.map((g) => CHANNEL_BY[g]);
      const rows = await olapSum(client, {
        reportType: 'SALES', groupBy: fields, filters: SOLD, period: period(date_from, date_to), departments,
        sum: ['DishDiscountSumInt', 'DishSumInt', 'DiscountSum', 'UniqOrderId', 'GuestNum', 'ProductCostBase.ProductCost'],
      });
      const total = rows.reduce((s, r) => s + num(r.DishDiscountSumInt), 0);
      rows.sort((a, b) => num(b.DishDiscountSumInt) - num(a.DishDiscountSumInt));
      const cell = (r: Row, f: string) => {
        const v = r[f];
        if (v !== null && v !== undefined && v !== '') return String(v);
        return f === 'OrderType' ? '— (no order type)' : '—';
      };
      return text(
        `**Sales by ${group_by.join(' × ')}, ${periodLabel(date_from, date_to)}${departments ? ' · ' + departments.join(', ') : ''}** — revenue ${money(total)}`,
        table(
          [...group_by, 'revenue', 'share', 'checks', 'avg check', 'guests', 'discount %', 'food cost'],
          rows.map((r) => [
            ...fields.map((f) => cell(r, f)), money(num(r.DishDiscountSumInt)), pct(num(r.DishDiscountSumInt), total), money(num(r.UniqOrderId)),
            money(ratio(num(r.DishDiscountSumInt), num(r.UniqOrderId))), money(num(r.GuestNum)), pct(num(r.DiscountSum), num(r.DishSumInt)),
            pct(num(r['ProductCostBase.ProductCost']), num(r.DishDiscountSumInt)),
          ]),
          limit,
        ),
        fields.includes('OrderType') ? '_"No order type" — orders where the cashier did not pick a type (common in fast food); aggregator names are order types set up in iiko._' : undefined,
      );
    }),
  );
}
