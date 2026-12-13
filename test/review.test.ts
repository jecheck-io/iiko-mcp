import { describe, it, expect, vi } from 'vitest';
import { networkError } from '../src/iiko/client.js';
import { IikoError } from '../src/iiko/errors.js';
import { nowLocal } from '../src/iiko/olap.js';
import { directory, employeeNames } from '../src/iiko/directory.js';

const err = (code: string, message = '') => Object.assign(new TypeError('fetch failed'), { cause: Object.assign(new Error(message), { code }) });

describe('network errors say what is wrong', () => {
  it.each([
    ['DEPTH_ZERO_SELF_SIGNED_CERT', /certificate.*self-signed/i],
    ['UNABLE_TO_VERIFY_LEAF_SIGNATURE', /certificate/i],
    ['ENOTFOUND', /DNS/],
    ['ECONNREFUSED', /refused.*8080/],
    ['UND_ERR_CONNECT_TIMEOUT', /timed out/],
  ])('%s', (code, re) => {
    expect(networkError(err(code), 'https://x').message).toMatch(re);
  });
});

describe('time zone', () => {
  it('uses restaurant local time, not UTC', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-13T07:42:00Z'));
    expect(nowLocal('Asia/Tbilisi')).toBe('2026-12-13T11:42:00');
    expect(nowLocal('Europe/Moscow')).toBe('2026-12-13T10:42:00');
    expect(nowLocal('Asia/Almaty')).toBe('2026-12-13T12:42:00');
    vi.useRealTimers();
  });
});

describe('reference data', () => {
  it('employee names are optional (reports-only user gets 403)', async () => {
    const fake: any = { getXml: async () => { throw new IikoError('permission_denied', 'no rights', 403); } };
    expect((await employeeNames(fake)).size).toBe(0);
  });
  it('parallel calls share one request', async () => {
    let calls = 0;
    const fake: any = {
      getXml: async (path: string) => {
        calls++;
        await new Promise((r) => setTimeout(r, 10));
        return path === 'corporation/groups' ? { groupDtoes: { groupDto: [] } } : { corporateItemDtoes: { corporateItemDto: [] } };
      },
    };
    await Promise.all([directory(fake), directory(fake), directory(fake)]);
    expect(calls).toBe(3); // departments, stores, groups — once each
  });
  it('failures are not cached', async () => {
    let n = 0;
    const fake: any = { getXml: async () => { if (n++ === 0) throw new IikoError('network', 'down'); return { employees: { employee: [{ id: '1', name: 'A' }] } }; } };
    await expect(employeeNames(fake)).rejects.toThrow('down');
    expect((await employeeNames(fake)).get('1')).toBe('A');
  });
});
