alter table public.watch_events add unique (user_id, id, tmdb_id, season_number, episode_number);
alter table public.episode_progress drop constraint episode_event_owner_fkey;
alter table public.episode_progress add constraint episode_progress_viewing_fkey
  foreign key (user_id, event_id, tmdb_id, season_number, episode_number)
  references public.watch_events (user_id, id, tmdb_id, season_number, episode_number) on delete cascade;
create index episode_progress_viewing_idx on public.episode_progress (user_id, event_id, tmdb_id, season_number, episode_number);

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated;

alter function public.delete_my_account() rename to delete_account_for_current_user;
alter function public.delete_account_for_current_user() set schema private;
create or replace function private.delete_account_for_current_user() returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid();
begin
  if v_user is null or not exists (
    select 1 from jsonb_array_elements(coalesce(auth.jwt()->'amr', '[]'::jsonb)) as method
    where method->>'method' = 'password' and (method->>'timestamp')::bigint >= extract(epoch from now() - interval '5 minutes')
  ) then raise exception 'Recent password authentication required'; end if;
  delete from auth.users where id = v_user;
end
$$;
revoke all on function private.delete_account_for_current_user() from public, anon;
grant execute on function private.delete_account_for_current_user() to authenticated;

create function public.delete_my_account() returns void
language sql set search_path = '' as $$
  select private.delete_account_for_current_user();
$$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
