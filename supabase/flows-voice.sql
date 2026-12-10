-- Messaggi vocali nei flussi (step 29): l'audio del passo Messaggio sta nel bucket voice
-- sotto flows/<pro_id>/<file>. Il coach carica, ascolta in anteprima e rimuove i propri file;
-- i clienti NON leggono flows/ direttamente: il motore (Edge Function flows, service role)
-- copia il file nella conversazione <client_id>/<pro_id>/… all'invio.
-- Idempotente, nessun DROP di dati: solo policy.

drop policy if exists "flussi: carico i miei vocali" on storage.objects;
create policy "flussi: carico i miei vocali" on storage.objects for insert to authenticated
  with check (bucket_id = 'voice'
    and (storage.foldername(name))[1] = 'flows'
    and (storage.foldername(name))[2] = auth.uid()::text);

drop policy if exists "flussi: ascolto i miei vocali" on storage.objects;
create policy "flussi: ascolto i miei vocali" on storage.objects for select to authenticated
  using (bucket_id = 'voice'
    and (storage.foldername(name))[1] = 'flows'
    and (storage.foldername(name))[2] = auth.uid()::text);

drop policy if exists "flussi: aggiorno i miei vocali" on storage.objects;
create policy "flussi: aggiorno i miei vocali" on storage.objects for update to authenticated
  using (bucket_id = 'voice'
    and (storage.foldername(name))[1] = 'flows'
    and (storage.foldername(name))[2] = auth.uid()::text)
  with check (bucket_id = 'voice'
    and (storage.foldername(name))[1] = 'flows'
    and (storage.foldername(name))[2] = auth.uid()::text);

drop policy if exists "flussi: cancello i miei vocali" on storage.objects;
create policy "flussi: cancello i miei vocali" on storage.objects for delete to authenticated
  using (bucket_id = 'voice'
    and (storage.foldername(name))[1] = 'flows'
    and (storage.foldername(name))[2] = auth.uid()::text);
