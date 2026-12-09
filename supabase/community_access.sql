-- Step 34: più community per coach e spazi riservati. Nessun DROP, si può rilanciare.
-- Ogni spazio principale (senza "Dentro a") è una community a sé, con i suoi spazi e sottospazi.
-- Uno spazio o un'intera community può essere "riservato": chi non ha accesso vede titolo e anteprima,
-- non i post né i commenti, e può sbloccarlo a scelta del coach: pagando (link di pagamento del coach,
-- poi il coach conferma) oppure chiedendo l'accesso (il coach approva). Accesso automatico a chi ha
-- un pacchetto attivo tra quelli scelti (client_subs + sub_offers).

alter table public.com_spaces add column if not exists lock_preview boolean not null default false;
alter table public.com_spaces add column if not exists unlock text not null default 'none';
alter table public.com_spaces add column if not exists price numeric(10,2);
alter table public.com_spaces add column if not exists pay_url text not null default '';
alter table public.com_spaces add column if not exists contact text not null default '';
alter table public.com_spaces add column if not exists teaser text not null default '';
alter table public.com_spaces add column if not exists offers bigint[] not null default '{}';
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'com_spaces_unlock_chk') then
    alter table public.com_spaces add constraint com_spaces_unlock_chk check (unlock in ('none', 'pay', 'request')); end if;
  if not exists (select 1 from pg_constraint where conname = 'com_spaces_texts_chk') then
    alter table public.com_spaces add constraint com_spaces_texts_chk check (char_length(pay_url) <= 500 and char_length(contact) <= 300 and char_length(teaser) <= 1000); end if;
end $$;

-- accessi concessi o chiesti a uno spazio riservato
create table if not exists public.com_access (
  id bigint generated always as identity primary key,
  space_id bigint not null references public.com_spaces(id) on delete cascade,
  client_id uuid not null references public.profiles(id) on delete cascade,
  pro_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null default 'request' check (kind in ('pay', 'request', 'manual')),
  status text not null default 'pending' check (status in ('pending', 'active', 'rejected')),
  note text not null default '' check (char_length(note) <= 1000),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  unique (space_id, client_id)
);
create index if not exists com_access_pro_idx on public.com_access (pro_id, status);
alter table public.com_access enable row level security;
grant select, insert, update, delete on public.com_access to authenticated;

-- la catena spazio → genitori, scritta in modo da valere anche con le colonne nuove
create or replace function public.space_chain(sid bigint) returns setof public.com_spaces language sql stable security definer set search_path = public as $$
  with recursive ch as (select s.id, s.parent_id, 0 as d from public.com_spaces s where s.id = sid
    union all select p.id, p.parent_id, ch.d + 1 from public.com_spaces p join ch on p.id = ch.parent_id where ch.d < 10)
  select s.* from public.com_spaces s where s.id in (select id from ch);
$$;
-- il cliente ha accesso a questo singolo spazio? (scelto dal coach, sbloccato, oppure incluso in un suo pacchetto attivo)
create or replace function public.space_access(sid bigint) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.com_spaces c where c.id = sid and (c.pro_id = auth.uid()
    or c.audience = 'all' or (c.audience = 'groups' and public.in_groups(c.groups)) or (c.audience = 'clients' and auth.uid() = any (c.clients))
    or exists (select 1 from public.com_access a where a.space_id = c.id and a.client_id = auth.uid() and a.status = 'active')
    or (coalesce(array_length(c.offers, 1), 0) > 0 and exists (select 1 from public.client_subs u where u.client_id = auth.uid() and u.pro_id = c.pro_id
        and u.status = 'active' and u.offer_id = any (c.offers) and (u.end_date is null or u.end_date >= current_date)))));
$$;
create or replace function public.space_see(sid bigint) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.com_spaces s where s.id = sid and s.pro_id = auth.uid())
    or (exists (select 1 from public.com_spaces s where s.id = sid and s.pro_id = public.my_pro()) and public.community_on()
        and not exists (select 1 from public.space_chain(sid) c where not c.visible or not public.space_access(c.id)));
