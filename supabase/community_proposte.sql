-- Step 43: i clienti propongono nuovi spazi nella community del loro coach. Nessun DROP, si può rilanciare.
-- Il cliente manda nome, icona, descrizione, scopo e dove metterlo (una community che vede, o una community nuova).
-- Il coach riceve la notifica push e decide: approva così com'è (lo spazio nasce come l'ha previsto il cliente),
-- approva con modifiche (cambia i campi e lo spazio si attiva subito) oppure rifiuta con un motivo.
-- Il cliente riceve la notifica dell'esito. Vale per tutti i professionisti. Da eseguire dopo gli step 19 e 34.

create table if not exists public.com_space_requests (
  id bigint generated always as identity primary key,
  pro_id uuid not null references public.profiles(id) on delete cascade,
  client_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  parent_id bigint references public.com_spaces(id) on delete set null,
  name text not null check (char_length(name) between 1 and 80),
  icon text not null default '💬' check (char_length(icon) <= 8),
  descr text not null default '' check (char_length(descr) <= 500),
  purpose text not null default '' check (char_length(purpose) <= 1000),
  status text not null default 'pending' check (status in ('pending', 'approved', 'approved_edit', 'rejected')),
  reply text not null default '' check (char_length(reply) <= 600),
  space_id bigint references public.com_spaces(id) on delete set null,
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  updated_at timestamptz not null default now()
);
create index if not exists com_space_requests_pro_idx on public.com_space_requests (pro_id, status);
create index if not exists com_space_requests_client_idx on public.com_space_requests (client_id);
alter table public.com_space_requests enable row level security;
grant select, insert, delete on public.com_space_requests to authenticated;

-- il cliente può proporre? community attiva, non bloccato, al massimo 3 proposte in attesa, la community scelta la vede davvero
create or replace function public.space_req_ok(par bigint) returns boolean language sql stable security definer set search_path = public as $$
  select public.my_pro() is not null and public.community_on() and not public.com_banned()
    and (select count(*) from public.com_space_requests r where r.client_id = auth.uid() and r.status = 'pending') < 3
    and (par is null or exists (select 1 from public.com_spaces s where s.id = par and s.pro_id = public.my_pro() and public.space_see(s.id)));
$$;

-- decisione del coach, tutta insieme: crea lo spazio (se approvato) e aggiorna la proposta
create or replace function public.space_req_decide(rid bigint, act text, p_name text default null, p_icon text default null, p_descr text default null,
  p_parent bigint default null, p_mode text default 'open', p_reply text default '') returns bigint
language plpgsql security definer set search_path = public as $$
declare r public.com_space_requests; par bigint; nm text; ic text; ds text; sid bigint; lvl int := 0; x bigint;
begin
  select * into r from public.com_space_requests where id = rid for update;
  if r.id is null or r.pro_id <> auth.uid() then raise exception 'proposta non trovata'; end if;
  if r.status <> 'pending' then raise exception 'proposta già decisa'; end if;
  if act = 'reject' then
    update public.com_space_requests set status = 'rejected', reply = left(coalesce(p_reply, ''), 600), decided_at = now(), updated_at = now() where id = rid;
    return null;
  end if;
  if act not in ('approve', 'approve_edit') then raise exception 'azione non valida'; end if;
  if act = 'approve' then par := r.parent_id; nm := r.name; ic := r.icon; ds := r.descr;
  else par := p_parent; nm := btrim(coalesce(p_name, '')); ic := coalesce(nullif(btrim(coalesce(p_icon, '')), ''), '💬'); ds := btrim(coalesce(p_descr, ''));
  end if;
  if nm = '' then raise exception 'manca il nome'; end if;
  if par is not null then
    if not exists (select 1 from public.com_spaces where id = par and pro_id = auth.uid()) then raise exception 'community non valida'; end if;
    x := par; while x is not null and lvl < 10 loop select parent_id into x from public.com_spaces where id = x; if x is not null then lvl := lvl + 1; end if; end loop;
    if lvl >= 2 then raise exception 'troppi livelli: al massimo community, spazio, sottospazio'; end if;
  end if;
  insert into public.com_spaces (pro_id, parent_id, name, icon, descr, audience, mode, comments, visible, sort)
  values (auth.uid(), par, left(nm, 80), left(ic, 8), left(ds, 500), 'all', case when p_mode = 'read' then 'read' else 'open' end, true, true,
    coalesce((select max(sort) + 1 from public.com_spaces where pro_id = auth.uid()), 0))
  returning id into sid;
  update public.com_space_requests set status = case when act = 'approve' then 'approved' else 'approved_edit' end, space_id = sid,
    reply = left(coalesce(p_reply, ''), 600), decided_at = now(), updated_at = now() where id = rid;
  return sid;
end $$;
do $$ declare f text; begin
  foreach f in array array['space_req_ok(bigint)', 'space_req_decide(bigint, text, text, text, text, bigint, text, text)'] loop
    execute 'revoke execute on function public.' || f || ' from public, anon'; execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
end $$;

do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'com_space_requests' and policyname = 'proposte: coach') then
    create policy "proposte: coach" on public.com_space_requests for select to authenticated using (pro_id = auth.uid()); end if;
  if not exists (select 1 from pg_policies where tablename = 'com_space_requests' and policyname = 'proposte: coach elimina') then
    create policy "proposte: coach elimina" on public.com_space_requests for delete to authenticated using (pro_id = auth.uid() and status <> 'pending'); end if;
  if not exists (select 1 from pg_policies where tablename = 'com_space_requests' and policyname = 'proposte: le mie') then
    create policy "proposte: le mie" on public.com_space_requests for select to authenticated using (client_id = auth.uid()); end if;
  if not exists (select 1 from pg_policies where tablename = 'com_space_requests' and policyname = 'proposte: propongo') then
    create policy "proposte: propongo" on public.com_space_requests for insert to authenticated
      with check (client_id = auth.uid() and pro_id = public.my_pro() and status = 'pending' and reply = '' and space_id is null and decided_at is null
        and public.space_req_ok(parent_id)); end if;
  if not exists (select 1 from pg_policies where tablename = 'com_space_requests' and policyname = 'proposte: ritiro') then
    create policy "proposte: ritiro" on public.com_space_requests for delete to authenticated using (client_id = auth.uid() and status = 'pending'); end if;
end $$;

-- notifiche push: nuova proposta → coach; esito → cliente (Edge Function push, tabella com_space_requests)
create or replace trigger push_com_space_requests after insert or update of status on public.com_space_requests for each row execute function public.push_event();
do $$ begin alter publication supabase_realtime add table public.com_space_requests; exception when duplicate_object then null; when undefined_object then null; end $$;

select 'ok' as step43,
  (select count(*) from pg_policies where tablename = 'com_space_requests') as regole,
  (select count(*) from pg_trigger where tgname = 'push_com_space_requests') as trigger_push;
