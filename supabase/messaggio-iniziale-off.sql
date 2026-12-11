-- Messaggio iniziale AI: spegnimento lato server (Davide, 2026-12-11)
-- Reversibile: nessun DELETE/DROP. L'interruttore "Messaggio iniziale AI"
-- (Automazioni / Aspetto) riattiva tutto con active=true.
-- Eseguire DOPO il merge della patch AA.

-- 1) Copie di sicurezza delle tabelle toccate
create table if not exists public._bak_automations_20261211 as
  select * from public.automations;
create table if not exists public._bak_profiles_welcome_20261211 as
  select id, welcome_text, prefs from public.profiles;

-- 2) Disattiva le automazioni di benvenuto residue (flag, non cancellazione)
update public.automations
   set active = false, updated_at = now()
 where kind = 'welcome' and active;

-- 3) La RPC di benvenuto rispetta l'interruttore del professionista:
--    invia solo se esiste una riga automations kind='welcome' con active=true.
--    (Corpo identico a chat-ai-trasparenza.sql, con il solo gate aggiunto.)
create or replace function public.send_welcome_if_needed()
returns boolean language plpgsql security definer set search_path = public as $$
declare
  v_client uuid := auth.uid();
  v_pro uuid; v_cname text; v_pname text; v_text text;
begin
  if v_client is null then return false; end if;
  select pro_id, name into v_pro, v_cname from public.profiles where id = v_client and role = 'client';
  if v_pro is null then return false; end if;
  -- Interruttore "Messaggio iniziale AI": spento (default) = nessun invio
  if not exists (select 1 from public.automations
                  where pro_id = v_pro and kind = 'welcome' and active) then
    return false;
  end if;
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
-- select count(*) as benvenuti_attivi from public.automations where kind = 'welcome' and active;  -- atteso: 0
-- select count(*) as benvenuti from public.messages where kind = 'welcome';  -- storico invariato
