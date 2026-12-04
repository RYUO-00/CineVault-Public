create type public.library_status as enum ('watchlist','watching','completed','on_hold','dropped');

create table public.profiles (
  user_id uuid primary key references auth.users on delete cascade default auth.uid(),
  display_name text not null default '' check (char_length(display_name) <= 60),
  avatar_url text not null default '' check (char_length(avatar_url) <= 500),
  language text not null default 'en' check (language ~ '^[a-z]{2}$'),
  region text not null default 'IN' check (region ~ '^[A-Z]{2}$'),
  appearance text not null default 'dark' check (appearance in ('dark','dim')),
  library_view text not null default 'grid' check (library_view in ('grid','list')),
  library_sort text not null default 'added' check (library_sort in ('added','title','rating','released','watched'))
);

create table public.library (
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  media_type text not null check (media_type in ('movie','tv')),
  tmdb_id integer not null check (tmdb_id > 0),
  media jsonb not null,
  title text generated always as (media->>'title') stored not null,
  language text generated always as (media->>'language') stored,
  release_date text generated always as (media->>'date') stored,
  status public.library_status,
  favorite boolean not null default false,
  rating numeric(3,1) check (rating between 0.5 and 10 and mod(rating, 0.5) = 0),
  notes text not null default '' check (char_length(notes) <= 6000),
  spoiler boolean not null default false,
  priority smallint not null default 0 check (priority between 0 and 3),
  created_at timestamptz not null default now(),
  last_watched_at timestamptz,
  primary key (user_id, media_type, tmdb_id),
  check (media->>'type' is not distinct from media_type and media->>'id' is not distinct from tmdb_id::text)
);
create index library_status_idx on public.library (user_id, status, created_at desc);
create index library_title_idx on public.library (user_id, title);
create index library_watched_idx on public.library (user_id, last_watched_at desc nulls last);
create index library_favorite_idx on public.library (user_id, created_at desc) where favorite;
create index library_rating_idx on public.library (user_id, rating desc nulls last);
create index library_release_idx on public.library (user_id, release_date desc);

create table public.watch_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  media_type text not null check (media_type in ('movie','tv')),
  tmdb_id integer not null check (tmdb_id > 0),
  media jsonb not null,
  season_number integer check (season_number >= 0),
  episode_number integer check (episode_number > 0),
  episode_name text,
  watched_at timestamptz not null default now(),
  runtime integer check (runtime between 1 and 1500),
  rewatch boolean not null default false,
  notes text not null default '' check (char_length(notes) <= 6000),
  check (media->>'type' is not distinct from media_type and media->>'id' is not distinct from tmdb_id::text),
  check ((season_number is null) = (episode_number is null)),
  check (media_type = 'tv' or season_number is null)
);
create index watch_events_diary_idx on public.watch_events (user_id, watched_at desc);
create index watch_events_media_idx on public.watch_events (user_id, media_type, tmdb_id, watched_at desc);

create table public.episode_progress (
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  tmdb_id integer not null check (tmdb_id > 0),
  season_number integer not null check (season_number >= 0),
  episode_number integer not null check (episode_number > 0),
  event_id uuid not null references public.watch_events on delete cascade,
  watched_at timestamptz not null default now(),
  primary key (user_id, tmdb_id, season_number, episode_number),
  unique (event_id)
);

create table public.collections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  description text not null default '' check (char_length(description) <= 500),
  cover_url text not null default '' check (char_length(cover_url) <= 500),
  sort_order text not null default 'added' check (sort_order in ('added','title','released')),
  created_at timestamptz not null default now(),
  unique (user_id, id)
);
create unique index collections_name_idx on public.collections (user_id, lower(btrim(name)));

create table public.collection_items (
  user_id uuid not null default auth.uid(),
  collection_id uuid not null,
  media_type text not null check (media_type in ('movie','tv')),
  tmdb_id integer not null check (tmdb_id > 0),
  media jsonb not null,
  created_at timestamptz not null default now(),
  primary key (user_id, collection_id, media_type, tmdb_id),
  foreign key (user_id, collection_id) references public.collections (user_id, id) on delete cascade,
  check (media->>'type' is not distinct from media_type and media->>'id' is not distinct from tmdb_id::text)
);

do $$
declare rel text;
begin
  foreach rel in array array['profiles','library','watch_events','episode_progress','collections','collection_items'] loop
    execute format('alter table public.%I enable row level security', rel);
    execute format('revoke all on public.%I from anon', rel);
    execute format('grant select, insert, update, delete on public.%I to authenticated', rel);
    execute format('create policy owner_select on public.%I for select to authenticated using ((select auth.uid()) = user_id)', rel);
    execute format('create policy owner_insert on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', rel);
    execute format('create policy owner_update on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', rel);
    execute format('create policy owner_delete on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', rel);
  end loop;
end
$$;

alter table public.watch_events add unique (user_id, id);
alter table public.episode_progress drop constraint episode_progress_event_id_fkey;
alter table public.episode_progress add constraint episode_event_owner_fkey
  foreign key (user_id, event_id) references public.watch_events (user_id, id) on delete cascade;

