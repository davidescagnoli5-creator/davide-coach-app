-- Step 47 (13/12/2026): Meridian come connettore MCP in Claude (chiavi personali + OAuth).
-- Ogni chiave/collegamento agisce come il professionista che l'ha creata: l'Edge Function "mcp"
-- apre una sessione Supabase di quell'utente, quindi valgono le stesse regole RLS dell'app.
-- Prima versione: solo proprietario (is_owner). Per aprirla a chi paga l'AI:
--   insert into public.push_cfg(k,v) values ('mcp_open','1') on conflict (k) do update set v='1';

create table if not exists public.mcp_conns (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('key','oauth')),
  label text,
  client_name text,
  prefix text,
  token_hash text unique,
  refresh_hash text unique,
  token_exp timestamptz,
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  revoked_at timestamptz
);
create index if not exists mcp_conns_user on public.mcp_conns(user_id);
alter table public.mcp_conns enable row level security;
drop policy if exists mcp_conns_own on public.mcp_conns;
create policy mcp_conns_own on public.mcp_conns for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.mcp_conns from anon, authenticated;
grant select (id, kind, label, client_name, prefix, created_at, last_used_at, revoked_at, token_exp) on public.mcp_conns to authenticated;

create table if not exists public.mcp_oauth_clients (
  client_id text primary key,
  client_name text,
  redirect_uris text[] not null default '{}',
  created_at timestamptz not null default now()
);
alter table public.mcp_oauth_clients enable row level security;
revoke all on public.mcp_oauth_clients from anon, authenticated;

create table if not exists public.mcp_oauth_reqs (
  id uuid primary key default gen_random_uuid(),
  client_id text not null references public.mcp_oauth_clients(client_id) on delete cascade,
  redirect_uri text not null,
  code_challenge text not null,
  state text,
  scope text,
  resource text,
  user_id uuid references auth.users(id) on delete cascade,
  code_hash text unique,
  approved_at timestamptz,
  used_at timestamptz,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '15 minutes'
);
alter table public.mcp_oauth_reqs enable row level security;
revoke all on public.mcp_oauth_reqs from anon, authenticated;

create table if not exists public.mcp_sessions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  access_token text,
  refresh_token text,
  exp timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.mcp_sessions enable row level security;
revoke all on public.mcp_sessions from anon, authenticated;

-- chi può usare il connettore
create or replace function public.mcp_allowed() returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and (
    public.is_owner()
    or (exists (select 1 from public.push_cfg where k = 'mcp_open' and v = '1')
        and exists (select 1 from public.profiles where id = auth.uid() and role = 'pro')
        and public.ai_plan_ok())
  );
$$;

-- nuova chiave personale: il testo in chiaro si vede solo ora
create or replace function public.mcp_key_create(p_label text default null) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare k text; r public.mcp_conns;
begin
  if not public.mcp_allowed() then raise exception 'MCP_NOT_ALLOWED'; end if;
  if (select count(*) from public.mcp_conns where user_id = auth.uid() and revoked_at is null) >= 20 then
    raise exception 'MCP_TOO_MANY'; end if;
  k := 'mrd_' || encode(extensions.gen_random_bytes(24), 'hex');
  insert into public.mcp_conns(user_id, kind, label, prefix, token_hash)
  values (auth.uid(), 'key', coalesce(nullif(trim(p_label), ''), 'Chiave personale'), left(k, 10), encode(extensions.digest(k, 'sha256'), 'hex'))
  returning * into r;
  return json_build_object('id', r.id, 'key', k, 'label', r.label, 'created_at', r.created_at);
end $$;

create or replace function public.mcp_revoke(p_id uuid) returns boolean
language sql security definer set search_path = public as $$
  update public.mcp_conns set revoked_at = now() where id = p_id and user_id = auth.uid() and revoked_at is null returning true;
$$;

-- dati della richiesta OAuth da mostrare nella finestra "Autorizza"
create or replace function public.mcp_oauth_info(p_req uuid) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object('client_name', coalesce(c.client_name, 'App esterna'), 'redirect_uri', r.redirect_uri,
    'expired', r.expires_at < now() or r.approved_at is not null, 'allowed', public.mcp_allowed())
  from public.mcp_oauth_reqs r join public.mcp_oauth_clients c using (client_id) where r.id = p_req;
$$;

-- il professionista (loggato nell'app) approva: torna il codice per il redirect
create or replace function public.mcp_oauth_approve(p_req uuid) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare r public.mcp_oauth_reqs; code text;
begin
  if not public.mcp_allowed() then raise exception 'MCP_NOT_ALLOWED'; end if;
  select * into r from public.mcp_oauth_reqs where id = p_req for update;
  if not found or r.expires_at < now() or r.approved_at is not null then raise exception 'MCP_REQ_EXPIRED'; end if;
  code := encode(extensions.gen_random_bytes(24), 'hex');
  update public.mcp_oauth_reqs set user_id = auth.uid(), code_hash = encode(extensions.digest(code, 'sha256'), 'hex'),
    approved_at = now(), expires_at = now() + interval '5 minutes' where id = p_req;
  return json_build_object('redirect_uri', r.redirect_uri, 'code', code, 'state', r.state);
end $$;

revoke all on function public.mcp_key_create(text), public.mcp_revoke(uuid), public.mcp_oauth_info(uuid), public.mcp_oauth_approve(uuid), public.mcp_allowed() from public, anon;
grant execute on function public.mcp_key_create(text), public.mcp_revoke(uuid), public.mcp_oauth_info(uuid), public.mcp_oauth_approve(uuid), public.mcp_allowed() to authenticated;
