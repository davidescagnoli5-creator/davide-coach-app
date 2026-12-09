-- Step 35: vetrina con collegamenti automatici.
-- 1) Recensioni Google: scheda Google scelta dal coach (place_id), collegamento al profilo Google Business
--    (token solo lato server), recensioni copiate dal profilo e aggiornate ogni ora (funzione greviews).
-- 2) Risultati dei clienti presi dai dati dell'app (peso, grasso, muscolo, foto progressi),
--    pubblicati solo dopo il consenso esplicito del cliente, con nome, iniziale o anonimo a sua scelta.
-- Nessun DROP di tabelle o dati: si può rieseguire.

-- ---------- Recensioni Google ----------
create table if not exists public.showcase_google (
  pro_id uuid primary key references public.profiles(id) on delete cascade,
  place_id text, place_name text, place_addr text, place_url text,
  show boolean not null default true,
  gbp_email text, gbp_loc text, gbp_title text,
  rating numeric, total integer,
  last_sync timestamptz, error text,
  updated_at timestamptz not null default now()
);
alter table public.showcase_google enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'showcase_google' and policyname = 'google: coach legge') then
    create policy "google: coach legge" on public.showcase_google for select to authenticated using (pro_id = auth.uid()); end if;
  if not exists (select 1 from pg_policies where tablename = 'showcase_google' and policyname = 'google: coach mostra') then
    create policy "google: coach mostra" on public.showcase_google for update to authenticated using (pro_id = auth.uid()) with check (pro_id = auth.uid()); end if;
end $$;
-- il coach può cambiare solo "show" dall'app; tutto il resto lo scrive la funzione greviews
revoke update on public.showcase_google from authenticated;
grant select on public.showcase_google to authenticated;
grant update (show) on public.showcase_google to authenticated;

-- token Google del titolare: nessuna policy, li legge solo la funzione (service role)
create table if not exists public.showcase_gtok (
  pro_id uuid primary key references public.profiles(id) on delete cascade,
  refresh_token text not null, access_token text, expires_at timestamptz
);
alter table public.showcase_gtok enable row level security;
revoke all on public.showcase_gtok from anon, authenticated;

create table if not exists public.ext_reviews (
  pro_id uuid not null references public.profiles(id) on delete cascade,
  src text not null default 'google',
  ext_id text not null,
  author text, author_photo text, author_url text,
  stars smallint, body text, reply text,
  created timestamptz, updated timestamptz,
  primary key (pro_id, src, ext_id)
);
create index if not exists ext_reviews_pro_created on public.ext_reviews (pro_id, created desc);
alter table public.ext_reviews enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'ext_reviews' and policyname = 'recensioni esterne: coach legge') then
    create policy "recensioni esterne: coach legge" on public.ext_reviews for select to authenticated using (pro_id = auth.uid()); end if;
end $$;
revoke insert, update, delete on public.ext_reviews from anon, authenticated;

-- ---------- Risultati dei clienti ----------
create table if not exists public.showcase_results (
  id bigint generated always as identity primary key,
  pro_id uuid not null references public.profiles(id) on delete cascade,
  client_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'ok', 'no', 'revoked')),
  since date, until date,
  metrics text[] not null default array['weight']::text[],
  caption text,
  photo_before bigint, photo_after bigint,
  name_mode text not null default 'anon' check (name_mode in ('name', 'initial', 'anon')),
  pub_before text, pub_after text,
  pos integer not null default 0,
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists showcase_results_pro on public.showcase_results (pro_id);
create index if not exists showcase_results_client on public.showcase_results (client_id);
alter table public.showcase_results enable row level security;
do $$ begin
  -- il coach crea, legge e modifica; per togliere un risultato passa dalla funzione greviews (cancella anche le foto pubbliche)
  if not exists (select 1 from pg_policies where tablename = 'showcase_results' and policyname = 'risultati: coach legge') then
    create policy "risultati: coach legge" on public.showcase_results for select to authenticated using (pro_id = auth.uid()); end if;
  if not exists (select 1 from pg_policies where tablename = 'showcase_results' and policyname = 'risultati: coach crea') then
    create policy "risultati: coach crea" on public.showcase_results for insert to authenticated with check (pro_id = auth.uid() and public.is_my_client(client_id)); end if;
  if not exists (select 1 from pg_policies where tablename = 'showcase_results' and policyname = 'risultati: coach modifica') then
    create policy "risultati: coach modifica" on public.showcase_results for update to authenticated using (pro_id = auth.uid()) with check (pro_id = auth.uid() and public.is_my_client(client_id)); end if;
  if not exists (select 1 from pg_policies where tablename = 'showcase_results' and policyname = 'risultati: cliente legge') then
    create policy "risultati: cliente legge" on public.showcase_results for select to authenticated using (client_id = auth.uid()); end if;
