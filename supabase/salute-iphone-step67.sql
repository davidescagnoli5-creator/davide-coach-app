-- Step 67: Apple Salute da iPhone senza app, tramite il Comando rapido "Meridian Salute".
-- Il comando manda i campioni di oggi come testo (un valore per riga, formato numeri del telefono) con il codice personale
-- creato da hc_key_new. Qui si convertono i numeri, si sommano/mediano e si uniscono ai dati del giorno.
-- Solo aggiunte: nessuna tabella o funzione esistente viene cambiata.

create or replace function public.hc_ios_nums(t text, whole boolean default false)
returns numeric[] language plpgsql immutable set search_path = public as $$
declare line text; s text; out numeric[] := '{}'; c int; d int;
begin
  if t is null then return out; end if;
  foreach line in array regexp_split_to_array(t, E'[\\n\\r;]+') loop
    s := regexp_replace(line, '[^0-9.,-]', '', 'g');
    if s = '' or s = '-' then continue; end if;
    if whole then s := regexp_replace(s, '[.,]', '', 'g');
    else
      c := length(s) - length(replace(s, ',', '')); d := length(s) - length(replace(s, '.', ''));
      if c > 0 and d > 0 then  -- entrambi: l'ultimo separatore è il decimale
        if strpos(reverse(s), ',') < strpos(reverse(s), '.') then s := replace(replace(s, '.', ''), ',', '.');
        else s := replace(s, ',', ''); end if;
      elsif c > 0 then s := replace(s, ',', '.');
      end if;
    end if;
    begin out := out || s::numeric; exception when others then null; end;
  end loop;
  return out;
end $$;

-- Somma per fonte (iPhone, Apple Watch…) e tiene la fonte con il totale più alto, così i passi non si contano due volte.
create or replace function public.hc_ios_sum(v numeric[], src text)
returns numeric language sql immutable set search_path = public as $$
  with s as (select regexp_split_to_array(coalesce(src, ''), E'[\\n\\r]+') a),
  x as (select v[i] val, coalesce(nullif(trim((select a from s)[i]), ''), '?') f from generate_subscripts(v, 1) i)
  select max(t) from (select sum(val) t from x group by f) y
$$;

create or replace function public.hc_ios(p_key text, steps text default null, steps_src text default null, kcal text default null,
  kcal_src text default null, rhr text default null, hrv text default null, weight text default null, fat text default null, lean text default null)
returns int language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid; o jsonb := '{}'; a numeric[]; x numeric; dd date := (now() at time zone 'Europe/Rome')::date;
begin
  if p_key is null or length(p_key) < 20 then return 0; end if;
  update public.hc_keys set last_used = now() where key_hash = encode(extensions.digest(trim(p_key), 'sha256'), 'hex') returning user_id into uid;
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
  return 1;
end $$;
revoke all on function public.hc_ios(text, text, text, text, text, text, text, text, text, text) from public;
grant execute on function public.hc_ios(text, text, text, text, text, text, text, text, text, text) to anon, authenticated;

-- Verifica
select (select count(*) from pg_proc where proname in ('hc_ios', 'hc_ios_nums', 'hc_ios_sum')) as funzioni_3;
