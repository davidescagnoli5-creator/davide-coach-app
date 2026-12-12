-- Step 42 · Calendario del cliente condiviso con il coach (e, se il cliente vuole, con l'AI).
-- Solo aggiunte: una tabella nuova con le sue regole, nessuna cancellazione di tabelle o dati. Si può rieseguire.
--   client_cal  una riga per cliente: cosa condivide (off / solo occupato / tutto), se l'AI può usarlo,
--               gli impegni da 7 giorni fa a 21 giorni avanti, quando ha dato e cambiato il consenso.
-- Privacy (GDPR): la scelta è del cliente, parte spenta, si revoca in ogni momento.
--   "off"  = la riga resta senza impegni (il trigger li cancella subito)
--   "busy" = il trigger toglie titoli e luoghi anche se l'app li mandasse: il coach vede solo gli orari
--   ai     = vale solo se il cliente ha anche il consenso AI (controllato in app con ai_allowed)
-- Export GDPR e cancellazione account: coperti da my_export() (colonna client_id) e da "on delete cascade".

create table if not exists public.client_cal (
  client_id uuid primary key references public.profiles(id) on delete cascade,
  level text not null default 'off' check (level in ('off','busy','full')),
  ai boolean not null default false,
  events jsonb not null default '[]'::jsonb check (jsonb_typeof(events) = 'array' and jsonb_array_length(events) <= 400),
  src text not null default '' check (length(src) <= 80),
  synced_at timestamptz,
  consent_at timestamptz,
  updated_at timestamptz not null default now()
);

create or replace function public.client_cal_clean() returns trigger language plpgsql set search_path = public as $$
begin
  if new.level = 'off' then new.events := '[]'::jsonb; new.ai := false; end if;
  if new.level = 'busy' then
    new.events := coalesce((select jsonb_agg(e - 't' - 'loc' - 'cal') from jsonb_array_elements(new.events) e), '[]'::jsonb);
  end if;
  if tg_op = 'INSERT' or new.level is distinct from old.level or new.ai is distinct from old.ai then new.consent_at := now(); end if;
  new.updated_at := now();
  return new;
end $$;
do $t$ begin
  if not exists (select 1 from pg_trigger where tgname = 'client_cal_clean' and tgrelid = 'public.client_cal'::regclass) then
    create trigger client_cal_clean before insert or update on public.client_cal for each row execute function public.client_cal_clean();
  end if;
end $t$;

alter table public.client_cal enable row level security;
do $p$ begin
  if not exists (select 1 from pg_policies where tablename = 'client_cal' and policyname = 'cal cliente: suo') then
    create policy "cal cliente: suo" on public.client_cal for all to authenticated
      using (client_id = (select auth.uid())) with check (client_id = (select auth.uid()));
  end if;
  if not exists (select 1 from pg_policies where tablename = 'client_cal' and policyname = 'cal cliente: coach legge') then
    create policy "cal cliente: coach legge" on public.client_cal for select to authenticated
      using (level <> 'off' and public.is_my_client(client_id));
  end if;
end $p$;
grant select, insert, update, delete on public.client_cal to authenticated;

-- verifica: deve restituire 1 tabella e 2 regole
select (select count(*) from information_schema.tables where table_schema = 'public' and table_name = 'client_cal') as tabella,
       (select count(*) from pg_policies where tablename = 'client_cal') as regole;
