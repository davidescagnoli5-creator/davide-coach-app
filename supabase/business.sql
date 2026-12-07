-- Step 24: listino a moduli, collaboratori, logo del coach, elenco pubblico "Trova il tuo coach" con In evidenza.
-- Nessun DROP. Si può eseguire più volte.

-- ---------- listino (lo modifica l'admin dall'app) ----------
create table if not exists public.price_list (
  k text primary key,
  v jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.price_list enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'price_list' and policyname = 'listino: tutti leggono') then
    create policy "listino: tutti leggono" on public.price_list for select to anon, authenticated using (true); end if;
  if not exists (select 1 from pg_policies where tablename = 'price_list' and policyname = 'listino: admin modifica') then
    create policy "listino: admin modifica" on public.price_list for all to authenticated using (public.is_admin()) with check (public.is_admin()); end if;
end $$;
grant select on public.price_list to anon, authenticated;
grant insert, update, delete on public.price_list to authenticated;

insert into public.price_list (k, v) values
 ('tiers', '[
   {"id":"free","name":"Gratis","clients":5,"one":0,"both":null,"ai":null,"seats":0,"auto":false},
   {"id":"start","name":"Start","clients":20,"one":17.9,"both":28.9,"ai":9.9,"seats":0,"auto":false},
   {"id":"pro","name":"Pro","clients":60,"one":34.9,"both":55.9,"ai":0,"seats":1,"auto":true},
   {"id":"studio","name":"Studio","clients":150,"one":59.9,"both":95.9,"ai":0,"seats":3,"auto":true},
   {"id":"team","name":"Team","clients":300,"one":89.9,"both":143.9,"ai":0,"seats":10,"auto":true,"brand":true}]'::jsonb),
 ('extras', '{"seat_owner":9.9,"seat_self":12.9,"seat_self_clients":20,"brand":14.9,"store":49.9,"store_setup":290,"featured":19.9,"launch":49,"year_months":10}'::jsonb)
on conflict (k) do nothing;

-- ---------- piano del professionista: moduli, fascia, extra, logo ----------
alter table public.pro_subs add column if not exists modules text[] not null default '{training,nutrition}';
alter table public.pro_subs add column if not exists modules_set boolean not null default false;
alter table public.pro_subs add column if not exists tier text not null default 'start';
alter table public.pro_subs add column if not exists addons text[] not null default '{}';
alter table public.pro_subs add column if not exists nut_decl jsonb;
alter table public.pro_subs add column if not exists brand jsonb not null default '{}';
alter table public.pro_subs add column if not exists featured_until timestamptz;
alter table public.pro_subs add column if not exists requested_at timestamptz;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'pro_subs_modules_chk') then
    alter table public.pro_subs add constraint pro_subs_modules_chk check (modules <@ array['training','nutrition']::text[] and cardinality(modules) >= 1); end if;
end $$;

-- ---------- collaboratori ----------
create table if not exists public.team_members (
  id bigint generated always as identity primary key,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  member_id uuid references public.profiles(id) on delete cascade,
  name text not null default '' check (char_length(name) <= 80),
  email text not null default '' check (char_length(email) <= 120),
  role_label text not null default '' check (char_length(role_label) <= 60),
  billing text not null default 'owner' check (billing in ('owner', 'self')),
  modules text[] check (modules is null or modules <@ array['training','nutrition']::text[]),
  status text not null default 'invited' check (status in ('invited', 'active', 'paused', 'removed')),
  code text not null unique default upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8)),
  created_at timestamptz not null default now(),
  accepted_at timestamptz
);
create index if not exists team_members_owner_idx on public.team_members (owner_id);
create unique index if not exists team_members_one_team on public.team_members (member_id) where member_id is not null and status in ('active', 'paused');
alter table public.team_members enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'team_members' and policyname = 'collaboratori: il titolare') then
    create policy "collaboratori: il titolare" on public.team_members for all to authenticated
      using (owner_id = auth.uid()) with check (owner_id = auth.uid() and (member_id is null or member_id <> auth.uid())); end if;
  if not exists (select 1 from pg_policies where tablename = 'team_members' and policyname = 'collaboratori: il mio posto') then
    create policy "collaboratori: il mio posto" on public.team_members for select to authenticated using (member_id = auth.uid()); end if;
