-- App Davide Coach — ricorrenze appuntamenti (r37, 2026-12-11)
-- SOLO aggiunte: nessuna DROP di tabelle/colonne, nessuna DELETE di dati.
-- Eseguire PRIMA di pubblicare r37 (senza questo SQL l'app degrada al comportamento attuale).
-- Modello: appointments.rrule sul master (RRULE senza prefisso, es. 'FREQ=WEEKLY;BYDAY=MO,WE;COUNT=10');
-- appointment_exceptions: override/cancellazioni di singole occorrenze (orig_start = inizio originale).

-- 1) Copia di sicurezza della tabella toccata (regola: backup prima di ogni modifica DB)
create table if not exists public._bak_appointments_20261211_r37 as select * from public.appointments;

-- 2) Colonna ricorrenza sul master
alter table public.appointments add column if not exists rrule text;

-- 3) Tabella eccezioni (override e cancellazioni per occorrenza)
create table if not exists public.appointment_exceptions (
  id bigint generated always as identity primary key,
  appointment_id bigint not null references public.appointments(id) on delete cascade,
  orig_start timestamptz not null,
  cancelled boolean not null default false,
  starts_at timestamptz,
  ends_at timestamptz,
  title text,
  place text,
  note text,
  created_at timestamptz not null default now(),
  unique (appointment_id, orig_start)
);

alter table public.appointment_exceptions enable row level security;

-- 4) RLS: stesse visibilità degli appuntamenti (pro proprietario o cliente dell'appuntamento).
--    (select auth.uid()) per l'InitPlan: l'identità si valuta una volta per query, non per riga.
drop policy if exists appt_ex_select on public.appointment_exceptions;
create policy appt_ex_select on public.appointment_exceptions for select using (
  exists (select 1 from public.appointments a where a.id = appointment_id and (a.pro_id = (select auth.uid()) or a.client_id = (select auth.uid())))
);
drop policy if exists appt_ex_write on public.appointment_exceptions;
create policy appt_ex_write on public.appointment_exceptions for all using (
  exists (select 1 from public.appointments a where a.id = appointment_id and a.pro_id = (select auth.uid()))
) with check (
  exists (select 1 from public.appointments a where a.id = appointment_id and a.pro_id = (select auth.uid()))
);
-- il cliente può annullare una singola occorrenza del proprio appuntamento (insert/update solo cancelled=true)
drop policy if exists appt_ex_client_cancel on public.appointment_exceptions;
create policy appt_ex_client_cancel on public.appointment_exceptions for insert with check (
  cancelled = true and exists (select 1 from public.appointments a where a.id = appointment_id and a.client_id = (select auth.uid()))
);
drop policy if exists appt_ex_client_cancel_upd on public.appointment_exceptions;
create policy appt_ex_client_cancel_upd on public.appointment_exceptions for update using (
  exists (select 1 from public.appointments a where a.id = appointment_id and a.client_id = (select auth.uid()))
) with check (
  cancelled = true and exists (select 1 from public.appointments a where a.id = appointment_id and a.client_id = (select auth.uid()))
);

-- 5) Indici: eccezioni per master; master ricorrenti per pro/cliente (caricamento serie vecchie)
create index if not exists appointment_exceptions_appt_idx on public.appointment_exceptions (appointment_id, orig_start);
create index if not exists appointments_rrule_idx on public.appointments (pro_id, starts_at) where rrule is not null;

-- 6) Sync app→Google anche quando cambia solo un'eccezione (occorrenza spostata/annullata):
--    riusa gcal_call/gcal_links esistenti (gcal.sql); se Google non è collegato, non fa nulla.
create or replace function public.gcal_ex_trg() returns trigger language plpgsql security definer set search_path = public as $$
declare r record;
begin
  select a.id, a.pro_id, a.gcal_id into r from public.appointments a where a.id = coalesce(new.appointment_id, old.appointment_id);
  if r.id is null then return null; end if;
  if not exists (select 1 from public.gcal_links l where l.pro_id = r.pro_id) then return null; end if;
  perform public.gcal_call(jsonb_build_object('action', 'push', 'op', 'UPDATE', 'id', r.id, 'pro_id', r.pro_id, 'gcal_id', r.gcal_id));
  return null;
end $$;
revoke execute on function public.gcal_ex_trg() from public, anon, authenticated;
do $$ begin
  if exists (select 1 from pg_proc where proname = 'gcal_call') and not exists (select 1 from pg_trigger where tgname = 'gcal_ex') then
    create trigger gcal_ex after insert or update or delete on public.appointment_exceptions for each row execute function public.gcal_ex_trg();
  end if;
end $$;

-- 7) Verifiche (sola lettura, da eseguire dopo e riportare):
-- select count(*) as backup_righe from public._bak_appointments_20261211_r37;
-- select column_name from information_schema.columns where table_name = 'appointments' and column_name = 'rrule';
-- select count(*) as eccezioni from public.appointment_exceptions;
-- select policyname from pg_policies where tablename = 'appointment_exceptions' order by policyname;
