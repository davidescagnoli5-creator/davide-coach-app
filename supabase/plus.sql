-- Step 21: lista della spesa, calendario del cliente (feed iCal + import del calendario personale),
-- vetrina pubblica del coach con richieste di contatto. Nessun DROP, si può rilanciare.

-- Lista della spesa: una riga per utente, tutto nel jsonb
--   data = {link:true|false, days:7, items:[{id,n,q,u,cat,done,src:'plan'|'man'}], trip:{dow:[6], time:'10:00', dur:60}, gen_at}
create table if not exists public.shop_lists (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.shop_lists enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'shop_lists' and policyname = 'spesa: mia') then
    create policy "spesa: mia" on public.shop_lists for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid()); end if;
  if not exists (select 1 from pg_policies where tablename = 'shop_lists' and policyname = 'spesa: la legge il coach') then
    create policy "spesa: la legge il coach" on public.shop_lists for select to authenticated using (public.is_my_client(user_id)); end if;
end $$;
grant select, insert, update, delete on public.shop_lists to authenticated;

-- Calendario: link segreto per abbonarsi (Google, Apple, Outlook) e indirizzo iCal del calendario personale da leggere
create table if not exists public.cal_feeds (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  token text not null unique default encode(extensions.gen_random_bytes(18), 'hex'),
  import_url text not null default '',
  opts jsonb not null default '{}'::jsonb, -- {meals:true, supps:false, shop:true, workouts:true}
  created_at timestamptz not null default now()
);
alter table public.cal_feeds enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'cal_feeds' and policyname = 'calendario: mio') then
    create policy "calendario: mio" on public.cal_feeds for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid()); end if;
end $$;
grant select, insert, update, delete on public.cal_feeds to authenticated;
grant update (token) on public.cal_feeds to authenticated;

-- Dati del feed, letti con il solo token (lo chiama /api/ical senza account)
create or replace function public.cal_feed(p_token text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare f public.cal_feeds; p public.profiles; out jsonb;
begin
  if p_token is null or length(p_token) < 20 then return null; end if;
  select * into f from public.cal_feeds where token = p_token; if not found then return null; end if;
  select * into p from public.profiles where id = f.user_id;
  select jsonb_build_object(
    'name', p.name, 'role', p.role, 'opts', f.opts,
    'appts', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'title', coalesce(nullif(a.title, ''), a.kind), 'start', a.starts_at, 'end', a.ends_at, 'place', a.place, 'status', a.status, 'with', (select x.name from public.profiles x where x.id = case when p.role = 'pro' then a.client_id else a.pro_id end)))
       from public.appointments a where (a.client_id = f.user_id or a.pro_id = f.user_id) and a.status <> 'cancelled' and a.ends_at > now() - interval '60 days'), '[]'::jsonb),
    'shop', (select s.data from public.shop_lists s where s.user_id = f.user_id),
    'plan', (select m.plan from public.meal_plans m where m.client_id = f.user_id),
    'supp', (select s.plan from public.supp_plans s where s.client_id = f.user_id),
    'logs', coalesce((select jsonb_agg(jsonb_build_object('id', l.id, 'name', l.name, 'at', l.done_at)) from public.workout_logs l where l.client_id = f.user_id and l.done_at > now() - interval '60 days'), '[]'::jsonb)
  ) into out;
  return out;
end $$;
revoke execute on function public.cal_feed(text) from public;
grant execute on function public.cal_feed(text) to anon, authenticated;

-- Vetrina pubblica del coach
--   data = {title, tagline, bio, photo, cover, color, services:[{n,price,d}], results:[{img,t}], reviews:[{n,t}], links:{ig,wa,email,site,yt,tt}, cta, leads:true}
create table if not exists public.showcase (
  pro_id uuid primary key references public.profiles(id) on delete cascade,
  slug text unique check (slug ~ '^[a-z0-9][a-z0-9-]{2,39}$'),
  published boolean not null default false,
  data jsonb not null default '{}'::jsonb,
  views int not null default 0,
  updated_at timestamptz not null default now()
);
alter table public.showcase enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'showcase' and policyname = 'vetrina: del coach') then
    create policy "vetrina: del coach" on public.showcase for all to authenticated
      using (pro_id = auth.uid()) with check (pro_id = auth.uid() and exists (select 1 from public.profiles x where x.id = auth.uid() and x.role = 'pro')); end if;
