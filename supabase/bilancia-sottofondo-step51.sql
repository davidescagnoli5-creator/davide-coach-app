-- STEP 51: pesate dalla bilancia in automatico, anche ad app chiusa (Android, Health Connect).
-- L'app sul telefono riceve una chiave di dispositivo (hc_key_new, con l'utente collegato) e in sottofondo
-- manda le misure del corpo a hc_push con quella chiave: niente password né token di sessione sul telefono.
-- Non distruttivo, si può eseguire più volte.

create table if not exists public.hc_keys (
  key_hash text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  device text,
  created_at timestamptz not null default now(),
  last_used timestamptz
);
create index if not exists hc_keys_user on public.hc_keys(user_id);
alter table public.hc_keys enable row level security; -- nessuna policy: si usa solo dalle funzioni qui sotto

-- Nuova chiave per il telefono di chi è collegato. Si tengono al massimo 5 dispositivi per persona.
create or replace function public.hc_key_new(p_device text default null)
returns text language plpgsql security definer set search_path = public, extensions as $$
declare k text;
begin
  if auth.uid() is null then raise exception 'non collegato'; end if;
  k := encode(extensions.gen_random_bytes(24), 'hex');
  insert into public.hc_keys(key_hash, user_id, device) values (encode(extensions.digest(k, 'sha256'), 'hex'), auth.uid(), left(p_device, 60));
  delete from public.hc_keys where user_id = auth.uid() and key_hash not in
    (select key_hash from public.hc_keys where user_id = auth.uid() order by created_at desc limit 5);
  return k;
end $$;
revoke all on function public.hc_key_new(text) from public, anon;
grant execute on function public.hc_key_new(text) to authenticated;

-- Spegne la sincronizzazione di tutti i telefoni della persona (es. dopo "Esci").
create or replace function public.hc_key_off()
returns void language sql security definer set search_path = public as $$
  delete from public.hc_keys where user_id = auth.uid();
$$;
revoke all on function public.hc_key_off() from public, anon;
grant execute on function public.hc_key_off() to authenticated;

-- Il telefono manda gli ultimi giorni: [{day:'2026-12-14', weight:78.4, fat:18.2, ...}].
-- Solo valori numerici delle misure del corpo, al massimo 7 giorni; si uniscono ai dati già salvati del giorno.
create or replace function public.hc_push(p_key text, p_days jsonb)
returns int language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid; d jsonb; o jsonb; k text; n int := 0; dd date;
  allowed text[] := array['weight','fat','water','lean','bone','bmr','height'];
begin
  if p_key is null or length(p_key) < 20 or jsonb_typeof(p_days) <> 'array' then return 0; end if;
  update public.hc_keys set last_used = now() where key_hash = encode(extensions.digest(p_key, 'sha256'), 'hex') returning user_id into uid;
  if uid is null then raise exception 'chiave non valida'; end if;
  for d in select value from jsonb_array_elements(p_days) limit 7 loop
    begin dd := (d->>'day')::date; exception when others then continue; end;
    if dd is null or dd > current_date + 1 or dd < current_date - 30 then continue; end if;
    o := '{}'::jsonb;
    foreach k in array allowed loop
      if jsonb_typeof(d->k) = 'number' and (d->>k)::numeric > 0 and (d->>k)::numeric < 10000 then o := o || jsonb_build_object(k, d->k); end if;
    end loop;
    if o = '{}'::jsonb then continue; end if;
    insert into public.health_days(client_id, day, data, updated_at) values (uid, dd, o, now())
      on conflict (client_id, day) do update set data = coalesce(public.health_days.data, '{}'::jsonb) || excluded.data, updated_at = now()
      where public.health_days.data is distinct from coalesce(public.health_days.data, '{}'::jsonb) || excluded.data;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.hc_push(text, jsonb) from public;
grant execute on function public.hc_push(text, jsonb) to anon, authenticated;

-- Verifica
select (select count(*) from pg_proc where proname in ('hc_key_new','hc_key_off','hc_push')) as funzioni_3,
       to_regclass('public.hc_keys') is not null as tabella_ok;
