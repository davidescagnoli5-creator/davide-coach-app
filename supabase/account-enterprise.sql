-- Account professionista: singolo | enterprise (azienda). Richiesta Davide 2026-12-10.
-- Prezzi enterprise = PROPOSTA da confermare (listino modificabile dall'owner in price_list k='enterprise'):
--   canone azienda 149 €/mese (1.490 €/anno = 10 mesi su 12) + 19,90 €/mese per collaboratore attivo (199 €/anno).
-- Idempotente: si può eseguire più volte. Nessun dato esistente viene cancellato.

-- 1) tipo account e dati azienda sul profilo professionista
alter table public.profiles add column if not exists account_type text not null default 'singolo';
alter table public.profiles add column if not exists company_name text not null default '';
alter table public.profiles add column if not exists company_logo text not null default '';
alter table public.profiles add column if not exists company_desc text not null default '';
alter table public.profiles add column if not exists company_site text not null default '';
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_account_type_chk') then
    alter table public.profiles add constraint profiles_account_type_chk check (account_type in ('singolo', 'enterprise')); end if;
end $$;

-- visibilità del collaboratore nella vetrina aziendale (il titolare può nasconderlo)
alter table public.team_members add column if not exists show_in_showcase boolean not null default true;
grant update (show_in_showcase) on public.team_members to authenticated;

-- lead della vetrina: assegnazione al collaboratore (smistamento)
alter table public.showcase_leads add column if not exists assigned_to uuid references public.profiles(id) on delete set null;
alter table public.showcase_leads add column if not exists member_slug text not null default '';
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'showcase_leads' and policyname = 'contatti: assegnati a me') then
    create policy "contatti: assegnati a me" on public.showcase_leads for select to authenticated using (assigned_to = auth.uid()); end if;
  if not exists (select 1 from pg_policies where tablename = 'showcase_leads' and policyname = 'contatti: assegnati li segno') then
    create policy "contatti: assegnati li segno" on public.showcase_leads for update to authenticated using (assigned_to = auth.uid()) with check (assigned_to = auth.uid()); end if;
end $$;

-- 2) listino enterprise (proposta: canone azienda + posto collaboratore; annuale = 10 mesi su 12)
insert into public.price_list (k, v) values
 ('enterprise', '{"base_month":149,"base_year":1490,"seat_month":19.9,"seat_year":199,"features":["Vetrina aziendale con brand e pagina servizi","Schede dei professionisti del team","Recensioni Google dell''azienda aggregate","Lead assegnati all''azienda con smistamento ai collaboratori","Statistiche vetrina per azienda e per professionista","Assistente AI incluso","App con il logo dell''azienda inclusa"]}'::jsonb)
on conflict (k) do nothing;

-- collaboratori attivi di un'azienda (per il prezzo a posto)
create or replace function public.enterprise_seats(p uuid) returns int
language sql stable security definer set search_path = public as
$$ select count(*)::int from public.team_members where owner_id = p and status = 'active' $$;
revoke execute on function public.enterprise_seats(uuid) from public, anon, authenticated;

-- 3) prezzo mensile: enterprise = canone azienda + posti attivi (annuale: equivalente mensile)
create or replace function public.pro_monthly_price(p uuid) returns numeric
language plpgsql stable security definer set search_path = public as $$
declare s public.pro_subs; tiers jsonb; ex jsonb; ent jsonb; t jsonb; m numeric := 0; seats int; atype text; yearly boolean;
begin
  select * into s from public.pro_subs where pro_id = p; if s.pro_id is null then return 0; end if;
  if coalesce((select is_owner from public.profiles where id = p), false) then return 0; end if;
  select account_type into atype from public.profiles where id = p;
  select v into ex from public.price_list where k = 'extras';
  yearly := 'year' = any(coalesce(s.addons, '{}'));
  if atype = 'enterprise' then
    select v into ent from public.price_list where k = 'enterprise';
    seats := public.enterprise_seats(p);
    if yearly then
      m := coalesce((ent->>'base_year')::numeric, 1490) / 12.0 + seats * coalesce((ent->>'seat_year')::numeric, 199) / 12.0;
    else
      m := coalesce((ent->>'base_month')::numeric, 149) + seats * coalesce((ent->>'seat_month')::numeric, 19.9);
    end if;
    if s.featured_until is not null and s.featured_until > now() then m := m + coalesce((ex->>'featured')::numeric, 0); end if;
    return round(m, 2);
  end if;
  select v into tiers from public.price_list where k = 'tiers';
  select x into t from jsonb_array_elements(coalesce(tiers, '[]')) x where x->>'id' = s.tier limit 1;
  if t is null then return 0; end if;
  m := coalesce((case when cardinality(coalesce(s.modules, '{}')) >= 2 then t->>'both' else t->>'one' end)::numeric, 0);
  if 'ai' = any(coalesce(s.addons, '{}')) then m := m + coalesce((t->>'ai')::numeric, 0); end if;
  if coalesce((s.brand->>'on')::boolean, false) and not coalesce((t->>'brand')::boolean, false) then m := m + coalesce((ex->>'brand')::numeric, 0); end if;
  if s.featured_until is not null and s.featured_until > now() then m := m + coalesce((ex->>'featured')::numeric, 0); end if;
  select count(*) into seats from public.team_members where owner_id = p and status in ('active', 'invited') and billing = 'owner';
  m := m + seats * coalesce((ex->>'seat_owner')::numeric, 0);
  return m;
