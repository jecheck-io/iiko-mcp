import { BlockList, isIP } from 'node:net';
import { lookup as dnsLookup } from 'node:dns';
import { Agent } from 'undici';

/**
 * The cloud connects to addresses typed by strangers, so it must never reach private networks,
 * localhost or cloud metadata (SSRF). The check runs at connect time on the resolved IP,
 * which also defeats DNS rebinding.
 */
const blocked = new BlockList();
for (const [net, bits] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12],
  ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24],
  ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
] as const) blocked.addSubnet(net, bits, 'ipv4');
for (const [net, bits] of [
  ['::', 128], ['::1', 128], ['fc00::', 7], ['fe80::', 10], ['ff00::', 8], ['2001:db8::', 32], ['64:ff9b::', 96], ['100::', 64],
] as const) blocked.addSubnet(net, bits, 'ipv6');

export function isPrivateAddress(ip: string): boolean {
  const v = isIP(ip);
  if (v === 4) return blocked.check(ip, 'ipv4');
  if (v === 6) {
    const mapped = ip.toLowerCase().match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return blocked.check(mapped[1], 'ipv4');
    return blocked.check(ip, 'ipv6');
  }
  return true;
}

export class BlockedAddressError extends Error {
  code = 'EBLOCKEDADDRESS';
}

/** undici Agent whose DNS lookup refuses private and special addresses. */
export function guardedAgent(opts: { allowPrivate?: boolean; connectTimeoutMs?: number } = {}): Agent {
  return new Agent({
    connect: {
      timeout: opts.connectTimeoutMs ?? 10_000,
      lookup: (hostname, options, cb) => {
        dnsLookup(hostname, { ...options, all: true }, (err, addresses: any) => {
          if (err) return (cb as any)(err);
          const list = (Array.isArray(addresses) ? addresses : [{ address: addresses, family: options.family }]) as Array<{ address: string; family: number }>;
          const ok = opts.allowPrivate ? list : list.filter((a) => !isPrivateAddress(a.address));
          if (!ok.length) return (cb as any)(new BlockedAddressError(`${hostname} resolves to a private or reserved address`));
          if ((options as any).all) return (cb as any)(null, ok);
          (cb as any)(null, ok[0].address, ok[0].family);
        });
      },
    },
    headersTimeout: 90_000,
    bodyTimeout: 90_000,
  });
}

/** Quick pre-check of a user-typed iiko address before any network activity. */
export function checkIikoUrl(raw: string, allowHttp: boolean, allowPrivate = false): { ok: true; url: URL } | { ok: false; reason: string } {
  let u: URL;
  try {
    u = new URL(/^https?:\/\//i.test(raw.trim()) ? raw.trim() : 'https://' + raw.trim());
  } catch {
    return { ok: false, reason: 'bad_url' };
  }
  if (u.username || u.password) return { ok: false, reason: 'bad_url' };
  if (u.protocol === 'http:' && !allowHttp) return { ok: false, reason: 'http' };
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return { ok: false, reason: 'bad_url' };
  const host = u.hostname.replace(/^\[|\]$/g, '');
  if (allowPrivate) return { ok: true, url: u };
  if (isIP(host) && isPrivateAddress(host)) return { ok: false, reason: 'private' };
  if (/^(localhost|.*\.local|.*\.internal|.*\.localhost)$/i.test(host)) return { ok: false, reason: 'private' };
  return { ok: true, url: u };
}
