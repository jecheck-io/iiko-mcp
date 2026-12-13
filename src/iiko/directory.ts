import type { IikoClient } from './client.js';
import { IikoError } from './errors.js';

/** Reference data (points, stores, people, products), cached for a few minutes per client. */

export interface Department { id: string; name: string; code?: string; type: string; parentId?: string }
export interface Directory {
  departments: Department[]; // type DEPARTMENT only
  jurPersons: Department[];
  stores: Department[];
  /** point of sale (cash register) id → department name */
  posDepartment: Map<string, string>;
}

const TTL = 10 * 60_000;
const cache = new WeakMap<IikoClient, Map<string, { at: number; value: Promise<unknown> }>>();

/** Caches the promise, so parallel tool calls share one request instead of each going to iiko. */
function cached<T>(client: IikoClient, key: string, load: () => Promise<T>): Promise<T> {
  let m = cache.get(client);
  if (!m) cache.set(client, (m = new Map()));
  const hit = m.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.value as Promise<T>;
  const value = load();
  m.set(key, { at: Date.now(), value });
  value.catch(() => {
    if (m!.get(key)?.value === value) m!.delete(key); // do not cache failures
  });
  return value;
}

const arr = <T>(v: T | T[] | undefined): T[] => (v === undefined || v === null ? [] : Array.isArray(v) ? v : [v]);

export function directory(client: IikoClient): Promise<Directory> {
  return cached(client, 'directory', async () => {
    const deps = arr<any>((await client.getXml('corporation/departments', { revisionFrom: '-1' }))?.corporateItemDtoes?.corporateItemDto);
    const stores = arr<any>((await client.getXml('corporation/stores', { revisionFrom: '-1' }))?.corporateItemDtoes?.corporateItemDto);
    const groups = arr<any>((await client.getXml('corporation/groups', { revisionFrom: '-1' }))?.groupDtoes?.groupDto);
    const toDep = (d: any): Department => ({ id: d.id, name: String(d.name ?? ''), code: d.code || undefined, type: d.type, parentId: d.parentId || undefined });
    const departments = deps.map(toDep);
    const depName = new Map(departments.map((d) => [d.id, d.name]));
    const posDepartment = new Map<string, string>();
    for (const g of groups) {
      for (const pos of arr<any>(g?.pointOfSaleDtoes?.pointOfSaleDto)) {
        const name = depName.get(g.departmentId);
        if (pos?.id && name) posDepartment.set(pos.id, name);
      }
    }
    return {
      departments: departments.filter((d) => d.type === 'DEPARTMENT').sort((a, b) => a.name.localeCompare(b.name)),
      jurPersons: departments.filter((d) => d.type === 'JURPERSON'),
      stores: stores.map(toDep).sort((a, b) => a.name.localeCompare(b.name)),
      posDepartment,
    };
  });
}

/**
 * Employee id → display name. Only names: no tax ids, card numbers or other personal data leave this module.
 * Optional: a reports-only iiko user may have no right to read employees — then names are simply unknown.
 */
export function employeeNames(client: IikoClient): Promise<Map<string, string>> {
  return cached(client, 'employees', async () => {
    try {
      const list = arr<any>((await client.getXml('employees', { includeDeleted: 'true' }))?.employees?.employee);
      return new Map(list.map((e) => [String(e.id), String(e.name ?? '')]));
    } catch (e: any) {
      if (e instanceof IikoError && (e.code === 'permission_denied' || e.code === 'not_found' || e.code === 'business')) return new Map<string, string>();
      throw e;
    }
  });
}

export interface Product { id: string; name: string; num?: string; parent?: string; type?: string; unit?: string }

export function products(client: IikoClient): Promise<Map<string, Product>> {
  return cached(client, 'products', async () => {
    const list = await client.getJson<any[]>('v2/entities/products/list', { includeDeleted: 'true' });
    return new Map(list.map((p) => [p.id, { id: p.id, name: p.name, num: p.num, parent: p.parent, type: p.type, unit: p.mainUnit }]));
  });
}

/** Measure unit id → short name (кг, шт, л). */
export function measureUnits(client: IikoClient): Promise<Map<string, string>> {
  return cached(client, 'units', async () => {
    const list = await client.getJson<any[]>('v2/entities/list', { rootType: 'MeasureUnit', includeDeleted: 'true' });
    return new Map(list.map((u) => [u.id, String(u.name ?? u.code ?? '')]));
  });
}

export function productGroups(client: IikoClient): Promise<Map<string, { id: string; name: string; parent?: string }>> {
  return cached(client, 'productGroups', async () => {
    const list = await client.getJson<any[]>('v2/entities/products/group/list', { includeDeleted: 'true' });
    return new Map(list.map((g) => [g.id, { id: g.id, name: g.name, parent: g.parent ?? undefined }]));
  });
}

/** Case-insensitive match of user-typed point names against iiko department names. */
export function matchDepartments(all: Department[], wanted?: string[]): { names: string[]; unknown: string[] } {
  if (!wanted?.length) return { names: [], unknown: [] };
  const names = new Set<string>();
  const unknown: string[] = [];
  for (const w of wanted) {
    const q = w.trim().toLowerCase();
    const exact = all.filter((d) => d.name.toLowerCase() === q || d.code?.toLowerCase() === q);
    const hits = exact.length ? exact : all.filter((d) => d.name.toLowerCase().includes(q));
    if (!hits.length) unknown.push(w);
    hits.forEach((d) => names.add(d.name));
  }
  return { names: [...names], unknown };
}
