-- Ricette con foto/video reali, import dai social e visibilità coach↔clienti.
-- Eseguire una volta nel SQL Editor. Nessun DROP di dati: solo colonne nuove e policy aggiuntive.

-- foto di copertina (URL esterno o percorso nel bucket media), video di preparazione
-- (URL YouTube/TikTok/Instagram/Drive oppure percorso nel bucket media), link sorgente social, origine
alter table public.custom_foods add column if not exists img text;
alter table public.custom_foods add column if not exists video text;
alter table public.custom_foods add column if not exists src_url text;
alter table public.custom_foods add column if not exists src text;

-- il coach vede alimenti e ricette creati dai propri clienti e può modificarli (per usarli nei piani)
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'custom_foods' and policyname = 'alimenti: coach legge dei clienti') then
    create policy "alimenti: coach legge dei clienti" on public.custom_foods for select to authenticated using (public.is_my_client(owner));
  end if;
  if not exists (select 1 from pg_policies where tablename = 'custom_foods' and policyname = 'alimenti: coach modifica dei clienti') then
    create policy "alimenti: coach modifica dei clienti" on public.custom_foods for update to authenticated using (public.is_my_client(owner)) with check (public.is_my_client(owner));
  end if;
end $$;

-- foto e video delle ricette stanno nel bucket media, cartella = id di chi carica:
-- il coach deve poter leggere anche i file caricati dai propri clienti
do $$ begin
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'media: coach legge dei clienti') then
    create policy "media: coach legge dei clienti" on storage.objects for select to authenticated
      using (bucket_id = 'media' and name ~ '^[0-9a-fA-F-]{36}/' and public.is_my_client(((storage.foldername(name))[1])::uuid));
  end if;
end $$;