end $$;
revoke execute on function public.pro_monthly_price(uuid) from public, anon, authenticated;

-- AI: l'enterprise include l'assistente AI come il piano Team
create or replace function public.ai_plan_ok()
returns boolean language plpgsql stable security definer set search_path = public as $$
declare me public.profiles; pro uuid; adm text;
begin
  if auth.uid() is null then return false; end if;
  select * into me from public.profiles where id = auth.uid();
  if me.id is null then return false; end if;
  if coalesce(me.is_owner, false) then return true; end if;
  if me.role = 'client' and me.pro_id is null then
    return coalesce((public.client_effective(me.id)->>'ai')::boolean, false);
  end if;
  pro := case when me.role = 'pro' then me.id else me.pro_id end;
  if pro is null then return false; end if;
  if coalesce((select is_owner from public.profiles where id = pro), false) then return true; end if;
  select v into adm from public.push_cfg where k = 'admin_id';
  if adm is not null and (adm = pro::text or adm = me.id::text) then return true; end if;
  pro := coalesce((select owner_id from public.team_members t where t.member_id = pro and t.status = 'active' limit 1), pro);
  if coalesce((select is_owner from public.profiles where id = pro), false) then return true; end if;
  if adm is not null and adm = pro::text then return true; end if;
  return exists (select 1 from public.pro_subs s join public.profiles pp on pp.id = s.pro_id
                 where s.pro_id = pro and s.status = 'active'
                 and (s.current_end is null or s.current_end > now())
                 and (s.tier in ('pro', 'studio', 'team') or pp.account_type = 'enterprise' or 'ai' = any(coalesce(s.addons, '{}'))));
end $$;
revoke execute on function public.ai_plan_ok() from public, anon;
grant execute on function public.ai_plan_ok() to authenticated;

-- 4) scelta/cambio tipo account (onboarding e impostazioni); il cambio riflette subito la vetrina pubblica
create or replace function public.set_account_type(p_type text, p_company jsonb default '{}') returns jsonb
language plpgsql security definer set search_path = public as $$
declare me public.profiles;
begin
  select * into me from public.profiles where id = auth.uid();
  if me.id is null or me.role <> 'pro' then raise exception 'solo professionisti'; end if;
  if p_type not in ('singolo', 'enterprise') then raise exception 'tipo non valido'; end if;
  if p_type = 'enterprise' and length(trim(coalesce(p_company->>'name', me.company_name, ''))) < 2 then
    raise exception 'per l''account azienda serve il nome dell''azienda';
  end if;
  update public.profiles set
    account_type = p_type,
    company_name = left(trim(coalesce(p_company->>'name', company_name, '')), 80),
    company_logo = left(coalesce(p_company->>'logo', company_logo, ''), 200000),
    company_desc = left(trim(coalesce(p_company->>'desc', company_desc, '')), 2000),
    company_site = left(trim(coalesce(p_company->>'site', company_site, '')), 200)
  where id = me.id;
  return public.my_plan();
end $$;
revoke execute on function public.set_account_type(text, jsonb) from public, anon;
grant execute on function public.set_account_type(text, jsonb) to authenticated;

