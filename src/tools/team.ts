import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { SOLD, olapSum, period, num, exclude, chunks, fmtDay, addDays, type Row } from '../iiko/olap.js';
import { employeeNames } from '../iiko/directory.js';
import { IikoError } from '../iiko/errors.js';
import type { IikoClient } from '../iiko/client.js';
import { money, pct, ratio, table, text } from '../format.js';
import { dateFromArg, dateToArg, departmentsArg, READ_ONLY, resolveDepartments, safe, periodLabel, type GetClient } from './common.js';

const WHO = { waiter: 'OrderWaiter.Name', cashier: 'Cashier' } as const;

const arr = <T>(v: T | T[] | undefined | null): T[] => (v === undefined || v === null ? [] : Array.isArray(v) ? v : [v]);

interface Role { name: string; perHour: number; monthly: number }

async function roles(client: IikoClient): Promise<Map<string, Role>> {
  const list = arr<any>((await client.getXml('employees/roles'))?.employeeRoles?.role);
  return new Map(list.map((r) => [String(r.id), { name: String(r.name ?? r.code ?? '—'), perHour: num(r.paymentPerHour), monthly: num(r.steadySalary) }]));
}

export interface Shift { employee: string; role: string; point: string; day: string; hours: number | null; paid: number }

/** Clock-ins from iiko → shifts with hours. Open shifts (no end) get hours = null. */
export function toShifts(items: any[]): Shift[] {
  return items.map((a) => {
    const start = a.dateFrom ?? a.personalDateFrom;
    const end = a.dateTo ?? a.personalDateTo;
    const hours = start && end ? (new Date(end).getTime() - new Date(start).getTime()) / 3_600_000 : null;
    const p = a.paymentDetails ?? {};
    return {
      employee: String(a.employeeId ?? ''),
      role: String(a.roleId ?? ''),
      point: String(a.departmentName ?? '—'),
      day: String(start ?? '').slice(0, 10),
      hours: hours !== null && Number.isFinite(hours) && hours >= 0 ? hours : null,
      paid: num(p.regularPaymentSum) + num(p.overtimePayedSum) + num(p.otherPaymentsSum),
    };
  });
}

const LONG_SHIFT_H = 16;

