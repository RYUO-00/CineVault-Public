create function public.viewing_statistics(p_year integer) returns jsonb
language sql stable set search_path = '' as $$
  with viewing as (
    select e.* from public.watch_events e where e.user_id = (select auth.uid())
  ), selection as (
    select e.* from viewing e where p_year is null or extract(year from e.watched_at at time zone 'UTC') = p_year
  ), genre_counts as (
    select value as label, count(*) as count
    from selection e cross join lateral jsonb_array_elements_text(
      case when jsonb_typeof(e.media->'genres') = 'array' then e.media->'genres' else '[]'::jsonb end
    ) value group by value order by count desc, value limit 8
  ), credit_counts as (
    select c.kind, player.value as label, count(*) as count
    from selection e cross join (values ('actors'), ('directors')) c(kind)
    cross join lateral jsonb_array_elements_text(
      case when jsonb_typeof(e.media->c.kind) = 'array' then e.media->c.kind else '[]'::jsonb end
    ) player group by c.kind, player.value
  )
  select jsonb_build_object(
    'movies', (select count(distinct tmdb_id) from viewing where media_type = 'movie'),
    'series', (select count(*) from public.library where user_id = (select auth.uid()) and media_type = 'tv' and status = 'completed'),
    'episodes', (select count(*) from public.episode_progress where user_id = (select auth.uid())),
    'minutes', (select coalesce(sum(runtime),0) from viewing),
    'known', (select count(runtime) from viewing),
    'total', (select count(*) from viewing),
    'months', (select coalesce(jsonb_agg(m order by m.label), '[]') from (
      select to_char(watched_at at time zone 'UTC', 'YYYY-MM') as label, count(*) as count
      from selection group by 1 order by 1 desc limit 36
    ) m),
    'years', (select coalesce(jsonb_agg(y order by y.label desc), '[]') from (
      select to_char(watched_at at time zone 'UTC', 'YYYY') as label, count(*) as count from viewing group by 1
    ) y),
    'ratings', (select coalesce(jsonb_agg(r order by r.label::numeric), '[]') from (
      select rating::text as label, count(*) as count from public.library where user_id = (select auth.uid()) and rating is not null group by rating
    ) r),
    'formats', (select coalesce(jsonb_agg(f order by f.label), '[]') from (
      select case when media_type = 'movie' then 'Movies' when episode_number is null then 'Series' else 'Episodes' end as label,
        count(*) as count from selection group by 1
    ) f),
    'genres', (select coalesce(jsonb_agg(g order by g.count desc, g.label), '[]') from genre_counts g),
    'actors', (select coalesce(jsonb_agg(a order by a.count desc, a.label), '[]') from (
      select label, count from credit_counts where kind = 'actors' order by count desc, label limit 5
    ) a),
    'directors', (select coalesce(jsonb_agg(d order by d.count desc, d.label), '[]') from (
      select label, count from credit_counts where kind = 'directors' order by count desc, label limit 5
    ) d)
  )
$$;
revoke all on function public.viewing_statistics(integer) from public, anon;
grant execute on function public.viewing_statistics(integer) to authenticated;