end $$;
-- il titolare non può assegnarsi un collaboratore a mano: member_id lo scrive solo team_accept
revoke insert, update on public.team_members from authenticated;
grant select, delete on public.team_members to authenticated;
grant insert (owner_id, name, email, role_label, billing, modules) on public.team_members to authenticated;
grant update (name, email, role_label, billing, modules, status) on public.team_members to authenticated;

-- stati ammessi: invitato -> rimosso; attivo <-> in pausa; attivo/in pausa -> rimosso; da rimosso non si torna
create or replace function public.team_guard() returns trigger language plpgsql set search_path = public as $$
begin
  if new.status is distinct from old.status and current_user = 'authenticated' then
    if old.status = 'removed'
       or (old.status = 'invited' and new.status <> 'removed')
       or (old.status in ('active', 'paused') and new.status not in ('active', 'paused', 'removed')) then
      raise exception 'cambio di stato non ammesso';
    end if;
  end if;
  return new;
end $$;
create or replace trigger team_guard before update on public.team_members for each row execute function public.team_guard();

-- studio di cui faccio parte (attivo), null se nessuno
create or replace function public.my_team() returns public.team_members
language sql stable security definer set search_path = public as
$$ select * from public.team_members where member_id = auth.uid() and status = 'active' limit 1 $$;

-- moduli effettivi di un professionista (security definer: lo usa anche il cliente per il suo coach)
create or replace function public.pro_modules(p uuid) returns text[]
language sql stable security definer set search_path = public as $$
  select coalesce(
    (select case when t.modules is null then s.modules
                 else array(select unnest(s.modules) intersect select unnest(t.modules)) end
       from public.team_members t join public.pro_subs s on s.pro_id = t.owner_id
      where t.member_id = p and t.status = 'active' limit 1),
    (select modules from public.pro_subs where pro_id = p),
    array['training','nutrition']::text[])
$$;
revoke execute on function public.pro_modules(uuid) from public, anon;

-- tutto quello che serve all'app per accendere e spegnere le sezioni
create or replace function public.my_plan() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me public.profiles; pid uuid; s public.pro_subs; t public.team_members; own public.pro_subs; owner_name text; ncl int;
begin
  select * into me from public.profiles where id = auth.uid();
  if not found then return null; end if;
  pid := case when me.role = 'pro' then me.id else me.pro_id end;
  if pid is null then return jsonb_build_object('role', me.role, 'modules', to_jsonb(array['training','nutrition'])); end if;
  select * into s from public.pro_subs where pro_id = pid;
  select * into t from public.team_members where member_id = pid and status = 'active' limit 1;
  if t.id is not null then
    select * into own from public.pro_subs where pro_id = t.owner_id;
    select name into owner_name from public.profiles where id = t.owner_id;
  end if;
  select count(*) into ncl from public.profiles where pro_id = pid and role = 'client';
  return jsonb_build_object(
    'role', me.role,
    'code', (select code from public.profiles where id = pid),
    'modules', to_jsonb(public.pro_modules(pid)),
    'brand', case when coalesce((own.brand->>'on')::boolean, (s.brand->>'on')::boolean, false)
                  then coalesce(case when t.id is not null then own.brand end, s.brand) else null end,
    'team', case when t.id is null then null else jsonb_build_object('owner', owner_name, 'billing', t.billing, 'id', t.id) end,
    'sub', case when me.role = 'pro' then jsonb_build_object('status', s.status, 'trial_end', s.trial_end, 'current_end', s.current_end,
             'tier', s.tier, 'addons', to_jsonb(s.addons), 'modules', to_jsonb(s.modules), 'modules_set', s.modules_set,
             'nut_decl', s.nut_decl, 'featured_until', s.featured_until, 'requested_at', s.requested_at, 'clients', ncl,
             'brand', s.brand) else null end);