export function registerTeamTools(server: McpServer, getClient: GetClient) {
  server.registerTool(
    'staff_performance',
    {
      title: 'Sales by employee',
      description:
        'Sales by waiter or cashier: revenue, share, checks, average check, guests, revenue per guest, dishes per check, ' +
        'discount % and deleted dishes (voids) for each person. Use it to compare staff, find who upsells and who gives many discounts or voids.',
      inputSchema: {
        date_from: dateFromArg,
        date_to: dateToArg,
        points: departmentsArg,
        role: z.enum(['waiter', 'cashier']).default('waiter').describe('waiter = the waiter of the order; cashier = who closed the check (for counter service).'),
        by_point: z.boolean().default(false).describe('Split each person by point.'),
        sort_by: z.enum(['revenue', 'avg_check', 'checks', 'dishes_per_check', 'discount', 'voids']).default('revenue'),
        min_checks: z.number().int().min(0).default(10).describe('Hide people with fewer checks (trainees, one-off logins).'),
        limit: z.number().int().min(1).max(200).default(40),
      },
      annotations: { title: 'Sales by employee', ...READ_ONLY },
    },
    safe(async ({ date_from, date_to, points, role, by_point, sort_by, min_checks, limit }) => {
      const client = getClient();
      const p = period(date_from, date_to);
      const departments = await resolveDepartments(client, points);
      const who = WHO[role];
      const groupBy = by_point ? [who, 'Department'] : [who];
      const sold = await olapSum(client, {
        reportType: 'SALES', groupBy, period: p, departments, filters: SOLD,
        sum: ['DishDiscountSumInt', 'DishSumInt', 'DiscountSum', 'UniqOrderId', 'GuestNum', 'DishAmountInt'],
      });
      // only deletions with a reason: those happen after the kitchen print; deletions without a reason are ordinary order edits
      const voids = await olapSum(client, {
        reportType: 'SALES', groupBy: [...groupBy, 'RemovalType'], period: p, departments, filters: { DeletedWithWriteoff: exclude(['NOT_DELETED']) }, sum: ['DishSumInt'],
      });
      const key = (r: Row) => groupBy.map((f) => String(r[f] ?? '')).join('\u0001');
      const voidBy = new Map<string, number>();
      for (const r of voids) if (String(r.RemovalType ?? '').trim()) voidBy.set(key(r), (voidBy.get(key(r)) ?? 0) + num(r.DishSumInt));
      const total = sold.reduce((s, r) => s + num(r.DishDiscountSumInt), 0);
      const rows = sold
        .map((r) => {
          const revenue = num(r.DishDiscountSumInt), checks = num(r.UniqOrderId);
          return {
            name: String(r[who] ?? '') || '— (not set)',
            point: String(r.Department ?? ''),
            revenue, checks,
            guests: num(r.GuestNum),
            avg: ratio(revenue, checks),
            dpc: ratio(num(r.DishAmountInt), checks),
            discount: num(r.DiscountSum),
            gross: num(r.DishSumInt),
            voids: voidBy.get(key(r)) ?? 0,
          };
        })
        .filter((r) => r.checks >= min_checks);
      const metric = { revenue: (r: any) => r.revenue, avg_check: (r: any) => r.avg, checks: (r: any) => r.checks, dishes_per_check: (r: any) => r.dpc, discount: (r: any) => ratio(r.discount, r.gross), voids: (r: any) => r.voids }[sort_by];
      rows.sort((a, b) => metric(b) - metric(a));
      const allChecks = rows.reduce((s, r) => s + r.checks, 0);
      const avgAll = ratio(rows.reduce((s, r) => s + r.revenue, 0), allChecks);
      return text(
        `**Sales by ${role}, ${periodLabel(date_from, date_to)}${departments ? ' · ' + departments.join(', ') : ''}** — ${rows.length} people with ≥${min_checks} checks, revenue ${money(total)}, average check ${money(avgAll)}`,
        table(
          [role, ...(by_point ? ['point'] : []), 'revenue', 'share', 'checks', 'avg check', 'vs avg', 'guests', 'per guest', 'dishes/check', 'discount %', 'voids'],
          rows.map((r) => [
            r.name, ...(by_point ? [r.point] : []), money(r.revenue), pct(r.revenue, total), money(r.checks), money(r.avg),
            avgAll ? (r.avg >= avgAll ? '+' : '') + (((r.avg - avgAll) / avgAll) * 100).toFixed(0) + '%' : '—',
            money(r.guests), money(ratio(r.revenue, r.guests)), r.dpc.toFixed(1), pct(r.discount, r.gross), money(r.voids),
          ]),
          limit,
        ),
        '_voids = dishes deleted with a reason (after the kitchen print) in this person\'s orders, with or without write-off; details in voids_and_discounts._',
      );
    }),
  );

  server.registerTool(
    'labor_cost',
    {
      title: 'Hours and labour cost',
      description:
        'Hours worked from iiko clock-ins (attendance) by point, job role, employee or day, with labour cost and labour cost % of revenue, ' +
        'revenue per labour hour. Cost is what iiko payroll calculated for the shift when available, otherwise an estimate: hours × the hourly rate of the role. ' +
        'Monthly salaries are not included. Also flags shifts that were not closed or are suspiciously long.',
      inputSchema: {
        date_from: dateFromArg,
        date_to: dateToArg,
        points: departmentsArg,
        group_by: z.enum(['point', 'role', 'employee', 'day']).default('point'),
        limit: z.number().int().min(1).max(300).default(60),
      },
      annotations: { title: 'Labour cost', ...READ_ONLY },
    },
    safe(async ({ date_from, date_to, points, group_by, limit }) => {
      const client = getClient();
      const p = period(date_from, date_to);
      const departments = await resolveDepartments(client, points);
      let items: any[] = [];
      for (const part of chunks(p)) {
        // iiko returns clock-ins that overlap the range; each shift is counted on the day it started
        const res = await client.getXml('employees/attendance', { from: fmtDay(part.from), to: fmtDay(addDays(part.to, 1)), withPaymentDetails: 'true' });
        items.push(...arr<any>(res?.attendances?.attendance));
      }
      const seen = new Set<string>();
      items = items.filter((a) => (a.id && !seen.has(a.id) ? (seen.add(a.id), true) : !a.id));
      let shifts = toShifts(items).filter((s) => s.day >= date_from && s.day <= date_to);
      if (departments) shifts = shifts.filter((s) => departments.includes(s.point));
      if (!shifts.length) return text(`**No clock-ins in iiko for ${periodLabel(date_from, date_to)}.** If staff do not clock in on the iiko terminal, hours are not recorded.`);

      let roleMap = new Map<string, Role>();
      try {
        roleMap = await roles(client);
      } catch (e) {
        if (!(e instanceof IikoError && (e.code === 'permission_denied' || e.code === 'not_found'))) throw e;
      }
      const names = await employeeNames(client);
      const open = shifts.filter((s) => s.hours === null);
      const long = shifts.filter((s) => (s.hours ?? 0) > LONG_SHIFT_H);
      const counted = shifts.filter((s) => s.hours !== null && s.hours <= LONG_SHIFT_H);
      let fromPayroll = 0, estimated = 0, noRate = 0;
      const cost = (s: Shift) => {
        if (s.paid > 0) return (fromPayroll++, s.paid);
        const rate = roleMap.get(s.role)?.perHour ?? 0;
        if (rate > 0) return (estimated++, rate * (s.hours ?? 0));
        noRate++;
        return 0;
      };
      const label = (s: Shift) =>
        group_by === 'point' ? s.point : group_by === 'role' ? roleMap.get(s.role)?.name ?? '—' : group_by === 'day' ? s.day : names.get(s.employee) || `#${s.employee.slice(0, 8)}`;
      const agg = new Map<string, { hours: number; shifts: number; cost: number; people: Set<string> }>();
      for (const s of counted) {
        const k = label(s);
        const a = agg.get(k) ?? { hours: 0, shifts: 0, cost: 0, people: new Set<string>() };
        a.hours += s.hours!;
        a.shifts += 1;
        a.cost += cost(s);
        a.people.add(s.employee);
        agg.set(k, a);
      }

      // revenue for labour % (by point or by day when grouped so)
      const revGroup = group_by === 'point' ? ['Department'] : group_by === 'day' ? ['OpenDate.Typed'] : [];
      const rev = await olapSum(client, { reportType: 'SALES', groupBy: revGroup, sum: ['DishDiscountSumInt'], filters: SOLD, period: p, departments });
      const revBy = new Map(rev.map((r) => [revGroup.length ? String(r[revGroup[0]] ?? '').slice(0, 10) : '', num(r.DishDiscountSumInt)]));
      const revenue = rev.reduce((s, r) => s + num(r.DishDiscountSumInt), 0);
      const totalHours = [...agg.values()].reduce((s, a) => s + a.hours, 0);
      const totalCost = [...agg.values()].reduce((s, a) => s + a.cost, 0);
      const withRev = revGroup.length > 0;
      const costedHours = counted.filter((s) => s.paid > 0 || (roleMap.get(s.role)?.perHour ?? 0) > 0).reduce((sum, s) => sum + s.hours!, 0);
      const coverage = ratio(costedHours, totalHours);
      const rows = [...agg.entries()].sort((a, b) => (group_by === 'day' ? a[0].localeCompare(b[0]) : b[1].hours - a[1].hours));
      const body = table(
        [group_by, 'hours', 'shifts', 'people', 'labour cost', 'share of cost', ...(withRev ? ['revenue', 'labour %', 'revenue / hour'] : [])],
        rows.map(([k, a]) => {
          const r = revBy.get(k) ?? 0;
          const known = a.cost > 0; // 0 = no rate and no payroll, not "free"
          return [k, a.hours.toFixed(1), String(a.shifts), String(a.people.size), known ? money(a.cost) : '—', known ? pct(a.cost, totalCost) : '—', ...(withRev ? [money(r), known ? pct(a.cost, r) : '—', money(ratio(r, a.hours))] : [])];
        }),
        limit,
      );
      const notes = [
        `Cost source: ${fromPayroll} shifts from iiko payroll, ${estimated} estimated as hours × role rate${noRate ? `, ${noRate} without a rate (counted as 0 — monthly salaries or no rate in iiko)` : ''}.`,
        open.length ? `${open.length} shift(s) not closed yet (no clock-out) — not counted.` : '',
        long.length ? `${long.length} shift(s) longer than ${LONG_SHIFT_H} h — probably a forgotten clock-out; not counted.` : '',
      ].filter(Boolean);
      return text(
        `**Hours and labour cost, ${periodLabel(date_from, date_to)}${departments ? ' · ' + departments.join(', ') : ''}**\n` +
          `Hours ${totalHours.toFixed(0)} · labour cost ${money(totalCost)} · revenue ${money(revenue)} · labour % ${pct(totalCost, revenue)} · revenue per hour ${money(ratio(revenue, totalHours))}` +
          (coverage < 0.8
            ? `\n⚠ Cost is known for only ${pct(costedHours, totalHours, 0)} of hours: most roles have no hourly rate in iiko and no payroll was calculated, so labour cost and labour % are understated. Use hours and revenue per hour.`
            : ''),
        body,
        '_' + notes.join(' ') + '_',
      );
    }),
  );
}
