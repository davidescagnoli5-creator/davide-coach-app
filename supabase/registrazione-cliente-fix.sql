-- Registrazione cliente + creazione cliente dal professionista (Davide, 2026-12-11)
-- Errore reale: signup cliente con codice 6A3CZ3 -> "Database error saving new user".
-- Solo aggiunte e sostituzioni di funzioni: nessun DELETE/DROP di dati.
-- Eseguire DOPO il merge della patch AC. Verifiche in sola lettura in fondo (commentate).

-- 1) Copia di sicurezza delle tabelle toccate
create table if not exists public._bak_profiles_20261211ac as
  select * from public.profiles;

-- 2) IPOTESI PRINCIPALE: colonne di profiles aggiunte nel tempo con NOT NULL senza default
--    (es. email, prefs, info, ai...): l'insert del trigger (id, role, name, code, pro_id)
--    fallisce con 23502 e Supabase Auth risponde "Database error saving new user".
--    Qui diamo un default sensato a ogni colonna NOT NULL senza default, per tipo.
do $$
declare r record; dflt text;
begin
  for r in
    select column_name, data_type, udt_name
      from information_schema.columns
     where table_schema = 'public' and table_name = 'profiles'
       and is_nullable = 'NO' and column_default is null
       and column_name not in ('id','role','name','code','pro_id','created_at')
  loop
    dflt := case
      when r.data_type in ('jsonb','json') then '''{}''::jsonb'
      when r.data_type = 'boolean' then 'false'
      when r.data_type in ('integer','bigint','smallint','numeric','double precision','real') then '0'
      when r.data_type like 'timestamp%' then 'now()'
      when r.data_type = 'date' then 'current_date'
      when r.data_type = 'uuid' then 'gen_random_uuid()'
      else ''''''
    end;
    execute format('alter table public.profiles alter column %I set default %s', r.column_name, dflt);
  end loop;
end $$;

-- 2b) CAUSA RADICE CONFERMATA (controllo 2026-12-11): profiles.client_plan ha
--     CHECK (client_plan in ('base','plus')) ma DEFAULT 'free': ogni insert che
--     omette client_plan viola il vincolo (23514) e Auth risponde
--     "Database error saving new user". Default corretto: 'base'.
alter table public.profiles alter column client_plan set default 'base';

-- 3) Trigger di creazione profilo robusto: codice coach risolto in modo sicuro,
--    nessun fallimento per colonne opzionali, idempotente sul conflitto di id.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare r text := coalesce(new.raw_user_meta_data->>'role','client');
        c text; p uuid; has_email boolean;
begin
  if r not in ('client','pro') then r := 'client'; end if;
  if r = 'pro' then
    loop
      c := upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
      exit when not exists (select 1 from public.profiles where code = c);
    end loop;
  else
    select id into p from public.profiles
      where role = 'pro' and code = upper(trim(coalesce(new.raw_user_meta_data->>'coach','')));
  end if;
  insert into public.profiles (id, role, name, code, pro_id, mode, account_type, company_name, client_plan)
  values (new.id, r, coalesce(new.raw_user_meta_data->>'name',''), c, p,
          case when r = 'client' then case when p is null then 'solo' else 'coach' end end,
          case when r = 'pro' then coalesce(nullif(new.raw_user_meta_data->>'account_type',''), 'singolo') else 'singolo' end,
          case when r = 'pro' and coalesce(new.raw_user_meta_data->>'account_type','') = 'enterprise' then left(trim(coalesce(new.raw_user_meta_data->>'company_name','')), 80) else '' end, 'base')
  on conflict (id) do nothing;
  -- collegamento coach-cliente: se la tabella richiede altri campi, il profilo resta comunque creato
  if r = 'client' and p is not null then
    begin
      insert into public.coach_links (client_id, pro_id) values (new.id, p)
      on conflict do nothing;
    exception when others then
      null; -- il collegamento resta in profiles.pro_id; coach_links si allinea alla prima apertura
    end;
  end if;
  -- colonne opzionali presenti in produzione (email ecc.): valorizzate se esistono
  select exists (select 1 from information_schema.columns
                  where table_schema='public' and table_name='profiles' and column_name='email')
    into has_email;
  if has_email then
    execute 'update public.profiles set email = $1 where id = $2 and (email is null or email = '''')'
      using new.email, new.id;
  end if;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- 4) Verifica codice coach PRIMA della registrazione: errore chiaro in italiano lato app,
