-- Shared puzzle rewards by share (1.1.8, Paul 2026-12-15): "the points divided between the two players need to be in relation to
-- how much of the puzzle they solve, and the player who places the last piece gets a point boost." The app pays 500 XP x (pieces
-- you placed / 12) + 100 XP if you placed the last piece (boosters unchanged for both). This function claims once, like duo_claim,
-- and says how many pieces you placed and whether yours was the last.
--
-- Production compatibility: purely additive. One new function; duo_claim is untouched, so 1.1.7 and older keep paying a flat 250 XP.
-- An app that calls duo_claim_share before this SQL has run falls back to duo_claim. Safe to run twice.

create or replace function public.duo_claim_share(p_id uuid, p_secret text, p_duo bigint) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  me public.players := player_auth(p_id, p_secret);
  mine int;
  total int;
  lastby uuid;
begin
  update public.duo_puzzles set a_claimed = true where id = p_duo and a = p_id and status = 'done' and not a_claimed;
  if not found then
    update public.duo_puzzles set b_claimed = true where id = p_duo and b = p_id and status = 'done' and not b_claimed;
    if not found then return json_build_object('ok', false); end if;
  end if;
  select count(*) filter (where placed_by = p_id)::int, count(*)::int into mine, total from public.duo_pieces where duo = p_duo and placed_by is not null;
  select placed_by into lastby from public.duo_pieces where duo = p_duo and placed_at is not null order by placed_at desc, piece desc limit 1;
  return json_build_object('ok', true, 'mine', mine, 'total', total, 'last', lastby is not distinct from p_id);
end $$;
revoke all on function public.duo_claim_share(uuid, text, bigint) from public;
grant execute on function public.duo_claim_share(uuid, text, bigint) to anon, authenticated;
