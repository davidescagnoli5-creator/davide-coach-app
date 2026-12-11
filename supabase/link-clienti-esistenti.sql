-- Link di accesso per clienti gia creati (Davide, 2026-12-11 17:09 CET) — patch AM.
-- 1) Link personale anche per i clienti gia creati: il cliente viene riconosciuto
--    («Ciao Nome Cognome») e imposta/rigenera la password senza ricordare la vecchia.
-- 2) Link generico del coach per i clienti gia creati: il cliente scrive nome e
--    cognome, email e password e accede al suo profilo; se e la prima volta la
--    password scritta diventa la sua password di accesso.
-- 3) Il coach puo creare un cliente con solo nome e cognome (email facoltativa):
--    il cliente si attiva dal link generico o dal suo link personale.
-- Solo aggiunte: backup in testa, CREATE/ADD IF NOT EXISTS, nessuna cancellazione
-- di dati. Le RPC AC esistenti (pro_create_client, ac_first_*) restano intatte.
-- Eseguire DOPO il merge della patch AM (richiede registrazione-cliente-fix.sql AC).

-- 0) Copie di sicurezza delle tabelle toccate
create table if not exists public._bak_client_invites_20261211am as
  select * from public.client_invites;
create table if not exists public._bak_profiles_20261211am as
  select * from public.profiles;

-- 1) client_invites: tipo di link (nuovo / esistente / generico) ed email facoltativa
alter table public.client_invites add column if not exists kind text not null default 'nuovo';
do $$ begin
  if exists (select 1 from information_schema.columns
              where table_schema = 'public' and table_name = 'client_invites'
                and column_name = 'email' and is_nullable = 'NO') then
    alter table public.client_invites alter column email drop not null;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'client_invites_kind_check') then
    alter table public.client_invites
      add constraint client_invites_kind_check check (kind in ('nuovo','esistente','generico'));
  end if;
end $$;

-- 2) Clienti da attivare creati con solo nome e cognome (nessun auth user finche
--    il cliente non si attiva). Token personale proprio, come gli inviti AC.
create table if not exists public.client_placeholders (
  id uuid primary key default gen_random_uuid(),
  pro_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  name_norm text not null,
  token_hash text,
  link_at timestamptz,
  expires_at timestamptz,
  used_at timestamptz,
  activated_client_id uuid references public.profiles(id),
  activated_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists client_placeholders_pro_norm_idx
  on public.client_placeholders (pro_id, name_norm) where activated_at is null;
alter table public.client_placeholders enable row level security;
-- nessuna policy: accesso solo via RPC security definer

-- 3) Limite tentativi per l'accesso generico (max 5 per email+coach in 15 minuti)
create table if not exists public.ac_attempts (
  id bigint generated always as identity primary key,
  coach_code text not null,
  email_norm text not null,
  created_at timestamptz not null default now()
);
create index if not exists ac_attempts_code_email_idx
  on public.ac_attempts (coach_code, email_norm, created_at desc);
alter table public.ac_attempts enable row level security;
-- nessuna policy: accesso solo via RPC security definer

-- 4) Normalizzazione nome per il riconoscimento (minuscole, accenti rimossi, spazi compattati)
create or replace function public._am_norm_name(p text) returns text
language sql immutable as $$
  select trim(regexp_replace(
    translate(lower(coalesce(p,'')),
      'àáâãäåèéêëìíîïòóôõöùúûüýÿñçšž',
      'aaaaaaeeeeiiiiooooouuuuyyncsz'),
    '\s+', ' ', 'g'));
$$;
revoke all on function public._am_norm_name(text) from public, anon, authenticated;

