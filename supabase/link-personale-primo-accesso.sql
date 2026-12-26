-- Primo accesso solo con link personale per i clienti già creati dal coach e mai entrati (Davide 26/12, scheda «Link personale per ognuno»).
-- Prima ac_generic_claim lasciava scegliere la password di quei profili a chi conosceva codice, nome ed email.
-- 1) Profilo già esistente e mai entrato: ac_generic_claim non tocca più nulla e risponde mode 'personal'; se il nome corrisponde avvisa il coach (una volta al giorno).
-- 2) Gli errori dopo il conteggio tornano come {error} e non come eccezione: l'eccezione annullava anche la riga in ac_attempts e il limite (5 in 15 minuti) non scattava mai.
-- 3) pro_client_links dice chi non è mai entrato (signed_in) e il telefono dal registro clienti, per aprire WhatsApp sulla persona giusta.
-- 4) ac_personal_info: chi non è mai entrato legge «imposta la tua password», non «rigenera».
-- Nessun dato viene modificato o cancellato. Clienti nuovi: tutto come prima.

create or replace function public.ac_generic_claim(p_coach_code text, p_name text, p_email text, p_password text)
returns jsonb language plpgsql security definer set search_path to 'public', 'auth', 'extensions' as $function$
declare
  v_code text := upper(trim(coalesce(p_coach_code,'')));
  v_email text := lower(trim(coalesce(p_email,'')));
  v_norm text := public._am_norm_name(p_name);
  v_typed text := initcap(regexp_replace(trim(coalesce(p_name,'')), '\s+', ' ', 'g'));
  v_coach uuid; v_coach_name text; v_tries int; v_uid uuid; v_role text; v_owner uuid; v_pname text;
  v_last timestamptz; v_ph uuid; v_ph_count int; v_new uuid; v_nid bigint;
begin
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Scrivi un''email valida.'; end if;
  if coalesce(char_length(p_password),0) < 8 then raise exception 'La password deve avere almeno 8 caratteri.'; end if;
  if v_norm = '' or position(' ' in v_norm) = 0 then raise exception 'Scrivi nome e cognome.'; end if;
  select count(*) into v_tries from public.ac_attempts where coach_code = v_code and email_norm = v_email and created_at > now() - interval '15 minutes';
  if v_tries >= 5 then return jsonb_build_object('error', 'Troppi tentativi: riprova tra qualche minuto oppure usa il link personale del tuo coach.'); end if;
  insert into public.ac_attempts (coach_code, email_norm) values (v_code, v_email);
  -- da qui in poi niente eccezioni per i dati sbagliati: il tentativo deve restare contato
  select id, name into v_coach, v_coach_name from public.profiles where role = 'pro' and code = v_code;
  if v_coach is null then return jsonb_build_object('error', 'Link non valido: chiedi al tuo coach il link aggiornato.'); end if;

  select id, last_sign_in_at into v_uid, v_last from auth.users where lower(email) = v_email;
  if v_uid is not null then
    select role, pro_id, name into v_role, v_owner, v_pname from public.profiles where id = v_uid;
    if v_role = 'pro' then return jsonb_build_object('error', 'Questa email è di un account professionista: entra da Accedi.'); end if;
    if v_owner is not null and v_owner <> v_coach then return jsonb_build_object('error', 'Questa email è collegata a un altro coach.'); end if;
    if v_last is null then
      -- mai entrato: la password si sceglie solo dal link personale. Il coach riceve la richiesta se il nome è quello registrato.
      if v_owner = v_coach and coalesce(v_pname,'') <> '' and public._am_name_match(v_pname, p_name) then
        begin
          insert into public.notifications (user_id, category, type, title, body, url, ref)
          values (v_coach, 'clienti_nuovi', 'link_request', v_pname || ' chiede il link per entrare',
                  'Ha provato a entrare per la prima volta. Mandagli il suo link personale da Clienti, Nuovo cliente.', '/#clienti',
                  'linkreq:' || v_uid || ':' || to_char(now() at time zone 'Europe/Rome', 'YYYY-MM-DD'))
          on conflict do nothing returning id into v_nid;
          if v_nid is not null then
            perform net.http_post(url := 'https://cprxonxsgbtfdvszyais.supabase.co/functions/v1/push',
              body := jsonb_build_object('t', 'notifications', 'op', 'INSERT', 'id', v_nid),
              headers := '{"Content-Type":"application/json"}'::jsonb, timeout_milliseconds := 8000);
          end if;
        exception when others then null; end;
      end if;
      return jsonb_build_object('mode', 'personal', 'coach_name', v_coach_name); -- stessa risposta anche col nome sbagliato
    end if;
    if v_role is null then
      v_pname := coalesce(nullif(v_typed,''), split_part(v_email,'@',1));
      insert into public.profiles (id, role, name, code, pro_id, client_plan) values (v_uid, 'client', v_pname, null, v_coach, 'base') on conflict (id) do nothing;
    end if;
    return jsonb_build_object('mode', 'signin', 'email', v_email, 'coach_name', v_coach_name);
  end if;

  select count(*) into v_ph_count from public.client_placeholders where pro_id = v_coach and name_norm = v_norm and activated_at is null;
  if v_ph_count > 1 then return jsonb_build_object('error', 'Nome ambiguo: usa il link personale del tuo coach.'); end if;
  if v_ph_count = 1 then
    select id, name into v_ph, v_pname from public.client_placeholders where pro_id = v_coach and name_norm = v_norm and activated_at is null;
  else
    v_pname := v_typed;
  end if;
  v_new := gen_random_uuid();
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change)
  values ('00000000-0000-0000-0000-000000000000', v_new, 'authenticated', 'authenticated', v_email, crypt(p_password, gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}'::jsonb, jsonb_build_object('role','client','name',v_pname,'coach',v_code), now(), now(), '', '', '', '');
  insert into auth.identities (id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), v_new, jsonb_build_object('sub', v_new::text, 'email', v_email, 'email_verified', true), 'email', v_email, null, now(), now());
  if v_ph is not null then
    update public.client_placeholders set activated_client_id = v_new, activated_at = now(), used_at = coalesce(used_at, now()) where id = v_ph;
  end if;
  return jsonb_build_object('mode', 'created', 'email', v_email, 'name', v_pname, 'coach_name', v_coach_name, 'new', v_ph is null);
