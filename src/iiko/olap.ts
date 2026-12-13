import type { IikoClient } from './client.js';
import { IikoError } from './errors.js';

export type ReportType = 'SALES' | 'TRANSACTIONS' | 'DELIVERIES';
export type Row = Record<string, string | number | null>;
export type Filter =
  | { filterType: 'IncludeValues' | 'ExcludeValues'; values: string[] }
  | { filterType: 'DateRange'; periodType: 'CUSTOM'; from: string; to: string; includeLow: boolean; includeHigh: boolean }
  | { filterType: 'Range'; from?: number; to?: number; includeLow?: boolean; includeHigh?: boolean };

/** Date field that every report of this type must be filtered by (required since iiko 5.5). */
export const DATE_FIELD: Record<ReportType, string> = {
  SALES: 'OpenDate.Typed',
  DELIVERIES: 'OpenDate.Typed',
  TRANSACTIONS: 'DateTime.DateTyped',
};

/** iiko recommends periods of at most a month per request. */
export const MAX_CHUNK_DAYS = 31;
export const MAX_PERIOD_DAYS = 400;

const DAY = 86_400_000;
const ISO = /^\d{4}-\d{2}-\d{2}$/;

export function parseDay(s: string, what: string): Date {
  if (!ISO.test(s)) throw new IikoError('bad_request', `${what} must be a date like 2026-12-31, got "${s}".`);
  const d = new Date(s + 'T00:00:00Z');
  if (Number.isNaN(d.getTime())) throw new IikoError('bad_request', `${what} is not a valid date: "${s}".`);
  return d;
}

export const fmtDay = (d: Date) => d.toISOString().slice(0, 10);
export const addDays = (d: Date, n: number) => new Date(d.getTime() + n * DAY);
export const daysBetween = (from: Date, toInclusive: Date) => Math.round((toInclusive.getTime() - from.getTime()) / DAY) + 1;

/** Today in the restaurant's time zone, as YYYY-MM-DD. */
export function today(timezone: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}

/** Current local date-time in the restaurant's time zone, as YYYY-MM-DDTHH:mm:ss (iiko server time is local). */
export function nowLocal(timezone: string): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })
      .formatToParts(new Date())
      .map((p) => [p.type, p.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}`;
}

export interface Period {
  from: Date; // inclusive
  to: Date; // inclusive
}

export function period(dateFrom: string, dateTo: string): Period {
  const from = parseDay(dateFrom, 'date_from');
  const to = parseDay(dateTo, 'date_to');
  if (to < from) throw new IikoError('bad_request', 'date_to is earlier than date_from.');
  const days = daysBetween(from, to);
  if (days > MAX_PERIOD_DAYS) {
    throw new IikoError('bad_request', `The period is ${days} days; the maximum is ${MAX_PERIOD_DAYS}. Large periods load the restaurant's iiko server.`);
  }
  return { from, to };
}

/** Splits a period into chunks of at most MAX_CHUNK_DAYS, aligned to calendar months when possible. */
export function chunks(p: Period): Period[] {
  const out: Period[] = [];
  let start = p.from;
  while (start <= p.to) {
    const monthEnd = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0));
    let end = monthEnd < p.to ? monthEnd : p.to;
    if (daysBetween(start, end) > MAX_CHUNK_DAYS) end = addDays(start, MAX_CHUNK_DAYS - 1);
    out.push({ from: start, to: end });
    start = addDays(end, 1);
  }
  return out;
}

export function dateRange(p: Period): Filter {
  // iiko takes the upper bound exclusive, so ask for [from, to + 1 day).
  return { filterType: 'DateRange', periodType: 'CUSTOM', from: fmtDay(p.from), to: fmtDay(addDays(p.to, 1)), includeLow: true, includeHigh: false };
}

export const include = (values: string[]): Filter => ({ filterType: 'IncludeValues', values });
export const exclude = (values: string[]): Filter => ({ filterType: 'ExcludeValues', values });

/** Filters that make SALES numbers match "revenue" in iikoOffice: no deleted orders or dishes. */
export const SOLD: Record<string, Filter> = {
  OrderDeleted: include(['NOT_DELETED']),
  DeletedWithWriteoff: include(['NOT_DELETED']),
};