-- 5) Link personale per un cliente GIA creato (collegato al coach chiamante).
--    Rigenera il token: il precedente smette di funzionare. Scadenza 60 giorni.
create or replace function public.pro_client_personal_link(p_client uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_pro uuid := auth.uid(); v_name text; v_email text; v_tok text; v_kind text;
begin
  if v_pro is null then raise exception 'Accedi come professionista.'; end if;
  select p.name into v_name from public.profiles p
   where p.id = p_client and p.role = 'client'
     and (p.pro_id = v_pro or exists (select 1 from public.coach_links cl
                                       where cl.client_id = p.id and cl.pro_id = v_pro));
  if v_name is null then raise exception 'Cliente non trovato tra i tuoi clienti.'; end if;
  select lower(email) into v_email from auth.users where id = p_client;
  if v_email is null then
    raise exception 'Questo cliente non ha ancora un accesso con email: mandagli il link generico, si attiva con nome, email e password.';
  end if;
  -- se il primo accesso AC e ancora in attesa, il link resta di tipo «nuovo»
  select case when used_at is null and kind = 'nuovo' then 'nuovo' else 'esistente' end
    into v_kind from public.client_invites where client_id = p_client;
  v_kind := coalesce(v_kind, 'esistente');
  v_tok := public._ac_new_token();
  insert into public.client_invites (client_id, pro_id, email, token_hash, link_at, expires_at, used_at, kind)
  values (p_client, v_pro, v_email, public._ac_hash(v_tok), now(), now() + interval '60 days', null, v_kind)
  on conflict (client_id) do update
    set pro_id = excluded.pro_id, email = excluded.email, token_hash = excluded.token_hash,
        link_at = now(), expires_at = now() + interval '60 days', used_at = null, kind = excluded.kind;
  return jsonb_build_object('client_id', p_client, 'name', v_name, 'email', v_email,
                            'token', v_tok, 'kind', v_kind, 'expires_at', now() + interval '60 days');
end $$;
revoke all on function public.pro_client_personal_link(uuid) from public, anon;
grant execute on function public.pro_client_personal_link(uuid) to authenticated;

-- 6) Crea un cliente con solo nome e cognome (email non richiesta).
--    Ritorna il suo link personale; puo attivarsi anche dal link generico.
create or replace function public.pro_create_client_name(p_name text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_pro uuid := auth.uid(); v_name text := trim(coalesce(p_name,'')); v_norm text; v_tok text; v_id uuid;
begin
  if v_pro is null then raise exception 'Accedi come professionista.'; end if;
  if not exists (select 1 from public.profiles where id = v_pro and role = 'pro') then
    raise exception 'Solo un professionista può creare clienti.';
  end if;
  if v_name = '' then raise exception 'Scrivi nome e cognome del cliente.'; end if;
  v_norm := public._am_norm_name(v_name);
  if exists (select 1 from public.client_placeholders
              where pro_id = v_pro and name_norm = v_norm and activated_at is null) then
    raise exception 'Hai già un cliente da attivare con questo nome: mandagli il suo link personale o il link generico.';
  end if;
  v_tok := public._ac_new_token();
  insert into public.client_placeholders (pro_id, name, name_norm, token_hash, link_at, expires_at)
  values (v_pro, v_name, v_norm, public._ac_hash(v_tok), now(), now() + interval '60 days')
  returning id into v_id;
  return jsonb_build_object('placeholder_id', v_id, 'name', v_name, 'token', v_tok,
                            'expires_at', now() + interval '60 days');
end $$;
revoke all on function public.pro_create_client_name(text) from public, anon;
grant execute on function public.pro_create_client_name(text) to authenticated;

-- rigenerazione link personale del cliente da attivare (invalida il precedente)
create or replace function public.pro_placeholder_regen(p_placeholder uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_tok text; v_name text;
begin
  select name into v_name from public.client_placeholders
   where id = p_placeholder and pro_id = auth.uid() and activated_at is null;
  if v_name is null then raise exception 'Cliente da attivare non trovato o già attivato.'; end if;
  v_tok := public._ac_new_token();
  update public.client_placeholders
     set token_hash = public._ac_hash(v_tok), link_at = now(), expires_at = now() + interval '60 days'
   where id = p_placeholder;
  return jsonb_build_object('placeholder_id', p_placeholder, 'name', v_name, 'token', v_tok,
                            'expires_at', now() + interval '60 days');
end $$;
revoke all on function public.pro_placeholder_regen(uuid) from public, anon;
grant execute on function public.pro_placeholder_regen(uuid) to authenticated;

-- 7) Link generico del coach: codice + nome, per costruire l'URL di accesso esistenti
create or replace function public.pro_generic_link() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_code text; v_name text;
begin
  select code, name into v_code, v_name from public.profiles
   where id = auth.uid() and role = 'pro';
  if v_code is null then raise exception 'Solo un professionista ha un link generico.'; end if;
  return jsonb_build_object('code', v_code, 'coach_name', v_name);
end $$;
revoke all on function public.pro_generic_link() from public, anon;
grant execute on function public.pro_generic_link() to authenticated;

-- 8) Elenco completo per la sezione Clienti: clienti gia creati (con stato link)
--    + clienti da attivare (solo nome). Alimenta i pulsanti «Link personale».
create or replace function public.pro_client_links() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_pro uuid := auth.uid(); v_out jsonb;
begin
  if v_pro is null then raise exception 'Accedi come professionista.'; end if;
  select coalesce(jsonb_agg(row_to_jsonb(x) order by x.sort_key), '[]'::jsonb) into v_out from (
    select p.id as client_id, null::uuid as placeholder_id, p.name,
           coalesce(i.email, lower(u.email), '') as email,
           coalesce(i.kind, 'esistente') as kind,
           i.link_at, i.expires_at, i.used_at,
           (u.email_confirmed_at is not null) as activated,
           case when i.used_at is not null then 3 when i.client_id is not null then 1 else 2 end as sort_key
      from public.profiles p
      left join public.client_invites i on i.client_id = p.id
      left join auth.users u on u.id = p.id
     where p.role = 'client'
       and (p.pro_id = v_pro or exists (select 1 from public.coach_links cl
                                         where cl.client_id = p.id and cl.pro_id = v_pro))
    union all
    select null, ph.id, ph.name, '', 'generico', ph.link_at, ph.expires_at, ph.used_at,
           (ph.activated_at is not null),
           case when ph.activated_at is not null then 4 else 0 end
      from public.client_placeholders ph
     where ph.pro_id = v_pro
  ) x;
  return v_out;
