-- il minimo dell'app che serve a viaggi-step76.sql
create role anon; create role authenticated;
create schema auth; grant usage on schema auth, public to anon, authenticated;
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
create function auth.uid() returns uuid language sql stable as $$ select (auth.jwt() ->> 'sub')::uuid $$;
create table public.profiles (id uuid primary key, role text, name text, pro_id uuid);
alter table public.profiles enable row level security;
create policy me on public.profiles for select to authenticated using (id = auth.uid()); grant select on public.profiles to authenticated;
create function public.is_my_client(c uuid) returns boolean language sql stable security definer set search_path = public as $$ select exists (select 1 from public.profiles where id = c and pro_id = auth.uid()) $$;
create function public.viewas_ro() returns boolean language sql stable security definer set search_path = public as $$ select coalesce(auth.jwt() ->> 'session_id', '') = 'viewas' $$;
insert into public.profiles values
 ('00000000-0000-4000-8000-0000000000a1','pro','Coach A',null), ('00000000-0000-4000-8000-0000000000b1','pro','Coach B',null),
 ('00000000-0000-4000-8000-0000000000c1','client','Cliente 1','00000000-0000-4000-8000-0000000000a1'),
 ('00000000-0000-4000-8000-0000000000c2','client','Cliente 2','00000000-0000-4000-8000-0000000000a1');
