import { describe, it, expect } from 'vitest';
import { isAllowed, normalizeUrl, sha1 } from '../src/iiko/client.js';
import { errorFromResponse } from '../src/iiko/errors.js';
import { chunks, period, olapSum, dateRange, fmtDay } from '../src/iiko/olap.js';
import { matchDepartments } from '../src/iiko/directory.js';

describe('read-only guard', () => {
  it('allows reports and directories', () => {
    expect(isAllowed('POST', 'v2/reports/olap')).toBe(true);
    expect(isAllowed('GET', 'v2/cashshifts/list')).toBe(true);
    expect(isAllowed('GET', 'corporation/departments')).toBe(true);
  });
  it('refuses anything that writes', () => {
    for (const [m, p] of [
      ['POST', 'documents/import/incomingInvoice'],
      ['POST', 'documents/import/outgoingInvoice'],
      ['POST', 'v2/documents/writeoff'],
      ['POST', 'v2/assemblyCharts/save'],
      ['POST', 'employees'],
      ['PUT', 'employees/byId/1'],
      ['GET', 'v2/reports/olap/../../documents/import/x'],
      ['POST', 'v2/reports/olap/columns'],
      ['GET', 'v2/reports/olap'],
      ['GET', 'suppliers'],
      ['POST', 'employees/attendance'],
      ['GET', 'employees/byId/1'],
      ['GET', 'corporation/terminals'],
    ]) expect(isAllowed(m, p), `${m} ${p}`).toBe(false);
  });
});

describe('helpers', () => {
  it('normalizes pasted addresses', () => {
    expect(normalizeUrl('my-rest.iiko.it')).toBe('https://my-rest.iiko.it');
    expect(normalizeUrl('https://my-rest.iiko.it:443/resto/api/auth')).toBe('https://my-rest.iiko.it');
    expect(normalizeUrl('http://10.0.0.5:8080/resto/')).toBe('http://10.0.0.5:8080');
  });
  it('hashes the password like iiko docs', () => {
    expect(sha1('resto#test')).toBe('2155245b2c002a1986d3f384af93be813537a476');
  });
  it('splits long periods by month, max 31 days', () => {
    const c = chunks(period('2026-01-15', '2026-03-10'));
    expect(c.map((p) => [fmtDay(p.from), fmtDay(p.to)])).toEqual([
      ['2026-01-15', '2026-01-31'],
      ['2026-02-01', '2026-02-28'],
      ['2026-03-01', '2026-03-10'],
    ]);
  });
  it('makes the upper bound exclusive', () => {
    expect(dateRange(period('2026-12-01', '2026-12-31'))).toMatchObject({ from: '2026-12-01', to: '2027-01-01', includeLow: true, includeHigh: false });
  });
  it('rejects bad periods', () => {
    expect(() => period('2026-12-10', '2026-12-01')).toThrow(/earlier/);
    expect(() => period('2020-01-01', '2026-12-01')).toThrow(/maximum/);
    expect(() => period('12.01.2026', '2026-12-01')).toThrow(/date like/);
  });
  it('matches point names loosely', () => {
    const all = [{ id: '1', name: 'DP', type: 'DEPARTMENT' }, { id: '2', name: 'DP2', type: 'DEPARTMENT' }, { id: '3', name: 'Казань Центр', type: 'DEPARTMENT', code: 'KZN' }];
    expect(matchDepartments(all, ['dp']).names).toEqual(['DP']); // exact wins over partial
    expect(matchDepartments(all, ['казань']).names).toEqual(['Казань Центр']);
    expect(matchDepartments(all, ['kzn']).names).toEqual(['Казань Центр']);
    expect(matchDepartments(all, ['нет']).unknown).toEqual(['нет']);
  });
});

describe('errors', () => {
  it('explains licence problems', () => {
    expect(errorFromResponse(403, 'License enhancement is required: no connections available for module 28008806', 'text/plain').code).toBe('no_licence_slots');
    expect(errorFromResponse(403, 'Module 2000 is blocked within current license', 'text/plain').code).toBe('no_api_licence');
    expect(errorFromResponse(403, 'Permission denied', 'text/plain').code).toBe('permission_denied');
  });
  it('treats HTML as a wrong address', () => {
    expect(errorFromResponse(200, '<html>', 'text/html').code).toBe('bad_response');
  });
  it('maps bad login', () => {
    expect(errorFromResponse(401, 'Wrong login', 'text/plain', 'auth').code).toBe('auth_failed');
  });
});

describe('olapSum', () => {
  it('runs month chunks one by one and sums by group', async () => {
    const calls: any[] = [];
    const fake: any = {
      postJson: async (_p: string, body: any) => {
        calls.push(body);
        return { data: [{ Department: 'A', DishDiscountSumInt: 100, UniqOrderId: 2 }, { Department: 'B', DishDiscountSumInt: 50, UniqOrderId: 1 }] };
      },
    };
    const rows = await olapSum(fake, { reportType: 'SALES', groupBy: ['Department'], sum: ['DishDiscountSumInt', 'UniqOrderId'], period: period('2026-01-20', '2026-02-10'), departments: ['A', 'B'] });
    expect(calls).toHaveLength(2);
    expect(calls[0].filters['OpenDate.Typed']).toMatchObject({ from: '2026-01-20', to: '2026-02-01' });
    expect(calls[0].filters.Department).toEqual({ filterType: 'IncludeValues', values: ['A', 'B'] });
    expect(calls[0].buildSummary).toBe('false');
    expect(rows.find((r) => r.Department === 'A')).toMatchObject({ DishDiscountSumInt: 200, UniqOrderId: 4 });
  });
});