end $$;
revoke all on function public.pro_client_links() from public, anon;
grant execute on function public.pro_client_links() to authenticated;

-- 9) Pagina di accesso generica: nome del coach dal codice
create or replace function public.ac_generic_info(p_coach_code text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_name text;
begin
  select name into v_name from public.profiles
   where role = 'pro' and code = upper(trim(coalesce(p_coach_code,'')));
  if v_name is null then return jsonb_build_object('ok', false); end if;
  return jsonb_build_object('ok', true, 'coach_name', v_name);
end $$;
revoke all on function public.ac_generic_info(text) from public;
grant execute on function public.ac_generic_info(text) to anon, authenticated;

-- 10) Riconoscimento dal link generico. La RPC non verifica la password degli
--     account gia attivi: ritorna {mode:'signin'} e il frontend fa signInWithPassword.
--     Prima attivazione (invito in attesa o cliente solo-nome): la password scritta
--     diventa la password di accesso e ritorna {mode:'created'}.
create or replace function public.ac_generic_claim(p_coach_code text, p_name text, p_email text, p_password text)
returns jsonb
language plpgsql security definer set search_path = public, auth, extensions as $$
declare
  v_code text := upper(trim(coalesce(p_coach_code,'')));
  v_email text := lower(trim(coalesce(p_email,'')));
  v_norm text := public._am_norm_name(p_name);
  v_coach uuid; v_coach_name text; v_tries int;
  v_uid uuid; v_role text; v_owner uuid; v_pname text; v_confirmed timestamptz;
  v_pending boolean; v_ph uuid; v_ph_count int; v_new uuid;
