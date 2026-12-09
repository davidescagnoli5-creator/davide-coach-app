-- Immagine di sfondo personale (finestra Aspetto, 9/12). Solo aggiunte, nessuna cancellazione.
-- Bucket privato "sfondi": ogni account legge e scrive solo la propria cartella <id utente>/...
-- Il permesso di lettura serve anche al caricamento (il server rilegge il file appena salvato).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('sfondi', 'sfondi', false, 20971520, array['image/webp','image/jpeg','image/png'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
do $$ begin
  if not exists (select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='sfondi: leggo i miei') then
    create policy "sfondi: leggo i miei" on storage.objects for select to authenticated
      using (bucket_id = 'sfondi' and (storage.foldername(name))[1] = auth.uid()::text);
  end if;
  if not exists (select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='sfondi: carico i miei') then
    create policy "sfondi: carico i miei" on storage.objects for insert to authenticated
      with check (bucket_id = 'sfondi' and (storage.foldername(name))[1] = auth.uid()::text);
  end if;
  if not exists (select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='sfondi: aggiorno i miei') then
    create policy "sfondi: aggiorno i miei" on storage.objects for update to authenticated
      using (bucket_id = 'sfondi' and (storage.foldername(name))[1] = auth.uid()::text);
  end if;
  if not exists (select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='sfondi: cancello i miei') then
    create policy "sfondi: cancello i miei" on storage.objects for delete to authenticated
      using (bucket_id = 'sfondi' and (storage.foldername(name))[1] = auth.uid()::text);
  end if;
end $$;
