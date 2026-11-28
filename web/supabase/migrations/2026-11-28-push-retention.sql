-- 1.1.4 push privacy (Paul 2026-11-28): make the privacy policy's promises hold exactly.
--   * Deleting a player (leaderboard entry) already cascades to device_tokens, push_outbox and push_sent. push_log has no
--     foreign keys (it must accept a report even if the player vanished mid-send), so a trigger deletes that player's log rows.
--   * The 7-day retention was a 5% chance inside push_report, which only runs when something was sent. A daily pg_cron job now
--     deletes push_log rows and finished push_outbox rows older than 7 days, whatever the traffic.
-- Additive and safe to run twice. Run after 2026-11-26-push.sql.

create or replace function public.push_forget_player() returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from public.push_log where player = old.id;
  return old;
end $$;
revoke all on function public.push_forget_player() from public, anon, authenticated;
drop trigger if exists push_forget_player on public.players;
create trigger push_forget_player after delete on public.players for each row execute function public.push_forget_player();

-- The same cleanup as a function, so cron (and anyone checking) calls one thing.
create or replace function public.push_retention() returns void language sql security definer set search_path = public as $$
  delete from public.push_log where at < now() - interval '7 days';
  delete from public.push_outbox where done_at < now() - interval '7 days';
$$;
revoke all on function public.push_retention() from public, anon, authenticated;

-- Daily at 04:17 UTC. Skipped where pg_cron isn't installed (tests); production has it.
do $c$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule('push-retention-daily') where exists (select 1 from cron.job where jobname = 'push-retention-daily');
    perform cron.schedule('push-retention-daily', '17 4 * * *', 'select public.push_retention()');
  end if;
end $c$;
