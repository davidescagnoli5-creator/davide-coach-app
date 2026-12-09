-- Step 32: clienti a gruppi, avatar scelto dal coach, colonne personalizzate, task assegnabili ai collaboratori, organigramma.
-- Nessun DROP di tabelle o colonne, si può rilanciare.

-- ---------- scheda cliente: avatar scelto dal coach e campi personalizzati ----------
alter table public.coach_clients add column if not exists av text not null default '';
alter table public.coach_clients add column if not exists fields jsonb not null default '{}'::jsonb;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'coach_clients_av_len') then
    alter table public.coach_clients add constraint coach_clients_av_len check (char_length(av) <= 300); end if;
end $$;

-- ---------- task: scadenza, nota, assegnazione a un collaboratore ----------
alter table public.client_tasks add column if not exists assignee_id uuid references public.profiles(id) on delete set null;
alter table public.client_tasks add column if not exists client_name text not null default '';
alter table public.client_tasks add column if not exists note text not null default '';
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'client_tasks_note_len') then
    alter table public.client_tasks add constraint client_tasks_note_len check (char_length(note) <= 1000 and char_length(client_name) <= 120); end if;
end $$;
create index if not exists client_tasks_assignee_idx on public.client_tasks (assignee_id) where assignee_id is not null;

-- il titolare assegna solo a sé o a un collaboratore del suo studio
create or replace function public.task_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.assignee_id is not null and new.assignee_id is distinct from new.pro_id
     and (tg_op = 'INSERT' or new.assignee_id is distinct from old.assignee_id)
     and not exists (select 1 from public.team_members t where t.owner_id = new.pro_id and t.member_id = new.assignee_id and t.status in ('active', 'paused')) then
    raise exception 'puoi assegnare un task solo a un tuo collaboratore';
  end if;
  return new;
end $$;
create or replace trigger task_guard before insert or update on public.client_tasks for each row execute function public.task_guard();

do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'client_tasks' and policyname = 'azioni: assegnate a me') then
    create policy "azioni: assegnate a me" on public.client_tasks for select to authenticated using (assignee_id = auth.uid()); end if;
end $$;

-- il collaboratore segna fatto/non fatto un task che gli è stato assegnato (solo quel campo)
create or replace function public.task_set_done(p_id bigint, p_done boolean) returns timestamptz
language plpgsql security definer set search_path = public as $$
declare v timestamptz := case when p_done then now() else null end;
begin
  update public.client_tasks set done_at = v where id = p_id and (pro_id = auth.uid() or assignee_id = auth.uid());
  if not found then raise exception 'task non trovato'; end if;
  return v;
end $$;
revoke execute on function public.task_set_done(bigint, boolean) from public, anon;
grant execute on function public.task_set_done(bigint, boolean) to authenticated;

-- ---------- organigramma ----------
create table if not exists public.org_charts (
  id bigint generated always as identity primary key,
  owner_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  name text not null default 'Il mio team' check (char_length(name) between 1 and 80),
  kind text not null default 'team' check (kind in ('team', 'azienda', 'gruppo')),
  view text not null default 'vert' check (char_length(view) <= 20),
  shared boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.org_nodes (
  id bigint generated always as identity primary key,
  chart_id bigint not null references public.org_charts(id) on delete cascade,
  owner_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  parent_id bigint references public.org_nodes(id) on delete set null,
  label text not null check (char_length(label) between 1 and 80),
  role text not null default '' check (char_length(role) <= 80),
  person_kind text not null default '' check (person_kind in ('', 'me', 'team', 'client')),
  person_id uuid references public.profiles(id) on delete set null,
  color text not null default '' check (char_length(color) <= 20),
  pos int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists org_charts_owner_idx on public.org_charts (owner_id);
create index if not exists org_nodes_chart_idx on public.org_nodes (chart_id);
alter table public.org_charts enable row level security;
alter table public.org_nodes enable row level security;

-- titolare dello studio di cui faccio parte (null se nessuno)
create or replace function public.my_team_owner() returns uuid
language sql stable security definer set search_path = public as
$$ select owner_id from public.team_members where member_id = auth.uid() and status = 'active' limit 1 $$;
revoke execute on function public.my_team_owner() from public, anon;
grant execute on function public.my_team_owner() to authenticated;

-- il nodo superiore deve stare nello stesso organigramma (funzione a parte: una policy non può leggere la sua tabella)
create or replace function public.org_parent_ok(p bigint, c bigint) returns boolean
language sql stable security definer set search_path = public as
$$ select p is null or exists (select 1 from public.org_nodes n where n.id = p and n.chart_id = c) $$;
revoke execute on function public.org_parent_ok(bigint, bigint) from public, anon;
grant execute on function public.org_parent_ok(bigint, bigint) to authenticated;

do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'org_charts' and policyname = 'organigramma: amministratore') then
    create policy "organigramma: amministratore" on public.org_charts for all to authenticated
      using (owner_id = auth.uid()) with check (owner_id = auth.uid()); end if;
  if not exists (select 1 from pg_policies where tablename = 'org_charts' and policyname = 'organigramma: lo vede il team') then
    create policy "organigramma: lo vede il team" on public.org_charts for select to authenticated
      using (shared and owner_id = public.my_team_owner()); end if;
  if not exists (select 1 from pg_policies where tablename = 'org_nodes' and policyname = 'nodi: amministratore') then
    create policy "nodi: amministratore" on public.org_nodes for all to authenticated
      using (owner_id = auth.uid())
      with check (owner_id = auth.uid() and exists (select 1 from public.org_charts c where c.id = chart_id and c.owner_id = auth.uid())
        and public.org_parent_ok(parent_id, chart_id)); end if;
  if not exists (select 1 from pg_policies where tablename = 'org_nodes' and policyname = 'nodi: li vede il team') then
    create policy "nodi: li vede il team" on public.org_nodes for select to authenticated
      using (owner_id = public.my_team_owner() and exists (select 1 from public.org_charts c where c.id = chart_id and c.shared)); end if;
end $$;
grant select, insert, update, delete on public.org_charts, public.org_nodes to authenticated;
