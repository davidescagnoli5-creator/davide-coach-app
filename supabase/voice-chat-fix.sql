-- Fix lettore vocale in chat (2026-12-10): i vocali in chat davano 404 in riproduzione.
-- Ricrea in forma esplicita le policy SELECT/DELETE sul bucket voice per la coppia
-- cliente/coach (percorso <client_id>/<pro_id>/<file>), coprendo anche i vocali
-- copiati dal motore dei flussi (service role, owner non valorizzato).
-- Idempotente: solo policy, nessun dato toccato.

drop policy if exists "vocali: ascolto la mia conversazione" on storage.objects;
create policy "vocali: ascolto la mia conversazione" on storage.objects for select to authenticated
  using (
    bucket_id = 'voice'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or (storage.foldername(name))[2] = auth.uid()::text
    )
  );

drop policy if exists "vocali: cancello i miei" on storage.objects;
create policy "vocali: cancello i miei" on storage.objects for delete to authenticated
  using (
    bucket_id = 'voice'
    and (
      owner = auth.uid()
      or (storage.foldername(name))[1] = auth.uid()::text
      or (storage.foldername(name))[2] = auth.uid()::text
    )
  );