end $$;

-- se il coach cambia cosa si mostra, serve di nuovo il sì del cliente
create or replace function public.showcase_results_trg() returns trigger language plpgsql set search_path = public as $$
begin
  new.updated_at := now();
  if tg_op = 'INSERT' then
    new.status := 'pending'; new.decided_at := null; new.pub_before := null; new.pub_after := null; new.name_mode := 'anon'; return new;
  end if;
  if current_setting('app.sr_decide', true) = '1' then return new; end if;
  -- dal coach: lo stato e le scelte del cliente non si toccano
  new.status := old.status; new.name_mode := old.name_mode; new.pub_before := old.pub_before; new.pub_after := old.pub_after; new.decided_at := old.decided_at;
  if (new.since, new.until, new.metrics, new.caption, new.photo_before, new.photo_after) is distinct from
     (old.since, old.until, old.metrics, old.caption, old.photo_before, old.photo_after) then
    if old.status = 'ok' then new.status := 'pending'; new.decided_at := null; end if;
  end if;
  return new;
end $$;
do $$ begin
  if not exists (select 1 from pg_trigger where tgname = 'showcase_results_t') then
    create trigger showcase_results_t before insert or update on public.showcase_results for each row execute function public.showcase_results_trg(); end if;
end $$;

-- dati per l'anteprima e per la pagina pubblica: primo e ultimo valore nel periodo, dal diario salute (bilance, Coach Plus) e dalle pesate
create or replace function public.sr_series(p_client uuid, p_key text, p_since date, p_until date)
returns table(day date, v numeric) language sql stable security definer set search_path = public as $$
  select d.day, d.v from (
    select h.day, case when (h.data->>p_key) ~ '^-?[0-9]+(\.[0-9]+)?$' then (h.data->>p_key)::numeric end v
      from public.health_days h where h.client_id = p_client
    union all
    select w.day, w.kg from public.weigh_ins w where w.client_id = p_client and p_key = 'weight'
  ) d where d.v is not null and d.v > 0 and (p_since is null or d.day >= p_since) and (p_until is null or d.day <= p_until)
$$;
revoke execute on function public.sr_series(uuid, text, date, date) from public, anon, authenticated;

create or replace function public.sr_numbers(r public.showcase_results) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare k text; o jsonb := '{}'::jsonb; a record; b record; d0 date; d1 date;
begin
  foreach k in array r.metrics loop
    select * into a from public.sr_series(r.client_id, k, r.since, r.until) order by day asc limit 1;
    select * into b from public.sr_series(r.client_id, k, r.since, r.until) order by day desc limit 1;
    if a.day is not null and b.day is not null and b.day > a.day then
      o := o || jsonb_build_object(k, jsonb_build_object('from', round(a.v, 1), 'to', round(b.v, 1), 'd0', a.day, 'd1', b.day));
      d0 := least(coalesce(d0, a.day), a.day); d1 := greatest(coalesce(d1, b.day), b.day);
    end if;
  end loop;
  if d0 is not null then o := o || jsonb_build_object('weeks', greatest(1, round((d1 - d0) / 7.0))); end if;
  return o;
end $$;
revoke execute on function public.sr_numbers(public.showcase_results) from public, anon, authenticated;

-- anteprima numeri per coach (suoi clienti) e cliente (sé stesso)
create or replace function public.showcase_result_preview(p_client uuid, p_since date, p_until date, p_metrics text[])
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r public.showcase_results;
begin
  if not (p_client = auth.uid() or public.is_my_client(p_client)) then return null; end if;
  r.client_id := p_client; r.since := p_since; r.until := p_until; r.metrics := coalesce(p_metrics, array['weight']);
  return public.sr_numbers(r);
end $$;
grant execute on function public.showcase_result_preview(uuid, date, date, text[]) to authenticated;

