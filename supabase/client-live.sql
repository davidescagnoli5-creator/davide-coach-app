-- Copia sul server di tutto ciò che il cliente ha iniziato e non ancora inviato (Davide 27/12).
-- Solo aggiunte: una tabella nuova, nessun dato esistente viene toccato. Si può eseguire più volte.
create table if not exists public.client_live (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  k text not null check (length(k) between 1 and 200),
  v jsonb check (v is null or length(v::text) < 400000),
  t bigint not null default 0,          -- momento della modifica sul dispositivo (ms)
  b bigint not null default 0,          -- versione da cui il dispositivo era partito
  gone boolean not null default false,  -- registrato o svuotato: la riga resta, con l'ultima copia
  updated_at timestamptz not null default now(),
  primary key (user_id, k)
);
create index if not exists client_live_upd on public.client_live (user_id, updated_at);

-- Un dispositivo rimasto indietro non sovrascrive ciò che un altro ha scritto dopo: riceve la versione del server e le unisce.
create or replace function public.client_live_keep() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and old.t <> new.t and old.t > coalesce(new.b, 0) then return old; end if;
  new.updated_at := clock_timestamp();
  return new;
end $$;
revoke all on function public.client_live_keep() from public, anon, authenticated;
do $$ begin
  if not exists (select 1 from pg_trigger where tgname = 'client_live_keep' and tgrelid = 'public.client_live'::regclass) then
    create trigger client_live_keep before insert or update on public.client_live for each row execute function public.client_live_keep();
  end if;
end $$;

alter table public.client_live enable row level security;
revoke all on public.client_live from anon, authenticated;
grant select, insert, update on public.client_live to authenticated;
do $$ begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'client_live' and policyname = 'live_own') then
    create policy live_own on public.client_live for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'client_live' and policyname = 'viewas_ro_ins') then
    create policy viewas_ro_ins on public.client_live as restrictive for insert to public with check (not public.viewas_ro());
    create policy viewas_ro_upd on public.client_live as restrictive for update to public using (not public.viewas_ro());
    create policy viewas_ro_del on public.client_live as restrictive for delete to public using (not public.viewas_ro());
  end if;
end $$;
notify pgrst, 'reload schema';
