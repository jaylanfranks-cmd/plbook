-- PL Book database setup. Paste into Supabase > SQL Editor and click Run. Safe to run again.
-- Access rules (enforced by the database, not just the app):
--   PL and PSG: see and change everything in their platoon.
--   SL: sees platoon-wide rows (squad is null) and their own squad's rows; changes only their own squad's rows.
--   Rows tagged squad = '__leaders' (NCO 1-on-1 notes) are visible to PL and PSG only.

create table if not exists public.units (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.members (
  unit_id uuid not null references public.units(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  email text,
  role text not null check (role in ('PL', 'PSG', 'SL')),
  squad text,
  primary key (unit_id, user_id)
);

create table if not exists public.invites (
  unit_id uuid not null references public.units(id) on delete cascade,
  email text not null,
  role text not null check (role in ('PL', 'PSG', 'SL')),
  squad text,
  created_at timestamptz not null default now(),
  primary key (unit_id, email)
);

create table if not exists public.records (
  unit_id uuid not null references public.units(id) on delete cascade,
  coll text not null,
  id text not null,
  squad text,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid(),
  primary key (unit_id, coll, id)
);
create index if not exists records_unit_squad on public.records (unit_id, squad);

-- helpers (security definer so policies can read members without recursion)
create or replace function public.my_role(u uuid) returns text
language sql stable security definer set search_path = public as $$
  select role from public.members where unit_id = u and user_id = auth.uid()
$$;
create or replace function public.my_squad(u uuid) returns text
language sql stable security definer set search_path = public as $$
  select squad from public.members where unit_id = u and user_id = auth.uid()
$$;
create or replace function public.can_see(u uuid, sq text) returns boolean
language sql stable security definer set search_path = public as $$
  select case public.my_role(u)
    when 'PL' then true when 'PSG' then true
    when 'SL' then sq is null or sq = public.my_squad(u)
    else false end
$$;
create or replace function public.can_change(u uuid, sq text) returns boolean
language sql stable security definer set search_path = public as $$
  select case public.my_role(u)
    when 'PL' then true when 'PSG' then true
    when 'SL' then sq is not null and sq = public.my_squad(u)
    else false end
$$;

-- stamp who changed what, and when
create or replace function public.stamp_record() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end $$;
drop trigger if exists records_stamp on public.records;
create trigger records_stamp before insert or update on public.records for each row execute function public.stamp_record();

-- create a platoon; the creator becomes its PL
create or replace function public.create_unit(unit_name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); new_id uuid;
begin
  if uid is null then raise exception 'Sign in first'; end if;
  insert into public.units (name) values (unit_name) returning id into new_id;
  insert into public.members (unit_id, user_id, email, role)
    values (new_id, uid, (select lower(email) from auth.users where id = uid), 'PL');
  return new_id;
end $$;

-- on sign-in: turn any invites for this email into memberships
create or replace function public.claim_invites() returns integer
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); em text; n integer;
begin
  if uid is null then return 0; end if;
  select lower(email) into em from auth.users where id = uid;
  insert into public.members (unit_id, user_id, email, role, squad)
    select unit_id, uid, em, role, squad from public.invites where lower(email) = em
    on conflict (unit_id, user_id) do update set role = excluded.role, squad = excluded.squad;
  get diagnostics n = row_count;
  delete from public.invites where lower(email) = em;
  return n;
end $$;

revoke all on function public.create_unit(text), public.claim_invites() from public, anon;
grant execute on function public.create_unit(text), public.claim_invites() to authenticated;

-- row level security
alter table public.units enable row level security;
alter table public.members enable row level security;
alter table public.invites enable row level security;
alter table public.records enable row level security;

drop policy if exists units_read on public.units;
drop policy if exists units_update on public.units;
create policy units_read on public.units for select to authenticated using (public.my_role(id) is not null);
create policy units_update on public.units for update to authenticated using (public.my_role(id) = 'PL') with check (public.my_role(id) = 'PL');

drop policy if exists members_read on public.members;
drop policy if exists members_write on public.members;
create policy members_read on public.members for select to authenticated using (public.my_role(unit_id) is not null);
create policy members_write on public.members for all to authenticated using (public.my_role(unit_id) = 'PL') with check (public.my_role(unit_id) = 'PL');

drop policy if exists invites_all on public.invites;
create policy invites_all on public.invites for all to authenticated using (public.my_role(unit_id) = 'PL') with check (public.my_role(unit_id) = 'PL');

drop policy if exists records_read on public.records;
drop policy if exists records_insert on public.records;
drop policy if exists records_update on public.records;
drop policy if exists records_delete on public.records;
create policy records_read on public.records for select to authenticated using (public.can_see(unit_id, squad));
create policy records_insert on public.records for insert to authenticated with check (public.can_change(unit_id, squad));
create policy records_update on public.records for update to authenticated using (public.can_change(unit_id, squad)) with check (public.can_change(unit_id, squad));
create policy records_delete on public.records for delete to authenticated using (public.can_change(unit_id, squad));

revoke all on public.units, public.members, public.invites, public.records from anon;
grant select, insert, update, delete on public.units, public.members, public.invites, public.records to authenticated;

-- live updates between leaders
alter table public.records replica identity full;
do $$ begin
  alter publication supabase_realtime add table public.records;
exception when duplicate_object then null;
end $$;