begin
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Scrivi un''email valida.'; end if;
  if coalesce(char_length(p_password),0) < 8 then raise exception 'La password deve avere almeno 8 caratteri.'; end if;
  if v_norm = '' then raise exception 'Scrivi nome e cognome.'; end if;

  select count(*) into v_tries from public.ac_attempts
   where coach_code = v_code and email_norm = v_email and created_at > now() - interval '15 minutes';
  if v_tries >= 5 then
    raise exception 'Troppi tentativi: riprova tra qualche minuto oppure usa il link personale del tuo coach.';
  end if;
  insert into public.ac_attempts (coach_code, email_norm) values (v_code, v_email);

  select id, name into v_coach, v_coach_name from public.profiles
   where role = 'pro' and code = v_code;
  if v_coach is null then
    raise exception 'Dati non riconosciuti: controlla nome, email e coach.';
  end if;

  select id, email_confirmed_at into v_uid, v_confirmed from auth.users where lower(email) = v_email;

  if v_uid is not null then
    select role, pro_id, name into v_role, v_owner, v_pname from public.profiles where id = v_uid;
    if v_role = 'pro' then
      raise exception 'Dati non riconosciuti: controlla nome, email e coach.';
    end if;
    if v_role is null then
      -- utente auth senza profilo: riconosciuto solo se un cliente solo-nome corrisponde
      select count(*) into v_ph_count from public.client_placeholders
       where pro_id = v_coach and name_norm = v_norm and activated_at is null;
      if v_ph_count > 1 then
        raise exception 'Nome ambiguo: usa il link personale del tuo coach.';
      end if;
      if v_ph_count = 0 then
        raise exception 'Dati non riconosciuti: controlla nome, email e coach.';
      end if;
      select id, name into v_ph, v_pname from public.client_placeholders
       where pro_id = v_coach and name_norm = v_norm and activated_at is null;
      insert into public.profiles (id, role, name, code, pro_id, client_plan)
      values (v_uid, 'client', v_pname, null, v_coach, 'base') on conflict (id) do nothing;
      begin
        insert into public.coach_links (client_id, pro_id) values (v_uid, v_coach) on conflict do nothing;
      exception when others then null; end;
      update public.client_placeholders
         set activated_client_id = v_uid, activated_at = now(), used_at = coalesce(used_at, now())
       where id = v_ph;
      return jsonb_build_object('mode', 'signin', 'email', v_email, 'name', v_pname, 'coach_name', v_coach_name);
    end if;
    -- profilo cliente esistente: deve essere di questo coach (o autonomo) e il nome deve corrispondere
    if v_owner is not null and v_owner <> v_coach then
      raise exception 'Dati non riconosciuti: controlla nome, email e coach.';
    end if;
    if public._am_norm_name(v_pname) <> v_norm then
      raise exception 'Dati non riconosciuti: controlla nome, email e coach.';
    end if;
    if v_owner is null then
      update public.profiles set pro_id = v_coach where id = v_uid;
      begin
        insert into public.coach_links (client_id, pro_id) values (v_uid, v_coach) on conflict do nothing;
      exception when others then null; end;
      update public.client_placeholders
         set activated_client_id = v_uid, activated_at = now(), used_at = coalesce(used_at, now())
       where pro_id = v_coach and name_norm = v_norm and activated_at is null;
    end if;
    -- prima attivazione: invito personale ancora in attesa -> la password scritta diventa la sua
    select exists (select 1 from public.client_invites
                    where client_id = v_uid and pro_id = v_coach and used_at is null) into v_pending;
    if v_pending then
      update auth.users
         set encrypted_password = crypt(p_password, gen_salt('bf')),
             email_confirmed_at = coalesce(email_confirmed_at, now()), updated_at = now()
       where id = v_uid;
      update public.client_invites set used_at = now() where client_id = v_uid;
      return jsonb_build_object('mode', 'created', 'email', v_email, 'name', v_pname, 'coach_name', v_coach_name);
    end if;
    return jsonb_build_object('mode', 'signin', 'email', v_email, 'name', v_pname, 'coach_name', v_coach_name);
  end if;

  -- nessuna auth con questa email: attivazione di un cliente solo-nome
  select count(*) into v_ph_count from public.client_placeholders
   where pro_id = v_coach and name_norm = v_norm and activated_at is null;
  if v_ph_count > 1 then
    raise exception 'Nome ambiguo: usa il link personale del tuo coach.';
  end if;
  if v_ph_count = 0 then
    raise exception 'Dati non riconosciuti: controlla nome, email e coach.';
  end if;
  select id, name into v_ph, v_pname from public.client_placeholders
   where pro_id = v_coach and name_norm = v_norm and activated_at is null;
  v_new := gen_random_uuid();
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password,
                          email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
                          created_at, updated_at, confirmation_token, recovery_token,
                          email_change_token_new, email_change)
  values ('00000000-0000-0000-0000-000000000000', v_new, 'authenticated', 'authenticated', v_email,
          crypt(p_password, gen_salt('bf')), now(),
          '{"provider":"email","providers":["email"]}'::jsonb,
          jsonb_build_object('role','client','name',v_pname,'coach',v_code),
          now(), now(), '', '', '', '');
  insert into auth.identities (id, user_id, identity_data, provider, provider_id,
                               last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), v_new,
          jsonb_build_object('sub', v_new::text, 'email', v_email, 'email_verified', true),
          'email', v_email, null, now(), now());
  -- il trigger on_auth_user_created crea il profilo gia collegato al coach
  update public.client_placeholders
     set activated_client_id = v_new, activated_at = now(), used_at = coalesce(used_at, now())
   where id = v_ph;
  return jsonb_build_object('mode', 'created', 'email', v_email, 'name', v_pname, 'coach_name', v_coach_name);
end $$;
revoke all on function public.ac_generic_claim(text, text, text, text) from public;
grant execute on function public.ac_generic_claim(text, text, text, text) to anon, authenticated;

