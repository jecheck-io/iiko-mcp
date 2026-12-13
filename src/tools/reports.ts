import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { olapRaw, period, columns, dateRange, DATE_FIELD, daysBetween, MAX_CHUNK_DAYS, today, num, type ReportType, type Filter } from '../iiko/olap.js';
import { directory } from '../iiko/directory.js';
import { IikoError } from '../iiko/errors.js';
import { money, table, text } from '../format.js';
import { dateFromArg, dateToArg, departmentsArg, READ_ONLY, resolveDepartments, safe, periodLabel, type GetClient } from './common.js';

const reportTypeArg = z.enum(['SALES', 'TRANSACTIONS', 'DELIVERIES']).default('SALES');

interface Preset {
  id: string;
  name: string;
  reportType: ReportType;
  groupByRowFields?: string[];
  groupByColFields?: string[];
  aggregateFields?: string[];
  filters?: Record<string, any>;
}

/** Renders any OLAP result as a table with iiko's own column names. */
async function render(client: ReturnType<GetClient>, reportType: ReportType, rows: Record<string, unknown>[], fields: string[], limit: number) {
  const cols = await columns(client, reportType);
  const fmt = (f: string, v: unknown) => {
    if (v === null || v === undefined) return '—';
    const t = cols[f]?.type;
    if (t === 'MONEY') return money(num(v));
    if (t === 'PERCENT') return (num(v) * 100).toFixed(1) + '%';
    if (t === 'AMOUNT' && typeof v === 'number') return Number.isInteger(v) ? money(v) : v.toFixed(2);
    return String(v);
  };
  return table(
    fields.map((f) => cols[f]?.name ?? f),
    rows.map((r) => fields.map((f) => fmt(f, r[f]))),
    limit,
  );
}

function checkPeriod(from: string, to: string) {
  const p = period(from, to);
  const days = daysBetween(p.from, p.to);
  if (days > MAX_CHUNK_DAYS) {
    throw new IikoError('bad_request', `Saved and custom reports run as one request, so the period is limited to ${MAX_CHUNK_DAYS} days (iiko's recommendation). Asked for ${days} days — split it into months.`);
  }
  return p;
}

