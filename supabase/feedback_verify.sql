-- Step 53: Idee e segnalazioni, stato "Risolta, da verificare".
-- Quando l'amministratore segna una segnalazione come risolta, chi l'ha scritta riceve una notifica e deve verificarla:
-- conferma che funziona (stato "Fatta") oppure la riapre ("In lavorazione") con una nota. La risposta arriva all'amministratore
-- come messaggio nella conversazione della segnalazione (feedback_msgs, già con notifica).
-- Solo aggiunte: nessuna riga cancellata, nessuna colonna tolta. Il vincolo sugli stati viene sostituito da uno che
-- accetta gli stessi valori di prima più 'verify' (nessun dato esistente cambia).

-- 1. nuovo stato 'verify'
do $$ declare c text; begin
  for c in select conname from pg_constraint where conrelid = 'public.feedback'::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%status%' loop
    execute format('alter table public.feedback drop constraint %I', c);
  end loop;
  alter table public.feedback add constraint feedback_status_check check (status in ('new', 'planned', 'doing', 'verify', 'done', 'rejected'));
end $$;

-- 2. quando e come ha risposto chi l'ha scritta
alter table public.feedback add column if not exists verify_at timestamptz;   -- quando è stata segnata da verificare
alter table public.feedback add column if not exists verified_at timestamptz; -- quando l'autore ha risposto
alter table public.feedback add column if not exists verified text check (verified in ('ok', 'ko'));
alter table public.feedback_pub add column if not exists verify_at timestamptz;

-- data della richiesta di verifica: messa dal database quando lo stato diventa 'verify'
create or replace function public.fb_verify_stamp() returns trigger language plpgsql as $$
begin
  if new.status = 'verify' and (tg_op = 'INSERT' or old.status is distinct from 'verify') then new.verify_at := now(); new.verified := null; new.verified_at := null; end if;
  return new;
end $$;
create or replace trigger fb_verify_stamp before insert or update of status on public.feedback for each row execute function public.fb_verify_stamp();

-- 3. risposta dell'autore: ok = funziona (Fatta), ko = non ancora (torna In lavorazione). La nota va nella conversazione.
create or replace function public.feedback_verify(f bigint, ok boolean, note text default null) returns text
language plpgsql security definer set search_path = public as $$
declare x public.feedback; b text;
begin
  select * into x from public.feedback where id = f;
  if x.id is null or x.user_id is distinct from auth.uid() then raise exception 'Puoi verificare solo le tue segnalazioni'; end if;
  if x.status <> 'verify' then raise exception 'Questa segnalazione non è in attesa di verifica'; end if;
  update public.feedback set status = case when ok then 'done' else 'doing' end, verified = case when ok then 'ok' else 'ko' end,
    verified_at = now(), updated_at = now() where id = f;
  b := case when ok then '✓ Verificata: funziona.' else '✗ Verificata: non funziona ancora.' end
    || case when nullif(trim(coalesce(note, '')), '') is not null then ' ' || left(trim(note), 2000) else '' end;
  insert into public.feedback_msgs (feedback_id, sender, name, body) values (f, auth.uid(), x.name, b);
  return case when ok then 'done' else 'doing' end;
end $$;
revoke all on function public.feedback_verify(bigint, boolean, text) from public, anon;
grant execute on function public.feedback_verify(bigint, boolean, text) to authenticated;

-- 4. bacheca pubblica: porta anche la data della richiesta di verifica (stessa sincronizzazione di prima, una colonna in più)
create or replace function public.fb_trg_verify_pub() returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.feedback_pub set verify_at = new.verify_at where id = new.id and verify_at is distinct from new.verify_at;
  return null;
end $$;
create or replace trigger fb_verify_pub after insert or update of status on public.feedback for each row execute function public.fb_trg_verify_pub();

-- verifica
select 'ok step 53' as esito,
  (select count(*) from pg_constraint where conname = 'feedback_status_check' and pg_get_constraintdef(oid) ilike '%verify%') as stato_verify,
  (select count(*) from information_schema.columns where table_name = 'feedback' and column_name in ('verify_at', 'verified_at', 'verified')) as colonne,
  (select count(*) from pg_proc where proname = 'feedback_verify') as funzione;
