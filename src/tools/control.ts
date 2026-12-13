import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { SOLD, olapSum, period, num, include, exclude, chunks, fmtDay, type Filter } from '../iiko/olap.js';
import { directory, employeeNames } from '../iiko/directory.js';
import { money, pct, ratio, table, text, qty } from '../format.js';
import { dateFromArg, dateToArg, departmentsArg, READ_ONLY, resolveDepartments, safe, periodLabel, type GetClient } from './common.js';

const BY = {
  point: 'Department',
  day: 'OpenDate.Typed',
  hour: 'HourOpen',
  dish: 'DishName',
  waiter: 'OrderWaiter.Name',
  cashier: 'Cashier',
  authorized_by: 'AuthUser',
  written_off_to: 'WriteoffUser',
} as const;
type By = keyof typeof BY | 'reason';

const KIND = {
  voids: {
    title: 'Deleted dishes and orders',
    filters: { DeletedWithWriteoff: exclude(['NOT_DELETED']) } as Record<string, Filter>,
    reason: 'RemovalType',
    sum: ['DishSumInt', 'DishAmountInt', 'UniqOrderId'],
    defaults: ['point', 'reason', 'authorized_by'] as By[],
    extra: ['DeletedWithWriteoff'],
  },
  discounts: {
    title: 'Discounts',
    filters: SOLD,
    reason: 'OrderDiscount.Type',
    sum: ['DiscountSum', 'DishSumInt', 'UniqOrderId'],
    defaults: ['point', 'reason', 'cashier'] as By[],
    extra: [],
  },
  returns: {
    title: 'Returned (storned) checks',
    filters: { Storned: include(['TRUE']) } as Record<string, Filter>,
    reason: 'RemovalType',
    sum: ['DishSumInt', 'DishReturnSum', 'UniqOrderId'],
    defaults: ['point', 'cashier'] as By[],
    extra: [],
  },
};

