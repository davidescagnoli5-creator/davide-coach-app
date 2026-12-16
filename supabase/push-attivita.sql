-- Step 64 (16/12): avviso push al coach quando un cliente aggiunge un'attività (corsa, bici, pesi…).
-- Solo aggiunte: un trigger nuovo sulla tabella activities che chiama la stessa funzione push_event delle altre tabelle.
-- La funzione "push" avvisa solo per le attività inserite a mano (source = 'manual'), non per quelle da wearable/telefono.
do $$ begin
  if not exists (select 1 from pg_trigger where tgname = 'push_activities' and tgrelid = 'public.activities'::regclass) then
    create trigger push_activities after insert on public.activities for each row execute function public.push_event();
  end if;
end $$;
