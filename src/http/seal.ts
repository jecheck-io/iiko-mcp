import { createCipheriv, createDecipheriv, randomBytes, createHash } from 'node:crypto';

/**
 * Sealed tokens: AES-256-GCM, key only on the server. The cloud keeps no database:
 * everything it needs (iiko address, login, password hash) travels inside tokens that only it can open.
 * Each token has a purpose (AAD), so a refresh token can never be used as an access token and so on.
 *
 * Keys: SECRET_KEYS = comma-separated base64 32-byte keys; the first encrypts, all decrypt (rotation).
 */
export type Purpose = 'client' | 'request' | 'code' | 'access' | 'refresh';

export class Sealer {
  private readonly keys: Buffer[];

  constructor(secretKeys: string) {
    this.keys = secretKeys
      .split(',')
      .map((k) => k.trim())
      .filter(Boolean)
      .map((k) => Buffer.from(k, 'base64'));
    if (!this.keys.length || this.keys.some((k) => k.length !== 32)) {
      throw new Error('SECRET_KEYS must be one or more base64-encoded 32-byte keys (openssl rand -base64 32).');
    }
  }

  seal(purpose: Purpose, payload: object, ttlSeconds: number): string {
    const iv = randomBytes(12);
    const body = JSON.stringify({ ...payload, exp: Math.floor(Date.now() / 1000) + ttlSeconds });
    const c = createCipheriv('aes-256-gcm', this.keys[0], iv);
    c.setAAD(Buffer.from('iiko-mcp:' + purpose));
    const ct = Buffer.concat([c.update(body, 'utf8'), c.final()]);
    return 'v1.' + Buffer.concat([iv, ct, c.getAuthTag()]).toString('base64url');
  }

  /** Returns the payload, or null if the token is forged, of another purpose or expired. */
  open<T = Record<string, any>>(purpose: Purpose, token: unknown): (T & { exp: number }) | null {
    if (typeof token !== 'string' || !token.startsWith('v1.') || token.length > 8192) return null;
    const raw = Buffer.from(token.slice(3), 'base64url');
    if (raw.length < 12 + 16 + 2) return null;
    const iv = raw.subarray(0, 12), tag = raw.subarray(raw.length - 16), ct = raw.subarray(12, raw.length - 16);
    for (const key of this.keys) {
      try {
        const d = createDecipheriv('aes-256-gcm', key, iv);
        d.setAAD(Buffer.from('iiko-mcp:' + purpose));
        d.setAuthTag(tag);
        const data = JSON.parse(Buffer.concat([d.update(ct), d.final()]).toString('utf8'));
        if (typeof data.exp !== 'number' || data.exp < Date.now() / 1000) return null;
        return data;
      } catch {
        // try the next key
      }
    }
    return null;
  }
}

export const sha256 = (s: string) => createHash('sha256').update(s).digest('base64url');
