-- Tournament baseline fix (2026-11-30).
--
-- Bug: players.pz_placed / pz_done start at 0 and are only filled by submit_puzzle_stats, which the app first sends after a win
-- once tournaments are live. A player who joined (or started) a tournament before their totals had ever been sent got a join
-- snapshot of 0, so their first sync counted their whole puzzle history as tournament points (PolymerJones: 237 pieces and
-- 19 puzzles in 7 levels).
--
-- Fix: remember whether a player's totals have ever been reported. A member who joined while unreported gets their first report
-- as their snapshot instead of as points. The app now also sends its totals right before joining/starting, so this is the
-- safety net for older builds.
--
-- Safe to run more than once. Nothing is dropped; submit_puzzle_stats keeps its signature.

alter table public.players add column if not exists pz_reported boolean not null default false;
-- Anyone with totals on file has reported (a player who reported zeros is left false: their first report re-bases, which at
-- worst drops points from pieces placed before that report).
update public.players set pz_reported = true where not pz_reported and (pz_placed > 0 or pz_done > 0);

alter table public.tournament_members add column if not exists pz_base_known boolean not null default true;

-- Whenever a member's join snapshot is taken (status becomes 'joined'), note whether it came from reported totals.
create or replace function public.tourney_member_base_known() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'joined' and (tg_op = 'INSERT' or old.status is distinct from 'joined') then
    new.pz_base_known := coalesce((select pz_reported from public.players where id = new.player), false);
  end if;
  return new;
end $$;
drop trigger if exists tourney_member_base_known on public.tournament_members;
create trigger tourney_member_base_known before insert or update of status on public.tournament_members
  for each row execute function public.tourney_member_base_known();

create or replace function public.submit_puzzle_stats(p_id uuid, p_secret text, p_placed int, p_done int) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
declare me public.players := player_auth(p_id, p_secret);
begin
  if p_placed < 0 or p_placed > 5000 or p_done < 0 or p_done > 400 then raise exception 'bad values'; end if;
  update public.players set pz_placed = greatest(pz_placed, p_placed), pz_done = greatest(pz_done, p_done), pz_reported = true
    where id = p_id returning * into me;
  -- Members whose snapshot was taken before any report: this report is their snapshot, not points.
  update public.tournament_members m set base_placed = me.pz_placed, base_done = me.pz_done,
      cur_placed = me.pz_placed, cur_done = me.pz_done, pz_base_known = true
    where m.player = p_id and m.status = 'joined' and not m.pz_base_known;
  update public.tournament_members m set
      cur_level = greatest(coalesce(m.cur_level, m.base_level), me.level),
      cur_placed = greatest(coalesce(m.cur_placed, m.base_placed), me.pz_placed),
      cur_done = greatest(coalesce(m.cur_done, m.base_done), me.pz_done)
    from public.tournaments t
    where t.id = m.tourney and m.player = p_id and m.status = 'joined' and now() < t.ends_at;
  return true;
end $$;

-- ---------------------------------------------------------------------------------------------------------------------------------
-- OPTIONAL, ONE-OFF (run only if Paul decides to): repair tournaments that are live right now. For every joined member whose
-- snapshot was 0 pieces / 0 puzzles, take their current totals as the snapshot. Their own-puzzle pieces and puzzles then restart
-- from 0 (levels and shared-puzzle pieces are untouched). Real pieces placed since joining are lost too; there is no log to
-- separate them from history.
--
-- update public.tournament_members m set base_placed = coalesce(m.cur_placed, m.base_placed), base_done = coalesce(m.cur_done, m.base_done)
--   from public.tournaments t
--   where t.id = m.tourney and m.status = 'joined' and now() < t.ends_at and m.base_placed = 0 and m.base_done = 0;