-- my_plan: espone tipo account, dati azienda e posti (base clienti-autonomi + enterprise)
create or replace function public.my_plan() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me public.profiles; pid uuid; s public.pro_subs; t public.team_members; own public.pro_subs; owner_name text; ncl int; isown boolean; eff jsonb; atype text; comp jsonb;
begin
  select * into me from public.profiles where id = auth.uid();
  if not found then return null; end if;
  pid := case when me.role = 'pro' then me.id else me.pro_id end;
  isown := coalesce(me.is_owner, false); -- SOLO il proprietario in persona: mai ereditato dal coach (blindatura Area Owner 2026-12-10)
  eff := case when me.role = 'client' then public.client_effective(me.id) else null end;
  if pid is null then return jsonb_build_object('role', me.role, 'owner', isown, 'modules', to_jsonb(array['training','nutrition']),
    'mode', eff->>'mode', 'cplan', eff->>'plan', 'cai', coalesce((eff->>'ai')::boolean, false), 'coach', null, 'csub', eff->'sub',
    'account_type', 'singolo', 'company', null); end if;
  select * into s from public.pro_subs where pro_id = pid;
  select * into t from public.team_members where member_id = pid and status = 'active' limit 1;
  if t.id is not null then
    select * into own from public.pro_subs where pro_id = t.owner_id;
    select name into owner_name from public.profiles where id = t.owner_id;
  end if;
  select count(*) into ncl from public.profiles where pro_id = pid and role = 'client';
  select coalesce(account_type, 'singolo'),
         case when coalesce(account_type, 'singolo') = 'enterprise'
              then jsonb_build_object('name', company_name, 'logo', company_logo, 'desc', company_desc, 'site', company_site,
                                      'seats', public.enterprise_seats(pid)) end
    into atype, comp from public.profiles where id = pid;
  return jsonb_build_object(
    'role', me.role, 'owner', isown,
    'code', (select code from public.profiles where id = pid),
    'modules', to_jsonb(public.pro_modules(pid)),
    'mode', eff->>'mode', 'cplan', eff->>'plan', 'cai', coalesce((eff->>'ai')::boolean, false),
    'coach', case when me.role = 'client' then jsonb_build_object('id', eff->>'coach_id', 'name', eff->>'coach_name') else null end,
    'csub', eff->'sub',
    'account_type', atype, 'company', comp,
    'brand', case when coalesce((own.brand->>'on')::boolean, (s.brand->>'on')::boolean, false)
                  then coalesce(case when t.id is not null then own.brand end, s.brand) else null end,
    'team', case when t.id is null then null else jsonb_build_object('owner', owner_name, 'billing', t.billing, 'id', t.id) end,
    'sub', case when me.role = 'pro' then jsonb_build_object('status', s.status, 'trial_end', s.trial_end, 'current_end', s.current_end,
             'tier', s.tier, 'addons', to_jsonb(s.addons), 'modules', to_jsonb(s.modules), 'modules_set', s.modules_set,
             'nut_decl', s.nut_decl, 'featured_until', s.featured_until, 'requested_at', s.requested_at, 'clients', ncl,
             'brand', s.brand, 'monthly', public.pro_monthly_price(pid)) else null end);
end $$;
revoke execute on function public.my_plan() from public, anon;
grant execute on function public.my_plan() to authenticated;

-- registrazione: il tipo account può arrivare dai metadati (account_type, company_name)
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare r text := coalesce(new.raw_user_meta_data->>'role','client');
        c text; p uuid; atype text := coalesce(new.raw_user_meta_data->>'account_type', 'singolo');
begin
  if r not in ('client','pro') then r := 'client'; end if;
  if atype not in ('singolo','enterprise') then atype := 'singolo'; end if;
  if r = 'pro' then
    loop
      c := upper(substr(md5(random()::text), 1, 6));
      exit when not exists (select 1 from public.profiles where code = c);
    end loop;
  else
    select id into p from public.profiles
      where role = 'pro' and code = upper(trim(coalesce(new.raw_user_meta_data->>'coach','')));
  end if;
  insert into public.profiles (id, role, name, code, pro_id, mode, account_type, company_name)
  values (new.id, r, coalesce(new.raw_user_meta_data->>'name',''), c, p, case when r = 'client' then case when p is null then 'solo' else 'coach' end end,
          case when r = 'pro' then atype else 'singolo' end,
          case when r = 'pro' and atype = 'enterprise' then left(trim(coalesce(new.raw_user_meta_data->>'company_name','')), 80) else '' end);
  if r = 'client' and p is not null then
    insert into public.coach_links (client_id, pro_id) values (new.id, p);
  end if;
  return new;
