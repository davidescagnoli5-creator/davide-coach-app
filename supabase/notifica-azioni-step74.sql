-- Step 74 (24/12, segnalazione #13 di Mirko, approvata da Davide): quantità d'acqua e «Preso» direttamente dalla notifica Android.
-- Solo aggiunte: una colonna con un codice casuale per ogni promemoria inviato e una funzione che, con quel codice, segna quel solo promemoria.
-- L'app può essere chiusa, quindi la notifica non ha la sessione del cliente: vale il codice, che arriva solo sul suo telefono.
alter table public.client_reminder_log add column if not exists tok uuid not null default gen_random_uuid();
create unique index if not exists client_reminder_log_tok on public.client_reminder_log(tok);

create or replace function public.reminder_quick(p_tok uuid, p_ml int default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare l public.client_reminder_log; k text; oggi date := (now() at time zone 'Europe/Rome')::date;
begin
  select * into l from public.client_reminder_log where tok = p_tok and day >= oggi - 1 for update;
  if not found then return jsonb_build_object('ok', false, 'err', 'scaduto'); end if;
  if l.status = 'done' then return jsonb_build_object('ok', true, 'gia', true); end if; -- già segnato: mai sovrascritto né contato due volte
  select kind into k from public.client_reminders where id = l.reminder_id;
  if k = 'water' and (p_ml is null or p_ml < 1 or p_ml > 3000) then return jsonb_build_object('ok', false, 'err', 'quantita'); end if;
  update public.client_reminder_log set status = 'done', amount_ml = case when k = 'water' then p_ml end, at = now() where id = l.id;
  return jsonb_build_object('ok', true);
end $$;
revoke execute on function public.reminder_quick(uuid, int) from public;
grant execute on function public.reminder_quick(uuid, int) to anon, authenticated;