--    nessun account parziale. Restituisce solo ok + nome del coach.
create or replace function public.coach_code_check(p_code text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare n text;
begin
  select name into n from public.profiles
   where role = 'pro' and code = upper(trim(coalesce(p_code,'')));
  if n is null then return jsonb_build_object('ok', false); end if;
  return jsonb_build_object('ok', true, 'name', n);
end $$;
revoke all on function public.coach_code_check(text) from public;
grant execute on function public.coach_code_check(text) to anon, authenticated;

-- 5) VARIANTE B (email già presente in auth.users, es. cliente importato senza profilo
--    o profilo non creato): al login l'app chiama questa RPC e il profilo viene creato.
create or replace function public.ensure_my_profile() returns boolean
language plpgsql security definer set search_path = public as $$
declare u auth.users%rowtype; r text; c text; p uuid;
begin
  if auth.uid() is null then return false; end if;
  if exists (select 1 from public.profiles where id = auth.uid()) then return true; end if;
  select * into u from auth.users where id = auth.uid();
  if not found then return false; end if;
  r := coalesce(u.raw_user_meta_data->>'role','client');
  if r not in ('client','pro') then r := 'client'; end if;
  if r = 'pro' then
    loop
      c := upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
      exit when not exists (select 1 from public.profiles where code = c);
    end loop;
  else
    select id into p from public.profiles
      where role = 'pro' and code = upper(trim(coalesce(u.raw_user_meta_data->>'coach','')));
  end if;
  insert into public.profiles (id, role, name, code, pro_id, mode, account_type, company_name, client_plan)
  values (u.id, r, coalesce(u.raw_user_meta_data->>'name',''), c, p,
          case when r = 'client' then case when p is null then 'solo' else 'coach' end end,
          'singolo', '', 'base')
  on conflict (id) do nothing;
  if r = 'client' and p is not null then
    begin
      insert into public.coach_links (client_id, pro_id) values (u.id, p)
      on conflict do nothing;
    exception when others then null;
    end;
  end if;
  return true;
end $$;
revoke all on function public.ensure_my_profile() from public, anon;
grant execute on function public.ensure_my_profile() to authenticated;

-- 6) Percorso 1: il professionista crea il cliente (nome/email) -> link personale.
create table if not exists public.client_invites (
  client_id uuid primary key references public.profiles(id) on delete cascade,
  pro_id uuid not null references public.profiles(id) on delete cascade,
  email text not null,
  token_hash text not null,
  created_at timestamptz not null default now(),
  link_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '60 days'),
  used_at timestamptz
);
alter table public.client_invites enable row level security;
-- nessuna policy: accesso solo via RPC security definer

create or replace function public._ac_new_token() returns text
language sql volatile as $$ select 'ac1.' || encode(gen_random_bytes(24), 'hex') $$;
create or replace function public._ac_hash(t text) returns text
language sql immutable as $$ select encode(digest(coalesce(t,''), 'sha256'), 'hex') $$;
revoke all on function public._ac_new_token() from public, anon, authenticated;
revoke all on function public._ac_hash(text) from public, anon, authenticated;

create or replace function public.pro_create_client(p_name text, p_email text) returns jsonb
language plpgsql security definer set search_path = public, auth, extensions as $$
declare v_pro uuid := auth.uid(); v_code text; v_uid uuid; v_tok text; v_existing boolean := false;
        v_role text; v_owner uuid; v_email text := lower(trim(coalesce(p_email,'')));
begin
  if v_pro is null then raise exception 'Accedi come professionista.'; end if;
  select code into v_code from public.profiles where id = v_pro and role = 'pro';
  if v_code is null then raise exception 'Solo un professionista può creare clienti.'; end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Email del cliente non valida.'; end if;
  if coalesce(trim(p_name),'') = '' then raise exception 'Scrivi nome e cognome del cliente.'; end if;

  select id into v_uid from auth.users where lower(email) = v_email;
  if v_uid is not null then
    -- VARIANTE B: utente già presente (importato o già registrato)
    select role, pro_id into v_role, v_owner from public.profiles where id = v_uid;
    if v_role = 'pro' then raise exception 'Questa email è già registrata come professionista.'; end if;
    if v_owner is not null and v_owner <> v_pro then
      raise exception 'Questa email è già collegata a un altro coach.';
    end if;
    if v_role is null then
      insert into public.profiles (id, role, name, code, pro_id)
      values (v_uid, 'client', trim(p_name), null, v_pro) on conflict (id) do nothing;
    else
      update public.profiles set pro_id = v_pro where id = v_uid and role = 'client';
    end if;
    v_existing := true;
  else
    v_uid := gen_random_uuid();
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password,
                            email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
                            created_at, updated_at, confirmation_token, recovery_token,
                            email_change_token_new, email_change)
    values ('00000000-0000-0000-0000-000000000000', v_uid, 'authenticated', 'authenticated', v_email,
            crypt(encode(gen_random_bytes(32),'hex'), gen_salt('bf')), null,
            '{"provider":"email","providers":["email"]}'::jsonb,
            jsonb_build_object('role','client','name',trim(p_name),'coach',v_code),
            now(), now(), '', '', '', '');
    insert into auth.identities (id, user_id, identity_data, provider, provider_id,
                                 last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), v_uid,
            jsonb_build_object('sub', v_uid::text, 'email', v_email, 'email_verified', false),
            'email', v_email, null, now(), now());
    -- il trigger on_auth_user_created crea il profilo già collegato (coach = v_code)
  end if;

  v_tok := public._ac_new_token();
  insert into public.client_invites (client_id, pro_id, email, token_hash, link_at, expires_at, used_at)
  values (v_uid, v_pro, v_email, public._ac_hash(v_tok), now(), now() + interval '60 days', null)
  on conflict (client_id) do update
    set pro_id = excluded.pro_id, email = excluded.email, token_hash = excluded.token_hash,
        link_at = now(), expires_at = now() + interval '60 days', used_at = null;
  return jsonb_build_object('client_id', v_uid, 'token', v_tok, 'existing', v_existing);