end $function$;
revoke all on function public.ac_generic_claim(text, text, text, text) from public;
grant execute on function public.ac_generic_claim(text, text, text, text) to anon, authenticated;

create or replace function public.pro_client_links()
returns jsonb language plpgsql stable security definer set search_path to 'public' as $function$
declare v_pro uuid := auth.uid(); v_out jsonb;
begin
  if v_pro is null then raise exception 'Accedi come professionista.'; end if;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.sort_key), '[]'::jsonb) into v_out from (
    select p.id as client_id, null::uuid as placeholder_id, p.name,
           coalesce(i.email, lower(u.email), '') as email,
           coalesce(i.kind, 'esistente') as kind,
           i.link_at, i.expires_at, i.used_at,
           (u.email_confirmed_at is not null) as activated,
           (u.last_sign_in_at is not null) as signed_in,
           (select r.phone from public.client_records r where r.client_id = p.id and r.pro_id = v_pro and coalesce(r.phone,'') <> '' order by r.updated_at desc nulls last limit 1) as phone,
           case when i.used_at is not null then 3 when i.client_id is not null then 1 else 2 end as sort_key
      from public.profiles p
      left join public.client_invites i on i.client_id = p.id
      left join auth.users u on u.id = p.id
     where p.role = 'client'
       and (p.pro_id = v_pro or exists (select 1 from public.coach_links cl
                                         where cl.client_id = p.id and cl.pro_id = v_pro))
    union all
    select null, ph.id, ph.name, '', 'generico', ph.link_at, ph.expires_at, ph.used_at,
           (ph.activated_at is not null), null::boolean, null::text,
           case when ph.activated_at is not null then 4 else 0 end
      from public.client_placeholders ph
     where ph.pro_id = v_pro
  ) x;
  return v_out;
end $function$;
revoke all on function public.pro_client_links() from public, anon;
grant execute on function public.pro_client_links() to authenticated;

create or replace function public.ac_personal_info(p_token text)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $function$
declare v_hash text := public._ac_hash(p_token); v_name text; v_email text; v_coach text; v_last timestamptz;
begin
  select p.name, i.email, pr.name, u.last_sign_in_at
    into v_name, v_email, v_coach, v_last
    from public.client_invites i
    join public.profiles p on p.id = i.client_id
    join public.profiles pr on pr.id = i.pro_id
    left join auth.users u on u.id = i.client_id
   where i.token_hash = v_hash and i.used_at is null and i.expires_at >= now();
  if v_name is not null then
    return jsonb_build_object('ok', true, 'name', v_name, 'email', coalesce(v_email,''),
      'coach_name', v_coach, 'needs_email', false,
      'mode', case when v_last is null then 'primo' else 'rigenera' end);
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
end $function$;
revoke all on function public.ac_personal_info(text) from public;
grant execute on function public.ac_personal_info(text) to anon, authenticated;
