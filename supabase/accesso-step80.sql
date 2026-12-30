-- Step 80 (Davide 30/12): recupero della password (email o telefono) e link d'ingresso con un tocco.
-- Solo aggiunte: 2 tabelle e 7 funzioni nuove, nessun dato esistente toccato. Si usa con la Edge Function "accesso".
create table if not exists public.access_tokens (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('tap','reset')),
  user_id uuid not null references auth.users(id) on delete cascade,
  created_by uuid,
  token_hash text not null unique,
  code_hash text,
  channel text,
  tries int not null default 0,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz
);
create index if not exists access_tokens_user_idx on public.access_tokens (user_id, kind) where used_at is null;
create table if not exists public.access_attempts (k text not null, at timestamptz not null default now());
create index if not exists access_attempts_idx on public.access_attempts (k, at);
-- nessuno dal browser: ci arrivano solo le funzioni qui sotto e il server
alter table public.access_tokens enable row level security;
alter table public.access_attempts enable row level security;
revoke all on public.access_tokens, public.access_attempts from public, anon, authenticated;
grant all on public.access_tokens, public.access_attempts to service_role;

-- numero in sole cifre col prefisso; senza prefisso si intende Italia
create or replace function public._acc_phone(p text) returns text language sql immutable set search_path to 'public' as $f$
  select case when d = '' then null when t like '+%' then d when d like '00%' then substr(d, 3)
              when length(d) = 12 and d like '39%' then d else '39' || d end
  from (select btrim(coalesce(p,'')) t, regexp_replace(coalesce(p,''), '\D', '', 'g') d) x $f$;

-- limite di tentativi: true se si può proseguire (e registra il tentativo)
create or replace function public.acc_limit(p_k text, p_max int, p_window interval) returns boolean
language plpgsql security definer set search_path to 'public' as $f$
declare n int;
begin
  perform pg_advisory_xact_lock(hashtext('acc:' || p_k));
  delete from public.access_attempts where at < now() - interval '2 days';
  select count(*) into n from public.access_attempts where k = p_k and at > now() - p_window;
  if n >= p_max then return false; end if;
  insert into public.access_attempts (k) values (p_k);
  return true;
end $f$;

-- chi è: per email l'account; per telefono solo un cliente, col numero scritto dal SUO coach, e solo se il numero è di una persona sola
create or replace function public.acc_find(p_email text, p_phone text) returns table (user_id uuid, email text, name text)
language sql stable security definer set search_path to 'public' as $f$
  with hit as (
    select u.id from auth.users u where nullif(btrim(p_email),'') is not null and lower(u.email) = lower(btrim(p_email))
    union
    select r.client_id from public.client_records r join public.profiles p on p.id = r.client_id
     where nullif(btrim(p_email),'') is null and length(public._acc_phone(p_phone)) >= 9
       and public._acc_phone(r.phone) = public._acc_phone(p_phone) and p.role = 'client'
       and (p.pro_id = r.pro_id or exists (select 1 from public.coach_links l where l.client_id = p.id and l.pro_id = r.pro_id))
  )
  select u.id, u.email::text, p.name from auth.users u join public.profiles p on p.id = u.id
   where u.id in (select id from hit) and (select count(*) from hit) = 1 and u.email is not null
     and p.deleted_at is null and u.deleted_at is null and (u.banned_until is null or u.banned_until < now()) $f$;

create or replace function public.acc_issue_reset(p_id uuid, p_user uuid, p_token_hash text, p_code_hash text, p_channel text) returns void
language sql security definer set search_path to 'public' as $f$
  update public.access_tokens set used_at = now() where user_id = p_user and kind = 'reset' and used_at is null;
  insert into public.access_tokens (id, kind, user_id, token_hash, code_hash, channel, expires_at)
  values (p_id, 'reset', p_user, p_token_hash, p_code_hash, p_channel, now() + interval '30 minutes') $f$;

