-- Il mio clone (13/12): ognuno salva il proprio clone (model.json + immagine delle viste) nella sua cartella
-- del bucket clone3d; il cliente può leggere il clone del suo coach. Nessuna tabella nuova.
drop policy if exists clone3d_model_insert_own on storage.objects;
create policy clone3d_model_insert_own on storage.objects for insert to authenticated
  with check (bucket_id = 'clone3d' and (storage.foldername(name))[1] = (select auth.uid())::text and storage.filename(name) like 'model.%');
drop policy if exists clone3d_model_update_own on storage.objects;
create policy clone3d_model_update_own on storage.objects for update to authenticated
  using (bucket_id = 'clone3d' and (storage.foldername(name))[1] = (select auth.uid())::text and storage.filename(name) like 'model.%')
  with check (bucket_id = 'clone3d' and (storage.foldername(name))[1] = (select auth.uid())::text and storage.filename(name) like 'model.%');
drop policy if exists clone3d_model_delete_own on storage.objects;
create policy clone3d_model_delete_own on storage.objects for delete to authenticated
  using (bucket_id = 'clone3d' and (storage.foldername(name))[1] = (select auth.uid())::text and storage.filename(name) like 'model.%');
drop policy if exists clone3d_model_read_coach on storage.objects;
create policy clone3d_model_read_coach on storage.objects for select to authenticated
  using (bucket_id = 'clone3d' and storage.filename(name) like 'model.%'
         and (storage.foldername(name))[1] in (select coalesce(p.pro_id, p.coach_id)::text from public.profiles p where p.id = (select auth.uid())));
