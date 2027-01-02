-- r376 (Davide 02/01): moderazione messaggi solo coach.
-- Il coach elimina per tutti i messaggi dei propri clienti (chat diretta) e nei propri gruppi/Community.
-- Nessun cliente può eliminare messaggi altrui; nessun coach su clienti/gruppi non suoi (pro_id = auth.uid()).
-- Da eseguire una volta in Supabase SQL Editor. Non cancella dati: cambia solo permessi (policy).

-- Chat diretta: elimino i miei, oppure sono il coach di quel cliente
drop policy if exists "cancello i miei messaggi" on public.messages;
drop policy if exists "moderazione coach messaggi" on public.messages;
create policy "moderazione coach messaggi" on public.messages for delete to authenticated
  using (sender = auth.uid() or pro_id = auth.uid());
grant delete on public.messages to authenticated;

-- Gruppi/Community: già author = auth.uid() or pro_id = auth.uid() (map_community.sql); la ribadisco idempotente
drop policy if exists "community: cancello" on public.com_posts;
create policy "community: cancello" on public.com_posts for delete to authenticated
  using (author = auth.uid() or pro_id = auth.uid());

-- Allegati vocali chat diretta: path {client_id}/{pro_id}/file -> il coach (seconda cartella) può togliere il file
drop policy if exists "vocali: cancello i miei" on storage.objects;
drop policy if exists "vocali: cancello miei o dei miei clienti" on storage.objects;
create policy "vocali: cancello miei o dei miei clienti" on storage.objects for delete to authenticated
  using (bucket_id = 'voice' and (owner = auth.uid() or (storage.foldername(name))[2] = auth.uid()::text));

-- Allegati gruppi/Community: path {pro_id}/{author}/file -> il coach (prima cartella) può togliere il file
drop policy if exists "community file: cancello miei o dei miei clienti" on storage.objects;
create policy "community file: cancello miei o dei miei clienti" on storage.objects for delete to authenticated
  using (bucket_id = 'community' and (owner = auth.uid() or (storage.foldername(name))[1] = auth.uid()::text));
