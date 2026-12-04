create function public.archive_media_category(p_media jsonb, p_override boolean default null) returns text
language sql immutable parallel safe set search_path = '' as $$
  select case when coalesce(p_override, p_media @> '{"genres":[16]}' and (
    p_media @> '{"language":"ja"}' or p_media @> '{"countries":["JP"]}' or p_media @> '{"keywords":["anime"]}'
  )) then 'anime' else p_media->>'type' end
$$;

alter table public.library
  add column anime_override boolean,
  add column watchlisted boolean,
  add column archive_category text generated always as (public.archive_media_category(media, anime_override)) stored,
  add column archive_search text generated always as (coalesce(media->>'title','') || ' ' || coalesce(media->>'originalTitle','')) stored,
  add column archive_release text generated always as (nullif(media->>'date','')) stored,
  add column archive_score numeric generated always as (case when jsonb_typeof(media->'score') = 'number' then (media->>'score')::numeric end) stored,
  add column archive_runtime numeric generated always as (case when jsonb_typeof(media->'runtime') = 'number' then (media->>'runtime')::numeric end) stored;

create index library_archive_category_idx on public.library (user_id, archive_category, created_at desc);

alter table public.profiles
  add column library_density text not null default 'comfortable' check (library_density in ('comfortable','dense')),
  drop constraint profiles_library_sort_check,
  add constraint profiles_library_sort_check check (library_sort in ('added','title','rating','released','watched','community','runtime','status'));

create function public.retain_legacy_watchlist() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.status = 'watchlist' and new.status in ('watching','completed','on_hold','dropped') and new.watchlisted is null then
    new.watchlisted := true;
  end if;
  return new;
end
$$;

create trigger retain_legacy_watchlist before update of status on public.library
  for each row execute function public.retain_legacy_watchlist();
revoke all on function public.retain_legacy_watchlist() from public, anon, authenticated;

create function public.edit_archive_selection(p_keys text[], p_status text, p_collection uuid) returns void
language plpgsql security invoker set search_path = '' as $$
declare v_user uuid := auth.uid();
begin
  if v_user is null or coalesce(cardinality(p_keys),0) not between 1 and 48
    or (p_status is null and p_collection is null)
    or (p_status is not null and p_status not in ('watching','on_hold','dropped','clear')) then
    raise exception 'Invalid library selection';
  end if;
  if p_collection is not null then
    if not exists (select 1 from public.collections where user_id = v_user and id = p_collection) then
      raise exception 'Collection unavailable';
    end if;
    insert into public.collection_items (user_id, collection_id, media_type, tmdb_id, media)
      select v_user, p_collection, l.media_type, l.tmdb_id, l.media from public.library l
      where l.user_id = v_user and l.media_type || ':' || l.tmdb_id = any(p_keys)
    on conflict (user_id, collection_id, media_type, tmdb_id) do nothing;
  end if;
  if p_status is not null then
    update public.library l
      set status = nullif(p_status,'clear')::public.library_status
      where l.user_id = v_user and l.media_type || ':' || l.tmdb_id = any(p_keys)
        and (p_status <> 'clear' or l.status is distinct from 'watchlist');
  end if;
end
$$;
revoke all on function public.edit_archive_selection(text[],text,uuid) from public, anon;
grant execute on function public.edit_archive_selection(text[],text,uuid) to authenticated;

create function public.archive_statistics(p_year integer, p_category text) returns jsonb
language sql stable security invoker set search_path = '' as $$
  with owned as (
    select l.* from public.library l where l.user_id = (select auth.uid())
  ), library as (
    select * from owned where p_category is null or archive_category = p_category
  ), viewing as (
    select e.*, public.archive_media_category(e.media, l.anime_override) as category
    from public.watch_events e left join owned l using (user_id, media_type, tmdb_id)
    where e.user_id = (select auth.uid())
      and (p_category is null or public.archive_media_category(e.media, l.anime_override) = p_category)
  ), selection as (
    select * from viewing where p_year is null or extract(year from watched_at at time zone 'UTC') = p_year
  ), movies as (
    select tmdb_id from selection where media_type = 'movie'
    union
    select tmdb_id from library where p_year is null and media_type = 'movie' and status = 'completed'
  ), series as (
    select tmdb_id from selection where media_type = 'tv'
    union
    select tmdb_id from library where p_year is null and media_type = 'tv' and status = 'completed'
  ), titles as (
    select distinct on (media_type,tmdb_id) media_type,tmdb_id,media
    from (
      select media_type,tmdb_id,media,watched_at from selection
      union all
      select media_type,tmdb_id,media,last_watched_at from library where p_year is null and status = 'completed'
    ) sources order by media_type,tmdb_id,watched_at desc nulls last
  ), ranks as (
    select c.kind, j.value as label, count(*) as count from titles t
    cross join (values ('genres'), ('actors'), ('directors')) c(kind)
    cross join lateral (select distinct value from jsonb_array_elements_text(
      case when jsonb_typeof(t.media->c.kind) = 'array' then t.media->c.kind else '[]'::jsonb end
    )) j group by c.kind, j.value
  )
  select jsonb_build_object(
    'movies', (select count(*) from movies),
    'seriesWatched', (select count(*) from series),
    'series', (select count(*) from library where media_type = 'tv' and status = 'completed'),
    'episodes', (select count(*) from public.episode_progress p join selection e on e.id = p.event_id where p.user_id = (select auth.uid())),
    'minutes', (select coalesce(sum(runtime),0) from selection),
    'known', (select count(runtime) from selection),
    'total', (select count(*) from selection),
    'rewatches', (select count(*) from selection where rewatch),
    'undated', (select count(*) from library where last_watched_at is null and status = 'completed'),
    'months', (select coalesce(jsonb_agg(m order by m.label), '[]') from (
      select to_char(watched_at at time zone 'UTC', 'YYYY-MM') as label, count(*) as count
      from selection group by 1 order by 1 desc limit 36
    ) m),
    'years', (select coalesce(jsonb_agg(y order by y.label desc), '[]') from (
      select to_char(watched_at at time zone 'UTC', 'YYYY') as label, count(*) as count from viewing group by 1
    ) y),
    'ratings', (select coalesce(jsonb_agg(r order by r.label::numeric), '[]') from (
      select rating::text as label, count(*) as count from library where rating is not null group by rating
    ) r),
    'formats', (select coalesce(jsonb_agg(f order by f.label), '[]') from (
      select case category when 'anime' then 'Anime' when 'tv' then 'TV series' else 'Movies' end as label,
        count(*) as count from selection group by 1
    ) f),
    'genres', (select coalesce(jsonb_agg(g order by g.count desc, g.label), '[]') from (
      select label,count from ranks where kind = 'genres' order by count desc,label limit 8
    ) g),
    'actors', (select coalesce(jsonb_agg(a order by a.count desc, a.label), '[]') from (
      select label,count from ranks where kind = 'actors' order by count desc,label limit 5
    ) a),
    'directors', (select coalesce(jsonb_agg(d order by d.count desc, d.label), '[]') from (
      select label,count from ranks where kind = 'directors' order by count desc,label limit 5
    ) d)
  )
$$;
revoke all on function public.archive_statistics(integer,text) from public, anon;
grant execute on function public.archive_statistics(integer,text) to authenticated;
