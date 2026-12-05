alter table public.watch_events
  add column companions text check (char_length(companions) <= 120),
  add column venue text check (char_length(venue) <= 80),
  add column mood text check (mood in ('cozy','hyped','teary','laughing','scared','thoughtful','bored','inspired'));

-- Reuse the existing viewing transaction, including its title lock and episode bookkeeping.
create function public.log_ticket(
  p_media jsonb, p_event uuid, p_watched_at timestamptz, p_rewatch boolean,
  p_runtime integer, p_episode jsonb, p_notes text, p_companions text,
  p_venue text, p_mood text, p_rating numeric
)
returns public.watch_events language plpgsql security invoker set search_path = '' as $$
declare
  owner_id uuid := auth.uid();
  media_kind text := p_media->>'type';
  title_id integer := (p_media->>'id')::integer;
  stub public.watch_events;
begin
  if owner_id is null then raise exception 'Authentication required'; end if;
  if p_event is null or p_rewatch is null or p_watched_at is null or
    (p_watched_at at time zone 'UTC')::date > (now() at time zone 'UTC')::date or
    p_notes is null or char_length(p_notes) > 280 or
    (p_rating is not null and (p_rating < 0.5 or p_rating > 10 or mod(p_rating, 0.5) <> 0)) or
    media_kind is null or media_kind not in ('movie','tv') or title_id is null or title_id <= 0 or
    (media_kind = 'tv') <> (p_episode is not null)
  then raise exception 'Invalid viewing details' using errcode = '22023'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(owner_id::text || ':' || media_kind || ':' || title_id::text, 0));
  select * into stub from public.watch_events
    where user_id = owner_id and id = p_event and media_type = media_kind and tmdb_id = title_id;
  if found then return stub; end if;
  perform public.record_viewing(p_media, case when p_rewatch then 'rewatch' when media_kind = 'tv' then 'episodes' else 'watch' end,
    p_event, p_runtime, case when p_episode is null then '[]'::jsonb else jsonb_build_array(p_episode) end);
  update public.watch_events set watched_at = p_watched_at, notes = p_notes,
    companions = p_companions, venue = p_venue, mood = p_mood
    where user_id = owner_id and id = p_event and media_type = media_kind and tmdb_id = title_id
    returning * into stub;
  if not found then raise exception 'Viewing already recorded' using errcode = '23505'; end if;
  if p_rating is not null then
    update public.library set rating = p_rating where user_id = owner_id and media_type = media_kind and tmdb_id = title_id;
  end if;
  return stub;
end $$;
revoke all on function public.log_ticket(jsonb,uuid,timestamptz,boolean,integer,jsonb,text,text,text,text,numeric) from public, anon;
grant execute on function public.log_ticket(jsonb,uuid,timestamptz,boolean,integer,jsonb,text,text,text,text,numeric) to authenticated;
