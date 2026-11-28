-- 1.1.4 push go-live, step 6: call the `push` Edge Function every minute.
-- Run AFTER 2026-11-26-push.sql, with pg_cron and pg_net enabled (Database › Extensions).
-- The cron secret lives in Vault, never in this file: replace <PUSH_CRON_SECRET> with the same value as the function's
-- PUSH_CRON_SECRET secret when running it. Safe to run twice (it replaces the job and the Vault entry).

select vault.create_secret('<PUSH_CRON_SECRET>', 'push_cron_secret')
  where not exists (select 1 from vault.secrets where name = 'push_cron_secret');

select cron.unschedule('push-every-minute') where exists (select 1 from cron.job where jobname = 'push-every-minute');
select cron.schedule('push-every-minute', '* * * * *', $$
  select net.http_post(
    url := 'https://kazkbphkwlbvbmwzjdpa.supabase.co/functions/v1/push',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-push-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'push_cron_secret')),
    body := '{}'::jsonb,
    timeout_milliseconds := 20000);
$$);

-- Check: select * from cron.job_run_details order by start_time desc limit 5;
--        select status_code, content from net._http_response order by created desc limit 5;