$$;
-- lo vede almeno come anteprima bloccata?
create or replace function public.space_peek(sid bigint) returns boolean language sql stable security definer set search_path = public as $$
  select public.space_see(sid)
    or (exists (select 1 from public.com_spaces s where s.id = sid and s.pro_id = public.my_pro()) and public.community_on()
        and not exists (select 1 from public.space_chain(sid) c where not c.visible or not (c.lock_preview or public.space_access(c.id))));
$$;
-- lo spazio da sbloccare: il più esterno della catena a cui manca l'accesso
create or replace function public.space_lock(sid bigint) returns bigint language sql stable security definer set search_path = public as $$
  with recursive ch as (select s.id, s.parent_id, 0 as d from public.com_spaces s where s.id = sid
    union all select p.id, p.parent_id, ch.d + 1 from public.com_spaces p join ch on p.id = ch.parent_id where ch.d < 10)
  select id from ch where not public.space_access(id) order by d desc limit 1;
$$;

-- spazi per il cliente: quelli aperti e quelli riservati in anteprima, con come sbloccarli
create or replace function public.my_spaces2() returns table (id bigint, parent_id bigint, name text, icon text, descr text, mode text, comments boolean, sort int,
  can_write boolean, can_comment boolean, locked boolean, lock_id bigint, teaser text, unlock text, price numeric, pay_url text, contact text, offer_names text[], my_req text, req_kind text)
language sql stable security definer set search_path = public as $$
  select s.id, s.parent_id, s.name, s.icon, s.descr, s.mode, s.comments, s.sort,
    v.see and public.space_write(s.id), v.see and public.space_comment(s.id), not v.see, case when v.see then null else public.space_lock(s.id) end,
    s.teaser, s.unlock, s.price, s.pay_url, s.contact,
    array(select o.name from public.sub_offers o where o.id = any (s.offers) and o.active order by o.pos, o.id),
    (select a.status from public.com_access a where a.space_id = s.id and a.client_id = auth.uid()),
    (select a.kind from public.com_access a where a.space_id = s.id and a.client_id = auth.uid())
  from public.com_spaces s cross join lateral (select public.space_see(s.id) as see) v
  where s.pro_id = coalesce(public.my_pro(), auth.uid()) and public.space_peek(s.id) order by s.sort, s.id;
$$;
-- il cliente può chiedere l'accesso a questo spazio? (riservato in anteprima, con pagamento o richiesta, e lui non ce l'ha)
create or replace function public.space_can_ask(sid bigint) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.com_spaces s where s.id = sid and s.pro_id = public.my_pro() and s.lock_preview and s.unlock <> 'none')
    and public.space_peek(sid) and not public.space_access(sid);
$$;
do $$ declare f text; begin
  foreach f in array array['space_chain(bigint)', 'space_access(bigint)', 'space_see(bigint)', 'space_peek(bigint)', 'space_lock(bigint)', 'space_can_ask(bigint)', 'my_spaces2()'] loop
    execute 'revoke execute on function public.' || f || ' from public, anon'; execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
end $$;

-- regole di com_access: il coach gestisce quelle dei suoi spazi; il cliente chiede, vede e annulla le sue (non si attiva da solo)
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'com_access' and policyname = 'accessi: coach') then
    create policy "accessi: coach" on public.com_access for all to authenticated using (pro_id = auth.uid())
      with check (pro_id = auth.uid() and exists (select 1 from public.com_spaces s where s.id = space_id and s.pro_id = auth.uid()) and public.is_my_client(client_id)); end if;
  if not exists (select 1 from pg_policies where tablename = 'com_access' and policyname = 'accessi: le mie') then
    create policy "accessi: le mie" on public.com_access for select to authenticated using (client_id = auth.uid()); end if;
  if not exists (select 1 from pg_policies where tablename = 'com_access' and policyname = 'accessi: chiedo') then
    create policy "accessi: chiedo" on public.com_access for insert to authenticated
      with check (client_id = auth.uid() and status = 'pending' and kind in ('pay', 'request') and pro_id = public.my_pro()
        and public.space_can_ask(space_id)); end if;
  if not exists (select 1 from pg_policies where tablename = 'com_access' and policyname = 'accessi: annullo') then
    create policy "accessi: annullo" on public.com_access for delete to authenticated using (client_id = auth.uid() and status <> 'active'); end if;
end $$;
do $$ begin alter publication supabase_realtime add table public.com_access; exception when duplicate_object then null; when undefined_object then null; end $$;
