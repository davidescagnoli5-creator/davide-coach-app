-- Step 65 (16/12): push al coach quando un cliente compila il diario alimentare o aggiorna foto progressi, peso e misure.
-- Solo aggiunte: tre trigger nuovi che chiamano la stessa funzione push_event delle altre tabelle. Nessun dato toccato.
do $$ begin
  if not exists (select 1 from pg_trigger where tgname = 'push_food_diary' and tgrelid = 'public.food_diary'::regclass) then
    create trigger push_food_diary after insert on public.food_diary for each row execute function public.push_event();
  end if;
  if not exists (select 1 from pg_trigger where tgname = 'push_progress_entries' and tgrelid = 'public.progress_entries'::regclass) then
    create trigger push_progress_entries after insert or update on public.progress_entries for each row execute function public.push_event();
  end if;
  if not exists (select 1 from pg_trigger where tgname = 'push_progress_photos' and tgrelid = 'public.progress_photos'::regclass) then
    create trigger push_progress_photos after insert on public.progress_photos for each row execute function public.push_event();
  end if;
end $$;
