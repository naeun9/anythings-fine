-- Supabase 대시보드의 SQL Editor에 붙여넣고 한 번 실행한다.
-- 표는 서버에서만 읽고 쓴다. 브라우저용 키로는 아무것도 볼 수 없다.

create table public.rooms (
  id text primary key check (id ~ '^[a-km-z2-9]{8}$'),
  name text not null check (char_length(name) between 1 and 12),
  area text not null,
  people smallint not null check (people between 2 and 10),
  days date[] not null check (cardinality(days) between 1 and 5),
  from_hour smallint not null check (from_hour between 11 and 20),
  to_hour smallint not null check (to_hour between 12 and 21 and to_hour > from_hour),
  due timestamptz not null,
  -- 정해진 약속. 방장 열쇠를 가진 사람만 바꿀 수 있다.
  result jsonb,
  host_key text not null,
  created_at timestamptz not null default now()
);

create table public.answers (
  room_id text not null references public.rooms (id) on delete cascade,
  device text not null,
  name text not null check (char_length(name) between 1 and 8),
  free text[] not null check (cardinality(free) between 1 and 55),
  kinds text[] not null default '{}',
  budget numeric(4, 1) not null default 0,
  note text not null default '' check (char_length(note) <= 80),
  dropped text[] not null default '{}',
  updated_at timestamptz not null default now(),
  primary key (room_id, device)
);

-- 한곳에서 방을 너무 많이 만드는지 세는 표. IP는 알아볼 수 없게 바꿔서 1시간만 둔다.
create table public.makers (
  maker text not null,
  made_at timestamptz not null default now()
);
create index on public.makers (maker, made_at);

alter table public.makers enable row level security;
alter table public.rooms enable row level security;
alter table public.answers enable row level security;
revoke all on public.rooms, public.answers, public.makers from anon, authenticated;
grant select, insert, update, delete on public.rooms, public.answers, public.makers to service_role;

-- 가게 데이터. npm run push-places로 넣고 서버만 읽는다.
create table public.places (
  region text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.places enable row level security;
revoke all on public.places from anon, authenticated;
grant select, insert, update, delete on public.places to service_role;

-- 약속 날(정해지지 않았으면 마지막 날짜 후보)에서 7일이 지난 방을 답과 함께 지운다. 남은 방 수를 돌려준다.
create function public.tidy() returns bigint
language plpgsql
set search_path = ''
as $$
begin
  delete from public.makers where made_at < now() - interval '1 hour';
  delete from public.rooms
  where coalesce((result ->> 'day')::date, days[cardinality(days)]) < (now() at time zone 'Asia/Seoul')::date - 7;
  return (select count(*) from public.rooms);
end;
$$;

-- 방 만들기. 한곳에서 1시간에 30개까지.
create function public.create_room(
  p_maker text, p_host text, p_id text, p_name text, p_area text, p_people int,
  p_days date[], p_from int, p_to int, p_due timestamptz
) returns text
language plpgsql
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtext(p_maker));
  perform public.tidy();
  if (select count(*) from public.makers where maker = p_maker) >= 30 then
    return 'busy';
  end if;
  insert into public.rooms (id, name, area, people, days, from_hour, to_hour, due, host_key)
  values (p_id, p_name, p_area, p_people, p_days, p_from, p_to, p_due, p_host)
  on conflict (id) do nothing;
  if not found then
    return 'exists';
  end if;
  insert into public.makers (maker) values (p_maker);
  return 'created';
end;
$$;

-- 답 저장. 방을 잠그고 세기 때문에 동시에 보내도 정한 인원을 넘지 않는다.
create function public.save_answer(
  p_room text, p_device text, p_name text, p_free text[],
  p_kinds text[], p_budget numeric, p_note text, p_dropped text[]
) returns text
language plpgsql
set search_path = ''
as $$
declare
  r public.rooms%rowtype;
begin
  select * into r from public.rooms where id = p_room for update;
  if not found then
    return 'missing';
  end if;
  if now() >= r.due or (select count(*) from public.answers where room_id = p_room) >= r.people then
    return 'closed';
  end if;
  if exists (
    select 1 from public.answers
    where room_id = p_room and device <> p_device and lower(normalize(name, nfc)) = lower(normalize(p_name, nfc))
  ) then
    return 'taken';
  end if;
  insert into public.answers (room_id, device, name, free, kinds, budget, note, dropped)
  values (p_room, p_device, p_name, p_free, p_kinds, p_budget, p_note, p_dropped)
  on conflict (room_id, device) do update set
    name = excluded.name, free = excluded.free, kinds = excluded.kinds, budget = excluded.budget,
    note = excluded.note, dropped = excluded.dropped, updated_at = now();
  return 'saved';
end;
$$;

revoke execute on function public.tidy, public.create_room, public.save_answer from public, anon, authenticated;
grant execute on function public.tidy, public.create_room, public.save_answer to service_role;