end $$;

-- 5) vetrina pubblica: singolo come ora; enterprise con brand azienda, team e stelle aggregate
create or replace function public.showcase_get(p_slug text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s public.showcase; pr public.profiles; team jsonb; stars jsonb;
begin
  select * into s from public.showcase where slug = lower(p_slug) and published; if not found then return null; end if;
  select * into pr from public.profiles where id = s.pro_id;
  update public.showcase set views = views + 1 where pro_id = s.pro_id;
  if coalesce(pr.account_type, 'singolo') <> 'enterprise' then
    return jsonb_build_object('slug', s.slug, 'name', pr.name, 'code', pr.code, 'data', s.data, 'updated_at', s.updated_at,
                              'account_type', 'singolo', 'company', null, 'team', '[]'::jsonb, 'stars', public.pro_stars(s.pro_id));
  end if;
  -- team: titolare + collaboratori attivi visibili; scheda personale se la loro vetrina è pubblicata
  select coalesce(jsonb_agg(x order by (x->>'owner')::boolean desc, x->>'name'), '[]') into team from (
    select jsonb_build_object('id', pr.id, 'name', pr.name, 'role', 'Titolare', 'owner', true,
      'photo', s.data->>'photo', 'slug', s.slug, 'specs', to_jsonb(public.pro_modules(pr.id)), 'stars', public.pro_stars(pr.id)) x
    union all
    select jsonb_build_object('id', mp.id, 'name', mp.name, 'role', coalesce(nullif(t.role_label, ''), 'Professionista'), 'owner', false,
      'photo', ms.data->>'photo', 'slug', case when ms.published then ms.slug end,
      'specs', to_jsonb(public.pro_modules(mp.id)), 'stars', public.pro_stars(mp.id)) x
    from public.team_members t
    join public.profiles mp on mp.id = t.member_id
    left join public.showcase ms on ms.pro_id = mp.id
    where t.owner_id = pr.id and t.status = 'active' and coalesce(t.show_in_showcase, true)
  ) q;
  -- stelle aggregate azienda (recensioni verificate di titolare + team)
  select case when sum(n) > 0 then jsonb_build_object('avg', round((sum(avg * n) / sum(n))::numeric, 1), 'n', sum(n)) end into stars from (
    select (public.pro_stars(pr.id)->>'avg')::numeric as avg, (public.pro_stars(pr.id)->>'n')::int as n
    union all
    select (public.pro_stars(t.member_id)->>'avg')::numeric, (public.pro_stars(t.member_id)->>'n')::int
    from public.team_members t where t.owner_id = pr.id and t.status = 'active' and coalesce(t.show_in_showcase, true)
  ) z where n is not null;
  return jsonb_build_object('slug', s.slug, 'name', pr.name, 'code', pr.code, 'data', s.data, 'updated_at', s.updated_at,
    'account_type', 'enterprise',
    'company', jsonb_build_object('name', pr.company_name, 'logo', pr.company_logo, 'desc', pr.company_desc, 'site', pr.company_site),
    'team', team, 'stars', stars);
end $$;
revoke execute on function public.showcase_get(text) from public;
grant execute on function public.showcase_get(text) to anon, authenticated;

-- lead dalla vetrina: all'azienda, con smistamento al collaboratore scelto (scheda team)
-- una sola firma con p_member facoltativo: le chiamate a 4 argomenti delle pagine in cache restano valide
drop function if exists public.showcase_lead(text, text, text, text);
create or replace function public.showcase_lead(p_slug text, p_name text, p_contact text, p_msg text, p_member text default null) returns boolean
language plpgsql security definer set search_path = public as $$
declare pid uuid; mid uuid; mslug text;
begin
  select pro_id into pid from public.showcase where slug = lower(p_slug) and published and coalesce((data->>'leads')::boolean, true); if pid is null then return false; end if;
  if length(trim(coalesce(p_name, ''))) < 2 or length(trim(coalesce(p_contact, ''))) < 5 then return false; end if;
  if (select count(*) from public.showcase_leads where pro_id = pid and created_at > now() - interval '1 hour') >= 30 then return false; end if;
  if p_member is not null and trim(p_member) <> '' then
    select t.member_id, ms.slug into mid, mslug
    from public.team_members t join public.showcase ms on ms.pro_id = t.member_id
    where t.owner_id = pid and t.status = 'active' and coalesce(t.show_in_showcase, true)
      and (ms.slug = lower(trim(p_member)) or t.member_id::text = trim(p_member)) limit 1;
    if mid = pid then mid := null; end if;
  end if;
  insert into public.showcase_leads (pro_id, name, contact, msg, assigned_to, member_slug)
  values (pid, left(trim(p_name), 80), left(trim(p_contact), 120), left(trim(coalesce(p_msg, '')), 1000), mid, coalesce(mslug, ''));
  return true;
end $$;
revoke execute on function public.showcase_lead(text, text, text, text, text) from public;
grant execute on function public.showcase_lead(text, text, text, text, text) to anon, authenticated;

-- smistamento: il titolare assegna (o riassegna) un lead a un collaboratore attivo, o a sé
create or replace function public.lead_assign(p_lead bigint, p_member uuid default null) returns void
language plpgsql security definer set search_path = public as $$
declare l public.showcase_leads;
begin
  select * into l from public.showcase_leads where id = p_lead;
  if l.id is null or l.pro_id <> auth.uid() then raise exception 'lead non tuo'; end if;
  if p_member is not null and p_member <> auth.uid() and not exists (
    select 1 from public.team_members where owner_id = auth.uid() and member_id = p_member and status = 'active') then
    raise exception 'collaboratore non attivo';
  end if;
  update public.showcase_leads set assigned_to = case when p_member = auth.uid() then null else p_member end,
    member_slug = coalesce((select slug from public.showcase where pro_id = p_member), member_slug)
  where id = p_lead;
end $$;
revoke execute on function public.lead_assign(bigint, uuid) from public, anon;
grant execute on function public.lead_assign(bigint, uuid) to authenticated;

-- team_list: aggiunge visibilità in vetrina, scheda personale pubblicata e stelle del collaboratore
create or replace function public.team_list() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'name', coalesce(nullif(t.name, ''), p.name, ''), 'email', t.email, 'role_label', t.role_label,
    'billing', t.billing, 'modules', t.modules, 'status', t.status, 'code', t.code, 'member_id', t.member_id, 'accepted_at', t.accepted_at, 'created_at', t.created_at,
    'show_in_showcase', coalesce(t.show_in_showcase, true),
    'slug', (select ms.slug from public.showcase ms where ms.pro_id = t.member_id and ms.published),
    'photo', (select ms.data->>'photo' from public.showcase ms where ms.pro_id = t.member_id),
    'stars', case when t.member_id is not null then public.pro_stars(t.member_id) end,
    'clients', (select count(*) from public.profiles c where c.pro_id = t.member_id and c.role = 'client'),
    'client_list', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name) order by c.name), '[]') from public.profiles c where c.pro_id = t.member_id and c.role = 'client'))
    order by t.created_at), '[]')
  from public.team_members t left join public.profiles p on p.id = t.member_id
  where t.owner_id = auth.uid() and t.status <> 'removed'
