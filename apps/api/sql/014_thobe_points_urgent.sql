-- Urgent thobe orders (ready in fewer days), marked at the counter.
alter table orders add column if not exists urgent boolean not null default false;

-- Thobes are ready in 3 working days by default now (was 7). A value someone set by hand is kept.
update settings set value = '3'::jsonb where key = 'lead_working_days' and value = '7'::jsonb;
