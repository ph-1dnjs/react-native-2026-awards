-- Run once after gallery.sql. Only grouped counts are public.
create or replace function public.gallery_interim_results()
returns table (exhibit_id text, votes bigint)
language plpgsql security definer set search_path = '' as $$
declare
  cutoff constant timestamptz := '2026-12-18T14:00:00+09:00';
begin
  if now() < cutoff then
    raise exception 'Interim results are not available yet';
  end if;
  return query
    select v.exhibit_id, count(*) from public.gallery_votes v
    where v.created_at >= '2026-12-16T00:00:00+09:00'::timestamptz
      and v.created_at <= cutoff
    group by v.exhibit_id;
end;
$$;
revoke all on function public.gallery_interim_results() from public;
grant execute on function public.gallery_interim_results() to anon, authenticated;
