-- Ambiente di prova minimo che imita Supabase (ruoli, auth.uid(), schema extensions)
-- e le tabelle/funzioni di produzione da cui dipende ai-core.sql. Solo per test locali.
do $$ begin
  if not exists (select 1 from pg_roles where rolname='anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname='authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname='service_role') then create role service_role nologin bypassrls; end if;
end $$;
create schema if not exists auth;
create schema if not exists extensions;
grant usage on schema public, auth, extensions to anon, authenticated, service_role;
create table if not exists auth.users (id uuid primary key, email text);
create or replace function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create or replace function auth.role() returns text language sql stable as $$ select nullif(current_setting('request.jwt.claim.role', true), '') $$;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('client','pro')),
  name text not null default '',
  pro_id uuid references public.profiles(id) on delete set null,
  is_owner boolean default false, ai_free boolean default false, account_type text);
create table public.team_members (id bigint generated always as identity primary key, owner_id uuid, member_id uuid, status text);
create table public.push_cfg (k text primary key, v text);
create table public.consents (id bigint generated always as identity primary key, user_id uuid, kind text, granted boolean, created_at timestamptz default now());
create table public.pro_subs (pro_id uuid primary key, status text, current_end timestamptz, tier text, addons text[]);
grant all on all tables in schema public to anon, authenticated, service_role;

create or replace function public.my_pro() returns uuid language sql stable security definer set search_path = public as $$ select pro_id from public.profiles where id = auth.uid() $$;
create or replace function public.my_team_owner() returns uuid language sql stable security definer set search_path = public as $$ select owner_id from public.team_members where member_id = auth.uid() and status = 'active' limit 1 $$;
create or replace function public.is_owner() returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select is_owner from public.profiles where id = auth.uid()), false)
      or exists (select 1 from public.push_cfg where k = 'admin_id' and v = auth.uid()::text) $$;
create or replace function public.is_admin() returns boolean language sql stable security definer set search_path = public as $$ select public.is_owner() $$;
create or replace function public.client_effective(u uuid) returns jsonb language sql stable as $$ select '{"ai":false}'::jsonb $$;
-- copia della funzione di produzione (11/12/2026)
create or replace function public.ai_plan_ok() returns boolean language plpgsql stable security definer set search_path = public as $f$
declare me public.profiles; pro uuid; adm text;
begin
  if auth.uid() is null then return false; end if;
  select * into me from public.profiles where id = auth.uid();
  if me.id is null then return false; end if;
  if coalesce(me.is_owner, false) or coalesce(me.ai_free, false) then return true; end if;
  if me.role = 'client' and me.pro_id is null then return coalesce((public.client_effective(me.id)->>'ai')::boolean, false); end if;
  pro := case when me.role = 'pro' then me.id else me.pro_id end;
  if pro is null then return false; end if;
  if coalesce((select is_owner from public.profiles where id = pro), false) then return true; end if;
  if coalesce((select ai_free from public.profiles where id = pro), false) then return true; end if;
  select v into adm from public.push_cfg where k = 'admin_id';
  if adm is not null and (adm = pro::text or adm = me.id::text) then return true; end if;
  pro := coalesce((select owner_id from public.team_members t where t.member_id = pro and t.status = 'active' limit 1), pro);
  if coalesce((select is_owner from public.profiles where id = pro), false) then return true; end if;
  if coalesce((select ai_free from public.profiles where id = pro), false) then return true; end if;
  if adm is not null and adm = pro::text then return true; end if;
  return exists (select 1 from public.pro_subs s join public.profiles pp on pp.id = s.pro_id
                 where s.pro_id = pro and s.status = 'active' and (s.current_end is null or s.current_end > now())
                   and (s.tier in ('pro','studio','team') or pp.account_type = 'enterprise' or 'ai' = any(coalesce(s.addons, '{}'))));
end $f$;
