-- Step 52: mini notifiche (accessi, uscite, sezioni aperte, dispositivi) dei clienti, visibili al loro professionista.
-- Nessun DROP: si può rieseguire senza perdere dati.
create table if not exists public.mini_events (
  id bigserial primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  pro_id uuid,
  kind text not null check (kind in ('in', 'out', 'sec', 'dev', 'install', 'push')),
  at timestamptz not null default now(),
  meta jsonb not null default '{}'::jsonb
);
create index if not exists mini_events_pro_at on public.mini_events (pro_id, at desc);
create index if not exists mini_events_user_at on public.mini_events (user_id, at desc);
alter table public.mini_events enable row level security;

-- il professionista lo mette il database (dal profilo del cliente), non il telefono; ogni tanto pulisce gli eventi oltre 90 giorni
create or replace function public.mini_events_fill() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.user_id := auth.uid();
  new.at := now();
  select pro_id into new.pro_id from public.profiles where id = new.user_id;
  if new.pro_id is null then return null; end if; -- chi non ha un professionista non registra nulla
  if random() < 0.01 then delete from public.mini_events where at < now() - interval '90 days'; end if;
  return new;
end $$;
do $$ begin
  if not exists (select 1 from pg_trigger where tgname = 'mini_events_fill_t') then
    create trigger mini_events_fill_t before insert on public.mini_events for each row execute function public.mini_events_fill();
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'mini_events' and policyname = 'mini_ins') then
    create policy mini_ins on public.mini_events for insert to authenticated with check (user_id = (select auth.uid()));
  end if;
  if not exists (select 1 from pg_policies where tablename = 'mini_events' and policyname = 'mini_sel') then
    create policy mini_sel on public.mini_events for select to authenticated using (user_id = (select auth.uid()) or pro_id = (select auth.uid()) or public.ai_is_pro_of(user_id));
  end if;
  -- il cliente può togliere solo la sua uscita appena registrata (app messa in secondo piano per pochi secondi)
  if not exists (select 1 from pg_policies where tablename = 'mini_events' and policyname = 'mini_del') then
    create policy mini_del on public.mini_events for delete to authenticated using (user_id = (select auth.uid()) and kind = 'out' and at > now() - interval '10 minutes');
  end if;
end $$;
grant select, insert, delete on public.mini_events to authenticated;
grant usage on sequence public.mini_events_id_seq to authenticated;

-- in tempo reale per il professionista
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'mini_events') then
    alter publication supabase_realtime add table public.mini_events;
  end if;
end $$;