$$;
revoke execute on function public.team_list() from public, anon;
grant execute on function public.team_list() to authenticated;

-- statistiche vetrina: azienda e per professionista (visite, lead, lead assegnati)
create or replace function public.showcase_stats() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me public.profiles; s public.showcase;
begin
  select * into me from public.profiles where id = auth.uid();
  if me.id is null or me.role <> 'pro' then raise exception 'solo professionisti'; end if;
  select * into s from public.showcase where pro_id = me.id;
  return jsonb_build_object(
    'account_type', coalesce(me.account_type, 'singolo'),
    'views', coalesce(s.views, 0),
    'leads_total', (select count(*) from public.showcase_leads where pro_id = me.id),
    'leads_new', (select count(*) from public.showcase_leads where pro_id = me.id and not seen),
    'leads_30d', (select count(*) from public.showcase_leads where pro_id = me.id and created_at > now() - interval '30 days'),
    'team', (select coalesce(jsonb_agg(x order by (x->>'owner')::boolean desc, x->>'name'), '[]') from (
      select jsonb_build_object('id', me.id, 'name', me.name, 'owner', true, 'views', coalesce(s.views, 0),
        'leads', (select count(*) from public.showcase_leads where pro_id = me.id and assigned_to is null)) x
      union all
      select jsonb_build_object('id', mp.id, 'name', mp.name, 'owner', false, 'views', coalesce(ms.views, 0),
        'leads', (select count(*) from public.showcase_leads where pro_id = me.id and assigned_to = mp.id)) x
      from public.team_members t join public.profiles mp on mp.id = t.member_id
      left join public.showcase ms on ms.pro_id = mp.id
      where t.owner_id = me.id and t.status = 'active'
    ) q));