create function public.refresh_last_watched() returns trigger language plpgsql set search_path = '' as $$
declare v_user uuid := coalesce(new.user_id, old.user_id);
declare v_type text := coalesce(new.media_type, old.media_type);
declare v_id integer := coalesce(new.tmdb_id, old.tmdb_id);
begin
  update public.library l set last_watched_at = (
    select max(e.watched_at) from public.watch_events e where e.user_id = v_user and e.media_type = v_type and e.tmdb_id = v_id
  ) where l.user_id = v_user and l.media_type = v_type and l.tmdb_id = v_id;
  return null;
end
$$;
create trigger watch_event_date after insert or update of watched_at or delete on public.watch_events for each row execute function public.refresh_last_watched();
revoke all on function public.refresh_last_watched() from public, anon, authenticated;

create function public.record_viewing(p_media jsonb, p_action text, p_event uuid, p_runtime integer default null, p_episodes jsonb default '[]')
returns void language plpgsql set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_id integer := (p_media->>'id')::integer;
  v_type text := p_media->>'type';
  ep jsonb;
  v_event uuid;
  v_is_rewatch boolean := p_action = 'rewatch';
  v_prior_status public.library_status;
  v_previous uuid;
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  if p_action not in ('watch','rewatch','unwatch','episodes','unepisode') then raise exception 'Invalid viewing action'; end if;
  if p_action in ('episodes','unepisode') and v_type <> 'tv' then raise exception 'Series required'; end if;
  if p_action = 'watch' and v_type <> 'movie' then raise exception 'Movie required'; end if;
  if jsonb_array_length(p_episodes) > 1500 then raise exception 'Too many episodes'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_user::text || ':' || v_type || ':' || v_id::text, 0));
  select status into v_prior_status from public.library where user_id = v_user and media_type = v_type and tmdb_id = v_id;
  if p_action in ('watch','rewatch','episodes') then
    insert into public.library (user_id, media_type, tmdb_id, media, status)
    values (v_user, v_type, v_id, p_media, (case when v_type = 'movie' then 'completed' else 'watching' end)::public.library_status)
    on conflict (user_id, media_type, tmdb_id) do update set
      media = excluded.media,
      status = case when v_type = 'movie' then 'completed'::public.library_status
                    when v_prior_status is null or v_prior_status = 'watchlist' then 'watching'::public.library_status
                    else v_prior_status end,
      last_watched_at = coalesce(public.library.last_watched_at,
        (select max(watched_at) from public.watch_events where user_id = v_user and media_type = v_type and tmdb_id = v_id));
  end if;
  if p_action in ('watch','rewatch') and jsonb_array_length(p_episodes) = 0 then
    if not v_is_rewatch and exists (select 1 from public.watch_events where user_id = v_user and media_type = v_type and tmdb_id = v_id and not rewatch) then return; end if;
    insert into public.watch_events (id, user_id, media_type, tmdb_id, media, runtime, rewatch)
    values (p_event, v_user, v_type, v_id, p_media, p_runtime, v_is_rewatch) on conflict (id) do nothing;
  elsif p_action = 'unwatch' and v_type = 'movie' then
    update public.library set status = null where user_id = v_user and media_type = v_type and tmdb_id = v_id and status = 'completed';
  else
    for ep in select value from jsonb_array_elements(p_episodes) loop
      if (ep->>'date')::date is null or (ep->>'date')::date > (now() at time zone 'UTC')::date then continue; end if;
      select event_id into v_previous from public.episode_progress
      where user_id = v_user and tmdb_id = v_id and season_number = (ep->>'season')::integer and episode_number = (ep->>'number')::integer;
      if p_action = 'unepisode' then
        delete from public.watch_events where user_id = v_user and id = v_previous;
      elsif v_previous is null or v_is_rewatch then
        v_event := case when jsonb_array_length(p_episodes) = 1 then p_event else pg_catalog.gen_random_uuid() end;
        insert into public.watch_events (id, user_id, media_type, tmdb_id, media, season_number, episode_number, episode_name, runtime, rewatch)
        values (v_event, v_user, v_type, v_id, p_media, (ep->>'season')::integer, (ep->>'number')::integer, ep->>'name', (ep->>'runtime')::integer, v_is_rewatch)
        on conflict (id) do nothing;
        if found and not v_is_rewatch then
          insert into public.episode_progress (user_id, tmdb_id, season_number, episode_number, event_id)
          values (v_user, v_id, (ep->>'season')::integer, (ep->>'number')::integer, v_event);
        end if;
      end if;
    end loop;
  end if;
end
$$;
revoke all on function public.record_viewing(jsonb,text,uuid,integer,jsonb) from public, anon;
grant execute on function public.record_viewing(jsonb,text,uuid,integer,jsonb) to authenticated;

create function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid();
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  delete from auth.users where id = v_user;
end
$$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
