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
insert into public.library (media_type, tmdb_id, media, status)
values ('tv', 157336, '{"type":"tv","id":157336,"title":"Archive fixture","genres":[16],"language":"ja"}', 'completed');
select public.edit_archive_selection(array['movie:157336'], 'watching', '1cd20f84-38e0-42e2-9b8a-d00bd4d8bc39');
update public.library set anime_override = false where media_type = 'tv' and tmdb_id = 157336;
select public.record_viewing('{"type":"tv","id":42,"title":"Release fixture"}','episodes','47ed037a-3130-406c-9944-8aa2ad9b580f',null,
  '[{"date":"2000-01-01","season":0,"number":1,"name":"Released","runtime":30},{"date":"2099-01-01","season":0,"number":2,"name":"Future","runtime":30}]');
do $$
begin
  if (select count(*) from public.episode_progress) <> 1 then raise exception 'Released-episode constraint failed'; end if;
  if (public.viewing_statistics(null)->>'episodes')::integer <> 1 then raise exception 'Statistics failed'; end if;
  if (public.archive_statistics(null,'tv')->>'series')::integer <> 1 then raise exception 'Classification override missing from statistics'; end if;
  if (public.archive_statistics(null,'anime')->>'series')::integer <> 0 then raise exception 'Categories overlap'; end if;
  if (public.archive_statistics(null,null)->>'total')::integer <> 1 then raise exception 'Undated titles produced viewing events'; end if;
  if not exists (select from public.library where media_type = 'movie' and tmdb_id = 157336 and watchlisted and status = 'watching') then raise exception 'Watchlist was cleared by status update'; end if;
  if (select count(*) from public.collection_items) <> 1 then raise exception 'Bulk collection edit failed'; end if;
end $$;
select set_config('request.jwt.claims', '{"sub":"31d3d8a1-2f2a-40d5-9000-000000000002","role":"authenticated"}', true);
do $$
begin
  if (select count(*) from public.library) <> 0 then raise exception 'Private library leaked'; end if;
  if (select count(*) from public.collections) <> 0 then raise exception 'Private collections leaked'; end if;
  if (select count(*) from public.watch_events) <> 0 then raise exception 'Private watch events leaked'; end if;
  if (select count(*) from public.episode_progress) <> 0 then raise exception 'Private progress leaked'; end if;
  if public.bulk_library_status(array['movie:157336'], 'watching') <> 0 then raise exception 'Cross-user library write succeeded'; end if;
  if (public.archive_statistics(null,null)->>'total')::integer <> 0 then raise exception 'Cross-account archive statistics leaked'; end if;
  perform public.edit_archive_selection(array['movie:157336'], 'dropped', null);
  begin
    perform public.edit_archive_selection(array['movie:157336'], null, '1cd20f84-38e0-42e2-9b8a-d00bd4d8bc39');
    raise exception 'Cross-account bulk collection write succeeded' using errcode = 'XX000';
  exception when raise_exception then null; end;
  begin
    insert into public.collection_items(collection_id,media_type,tmdb_id,media)
    values ('1cd20f84-38e0-42e2-9b8a-d00bd4d8bc39','movie',157336,'{"type":"movie","id":157336,"title":"Interstellar"}');
    raise exception 'Cross-user collection write succeeded';
  exception when foreign_key_violation then null; end;
end $$;
reset role;
rollback;
