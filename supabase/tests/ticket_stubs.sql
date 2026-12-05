-- Run only on a development database. All rows in this test roll back.
begin;
insert into auth.users (id, aud, role, email) values
('31d3d8a1-2f2a-40d5-9000-000000000011','authenticated','authenticated','stub-a@example.test'),
('31d3d8a1-2f2a-40d5-9000-000000000012','authenticated','authenticated','stub-b@example.test');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"31d3d8a1-2f2a-40d5-9000-000000000011","role":"authenticated"}', true);
select (public.log_ticket('{"type":"movie","id":157336,"title":"Interstellar"}','47ed037a-3130-406c-9944-8aa2ad9b5811','2024-12-01 19:00Z',
  false,169,null,'Great screening','Friends','Home','cozy',8.5)).id;
select (public.log_ticket('{"type":"movie","id":157336,"title":"Interstellar"}','47ed037a-3130-406c-9944-8aa2ad9b5811','2024-12-01 19:00Z',
  false,169,null,'Changed on retry','Different','Elsewhere','hyped',1)).id;
select (public.log_ticket('{"type":"tv","id":42,"title":"Fixture"}','47ed037a-3130-406c-9944-8aa2ad9b5812','2024-12-01 19:00Z',
  false,null,'{"date":"2000-01-01","season":1,"number":1,"name":"First","runtime":25}','',null,null,null,null)).id;
do $$
begin
  if not exists (select from public.watch_events where id = '47ed037a-3130-406c-9944-8aa2ad9b5811'
    and companions = 'Friends' and venue = 'Home' and mood = 'cozy' and notes = 'Great screening') then
    raise exception 'Ticket details missing or changed on retry';
  end if;
  if (select rating from public.library where media_type = 'movie' and tmdb_id = 157336) <> 8.5 then raise exception 'Rating failed'; end if;
  if (select count(*) from public.episode_progress) <> 1 then raise exception 'Episode progress failed'; end if;
  begin
    update public.watch_events set companions = repeat('x',121);
    raise exception 'Oversize companions accepted';
  exception when check_violation then null; end;
  begin
    update public.watch_events set venue = repeat('x',81);
    raise exception 'Oversize venue accepted';
  exception when check_violation then null; end;
  begin
    update public.watch_events set mood = 'unknown';
    raise exception 'Unexpected mood accepted';
  exception when check_violation then null; end;
end $$;
select set_config('request.jwt.claims', '{"sub":"31d3d8a1-2f2a-40d5-9000-000000000012","role":"authenticated"}', true);
do $$
begin
  if exists (select from public.watch_events) then raise exception 'Private tickets leaked'; end if;
  update public.watch_events set notes = 'leaked' where id = '47ed037a-3130-406c-9944-8aa2ad9b5811';
  if found then raise exception 'Cross-account update succeeded'; end if;
  begin
    perform public.log_ticket('{"type":"movie","id":157336,"title":"Interstellar"}','47ed037a-3130-406c-9944-8aa2ad9b5811','2024-12-01 19:00Z',
      false,169,null,'','',null,null,8);
    raise exception 'Cross-account ticket ID was accepted';
  exception when unique_violation then null; end;
  if exists (select from public.library) then raise exception 'Failed ticket transaction left a library record'; end if;
end $$;
rollback;