export function registerReportTools(server: McpServer, getClient: GetClient) {
  server.registerTool(
    'restaurant_info',
    {
      title: 'Restaurant info',
      description:
        "Call this first. Returns the iiko server name and version, today's date in the restaurant's time zone, " +
        'the list of points (departments) and stores, and how to use the other tools.',
      inputSchema: {},
      annotations: { title: 'Restaurant info', ...READ_ONLY },
    },
    safe(async () => {
      const client = getClient();
      const info = await client.serverInfo();
      const dir = await directory(client);
      return text(
        `**${info.name ?? 'iiko server'}** · iiko ${info.edition ?? ''} ${info.version ?? ''} · state ${info.state ?? 'unknown'}`,
        `Today in the restaurant (${client.timezone}): **${today(client.timezone)}**`,
        `**Points (${dir.departments.length}):** ${dir.departments.map((d) => d.name).join(', ') || '—'}`,
        `**Stores (${dir.stores.length}):** ${dir.stores.map((d) => d.name).join(', ') || '—'}`,
        dir.jurPersons.length ? `**Legal entities:** ${dir.jurPersons.map((d) => d.name).join(', ')}` : undefined,
        'Tips: dates are YYYY-MM-DD and inclusive; "points" accepts the names above. ' +
          'For anything the ready-made tools do not cover, look for an existing report with saved_reports, or build one with olap_fields + olap_report.',
      );
    }),
  );

  server.registerTool(
    'saved_reports',
    {
      title: 'Saved iikoOffice / Syrve Office reports',
      description: "Lists OLAP reports saved in the restaurant's iikoOffice / Syrve Office (their names, type and fields). Run one with run_saved_report.",
      inputSchema: { search: z.string().optional().describe('Only reports whose name contains this text.') },
      annotations: { title: 'Saved reports', ...READ_ONLY },
    },
    safe(async ({ search }) => {
      const client = getClient();
      let list = await client.getJson<Preset[]>('v2/reports/olap/presets');
      if (search) list = list.filter((p) => p.name.toLowerCase().includes(search.toLowerCase()));
      list.sort((a, b) => a.name.localeCompare(b.name));
      return text(
        `**${list.length} saved reports**`,
        table(
          ['name', 'type', 'rows', 'values'],
          list.map((p) => [p.name, p.reportType, [...(p.groupByRowFields ?? []), ...(p.groupByColFields ?? [])].join(', '), (p.aggregateFields ?? []).join(', ')]),
          300,
        ),
      );
    }),
  );

  server.registerTool(
    'run_saved_report',
    {
      title: 'Run a saved iikoOffice / Syrve Office report',
      description: 'Runs an OLAP report saved in iikoOffice / Syrve Office (by its name or id) for a period of up to 31 days, optionally for some points.',
      inputSchema: {
        name: z.string().describe('Report name as in saved_reports (exact or a unique part of it), or its id.'),
        date_from: dateFromArg,
        date_to: dateToArg,
        points: departmentsArg,
        limit: z.number().int().min(1).max(500).default(150),
      },
      annotations: { title: 'Run saved report', ...READ_ONLY },
    },
    safe(async ({ name, date_from, date_to, points, limit }) => {
      const client = getClient();
      const list = await client.getJson<Preset[]>('v2/reports/olap/presets');
      const q = name.trim().toLowerCase();
      const exact = list.filter((p) => p.id === name || p.name.toLowerCase() === q);
      const found = exact.length ? exact : list.filter((p) => p.name.toLowerCase().includes(q));
      if (found.length !== 1) {
        throw new IikoError('bad_request', found.length ? `Several reports match "${name}": ${found.map((p) => p.name).join('; ')}. Give the exact name.` : `No saved report "${name}". Use saved_reports to see the list.`);
      }
      const preset = found[0];
      const p = checkPeriod(date_from, date_to);
      const departments = await resolveDepartments(client, points);
      const filters: Record<string, Filter> = { ...(preset.filters ?? {}) };
      // Replace whatever period the report was saved with by the requested one.
      for (const [k, v] of Object.entries(filters)) if ((v as any)?.filterType === 'DateRange') delete filters[k];
      filters[DATE_FIELD[preset.reportType]] = dateRange(p);
      if (departments) filters.Department = { filterType: 'IncludeValues', values: departments };
      const rowsFields = [...(preset.groupByRowFields ?? []), ...(preset.groupByColFields ?? [])];
      const rows = await olapRaw(client, {
        reportType: preset.reportType,
        groupByRowFields: rowsFields,
        aggregateFields: preset.aggregateFields ?? [],
        filters,
      });
      return text(
        `**${preset.name}** · ${periodLabel(date_from, date_to)}${departments ? ' · ' + departments.join(', ') : ''} · ${rows.length} rows`,
        await render(client, preset.reportType, rows, [...rowsFields, ...(preset.aggregateFields ?? [])], limit),
      );
    }),
  );

  server.registerTool(
    'olap_fields',
    {
      title: 'OLAP fields',
      description: 'Lists fields available for olap_report on this server: id, Russian name, type and whether it can be used to group or sum. Filter by text to keep the list short.',
      inputSchema: {
        report_type: reportTypeArg,
        search: z.string().optional().describe('Text to look for in the field id, name or tags, e.g. "скидк", "Waiter", "доставк".'),
      },
      annotations: { title: 'OLAP fields', ...READ_ONLY },
    },
    safe(async ({ report_type, search }) => {
      const client = getClient();
      const cols = await columns(client, report_type as ReportType);
      const q = search?.toLowerCase();
      const list = Object.entries(cols).filter(([id, c]) => !q || id.toLowerCase().includes(q) || c.name.toLowerCase().includes(q) || (c.tags ?? []).some((t) => t.toLowerCase().includes(q)));
      return text(
        `**${list.length} ${report_type} fields**${q ? ` matching "${search}"` : ''}`,
        table(
          ['id', 'name', 'type', 'group by', 'sum', 'tags'],
          list.map(([id, c]) => [id, c.name, c.type, c.groupingAllowed ? 'yes' : '', c.aggregationAllowed ? 'yes' : '', (c.tags ?? []).join(', ')]),
          400,
        ),
      );
    }),
  );

  server.registerTool(
    'olap_report',
    {
      title: 'Custom OLAP report',
      description:
        'Builds any OLAP report like in iikoOffice / Syrve Office: up to 7 fields in total (iiko recommendation), period up to 31 days. ' +
        'Take field ids from olap_fields. By default (exclude_deleted=true) deleted orders and dishes are left out, as in iikoOffice sales; ' +
        'set exclude_deleted=false to include them (e.g. to study deletions).',
      inputSchema: {
        report_type: reportTypeArg,
        group_by: z.array(z.string()).min(0).max(6).describe('Field ids to group rows by (groupingAllowed).'),
        values: z.array(z.string()).min(1).max(6).describe('Field ids to sum or average (aggregationAllowed).'),
        date_from: dateFromArg,
        date_to: dateToArg,
        points: departmentsArg,
        filters: z
          .record(z.string(), z.array(z.string()))
          .optional()
          .describe('Extra filters: field id → list of values to include, e.g. {"OrderType": ["Доставка"]}.'),
        exclude_deleted: z.boolean().default(true),
        limit: z.number().int().min(1).max(500).default(150),
      },
      annotations: { title: 'Custom OLAP report', ...READ_ONLY },
    },
    safe(async ({ report_type, group_by, values, date_from, date_to, points, filters, exclude_deleted, limit }) => {
      const client = getClient();
      const rt = report_type as ReportType;
      if (group_by.length + values.length > 7) throw new IikoError('bad_request', 'Use at most 7 fields in total: bigger reports can hang the iiko server.');
      const cols = await columns(client, rt);
      const bad = [...group_by, ...values, ...Object.keys(filters ?? {})].filter((f) => !cols[f]);
      if (bad.length) throw new IikoError('bad_request', `Unknown field(s) for ${rt}: ${bad.join(', ')}. Use olap_fields to find the right ids.`);
      const p = checkPeriod(date_from, date_to);
      const departments = await resolveDepartments(client, points);
      const f: Record<string, Filter> = {};
      for (const [k, v] of Object.entries(filters ?? {})) f[k] = { filterType: 'IncludeValues', values: v };
      if (exclude_deleted) {
        // Only if this report type has these fields on this server version.
        if (cols.OrderDeleted?.filteringAllowed) f.OrderDeleted ??= { filterType: 'IncludeValues', values: ['NOT_DELETED'] };
        if (cols.DeletedWithWriteoff?.filteringAllowed) f.DeletedWithWriteoff ??= { filterType: 'IncludeValues', values: ['NOT_DELETED'] };
      }
      f[DATE_FIELD[rt]] = dateRange(p);
      if (departments) f.Department = { filterType: 'IncludeValues', values: departments };
      const rows = await olapRaw(client, { reportType: rt, groupByRowFields: group_by, aggregateFields: values, filters: f });
      const first = values[0];
      rows.sort((a, b) => num(b[first]) - num(a[first]));
      return text(`**${rt} report** · ${periodLabel(date_from, date_to)} · ${rows.length} rows`, await render(client, rt, rows, [...group_by, ...values], limit));
    }),
  );
}
