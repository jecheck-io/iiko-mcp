/** Helpers that turn iiko rows into compact Markdown the model can read and quote. */

export function money(n: number): string {
  return Math.round(n).toLocaleString('en-US').replace(/,/g, ' ');
}

export function qty(n: number): string {
  return Number.isInteger(n) ? money(n) : n.toFixed(2);
}

export function pct(part: number, whole: number, digits = 1): string {
  if (!whole) return '—';
  return ((part / whole) * 100).toFixed(digits) + '%';
}

export function delta(cur: number, base: number): string {
  if (!base) return cur ? 'new' : '—';
  const d = ((cur - base) / Math.abs(base)) * 100;
  return (d > 0 ? '+' : '') + d.toFixed(1) + '%';
}

export function ratio(a: number, b: number): number {
  return b ? a / b : 0;
}

export function table(headers: string[], rows: Array<Array<string | number>>, limit = 200): string {
  const esc = (v: string | number) => String(v ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
  const shown = rows.slice(0, limit);
  const lines = [
    '| ' + headers.map(esc).join(' | ') + ' |',
    '|' + headers.map(() => '---').join('|') + '|',
    ...shown.map((r) => '| ' + r.map(esc).join(' | ') + ' |'),
  ];
  if (rows.length > limit) lines.push(`\n…and ${rows.length - limit} more rows (narrow the filters to see them).`);
  if (!rows.length) return '_No data for these filters._';
  return lines.join('\n');
}

export function text(...parts: Array<string | false | undefined | null>) {
  return { content: [{ type: 'text' as const, text: parts.filter(Boolean).join('\n\n') }] };
}

export function errorResult(e: unknown) {
  const msg = e instanceof Error ? e.message : String(e);
  return { content: [{ type: 'text' as const, text: msg }], isError: true };
}
