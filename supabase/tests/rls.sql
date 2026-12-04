-- Run on a development project. All test rows roll back.
begin;
insert into auth.users (id, aud, role, email) values
('31d3d8a1-2f2a-40d5-9000-000000000001','authenticated','authenticated','cinevault-rls-a@example.test'),
('31d3d8a1-2f2a-40d5-9000-000000000002','authenticated','authenticated','cinevault-rls-b@example.test');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"31d3d8a1-2f2a-40d5-9000-000000000001","role":"authenticated"}', true);
insert into public.library (media_type, tmdb_id, media, status)
values ('movie', 157336, '{"type":"movie","id":157336,"title":"Interstellar"}', 'watchlist');
insert into public.collections (id, name) values ('1cd20f84-38e0-42e2-9b8a-d00bd4d8bc39','Isolation fixture');
select public.record_viewing('{"type":"tv","id":42,"title":"Release fixture"}','episodes','47ed037a-3130-406c-9944-8aa2ad9b580f',null,
  '[{"date":"2000-01-01","season":0,"number":1,"name":"Released","runtime":30},{"date":"2099-01-01","season":0,"number":2,"name":"Future","runtime":30}]');
do $$
begin
  if (select count(*) from public.episode_progress) <> 1 then raise exception 'Released-episode constraint failed'; end if;
  if (public.viewing_statistics(null)->>'episodes')::integer <> 1 then raise exception 'Statistics failed'; end if;
end $$;
select set_config('request.jwt.claims', '{"sub":"31d3d8a1-2f2a-40d5-9000-000000000002","role":"authenticated"}', true);
do $$
begin
  if (select count(*) from public.library) <> 0 then raise exception 'Private library leaked'; end if;
  if (select count(*) from public.collections) <> 0 then raise exception 'Private collections leaked'; end if;
  if (select count(*) from public.watch_events) <> 0 then raise exception 'Private watch events leaked'; end if;
  if (select count(*) from public.episode_progress) <> 0 then raise exception 'Private progress leaked'; end if;
  if public.bulk_library_status(array['movie:157336'], 'watching') <> 0 then raise exception 'Cross-user library write succeeded'; end if;
  begin
    insert into public.collection_items(collection_id,media_type,tmdb_id,media)
    values ('1cd20f84-38e0-42e2-9b8a-d00bd4d8bc39','movie',157336,'{"type":"movie","id":157336,"title":"Interstellar"}');
    raise exception 'Cross-user collection write succeeded';
  exception when foreign_key_violation then null; end;
end $$;
reset role;
rollback;