export function registerControlTools(server: McpServer, getClient: GetClient) {
  server.registerTool(
    'voids_and_discounts',
    {
      title: 'Voids, discounts and returns',
      description:
        'Loss-prevention report. kind=voids: dishes and orders deleted after being entered (with or without write-off), ' +
        'by reason and by the employee who authorised the deletion. kind=discounts: discounts by type and cashier, with % of the gross amount. ' +
        'kind=returns: returned (storned) checks. Use it to spot unusual employees, points or hours.',
      inputSchema: {
        kind: z.enum(['voids', 'discounts', 'returns']).default('voids'),
        date_from: dateFromArg,
        date_to: dateToArg,
        points: departmentsArg,
        group_by: z
          .array(z.enum(['point', 'reason', 'authorized_by', 'waiter', 'cashier', 'written_off_to', 'day', 'hour', 'dish']))
          .max(3)
          .optional()
          .describe('Up to 3 breakdowns. Default: voids → point, reason, authorized_by; discounts → point, reason, cashier; returns → point, cashier.'),
        limit: z.number().int().min(1).max(300).default(60),
      },
      annotations: { title: 'Voids and discounts', ...READ_ONLY },
    },
    safe(async ({ kind, date_from, date_to, points, group_by, limit }) => {
      const client = getClient();
      const k = KIND[kind];
      const departments = await resolveDepartments(client, points);
      const groups = (group_by?.length ? group_by : k.defaults) as By[];
      const fields = [...groups.map((g) => (g === 'reason' ? k.reason : BY[g])), ...k.extra];
      const rows = await olapSum(client, { reportType: 'SALES', groupBy: fields, sum: k.sum, filters: k.filters, period: period(date_from, date_to), departments });
      const main = k.sum[0];
      const shown = rows.filter((r) => num(r[main]) !== 0 || num(r.DishAmountInt) !== 0).sort((a, b) => Math.abs(num(b[main])) - Math.abs(num(a[main])));
      const total = shown.reduce((s, r) => s + num(r[main]), 0);
      const headers = [...groups, ...(kind === 'voids' ? ['write-off'] : [])];
      const cells = (r: Record<string, unknown>) => [
        ...groups.map((g) => String(r[g === 'reason' ? k.reason : BY[g as keyof typeof BY]] ?? '—')),
        ...(kind === 'voids' ? [r.DeletedWithWriteoff === 'DELETED_WITH_WRITEOFF' ? 'yes' : 'no'] : []),
      ];
      let body: string;
      if (kind === 'voids') {
        body = table([...headers, 'amount', 'share', 'dishes', 'checks'], shown.map((r) => [...cells(r), money(num(r.DishSumInt)), pct(num(r.DishSumInt), total), qty(num(r.DishAmountInt)), money(num(r.UniqOrderId))]), limit);
      } else if (kind === 'discounts') {
        body = table([...headers, 'discount', 'share', 'gross amount', 'discount %', 'checks'], shown.map((r) => [...cells(r), money(num(r.DiscountSum)), pct(num(r.DiscountSum), total), money(num(r.DishSumInt)), pct(num(r.DiscountSum), num(r.DishSumInt)), money(num(r.UniqOrderId))]), limit);
      } else {
        body = table([...headers, 'amount', 'returned', 'checks'], shown.map((r) => [...cells(r), money(num(r.DishSumInt)), money(num(r.DishReturnSum)), money(num(r.UniqOrderId))]), limit);
      }
      let context = '';
      let note: string | undefined;
      if (kind === 'voids') {
        const withReason = shown.filter((r) => String(r.RemovalType ?? '').trim() !== '' && groups.includes('reason'));
        if (groups.includes('reason')) {
          const after = withReason.reduce((s, r) => s + num(r.DishSumInt), 0);
          note =
            `With a deletion reason (usually after the dish was sent to the kitchen): **${money(after)}**. ` +
            `Without a reason (usually removed before the kitchen print — normal order edits, but large amounts by one person are worth a look): ${money(total - after)}.`;
        }
      }
      if (kind !== 'returns') {
        const sold = await olapSum(client, { reportType: 'SALES', groupBy: [], sum: ['DishDiscountSumInt'], filters: SOLD, period: period(date_from, date_to), departments });
        const revenue = num(sold[0]?.DishDiscountSumInt);
        context = ` · ${pct(total, revenue, 2)} of revenue (${money(revenue)})`;
      }
      return text(`**${k.title}, ${periodLabel(date_from, date_to)}${departments ? ' · ' + departments.join(', ') : ''}: ${money(total)}**${context}`, note, body);
    }),
  );

  server.registerTool(
    'cash_shifts',
    {
      title: 'Cash register shifts',
      description:
        'Cash register shifts for a period: point, register, opened/closed, cash and card sales, pay-ins and pay-outs, ' +
        'cash left in the drawer, book-vs-actual difference and acceptance status. Use it to check cash discipline.',
      inputSchema: {
        date_from: dateFromArg,
        date_to: dateToArg,
        points: departmentsArg,
        status: z.enum(['ANY', 'OPEN', 'CLOSED', 'ACCEPTED', 'UNACCEPTED', 'HASWARNINGS']).default('ANY').describe('HASWARNINGS = shifts marked suspicious in iikoOffice.'),
        only_with_difference: z.boolean().default(false).describe('Only shifts where the book-vs-actual difference is not zero.'),
      },
      annotations: { title: 'Cash shifts', ...READ_ONLY },
    },
    safe(async ({ date_from, date_to, points, status, only_with_difference }) => {
      const client = getClient();
      const p = period(date_from, date_to);
      const departments = await resolveDepartments(client, points);
      const dir = await directory(client);
      const people = await employeeNames(client);
      let shifts: any[] = [];
      for (const part of chunks(p)) {
        shifts.push(...(await client.getJson<any[]>('v2/cashshifts/list', { openDateFrom: fmtDay(part.from), openDateTo: fmtDay(part.to), status })));
      }
      const point = (s: any) => dir.posDepartment.get(s.pointOfSaleId) ?? '—';
      if (departments) shifts = shifts.filter((s) => departments.includes(point(s)));
      if (only_with_difference) shifts = shifts.filter((s) => num(s.cashDiff) !== 0);
      shifts.sort((a, b) => point(a).localeCompare(point(b)) || String(a.openDate).localeCompare(String(b.openDate)));
      const sum = (f: string) => shifts.reduce((s, x) => s + num(x[f]), 0);
      const time = (v?: string) => (v ? v.slice(0, 16).replace('T', ' ') : 'open');
      return text(
        `**Cash shifts ${periodLabel(date_from, date_to)}: ${shifts.length}** · cash ${money(sum('salesCash'))} · cards ${money(sum('salesCard'))} · pay-outs ${money(sum('payOut'))} · differences ${money(sum('cashDiff'))}`,
        table(
          ['point', 'shift', 'register', 'opened', 'closed', 'manager', 'cash', 'card', 'pay-in', 'pay-out', 'cash left', 'difference', 'status'],
          shifts.map((s) => [
            point(s),
            String(s.sessionNumber ?? ''),
            String(s.cashRegNumber ?? ''),
            time(s.openDate),
            time(s.closeDate),
            people.get(s.managerId) ?? people.get(s.responsibleUserId) ?? '—',
            money(num(s.salesCash)),
            money(num(s.salesCard)),
            money(num(s.payIn)),
            money(num(s.payOut)),
            money(num(s.cashRemain)),
            money(num(s.cashDiff)),
            String(s.sessionStatus ?? ''),
          ]),
          150,
        ),
        '_"difference" is iiko\'s total book-vs-actual difference; it is final only after the shift is accepted in iikoOffice._',
      );
    }),
  );
}