end $$;
revoke execute on function public.showcase_stats() from public, anon;
grant execute on function public.showcase_stats() to authenticated;

-- elenco pubblico: le aziende compaiono con brand azienda
create or replace function public.coach_directory(p_city text default null, p_spec text default null) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x order by (x->>'featured')::boolean desc, x->>'views' desc), '[]') from (
    select jsonb_build_object('slug', sh.slug, 'name', p.name, 'title', sh.data->>'title', 'tagline', sh.data->>'tagline', 'photo', sh.data->>'photo',
      'city', coalesce(sh.data->>'city', ''), 'online', coalesce((sh.data->>'online')::boolean, false),
      'specs', to_jsonb(public.pro_modules(p.id)), 'featured', coalesce(s.featured_until > now(), false), 'stars', public.pro_stars(p.id), 'views', lpad(sh.views::text, 10, '0'),
      'account_type', coalesce(p.account_type, 'singolo'),
      'company', case when coalesce(p.account_type, 'singolo') = 'enterprise'
                      then jsonb_build_object('name', p.company_name, 'logo', p.company_logo) end) x
    from public.showcase sh join public.profiles p on p.id = sh.pro_id left join public.pro_subs s on s.pro_id = sh.pro_id
    where sh.published and coalesce((sh.data->>'listed')::boolean, true)
      and (p_city is null or p_city = '' or lower(sh.data->>'city') = lower(trim(p_city)) or (lower(trim(p_city)) = 'online' and coalesce((sh.data->>'online')::boolean, false)))
      and (p_spec is null or p_spec = '' or p_spec = any(public.pro_modules(p.id)))
  ) q
$$;
revoke execute on function public.coach_directory(text, text) from public;
grant execute on function public.coach_directory(text, text) to anon, authenticated;

-- 6) Area Owner: tipo account, collaboratori, MRR singoli vs enterprise (base clienti-autonomi)
create or replace function public.owner_users() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_owner() then raise exception 'solo owner'; end if;
  return jsonb_build_object(
    'pros', (select coalesce(jsonb_agg(x order by x->>'created_at' desc), '[]') from (
      select jsonb_build_object('id', p.id, 'name', p.name, 'email', u.email, 'created_at', p.created_at, 'last_sign_in_at', u.last_sign_in_at,
        'owner', coalesce(p.is_owner, false), 'status', s.status, 'tier', s.tier, 'modules', to_jsonb(s.modules), 'addons', to_jsonb(s.addons),
        'trial_end', s.trial_end, 'current_end', s.current_end, 'featured_until', s.featured_until, 'requested_at', s.requested_at,
        'monthly', public.pro_monthly_price(p.id), 'code', p.code,
        'account_type', coalesce(p.account_type, 'singolo'), 'company_name', p.company_name,
        'seats', public.enterprise_seats(p.id),
        'clients', (select count(*) from public.profiles c where c.pro_id = p.id and c.role = 'client'),
        'team_of', (select o.name from public.team_members t join public.profiles o on o.id = t.owner_id where t.member_id = p.id and t.status = 'active' limit 1)) x
      from public.profiles p left join public.pro_subs s on s.pro_id = p.id left join auth.users u on u.id = p.id where p.role = 'pro') q),
    'clients', (select coalesce(jsonb_agg(x order by x->>'created_at' desc), '[]') from (
      select jsonb_build_object('id', p.id, 'name', p.name, 'email', u.email, 'created_at', p.created_at, 'last_sign_in_at', u.last_sign_in_at,
        'pro_id', p.pro_id, 'pro_name', (select name from public.profiles where id = p.pro_id),
        'mode', (public.client_effective(p.id)->>'mode'), 'cplan', (public.client_effective(p.id)->>'plan'),
        'csub', (select jsonb_build_object('plan', cs.plan, 'status', cs.status, 'period', cs.period, 'trial_end', cs.trial_end, 'current_end', cs.current_end, 'grace_until', cs.grace_until, 'requested_at', cs.requested_at)
                 from public.client_app_subs cs where cs.client_id = p.id),
        'links', (select count(*) from public.coach_links l where l.client_id = p.id),
        'sub', (select jsonb_build_object('name', cs.name, 'price', cs.price, 'period', cs.period, 'status', cs.status, 'end_date', cs.end_date)
                from public.client_subs cs where cs.client_id = p.id order by (cs.status = 'active') desc, cs.created_at desc limit 1)) x
      from public.profiles p left join auth.users u on u.id = p.id where p.role = 'client') q2));