end $$;
revoke execute on function public.my_plan() from public, anon;
grant execute on function public.my_plan() to authenticated;

-- il professionista sceglie moduli, fascia ed extra (richiesta: l'admin attiva il pagamento)
create or replace function public.set_my_plan(p_modules text[], p_tier text, p_addons text[], p_decl jsonb default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare ok_tiers text[];
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and role = 'pro') then raise exception 'solo professionisti'; end if;
  if p_modules is null or cardinality(p_modules) = 0 or not (p_modules <@ array['training','nutrition']::text[]) then raise exception 'scegli almeno un modulo'; end if;
  if 'nutrition' = any(p_modules) and (p_decl is null or coalesce(p_decl->>'kind', '') = '') then
    if not exists (select 1 from public.pro_subs where pro_id = auth.uid() and nut_decl is not null) then raise exception 'per la nutrizione serve la dichiarazione'; end if;
  end if;
  select array_agg(x->>'id') into ok_tiers from public.price_list, jsonb_array_elements(v) x where k = 'tiers';
  if p_tier is null or not (p_tier = any(coalesce(ok_tiers, array['start']))) then raise exception 'fascia non valida'; end if;
  if p_tier = 'free' and cardinality(p_modules) > 1 then raise exception 'il piano gratis ha un solo modulo'; end if;
  insert into public.pro_subs (pro_id) values (auth.uid()) on conflict (pro_id) do nothing;
  update public.pro_subs set modules = p_modules, modules_set = true, tier = p_tier,
    addons = coalesce((select array_agg(a) from unnest(coalesce(p_addons, '{}')) a where a in ('ai', 'brand', 'featured', 'launch', 'year')), '{}'),
    nut_decl = case when p_decl is not null and coalesce(p_decl->>'kind', '') <> '' then p_decl || jsonb_build_object('at', now()) else nut_decl end,
    requested_at = now(), updated_at = now()
  where pro_id = auth.uid();
  return public.my_plan();
end $$;
revoke execute on function public.set_my_plan(text[], text, text[], jsonb) from public, anon;
grant execute on function public.set_my_plan(text[], text, text[], jsonb) to authenticated;

-- logo, nome e colore dell'app per i clienti del coach (e dei suoi collaboratori)
create or replace function public.set_my_brand(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare b jsonb;
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and role = 'pro') then raise exception 'solo professionisti'; end if;
  if length(coalesce(p->>'logo', '')) > 200000 then raise exception 'logo troppo grande'; end if;
  if coalesce(p->>'logo', '') <> '' and p->>'logo' !~ '^data:image/(png|jpeg|webp);base64,' then raise exception 'formato logo non valido'; end if;
  if coalesce(p->>'color', '') <> '' and p->>'color' !~ '^#[0-9a-fA-F]{6}$' then raise exception 'colore non valido'; end if;
  b := jsonb_build_object('on', coalesce((p->>'on')::boolean, false), 'name', left(coalesce(p->>'name', ''), 40),
                          'logo', coalesce(p->>'logo', ''), 'color', coalesce(p->>'color', ''));
  insert into public.pro_subs (pro_id) values (auth.uid()) on conflict (pro_id) do nothing;
  update public.pro_subs set brand = b, updated_at = now() where pro_id = auth.uid();
  return b;
end $$;
revoke execute on function public.set_my_brand(jsonb) from public, anon;
grant execute on function public.set_my_brand(jsonb) to authenticated;

-- logo pubblico per icona e manifest dell'app installata (solo se il coach l'ha acceso)
create or replace function public.brand_public(p_code text) returns jsonb
language sql stable security definer set search_path = public as $$
  select case when (s.brand->>'on')::boolean then jsonb_build_object('name', s.brand->>'name', 'logo', s.brand->>'logo', 'color', s.brand->>'color') end
    from public.profiles p join public.pro_subs s on s.pro_id = coalesce((select owner_id from public.team_members t where t.member_id = p.id and t.status = 'active' limit 1), p.id)
   where p.role = 'pro' and p.code = upper(trim(p_code)) limit 1
