import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import { config } from '../config.js';
import { db, type Queryable } from '../db.js';
import { fail } from '../lib.js';
import { rateLimit } from '../ratelimit.js';
import { decryptSecret, encryptSecret, secretsReady } from '../secrets.js';
import { CurrentStaff, PaymentsGuard, audit, verifyPassword, type StaffUser } from '../staff.js';

type Mode = 'test' | 'live';
type Row = {
  mode: Mode;
  merchant_id: string;
  website: string;
  test_key: string | null;
  test_key_last4: string | null;
  test_key_at: string | null;
  live_key: string | null;
  live_key_last4: string | null;
  live_key_at: string | null;
  updated_at: string | null;
  updated_by: string | null;
};
type Patch = { merchant_id?: unknown; website?: unknown; mode?: unknown; test_key?: unknown; live_key?: unknown; password?: unknown };

const label = (mode: Mode) => `sadad:${mode}`;
const EMPTY: Row = { mode: 'test', merchant_id: '', website: '', test_key: null, test_key_last4: null, test_key_at: null, live_key: null, live_key_last4: null, live_key_at: null, updated_at: null, updated_by: null };

const load = async (c: Queryable = db.pool, lock = false): Promise<Row> => (await db.one<Row>(`select * from payment_gateways where provider = 'sadad' ${lock ? 'for update' : ''}`, [], c)) ?? EMPTY;

/** What the admin may see: whether a key is saved and how it ends, never the key. */
function view(r: Row) {
  const k = (mode: Mode) => {
    const stored = r[`${mode}_key`];
    return { saved: Boolean(stored), last4: r[`${mode}_key_last4`], saved_at: r[`${mode}_key_at`], readable: stored ? decryptSecret(stored, label(mode)) !== null : true };
  };
  return { merchant_id: r.merchant_id, website: r.website, mode: r.mode, test: k('test'), live: k('live'), updated_at: r.updated_at, updated_by: r.updated_by, storage_ready: secretsReady, checkout: config.paymentMode };
}

/** A new key, null to remove the saved one, or undefined to leave it as it is. */
function cleanKey(v: unknown, field: string): string | null | undefined {
  if (v === undefined || v === '') return undefined;
  if (v === null) return null;
  const s = String(v).trim();
  if (!/^[\x21-\x7e]{8,200}$/.test(s)) fail('invalid_secret_key', { field });
  return s;
}

/** SADAD's merchant details and keys. Keys go in and are never sent back out. */
@Controller('v1/admin/payments/sadad')
@UseGuards(PaymentsGuard)
export class PaymentsController {
  @Get()
  async get() {
    return view(await load());
  }

  @Patch()
  @UseGuards(rateLimit('payment-keys', 20, 600))
  async save(@CurrentStaff() me: StaffUser, @Body() b: Patch) {
    // These decide where customers' money goes, so a signed-in screen alone is not enough.
    const user = await db.one<{ password_hash: string }>('select password_hash from staff_users where id = $1', [me.id]);
    if (!user || !(await verifyPassword(String(b?.password ?? ''), user.password_hash))) fail('wrong_password');

    const keys = { test: cleanKey(b.test_key, 'test_key'), live: cleanKey(b.live_key, 'live_key') };
    if ((keys.test || keys.live) && !secretsReady) fail('secrets_not_ready');

    return db.tx(async (c) => {
      await c.query(`insert into payment_gateways (provider) values ('sadad') on conflict (provider) do nothing`);
      const cur = await load(c, true);
      const next: Row = { ...cur };
      const changed: Record<string, unknown> = {};

      if (b.merchant_id !== undefined) {
        const id = String(b.merchant_id ?? '').trim();
        if (id && !/^\d{4,20}$/.test(id)) fail('invalid_merchant_id');
        if (id !== cur.merchant_id) changed.merchant_id = next.merchant_id = id;
      }
      if (b.website !== undefined) {
        // SADAD wants the bare domain, exactly as registered with the key.
        const site = String(b.website ?? '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/+$/, '');
        if (site && !/^(?=.{4,120}$)[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(site)) fail('invalid_website');
        if (site !== cur.website) changed.website = next.website = site;
      }
      for (const mode of ['test', 'live'] as const) {
        const k = keys[mode];
        if (k === undefined || (k === null && !cur[`${mode}_key`])) continue;
        next[`${mode}_key`] = k && encryptSecret(k, label(mode));
        next[`${mode}_key_last4`] = k && k.slice(-4);
        next[`${mode}_key_at`] = k && new Date().toISOString();
        changed[`${mode}_key`] = k ? '(changed)' : '(removed)';
      }
      const plain = { test: decryptSecret(next.test_key, label('test')), live: decryptSecret(next.live_key, label('live')) };
      if (plain.test && plain.test === plain.live) fail('same_keys');

      if (b.mode !== undefined) {
        if (b.mode !== 'test' && b.mode !== 'live') fail('invalid_input', { field: 'mode' });
        if (b.mode !== cur.mode) changed.mode = next.mode = b.mode as Mode;
      }
      if (next.mode === 'live' && (!plain.live || !next.merchant_id || !next.website)) fail('live_not_ready');

      if (Object.keys(changed).length) {
        next.updated_by = me.name;
        next.updated_at = new Date().toISOString();
        await c.query(
          `update payment_gateways set mode=$1, merchant_id=$2, website=$3, test_key=$4, test_key_last4=$5, test_key_at=$6,
                  live_key=$7, live_key_last4=$8, live_key_at=$9, updated_at=$10, updated_by=$11 where provider = 'sadad'`,
          [next.mode, next.merchant_id, next.website, next.test_key, next.test_key_last4, next.test_key_at, next.live_key, next.live_key_last4, next.live_key_at, next.updated_at, next.updated_by],
        );
        await audit(me, 'update', 'online_payments', 'sadad', changed, c);
      }
      return view(next);
    });
  }
}