end $$;
revoke execute on function public.owner_users() from public, anon;
grant execute on function public.owner_users() to authenticated;

create or replace function public.owner_billing(p_days int default 30) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare d int := greatest(1, least(coalesce(p_days, 30), 400)); t0 timestamptz := now() - make_interval(days => d); t1 timestamptz := now() - make_interval(days => 2 * d);
  pmrr numeric; cmrr numeric; emrr numeric; smrr numeric;
begin
  if not public.is_owner() then raise exception 'solo owner'; end if;
  select coalesce(sum(public.pro_monthly_price(s.pro_id)), 0) into pmrr from public.pro_subs s where s.status = 'active' and (s.current_end is null or s.current_end > now());
  select coalesce(sum(public.pro_monthly_price(s.pro_id)), 0) into emrr
    from public.pro_subs s join public.profiles pp on pp.id = s.pro_id
    where s.status = 'active' and (s.current_end is null or s.current_end > now()) and coalesce(pp.account_type, 'singolo') = 'enterprise';
  smrr := pmrr - emrr;
  -- MRR clienti: solo autonomi paganti (esclusi i clienti con coach attivo: accesso incluso)
  select coalesce(sum(case when cs.period = 'anno' then public.client_price(cs.plan, 'anno') / 12.0 else public.client_price(cs.plan, 'mese') end), 0) into cmrr
    from public.client_app_subs cs
    join public.profiles cp on cp.id = cs.client_id
    where cs.status = 'active' and (cs.current_end is null or cs.current_end > now())
      and not (cp.pro_id is not null and exists (select 1 from public.coach_links l where l.client_id = cs.client_id and l.status = 'active'));
  return jsonb_build_object(
    'days', d, 'at', now(),
    'mrr', pmrr + cmrr, 'mrr_pros', pmrr, 'mrr_clients', cmrr,
    'mrr_singoli', smrr, 'mrr_enterprise', emrr,
    'enterprise', jsonb_build_object(
      'accounts', (select count(*) from public.profiles where role = 'pro' and coalesce(account_type, 'singolo') = 'enterprise'),
      'active', (select count(*) from public.pro_subs s join public.profiles pp on pp.id = s.pro_id
                 where s.status = 'active' and (s.current_end is null or s.current_end > now()) and coalesce(pp.account_type, 'singolo') = 'enterprise'),
      'collaborators', (select count(*) from public.team_members t join public.profiles pp on pp.id = t.owner_id
                        where t.status = 'active' and coalesce(pp.account_type, 'singolo') = 'enterprise'),
      'mrr', emrr),
    'active_subs', (select count(*) from public.pro_subs s where s.status = 'active' and (s.current_end is null or s.current_end > now()) and not coalesce((select is_owner from public.profiles where id = s.pro_id), false)),
    'trial_subs', (select count(*) from public.pro_subs where status = 'trial'),
    'by_tier', (select coalesce(jsonb_agg(x order by x->>'n' desc), '[]') from (
      select jsonb_build_object('tier', s.tier, 'n', count(*), 'mrr', coalesce(sum(public.pro_monthly_price(s.pro_id)), 0)) x
      from public.pro_subs s where s.status = 'active' and (s.current_end is null or s.current_end > now()) group by s.tier) q),
    'clients', jsonb_build_object(
      'with_coach', (select count(*) from public.profiles where role = 'client' and pro_id is not null),
      'solo', (select count(*) from public.profiles where role = 'client' and pro_id is null),
      'coach_included', (select count(*) from public.client_app_subs cs join public.profiles cp on cp.id = cs.client_id
        where cs.status = 'active' and (cs.current_end is null or cs.current_end > now())
          and cp.pro_id is not null and exists (select 1 from public.coach_links l where l.client_id = cs.client_id and l.status = 'active')),
      'by_plan', (select coalesce(jsonb_agg(x order by x->>'plan'), '[]') from (
        select jsonb_build_object('plan', cs.plan, 'n', count(*), 'trial', count(*) filter (where cs.status = 'trial'),
          'mrr', coalesce(sum(case when cs.status = 'active' then (case when cs.period = 'anno' then public.client_price(cs.plan, 'anno') / 12.0 else public.client_price(cs.plan, 'mese') end) else 0 end), 0)) x
        from public.client_app_subs cs
        join public.profiles cp on cp.id = cs.client_id
        where cs.status in ('trial', 'active') and (cs.current_end is null or cs.current_end > now())
          and not (cp.pro_id is not null and exists (select 1 from public.coach_links l where l.client_id = cs.client_id and l.status = 'active'))
        group by cs.plan) q3),
      'pending', (select count(*) from public.client_app_subs where status = 'pending'),
      'grace', (select count(*) from public.client_app_subs where grace_until > now() and status not in ('trial', 'active'))),
    'revenue', (select coalesce(sum(amount_cents), 0) / 100.0 from public.payments where status = 'paid' and paid_at >= t0),
    'revenue_prev', (select coalesce(sum(amount_cents), 0) / 100.0 from public.payments where status = 'paid' and paid_at >= t1 and paid_at < t0),
    'new_pros', (select count(*) from public.profiles where role = 'pro' and created_at >= t0),
    'new_clients', (select count(*) from public.profiles where role = 'client' and created_at >= t0),
    'churn', (select count(*) from public.pro_subs where status in ('expired', 'canceled') and updated_at >= t0),
    'expiring_7d', (select count(*) from public.pro_subs where status in ('trial', 'active') and coalesce(current_end, trial_end) between now() and now() + interval '7 days'),
    'payments', (select coalesce(jsonb_agg(x order by x->>'paid_at' desc), '[]') from (
      select jsonb_build_object('id', pay.id, 'kind', pay.kind, 'pro_name', (select name from public.profiles where id = coalesce(pay.client_id, pay.pro_id)), 'amount', pay.amount_cents / 100.0,
        'currency', pay.currency, 'status', pay.status, 'source', pay.source, 'paid_at', pay.paid_at, 'note', pay.note) x
      from public.payments pay order by pay.paid_at desc limit 20) q2),
    'client_packages', jsonb_build_object(
      'active', (select count(*) from public.client_subs where lower(btrim(status)) = 'active'),
      'monthly_equiv', (select coalesce(sum(price * case lower(btrim(period)) when 'mese' then 1 when 'trimestre' then 1.0/3 when 'semestre' then 1.0/6 when 'anno' then 1.0/12 else 0 end), 0)
                        from public.client_subs where lower(btrim(status)) = 'active' and price is not null),
      'one_time_n', (select count(*) from public.client_subs where lower(btrim(status)) = 'active' and lower(btrim(period)) = 'una tantum'),
      'one_time_total', (select coalesce(sum(price), 0) from public.client_subs where lower(btrim(status)) = 'active' and lower(btrim(period)) = 'una tantum' and price is not null),
      'pending', (select count(*) from public.client_subs where lower(btrim(status)) = 'pending'),
      'paused', (select count(*) from public.client_subs where lower(btrim(status)) = 'paused')));
end $$;
revoke execute on function public.owner_billing(int) from public, anon;
grant execute on function public.owner_billing(int) to authenticated;

notify pgrst, 'reload schema';

-- verifica finale
select (select count(*) from public.profiles where role = 'pro' and coalesce(account_type, 'singolo') = 'singolo') as professionisti_singoli,
       (select count(*) from public.profiles where role = 'pro' and account_type = 'enterprise') as account_enterprise,
       (select count(*) from public.team_members where status = 'active') as collaboratori_attivi,
       (select v->>'base_month' from public.price_list where k = 'enterprise') as canone_azienda_mese,
       (select v->>'seat_month' from public.price_list where k = 'enterprise') as prezzo_posto_mese;