$$;
revoke execute on function public.brand_public(text) from public;
grant execute on function public.brand_public(text) to anon, authenticated;

-- il collaboratore entra nello studio con il codice di invito
create or replace function public.team_accept(p_code text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare t public.team_members;
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and role = 'pro') then raise exception 'entra con un account da professionista'; end if;
  select * into t from public.team_members where code = upper(trim(p_code)) and status = 'invited' for update;
  if not found then raise exception 'codice non valido o già usato'; end if;
  if t.owner_id = auth.uid() then raise exception 'è un invito del tuo studio'; end if;
  if exists (select 1 from public.team_members where member_id = auth.uid() and status in ('active', 'paused')) then raise exception 'fai già parte di uno studio'; end if;
  update public.team_members set member_id = auth.uid(), status = 'active', accepted_at = now() where id = t.id;
  return jsonb_build_object('owner', (select name from public.profiles where id = t.owner_id), 'billing', t.billing);
end $$;
revoke execute on function public.team_accept(text) from public, anon;
grant execute on function public.team_accept(text) to authenticated;

-- il collaboratore lascia lo studio
create or replace function public.team_leave() returns void
language sql security definer set search_path = public as
$$ update public.team_members set status = 'removed' where member_id = auth.uid() and status in ('active', 'paused') $$;
revoke execute on function public.team_leave() from public, anon;
grant execute on function public.team_leave() to authenticated;

-- elenco collaboratori per il titolare, con il numero di clienti di ognuno
create or replace function public.team_list() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'name', coalesce(nullif(t.name, ''), p.name, ''), 'email', t.email, 'role_label', t.role_label,
    'billing', t.billing, 'modules', t.modules, 'status', t.status, 'code', t.code, 'member_id', t.member_id, 'accepted_at', t.accepted_at, 'created_at', t.created_at,
    'clients', (select count(*) from public.profiles c where c.pro_id = t.member_id and c.role = 'client'),
    'client_list', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name) order by c.name), '[]') from public.profiles c where c.pro_id = t.member_id and c.role = 'client'))
    order by t.created_at), '[]')
  from public.team_members t left join public.profiles p on p.id = t.member_id
  where t.owner_id = auth.uid() and t.status <> 'removed'
$$;
revoke execute on function public.team_list() from public, anon;
grant execute on function public.team_list() to authenticated;

-- il titolare sposta un cliente a un collaboratore attivo, o lo riprende
create or replace function public.team_move_client(p_client uuid, p_to uuid) returns void
language plpgsql security definer set search_path = public as $$
declare cur uuid;
begin
  select pro_id into cur from public.profiles where id = p_client and role = 'client';
  if cur is null then raise exception 'cliente non trovato'; end if;
  if not (cur = auth.uid() or exists (select 1 from public.team_members where owner_id = auth.uid() and member_id = cur and status in ('active', 'paused'))) then
    raise exception 'non è un cliente del tuo studio'; end if;
  if not (p_to = auth.uid() or exists (select 1 from public.team_members where owner_id = auth.uid() and member_id = p_to and status = 'active')) then
    raise exception 'collaboratore non attivo'; end if;
  update public.profiles set pro_id = p_to where id = p_client;
end $$;
revoke execute on function public.team_move_client(uuid, uuid) from public, anon;
grant execute on function public.team_move_client(uuid, uuid) to authenticated;