end $$;
revoke all on function public.pro_create_client(text, text) from public, anon;
grant execute on function public.pro_create_client(text, text) to authenticated;

create or replace function public.pro_invite_regen(p_client uuid) returns text
language plpgsql security definer set search_path = public as $$
declare v_tok text;
begin
  if not exists (select 1 from public.client_invites
                  where client_id = p_client and pro_id = auth.uid() and used_at is null) then
    raise exception 'Invito non trovato o primo accesso già completato.';
  end if;
  v_tok := public._ac_new_token();
  update public.client_invites
     set token_hash = public._ac_hash(v_tok), link_at = now(), expires_at = now() + interval '60 days'
   where client_id = p_client;
  return v_tok;
end $$;
revoke all on function public.pro_invite_regen(uuid) from public, anon;
grant execute on function public.pro_invite_regen(uuid) to authenticated;

create or replace function public.pro_client_invites()
returns table (client_id uuid, name text, email text, link_at timestamptz, expires_at timestamptz, used_at timestamptz)
language sql stable security definer set search_path = public as $$
  select i.client_id, p.name, i.email, i.link_at, i.expires_at, i.used_at
    from public.client_invites i
    join public.profiles p on p.id = i.client_id
   where i.pro_id = auth.uid()
   order by i.used_at nulls first, i.link_at desc;
$$;
revoke all on function public.pro_client_invites() from public, anon;
grant execute on function public.pro_client_invites() to authenticated;

-- 7) Primo accesso con link personale AC (token con prefisso ac1.): il vecchio flusso
--    first_access_* per i clienti importati resta intatto.
create or replace function public.ac_first_info(p_token text) returns text
language sql stable security definer set search_path = public as $$
  select case when exists (select 1 from public.client_invites
                            where token_hash = public._ac_hash(p_token)
                              and used_at is null and expires_at >= now())
              then (select email from public.client_invites where token_hash = public._ac_hash(p_token))
              else '' end;
$$;
revoke all on function public.ac_first_info(text) from public;
grant execute on function public.ac_first_info(text) to anon, authenticated;

create or replace function public.ac_first_claim(p_token text, p_pwd text) returns text
language plpgsql security definer set search_path = public, auth, extensions as $$
declare v_id uuid; v_email text; v_pro uuid;
begin
  if coalesce(char_length(p_pwd),0) < 8 then raise exception 'La password deve avere almeno 8 caratteri.'; end if;
  select client_id, email, pro_id into v_id, v_email, v_pro
    from public.client_invites
   where token_hash = public._ac_hash(p_token) and used_at is null and expires_at >= now();
  if v_id is null then return null; end if;
  update auth.users
     set encrypted_password = crypt(p_pwd, gen_salt('bf')),
         email_confirmed_at = coalesce(email_confirmed_at, now()), updated_at = now()
   where id = v_id;
  update public.profiles set pro_id = v_pro where id = v_id and role = 'client';
  update public.client_invites set used_at = now() where client_id = v_id;
  return v_email;
end $$;
revoke all on function public.ac_first_claim(text, text) from public;
grant execute on function public.ac_first_claim(text, text) to anon, authenticated;

notify pgrst, 'reload schema';

-- VERIFICHE IN SOLA LETTURA (da eseguire a mano dopo, non fanno parte del fix):
-- a) Colonne profiles NOT NULL senza default (ipotesi principale, prima del fix):
--    select column_name, data_type from information_schema.columns
--     where table_schema='public' and table_name='profiles' and is_nullable='NO' and column_default is null;
-- b) Definizione attuale del trigger in produzione:
--    select pg_get_functiondef(oid) from pg_proc where proname='handle_new_user';
-- c) Codice 6A3CZ3: select id, name, role, code from public.profiles where code='6A3CZ3';
-- d) Email del tentativo: select id, email, created_at from auth.users
--     where lower(email)='davidescagnolinutrizionista@gmail.com';
-- e) Utenti auth senza profilo (variante B):
--    select u.id, u.email from auth.users u left join public.profiles p on p.id=u.id where p.id is null;
-- f) Log: Dashboard -> Logs -> Auth/Postgres, 2026-12-11 14:33 WET (13:33 UTC):
--    cercare SQLSTATE 23502 (not-null, con nome colonna), 23503 (FK), 23505 (unique).
