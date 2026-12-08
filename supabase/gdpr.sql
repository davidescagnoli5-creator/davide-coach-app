-- Step 26 · GDPR: registro dei consensi, stato consensi, export dei dati, registro privacy (cancellazioni).
-- Solo aggiunte: nessuna cancellazione di tabelle, policy o dati. Si può rieseguire.

-- 1) Registro consensi: una riga per ogni scelta (dato, revocato). Non si modifica e non si cancella:
--    è la prova di quando e su quale versione dell'informativa l'utente ha scelto.
create table if not exists public.consents (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('privacy','age18','health','ai','avatar','dpa','marketing')),
  granted boolean not null,
  version text not null,
  source text not null default 'app',
  ua text,
  created_at timestamptz not null default now()
);
create index if not exists consents_user_kind on public.consents(user_id, kind, created_at desc);
alter table public.consents enable row level security;

do $p$ begin if not exists (select 1 from pg_policies where schemaname='public' and policyname='consensi: leggo i miei') then
  create policy "consensi: leggo i miei" on public.consents for select using (user_id = auth.uid());
end if; end $p$;
do $p$ begin if not exists (select 1 from pg_policies where schemaname='public' and policyname='consensi: il coach legge quelli dei suoi clienti') then
  create policy "consensi: il coach legge quelli dei suoi clienti" on public.consents for select
  using (exists (select 1 from public.profiles p where p.id = consents.user_id and p.pro_id = auth.uid()));
end if; end $p$;
do $p$ begin if not exists (select 1 from pg_policies where schemaname='public' and policyname='consensi: registro i miei') then
  create policy "consensi: registro i miei" on public.consents for insert with check (user_id = auth.uid());
end if; end $p$;
-- nessuna policy di update/delete: le righe restano come prova

-- 2) Stato attuale (ultima scelta per tipo) di un utente: se stesso, il suo coach o un admin.
create or replace function public.consent_state(p_user uuid default null)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_object_agg(kind, jsonb_build_object('granted', granted, 'version', version, 'at', created_at)), '{}'::jsonb)
  from (
    select distinct on (c.kind) c.kind, c.granted, c.version, c.created_at
    from public.consents c
    where c.user_id = coalesce(p_user, auth.uid())
      and (coalesce(p_user, auth.uid()) = auth.uid()
           or exists (select 1 from public.profiles p where p.id = coalesce(p_user, auth.uid()) and p.pro_id = auth.uid())
           or public.is_admin())
    order by c.kind, c.created_at desc
  ) s;
$$;
grant execute on function public.consent_state(uuid) to authenticated;

-- 3) Il trattamento con AI dei dati di un cliente è permesso? (consenso 'ai' attivo e 'health' attivo)
--    Lo chiamano le funzioni del server con il token di chi fa la richiesta (cliente stesso o suo coach).
-- 3b) AI solo per i piani a pagamento (scelta di Davide, 8/12): attiva per l'amministratore e i suoi clienti,
--     per i professionisti con abbonamento attivo e AI nel piano (Pro, Studio, Team o modulo AI su Start) e per i loro clienti.
--     Prova gratuita, piano Gratis o abbonamento scaduto: AI spenta. Un collaboratore usa il piano del titolare.
create or replace function public.ai_plan_ok()
returns boolean language plpgsql stable security definer set search_path = public as $$
declare me public.profiles; pro uuid; adm text;
begin
  if auth.uid() is null then return false; end if;
  select * into me from public.profiles where id = auth.uid();
  if me.id is null then return false; end if;
  pro := case when me.role = 'pro' then me.id else me.pro_id end;
  if pro is null then return false; end if;
  select v into adm from public.push_cfg where k = 'admin_id';
  if adm is not null and (adm = pro::text or adm = me.id::text) then return true; end if;
  pro := coalesce((select owner_id from public.team_members t where t.member_id = pro and t.status = 'active' limit 1), pro);
  if adm is not null and adm = pro::text then return true; end if;
  return exists (select 1 from public.pro_subs s where s.pro_id = pro and s.status = 'active'
                 and (s.current_end is null or s.current_end > now())
                 and (s.tier in ('pro', 'studio', 'team') or 'ai' = any(coalesce(s.addons, '{}'))));
