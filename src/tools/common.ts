import { z } from 'zod';
import type { IikoClient } from '../iiko/client.js';
import { IikoError } from '../iiko/errors.js';
import { directory, matchDepartments } from '../iiko/directory.js';
import { errorResult } from '../format.js';

export type GetClient = () => IikoClient;

export const dateFromArg = z.string().describe('First day of the period, YYYY-MM-DD (inclusive). Use the restaurant\'s "today" from restaurant_info for relative dates.');
export const dateToArg = z.string().describe('Last day of the period, YYYY-MM-DD (inclusive).');
export const departmentsArg = z
  .array(z.string())
  .optional()
  .describe('Points (iiko "departments") by name or code; partial names work. Omit for all points.');

export const READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true } as const;

/** Turns user-typed point names into exact iiko names, or explains which ones exist. */
export async function resolveDepartments(client: IikoClient, wanted?: string[]): Promise<string[] | undefined> {
  if (!wanted?.length) return undefined;
  const dir = await directory(client);
  const { names, unknown } = matchDepartments(dir.departments, wanted);
  if (unknown.length) {
    const known = dir.departments.map((d) => d.name).slice(0, 80).join(', ');
    throw new IikoError('bad_request', `Unknown point(s): ${unknown.join(', ')}. Points on this server: ${known}.`);
  }
  return names;
}

/** Wraps a tool handler: iiko errors become readable tool errors instead of protocol failures. */
export function safe<A>(fn: (args: A, extra: Extra) => Promise<{ content: Array<{ type: 'text'; text: string }> }>) {
  return async (args: A, extra: Extra) => {
    try {
      return await fn(args, extra);
    } catch (e) {
      return errorResult(e);
    }
  };
}

export type Extra = { _meta?: { progressToken?: string | number }; sendNotification: (n: any) => Promise<void> };

/**
 * Progress reporter for long requests (a year split into months): keeps clients from timing out
 * and shows the user that work is going on. No-op if the client did not ask for progress.
 */
export function progress(extra: Extra | undefined, label: string) {
  const token = extra?._meta?.progressToken;
  let step = 0;
  return (total: number) => async () => {
    if (token === undefined) return;
    step += 1;
    await extra!
      .sendNotification({ method: 'notifications/progress', params: { progressToken: token, progress: step, total, message: `${label}: ${step}/${total}` } })
      .catch(() => undefined);
  };
}

export function periodLabel(from: string, to: string) {
  return from === to ? from : `${from} … ${to}`;
}
