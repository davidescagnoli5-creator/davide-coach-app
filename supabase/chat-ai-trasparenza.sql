-- Trasparenza AI in chat (Davide, 2026-12-10): i clienti vedono sempre se parlano
-- con il Coach AI o con il coach vero.
-- Idempotente: si può eseguire più volte senza effetti collaterali.

-- 1) Chi ha scritto ogni messaggio: 'client' | 'coach' | 'ai' (Coach AI, flussi, benvenuto)
alter table public.messages add column if not exists sender_type text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'messages_sender_type_chk') then
    alter table public.messages add constraint messages_sender_type_chk
      check (sender_type is null or sender_type in ('client', 'coach', 'ai'));
  end if;
end $$;

-- Backfill prudente: messaggi del cliente -> 'client'; benvenuti -> 'ai';
-- gli altri messaggi del coach restano 'coach' (i vecchi messaggi da flusso non sono
-- riconoscibili con certezza: da ora in poi i flussi scrivono sender_type='ai').
update public.messages set sender_type = 'client' where sender_type is null and sender = client_id;
update public.messages set sender_type = 'ai' where sender_type is null and kind = 'welcome';
update public.messages set sender_type = 'coach' where sender_type is null and sender = pro_id;

-- Default coerente a ogni inserimento (l'AI dichiara 'ai' esplicitamente e non viene sovrascritta)
create or replace function public.messages_sender_type_default()
returns trigger language plpgsql as $$
begin
  if new.sender = new.client_id then
    new.sender_type := 'client';
  elsif new.sender_type is null then
    new.sender_type := case when new.kind = 'welcome' then 'ai' else 'coach' end;
  end if;
  return new;
end $$;
drop trigger if exists messages_sender_type_default on public.messages;
create trigger messages_sender_type_default before insert on public.messages
  for each row execute function public.messages_sender_type_default();

-- 2) Due immagini del coach + testo di benvenuto
alter table public.profiles add column if not exists avatar_url text;     -- foto personale (messaggi veri del coach)
alter table public.profiles add column if not exists avatar_ai_url text;  -- immagine del Coach AI (messaggi automatici)
alter table public.profiles add column if not exists welcome_text text;   -- benvenuto AI, con {nome} e {coach}

-- 3) Benvenuto automatico al primo accesso/collegamento del cliente (una sola volta per coppia)
create or replace function public.send_welcome_if_needed()
returns boolean language plpgsql security definer set search_path = public as $$
declare
  v_client uuid := auth.uid();
  v_pro uuid; v_cname text; v_pname text; v_text text;
begin
  if v_client is null then return false; end if;
  select pro_id, name into v_pro, v_cname from public.profiles where id = v_client and role = 'client';
  if v_pro is null then return false; end if;
  if exists (select 1 from public.messages where client_id = v_client and pro_id = v_pro and kind = 'welcome') then
    return false;
  end if;
  select name, welcome_text into v_pname, v_text from public.profiles where id = v_pro;
  if v_text is null or btrim(v_text) = '' then
    v_text := 'Ciao {nome}, benvenuto! Sono il Coach AI di {coach}: ti accompagno ogni giorno con promemoria, risposte rapide e i prossimi passi del tuo percorso. Quando vuoi parlare direttamente con {coach}, scrivi pure qui: legge e risponde personalmente.';
  end if;
  v_text := replace(replace(v_text, '{nome}', coalesce(split_part(v_cname, ' ', 1), '')), '{coach}', coalesce(v_pname, 'il tuo coach'));
  insert into public.messages (client_id, pro_id, sender, sender_type, kind, body)
  values (v_client, v_pro, v_pro, 'ai', 'welcome', v_text);
  return true;
end $$;
revoke all on function public.send_welcome_if_needed() from public;
grant execute on function public.send_welcome_if_needed() to authenticated;

notify pgrst, 'reload schema';

-- Verifica (da leggere dopo l'esecuzione):
-- select sender_type, count(*) from public.messages group by sender_type;
-- select count(*) as benvenuti from public.messages where kind = 'welcome';
-- select count(*) as profili_con_avatar_ai from public.profiles where avatar_ai_url is not null;
select
  (select count(*) from public.messages where sender_type = 'ai') as messaggi_ai,
  (select count(*) from public.messages where sender_type = 'coach') as messaggi_coach,
  (select count(*) from public.messages where sender_type = 'client') as messaggi_clienti,
  (select count(*) from public.messages where sender_type is null) as senza_tipo;