end $$;
revoke execute on function public.ai_plan_ok() from public, anon;
grant execute on function public.ai_plan_ok() to authenticated;

create or replace function public.ai_allowed(p_client uuid default null)
returns boolean language sql stable security definer set search_path = public as $$
  select case
    when coalesce(p_client, auth.uid()) is null then false
    when coalesce(p_client, auth.uid()) <> auth.uid()
         and not exists (select 1 from public.profiles p where p.id = p_client and p.pro_id = auth.uid())
         and not public.is_admin() then false
    else coalesce((select granted from public.consents where user_id = coalesce(p_client, auth.uid()) and kind = 'ai' order by created_at desc limit 1), false)
     and coalesce((select granted from public.consents where user_id = coalesce(p_client, auth.uid()) and kind = 'health' order by created_at desc limit 1), false)
     and public.ai_plan_ok()
  end;
$$;
grant execute on function public.ai_allowed(uuid) to authenticated;

-- 5) Registro privacy (accountability): export e cancellazioni, senza dati personali (solo hash dell'id).
create table if not exists public.privacy_log (
  id bigint generated always as identity primary key,
  user_hash text not null,
  event text not null check (event in ('export','delete_request','deleted','consent_withdrawn')),
  note text,
  created_at timestamptz not null default now()
);
alter table public.privacy_log enable row level security;
do $p$ begin if not exists (select 1 from pg_policies where schemaname='public' and policyname='privacy_log: admin legge') then
  create policy "privacy_log: admin legge" on public.privacy_log for select using (public.is_admin());
end if; end $p$;

-- 4) Export dei miei dati (art. 15 e 20): tutte le righe che mi riguardano, in JSON.
--    Cerca in ogni tabella di public le colonne che indicano la persona (client_id, user_id, author, sender, owner, id per profiles).
--    Esclude i segreti (token di accesso, chiavi push, collegamenti Google).
create or replace function public.my_export()
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  r record;
  out jsonb := jsonb_build_object('generato_il', now(), 'utente', uid);
  part jsonb;
  skip text[] := array['first_access_tokens','gcal_links','push_cfg','push_log','exlib_admin','cp_import'];
  hide text[] := array['token','endpoint','p256dh','auth','import_url','refresh_token','access_token'];
begin
  if uid is null then raise exception 'accesso richiesto'; end if;
  out := out || jsonb_build_object('account', (select jsonb_build_object('email', email, 'creato_il', created_at, 'ultimo_accesso', last_sign_in_at) from auth.users where id = uid));
  for r in
    select c.table_name, string_agg(format('%I = $1', c.column_name), ' or ') cond
    from information_schema.columns c
    join information_schema.tables t on t.table_schema = c.table_schema and t.table_name = c.table_name and t.table_type = 'BASE TABLE'
    where c.table_schema = 'public'
      and (c.column_name in ('client_id','user_id','author','sender','owner') or (c.table_name = 'profiles' and c.column_name = 'id'))
      and c.data_type = 'uuid'
      and not (c.table_name = any(skip))
    group by c.table_name
  loop
    execute format('select coalesce(jsonb_agg(to_jsonb(x) - $2), ''[]''::jsonb) from public.%I x where %s', r.table_name, r.cond)
      into part using uid, hide;
    if jsonb_array_length(part) > 0 then out := out || jsonb_build_object(r.table_name, part); end if;
  end loop;
  insert into public.privacy_log(user_hash, event) values (encode(sha256(convert_to(uid::text, 'UTF8')), 'hex'), 'export');
  return out;
end;
$$;

grant execute on function public.my_export() to authenticated;
revoke execute on function public.my_export() from anon;
