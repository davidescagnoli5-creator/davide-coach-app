-- Step 80 · Bilancia Starfit: stato vero della sincronizzazione (r362sf).
-- Solo aggiunte: colonne nuove (vuote) in hc_keys e una funzione nuova, hc_status. hc_push e hc_ios fanno tutto quello
-- che facevano prima, con gli stessi permessi; in più annotano quando il telefono si è fatto vivo, l'ultimo peso ricevuto
-- e l'eventuale problema. Nessuna riga esistente viene cancellata o riscritta. Si può rieseguire.

alter table public.hc_keys
  add column if not exists hb boolean,            -- true = app che manda il segno di vita (Android dalla build 24)
  add column if not exists last_err text,         -- problema segnalato dal telefono (es. manca il permesso)
  add column if not exists w_kg numeric,          -- ultimo peso ricevuto da questo collegamento
  add column if not exists w_day date,
  add column if not exists w_at timestamptz,      -- ora della pesata, se il telefono la conosce
  add column if not exists w_src text,            -- app che ha scritto il peso
  add column if not exists w_recv timestamptz;    -- ora in cui è arrivato in Meridian

create or replace function public.hc_push(p_key text, p_days jsonb)
returns int language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid; d jsonb; o jsonb; k text; n int := 0; dd date; kh text; wat timestamptz; wsrc text;
  bd date; bw numeric; bat timestamptz; bsrc text;
  allowed text[] := array['weight','fat','water','lean','bone','bmr','height'];
