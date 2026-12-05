-- Run once in the Supabase SQL editor after deploying the functions.
-- Calls the reminders function every hour; it only messages users for whom it is 7am.
-- Replace <PROJECT_REF> and <CRON_SECRET> (the same value you set with `supabase secrets set CRON_SECRET=...`).

create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.schedule(
  'fineprint-reminders',
  '0 * * * *',
  $$
  select net.http_post(
    url     := 'https://<PROJECT_REF>.supabase.co/functions/v1/reminders',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', '<CRON_SECRET>'),
    body    := '{}'::jsonb
  );
  $$
);