-- scelta del cliente: sì (con nome/iniziale/anonimo e foto già copiate nel bucket results) oppure no / revoca
create or replace function public.showcase_result_decide(p_id bigint, p_ok boolean, p_name_mode text default 'anon', p_before text default null, p_after text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare r public.showcase_results; pre text := 'https://cprxonxsgbtfdvszyais.supabase.co/storage/v1/object/public/results/' || auth.uid()::text || '/';
begin
  select * into r from public.showcase_results where id = p_id and client_id = auth.uid(); if not found then return null; end if;
  if p_before is not null and left(p_before, length(pre)) <> pre then raise exception 'foto non valida'; end if;
  if p_after is not null and left(p_after, length(pre)) <> pre then raise exception 'foto non valida'; end if;
  perform set_config('app.sr_decide', '1', true);
  if p_ok then
    update public.showcase_results set status = 'ok', decided_at = now(), name_mode = case when p_name_mode in ('name', 'initial', 'anon') then p_name_mode else 'anon' end,
      pub_before = p_before, pub_after = p_after where id = p_id;
  else
    update public.showcase_results set status = case when r.status = 'ok' then 'revoked' else 'no' end, decided_at = now(), pub_before = null, pub_after = null where id = p_id;
  end if;
  insert into public.consents (user_id, kind, granted, version, source) values (auth.uid(), 'vetrina_risultato:' || p_id, p_ok, 'sr-1', 'app');
  return jsonb_build_object('ok', true, 'old_before', r.pub_before, 'old_after', r.pub_after);
end $$;
grant execute on function public.showcase_result_decide(bigint, boolean, text, text, text) to authenticated;

-- pagina pubblica: solo risultati approvati, numeri sempre aggiornati
create or replace function public.showcase_results_get(p_slug text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare s public.showcase; o jsonb := '[]'::jsonb; r public.showcase_results; nm text;
begin
  select * into s from public.showcase where slug = lower(p_slug) and published; if not found then return null; end if;
  for r in select * from public.showcase_results where pro_id = s.pro_id and status = 'ok' order by pos, decided_at desc limit 24 loop
    select case r.name_mode when 'name' then split_part(trim(p.name), ' ', 1) when 'initial' then upper(left(trim(p.name), 1)) || '.' else null end
      into nm from public.profiles p where p.id = r.client_id;
    o := o || jsonb_build_array(jsonb_build_object('id', r.id, 'name', nm, 'caption', r.caption, 'before', r.pub_before, 'after', r.pub_after, 'n', public.sr_numbers(r)));
  end loop;
  return o;
end $$;
grant execute on function public.showcase_results_get(text) to anon, authenticated;

-- foto approvate dal cliente: bucket pubblico, ognuno scrive e cancella solo nella sua cartella
insert into storage.buckets (id, name, public) values ('results', 'results', true) on conflict (id) do nothing;
do $$ begin
  if not exists (select 1 from pg_policies where schemaname = 'storage' and policyname = 'risultati: carica il cliente') then
    create policy "risultati: carica il cliente" on storage.objects for insert to authenticated with check (bucket_id = 'results' and (storage.foldername(name))[1] = auth.uid()::text); end if;
  if not exists (select 1 from pg_policies where schemaname = 'storage' and policyname = 'risultati: legge il cliente') then
    create policy "risultati: legge il cliente" on storage.objects for select to authenticated using (bucket_id = 'results' and (storage.foldername(name))[1] = auth.uid()::text); end if;
  if not exists (select 1 from pg_policies where schemaname = 'storage' and policyname = 'risultati: cancella il cliente') then
    create policy "risultati: cancella il cliente" on storage.objects for delete to authenticated using (bucket_id = 'results' and (storage.foldername(name))[1] = auth.uid()::text); end if;
end $$;

-- ---------- aggiornamento automatico ogni ora ----------
create or replace function public.greviews_call(body jsonb) returns void language plpgsql security definer set search_path = public as $$
begin
  perform net.http_post(
    url := 'https://cprxonxsgbtfdvszyais.supabase.co/functions/v1/greviews',
    body := body,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-gcal-key', (select v from public.push_cfg where k = 'gcal_key')),
    timeout_milliseconds := 60000);
end $$;
revoke execute on function public.greviews_call(jsonb) from public, anon, authenticated;
do $$ begin
  if not exists (select 1 from cron.job where jobname = 'greviews_tick') then
    perform cron.schedule('greviews_tick', '17 * * * *', $c$select public.greviews_call('{"a":"tick"}'::jsonb) where exists (select 1 from public.showcase_gtok)$c$);
  end if;
end $$;