-- consuma una volta sola: col link (token) oppure, solo per il recupero, col codice (5 tentativi)
create or replace function public.acc_consume(p_kind text, p_token_hash text, p_id uuid default null, p_code_hash text default null)
returns table (id uuid, user_id uuid) language plpgsql security definer set search_path to 'public' as $f$
#variable_conflict use_column
declare r public.access_tokens;
begin
  if nullif(p_token_hash,'') is not null then
    return query update public.access_tokens t set used_at = now()
      where t.token_hash = p_token_hash and t.kind = p_kind and t.used_at is null and t.expires_at > now() returning t.id, t.user_id;
    return;
  end if;
  if p_kind <> 'reset' or p_id is null or nullif(p_code_hash,'') is null then return; end if;
  select * into r from public.access_tokens t where t.id = p_id and t.kind = 'reset' and t.used_at is null and t.expires_at > now() for update;
  if r.id is null or r.tries >= 5 then return; end if;
  if r.code_hash is distinct from p_code_hash then
    update public.access_tokens t set tries = t.tries + 1 where t.id = r.id; return;
  end if;
  update public.access_tokens t set used_at = now() where t.id = r.id;
  return query select r.id, r.user_id;
end $f$;

-- il cliente non riesce a entrare: avviso al suo coach (al massimo uno al giorno per cliente)
create or replace function public.acc_tell_coach(p_user uuid) returns boolean
language plpgsql security definer set search_path to 'public' as $f$
declare v_coach uuid; v_name text; v_nid bigint;
begin
  select pro_id, name into v_coach, v_name from public.profiles where id = p_user and role = 'client';
  if v_coach is null then return false; end if;
  insert into public.notifications (user_id, category, type, title, body, url, ref)
  values (v_coach, 'clienti_nuovi', 'link_request', coalesce(v_name,'Un cliente') || ' non ricorda la password',
          'Mandagli il link «Entra con un tocco»: Clienti, Nuovo cliente, accanto al suo nome.', '/#clienti',
          'pwdreq:' || p_user || ':' || to_char(now() at time zone 'Europe/Rome', 'YYYY-MM-DD'))
  on conflict do nothing returning id into v_nid;
  if v_nid is not null then
    begin
      perform net.http_post(url := 'https://cprxonxsgbtfdvszyais.supabase.co/functions/v1/push',
        body := jsonb_build_object('t','notifications','op','INSERT','id',v_nid),
        headers := '{"Content-Type":"application/json"}'::jsonb, timeout_milliseconds := 8000);
    exception when others then null; end;
  end if;
  return true;
end $f$;

-- link d'ingresso con un tocco: lo crea solo il coach di quel cliente; vale 7 giorni e una volta, il nuovo annulla il precedente
create or replace function public.pro_client_tap_link(p_client uuid) returns jsonb
language plpgsql security definer set search_path to 'public' as $f$
declare v_pro uuid := auth.uid(); v_name text; v_tok text; v_exp timestamptz := now() + interval '7 days';
begin
  if v_pro is null then raise exception 'Accedi come professionista.'; end if;
  select p.name into v_name from public.profiles p where p.id = p_client and p.role = 'client' and p.deleted_at is null
    and (p.pro_id = v_pro or exists (select 1 from public.coach_links l where l.client_id = p.id and l.pro_id = v_pro));
  if not found then raise exception 'Cliente non trovato tra i tuoi clienti.'; end if;
  if not exists (select 1 from auth.users where id = p_client and email is not null) then
    raise exception 'Questo cliente non ha ancora un accesso con email: mandagli il link personale.'; end if;
  v_tok := public._ac_new_token();
  update public.access_tokens set used_at = now() where user_id = p_client and kind = 'tap' and used_at is null;
  insert into public.access_tokens (kind, user_id, created_by, token_hash, expires_at) values ('tap', p_client, v_pro, public._ac_hash(v_tok), v_exp);
  return jsonb_build_object('client_id', p_client, 'name', v_name, 'token', v_tok, 'expires_at', v_exp);
end $f$;

revoke all on function public._acc_phone(text), public.acc_limit(text,int,interval), public.acc_find(text,text), public.acc_issue_reset(uuid,uuid,text,text,text),
  public.acc_consume(text,text,uuid,text), public.acc_tell_coach(uuid), public.pro_client_tap_link(uuid) from public, anon, authenticated;
grant execute on function public._acc_phone(text), public.acc_limit(text,int,interval), public.acc_find(text,text), public.acc_issue_reset(uuid,uuid,text,text,text),
  public.acc_consume(text,text,uuid,text), public.acc_tell_coach(uuid) to service_role;
grant execute on function public.pro_client_tap_link(uuid) to authenticated;
