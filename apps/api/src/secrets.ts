import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { config } from './config.js';

/**
 * Secrets kept in the database (payment keys) are encrypted with SETTINGS_KEY, which
 * lives only in the API's environment: a copy of the database alone does not reveal them.
 */
const key = config.settingsKey ? createHash('sha256').update(config.settingsKey).digest() : null;

export const secretsReady = key !== null;

/** `label` ties the result to where it is kept, so one stored secret can't be moved into another's place. */
export function encryptSecret(plain: string, label: string): string {
  if (!key) throw new Error('SETTINGS_KEY is not set');
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', key, iv);
  c.setAAD(Buffer.from(label));
  const data = Buffer.concat([c.update(plain, 'utf8'), c.final()]);
  return ['v1', iv.toString('base64'), c.getAuthTag().toString('base64'), data.toString('base64')].join(':');
}

/** Null when it can't be read: SETTINGS_KEY is missing or is not the one it was saved with. */
export function decryptSecret(stored: string | null, label: string): string | null {
  if (!key || !stored) return null;
  const [version, iv, tag, data] = stored.split(':');
  if (version !== 'v1' || !iv || !tag || !data) return null;
  try {
    const d = createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'base64'), { authTagLength: 16 });
    d.setAAD(Buffer.from(label));
    d.setAuthTag(Buffer.from(tag, 'base64'));
    return Buffer.concat([d.update(Buffer.from(data, 'base64')), d.final()]).toString('utf8');
  } catch {
    return null;
  }
}
