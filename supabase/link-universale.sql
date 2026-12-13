-- Link universale clienti (?coach=CODICE&accesso=1): chi è già cliente entra
-- (al primo accesso la password scritta diventa la sua), chi non c'è viene creato
-- e collegato al coach. Sostituisce ac_generic_claim(text,text,text,text).
create or replace function public._am_name_match(a text, b text) returns boolean
language sql immutable set search_path = public as $$
  with x as (select string_to_array(public._am_norm_name(a), ' ') wa, string_to_array(public._am_norm_name(b), ' ') wb)
  select public._am_norm_name(a) = public._am_norm_name(b)
      or (cardinality(wa) >= 2 and wa <@ wb) or (cardinality(wb) >= 2 and wb <@ wa) from x
$$;

create or replace function public.ac_generic_claim(p_coach_code text, p_name text, p_email text, p_password text)
returns jsonb language plpgsql security definer set search_path to 'public', 'auth', 'extensions' as $function$
declare
  v_code text := upper(trim(coalesce(p_coach_code,'')));
  v_email text := lower(trim(coalesce(p_email,'')));
  v_norm text := public._am_norm_name(p_name);
  v_typed text := initcap(regexp_replace(trim(coalesce(p_name,'')), '\s+', ' ', 'g'));
  v_coach uuid; v_coach_name text; v_tries int; v_uid uuid; v_role text; v_owner uuid; v_pname text;
  v_last timestamptz; v_pending boolean; v_ph uuid; v_ph_count int; v_new uuid;
begin
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Scrivi un''email valida.'; end if;
  if coalesce(char_length(p_password),0) < 8 then raise exception 'La password deve avere almeno 8 caratteri.'; end if;
  if v_norm = '' or position(' ' in v_norm) = 0 then raise exception 'Scrivi nome e cognome.'; end if;
  select count(*) into v_tries from public.ac_attempts where coach_code = v_code and email_norm = v_email and created_at > now() - interval '15 minutes';
  if v_tries >= 5 then raise exception 'Troppi tentativi: riprova tra qualche minuto oppure usa il link personale del tuo coach.'; end if;
  insert into public.ac_attempts (coach_code, email_norm) values (v_code, v_email);
  select id, name into v_coach, v_coach_name from public.profiles where role = 'pro' and code = v_code;
  if v_coach is null then raise exception 'Link non valido: chiedi al tuo coach il link aggiornato.'; end if;

  select id, last_sign_in_at into v_uid, v_last from auth.users where lower(email) = v_email;
  if v_uid is not null then
    select role, pro_id, name into v_role, v_owner, v_pname from public.profiles where id = v_uid;
    if v_role = 'pro' then raise exception 'Questa email è di un account professionista: entra da Accedi.'; end if;
    if v_role is null then
      v_pname := coalesce(nullif(v_typed,''), split_part(v_email,'@',1));
      insert into public.profiles (id, role, name, code, pro_id, client_plan) values (v_uid, 'client', v_pname, null, v_coach, 'base') on conflict (id) do nothing;
      v_owner := v_coach;
    end if;
    if v_owner is not null and v_owner <> v_coach then raise exception 'Questa email è collegata a un altro coach.'; end if;
    if v_last is not null then
      -- account già usato: si entra solo con la propria password
      return jsonb_build_object('mode', 'signin', 'email', v_email, 'name', v_pname, 'coach_name', v_coach_name);
    end if;
    if coalesce(v_pname,'') <> '' and not public._am_name_match(v_pname, p_name) then
      raise exception 'Nome e cognome non corrispondono a quelli registrati dal tuo coach.';
    end if;
    if v_owner is null then
      update public.profiles set pro_id = v_coach where id = v_uid;
    end if;
    begin insert into public.coach_links (client_id, pro_id) values (v_uid, v_coach) on conflict do nothing; exception when others then null; end;
    update public.client_placeholders set activated_client_id = v_uid, activated_at = now(), used_at = coalesce(used_at, now())
      where pro_id = v_coach and name_norm = v_norm and activated_at is null;
    -- mai entrato: la password scritta diventa la sua
    update auth.users set encrypted_password = crypt(p_password, gen_salt('bf')), email_confirmed_at = coalesce(email_confirmed_at, now()), updated_at = now() where id = v_uid;
    update public.client_invites set used_at = now() where client_id = v_uid and used_at is null;
    return jsonb_build_object('mode', 'created', 'email', v_email, 'name', v_pname, 'coach_name', v_coach_name);
  end if;

  -- email nuova: segnaposto con quel nome, altrimenti nuovo cliente del coach
  select count(*) into v_ph_count from public.client_placeholders where pro_id = v_coach and name_norm = v_norm and activated_at is null;
  if v_ph_count > 1 then raise exception 'Nome ambiguo: usa il link personale del tuo coach.'; end if;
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
