-- Supabase SQL Editor에서 실행하세요. 공개 키만 브라우저에 사용합니다.
create table if not exists public.gallery_guestbook (
  id bigint generated always as identity primary key,
  exhibit_id text not null,
  message text not null check (char_length(trim(message)) between 1 and 200),
  created_at timestamptz not null default now()
);
alter table public.gallery_guestbook drop constraint if exists gallery_guestbook_exhibit_id_check;
alter table public.gallery_guestbook add constraint gallery_guestbook_exhibit_id_check check (exhibit_id in ('eonmyeongnok','snap','where','sketchcatch','ilguda','harugi','inuna'));
alter table public.gallery_guestbook enable row level security;
grant select, insert on public.gallery_guestbook to anon, authenticated;
grant usage, select on sequence public.gallery_guestbook_id_seq to anon, authenticated;
drop policy if exists "Anyone can read guestbook" on public.gallery_guestbook;
drop policy if exists "Anyone can write guestbook" on public.gallery_guestbook;
create policy "Anyone can read guestbook" on public.gallery_guestbook for select to anon, authenticated using (true);
create policy "Anyone can write guestbook" on public.gallery_guestbook for insert to anon, authenticated with check (true);

create table if not exists public.gallery_votes (
  ballot_id uuid primary key,
  exhibit_id text not null check (exhibit_id in ('eonmyeongnok','snap','where','sketchcatch','ilguda','harugi','inuna')),
  created_at timestamptz not null default now()
);
alter table public.gallery_votes enable row level security;
revoke all on public.gallery_votes from anon, authenticated;

-- 기존 익명 투표 함수는 더 이상 호출할 수 없도록 제거합니다.
drop function if exists public.gallery_vote(uuid, text);
alter table public.gallery_votes add column if not exists voter_email text;
create unique index if not exists gallery_votes_voter_email_unique on public.gallery_votes (lower(voter_email)) where voter_email is not null;

create table if not exists public.gallery_test_votes (
  voter_email text primary key,
  exhibit_id text not null,
  created_at timestamptz not null default now()
);
alter table public.gallery_test_votes enable row level security;
revoke all on public.gallery_test_votes from public, anon, authenticated;

create or replace function public.gallery_vote(p_exhibit_id text, p_test_key text default null)
returns text language plpgsql security definer set search_path = '' as $$
declare verified_email text;
begin
  if now() >= '2027-01-01T00:00:00+09:00'::timestamptz then
    raise exception 'Voting is closed';
  end if;
  select lower(trim(email)) into verified_email from auth.users
    where id = auth.uid() and email_confirmed_at is not null and email is not null;
  if verified_email is null or verified_email = '' then
    raise exception 'Verified email required';
  end if;
  if p_exhibit_id not in ('eonmyeongnok','snap','where','sketchcatch','ilguda','harugi','inuna') then
    raise exception 'Invalid exhibit';
  end if;
  if now() < '2026-12-16T00:00:00+09:00'::timestamptz then
    if public.gallery_verify_exhibitor_key(p_test_key) is null then raise exception 'Voting is closed'; end if;
    insert into public.gallery_test_votes (voter_email, exhibit_id) values (verified_email, p_exhibit_id) on conflict do nothing;
    if not found then return 'test_duplicate'; end if;
    return 'test_ok';
  end if;
  insert into public.gallery_votes (ballot_id, exhibit_id, voter_email)
    values (gen_random_uuid(), p_exhibit_id, verified_email)
    on conflict (lower(voter_email)) where voter_email is not null do nothing;
  if not found then return 'duplicate'; end if;
  return 'ok';
end $$;

create or replace function public.gallery_vote_results()
returns table (exhibit_id text, votes bigint) language sql security definer set search_path = '' as $$
  select v.exhibit_id, count(*) from public.gallery_votes v
  where now() >= '2027-01-01T00:00:00+09:00'::timestamptz
    and v.created_at >= '2026-12-16T00:00:00+09:00'::timestamptz
    and v.created_at < '2027-01-01T00:00:00+09:00'::timestamptz group by v.exhibit_id;
$$;
revoke all on function public.gallery_vote(text, text) from public, anon;
revoke all on function public.gallery_vote_results() from public;
grant execute on function public.gallery_vote(text, text) to authenticated;
grant execute on function public.gallery_vote_results() to anon, authenticated;