end $$;
grant select, insert, update, delete on public.showcase to authenticated;

create table if not exists public.showcase_leads (
  id bigint generated always as identity primary key,
  pro_id uuid not null references public.profiles(id) on delete cascade,
  name text not null default '', contact text not null default '', msg text not null default '',
  seen boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists showcase_leads_idx on public.showcase_leads (pro_id, created_at desc);
alter table public.showcase_leads enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'showcase_leads' and policyname = 'contatti: del coach') then
    create policy "contatti: del coach" on public.showcase_leads for select to authenticated using (pro_id = auth.uid()); end if;
  if not exists (select 1 from pg_policies where tablename = 'showcase_leads' and policyname = 'contatti: il coach li segna') then
    create policy "contatti: il coach li segna" on public.showcase_leads for update to authenticated using (pro_id = auth.uid()) with check (pro_id = auth.uid()); end if;
  if not exists (select 1 from pg_policies where tablename = 'showcase_leads' and policyname = 'contatti: il coach li cancella') then
    create policy "contatti: il coach li cancella" on public.showcase_leads for delete to authenticated using (pro_id = auth.uid()); end if;
end $$;
grant select, update, delete on public.showcase_leads to authenticated;

-- pagina pubblica: solo vetrine pubblicate
create or replace function public.showcase_get(p_slug text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s public.showcase;
begin
  select * into s from public.showcase where slug = lower(p_slug) and published; if not found then return null; end if;
  update public.showcase set views = views + 1 where pro_id = s.pro_id;
  return jsonb_build_object('slug', s.slug, 'name', (select name from public.profiles where id = s.pro_id), 'code', (select code from public.profiles where id = s.pro_id), 'data', s.data, 'updated_at', s.updated_at);
end $$;
revoke execute on function public.showcase_get(text) from public;
grant execute on function public.showcase_get(text) to anon, authenticated;

-- richiesta di contatto dalla vetrina (massimo 30 all'ora per coach, testi corti)
create or replace function public.showcase_lead(p_slug text, p_name text, p_contact text, p_msg text) returns boolean
language plpgsql security definer set search_path = public as $$
declare pid uuid;
begin
  select pro_id into pid from public.showcase where slug = lower(p_slug) and published and coalesce((data->>'leads')::boolean, true); if pid is null then return false; end if;
  if length(trim(coalesce(p_name, ''))) < 2 or length(trim(coalesce(p_contact, ''))) < 5 then return false; end if;
  if (select count(*) from public.showcase_leads where pro_id = pid and created_at > now() - interval '1 hour') >= 30 then return false; end if;
  insert into public.showcase_leads (pro_id, name, contact, msg) values (pid, left(trim(p_name), 80), left(trim(p_contact), 120), left(trim(coalesce(p_msg, '')), 1000));
  return true;
end $$;
revoke execute on function public.showcase_lead(text, text, text, text) from public;
grant execute on function public.showcase_lead(text, text, text, text) to anon, authenticated;

-- link della vetrina del proprio coach (per l'immagine da condividere)
create or replace function public.my_coach_showcase() returns text
language sql stable security definer set search_path = public as $$
  select s.slug from public.showcase s where s.pro_id = coalesce(public.my_pro(), auth.uid()) and s.published
$$;
revoke execute on function public.my_coach_showcase() from public, anon;
grant execute on function public.my_coach_showcase() to authenticated;

-- foto della vetrina: bucket pubblico, ogni coach scrive solo nella sua cartella
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('showcase', 'showcase', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'objects' and policyname = 'vetrina: carica il coach') then
    create policy "vetrina: carica il coach" on storage.objects for insert to authenticated with check (bucket_id = 'showcase' and (storage.foldername(name))[1] = auth.uid()::text); end if;
  if not exists (select 1 from pg_policies where tablename = 'objects' and policyname = 'vetrina: aggiorna il coach') then
    create policy "vetrina: aggiorna il coach" on storage.objects for update to authenticated using (bucket_id = 'showcase' and (storage.foldername(name))[1] = auth.uid()::text); end if;
  if not exists (select 1 from pg_policies where tablename = 'objects' and policyname = 'vetrina: cancella il coach') then
    create policy "vetrina: cancella il coach" on storage.objects for delete to authenticated using (bucket_id = 'showcase' and (storage.foldername(name))[1] = auth.uid()::text); end if;
end $$;
