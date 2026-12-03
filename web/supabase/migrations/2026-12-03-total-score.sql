-- Leaderboard score becomes a grand total (Paul 2026-12-03).
--
-- Before: score = rating (best 10 of the last 20 Normal clears, averaged) + up to 10% for the daily streak. It went DOWN when a
-- strong clear dropped out of the last 20 or a streak broke, which players read as the game taking points away (one wanted to
-- uninstall). Now score = every point the player has ever earned (their XP), and it never goes down. Rating and tier are unchanged.
--
-- Works with every app version already in the stores: they all send p_xp (their lifetime total) to submit_score, and the board
-- shows the server's score. Only the phone's own level-complete box still shows the old number until the next app update.
--
-- Anti-cheat: p_xp was never checked, so the score may grow by at most one best-possible clear (the same 240 x (1 + level/10) the
-- rating check allows, plus the 25 daily bonus) per 10 seconds since the last submit. A real player can't beat that; if a sync
-- ever does, the rest is not lost, it arrives with the next submit (the phone always sends its full total).
--
-- Safe to run more than once. Nothing is dropped; submit_score keeps its signature.

-- One-off: everyone's score becomes their total. prev_score too, so nobody's next clear looks like a jump past the whole board.
update public.players set score = xp, prev_score = xp where score is distinct from xp or prev_score is distinct from xp;

create or replace function public.submit_score(p_id uuid, p_secret text, p_name text, p_rating int, p_xp int, p_streak int, p_level int)
returns table (rank bigint, score int, tier text)
language plpgsql security definer set search_path = public, extensions as $$
#variable_conflict use_column
declare
  existing public.players;
  clean_name text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
  per_clear numeric := 240 * (1 + p_level / 10.0) + 25;
  new_score int;
  new_rank bigint;
begin
  if char_length(coalesce(p_secret, '')) < 16 then raise exception 'bad secret'; end if;
  if char_length(clean_name) not between 2 and 16 then raise exception 'bad name'; end if;
  if not name_ok(clean_name) then raise exception 'name not allowed'; end if;
  if p_level < 1 or p_level > 100000 or p_rating < 0 or p_xp < 0 or p_streak < 0 or p_streak > 100000 then raise exception 'bad values'; end if;
  if p_rating > 240 * (1 + p_level / 10.0) then raise exception 'rating out of range'; end if;

  select * into existing from public.players where id = p_id;
  if not found then
    -- A new player (or a new install posting an old save): at most three best-possible clears of every level reached.
    new_score := least(p_xp, floor(per_clear * p_level * 3))::int;
    insert into public.players (id, secret_hash, name, rating, score, xp, streak, best_streak, level, tier, last_played)
    values (p_id, crypt(p_secret, gen_salt('bf')), clean_name, p_rating, new_score, p_xp, p_streak, p_streak, p_level, tier_for(p_rating), now());
  else
    if existing.secret_hash <> crypt(p_secret, existing.secret_hash) then raise exception 'bad secret'; end if;
    -- The grand total: never lower than before, never past what the phone reports, and no faster than a real player can earn.
    new_score := greatest(existing.score, least(p_xp::numeric,
      existing.score + per_clear * greatest(1, ceil(extract(epoch from now() - existing.updated_at) / 10))))::int;
    update public.players set name = clean_name, rating = p_rating, score = new_score, prev_score = existing.score,
      xp = greatest(existing.xp, p_xp), streak = p_streak, best_streak = greatest(existing.best_streak, p_streak), level = greatest(existing.level, p_level), tier = tier_for(p_rating),
      name_hidden = existing.name_hidden and existing.name = clean_name, updated_at = now(),
      last_played = case when p_xp > existing.xp then now() else existing.last_played end
    where id = p_id;
    -- A new name starts clean.
    if existing.name <> clean_name then delete from public.name_reports where player = p_id; end if;
    -- Who this submit passed (read by my_news for "Sam passed you").
    if new_score > existing.score then
      insert into public.passes (passed, passer)
      select o.id, p_id from public.players o where o.id <> p_id and o.score > existing.score and o.score < new_score
      order by o.score desc limit 50
      on conflict (passed, passer) do update set at = now();
      if random() < 0.02 then delete from public.passes where at < now() - interval '8 days'; end if;
    end if;
  end if;
  new_rank := (select count(*) + 1 from public.players p where p.score > new_score);
  if new_score > 0 then update public.players set best_rank = least(coalesce(best_rank, new_rank), new_rank) where id = p_id; end if;
  return query select new_rank, new_score, tier_for(p_rating);
end $$;
revoke all on function public.submit_score(uuid, text, text, int, int, int, int) from public;
grant execute on function public.submit_score(uuid, text, text, int, int, int, int) to anon, authenticated;