export interface OlapQuery {
  reportType: ReportType;
  groupBy: string[];
  /** Only additive fields (sums and counts): long periods are split and summed. */
  sum: string[];
  /**
   * Average fields (e.g. Cooking.GuestWaitTime.Avg) → the additive field to weight them by (must be in sum).
   * Month chunks are combined as a weighted average; rows where iiko has no value do not count.
   */
  avg?: Record<string, string>;
  filters?: Record<string, Filter>;
  period: Period;
  departments?: string[];
  /** Called after each month-sized request: (done, total). */
  onProgress?: (done: number, total: number) => void | Promise<void>;
}

/**
 * Runs an OLAP report, splitting long periods into month-sized requests (one after another)
 * and summing the additive fields by group key.
 */
export async function olapSum(client: IikoClient, q: OlapQuery): Promise<Row[]> {
  const merged = new Map<string, Row>();
  const parts = chunks(q.period);
  let done = 0;
  for (const part of parts) {
    const filters: Record<string, Filter> = { ...(q.filters ?? {}), [DATE_FIELD[q.reportType]]: dateRange(part) };
    if (q.departments?.length) filters.Department = include(q.departments);
    const res = await client.postJson<{ data: Row[] }>('v2/reports/olap', {
      reportType: q.reportType,
      buildSummary: 'false',
      groupByRowFields: q.groupBy,
      groupByColFields: [],
      aggregateFields: [...q.sum, ...Object.keys(q.avg ?? {})],
      filters,
    });
    for (const row of res.data ?? []) {
      const key = q.groupBy.map((f) => String(row[f] ?? '')).join('\u0001');
      let acc = merged.get(key);
      if (!acc) {
        merged.set(key, (acc = { ...row }));
        for (const f of q.sum) acc[f] = num(row[f]);
      } else {
        for (const f of q.sum) acc[f] = num(acc[f]) + num(row[f]);
      }
      for (const [f, w] of Object.entries(q.avg ?? {})) {
        if (row[f] === null || row[f] === undefined || row[f] === '') continue;
        acc['\u0000s:' + f] = num(acc['\u0000s:' + f]) + num(row[f]) * num(row[w]);
        acc['\u0000w:' + f] = num(acc['\u0000w:' + f]) + num(row[w]);
      }
    }
    await q.onProgress?.(++done, parts.length);
  }
  const out = [...merged.values()];
  for (const row of out) {
    for (const f of Object.keys(q.avg ?? {})) {
      const w = num(row['\u0000w:' + f]);
      row[f] = w ? num(row['\u0000s:' + f]) / w : null;
      delete row['\u0000s:' + f];
      delete row['\u0000w:' + f];
    }
  }
  return out;
}

/** Runs one OLAP request as is (used for saved reports and the advanced tool). */
export async function olapRaw(client: IikoClient, body: Record<string, unknown>): Promise<Row[]> {
  const res = await client.postJson<{ data: Row[] }>('v2/reports/olap', { buildSummary: 'false', groupByColFields: [], ...body });
  return res.data ?? [];
}

export function num(v: unknown): number {
  if (typeof v === 'number') return v;
  if (typeof v === 'string' && v.trim() !== '' && !Number.isNaN(Number(v))) return Number(v);
  return 0;
}

export interface Column {
  name: string;
  type: string;
  aggregationAllowed: boolean;
  groupingAllowed: boolean;
  filteringAllowed: boolean;
  tags?: string[];
}

const columnsCache = new WeakMap<IikoClient, Map<ReportType, Promise<Record<string, Column>>>>();

export function columns(client: IikoClient, reportType: ReportType): Promise<Record<string, Column>> {
  let byType = columnsCache.get(client);
  if (!byType) columnsCache.set(client, (byType = new Map()));
  const hit = byType.get(reportType);
  if (hit) return hit;
  const p = client.getJson<Record<string, Column>>('v2/reports/olap/columns', { reportType });
  byType.set(reportType, p);
  p.catch(() => byType!.delete(reportType));
  return p;
}