create table if not exists public.gallery_applause_counts (
  exhibit_id text primary key check (exhibit_id in ('eonmyeongnok','snap','where','sketchcatch','ilguda','harugi','inuna')),
  count bigint not null default 0
);
alter table public.gallery_applause_counts enable row level security;
revoke all on public.gallery_applause_counts from anon, authenticated;
create or replace function public.gallery_applause(p_exhibit_id text)
returns void language sql security definer set search_path = '' as $$
  insert into public.gallery_applause_counts (exhibit_id, count) values (p_exhibit_id, 1)
  on conflict (exhibit_id) do update set count = public.gallery_applause_counts.count + 1;
$$;
revoke all on function public.gallery_applause(text) from public;
grant execute on function public.gallery_applause(text) to anon, authenticated;

-- 전시 기간에 발생한 활동만 집계합니다. 기존 박수 누적치는 시험·기간 외 기록이 섞일 수 있어 제외합니다.
create table if not exists public.gallery_award_activity (
  exhibit_id text primary key check (exhibit_id in ('eonmyeongnok','snap','where','sketchcatch','ilguda','harugi','inuna')),
  applause bigint not null default 0,
  npc_dialogues bigint not null default 0,
  guestbook bigint not null default 0
);
alter table public.gallery_award_activity add column if not exists guestbook bigint not null default 0;
alter table public.gallery_award_activity enable row level security;
revoke all on public.gallery_award_activity from public, anon, authenticated;

create or replace function public.gallery_applause(p_exhibit_id text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if now() < '2026-12-16T00:00:00+09:00'::timestamptz or now() >= '2027-01-01T00:00:00+09:00'::timestamptz then
    raise exception 'Exhibition is closed';
  end if;
  insert into public.gallery_applause_counts (exhibit_id, count) values (p_exhibit_id, 1)
    on conflict (exhibit_id) do update set count = public.gallery_applause_counts.count + 1;
  insert into public.gallery_award_activity (exhibit_id, applause) values (p_exhibit_id, 1)
    on conflict (exhibit_id) do update set applause = public.gallery_award_activity.applause + 1;
end $$;

create or replace function public.gallery_npc_dialogue(p_exhibit_id text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if now() < '2026-12-16T00:00:00+09:00'::timestamptz or now() >= '2027-01-01T00:00:00+09:00'::timestamptz then
    raise exception 'Exhibition is closed';
  end if;
  insert into public.gallery_award_activity (exhibit_id, npc_dialogues) values (p_exhibit_id, 1)
    on conflict (exhibit_id) do update set npc_dialogues = public.gallery_award_activity.npc_dialogues + 1;
end $$;
revoke all on function public.gallery_npc_dialogue(text) from public;
grant execute on function public.gallery_npc_dialogue(text) to anon, authenticated;

create or replace function public.gallery_record_guestbook_award()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if now() >= '2026-12-16T00:00:00+09:00'::timestamptz and now() < '2027-01-01T00:00:00+09:00'::timestamptz then
    insert into public.gallery_award_activity (exhibit_id, guestbook) values (new.exhibit_id, 1)
      on conflict (exhibit_id) do update set guestbook = public.gallery_award_activity.guestbook + 1;
  end if;
  return new;
end $$;
revoke all on function public.gallery_record_guestbook_award() from public;
drop trigger if exists gallery_guestbook_award_insert on public.gallery_guestbook;
create trigger gallery_guestbook_award_insert after insert on public.gallery_guestbook
  for each row execute function public.gallery_record_guestbook_award();

create or replace function public.gallery_award_stats()
returns table (exhibit_id text, votes bigint, applause bigint, npc_dialogues bigint, guestbook bigint)
language plpgsql security definer set search_path = '' as $$
begin
  if now() < '2027-01-01T00:00:00+09:00'::timestamptz then
    raise exception 'Exhibition is not finished';
  end if;
  return query
  with exhibits(id) as (values ('eonmyeongnok'),('snap'),('where'),('sketchcatch'),('ilguda'),('harugi'),('inuna')),
  vote_totals as (
    select v.exhibit_id, count(*) as total from public.gallery_votes v
    where v.created_at >= '2026-12-16T00:00:00+09:00'::timestamptz and v.created_at < '2027-01-01T00:00:00+09:00'::timestamptz group by v.exhibit_id
  )
  select e.id, coalesce(v.total, 0), coalesce(a.applause, 0), coalesce(a.npc_dialogues, 0), coalesce(a.guestbook, 0)
  from exhibits e left join vote_totals v on v.exhibit_id = e.id
  left join public.gallery_award_activity a on a.exhibit_id = e.id;
end $$;
revoke all on function public.gallery_award_stats() from public;
grant execute on function public.gallery_award_stats() to anon, authenticated;
