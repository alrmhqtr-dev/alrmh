-- Online payment gateway details, set in the admin (Settings > Online payments).
-- Secret keys are stored encrypted (AES-256-GCM with SETTINGS_KEY); only their last four characters are kept readable.
create table if not exists payment_gateways (
  provider text primary key,
  mode text not null default 'test' check (mode in ('test','live')),
  merchant_id text not null default '',
  website text not null default '',
  test_key text,
  test_key_last4 text,
  test_key_at timestamptz,
  live_key text,
  live_key_last4 text,
  live_key_at timestamptz,
  updated_at timestamptz not null default now(),
  updated_by text
);
