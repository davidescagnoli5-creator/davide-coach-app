-- Correzione caricamento foto (9/12). Già applicata in produzione.
-- Il server dei file legge il file appena salvato (INSERT ... RETURNING): senza un permesso di lettura
-- il caricamento fallisce con "new row violates row-level security policy". Il bucket showcase
-- (vetrina e foto integratori) non aveva nessun permesso di lettura per il coach.
do $$ begin
  if not exists (select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='vetrina: legge il coach') then
    create policy "vetrina: legge il coach" on storage.objects for select to authenticated
      using (bucket_id = 'showcase' and (storage.foldername(name))[1] = auth.uid()::text);
  end if;
  -- Community: chi pubblica legge sempre i propri file (anche prima di attivare la partecipazione).
  if not exists (select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='community: leggo i miei file') then
    create policy "community: leggo i miei file" on storage.objects for select to authenticated
      using (bucket_id = 'community' and (storage.foldername(name))[2] = auth.uid()::text);
  end if;
end $$;