begin
  if p_key is null or length(p_key) < 20 or jsonb_typeof(p_days) <> 'array' then return 0; end if;
  kh := encode(extensions.digest(p_key, 'sha256'), 'hex');
  update public.hc_keys set last_used = now() where key_hash = kh returning user_id into uid;
  if uid is null then raise exception 'chiave non valida'; end if;
  for d in select value from jsonb_array_elements(p_days) limit 8 loop
    if jsonb_typeof(d) <> 'object' then continue; end if;
    if d ? 'hb' then update public.hc_keys set hb = true, last_err = nullif(left(d->>'err', 200), '') where key_hash = kh; continue; end if;
    begin dd := (d->>'day')::date; exception when others then continue; end;
    if dd is null or dd > current_date + 1 or dd < current_date - 30 then continue; end if;
    o := '{}'::jsonb;
    foreach k in array allowed loop
      if jsonb_typeof(d->k) = 'number' and (d->>k)::numeric > 0 and (d->>k)::numeric < 10000 then o := o || jsonb_build_object(k, d->k); end if;
    end loop;
    if o = '{}'::jsonb then continue; end if;
    if o ? 'weight' then
      begin wat := (d->>'weightAt')::timestamptz; exception when others then wat := null; end;
      if wat > now() + interval '1 day' or wat < now() - interval '40 days' then wat := null; end if;
      wsrc := nullif(left(regexp_replace(coalesce(d->>'weightSrc', ''), '[^A-Za-z0-9._-]', '', 'g'), 80), '');
      if wat is not null then o := o || jsonb_build_object('weightAt', to_char(wat at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')); end if;
      if wsrc is not null then o := o || jsonb_build_object('weightSrc', wsrc); end if;
      if bd is null or dd >= bd then bd := dd; bw := (o->>'weight')::numeric; bat := wat; bsrc := wsrc; end if;
    end if;
    insert into public.health_days(client_id, day, data, updated_at) values (uid, dd, o, now())
      on conflict (client_id, day) do update set data = coalesce(public.health_days.data, '{}'::jsonb) || excluded.data, updated_at = now()
      where public.health_days.data is distinct from coalesce(public.health_days.data, '{}'::jsonb) || excluded.data;
    n := n + 1;
  end loop;
  -- la stessa pesata riletta non cambia l'ora di arrivo
  if bd is not null then
    update public.hc_keys set w_kg = bw, w_day = bd, w_at = bat, w_src = bsrc, w_recv = now()
      where key_hash = kh and (w_day is null or bd >= w_day) and (w_kg, w_day, w_at) is distinct from (bw, bd, bat);
  end if;
  return n;
end $$;
revoke all on function public.hc_push(text, jsonb) from public;
grant execute on function public.hc_push(text, jsonb) to anon, authenticated;

create or replace function public.hc_ios(p_key text, steps text default null, steps_src text default null, kcal text default null, kcal_src text default null,
  rhr text default null, hrv text default null, weight text default null, fat text default null, lean text default null)
returns integer language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid; o jsonb := '{}'; a numeric[]; x numeric; dd date := (now() at time zone 'Europe/Rome')::date; kh text;
begin
  if p_key is null or length(p_key) < 20 then return 0; end if;
  kh := encode(extensions.digest(trim(p_key), 'sha256'), 'hex');
  update public.hc_keys set last_used = now() where key_hash = kh returning user_id into uid;
  if uid is null then raise exception 'codice Meridian non valido: ricopialo da Meridian → Dispositivi → Apple Salute'; end if;
  a := hc_ios_nums(steps, true); x := hc_ios_sum(a, steps_src);
  if x > 0 and x < 200000 then o := o || jsonb_build_object('steps', round(x)); end if;
  a := hc_ios_nums(kcal); x := hc_ios_sum(a, kcal_src);
  if x > 0 and x < 20000 then o := o || jsonb_build_object('activeKcal', round(x)); end if;
  a := hc_ios_nums(rhr); if cardinality(a) > 0 then x := a[cardinality(a)]; if x between 25 and 200 then o := o || jsonb_build_object('rhr', round(x)); end if; end if;
  a := hc_ios_nums(hrv); if cardinality(a) > 0 then select avg(v) into x from unnest(a) v; if x between 3 and 400 then o := o || jsonb_build_object('hrv', round(x)); end if; end if;
  a := hc_ios_nums(weight); if cardinality(a) > 0 then x := a[cardinality(a)]; if x between 20 and 400 then o := o || jsonb_build_object('weight', round(x, 1)); end if; end if;
  a := hc_ios_nums(fat); if cardinality(a) > 0 then x := a[cardinality(a)]; if x > 0 and x < 1 then x := x * 100; end if;
    if x between 2 and 75 then o := o || jsonb_build_object('fat', round(x, 1)); end if; end if;
  a := hc_ios_nums(lean); if cardinality(a) > 0 then x := a[cardinality(a)]; if x between 15 and 200 then o := o || jsonb_build_object('lean', round(x, 1)); end if; end if;
  if o = '{}'::jsonb then return 0; end if;
  insert into public.health_days(client_id, day, data, updated_at) values (uid, dd, o, now())
    on conflict (client_id, day) do update set data = coalesce(public.health_days.data, '{}'::jsonb) || excluded.data, updated_at = now()
    where public.health_days.data is distinct from coalesce(public.health_days.data, '{}'::jsonb) || excluded.data;
  if o ? 'weight' then
    update public.hc_keys set w_kg = (o->>'weight')::numeric, w_day = dd, w_at = null, w_src = 'apple-salute', w_recv = now()
      where key_hash = kh and (w_kg, w_day) is distinct from ((o->>'weight')::numeric, dd);
  end if;
  return 1;
end $$;

-- Stato dei collegamenti dal telefono: lo legge la persona per sé, il coach per i suoi clienti. Mai la chiave.
create or replace function public.hc_status(p_user uuid default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare u uuid := coalesce(p_user, auth.uid());
begin
  if auth.uid() is null or u is null or not (u = auth.uid() or public.is_my_client(u)) then return null; end if;
  return jsonb_build_object('now', now(),
    'keys', coalesce((select jsonb_agg(jsonb_build_object('os', case when device = 'iphone-comando' then 'ios' else 'android' end, 'created', created_at, 'seen', last_used,
        'hb', coalesce(hb, false), 'err', last_err, 'w', w_kg, 'day', w_day, 'at', w_at, 'src', w_src, 'recv', w_recv) order by coalesce(last_used, created_at) desc)
      from public.hc_keys where user_id = u), '[]'::jsonb));
end $$;
revoke all on function public.hc_status(uuid) from public, anon;
grant execute on function public.hc_status(uuid) to authenticated;

-- Verifica
select (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'hc_keys' and column_name in ('hb','last_err','w_kg','w_day','w_at','w_src','w_recv')) as colonne_7,
       (select count(*) from pg_proc where proname in ('hc_push','hc_ios','hc_status')) as funzioni_3;