-- ---------- elenco pubblico "Trova il tuo coach" ----------
-- media stelle dalle recensioni verificate (tabella coach_reviews del lavoro competitor; se non c'è ancora restituisce null)
create or replace function public.pro_stars(p uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r jsonb;
begin
  if to_regclass('public.coach_reviews') is null then return null; end if;
  execute 'select jsonb_build_object(''avg'', round(avg(stars)::numeric, 1), ''n'', count(*)) from public.coach_reviews where pro_id = $1 and coalesce(public, true)' into r using p;
  return case when (r->>'n')::int > 0 then r end;
end $$;
revoke execute on function public.pro_stars(uuid) from public, anon, authenticated;

create or replace function public.coach_directory(p_city text default null, p_spec text default null) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x order by (x->>'featured')::boolean desc, x->>'views' desc), '[]') from (
    select jsonb_build_object('slug', sh.slug, 'name', p.name, 'title', sh.data->>'title', 'tagline', sh.data->>'tagline', 'photo', sh.data->>'photo',
      'city', coalesce(sh.data->>'city', ''), 'online', coalesce((sh.data->>'online')::boolean, false),
      'specs', to_jsonb(public.pro_modules(p.id)), 'featured', coalesce(s.featured_until > now(), false), 'stars', public.pro_stars(p.id), 'views', lpad(sh.views::text, 10, '0')) x
    from public.showcase sh join public.profiles p on p.id = sh.pro_id left join public.pro_subs s on s.pro_id = sh.pro_id
    where sh.published and coalesce((sh.data->>'listed')::boolean, true)
      and (p_city is null or p_city = '' or lower(sh.data->>'city') = lower(trim(p_city)) or (lower(trim(p_city)) = 'online' and coalesce((sh.data->>'online')::boolean, false)))
      and (p_spec is null or p_spec = '' or p_spec = any(public.pro_modules(p.id)))
  ) q
$$;
revoke execute on function public.coach_directory(text, text) from public;
grant execute on function public.coach_directory(text, text) to anon, authenticated;

-- ---------- admin (Davide): professionisti, attivazioni, In evidenza ----------
create or replace function public.admin_pros() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'solo admin'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'email', u.email, 'status', s.status, 'trial_end', s.trial_end, 'current_end', s.current_end,
      'tier', s.tier, 'modules', s.modules, 'addons', s.addons, 'featured_until', s.featured_until, 'requested_at', s.requested_at, 'nut_decl', s.nut_decl,
      'clients', (select count(*) from public.profiles c where c.pro_id = p.id and c.role = 'client'),
      'seats', (select count(*) from public.team_members t where t.owner_id = p.id and t.status in ('active', 'invited')),
      'team_of', (select o.name from public.team_members t join public.profiles o on o.id = t.owner_id where t.member_id = p.id and t.status = 'active' limit 1))
      order by s.requested_at desc nulls last, p.created_at desc), '[]')
    from public.profiles p left join public.pro_subs s on s.pro_id = p.id left join auth.users u on u.id = p.id where p.role = 'pro');
end $$;
revoke execute on function public.admin_pros() from public, anon;
grant execute on function public.admin_pros() to authenticated;

create or replace function public.admin_set_pro(p_pro uuid, p_action text, p_days int default 30) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'solo admin'; end if;
  if p_days is null or p_days < 1 or p_days > 400 then raise exception 'giorni non validi'; end if;
  insert into public.pro_subs (pro_id) values (p_pro) on conflict (pro_id) do nothing;
  if p_action = 'activate' then
    update public.pro_subs set status = 'active', current_end = greatest(coalesce(current_end, now()), now()) + make_interval(days => p_days), updated_at = now() where pro_id = p_pro;
  elsif p_action = 'feature' then
    update public.pro_subs set featured_until = greatest(coalesce(featured_until, now()), now()) + make_interval(days => p_days), updated_at = now() where pro_id = p_pro;
  elsif p_action = 'unfeature' then
    update public.pro_subs set featured_until = null, updated_at = now() where pro_id = p_pro;
  elsif p_action = 'expire' then
    update public.pro_subs set status = 'expired', updated_at = now() where pro_id = p_pro;
  else raise exception 'azione non valida'; end if;
end $$;
revoke execute on function public.admin_set_pro(uuid, text, int) from public, anon;
grant execute on function public.admin_set_pro(uuid, text, int) to authenticated;

-- i professionisti già registrati restano con entrambi i moduli e non vedono la scelta iniziale
update public.pro_subs set modules_set = true where modules_set = false and pro_id in (select id from public.profiles where role = 'pro' and created_at < now());
