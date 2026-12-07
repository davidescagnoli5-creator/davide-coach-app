-- Step 21: storico dei piani (alimentare, integrazione, schede) e catalogo integratori del coach.
-- Ogni salvataggio di meal_plans / supp_plans / workouts lascia una copia in plan_history:
-- il coach riapre e ripristina qualsiasi versione. Sicuro da rieseguire.

create table if not exists public.plan_history (
  id bigint generated always as identity primary key,
  client_id uuid not null,
  pro_id uuid,
  kind text not null check (kind in ('meal', 'supp', 'workout')),
  ref_id bigint,
  name text,
  plan jsonb not null,
  created_at timestamptz not null default now()
);
create index if not exists plan_history_c on public.plan_history (client_id, kind, created_at desc);
alter table public.plan_history enable row level security;

do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'plan_history' and policyname = 'storico: coach legge') then
    create policy "storico: coach legge" on public.plan_history for select
      using (pro_id = auth.uid() or exists (select 1 from public.profiles p where p.id = plan_history.client_id and p.pro_id = auth.uid()));
  end if;
  if not exists (select 1 from pg_policies where tablename = 'plan_history' and policyname = 'storico: coach elimina') then
    create policy "storico: coach elimina" on public.plan_history for delete using (pro_id = auth.uid());
  end if;
end $$;

create or replace function public.plan_snap() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  k text := tg_argv[0];
  cid uuid; pid uuid; last jsonb; snap jsonb; nm text; rid bigint;
begin
  if tg_op = 'DELETE' then cid := old.client_id; pid := old.pro_id; else cid := new.client_id; pid := new.pro_id; end if;
  if cid is null then return null; end if;
  if k = 'workout' then
    if tg_op = 'DELETE' then
      rid := old.id; nm := old.name;
      snap := jsonb_build_object('name', old.name, 'note', old.note, 'items', old.items, 'weeks', old.weeks, 'start_date', old.start_date, 'archived', old.archived, 'deleted', true);
    else
      rid := new.id; nm := new.name;
      snap := jsonb_build_object('name', new.name, 'note', new.note, 'items', new.items, 'weeks', new.weeks, 'start_date', new.start_date, 'archived', new.archived);
    end if;
  else
    if tg_op = 'DELETE' then snap := old.plan || '{"deleted":true}'; else snap := new.plan; end if;
    nm := snap ->> 'name';
  end if;
  -- niente doppioni: se è uguale all'ultima copia non salvo
  select h.plan into last from public.plan_history h
    where h.client_id = cid and h.kind = k and h.ref_id is not distinct from rid order by h.id desc limit 1;
  if last is not distinct from snap then return null; end if;
  insert into public.plan_history (client_id, pro_id, kind, ref_id, name, plan) values (cid, pid, k, rid, nm, snap);
  return null;
end $$;

drop trigger if exists plan_snap_meal on public.meal_plans;
create trigger plan_snap_meal after insert or update or delete on public.meal_plans for each row execute function public.plan_snap('meal');
drop trigger if exists plan_snap_supp on public.supp_plans;
create trigger plan_snap_supp after insert or update or delete on public.supp_plans for each row execute function public.plan_snap('supp');
drop trigger if exists plan_snap_wk on public.workouts;
create trigger plan_snap_wk after insert or update or delete on public.workouts for each row execute function public.plan_snap('workout');

-- prima copia di quello che c'è già
insert into public.plan_history (client_id, pro_id, kind, name, plan, created_at)
  select m.client_id, m.pro_id, 'meal', m.plan ->> 'name', m.plan, coalesce(m.updated_at, now()) from public.meal_plans m
  where m.client_id is not null and not exists (select 1 from public.plan_history h where h.client_id = m.client_id and h.kind = 'meal');
insert into public.plan_history (client_id, pro_id, kind, name, plan, created_at)
  select s.client_id, s.pro_id, 'supp', s.plan ->> 'name', s.plan, coalesce(s.updated_at, now()) from public.supp_plans s
  where s.client_id is not null and not exists (select 1 from public.plan_history h where h.client_id = s.client_id and h.kind = 'supp');
insert into public.plan_history (client_id, pro_id, kind, ref_id, name, plan, created_at)
  select w.client_id, w.pro_id, 'workout', w.id, w.name,
    jsonb_build_object('name', w.name, 'note', w.note, 'items', w.items, 'weeks', w.weeks, 'start_date', w.start_date, 'archived', w.archived), coalesce(w.updated_at, w.created_at, now())
  from public.workouts w
  where w.client_id is not null and not exists (select 1 from public.plan_history h where h.kind = 'workout' and h.ref_id = w.id);

-- catalogo integratori del coach (nome, marca, link al prodotto, foto)
create table if not exists public.supp_catalog (
  id bigint generated always as identity primary key,
  owner uuid not null default auth.uid(),
  name text not null,
  brand text,
  link text,
  img text,
  dose text,
  timing text,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists supp_catalog_u on public.supp_catalog (owner, lower(name), coalesce(lower(brand), ''));
alter table public.supp_catalog enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'supp_catalog' and policyname = 'catalogo: proprietario') then
    create policy "catalogo: proprietario" on public.supp_catalog for all using (owner = auth.uid()) with check (owner = auth.uid());
  end if;
end $$;

-- riempio il catalogo con gli integratori già usati nei protocolli (con il link, se c'era)
insert into public.supp_catalog (owner, name, brand, link, dose, timing)
  select distinct on (s.pro_id, lower(trim(i ->> 'name')), coalesce(lower(b.brand), ''))
    s.pro_id, trim(i ->> 'name'), b.brand, l.link, nullif(i ->> 'dose', ''), nullif(i ->> 'timing', '')
  from public.supp_plans s
  cross join lateral jsonb_array_elements(coalesce(s.plan -> 'items', '[]')) i
  cross join lateral (select coalesce(nullif(i ->> 'link', ''), substring(coalesce(i ->> 'why', '') from 'https?://[^\s"<>]+')) as link) l
  cross join lateral (select coalesce(nullif(i ->> 'brand', ''), case
      when l.link ilike '%prozis.%' then 'Prozis' when l.link ilike '%myprotein.%' then 'MyProtein'
      when l.link ilike '%yamamotonutrition.%' then 'Yamamoto' when l.link ilike '%foodspring.%' then 'Foodspring' end) as brand) b
  where s.pro_id is not null and coalesce(trim(i ->> 'name'), '') <> ''
  order by s.pro_id, lower(trim(i ->> 'name')), coalesce(lower(b.brand), ''), (l.link is null), s.updated_at desc
on conflict do nothing;
