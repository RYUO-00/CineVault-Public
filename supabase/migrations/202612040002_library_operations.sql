create function public.bulk_library_status(p_keys text[], p_status public.library_status)
returns integer language plpgsql set search_path = '' as $$
declare v_count integer;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if cardinality(p_keys) not between 1 and 48 then raise exception 'Invalid selection'; end if;
  if p_status = 'completed' then raise exception 'Use viewing actions for completion'; end if;
  update public.library set status = p_status
    where user_id = auth.uid() and media_type || ':' || tmdb_id::text = any(p_keys);
  get diagnostics v_count = row_count;
  return v_count;
end
$$;
revoke all on function public.bulk_library_status(text[],public.library_status) from public, anon;
grant execute on function public.bulk_library_status(text[],public.library_status) to authenticated;

create function public.import_confirmed(p_items jsonb) returns integer
language plpgsql set search_path = '' as $$
declare v_item jsonb;
declare v_media jsonb;
declare v_count integer := 0;
declare v_watched_at timestamptz;
declare v_user uuid := auth.uid();
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 50 then
    raise exception 'Import 1 to 50 confirmed matches per request';
  end if;
  for v_item in select value from jsonb_array_elements(p_items) loop
    v_media := v_item->'media';
    insert into public.library(user_id, media_type, tmdb_id, media, status, rating, notes, favorite)
    values (v_user, v_media->>'type', (v_media->>'id')::integer, v_media, (v_item->>'status')::public.library_status,
      (v_item->>'rating')::numeric, coalesce(v_item->>'notes', ''), coalesce((v_item->>'favorite')::boolean, false))
    on conflict (user_id, media_type, tmdb_id) do nothing;
    if not found then continue; end if;
    v_count := v_count + 1;
    if v_item->>'watchedAt' is not null then
      v_watched_at := (v_item->>'watchedAt')::timestamptz;
      if (v_watched_at at time zone 'UTC')::date > (now() at time zone 'UTC')::date then
        raise exception 'Viewing date is in the future';
      end if;
      insert into public.watch_events(user_id,media_type,tmdb_id,media,watched_at,runtime)
      values (v_user,v_media->>'type',(v_media->>'id')::integer,v_media,v_watched_at,(v_item->>'runtime')::integer);
    end if;
  end loop;
  return v_count;
end
$$;
revoke all on function public.import_confirmed(jsonb) from public, anon;
grant execute on function public.import_confirmed(jsonb) to authenticated;
