-- Step 81 · Eliminazione messaggi dei propri clienti in chat diretta (solo coach, r377).
-- Solo aggiunta idempotente: nessuna tabella o dato esistente viene toccato, nessun DROP/DELETE su dati.
-- Consente al professionista (pro_id = auth.uid()) di eliminare per tutti i messaggi dei propri clienti
-- in public.messages. I clienti continuano a poter eliminare SOLO i propri messaggi (sender = auth.uid()).

do $$ begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'messages'
      and policyname = 'coach cancella messaggi dei propri clienti'
  ) then
    create policy "coach cancella messaggi dei propri clienti"
      on public.messages
      for delete
      to authenticated
      using (pro_id = auth.uid() and public.is_my_client(client_id));
  end if;
end $$;

-- Verifica (sola lettura)
select policyname, cmd, qual
from pg_policies
where schemaname = 'public' and tablename = 'messages' and cmd = 'DELETE';