-- 11) Link personale: riconoscimento («Ciao Nome Cognome») e impostazione password.
--     Vale per inviti AC (nuovo/esistente) e per i clienti solo-nome (serve anche l'email).
create or replace function public.ac_personal_info(p_token text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_hash text := public._ac_hash(p_token); v_name text; v_email text; v_coach text; v_conf timestamptz;
begin
  select p.name, i.email, pr.name, u.email_confirmed_at
    into v_name, v_email, v_coach, v_conf
    from public.client_invites i
    join public.profiles p on p.id = i.client_id
    join public.profiles pr on pr.id = i.pro_id
    left join auth.users u on u.id = i.client_id
   where i.token_hash = v_hash and i.used_at is null and i.expires_at >= now();
  if v_name is not null then
    return jsonb_build_object('ok', true, 'name', v_name, 'email', coalesce(v_email,''),
      'coach_name', v_coach, 'needs_email', false,
      'mode', case when v_conf is null then 'primo' else 'rigenera' end);
  end if;
  select ph.name, pr.name into v_name, v_coach
    from public.client_placeholders ph
    join public.profiles pr on pr.id = ph.pro_id
   where ph.token_hash = v_hash and ph.used_at is null and ph.activated_at is null
     and ph.expires_at >= now();
  if v_name is not null then
    return jsonb_build_object('ok', true, 'name', v_name, 'email', '',
      'coach_name', v_coach, 'needs_email', true, 'mode', 'primo');
  end if;
  return jsonb_build_object('ok', false);
end $$;
revoke all on function public.ac_personal_info(text) from public;
grant execute on function public.ac_personal_info(text) to anon, authenticated;

create or replace function public.ac_personal_claim(p_token text, p_password text, p_email text default null)
returns jsonb
language plpgsql security definer set search_path = public, auth, extensions as $$
declare
  v_hash text := public._ac_hash(p_token);
  v_id uuid; v_email text; v_pro uuid; v_name text; v_ph uuid; v_code text; v_new uuid;
begin
  if coalesce(char_length(p_password),0) < 8 then raise exception 'La password deve avere almeno 8 caratteri.'; end if;
  -- invito personale (cliente nuovo o gia creato): imposta/rigenera la password
  select i.client_id, i.email, i.pro_id, p.name into v_id, v_email, v_pro, v_name
    from public.client_invites i
    join public.profiles p on p.id = i.client_id
   where i.token_hash = v_hash and i.used_at is null and i.expires_at >= now();
  if v_id is not null then
    update auth.users
       set encrypted_password = crypt(p_password, gen_salt('bf')),
           email_confirmed_at = coalesce(email_confirmed_at, now()), updated_at = now()
     where id = v_id;
    update public.profiles set pro_id = v_pro where id = v_id and role = 'client';
    update public.client_invites set used_at = now() where client_id = v_id;
    return jsonb_build_object('ok', true, 'email', v_email, 'name', v_name);
  end if;
  -- cliente solo-nome: serve l'email scelta dal cliente
  select ph.id, ph.name, ph.pro_id, pr.code into v_ph, v_name, v_pro, v_code
    from public.client_placeholders ph
    join public.profiles pr on pr.id = ph.pro_id
   where ph.token_hash = v_hash and ph.used_at is null and ph.activated_at is null
     and ph.expires_at >= now();
  if v_ph is null then return jsonb_build_object('ok', false); end if;
  v_email := lower(trim(coalesce(p_email,'')));
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Scrivi un''email valida.'; end if;
  if exists (select 1 from auth.users where lower(email) = v_email) then
    raise exception 'Questa email è già registrata: usa «Accedi» oppure il link generico del tuo coach.';
  end if;
  v_new := gen_random_uuid();
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password,
                          email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
                          created_at, updated_at, confirmation_token, recovery_token,
                          email_change_token_new, email_change)
  values ('00000000-0000-0000-0000-000000000000', v_new, 'authenticated', 'authenticated', v_email,
          crypt(p_password, gen_salt('bf')), now(),
          '{"provider":"email","providers":["email"]}'::jsonb,
          jsonb_build_object('role','client','name',v_name,'coach',v_code),
          now(), now(), '', '', '', '');
  insert into auth.identities (id, user_id, identity_data, provider, provider_id,
                               last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), v_new,
          jsonb_build_object('sub', v_new::text, 'email', v_email, 'email_verified', true),
          'email', v_email, null, now(), now());
  update public.client_placeholders
     set activated_client_id = v_new, activated_at = now(), used_at = now()
   where id = v_ph;
  return jsonb_build_object('ok', true, 'email', v_email, 'name', v_name);
end $$;
revoke all on function public.ac_personal_claim(text, text, text) from public;
grant execute on function public.ac_personal_claim(text, text, text) to anon, authenticated;

notify pgrst, 'reload schema';

-- VERIFICHE IN SOLA LETTURA (da eseguire a mano dopo):
-- a) select kind, count(*) from public.client_invites group by kind;
-- b) select name, activated_at from public.client_placeholders order by created_at desc;
-- c) select count(*) from public.ac_attempts where created_at > now() - interval '15 minutes';
